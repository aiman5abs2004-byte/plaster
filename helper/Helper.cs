// Studio Helper: the one small program behind the plaster theme.
//  - gives the player's pages to Apple Music and tells them what is playing (Server.cs, Media.cs)
//  - puts the theme on Apple Music whenever it starts (AppleMusic.cs)
//  - puts the same look on Spotify (Spotify.cs)
//  - tells the stage how loud the music is, so that its lights follow it (Sound.cs)
//  - keeps itself up to date (Update.cs)
// "Build Helper.ps1" makes it with the compiler every Windows brings along, so it is plain C# 5.
using System;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

[assembly: AssemblyTitle("Studio Helper")]
[assembly: AssemblyProduct("Plaster theme for Apple Music and Spotify")]
[assembly: AssemblyVersion("1.0.0.0")]

static class Helper
{
    public static readonly string Root = AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\');
    static readonly string OneAtATime = @"Local\AppleMusicStudioNativeTheme"+Server.Copy, Please = @"Local\StudioHelper"+Server.Copy;
    static readonly object logTurn = new object();

    public static void Log(string text)
    {
        try
        {
            string file = Path.Combine(Root, @"native\studio-helper.log");
            lock (logTurn)
            {
                var info = new FileInfo(file);
                if (info.Exists && info.Length > 256*1024)
                {
                    File.Delete(file+".old");
                    File.Move(file, file+".old");
                }
                File.AppendAllText(file, DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture)+"  "+text+"\r\n");
            }
        }
        catch (Exception) { }
    }

    // Studio Helper.exe      stays in the background and looks after both apps
    //   --music              opens Apple Music as well, and turns its theme on
    //   --spotify            opens Spotify as well, and turns its theme on
    //   --music-off          Apple Music keeps its own look from its next start on, until --music
    //   --spotify-off        gives Spotify its own look back until --spotify
    //   --open               opens the preview in the browser as well
    //   --stop               ends the one that is running
    //   --since <time>       comes after an update; an app that was opened since then counts as new
    static readonly string[] orders = { "--stop", "--music", "--spotify", "--spotify-off" };
    static int Main(string[] args)
    {
        Func<string, bool> told = name => Array.IndexOf(args, name) >= 0;
        var calls = Array.ConvertAll(orders, name => new EventWaitHandle(false, EventResetMode.AutoReset, Please+name));
        using (var single = new Mutex(false, OneAtATime))
        {
            bool mine;
            try { mine = single.WaitOne(0); } catch (AbandonedMutexException) { mine = true; }
            if (told("--spotify-off")) Spotify.TurnOff();
            if (told("--music-off")) AppleMusic.TurnOff();
            if (!mine)
            {
                for (int i = 0; i < orders.Length; i++) if (told(orders[i])) calls[i].Set();
                if (told("--open")) OpenPreview();
                return 0;
            }
            if (told("--stop") || told("--spotify-off") || told("--music-off")) { single.ReleaseMutex(); return 0; }
            foreach (var call in calls) call.Reset();
            Log("helper started"+(Update.Installed == null ? "" : ", version "+Update.Installed));
            try
            {
                long time;
                int at = Array.IndexOf(args, "--since")+1;
                if (at > 0 && at < args.Length && long.TryParse(args[at], out time)) since = DateTime.FromFileTimeUtc(time);
                Server.Start();
                if (told("--open")) OpenPreview();
                AppleMusic.WantNow = told("--music");
                Spotify.WantNow = told("--spotify");
                Watch(calls);
            }
            catch (Exception problem) { Log("helper stopped: "+problem); return 1; }
            finally { Float.End(); Spotify.Undress(); Spotify.Close(); single.ReleaseMutex(); }
            Log("helper ended");
            return 0;
        }
    }
    // Something the person at the PC has to know, after they have asked for something.
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int MessageBox(IntPtr owner, string text, string title, uint kind);
    public static void Tell(string text)
    {
        Log(text);
        new Thread(() => MessageBox(IntPtr.Zero, text, "Plaster theme", 0x10040)) { IsBackground = true }.Start();
    }
    static void OpenPreview()
    {
        Process.Start(new ProcessStartInfo("explorer.exe", "http://127.0.0.1:"+Server.Port+"/") { UseShellExecute = false }).Dispose();
    }

    // ---- What starts and ends -------------------------------------------------------
    [DllImport("psapi.dll", SetLastError = true)] static extern bool EnumProcesses([Out] int[] ids, int bytes, out int used);
    [DllImport("kernel32.dll", SetLastError = true)] static extern IntPtr OpenProcess(int access, bool inherit, int id);
    [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr handle);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)] static extern bool QueryFullProcessImageName(IntPtr process, int flags, StringBuilder name, ref int size);
    [DllImport("ntdll.dll")] static extern int NtQueryInformationProcess(IntPtr process, int kind, IntPtr data, int size, out int used);
    [DllImport("kernel32.dll")] static extern bool SetProcessWorkingSetSize(IntPtr process, IntPtr least, IntPtr most);
    const int LimitedInformation = 0x1000;

    // Asking for the numbers of all processes takes a few hundredths of a millisecond, so this
    // may look often without being felt. Only a process that was not there before is looked at.
    static void Watch(WaitHandle[] calls)
    {
        // Tests run only what they need, look only into a folder of their own, and leave the real apps alone.
        string apps = Environment.GetEnvironmentVariable("STUDIO_APPS") ?? "music spotify", within = Environment.GetEnvironmentVariable("STUDIO_APPS_IN") ?? "";
        bool music = apps.Contains("music"), spotify = apps.Contains("spotify");
        Func<string> order = () => (AppleMusic.WantNow ? " --open-music" : "")+(Spotify.WantNow ? " --open-spotify" : "");
        if (!music && !spotify) { while (!Update.Look(false, order(), calls[0]) && !calls[0].WaitOne(250)) { } return; }
        int[] now = new int[1024], before = new int[1024];
        int count = 0, known = 0, turns = 0;
        bool first = true;
        while (true)
        {
            int used;
            while (EnumProcesses(now, now.Length*4, out used) && used == now.Length*4) now = new int[now.Length*2];
            count = used/4;
            Array.Sort(now, 0, count);
            for (int i = 0; i < count; i++)
            {
                if (now[i] == 0 || Array.BinarySearch(before, 0, known, now[i]) >= 0) continue;
                string path = PathOf(now[i]);
                if (path == null || !path.StartsWith(within, StringComparison.OrdinalIgnoreCase)) continue;
                if (music && path.EndsWith(@"\AppleMusic.exe", StringComparison.OrdinalIgnoreCase)) AppleMusic.Seen(now[i], path);
                else if (spotify && path.EndsWith(@"\Spotify.exe", StringComparison.OrdinalIgnoreCase)) Spotify.Seen(now[i], path, first && !New(now[i]));
            }
            // Before anything is opened or dressed: a new version may have waited for just this moment.
            if (Update.Look(AppleMusic.Worn(now, count) || Spotify.Worn, order(), calls[0])) return;
            if (music) AppleMusic.Look(now, count);
            if (spotify) Spotify.Look(now, count);
            var spare = before; before = now; now = spare; known = count;
            if (now.Length < before.Length) now = new int[before.Length];
            first = false;
            // Everything that was only needed to get going may leave the memory again.
            if (++turns == 40 || turns%2400 == 0) { GC.Collect(); SetProcessWorkingSetSize(new IntPtr(-1), new IntPtr(-1), new IntPtr(-1)); }
            int call = WaitHandle.WaitAny(calls, AppleMusic.Busy || Spotify.Busy ? 100 : 250);
            if (call == 0) return;
            if (call == 1) AppleMusic.WantNow = true;
            if (call == 2) Spotify.WantNow = true;
        }
    }
    // The numbers of all programs that run now.
    public static int[] All()
    {
        int used;
        var ids = new int[1024];
        while (EnumProcesses(ids, ids.Length*4, out used) && used == ids.Length*4) ids = new int[ids.Length*2];
        Array.Resize(ref ids, used/4);
        return ids;
    }
    public static bool Alive(int[] ids, int count, int id) { return id != 0 && Array.BinarySearch(ids, 0, count, id) >= 0; }
    static DateTime since = DateTime.MaxValue;
    static bool New(int id)
    {
        if (since == DateTime.MaxValue) return false;
        try { using (var one = Process.GetProcessById(id)) return one.StartTime.ToUniversalTime() >= since; } catch (Exception) { return false; }
    }

    public static string PathOf(int id)
    {
        IntPtr process = OpenProcess(LimitedInformation, false, id);
        if (process == IntPtr.Zero) return null;
        try
        {
            var name = new StringBuilder(1024);
            int size = name.Capacity;
            return QueryFullProcessImageName(process, 0, name, ref size) ? name.ToString() : null;
        }
        finally { CloseHandle(process); }
    }
    // What a program was started with.
    public static string CommandLineOf(int id)
    {
        IntPtr process = OpenProcess(LimitedInformation, false, id), data = IntPtr.Zero;
        if (process == IntPtr.Zero) return null;
        try
        {
            int used;
            NtQueryInformationProcess(process, 60, IntPtr.Zero, 0, out used);
            if (used <= 0 || used > 1 << 20) return null;
            data = Marshal.AllocHGlobal(used);
            if (NtQueryInformationProcess(process, 60, data, used, out used) != 0) return null;
            int length = (ushort)Marshal.ReadInt16(data);
            IntPtr text = Marshal.ReadIntPtr(data, 8);
            return text == IntPtr.Zero ? "" : Marshal.PtrToStringUni(text, length/2);
        }
        finally { Marshal.FreeHGlobal(data); CloseHandle(process); }
    }
}
