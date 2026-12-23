// The one window of Plaster: choose the apps, install, change, update, remove.
//   PlasterSetup.exe   carries the whole theme inside
//   Plaster.exe        the same window without it; it stays on the PC to change or remove things
// "Build Setup.ps1" makes both with the compiler every Windows brings along, so it is plain C# 5.
using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Interop;
using System.Windows.Markup;
using System.Windows.Media;
using System.Windows.Media.Animation;
using System.Windows.Media.Imaging;
using System.Windows.Shapes;
using System.Windows.Threading;

[assembly: AssemblyTitle("Plaster setup")]
[assembly: AssemblyProduct(Updates.Product)]
[assembly: AssemblyVersion(Places.Version+".0")]
[assembly: AssemblyFileVersion(Places.Version+".0")]

static class Setup
{
    //   --remove    goes straight to removing
    //   --check     no window: looks for a newer version and brings it (Updates.cs)
    //   --quiet     no window: --music, --spotify, --always and --no-updates choose, or --remove, or
    //               --update, which leaves every choice as it is. The helper calls that one, and
    //               --open-music and --open-spotify say what it was about to open.
    [STAThread]
    static int Main(string[] args)
    {
        Func<string, bool> told = name => Array.IndexOf(args, name) >= 0;
        if (told("--check")) return Updates.Check();
        if (!told("--quiet")) return Show(told("--remove"));
        try
        {
            if (told("--remove")) Work.Remove(part => { });
            else if (told("--update")) Work.Renew(((told("--open-music") ? "--music " : "")+(told("--open-spotify") ? "--spotify " : "")).Trim());
            else Work.Install(new Choice { Music = told("--music"), Spotify = told("--spotify"), Always = told("--always"), Updates = !told("--no-updates") }, part => { });
            return 0;
        }
        catch (Exception problem)
        {
            Console.Error.WriteLine(problem);
            Work.Note("version "+Places.Version+" did not go in: "+problem.Message);
            return 1;
        }
    }
    // On its own, so that Windows loads what a window needs only when there is one.
    [MethodImpl(MethodImplOptions.NoInlining)]
    static int Show(bool remove)
    {
        bool first;
        using (new Mutex(true, @"Local\PlasterSetup"+Work.Copy, out first))
        {
            if (!first) { Front(); return 0; }
            var app = new Application();
            app.Run(new Room(remove).Window);
        }
        return 0;
    }
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr window);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr window, int how);
    // It is open already: that window comes forward.
    static void Front()
    {
        var me = Process.GetCurrentProcess();
        foreach (string name in new[] { me.ProcessName, "PlasterSetup", "Plaster" })
            foreach (var one in Process.GetProcessesByName(name))
                using (one) if (one.Id != me.Id && one.MainWindowHandle != IntPtr.Zero) { ShowWindow(one.MainWindowHandle, 9); SetForegroundWindow(one.MainWindowHandle); return; }
    }
}

class Room
{
    public readonly Window Window;
    readonly CheckBox music, spotify, always, updates;
    readonly Button go, second, quiet;
    readonly TextBlock title, says, musicSays, spotifySays;
    readonly FrameworkElement floor, way, buttons, nameMusic, nameSpotify;
    readonly Rectangle done;
    readonly Image litMusic, litSpotify;
    readonly bool moves = SystemParameters.ClientAreaAnimation;
    readonly string hasMusic = Apps.Music(), hasSpotify = Apps.Spotify(), was = Places.Installed;
    readonly bool brings;               // this file has a newer version inside than the one on the PC
    Action onGo, onSecond, onQuiet;
    bool working, ready, asked, newest;
    volatile bool loading;              // only a download so far: the window may still be closed
    Choice chosen;
    Release found;                      // a newer version on GitHub

    T Find<T>(string name) where T : class { return (T)Window.FindName(name); }
    static BitmapImage Picture(string name)
    {
        var picture = new BitmapImage();
        picture.BeginInit();
        picture.CacheOption = BitmapCacheOption.OnLoad;
        picture.StreamSource = Assembly.GetExecutingAssembly().GetManifestResourceStream(name);
        picture.EndInit();
        picture.Freeze();
        return picture;
    }

