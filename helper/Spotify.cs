// The same look on Spotify. Its own files stay untouched: the helper starts Spotify with the
// connection that Chromium has for developers (on this PC only, a new number every time) and
// hands the theme's files over through it, under https://xpui.app.spotify.com/studio/.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Net.WebSockets;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;

static class Spotify
{
    const string Page = "https://xpui.app.spotify.com/", Folder = "studio/";
    public static readonly HashSet<string> Files = new HashSet<string> { "spotify/theme.css", "spotify/theme.js", "spotify/library.js", "spotify/player.js", "spotify/mini.js", "spotify/mini.css" };
    // Runs before anything of Spotify's own page does, and again after every reload.
    static readonly string Begin = "(()=>{if(window.top!==window||window.__studio||!/^https:\\/\\/xpui\\.app\\.spotify\\.com\\//.test(location.href))return;window.__studio={helper:'http://127.0.0.1:"+Server.Port+"'};"+
        "const go=()=>{for(const n of ['colours.js','spotify/theme.js']){const s=document.createElement('script');s.async=false;s.src='/studio/'+n;document.head.append(s)}};"+
        "if(document.head)go();else new MutationObserver((_,o)=>{if(document.head){o.disconnect();go()}}).observe(document,{childList:true,subtree:true})})()";

    const string Undo = "(()=>{window.__studioTheme?.stop();document.querySelectorAll('[href^=\"/studio/\"],[src^=\"/studio/\"]').forEach(e=>e.remove());delete window.__studio;delete window.plasterColours})()";

    public static bool WantNow;
    static int main;                // the process that owns the window
    static int port;                // its connection, 0 without one
    static bool linked, linking;
    static int restarts;
    static DateTime lastRestart, notBefore, since;
    static ClientWebSocket socket;
    static readonly SemaphoreSlim sending = new SemaphoreSlim(1);
    static int numbers;

    public static bool Busy { get { return main != 0 && port != 0 && !linked; } }
    public static bool Worn { get { return main != 0 && port != 0; } }
    public static int Owner { get { return main; } }
    static readonly string Off = Path.Combine(Helper.Root, @"spotify\off");
    static bool On { get { return !File.Exists(Off); } }
    public static void TurnOff() { try { File.WriteAllText(Off, "While this file is here, Spotify keeps its own look.\r\n"); } catch (Exception problem) { Helper.Tell("The theme could not be turned off: "+problem.Message); } }

