// Puts the theme on Apple Music as soon as its window toolkit is up, however it was opened, so
// that the first window already wears it.
using System;
using System.ComponentModel;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Text.RegularExpressions;
using System.Threading;

static class AppleMusic
{
    const string ThemeBuild = "AppleMusicTheme.PlasterLight.dll", Toolkit = "Microsoft.Internal.FrameworkUdk.dll";
    static readonly Guid themeClass = new Guid("E48217D2-CE26-40CF-B81B-A1486F163736");
    static readonly Regex supported = new Regex(@"\\WindowsApps\\AppleInc\.AppleMusicWin_("+string.Join("|", Array.ConvertAll(Versions.AppleMusic, Regex.Escape))+@")_x64__nzyj5cx40ttqa\\AppleMusic\.exe$", RegexOptions.IgnoreCase|RegexOptions.CultureInvariant);
    const string Family = Versions.AppleMusicFamily;
    public static bool WantNow;
    static bool asked;              // someone opened it with the launcher and should hear of a problem
    static int waiting, dressed, attempts;
    static DateTime next, giveUp;

    static readonly string Off = Path.Combine(Helper.Root, @"native\off");
    static bool On { get { return !File.Exists(Off); } }
    public static void TurnOff() { try { File.WriteAllText(Off, "While this file is here, Apple Music keeps its own look.\r\n"); } catch (Exception problem) { Helper.Tell("The theme could not be turned off: "+problem.Message); } }