    public Room(bool remove)
    {
        using (var file = Assembly.GetExecutingAssembly().GetManifestResourceStream("Window.xaml")) Window = (Window)XamlReader.Load(file);
        // The letters of the cast names, or the closest ones on a PC that doesn't have them.
        Window.Resources["Block"] = new FontFamily(new Uri("pack://application:,,,/"), "Franklin Gothic Heavy, ./#Archivo Black, Arial Black");
        Find<Image>("Wall").Source = Picture("room.jpg");
        foreach (string name in new[] { "Music", "Spotify" })
        {
            Find<Image>("Lit"+name).Source = Picture("lit-"+name.ToLowerInvariant()+".jpg");
            Find<Image>("Bare"+name).Source = Picture("bare-"+name.ToLowerInvariant()+".jpg");
        }
        music = Find<CheckBox>("Music"); spotify = Find<CheckBox>("Spotify"); always = Find<CheckBox>("Always"); updates = Find<CheckBox>("Updates");
        go = Find<Button>("Go"); second = Find<Button>("Second"); quiet = Find<Button>("Quiet");
        title = Find<TextBlock>("Title"); says = Find<TextBlock>("Says"); musicSays = Find<TextBlock>("MusicSays"); spotifySays = Find<TextBlock>("SpotifySays");
        floor = Find<FrameworkElement>("Floor"); way = Find<FrameworkElement>("Way"); buttons = Find<FrameworkElement>("Buttons");
        nameMusic = Find<FrameworkElement>("NameMusic"); nameSpotify = Find<FrameworkElement>("NameSpotify");
        done = Find<Rectangle>("Done"); litMusic = Find<Image>("LitMusic"); litSpotify = Find<Image>("LitSpotify");

        go.Click += (o, e) => onGo();
        second.Click += (o, e) => onSecond();
        quiet.Click += (o, e) => onQuiet();
        Find<Button>("Shut").Click += (o, e) => Window.Close();
        Find<Button>("Small").Click += (o, e) => Window.WindowState = WindowState.Minimized;
        Window.PreviewKeyDown += (o, e) => { if (e.Key == Key.Escape) { e.Handled = true; Window.Close(); } };
        Window.Closing += (o, e) => { if (working && !loading) e.Cancel = true; };      // never leave half a theme behind
        Find<FrameworkElement>("Handle").MouseLeftButtonDown += (o, e) => { if (e.ButtonState == MouseButtonState.Pressed) Window.DragMove(); };
        Belongs(music, nameMusic, litMusic);
        Belongs(spotify, nameSpotify, litSpotify);
        // Smaller screens get a smaller room.
        double size = Math.Min(1, Math.Min(SystemParameters.WorkArea.Width*.96/1120, SystemParameters.WorkArea.Height*.96/630));
        Window.Width = Math.Round(1120*size); Window.Height = Math.Round(630*size);
        // Tests open it where nobody is disturbed.
        if (Places.Testing) { Window.WindowStartupLocation = WindowStartupLocation.Manual; Window.Left = -20000; Window.Top = 0; Window.ShowActivated = Window.ShowInTaskbar = false; }
        Window.SourceInitialized += (o, e) => Square();
        RoutedEventHandler keep = (o, e) => { if (ready) try { if (o == always) Work.KeepAlways(always.IsChecked == true); else Work.KeepUpdated(updates.IsChecked == true); Tell(); } catch (Exception problem) { says.Text = problem.Message; } };
        foreach (var box in new[] { always, updates }) { box.Checked += keep; box.Unchecked += keep; }
        updates.Checked += (o, e) => { if (!ready) Ask(); };
        Find<Image>("Wall").Loaded += (o, e) => { if (go.IsVisible) go.Focus(); };

        bool known = hasMusic != null && Apps.Knows(hasMusic);
        music.IsEnabled = nameMusic.IsHitTestVisible = known;
        spotify.IsEnabled = nameSpotify.IsHitTestVisible = hasSpotify != null;
        Find<Image>("BareMusic").Visibility = known ? Visibility.Collapsed : Visibility.Visible;
        Find<Image>("BareSpotify").Visibility = hasSpotify != null ? Visibility.Collapsed : Visibility.Visible;
        musicSays.Text = hasMusic == null ? "Not on this PC. Get it from the Microsoft Store, then open this setup again."
            : known ? "Your version "+Short(hasMusic)+" fits." : "Your version "+Short(hasMusic)+" is not supported yet, so it keeps its own look.";
        spotifySays.Text = hasSpotify == null ? "Not on this PC. Install Spotify, then open this setup again."
            : "Spotify’s rules don’t allow a changed app and name suspension as a possible result. The choice is yours.";
        music.IsChecked = known && (was == null || Places.HasMusic);
        spotify.IsChecked = hasSpotify != null && was != null && Places.HasSpotify;
        always.IsChecked = Places.StartsAlways;
        brings = Work.HasTheme && was != null && Places.Compare(was, Places.Version) < 0;
        updates.IsChecked = was == null || Places.UpdatesItself;
        if (remove && was != null) AskToRemove(); else Choose();
    }
    static string Short(string version) { return version.EndsWith(".0") ? version.Substring(0, version.Length-2) : version; }

