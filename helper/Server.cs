// Gives the theme's own pages and pictures to Apple Music, on this PC only (127.0.0.1).
using System;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading.Tasks;

static class Server
{
    // Tests run a second copy on a port of its own.
    public static readonly int Port = int.Parse(Environment.GetEnvironmentVariable("APPLE_MUSIC_STUDIO_PORT") ?? "4189");
    public static readonly string Copy = Port == 4189 ? "" : "."+Port;
    static readonly string Host = "127.0.0.1:"+Port;
    const string Plain = "application/json; charset=utf-8", SpotifyPage = "https://xpui.app.spotify.com";
    static readonly Dictionary<string, string> Types = new Dictionary<string, string> {
        { ".html", "text/html; charset=utf-8" }, { ".css", "text/css; charset=utf-8" }, { ".js", "text/javascript; charset=utf-8" },
        { ".json", Plain }, { ".jpg", "image/jpeg" }, { ".avif", "image/avif" }, { ".png", "image/png" }, { ".bin", "application/octet-stream" }, { ".ttf", "font/ttf" } };

    // Pages and scripts are read again every time. The rendered plaster is large and rarely
    // changes, so the browser may keep it and only asks whether it is still the same.
    static readonly HashSet<string> pages = new HashSet<string>(("index.html style.css colours.js scene.js studio.js fullscreen-artwork.html fullscreen-artwork.css fullscreen-artwork.js "+
        "gallery.html gallery.css gallery.js gallery-lyrics.js chalk.js beat.js lights.js mainstage.js square-plan.js square-life.js square-words.js square.js globe-plan.js globe-life.js globe.js fullscreen-input.html fullscreen-input.css fullscreen-input.js").Split(' '));
    static readonly HashSet<string> pieces = Pieces();
    static HashSet<string> Pieces()
    {
        var all = new HashSet<string> { "plaster/breaks.json", "fonts/ArchivoBlack-Regular.ttf", "fonts/Anton-Regular.ttf" };
        foreach (string size in new[] { "wide", "screen" }) { all.Add("plaster/"+size+"-tint.jpg"); for (int wall = 0; wall < 5; wall++) { all.Add("plaster/"+size+"-"+wall+".jpg"); all.Add("plaster/"+size+"-"+wall+"-small.jpg"); } }
        foreach (string stage in new[] { "dj-2026-", "dj-2018-" }) for (int sheet = 0; sheet < 4; sheet++) { all.Add("plaster/"+stage+sheet+".jpg"); all.Add("plaster/"+stage+sheet+"-small.jpg"); }
        foreach (string size in new[] { "", "-small" }) all.Add("plaster/dj-crowd"+size+".jpg");
        foreach (string view in "a n1 n2 n3 n4 n5 n6 n7 n8 n9 n10 s1 s2 s3 s4 s5 s6 around".Split(' ')) { all.Add("plaster/building-"+view+"-map.png"); for (int sheet = 0; sheet < 4; sheet++) all.Add("plaster/building-"+view+"-"+sheet+".avif"); }
        all.Add("plaster/building-life.png");
        foreach (string one in "globe-0.avif globe-1.avif globe-2.avif globe-3.avif globe-map.png globe-life.png globe-road.png".Split(' ')) all.Add("plaster/"+one); all.Add("plaster/bar.png");
        // The same pieces in white and in dark plaster. The other colours are made from these (Colours.cs).
        foreach (string plaster in new[] { "plaster/", "plaster/dark/" })
        {
            foreach (string name in "page-break shelf-break cover".Split(' ')) all.Add(plaster+name+".png");
            foreach (string word in "home new radio library playlists search colour".Split(' ')) { all.Add(plaster+"word-"+word+".png"); all.Add(plaster+"word-ash-"+word+".png"); }
            foreach (string word in "recently-added artists albums songs".Split(' ')) { all.Add(plaster+"shelf-"+word+".png"); all.Add(plaster+"shelf-ash-"+word+".png"); }
        }
        foreach (string name in "pp2 lp70 e12 cd tape chip".Split(' ')) all.Add("plaster/break-"+name+".bin");
        return all;
    }
    public static string TypeOf(string name)
    {
        string type;
        return Types.TryGetValue(Path.GetExtension(name), out type) ? type : "application/octet-stream";
    }
    // The file behind a name, or nothing: only what is on the lists is ever given out.
    // `colour` says which plaster it has to be cast in, when that is neither the white nor the dark one.
    public static string Find(string name, bool spotify, out bool piece, out Colour colour)
    {
        colour = null;
        string[] part = name.Split('/');
        if (part.Length == 3 && part[0] == "plaster" && part[1] != "dark" && part[2].EndsWith(".png") && (colour = Colour.Of(part[1])) != null)
            name = "plaster/"+(colour.Dark && part[2] != "bar.png" ? "dark/" : "")+part[2];      // the bar is dark concrete with every plaster
        piece = pieces.Contains(name);
        if (!piece && !pages.Contains(name) && !(spotify && Spotify.Files.Contains(name))) return null;
        string file = Path.Combine(Helper.Root, name.Replace('/', '\\'));
        return File.Exists(file) ? file : null;
    }

