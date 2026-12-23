// New versions. The newest release of the project on GitHub says which one there is. Its setup is brought into
// the folder "update", checked, and then does the rest itself.
//   Plaster.exe --check     once a day from the helper, which puts it in when no app wears the look (helper/Update.cs)
//   UPDATE in the window    brings it and puts it in at once
// GitHub learns what every website learns, the internet address of the PC, and nothing else.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Net;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;

class Release { public string Version, Address, Sum; public long Size; }

static class Updates
{
    static readonly string Folder = Places.In("update"), Waiting = Path.Combine(Folder, Places.Setup), Last = Path.Combine(Folder, "last.txt"), Tried = Path.Combine(Folder, "tried.txt");
    public const string Product = "Plaster for Apple Music and Spotify";

    // 0: nothing to do, 10: a newer version lies ready, 1: no answer. One line says what happened, for the helper's log.
    public static int Check()
    {
        try
        {
            if (Places.Installed == null) return 0;
            Directory.CreateDirectory(Folder);
            var news = Newest();
            string found = "nothing newer than "+Places.Installed;
            if (news != null && Tries(news.Version) >= 3) { found = "version "+news.Version+" did not go in three times, so it is left out"; news = null; }
            if (news == null && File.Exists(Waiting)) { File.Delete(Waiting); found += "; the one that lay ready is thrown away"; }      // it was withdrawn
            if (news != null)
            {
                if (!Right(Waiting, news) && Metered()) { Console.Error.WriteLine("version "+news.Version+" is out and waits for a connection without a data limit"); return 0; }
                Fetch(news, part => { }, !Places.Testing);
                found = "version "+news.Version+" lies ready and goes in once the apps are closed";
            }
            File.WriteAllText(Last, DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture)+"  "+found+"\r\n");
            Console.Error.WriteLine(found);
            return news == null ? 0 : 10;
        }
        catch (Exception problem) { Console.Error.WriteLine("no new version could be brought: "+problem.Message); return 1; }
    }
    static int Tries(string version) { try { return Array.FindAll(File.ReadAllLines(Tried), line => line == version).Length; } catch (IOException) { return 0; } }

    // The newest version there is, or nothing when this PC has it already.
    public static Release Newest()
    {
        object news;
        using (var reply = Ask(Places.Releases, "application/vnd.github+json"))
        using (var text = new StreamReader(reply.GetResponseStream(), Encoding.UTF8))
        {
            var letters = new char[1 << 20];
            news = Json.Read(new string(letters, 0, text.ReadBlock(letters, 0, letters.Length)));
        }
        var tag = Regex.Match((string)Json.Get(news, "tag_name") ?? "", @"^v(\d+\.\d+\.\d+)$");
        if (!tag.Success) throw new InvalidDataException("GitHub names no version.");
        string version = tag.Groups[1].Value;
        if (Places.Compare(version, Places.Installed) <= 0) return null;
        foreach (object file in (List<object>)Json.Get(news, "assets"))
        {
            if ((string)Json.Get(file, "name") != Places.Setup) continue;
            var sum = Regex.Match((string)Json.Get(file, "digest") ?? "", "^sha256:([0-9a-f]{64})$");
            if (!sum.Success) throw new InvalidDataException("GitHub names no checksum for version "+version+".");
            return new Release { Version = version, Address = (string)Json.Get(file, "browser_download_url"), Size = (long)(double)Json.Get(file, "size"), Sum = sum.Groups[1].Value };
        }
        throw new InvalidDataException("Version "+version+" has no setup.");
    }

    // Brings the new setup. It gets its real name only once it is whole and is what GitHub says it should be.
    public static string Fetch(Release news, Action<double> tell, bool gently)
    {
        if (Right(Waiting, news)) return Waiting;
        Directory.CreateDirectory(Folder);
        foreach (string rest in Directory.GetFiles(Folder, "*.part")) try { File.Delete(rest); } catch (IOException) { }      // cut off earlier; one that is still being written stays
        string part = Path.Combine(Folder, Guid.NewGuid().ToString("N")+".part");
        try
        {
            using (var reply = Ask(news.Address, "*/*"))
            using (var from = reply.GetResponseStream())
            using (var to = new FileStream(part, FileMode.CreateNew))
            {
                var piece = new byte[65536];
                long done = 0;
                for (int n; (n = from.Read(piece, 0, piece.Length)) > 0; tell((double)done/news.Size))
                {
                    if ((done += n) > news.Size) break;
                    to.Write(piece, 0, n);
                    if (gently) Thread.Sleep(15);       // a short rest after every piece, so the music keeps its share of the line
                }
                to.Flush(true);
            }
            if (!Right(part, news)) throw new InvalidDataException("Version "+news.Version+" did not arrive the way GitHub lists it, so it was thrown away. Please try again later.");
            File.Delete(Waiting);
            File.Move(part, Waiting);
        }
        finally { File.Delete(part); }
        return Waiting;
    }
    static bool Right(string file, Release news)
    {
        var there = new FileInfo(file);
        if (!there.Exists || there.Length != news.Size) return false;
        using (var sum = new SHA256CryptoServiceProvider())
        using (var from = there.OpenRead())
            if (BitConverter.ToString(sum.ComputeHash(from)).Replace("-", "").ToLowerInvariant() != news.Sum) return false;
        var says = FileVersionInfo.GetVersionInfo(file);
        return says.ProductName == Product && says.FileVersion == news.Version+".0";
    }

    // The new setup puts itself in, with the choices of this window. Here is only waited for it.
    public static void Run(string setup, Choice choice)
    {
        string with = "--quiet"+(choice.Music ? " --music" : "")+(choice.Spotify ? " --spotify" : "")+(choice.Always ? " --always" : "")+(choice.Updates ? "" : " --no-updates");
        using (var work = Process.Start(new ProcessStartInfo(setup, with) { UseShellExecute = false, WorkingDirectory = Places.Home }))
            if (!work.WaitForExit(180000) || work.ExitCode != 0) throw new InvalidOperationException("The new version did not go in, so you keep the one you have. Please try again later.");
    }

    // ---- The connection ---------------------------------------------------------------------
    static HttpWebResponse Ask(string address, string kind)
    {
        ServicePointManager.SecurityProtocol = SecurityProtocolType.Tls12;
        var ask = (HttpWebRequest)WebRequest.Create(Safe(new Uri(address)));
        ask.UserAgent = "Plaster";
        ask.Accept = kind;
        ask.Timeout = 15000;
        ask.ReadWriteTimeout = 30000;
        var reply = (HttpWebResponse)ask.GetResponse();
        try { Safe(reply.ResponseUri); } catch (Exception) { reply.Close(); throw; }
        return reply;
    }
    // GitHub sends a download on to another server. That one has to be a proven one too.
    static Uri Safe(Uri address)
    {
        if (address.Scheme != "https" && !(Places.Testing && address.IsLoopback)) throw new InvalidDataException("This is not a safe address: "+address.Host);
        return address;
    }
    // Windows knows when a connection has a data limit, a phone for example.
    [ComImport, Guid("DCB00008-570F-4A9B-8D69-199FDBA5723B"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface INetworkCostManager { [PreserveSig] int GetCost(out uint cost, IntPtr to); }
    [ComImport, Guid("DCB00C01-570F-4A9B-8D69-199FDBA5723B")] class NetworkListManager { }
    static bool Metered()
    {
        if (Places.Testing) return Environment.GetEnvironmentVariable("PLASTER_METERED") != null;
        uint cost;
        try { return ((INetworkCostManager)new NetworkListManager()).GetCost(out cost, IntPtr.Zero) == 0 && (cost & 0x50006) != 0; } catch (Exception) { return false; }     // fixed, variable, over the limit, roaming
    }
}
