// Studio Helper: the one small program behind the plaster theme.
//  - gives the player's pages to Apple Music and tells them what is playing (Server.cs, Media.cs)
//  - puts the theme on Apple Music whenever it starts (AppleMusic.cs)
//  - puts the same look on Spotify (Spotify.cs)
// "Build Helper.ps1" makes it with the compiler every Windows brings along, so it is plain C# 5.
using System;
using System.Collections.Generic;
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
            Log("helper started");
            try
            {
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
        // Tests run only what they need, and leave the other app alone.
        string apps = Environment.GetEnvironmentVariable("STUDIO_APPS") ?? "music spotify";
        bool music = apps.Contains("music"), spotify = apps.Contains("spotify");
        if (!music && !spotify) { calls[0].WaitOne(); return; }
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
                if (path == null) continue;
                if (music && path.EndsWith(@"\AppleMusic.exe", StringComparison.OrdinalIgnoreCase)) AppleMusic.Seen(now[i], path);
                else if (spotify && path.EndsWith(@"\Spotify.exe", StringComparison.OrdinalIgnoreCase)) Spotify.Seen(now[i], path, first);
            }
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
    public static bool Alive(int[] ids, int count, int id) { return id != 0 && Array.BinarySearch(ids, 0, count, id) >= 0; }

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

// ---- Just enough JSON ---------------------------------------------------------------
static class Json
{
    public static string Quote(string text)
    {
        if (text == null) return "null";
        var out_ = new StringBuilder(text.Length+2).Append('"');
        foreach (char c in text)
        {
            if (c == '"' || c == '\\') out_.Append('\\').Append(c);
            else if (c < 32 || c == '\u2028' || c == '\u2029') out_.Append("\\u").Append(((int)c).ToString("x4"));
            else out_.Append(c);
        }
        return out_.Append('"').ToString();
    }
    public static string Number(double value) { return double.IsNaN(value) || double.IsInfinity(value) ? "0" : value.ToString("R", CultureInfo.InvariantCulture); }

    // Objects become Dictionary<string, object>, lists List<object>, numbers double.
    public static object Read(string text)
    {
        int at = 0;
        object value = Value(text, ref at, 0);
        Space(text, ref at);
        if (at != text.Length) throw new FormatException("JSON goes on after its end");
        return value;
    }
    public static object Get(object from, params string[] path)
    {
        foreach (string name in path)
        {
            var map = from as Dictionary<string, object>;
            if (map == null || !map.TryGetValue(name, out from)) return null;
        }
        return from;
    }
    static void Space(string s, ref int at) { while (at < s.Length && s[at] <= ' ') at++; }
    static object Value(string s, ref int at, int depth)
    {
        Space(s, ref at);
        if (at >= s.Length || depth > 64) throw new FormatException("JSON ends too early");
        char c = s[at];
        if (c == '{')
        {
            var map = new Dictionary<string, object>();
            at++;
            Space(s, ref at);
            if (at < s.Length && s[at] == '}') { at++; return map; }
            while (true)
            {
                Space(s, ref at);
                string name = Text(s, ref at);
                Space(s, ref at);
                if (at >= s.Length || s[at++] != ':') throw new FormatException("JSON misses a colon");
                map[name] = Value(s, ref at, depth+1);
                Space(s, ref at);
                if (at >= s.Length) throw new FormatException("JSON ends too early");
                if (s[at] == ',') { at++; continue; }
                if (s[at++] == '}') return map;
                throw new FormatException("JSON misses a comma");
            }
        }
        if (c == '[')
        {
            var list = new List<object>();
            at++;
            Space(s, ref at);
            if (at < s.Length && s[at] == ']') { at++; return list; }
            while (true)
            {
                list.Add(Value(s, ref at, depth+1));
                Space(s, ref at);
                if (at >= s.Length) throw new FormatException("JSON ends too early");
                if (s[at] == ',') { at++; continue; }
                if (s[at++] == ']') return list;
                throw new FormatException("JSON misses a comma");
            }
        }
        if (c == '"') return Text(s, ref at);
        if (string.CompareOrdinal(s, at, "true", 0, 4) == 0) { at += 4; return true; }
        if (string.CompareOrdinal(s, at, "false", 0, 5) == 0) { at += 5; return false; }
        if (string.CompareOrdinal(s, at, "null", 0, 4) == 0) { at += 4; return null; }
        int from = at;
        while (at < s.Length && "+-0123456789.eE".IndexOf(s[at]) >= 0) at++;
        return double.Parse(s.Substring(from, at-from), NumberStyles.Float, CultureInfo.InvariantCulture);
    }
    static string Text(string s, ref int at)
    {
        if (at >= s.Length || s[at] != '"') throw new FormatException("JSON misses a text");
        int from = ++at;
        while (at < s.Length && s[at] != '"' && s[at] != '\\') at++;
        if (at < s.Length && s[at] == '"') return s.Substring(from, at++-from);
        var out_ = new StringBuilder().Append(s, from, at-from);
        while (at < s.Length)
        {
            char c = s[at++];
            if (c == '"') return out_.ToString();
            if (c != '\\') { out_.Append(c); continue; }
            if (at >= s.Length) break;
            c = s[at++];
            if (c == 'n') out_.Append('\n');
            else if (c == 't') out_.Append('\t');
            else if (c == 'r') out_.Append('\r');
            else if (c == 'b') out_.Append('\b');
            else if (c == 'f') out_.Append('\f');
            else if (c == 'u' && at+4 <= s.Length) { out_.Append((char)int.Parse(s.Substring(at, 4), NumberStyles.HexNumber, CultureInfo.InvariantCulture)); at += 4; }
            else out_.Append(c);
        }
        throw new FormatException("JSON text does not end");
    }
}
