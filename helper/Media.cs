// What Apple Music is playing, from Windows' own media controls, and the few commands of the preview.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using System.Windows.Automation;
using Windows.Foundation;
using Windows.Media.Control;
using Windows.Storage.Streams;

static class Media
{
    public sealed class Cover
    {
        public byte[] Bytes;
        public string Type;
        public static bool Same(Cover a, Cover b)
        {
            if (ReferenceEquals(a, b)) return true;
            if (a == null || b == null || a.Bytes.Length != b.Bytes.Length) return false;
            for (int i = 0; i < a.Bytes.Length; i++) if (a.Bytes[i] != b.Bytes[i]) return false;
            return true;
        }
    }
    static readonly Regex apple = new Regex(@"^AppleInc\.AppleMusicWin_[^!]+!App$|(?:^|\\)AppleMusic\.exe$", RegexOptions.CultureInvariant);
    static readonly object turn = new object();
    static GlobalSystemMediaTransportControlsSessionManager manager;
    static Task<string> looking;
    static string song = "";
    static Cover cover, coverBefore, given;
    static int number = (int)(DateTime.UtcNow.Ticks/TimeSpan.TicksPerSecond%1000000);
    static DateTime waitUntil, lookAgain;

    // Several pages may ask at the same time; one answer is enough for all of them.
    public static Task<string> State()
    {
        lock (turn)
        {
            if (looking == null || looking.IsCompleted) looking = InTime(Look());
            return looking;
        }
    }
    public static Cover CoverFor(string address) { return given != null && address == "/artwork?r="+number ? given : null; }

    static async Task<string> InTime(Task<string> work)
    {
        if (await Task.WhenAny(work, Task.Delay(7000)) == work) return await work;
        manager = null;
        throw new TimeoutException("Windows does not answer");
    }
    static async Task<GlobalSystemMediaTransportControlsSession> Session()
    {
        if (manager == null) manager = await Done(GlobalSystemMediaTransportControlsSessionManager.RequestAsync());
        foreach (var session in manager.GetSessions()) if (apple.IsMatch(session.SourceAppUserModelId ?? "")) return session;
        return null;
    }
    static async Task<string> Look()
    {
        var session = await Session();
        if (session == null)
        {
            song = "";
            cover = coverBefore = given = null;
            waitUntil = lookAgain = DateTime.MinValue;
            return "{\"connected\":false,\"ok\":false,\"artwork\":null}";
        }
        var playback = session.GetPlaybackInfo();
        var controls = playback.Controls;
        var line = session.GetTimelineProperties();
        var media = await Done(session.TryGetMediaPropertiesAsync());
        string key = "["+Json.Quote(media.Title)+","+Json.Quote(media.Artist)+","+Json.Quote(media.AlbumTitle)+"]";
        var now = DateTime.UtcNow;
        if (key != song)
        {
            song = key;
            if (cover != null) coverBefore = cover;
            cover = null;
            waitUntil = now.AddMilliseconds(1250);
            lookAgain = now;
        }
        // Windows can publish a new title before it replaces the last cover.
        if (cover == null && now >= lookAgain && media.Thumbnail != null)
        {
            Cover found = null;
            try { found = await ReadCover(media.Thumbnail); } catch (Exception) { }
            if (!Cover.Same(found, coverBefore) || now >= waitUntil) cover = found;
            lookAgain = now < waitUntil ? now.AddMilliseconds(180) : now.AddSeconds(1);
        }
        bool pending = cover == null && now < waitUntil;
        var show = pending ? coverBefore : cover;
        if (!Cover.Same(show, given)) { given = show; number++; }
        double position = (line.Position-line.StartTime).TotalSeconds, duration = Math.Max(0, (line.EndTime-line.StartTime).TotalSeconds);
        bool playing = playback.PlaybackStatus == GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing;
        if (playing && duration > 0 && line.LastUpdatedTime.Year > 2000) position += Math.Max(0, (DateTimeOffset.UtcNow-line.LastUpdatedTime).TotalSeconds)*(playback.PlaybackRate ?? 1);
        return "{\"connected\":true,\"playing\":"+Bool(playing)+",\"title\":"+Json.Quote(media.Title)+",\"artist\":"+Json.Quote(media.Artist)+",\"album\":"+Json.Quote(media.AlbumTitle)+
            ",\"key\":"+Json.Quote(key)+",\"artworkPending\":"+Bool(pending)+",\"artwork\":"+(given == null ? "null" : "\"/artwork?r="+number+"\"")+
            ",\"position\":"+Json.Number(Math.Max(0, Math.Min(position, duration)))+",\"duration\":"+Json.Number(duration)+
            ",\"previous\":"+Bool(controls.IsPreviousEnabled)+",\"next\":"+Bool(controls.IsNextEnabled)+
            ",\"toggle\":"+Bool(controls.IsPlayPauseToggleEnabled || (playing ? controls.IsPauseEnabled : controls.IsPlayEnabled))+
            ",\"seek\":"+Bool(controls.IsPlaybackPositionEnabled && duration > 0)+"}";
    }
    static string Bool(bool value) { return value ? "true" : "false"; }