    // Every program that the helper opens would get these connections too, and then hold the port for as long
    // as it runs, even when this helper has long been replaced by a new one.
    [DllImport("kernel32.dll")] static extern bool SetHandleInformation(IntPtr handle, uint which, uint value);
    static void Own(Socket socket) { SetHandleInformation(socket.Handle, 1, 0); }

    public static void Start()
    {
        Task.Run(async () =>
        {
            while (true)
            {
                var listener = new TcpListener(IPAddress.Loopback, Port);
                try
                {
                    listener.ExclusiveAddressUse = true;
                    listener.Start(64);
                    Own(listener.Server);
                    Helper.Log("pages ready on "+Host);
                    while (true) { var client = await listener.AcceptTcpClientAsync(); Own(client.Client); var ignored = Talk(client); }
                }
                catch (Exception problem) { Helper.Log("pages: "+problem.Message); }
                try { listener.Stop(); } catch (Exception) { }
                await Task.Delay(2000);     // an older server may still hold the port
            }
        });
    }

    sealed class Request
    {
        public string Method, Target, Path, Body;
        public readonly Dictionary<string, string> Head = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        public string this[string name] { get { string value; return Head.TryGetValue(name, out value) ? value : null; } }
    }

    static async Task Talk(TcpClient client)
    {
        try
        {
            using (client)
            {
                client.NoDelay = true;
                var stream = client.GetStream();
                var buffer = new byte[8192];
                int filled = 0;
                while (true)
                {
                    int end;
                    while ((end = EndOfHead(buffer, filled)) < 0)
                    {
                        if (filled == buffer.Length) { if (filled >= 65536) return; Array.Resize(ref buffer, filled*2); }
                        int read = await ReadSome(stream, buffer, filled);
                        if (read == 0) return;
                        filled += read;
                    }
                    var request = Parse(Encoding.ASCII.GetString(buffer, 0, end));
                    if (request == null) return;
                    int body;
                    int.TryParse(request["Content-Length"] ?? "0", out body);
                    if (body < 0 || body > 1024 || request["Transfer-Encoding"] != null) { await Reply(stream, 413, "{\"error\":\"Command too large\"}", false); return; }
                    while (filled < end+4+body)
                    {
                        if (filled == buffer.Length) Array.Resize(ref buffer, filled+2048);
                        int read = await ReadSome(stream, buffer, filled);
                        if (read == 0) return;
                        filled += read;
                    }
                    request.Body = Encoding.UTF8.GetString(buffer, end+4, body);
                    Buffer.BlockCopy(buffer, end+4+body, buffer, 0, filled-end-4-body);
                    filled -= end+4+body;
                    if (request.Path == "/float" && request["Sec-WebSocket-Key"] != null)
                    {
                        if (request["Host"] != Host || request["Origin"] != "http://"+Host) { await Reply(stream, 403, "{\"error\":\"Local access only\"}", false); return; }
                        await Greet(stream, request);
                        await Float.Talk(stream);
                        return;
                    }
                    if (request.Path == "/sound" && request["Sec-WebSocket-Key"] != null)
                    {
                        if (request["Host"] != Host || request["Origin"] != "http://"+Host) { await Reply(stream, 403, "{\"error\":\"Local access only\"}", false); return; }
                        await Greet(stream, request);
                        await Sound.Talk(stream);
                        return;
                    }
                    bool stay = !string.Equals(request["Connection"], "close", StringComparison.OrdinalIgnoreCase);
                    await Answer(stream, request, stay);
                    if (!stay) return;
                }
            }
        }
        catch (Exception) { }       // the browser went away
    }
    static Task Greet(NetworkStream stream, Request request)
    {
        byte[] yes = Encoding.ASCII.GetBytes("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: "+Float.Accept(request["Sec-WebSocket-Key"])+"\r\n\r\n");
        return stream.WriteAsync(yes, 0, yes.Length);
    }
    static async Task<int> ReadSome(NetworkStream stream, byte[] buffer, int at)
    {
        var read = stream.ReadAsync(buffer, at, buffer.Length-at);
        return await Task.WhenAny(read, Task.Delay(60000)) == read ? await read : 0;
    }
    static int EndOfHead(byte[] data, int filled)
    {
        for (int i = 0; i+3 < filled; i++) if (data[i] == 13 && data[i+1] == 10 && data[i+2] == 13 && data[i+3] == 10) return i;
        return -1;
    }
    static Request Parse(string head)
    {
        string[] lines = head.Split(new[] { "\r\n" }, StringSplitOptions.None), first = lines[0].Split(' ');
        if (first.Length != 3 || !first[1].StartsWith("/")) return null;
        var request = new Request { Method = first[0], Target = first[1], Path = first[1].Split('?')[0] };
        for (int i = 1; i < lines.Length; i++)
        {
            int colon = lines[i].IndexOf(':');
            if (colon <= 0) return null;
            string name = lines[i].Substring(0, colon);
            if (request.Head.ContainsKey(name)) { if (name.Equals("Host", StringComparison.OrdinalIgnoreCase)) return null; continue; }
            request.Head[name] = lines[i].Substring(colon+1).Trim();
        }
        return request;
    }