    // A Spotify process that was not there before.
    public static void Seen(int id, string path, bool wasThereAlready)
    {
        string line = Helper.CommandLineOf(id);
        if (line == null || line.IndexOf("--type=", StringComparison.Ordinal) >= 0 || line.IndexOf("--url=", StringComparison.Ordinal) >= 0) return;
        if (main != 0) return;      // a second start only calls the first window
        var given = Regex.Match(line, @"--remote-debugging-port=(\d+)");
        main = id; since = DateTime.UtcNow;
        port = given.Success ? int.Parse(given.Groups[1].Value) : 0;
        linked = false;
        if (port != 0 || !On) return;
        if (wasThereAlready) { Helper.Log("Spotify is already open without the theme; it gets it the next time it starts"); return; }
        // Just opened, and nothing of it shows yet: begin again with the connection.
        if (DateTime.UtcNow-lastRestart > TimeSpan.FromMinutes(1)) restarts = 0;
        if (++restarts > 2) { Helper.Log("Spotify keeps starting without the connection; it stays as it is"); return; }
        lastRestart = DateTime.UtcNow;
        var rest = Regex.Match(line, "^\\s*(?:\"[^\"]*\"|\\S+)\\s*(.*)$", RegexOptions.Singleline);
        End(id);
        main = port = 0;        // the next one is on its way already
        Start(path, rest.Success ? rest.Groups[1].Value : "");
    }
    public static void Look(int[] ids, int count)
    {
        if (main != 0 && !Helper.Alive(ids, count, main))
        {
            if (port != 0 && DateTime.UtcNow-since > TimeSpan.FromSeconds(6)) restarts = 0;      // that restart was no failure
            main = port = 0; linked = false; Close();
        }
        if (WantNow)
        {
            WantNow = false;
            try { File.Delete(Off); } catch (Exception) { }
            if (main == 0) Start(null, "");
            else if (port == 0) { int id = main; End(id); main = 0; Start(null, ""); }
            else Start(null, "");       // comes forward
        }
        if (linked && !On) Undress();
        if (main == 0 || port == 0 || linked || linking || DateTime.UtcNow < notBefore || !On) return;
        linking = true;
        Task.Run(async () =>
        {
            try { await Link(port); }
            catch (Exception problem) { if (!(problem is WebException || problem is WebSocketException || problem is ObjectDisposedException)) Helper.Log("Spotify: "+problem.Message); }      // it was closed
            finally { linked = false; linking = false; notBefore = DateTime.UtcNow.AddMilliseconds(150); }
        });
    }
    // Turned off while it is open: the page takes everything of ours away again.
    public static void Undress()
    {
        if (!linked) return;
        try { Say("Runtime.evaluate", "{\"expression\":"+Json.Quote(Undo)+"}").Wait(1000); Thread.Sleep(300); } catch (Exception) { }
        Close();
        Helper.Log("Spotify has its own look again");
    }
    static void End(int id)
    {
        try { using (var process = Process.GetProcessById(id)) { process.Kill(); process.WaitForExit(3000); } }
        catch (Exception) { }
    }
    static void Start(string path, string arguments)
    {
        // The Store version may only be started through its own door.
        string alias = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), @"Microsoft\WindowsApps\Spotify.exe"),
            desktop = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), @"Spotify\Spotify.exe");
        string door = path != null && path.IndexOf(@"\WindowsApps\", StringComparison.OrdinalIgnoreCase) < 0 && File.Exists(path) ? path : File.Exists(desktop) && path == null && !Exists(alias) ? desktop : alias;
        var free = new TcpListener(IPAddress.Loopback, 0);
        free.Start();
        int number = ((IPEndPoint)free.LocalEndpoint).Port;
        free.Stop();
        try
        {
            Process.Start(new ProcessStartInfo(door, (arguments+" --remote-debugging-port="+number).Trim()) { UseShellExecute = false }).Dispose();
            Helper.Log("Spotify starts with the theme");
        }
        catch (Exception problem) { Helper.Tell("Spotify does not start: "+problem.Message); }
    }
    static bool Exists(string file) { try { File.GetAttributes(file); return true; } catch (Exception) { return false; } }

    public static void Close()
    {
        var old = socket;
        socket = null;
        if (old != null) try { old.Abort(); old.Dispose(); } catch (Exception) { }
    }

    // ---- The connection -------------------------------------------------------------
    static async Task Link(int port)
    {
        string list;
        using (var web = new WebClient { Proxy = null }) list = await web.DownloadStringTaskAsync("http://127.0.0.1:"+port+"/json/list");
        string address = null;
        foreach (object target in (List<object>)Json.Read(list))
            if ((string)Json.Get(target, "type") == "page" && ((string)Json.Get(target, "url") ?? "").StartsWith(Page)) address = (string)Json.Get(target, "webSocketDebuggerUrl");
        if (address == null) return;
        using (var link = new ClientWebSocket())
        {
            link.Options.Proxy = null;
            link.Options.SetBuffer(65536, 16384);
            await link.ConnectAsync(new Uri(address), CancellationToken.None);
            socket = link;
            await Say("Fetch.enable", "{\"patterns\":[{\"urlPattern\":\""+Page+Folder+"*\"}]}");
            await Say("Page.enable", "{}");
            await Say("Page.addScriptToEvaluateOnNewDocument", "{\"source\":"+Json.Quote(Begin)+"}");
            await Say("Runtime.evaluate", "{\"expression\":"+Json.Quote(Begin)+"}");
            linked = true;
            Helper.Log("theme is on Spotify "+main);
            var part = new byte[16384];
            var whole = new MemoryStream();
            while (link.State == WebSocketState.Open)
            {
                var got = await link.ReceiveAsync(new ArraySegment<byte>(part), CancellationToken.None);
                if (got.MessageType == WebSocketMessageType.Close) break;
                whole.Write(part, 0, got.Count);
                if (!got.EndOfMessage) continue;
                string text = Encoding.UTF8.GetString(whole.GetBuffer(), 0, (int)whole.Length);
                whole.SetLength(0);
                if (text.IndexOf("\"Fetch.requestPaused\"", StringComparison.Ordinal) < 0) continue;
                object message = Json.Read(text);
                if ((string)Json.Get(message, "method") == "Fetch.requestPaused") await Give((string)Json.Get(message, "params", "requestId"), (string)Json.Get(message, "params", "request", "url"));
            }
        }
        Helper.Log("Spotify's page is gone");
    }
    static Task Say(string method, string parameters)
    {
        return Send(Encoding.UTF8.GetBytes("{\"id\":"+Interlocked.Increment(ref numbers)+",\"method\":\""+method+"\",\"params\":"+parameters+"}"));
    }
    static async Task Send(byte[] message)
    {
        var link = socket;
        if (link == null) return;
        await sending.WaitAsync();
        try { await link.SendAsync(new ArraySegment<byte>(message), WebSocketMessageType.Text, true, CancellationToken.None); }
        finally { sending.Release(); }
    }
    // Over Spotify's own window buttons the page loses sight of the pointer, so it asks here where it is:
    // two parts of the page's width and height, "menu" while one of Spotify's menus is open, nothing elsewhere.
    [StructLayout(LayoutKind.Sequential)] struct Spot { public int X, Y; }
    [StructLayout(LayoutKind.Sequential)] struct Box { public int Left, Top, Right, Bottom; }
    delegate bool EachWindow(IntPtr window, IntPtr data);
    [DllImport("user32.dll")] static extern bool GetCursorPos(out Spot at);
    [DllImport("user32.dll")] static extern IntPtr WindowFromPoint(Spot at);
    [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr window, int kind);
    [DllImport("user32.dll")] static extern int GetWindowThreadProcessId(IntPtr window, out int process);
    [DllImport("user32.dll")] static extern bool EnumWindows(EachWindow each, IntPtr data);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr window);
    [DllImport("user32.dll")] static extern bool GetClientRect(IntPtr window, out Box box);
    [DllImport("user32.dll")] static extern bool ClientToScreen(IntPtr window, ref Spot at);
    static string Pointer()
    {
        IntPtr page = IntPtr.Zero;
        Box size = new Box();
        int others = 0, owner;
        EnumWindows((window, data) =>
        {
            Box box;
            if (!IsWindowVisible(window) || GetWindowThreadProcessId(window, out owner) == 0 || owner != main || !GetClientRect(window, out box) || box.Right < 40 || box.Bottom < 40) return true;
            if (page != IntPtr.Zero) others++;
            if (page == IntPtr.Zero || box.Right*box.Bottom > size.Right*size.Bottom) { page = window; size = box; }
            return true;
        }, IntPtr.Zero);
        if (others > 0) return "menu";
        Spot at, corner = new Spot();
        if (page == IntPtr.Zero || !GetCursorPos(out at) || GetAncestor(WindowFromPoint(at), 2) != page || !ClientToScreen(page, ref corner)) return "";
        return ((double)(at.X-corner.X)/size.Right).ToString("0.#####", CultureInfo.InvariantCulture)+" "+((double)(at.Y-corner.Y)/size.Bottom).ToString("0.#####", CultureInfo.InvariantCulture);
    }
    // One of the theme's files, in the shape the connection wants it.
    static async Task Give(string request, string address)
    {
        string name = new Uri(address).AbsolutePath.Substring(1+Folder.Length), file;
        // How the music sounds right now (Sound.cs). The answer waits for the next numbers, and the files must not wait for it.
        if (name == "sound") { var later = Hear(request); return; }
        bool piece, pointer = name == "pointer";
        Colour colour;
        file = Server.Find(name, true, out piece, out colour);
        await Hand(request, file == null && !pointer ? 404 : 200, Server.TypeOf(name), piece, pointer ? Encoding.ASCII.GetBytes(Pointer()) : file == null ? new byte[0] : colour != null ? colour.Cast(file) : File.ReadAllBytes(file));
    }
    static async Task Hear(string request)
    {
        try { await Hand(request, 200, "application/octet-stream", false, await Sound.Next()); }
        catch (Exception) { }       // the page is gone
    }
    static async Task Hand(string request, int code, string type, bool keep, byte[] data)
    {
        byte[] head = Encoding.UTF8.GetBytes("{\"id\":"+Interlocked.Increment(ref numbers)+",\"method\":\"Fetch.fulfillRequest\",\"params\":{\"requestId\":"+Json.Quote(request)+",\"responseCode\":"+code+
            ",\"responseHeaders\":[{\"name\":\"Content-Type\",\"value\":\""+type+"\"},{\"name\":\"Cache-Control\",\"value\":\""+(keep ? "max-age=86400" : "no-store")+"\"}],\"body\":\"");
        // The picture is written into the message directly; a text of it would take three times the memory.
        int long_ = (data.Length+2)/3*4;
        var message = new byte[head.Length+long_+3];
        Buffer.BlockCopy(head, 0, message, 0, head.Length);
        var letters = new char[4*12288];
        for (int at = 0, to = head.Length; at < data.Length; at += 3*12288)
        {
            int count = Convert.ToBase64CharArray(data, at, Math.Min(3*12288, data.Length-at), letters, 0);
            to += Encoding.ASCII.GetBytes(letters, 0, count, message, to);
        }
        message[message.Length-3] = (byte)'"'; message[message.Length-2] = (byte)'}'; message[message.Length-1] = (byte)'}';
        await Send(message);
    }
}