    // Square corners on Windows 11 too, and a shadow although the window has no frame.
    [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr window, int kind, ref int value, int size);
    [StructLayout(LayoutKind.Sequential)] struct Edges { public int Left, Right, Top, Bottom; }
    [DllImport("dwmapi.dll")] static extern int DwmExtendFrameIntoClientArea(IntPtr window, ref Edges edges);
    void Square()
    {
        IntPtr handle = new WindowInteropHelper(Window).Handle;
        int square = 1, draw = 2;
        var edges = new Edges { Bottom = 1 };
        try { DwmSetWindowAttribute(handle, 33, ref square, 4); DwmSetWindowAttribute(handle, 2, ref draw, 4); DwmExtendFrameIntoClientArea(handle, ref edges); } catch (DllNotFoundException) { }
    }

    // ---- Light -----------------------------------------------------------------------------
    // The crystals on an app's side glow in its colour once it is chosen, and a little before that.
    void Belongs(CheckBox box, FrameworkElement name, Image lit)
    {
        Action show = () => Fade(lit, box.IsChecked == true ? 1 : box.IsEnabled && !working && (box.IsMouseOver || name.IsMouseOver) ? .38 : 0);
        box.Checked += (o, e) => { show(); Offer(); };
        box.Unchecked += (o, e) => { show(); Offer(); };
        foreach (var part in new[] { box, name }) { part.MouseEnter += (o, e) => show(); part.MouseLeave += (o, e) => show(); }
        name.MouseLeftButtonUp += (o, e) => { if (box.IsEnabled && floor.IsVisible) box.IsChecked = box.IsChecked != true; };
    }
    void Fade(UIElement what, double to)
    {
        if (moves) what.BeginAnimation(UIElement.OpacityProperty, new DoubleAnimation(to, TimeSpan.FromMilliseconds(460)) { EasingFunction = new CubicEase() });
        else what.Opacity = to;
    }

