// Keeps Plaster up to date by itself once it was installed with its setup. Asking GitHub and bringing a newer
// setup is the work of "Plaster.exe --check" (setup/Updates.cs). Here is only decided when: asking once a day,
// and putting it in while no app wears the look, so that nobody has to watch it happen.
using System;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Threading;

static class Update
{
    static readonly string Folder = Path.Combine(Helper.Root, "update"), Panel = Path.Combine(Helper.Root, "Plaster.exe"),
        Setup = Path.Combine(Folder, "PlasterSetup.exe"), Last = Path.Combine(Folder, "last.txt"), Tried = Path.Combine(Folder, "tried.txt");
    static DateTime look = DateTime.MinValue, ask = DateTime.UtcNow.AddSeconds(double.Parse(Environment.GetEnvironmentVariable("PLASTER_ASK_AFTER") ?? "120", CultureInfo.InvariantCulture));       // tests cannot wait two minutes
    static Process asking;
    static bool soon;

    public static string Installed { get { try { return File.ReadAllText(Path.Combine(Helper.Root, "version.txt")).Trim(); } catch (Exception) { return null; } } }
    // Apple Music has a version that this theme does not know. Maybe a newer theme does.
    public static void Soon() { soon = true; }

    // Asked again and again. True: a new version is on its way in and this helper has to end.
    public static bool Look(bool worn, string order, WaitHandle stop)
    {
        var now = DateTime.UtcNow;
        if (now < look) return false;
        look = now.AddSeconds(5);
        // Whatever happens in here, the look of the apps goes on.
        try { return Step(now, worn, order, stop); }
        catch (Exception problem) { look = now.AddHours(1); Helper.Log("updates: "+problem.Message); return false; }
    }
    static bool Step(DateTime now, bool worn, string order, WaitHandle stop)
    {
        if (asking != null)
        {
            if (!asking.HasExited) { if (now > ask) asking.Kill(); return false; }     // that was an hour
            Helper.Log(asking.StandardError.ReadToEnd().Trim());
            asking.Dispose();
            asking = null;
        }
        if (File.Exists(Path.Combine(Folder, "off")) || !File.Exists(Panel) || Installed == null) return false;
        string ready = Ready();
        if (ready != null && !worn && PutIn(ready, order, stop)) return true;
        // Goes on while one lies ready: by now it may be withdrawn, or there is a newer one still.
        if (now < ask || Age(Last, now) < TimeSpan.FromHours(soon ? 1 : 24)) return false;
        ask = now.AddHours(1);      // also when there was no answer
        soon = false;
        try
        {
            asking = Process.Start(new ProcessStartInfo(Panel, "--check") { UseShellExecute = false, RedirectStandardError = true, WorkingDirectory = Helper.Root });
            asking.PriorityClass = ProcessPriorityClass.BelowNormal;
        }
        catch (Exception problem) { if (asking == null) Helper.Log("no look for new versions: "+problem.Message); }
        return false;
    }
    static TimeSpan Age(string file, DateTime now) { var age = now-File.GetLastWriteTimeUtc(file); return age < TimeSpan.Zero ? TimeSpan.MaxValue : age; }

    // The newer version that lies ready. One that has gone in, or never will, is thrown away.
    static string Ready()
    {
        if (!File.Exists(Setup)) return null;
        Version there, here;
        if (Version.TryParse(FileVersionInfo.GetVersionInfo(Setup).FileVersion ?? "", out there) && Version.TryParse(Installed+".0", out here) && there > here)
        {
            string version = there.ToString(3);
            if (Tries(version) < 3) return version;
            Helper.Log("version "+version+" did not go in three times, so it is left out");
        }
        try { File.Delete(Setup); } catch (Exception) { }       // still at work: the next look does it
        return null;
    }
    static int Tries(string version) { try { return Array.FindAll(File.ReadAllLines(Tried), line => line == version).Length; } catch (IOException) { return 0; } }

    // The setup writes the new files, asks this helper to end, lets old and new change places and starts the
    // next helper with the same order. Until then nothing is opened or dressed any more.
    static bool PutIn(string version, string order, WaitHandle stop)
    {
        Mutex window;
        if (Tries(version) > 0 && Age(Tried, DateTime.UtcNow) < TimeSpan.FromHours(1)) return false;
        if (Mutex.TryOpenExisting(@"Local\PlasterSetup"+Server.Copy, out window)) { window.Dispose(); return false; }      // the person is choosing something right now
        try
        {
            File.AppendAllText(Tried, version+"\r\n");
            Helper.Log("version "+version+" goes in");
            using (var setup = Process.Start(new ProcessStartInfo(Setup, "--quiet --update"+order) { UseShellExecute = false, WorkingDirectory = Helper.Root }))
            {
                for (int i = 0; i < 1200 && !setup.HasExited; i++) if (stop.WaitOne(100)) return true;
                Helper.Log("version "+version+" did not go in"+(setup.HasExited ? " ("+setup.ExitCode+")" : " in time"));
            }
        }
        catch (Exception problem) { Helper.Log("version "+version+" did not go in: "+problem.Message); }
        return false;
    }
}
