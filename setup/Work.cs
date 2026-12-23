// Copies the theme, sets what the person has chosen, and takes everything away again.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using Microsoft.Win32;

class Choice { public bool Music, Spotify, Always; }

static class Work
{
    static readonly string port = Environment.GetEnvironmentVariable("APPLE_MUSIC_STUDIO_PORT");
    public static readonly string Copy = port == null || port == "4189" ? "" : "."+port;      // tests run beside the real one

    // The setup carries the theme, the small copy that stays on the PC does not.
    static Stream Theme { get { return Assembly.GetExecutingAssembly().GetManifestResourceStream("theme.zip"); } }
    public static bool HasTheme { get { using (var theme = Theme) return theme != null; } }

    // `tell` hears how far it is, from 0 to 1.
    public static void Install(Choice choice, Action<double> tell)
    {
        Tidy();
        EndHelper();
        if (HasTheme) Unpack(tell);
        else if (!File.Exists(Places.In(Places.Helper))) throw new FileNotFoundException("Parts of the theme are missing. Please download the setup again and open it.");
        Switch(@"native\off", choice.Music, "While this file is here, Apple Music keeps its own look.");
        Switch(@"spotify\off", choice.Spotify, "While this file is here, Spotify keeps its own look.");

        Directory.CreateDirectory(Places.Menu);
        string helper = Places.In(Places.Helper), panel = Places.In(Places.Panel);
        Link(Path.Combine(Places.Menu, "Apple Music with Plaster.lnk"), choice.Music ? helper : null, "--music", "Opens Apple Music with the plaster look");
        Link(Path.Combine(Places.Menu, "Spotify with Plaster.lnk"), choice.Spotify ? helper : null, "--spotify", "Opens Spotify with the plaster look");
        Link(Path.Combine(Places.Menu, "Plaster.lnk"), panel, "", "Choose the apps again, or remove Plaster");
        KeepAlways(choice.Always);
        using (var entry = Registry.CurrentUser.CreateSubKey(Places.Entries+@"\"+Places.Name))
        {
            entry.SetValue("DisplayName", "Plaster for Apple Music and Spotify");
            entry.SetValue("DisplayVersion", Places.Version);
            entry.SetValue("DisplayIcon", panel);
            entry.SetValue("InstallLocation", Places.Home);
            entry.SetValue("ModifyPath", "\""+panel+"\"");
            entry.SetValue("UninstallString", "\""+panel+"\" --remove");
            entry.SetValue("QuietUninstallString", "\""+panel+"\" --quiet --remove");
            entry.SetValue("NoRepair", 1, RegistryValueKind.DWord);
            entry.SetValue("EstimatedSize", (int)(Size(Places.Home)/1024), RegistryValueKind.DWord);
        }
        StartHelper("");
        tell(1);
    }
    // Starts with Windows, or not.
    public static void KeepAlways(bool on)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(Places.AutoStart));
        Link(Places.AutoStart, on ? Places.In(Places.Helper) : null, "", "Plaster look for Apple Music and Spotify");
        Away(Places.OldAutoStart);
    }
    // Writes everything that is not there yet, or different.
    static void Unpack(Action<double> tell)
    {
        Directory.CreateDirectory(Places.Home);
        var before = Listed();
        var now = new List<string>();
        using (var zip = new ZipArchive(Theme, ZipArchiveMode.Read))
        {
            long all = 1, done = 0;
            foreach (var entry in zip.Entries) all += entry.Length;
            foreach (var entry in zip.Entries)
            {
                Put(entry);
                now.Add(entry.FullName.Replace('/', '\\'));
                tell((done += entry.Length)*.94/all);
            }
        }
        // What an earlier version brought and this one no longer has.
        foreach (string name in before) if (!now.Contains(name)) Away(Places.In(name));
        File.WriteAllLines(Places.In("files.txt"), now.ToArray());
        File.WriteAllText(Places.In("version.txt"), Places.Version);
    }

    public static void Remove(Action<double> tell)
    {
        Tidy();
        EndHelper();        // that gives an open Spotify its own look back
        tell(.3);
        foreach (string name in Listed()) Away(Places.In(name));
        tell(.7);
        foreach (string name in new[] { "files.txt", "version.txt", @"native\off", @"spotify\off", @"native\studio-helper.log", @"native\studio-helper.log.old", @"native\apple-music-native.log" }) Away(Places.In(name));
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
    static void EndHelper()
    {
        EventWaitHandle please;
        if (!EventWaitHandle.TryOpenExisting(@"Local\StudioHelper"+Copy+"--stop", out please)) return;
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
    static void Switch(string name, bool on, string text) { if (on) Away(Places.In(name)); else File.WriteAllText(Places.In(name), text+"\r\n"); }
    static long Size(string folder) { long sum = 0; foreach (string file in Directory.GetFiles(folder, "*", SearchOption.AllDirectories)) sum += new FileInfo(file).Length; return sum; }

    static void Put(ZipArchiveEntry entry)
    {
        string to = Path.GetFullPath(Places.In(entry.FullName.Replace('/', '\\'))), fresh = to+".new";
        if (!to.StartsWith(Places.Home+@"\", StringComparison.OrdinalIgnoreCase)) throw new InvalidDataException("A file wants to leave its folder: "+entry.FullName);
        Directory.CreateDirectory(Path.GetDirectoryName(to));
        if (Same(entry, to)) return;
        // Written beside it first, so a file is always whole: the old one or the new one.
        using (var from = entry.Open()) using (var file = File.Create(fresh)) from.CopyTo(file);
        Safely(() => { Away(to); File.Move(fresh, to); });
    }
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
            if (System.Text.RegularExpressions.Regex.IsMatch(Path.GetFileName(file), "^plaster-[0-9a-f]{32}\\.old$")) try { File.Delete(file); } catch (Exception) { }
    }
    static void Away(string file)
    {
        if (!File.Exists(file)) return;
        try { File.SetAttributes(file, FileAttributes.Normal); File.Delete(file); }
        catch (Exception problem)
        {
            if (!(problem is IOException || problem is UnauthorizedAccessException)) throw;
            try { File.Move(file, Path.Combine(Path.GetTempPath(), "plaster-"+Guid.NewGuid().ToString("N")+".old")); }
            catch (Exception) { File.Move(file, file+"."+Guid.NewGuid().ToString("N")+".old"); }
        }
    }
    static void Empty(string folder) { try { if (Directory.Exists(folder)) { foreach (string old in Directory.GetFiles(folder, "*.old")) File.Delete(old); Directory.Delete(folder); } } catch (IOException) { } catch (UnauthorizedAccessException) { } }
    // A virus scanner may look at a new file for a moment.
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
        ((System.Runtime.InteropServices.ComTypes.IPersistFile)link).Save(file, true);
        Marshal.FinalReleaseComObject(link);
    }
}
