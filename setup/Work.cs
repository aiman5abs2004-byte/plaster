// Copies the theme, sets what the person has chosen, and takes everything away again.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using Microsoft.Win32;

class Choice { public bool Music, Spotify, Always, Updates = true; }

static class Work
{
    static readonly string port = Environment.GetEnvironmentVariable("APPLE_MUSIC_STUDIO_PORT");
    public static readonly string Copy = port == null || port == "4189" ? "" : "."+port;      // tests run beside the real one

    // The setup carries the theme, the small copy that stays on the PC does not.
    static Stream Theme { get { return Assembly.GetExecutingAssembly().GetManifestResourceStream("theme.zip"); } }
    public static bool HasTheme { get { using (var theme = Theme) return theme != null; } }
    // An old setup that somebody opens again must not undo what has come since.
    static bool Brings { get { return HasTheme && Places.Compare(Places.Installed, Places.Version) <= 0; } }

    // `tell` hears how far it is, from 0 to 1.
    public static void Install(Choice choice, Action<double> tell) { Alone(() => Install(choice, tell, "", true)); }
    // An update that comes by itself. Everything stays the way it was chosen, and the shortcuts the way they
    // were left. The next helper gets the order that the one before it had.
    public static void Renew(string order)
    {
        var since = Process.GetCurrentProcess().StartTime.AddSeconds(-1);
        Alone(() =>
        {
            if (Places.Installed == null || Places.Compare(Places.Version, Places.Installed) <= 0) return;
            Install(new Choice { Music = Places.HasMusic, Spotify = Places.HasSpotify, Updates = Places.UpdatesItself }, part => { }, order+" --since "+since.ToFileTimeUtc(), false);
        });
    }
    static void Install(Choice choice, Action<double> tell, string order, bool shortcuts)
    {
        Tidy();
        var fresh = new List<string>();
        bool ended = false;
        string helper = Places.In(Places.Helper), panel = Places.In(Places.Panel);
        try
        {
            // Everything new is written beside the old files first. The helper only has to go for the moment in
            // which they change places.
            if (Brings) Unpack(fresh, tell);
            else if (!File.Exists(helper)) throw new FileNotFoundException("Parts of the theme are missing. Please download the setup again and open it.");
            ended = HelperRuns;
            EndHelper();
            Swap(fresh);
            Switch(@"native\off", choice.Music, "While this file is here, Apple Music keeps its own look.");
            Switch(@"spotify\off", choice.Spotify, "While this file is here, Spotify keeps its own look.");
            KeepUpdated(choice.Updates);
            Away(Places.In(@"update\tried.txt"));
            StartHelper(order);
            ended = false;
            if (shortcuts)
            {
                Directory.CreateDirectory(Places.Menu);
                Link(Path.Combine(Places.Menu, "Apple Music with Plaster.lnk"), choice.Music ? helper : null, "--music", "Opens Apple Music with the plaster look");
                Link(Path.Combine(Places.Menu, "Spotify with Plaster.lnk"), choice.Spotify ? helper : null, "--spotify", "Opens Spotify with the plaster look");
                Link(Path.Combine(Places.Menu, "Plaster.lnk"), panel, "", "Choose the apps again, or remove Plaster");
                KeepAlways(choice.Always);
            }
            using (var entry = Registry.CurrentUser.CreateSubKey(Places.Entries+@"\"+Places.Name))
            {
                entry.SetValue("DisplayName", "Plaster for Apple Music and Spotify");
                entry.SetValue("DisplayVersion", Places.Installed);
                entry.SetValue("DisplayIcon", panel);
                entry.SetValue("InstallLocation", Places.Home);
                entry.SetValue("ModifyPath", "\""+panel+"\"");
                entry.SetValue("UninstallString", "\""+panel+"\" --remove");
                entry.SetValue("QuietUninstallString", "\""+panel+"\" --quiet --remove");
                entry.SetValue("NoRepair", 1, RegistryValueKind.DWord);
                entry.SetValue("EstimatedSize", (int)(Size()/1024), RegistryValueKind.DWord);
            }
        }
        catch (Exception)
        {
            // Whatever went wrong: the look does not go away with it.
            if (ended && File.Exists(helper)) try { StartHelper(order); } catch (Exception) { }
            throw;
        }
        finally { foreach (string file in fresh) Away(file+".new"); }
        tell(1);
    }
    // The window and an update that comes by itself never work at the same time.
    static void Alone(Action work)
    {
        using (var turn = new Mutex(false, @"Local\PlasterWork"+Copy))
        {
            bool mine;
            try { mine = turn.WaitOne(120000); } catch (AbandonedMutexException) { mine = true; }
            if (!mine) throw new TimeoutException("Plaster is busy at the moment. Please try again in a minute.");
            try { work(); } finally { turn.ReleaseMutex(); }
        }
    }
    // Starts with Windows, or not.
    public static void KeepAlways(bool on)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(Places.AutoStart));
        Link(Places.AutoStart, on ? Places.In(Places.Helper) : null, "", "Plaster look for Apple Music and Spotify");
        Away(Places.OldAutoStart);
    }
    // Looks for new versions by itself, or not.
    public static void KeepUpdated(bool on)
    {
        Directory.CreateDirectory(Places.In("update"));
        Switch(@"update\off", on, "While this file is here, Plaster does not look for new versions.");
        if (!on) Away(Places.In(@"update\"+Places.Setup));
    }
    // Writes everything that is not there yet, or different, beside its place: "gallery.js.new". `fresh` gets
    // the places. The version comes last, so an update that was cut off counts as not done.
    static void Unpack(List<string> fresh, Action<double> tell)
    {
        Directory.CreateDirectory(Places.Home);
        var names = new List<string>();
        using (var zip = new ZipArchive(Theme, ZipArchiveMode.Read))
        {
            long all = 1, done = 0;
            foreach (var entry in zip.Entries) all += entry.Length;
            foreach (var entry in zip.Entries)
            {
                string name = entry.FullName.Replace('/', '\\'), file = Path.GetFullPath(Places.In(name));
                if (!file.StartsWith(Places.Home+@"\", StringComparison.OrdinalIgnoreCase)) throw new InvalidDataException("A file wants to leave its folder: "+entry.FullName);
                names.Add(name);
                if (!Same(entry, file)) { fresh.Add(file); using (var from = entry.Open()) Write(file, from); }
                tell((done += entry.Length)*.9/all);
            }
        }
        // What an earlier version brought and this one no longer has: there is nothing new for it, so it only goes.
        foreach (string name in Listed()) if (!names.Contains(name)) fresh.Add(Places.In(name));
        foreach (string[] list in new[] { new[] { "files.txt", string.Join("\r\n", names.ToArray())+"\r\n" }, new[] { "version.txt", Places.Version } })
        {
            fresh.Add(Places.In(list[0]));
            using (var text = new MemoryStream(Encoding.UTF8.GetBytes(list[1]))) Write(Places.In(list[0]), text);
        }
    }
    static void Write(string file, Stream from)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(file));
        using (var to = File.Create(file+".new")) { from.CopyTo(to); to.Flush(true); }      // on the disk before anything relies on it
    }
    // All of them or none: when one cannot change places, those before it go back.
    static void Swap(List<string> files)
    {
        int at = 0;
        try
        {
            for (; at < files.Count; at++)
            {
                string file = files[at];
                Away(file+".old");
                if (File.Exists(file)) Safely(() => File.Move(file, file+".old"));
                if (File.Exists(file+".new")) Safely(() => File.Move(file+".new", file));
            }
        }
        catch (Exception)
        {
            for (int back = at; back >= 0; back--)
            {
                string file = files[back];
                bool old = File.Exists(file+".old");
                try { if (old || back < at) Away(file); if (old) Safely(() => File.Move(file+".old", file)); } catch (Exception) { }
            }
            throw;
        }
        foreach (string file in files) Away(file+".old");
    }

    public static void Remove(Action<double> tell) { Alone(() => RemoveAll(tell)); }
    static void RemoveAll(Action<double> tell)
    {
        Tidy();
        EndHelper();        // that gives an open Spotify its own look back
        tell(.3);
        foreach (string name in Listed()) foreach (string kind in new[] { "", ".new", ".old" }) Away(Places.In(name)+kind);
        tell(.7);
        foreach (string name in new[] { "files.txt", "version.txt", @"native\off", @"spotify\off", @"native\studio-helper.log", @"native\studio-helper.log.old", @"native\apple-music-native.log", @"update\off", @"update\last.txt", @"update\tried.txt", @"update\"+Places.Setup }) Away(Places.In(name));
        if (Directory.Exists(Places.In("update"))) foreach (string part in Directory.GetFiles(Places.In("update"), "*.part")) Away(part);
        foreach (string name in new[] { "Apple Music with Plaster.lnk", "Spotify with Plaster.lnk", "Plaster.lnk" }) Away(Path.Combine(Places.Menu, name));
        Away(Places.AutoStart);
        Empty(Places.Menu);
        // The typefaces it lent to Apple Music.
        if (Directory.Exists(Places.MusicFonts)) { foreach (string font in Directory.GetFiles(Places.MusicFonts, "*.ttf")) Away(font); Empty(Places.MusicFonts); }
        // Only folders that are empty by now: whatever else somebody put there stays.
        if (Directory.Exists(Places.Home))
        {
            var folders = new List<string>(Directory.GetDirectories(Places.Home, "*", SearchOption.AllDirectories));
            folders.Sort((a, b) => b.Length-a.Length);
            foreach (string folder in folders) Empty(folder);
            Empty(Places.Home);
        }
        using (var entries = Registry.CurrentUser.OpenSubKey(Places.Entries, true)) if (entries != null) entries.DeleteSubKeyTree(Places.Name, false);
        tell(1);
    }

    // ---- The helper ------------------------------------------------------------------------
    // It listens for these names, whichever folder it was started from.
    static readonly string Stop = @"Local\StudioHelper"+Copy+"--stop";
    static bool HelperRuns { get { EventWaitHandle its; if (!EventWaitHandle.TryOpenExisting(Stop, out its)) return false; its.Dispose(); return true; } }
    static void EndHelper()
    {
        EventWaitHandle please;
        if (!EventWaitHandle.TryOpenExisting(Stop, out please)) return;
        using (please) please.Set();
        using (var turn = new Mutex(false, @"Local\AppleMusicStudioNativeTheme"+Copy))
        {
            bool free;
            try { free = turn.WaitOne(8000); } catch (AbandonedMutexException) { free = true; }
            if (!free) throw new TimeoutException("The helper of the theme is still running. Sign out of Windows and try again.");
            turn.ReleaseMutex();
        }
        // It has finished its work; its program is free once the process is gone too.
        foreach (var one in Process.GetProcessesByName(Path.GetFileNameWithoutExtension(Places.Helper)))
            using (one) try { if (one.MainModule.FileName.Equals(Places.In(Places.Helper), StringComparison.OrdinalIgnoreCase)) one.WaitForExit(3000); } catch (Exception) { }
    }
    public static void StartHelper(string order)
    {
        Process.Start(new ProcessStartInfo(Places.In(Places.Helper), order) { UseShellExecute = false, WorkingDirectory = Places.Home }).Dispose();
    }

    // ---- Files -----------------------------------------------------------------------------
    static string[] Listed() { try { return File.ReadAllLines(Places.In("files.txt")); } catch (Exception) { return new string[0]; } }
    static void Switch(string name, bool on, string text) { if (on) Away(Places.In(name)); else Safely(() => File.WriteAllText(Places.In(name), text+"\r\n")); }
    static long Size() { long sum = 0; foreach (string name in Listed()) { var file = new FileInfo(Places.In(name)); if (file.Exists) sum += file.Length; } return sum; }

    static bool Same(ZipArchiveEntry entry, string file)
    {
        var there = new FileInfo(file);
        if (!there.Exists || there.Length != entry.Length) return false;
        byte[] a = new byte[65536], b = new byte[65536];
        using (var one = entry.Open()) using (var two = there.OpenRead())
            while (true)
            {
                int n = Fill(one, a), m = Fill(two, b);
                if (n != m) return false;
                if (n == 0) return true;
                for (int i = 0; i < n; i++) if (a[i] != b[i]) return false;
            }
    }
    static int Fill(Stream from, byte[] into)
    {
        int filled = 0, n;
        while (filled < into.Length && (n = from.Read(into, filled, into.Length-filled)) > 0) filled += n;
        return filled;
    }
    // An open Apple Music holds on to its part of the theme, and this window to its own program. Windows
    // lets such a file be renamed, not deleted, so it waits in the folder for temporary files.
    static void Tidy()
    {
        foreach (string file in Directory.GetFiles(Path.GetTempPath(), "plaster-*.old"))
            if (Regex.IsMatch(Path.GetFileName(file), "^plaster-[0-9a-f]{32}\\.old$")) try { File.Delete(file); } catch (Exception) { }
    }
    // One line in the log of the helper, which may not be there itself at that moment.
    public static void Note(string text)
    {
        try { File.AppendAllText(Places.In(@"native\studio-helper.log"), DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture)+"  "+text+"\r\n"); } catch (Exception) { }
    }
    static void Away(string file)
    {
        Safely(() =>
        {
            if (!File.Exists(file)) return;
            try { File.SetAttributes(file, FileAttributes.Normal); File.Delete(file); }
            catch (Exception problem)
            {
                if (!(problem is IOException || problem is UnauthorizedAccessException)) throw;
                try { File.Move(file, Path.Combine(Path.GetTempPath(), "plaster-"+Guid.NewGuid().ToString("N")+".old")); }
                catch (Exception) { File.Move(file, file+"."+Guid.NewGuid().ToString("N")+".old"); }
            }
        });
    }
    static void Empty(string folder) { try { if (Directory.Exists(folder)) { foreach (string old in Directory.GetFiles(folder, "*.old")) File.Delete(old); Directory.Delete(folder); } } catch (IOException) { } catch (UnauthorizedAccessException) { } }
    // A virus scanner may look at a new file for a moment. Then it can't be replaced, renamed or deleted.
    static void Safely(Action step)
    {
        for (int turn = 0; ; turn++)
            try { step(); return; }
            catch (IOException) { if (turn == 12) throw; Thread.Sleep(150); }
            catch (UnauthorizedAccessException) { if (turn == 12) throw; Thread.Sleep(150); }
    }

    // ---- Shortcuts -------------------------------------------------------------------------
    [ComImport, Guid("00021401-0000-0000-C000-000000000046")] class ShellLink { }
    [ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("000214F9-0000-0000-C000-000000000046")]
    interface IShellLink
    {
        void GetPath([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder file, int size, IntPtr data, uint flags);
        void GetIDList(out IntPtr list); void SetIDList(IntPtr list);
        void GetDescription([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder text, int size); void SetDescription([MarshalAs(UnmanagedType.LPWStr)] string text);
        void GetWorkingDirectory([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder folder, int size); void SetWorkingDirectory([MarshalAs(UnmanagedType.LPWStr)] string folder);
        void GetArguments([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder text, int size); void SetArguments([MarshalAs(UnmanagedType.LPWStr)] string text);
        void GetHotkey(out short key); void SetHotkey(short key);
        void GetShowCmd(out int show); void SetShowCmd(int show);
        void GetIconLocation([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder file, int size, out int index); void SetIconLocation([MarshalAs(UnmanagedType.LPWStr)] string file, int index);
        void SetRelativePath([MarshalAs(UnmanagedType.LPWStr)] string file, uint reserved);
        void Resolve(IntPtr window, uint flags);
        void SetPath([MarshalAs(UnmanagedType.LPWStr)] string file);
    }
    // Without a target the shortcut goes away.
    static void Link(string file, string target, string arguments, string text)
    {
        if (target == null) { Away(file); return; }
        var link = (IShellLink)new ShellLink();
        link.SetPath(target);
        link.SetArguments(arguments);
        link.SetDescription(text);
        link.SetWorkingDirectory(Places.Home);
        link.SetIconLocation(Places.In(Places.Panel), 0);
        Safely(() => ((System.Runtime.InteropServices.ComTypes.IPersistFile)link).Save(file, true));
        Marshal.FinalReleaseComObject(link);
    }
}