    public static bool Busy { get { return waiting != 0; } }
    public static bool Worn(int[] ids, int count) { if (!Helper.Alive(ids, count, dressed)) dressed = 0; return waiting != 0 || dressed != 0; }
    public static void Seen(int id, string path)
    {
        if (!On) return;
        if (!supported.IsMatch(path))
        {
            var version = Regex.Match(path, @"_([\d.]+)_");
            string text = "The theme does not know this version of Apple Music yet"+(version.Success ? " ("+version.Groups[1].Value+")" : "")+", so the app keeps its own look.";
            if (asked) Helper.Tell(text); else Helper.Log(text);
            asked = false;
            Update.Soon();
            return;
        }
        waiting = id;
        attempts = 0;
        next = DateTime.MinValue;
        giveUp = DateTime.UtcNow.AddMinutes(2);
    }
    static void Open()
    {
        asked = true;
        try { File.Delete(Off); } catch (Exception) { }
        foreach (var music in Process.GetProcessesByName("AppleMusic"))
            using (music)
            {
                string path = Helper.PathOf(music.Id);
                if (path != null && waiting == 0) Seen(music.Id, path);
            }
        if (!Directory.Exists(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Packages", Family))) { Helper.Tell("Apple Music is not installed for this account."); return; }
        // Opens it, or brings the open one to the front.
        Process.Start(new ProcessStartInfo("explorer.exe", @"shell:AppsFolder\"+Family+"!App") { UseShellExecute = false }).Dispose();
    }
    public static void Look(int[] ids, int count)
    {
        if (WantNow) { WantNow = false; Open(); }
        if (waiting == 0 || DateTime.UtcNow < next) return;
        if (!Helper.Alive(ids, count, waiting) || DateTime.UtcNow > giveUp) { waiting = 0; return; }
        try
        {
            string toolkit = null;
            using (var music = Process.GetProcessById(waiting))
                foreach (ProcessModule module in music.Modules)
                {
                    if (Regex.IsMatch(module.ModuleName, @"^AppleMusicTheme(\.[A-Za-z0-9]+)?\.dll$", RegexOptions.IgnoreCase)) { dressed = waiting; waiting = 0; return; }
                    if (module.ModuleName.Equals(Toolkit, StringComparison.OrdinalIgnoreCase)) toolkit = module.FileName;
                }
            if (toolkit == null) return;
            BringFonts();
            Attach(waiting, toolkit);
            Helper.Log("theme is on Apple Music "+waiting);
            dressed = waiting;
            waiting = 0;
            asked = false;
        }
        catch (Exception problem)
        {
            // A window that is still starting can refuse the first time.
            Helper.Log("attempt "+(attempts+1)+" for Apple Music "+waiting+": "+problem.Message);
            next = DateTime.UtcNow.AddSeconds(attempts == 0 ? .4 : 2);
            if (++attempts < 6) return;
            waiting = 0;
            if (asked) Helper.Tell("Apple Music did not take the theme. Please close it and open it again.");
            asked = false;
        }
    }

    // The typefaces have to lie in Apple Music's own folder, or its window cannot load them.
    static void BringFonts()
    {
        string home = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Packages", Family, "LocalState");
        if (!Directory.Exists(home)) return;
        home = Path.Combine(home, "StudioFonts");
        foreach (string font in Directory.GetFiles(Path.Combine(Helper.Root, "fonts"), "*.ttf"))
        {
            var from = new FileInfo(font);
            var to = new FileInfo(Path.Combine(home, from.Name));
            if (to.Exists && to.Length == from.Length) continue;
            Directory.CreateDirectory(home);
            from.CopyTo(to.FullName, true);
        }
    }

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)] static extern IntPtr LoadLibraryEx(string path, IntPtr reserved, uint flags);
    [DllImport("kernel32.dll", CharSet = CharSet.Ansi, SetLastError = true)] static extern IntPtr GetProcAddress(IntPtr library, string name);
    [DllImport("kernel32.dll")] static extern bool FreeLibrary(IntPtr library);
    [UnmanagedFunctionPointer(CallingConvention.Winapi, CharSet = CharSet.Unicode)]
    delegate int Initialize(string endpoint, uint process, string diagnostics, string plugin, Guid clsid, string data);

    // The way Visual Studio looks into a running window: the toolkit loads the theme itself.
    static void Attach(int music, string toolkit)
    {
        string plugin = Path.Combine(Helper.Root, "native", ThemeBuild);
        if (!File.Exists(plugin)) throw new FileNotFoundException("The theme is missing: "+plugin);
        string folder = Path.Combine(Path.GetTempPath(), "apple-music-winui-"+Guid.NewGuid().ToString("N")), copy = Path.Combine(folder, Toolkit);
        // The launcher may be here at the same moment. Attaching twice at once breaks the theme's connection.
        using (var turn = new Mutex(false, @"Local\AppleMusicStudioAttach"))
        {
            bool mine;
            try { mine = turn.WaitOne(30000); } catch (AbandonedMutexException) { mine = true; }
            if (!mine) throw new TimeoutException("Another copy is still attaching the theme.");
            IntPtr library = IntPtr.Zero;
            try
            {
                Directory.CreateDirectory(folder);
                File.Copy(toolkit, copy);
                library = LoadLibraryEx(copy, IntPtr.Zero, 8);
                if (library == IntPtr.Zero) throw new Win32Exception(Marshal.GetLastWin32Error());
                IntPtr entry = GetProcAddress(library, "InitializeXamlDiagnosticsEx");
                if (entry == IntPtr.Zero) throw new Win32Exception(Marshal.GetLastWin32Error());
                var initialize = (Initialize)Marshal.GetDelegateForFunctionPointer(entry, typeof(Initialize));
                for (int index = 1; ; index++)
                {
                    if (index > 10000) throw new InvalidOperationException("Its window does not answer yet.");
                    int result = initialize("WinUIVisualDiagConnection"+index, (uint)music, "", plugin, themeClass, null);
                    if (result == unchecked((int)0x80070490)) continue;
                    if (result < 0) Marshal.ThrowExceptionForHR(result);
                    return;
                }
            }
            finally
            {
                if (library != IntPtr.Zero) FreeLibrary(library);
                try { File.Delete(copy); Directory.Delete(folder); } catch (Exception) { }
                turn.ReleaseMutex();
            }
        }
    }
}