    static async Task Answer(NetworkStream stream, Request request, bool stay)
    {
        // Only pages that came from here may ask, never a site in a browser. The one exception is the
        // page of the floating record, and that shows itself only inside Spotify's own.
        bool inside = request.Path == "/fullscreen-artwork.html" && request["Sec-Fetch-Dest"] == "iframe";
        if (request["Host"] != Host || request["Sec-Fetch-Site"] == "cross-site" && !inside) { await Reply(stream, 403, "{\"error\":\"Local access only\"}", stay); return; }
        if (request.Method == "HEAD") { await Send(stream, 404, Plain, null, null, 0, stay); return; }
        string problem = null;
        try
        {
            if (request.Method == "GET")
            {
                bool piece;
                Colour colour;
                string file = Find(request.Path == "/" ? "index.html" : request.Path.Substring(1), false, out piece, out colour);
                if (file != null)
                {
                    string mark = piece ? Mark(file, colour) : null;
                    if (piece && request["If-None-Match"] == mark) { await Send(stream, 304, TypeOf(file), mark, null, 0, stay); return; }
                    if (colour != null) { using (var data = new MemoryStream(colour.Cast(file))) await Send(stream, 200, TypeOf(file), mark, data, data.Length, stay); return; }
                    using (var data = new FileStream(file, FileMode.Open, FileAccess.Read, FileShare.ReadWrite|FileShare.Delete, 65536)) await Send(stream, 200, TypeOf(file), mark, data, data.Length, stay, inside ? SpotifyPage : "'none'");
                    return;
                }
                if (request.Path == "/state") { await Reply(stream, 200, await Media.State(), stay); return; }
                var cover = request.Path == "/artwork" ? Media.CoverFor(request.Target) : null;
                if (cover != null) { using (var data = new MemoryStream(cover.Bytes)) await Send(stream, 200, cover.Type, null, data, data.Length, stay); return; }
            }
            else if (request.Method == "POST" && request.Path == "/command")
            {
                if (request["Origin"] != "http://"+Host || request["Content-Type"] != "application/json") { await Reply(stream, 403, "{\"error\":\"Use the Studio controls to send commands\"}", stay); return; }
                object told;
                try { told = Json.Read(request.Body); } catch (Exception) { told = null; }
                if (told == null) { await Reply(stream, 400, "{\"error\":\"Invalid JSON\"}", stay); return; }
                string answer = await Media.Command(told);
                await Reply(stream, answer == null ? 400 : 200, answer ?? "{\"error\":\"Invalid command\"}", stay);
                return;
            }
            await Reply(stream, 404, "{\"error\":\"Not found\"}", stay);
            return;
        }
        catch (IOException) { throw; }
        catch (Exception error) { problem = error.Message; }
        Helper.Log("answer to "+request.Path+": "+problem);
        await Reply(stream, 503, "{\"error\":\"Windows media bridge unavailable\"}", stay);
    }
    static string Mark(string file, Colour colour)
    {
        var info = new FileInfo(file);
        return "\""+info.Length.ToString("x")+"-"+info.LastWriteTimeUtc.Ticks.ToString("x")+(colour == null ? "" : "-"+colour.Mark)+"\"";
    }
    static async Task Reply(NetworkStream stream, int status, string json, bool stay)
    {
        using (var data = new MemoryStream(Encoding.UTF8.GetBytes(json))) await Send(stream, status, Plain, null, data, data.Length, stay);
    }
    static async Task Send(NetworkStream stream, int status, string type, string mark, Stream data, long length, bool stay, string around = "'none'")
    {
        string text = status == 200 ? "OK" : status == 304 ? "Not Modified" : status == 403 ? "Forbidden" : status == 404 ? "Not Found" : status == 400 ? "Bad Request" : status == 413 ? "Payload Too Large" : "Service Unavailable";
        byte[] head = Encoding.ASCII.GetBytes("HTTP/1.1 "+status+" "+text+"\r\nContent-Type: "+type+"\r\n"+(mark != null ? "Cache-Control: no-cache\r\nETag: "+mark+"\r\n" : "Cache-Control: no-store\r\n")+
            "X-Content-Type-Options: nosniff\r\nContent-Security-Policy: default-src 'self'; img-src 'self' data:; frame-ancestors "+around+"\r\n"+(status == 304 ? "" : "Content-Length: "+length+"\r\n")+
            "Connection: "+(stay ? "keep-alive" : "close")+"\r\n\r\n");
        await stream.WriteAsync(head, 0, head.Length);
        if (data != null) await data.CopyToAsync(stream, 65536);
    }
}