    static async Task<Cover> ReadCover(IRandomAccessStreamReference picture)
    {
        using (var raw = await Done(picture.OpenReadAsync()))
        {
            if (raw.Size < 12 || raw.Size > 4000000) return null;
            using (var from = raw.GetInputStreamAt(0))
            using (var reader = new DataReader(from))
            {
                var b = new byte[await Done(reader.LoadAsync((uint)raw.Size))];
                if (b.Length < 12) return null;
                reader.ReadBytes(b);
                string type = b[0] == 0x89 && b[1] == 'P' && b[2] == 'N' && b[3] == 'G' ? "image/png" : b[0] == 0xFF && b[1] == 0xD8 && b[2] == 0xFF ? "image/jpeg" :
                    b[0] == 'B' && b[1] == 'M' ? "image/bmp" : b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F' && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P' ? "image/webp" : null;
                return type == null ? null : new Cover { Bytes = b, Type = type };
            }
        }
    }
    // Windows' own kind of a running operation, as a task.
    static Task<T> Done<T>(IAsyncOperation<T> work)
    {
        var task = new TaskCompletionSource<T>();
        work.Completed = (operation, status) =>
        {
            try
            {
                if (status == AsyncStatus.Completed) task.TrySetResult(operation.GetResults());
                else if (status == AsyncStatus.Error) task.TrySetException(operation.ErrorCode);
                else task.TrySetCanceled();
            }
            catch (Exception problem) { task.TrySetException(problem); }
        };
        return task.Task;
    }

    // Nothing for a command that does not exist.
    public static async Task<string> Command(object told)
    {
        string name = Json.Get(told, "command") as string;
        object page = Json.Get(told, "page"), position = Json.Get(told, "position");
        if (name == "open")
        {
            if (page != null && Array.IndexOf(new[] { "Home", "New", "Radio", "Library" }, page as string) < 0) return null;
            return await Task.Run(() => Open((string)page));
        }
        if (name != "previous" && name != "next" && name != "toggle" && !(name == "seek" && position is double && (double)position >= 0)) return null;
        var session = await Session();
        if (session == null) return "{\"connected\":false,\"ok\":false}";
        var playback = session.GetPlaybackInfo();
        bool done;
        if (name == "previous") done = await Done(session.TrySkipPreviousAsync());
        else if (name == "next") done = await Done(session.TrySkipNextAsync());
        else if (name == "toggle")
            done = playback.Controls.IsPlayPauseToggleEnabled ? await Done(session.TryTogglePlayPauseAsync()) :
                playback.PlaybackStatus == GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing ? await Done(session.TryPauseAsync()) : await Done(session.TryPlayAsync());
        else
        {
            var line = session.GetTimelineProperties();
            if (!playback.Controls.IsPlaybackPositionEnabled || line.EndTime <= line.StartTime) return "{\"ok\":false,\"message\":\"Seeking is unavailable for this track.\"}";
            double seconds = Math.Min((double)position, (line.EndTime-line.StartTime).TotalSeconds);
            done = await Done(session.TryChangePlaybackPositionAsync((line.StartTime+TimeSpan.FromSeconds(seconds)).Ticks));
        }
        return "{\"ok\":"+Bool(done)+"}";
    }

    // Brings Apple Music forward and picks a page in its side list.
    static string Open(string page)
    {
        Process.Start(new ProcessStartInfo("explorer.exe", @"shell:AppsFolder\AppleInc.AppleMusicWin_nzyj5cx40ttqa!App") { UseShellExecute = false }).Dispose();
        if (page == null) return "{\"ok\":true}";
        string wanted = page == "Library" ? "Recently Added" : page;
        for (int attempt = 0; attempt < 6; attempt++)
        {
            System.Threading.Thread.Sleep(350);
            if (Pick(wanted)) return "{\"ok\":true}";
        }
        return "{\"ok\":false,\"message\":"+Json.Quote("Choose "+wanted+" in the Apple Music sidebar.")+"}";
    }
    static bool Pick(string wanted)
    {
        foreach (var process in Process.GetProcessesByName("AppleMusic"))
        {
            using (process)
            {
                var windows = AutomationElement.RootElement.FindAll(TreeScope.Children, new PropertyCondition(AutomationElement.ProcessIdProperty, process.Id));
                foreach (AutomationElement window in windows)
                    foreach (AutomationElement item in window.FindAll(TreeScope.Descendants, new PropertyCondition(AutomationElement.NameProperty, wanted)))
                    {
                        if (item.Current.IsOffscreen || !item.Current.IsEnabled) continue;
                        object pattern;
                        if (item.TryGetCurrentPattern(SelectionItemPattern.Pattern, out pattern)) { ((SelectionItemPattern)pattern).Select(); return true; }
                        if (item.TryGetCurrentPattern(InvokePattern.Pattern, out pattern)) { ((InvokePattern)pattern).Invoke(); return true; }
                    }
            }
        }
        return false;
    }
}