    // ---- What the window says ----------------------------------------------------------------
    void Say(string head, string text, string first, Action onFirst, string other = null, Action onOther = null, string word = null, Action onWord = null)
    {
        title.Text = head;
        title.FontSize = head.Length > 9 ? 46 : 62;
        says.Text = text;
        go.Content = first; onGo = onFirst;
        second.Content = other; onSecond = onOther;
        quiet.Content = word; onQuiet = onWord;
        way.Visibility = Visibility.Collapsed;
        buttons.Visibility = Visibility.Visible;
        go.IsEnabled = true;
        go.Visibility = first != null ? Visibility.Visible : Visibility.Collapsed;
        second.Visibility = other != null ? Visibility.Visible : Visibility.Collapsed;
        quiet.Visibility = word != null ? Visibility.Visible : Visibility.Collapsed;
        if (first != null) go.Focus();
    }
    void Choose()
    {
        ready = false;
        floor.Visibility = music.Visibility = spotify.Visibility = Visibility.Visible;
        Say("PLASTER", "", "", Install, null, null, was != null ? "Remove Plaster" : null, AskToRemove);
        Greet();
        Offer();
    }
    void Greet()
    {
        string next = brings ? Places.Version : found != null ? found.Version : null;
        says.Text = was == null ? "White walls, crystals and cast lyrics for your music app.\nChoose one app or both."
            : (next != null ? "Version "+next+" is ready. You have "+was+"." : newest ? "You have the newest version, "+was+"." : "Version "+was+" is installed.")+"\nChange your choice here at any time.";
        go.Content = was == null ? "INSTALL" : next != null ? "UPDATE" : "APPLY";
    }
    // Looks for a newer version while the window is open already. Without an answer everything else still works.
    void Ask()
    {
        if (was == null || brings || asked || updates.IsChecked != true) return;
        asked = true;
        new Thread(() =>
        {
            Release news = null;
            bool answered = false;
            try { news = Updates.Newest(); answered = true; } catch (Exception) { }
            Window.Dispatcher.BeginInvoke(new Action(() =>
            {
                asked = answered;
                found = news;
                newest = answered && news == null;
                if (onGo == Install && !working && !ready) Greet();
            }));
        }) { IsBackground = true }.Start();
    }
    // Something has to be chosen first.
    void Offer()
    {
        if (onGo != Install) return;
        go.IsEnabled = music.IsChecked == true || spotify.IsChecked == true;
    }
    void Install()
    {
        var choice = new Choice { Music = music.IsChecked == true, Spotify = spotify.IsChecked == true, Always = always.IsChecked == true, Updates = updates.IsChecked == true };
        if (found == null) { Do(was == null ? "Installing…" : "One moment…", tell => Work.Install(choice, tell), () => Ready(choice), Choose); return; }
        loading = true;
        Do("Getting version "+found.Version+"…", tell =>
        {
            string setup;
            try { setup = Updates.Fetch(found, part => tell(part*.85), false); } finally { loading = false; }
            Updates.Run(setup, choice);
        }, () => Ready(choice), Choose);
    }
    void Ready(Choice choice)
    {
        ready = true;
        chosen = choice;
        // Only the start with Windows can still be changed here.
        floor.Visibility = Visibility.Visible;
        music.Visibility = spotify.Visibility = Visibility.Collapsed;
        string openIt = Apps.Runs("Spotify") ? "RESTART SPOTIFY" : "OPEN SPOTIFY";
        Action openMusic = () => Open(go, "--music");
        if (choice.Music) Say("READY", "", "OPEN APPLE MUSIC", openMusic, choice.Spotify ? openIt : null, () => Open(second, "--spotify"));
        else Say("READY", "", openIt, () => Open(go, "--spotify"));
        Tell();
    }
    void Tell()
    {
        string apps = chosen.Music && chosen.Spotify ? "the apps" : chosen.Music ? "Apple Music" : "Spotify";
        says.Text = (always.IsChecked == true ? "From now on, open "+apps+" as always." : "Until you restart Windows, open "+apps+" as always. After that, use the Plaster folder in the Start menu.")+
            ((brings || found != null) && chosen.Music && Apps.Runs("AppleMusic") ? "\nClose Apple Music and open it again to see what is new."
            : chosen.Spotify ? "\nIs the player in Spotify blurry? Turn on hardware acceleration in its settings." : "");
    }
    void Open(Button button, string order)
    {
        object text = button.Content;
        Work.StartHelper(order);
        button.Content = "OPENING…";
        button.IsEnabled = false;
        var wait = new DispatcherTimer { Interval = TimeSpan.FromSeconds(5) };
        wait.Tick += (o, e) => { wait.Stop(); button.IsEnabled = true; button.Content = text.Equals("RESTART SPOTIFY") ? "OPEN SPOTIFY" : text; };
        wait.Start();
    }
    void AskToRemove()
    {
        ready = false;
        floor.Visibility = Visibility.Collapsed;
        Say("REMOVE IT?", "Both apps get their own look back. Your music, playlists and settings are not touched.", "KEEP IT", Choose, "REMOVE", () => Do("Removing…", Work.Remove, () =>
        {
            Fade(litMusic, 0); Fade(litSpotify, 0);
            Say("GONE", Apps.Runs("AppleMusic") ? "Close Apple Music and open it again to see its own look." : "Both apps have their own look again.", "CLOSE", Window.Close);
        }, AskToRemove));
    }

    // ---- Work, away from the window --------------------------------------------------------
    void Do(string text, Action<Action<double>> work, Action after, Action again)
    {
        working = true;
        ready = false;
        floor.Visibility = Visibility.Collapsed;
        says.Text = text;
        buttons.Visibility = quiet.Visibility = Visibility.Collapsed;
        way.Visibility = Visibility.Visible;
        done.Width = 0;
        var hand = new Thread(() =>
        {
            Exception problem = null;
            try { work(part => Window.Dispatcher.BeginInvoke(new Action(() => done.Width = 360*part))); }
            catch (Exception one) { problem = one; }
            Window.Dispatcher.BeginInvoke(new Action(() =>
            {
                working = false;
                if (problem == null) { after(); return; }
                Say("STOPPED", problem.Message, "TRY AGAIN", again, "CLOSE", Window.Close);
            }));
        }) { IsBackground = true };
        hand.SetApartmentState(ApartmentState.STA);     // shortcuts are made by a part of Windows that wants this
        hand.Start();
    }
}
