// Where everything goes, and which of the two apps this PC has.
using System;
using System.Diagnostics;
using System.IO;
using System.Text.RegularExpressions;
using Microsoft.Win32;

static class Places
{
    public const string Name = "Plaster", Version = "1.0.0", Helper = "Studio Helper.exe", Panel = "Plaster.exe";

    // Tests put everything into a folder of their own and leave the PC alone.
    static readonly string test = Environment.GetEnvironmentVariable("PLASTER_TEST");
    public static readonly bool Testing = !string.IsNullOrEmpty(test);
    static string Of(Environment.SpecialFolder folder, string name) { return Testing ? Path.Combine(test, name) : Environment.GetFolderPath(folder); }

    public static readonly string Home = Path.Combine(Of(Environment.SpecialFolder.LocalApplicationData, "Local"), @"Programs\Plaster");
    public static readonly string Menu = Path.Combine(Of(Environment.SpecialFolder.Programs, "Menu"), Name);
    static readonly string startup = Of(Environment.SpecialFolder.Startup, "Startup");
    public static readonly string AutoStart = Path.Combine(startup, "Plaster theme.lnk");
    // The same thing, from the time when the theme was only a folder.
    public static readonly string OldAutoStart = Path.Combine(startup, "Apple Music Studio theme.lnk");
    public static readonly string Entries = Testing ? @"Software\Plaster Test"+Work.Copy+@"\Uninstall" : @"Software\Microsoft\Windows\CurrentVersion\Uninstall";
    public static readonly string MusicFonts = Path.Combine(Of(Environment.SpecialFolder.LocalApplicationData, "Local"), @"Packages\"+Versions.AppleMusicFamily+@"\LocalState\StudioFonts");

    public static string In(string name) { return Path.Combine(Home, name); }

    // What is there already. The switches are files, so the helper sees a change at once.
    public static string Installed { get { try { return File.ReadAllText(In("version.txt")).Trim(); } catch (Exception) { return null; } } }
    public static bool HasMusic { get { return Installed != null && !File.Exists(In(@"native\off")); } }
    public static bool HasSpotify { get { return Installed != null && !File.Exists(In(@"spotify\off")); } }
}

static class Apps
{
    // Tests can pretend: "music=1.1795.14597.0;spotify=1.2.3".
    static readonly string pretend = Places.Testing ? Environment.GetEnvironmentVariable("PLASTER_APPS") : null;
    static string Pretended(string app) { var found = Regex.Match(pretend, @"(?:^|;)"+app+"=([^;]*)"); return found.Success && found.Groups[1].Length > 0 ? found.Groups[1].Value : null; }

    // Windows lists the Store apps of this account there, with their versions in the names.
    static string Package(string pattern)
    {
        Version best = null;
        using (var list = Registry.CurrentUser.OpenSubKey(@"Software\Classes\Local Settings\Software\Microsoft\Windows\CurrentVersion\AppModel\Repository\Packages"))
        {
            if (list == null) return null;
            foreach (string name in list.GetSubKeyNames())
            {
                var found = Regex.Match(name, "^"+pattern+@"_(\d+\.\d+\.\d+\.\d+)_(x64|x86|arm64)__", RegexOptions.IgnoreCase);
                Version version;
                if (found.Success && System.Version.TryParse(found.Groups[1].Value, out version) && (best == null || version > best)) best = version;
            }
        }
        return best == null ? null : best.ToString();
    }
    public static string Music() { return pretend != null ? Pretended("music") : Package(Regex.Escape(Versions.AppleMusicPackage)); }
    public static bool Knows(string music) { return Array.IndexOf(Versions.AppleMusic, music) >= 0; }

    public static string Spotify()
    {
        if (pretend != null) return Pretended("spotify");
        string store = Package(@"SpotifyAB\.SpotifyMusic");
        if (store != null) return store;
        string own = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), @"Spotify\Spotify.exe");
        try { return File.Exists(own) ? FileVersionInfo.GetVersionInfo(own).FileVersion ?? "" : null; } catch (Exception) { return null; }
    }
    public static bool Runs(string name)
    {
        if (pretend != null) return false;
        var all = Process.GetProcessesByName(name);
        foreach (var one in all) one.Dispose();
        return all.Length > 0;
    }
}
