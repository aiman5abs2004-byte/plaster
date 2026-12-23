// The record that floats on the desktop, for Spotify's mini player. The page that draws it lies
// unseen in that small window and sends its pictures here; this shows them as a window without
// edges and tells the page what the mouse does. It behaves like the one in Apple Music ("The
// floating model of the mini player" in native/AppleMusicTheme.cpp): a change there belongs here too.
using System;
using System.IO;
using System.Net.Sockets;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Threading.Tasks;

sealed class Float
{
    const int Size = 384, Whole = Size*Size*4;
    static Float now;                   // there is only ever one

    // ---- What the page and this tell each other -------------------------------------
    readonly NetworkStream page;
    readonly byte[] picture = new byte[Whole];
    readonly Thread thread;
    Rect place;                         // where the page believes its window to be
    volatile bool left;                 // the page is gone

    Float(NetworkStream stream)
    {
        page = stream;
        thread = new Thread(Run) { IsBackground = true };
    }
    // What a browser wants to hear before it talks on over the same connection.
    public static string Accept(string key)
    {
        using (var sum = SHA1.Create()) return Convert.ToBase64String(sum.ComputeHash(Encoding.ASCII.GetBytes(key+"258EAFA5-E914-47DA-95CA-C5AB0DC85B11")));
    }
    public static async Task Talk(NetworkStream stream)
    {
        var mine = new Float(stream);
        var before = Interlocked.Exchange(ref now, mine);
        if (before != null) before.Leave();
        try { await mine.Listen(); }
        finally { mine.Leave(); Interlocked.CompareExchange(ref now, null, mine); }
    }
    // Before the helper ends the small window has to come back.
    public static void End()
    {
        var last = now;
        if (last == null) return;
        last.Leave();
        if (last.thread.IsAlive) last.thread.Join(1500);
    }
    void Leave()
    {
        left = true;
        IntPtr shown = window;
        if (shown != IntPtr.Zero) PostMessage(shown, Gone, IntPtr.Zero, IntPtr.Zero);
    }

    // Texts are orders, everything else is a picture.
    async Task Listen()
    {
        var head = new byte[14];
        var order = new byte[256];
        int filled = 0;
        bool text = false;
        while (await Fill(head, 0, 2))
        {
            bool last = (head[0] & 128) != 0;
            int kind = head[0] & 15, more = (head[1] & 127) == 126 ? 2 : (head[1] & 127) == 127 ? 8 : 0;
            if ((head[1] & 128) == 0 || !await Fill(head, 2, more+4)) return;
            long length = more == 0 ? head[1] & 127 : 0;
            for (int i = 0; i < more; i++) length = length << 8 | head[2+i];
            if (kind == 8) { Send(new byte[] { 0x88, 0 }); return; }
            if (kind == 1 || kind == 2) { text = kind == 1; filled = 0; }
            byte[] to = kind > 8 || text ? order : picture;
            int from = kind > 8 ? 0 : filled;
            if (length < 0 || from+length > to.Length || !await Fill(to, from, (int)length)) return;
            for (int i = 0, end = (int)length; i < end; i++) to[from+i] ^= head[2+more+(i & 3)];
            if (kind > 8) continue;
            filled += (int)length;
            if (!last) continue;
            if (text) Order(Encoding.ASCII.GetString(order, 0, filled));
            else if (filled == Whole && window != IntPtr.Zero) PostMessage(window, Picture, IntPtr.Zero, IntPtr.Zero);
            filled = 0;
        }
    }
    async Task<bool> Fill(byte[] to, int from, int length)
    {
        while (length > 0)
        {
            int read = await page.ReadAsync(to, from, length);
            if (read == 0) return false;
            from += read;
            length -= read;
        }
        return true;
    }
    void Order(string text)
    {
        if (!text.StartsWith("place:") || (thread.ThreadState & ThreadState.Unstarted) == 0) return;
        string[] at = text.Substring(6).Split(',');
        int x, y, wide, high;
        if (at.Length != 4 || !int.TryParse(at[0], out x) || !int.TryParse(at[1], out y) || !int.TryParse(at[2], out wide) || !int.TryParse(at[3], out high)) return;
        place = new Rect { Left = x, Top = y, Right = x+wide, Bottom = y+high };
        thread.Start();
    }
    void Say(string text)               // always far shorter than 126 letters
    {
        var frame = new byte[text.Length+2];
        frame[0] = 0x81;
        frame[1] = (byte)Encoding.ASCII.GetBytes(text, 0, text.Length, frame, 2);
        Send(frame);
    }
    void Send(byte[] frame)
    {
        try { lock (page) page.Write(frame, 0, frame.Length); }
        catch (IOException) { left = true; }
        catch (ObjectDisposedException) { left = true; }
    }

    // ---- The window -----------------------------------------------------------------
    const uint Picture = 0x8001, Gone = 0x8002;
    const string ClassName = "AppleMusicStudioFloatingRecord";
    static readonly Procedure procedure = Handle;       // has to live as long as the windows do
    static readonly object once = new object();
    static bool registered;
    [ThreadStatic] static Float mine;
    volatile IntPtr window;
    IntPtr owner, ownerStyle, dc, bitmap, oldBitmap, bits;
    Point first, press, previous, origin, lastClick, turn;
    int fadeStart, lastClickTime;
    byte opacity = 1, fadeFrom;
    bool visible, fading, returning, ended, pressed, dragging, moving, clicked;

    void Run()
    {
        mine = this;
        try
        {
            try { SetThreadDpiAwarenessContext(new IntPtr(-4)); } catch (EntryPointNotFoundException) { }      // real screen points
            owner = Owner();
            if (owner == IntPtr.Zero || !Create()) { Helper.Log("the floating record finds no window"); Say("mini-idle"); return; }
            if (left) PostMessage(window, Gone, IntPtr.Zero, IntPtr.Zero);
            Say("ready");
            Message message;
            while (GetMessage(out message, IntPtr.Zero, 0, 0) > 0) DispatchMessage(ref message);
        }
        catch (Exception problem) { Helper.Log("floating record: "+problem.Message); }
        finally { Release(); mine = null; }
    }
    // Spotify's small window: the one that stays on top, nearest to where the page says it is.
    IntPtr Owner()
    {
        IntPtr best = IntPtr.Zero;
        long least = long.MaxValue;
        EnumWindows(delegate(IntPtr one, IntPtr nothing)
        {
            Rect at;
            int id;
            if (!IsWindowVisible(one) || (GetWindowLongPtr(one, -20).ToInt64() & 8) == 0) return true;
            var name = new StringBuilder(64);
            GetClassName(one, name, name.Capacity);
            if (name.ToString() != "Chrome_WidgetWin_1" || !GetWindowRect(one, out at)) return true;
            GetWindowThreadProcessId(one, out id);
            string path = Helper.PathOf(id);
            if (path == null || !path.EndsWith(@"\Spotify.exe", StringComparison.OrdinalIgnoreCase)) return true;
            long far = Math.Abs((long)at.Left-place.Left)+Math.Abs((long)at.Top-place.Top)+Math.Abs((long)at.Right-place.Right)+Math.Abs((long)at.Bottom-place.Bottom);
            if (far < least) { least = far; best = one; }
            return true;
        }, IntPtr.Zero);
        return best;
    }
    bool Create()
    {
        IntPtr module = GetModuleHandle(null);
        lock (once)
        {
            if (!registered)
            {
                var kind = new WindowClass { style = 8, procedure = procedure, instance = module, cursor = LoadCursor(IntPtr.Zero, new IntPtr(32649)), name = ClassName };
                registered = RegisterClass(ref kind) != 0;
            }
        }
        var info = new BitmapInfo { size = 40, width = Size, height = -Size, planes = 1, bits = 32 };
        dc = CreateCompatibleDC(IntPtr.Zero);
        bitmap = CreateDIBSection(dc, ref info, 0, out bits, IntPtr.Zero, 0);
        if (bitmap == IntPtr.Zero) return false;
        oldBitmap = SelectObject(dc, bitmap);
        window = CreateWindowEx(0x80088, ClassName, "Floating record", 0x80000000, 0, 0, Size, Size, IntPtr.Zero, IntPtr.Zero, module, IntPtr.Zero);
        return window != IntPtr.Zero;
    }
    void Release()
    {
        if (oldBitmap != IntPtr.Zero) SelectObject(dc, oldBitmap);
        if (bitmap != IntPtr.Zero) DeleteObject(bitmap);
        if (dc != IntPtr.Zero) DeleteDC(dc);
        oldBitmap = bitmap = dc = bits = window = IntPtr.Zero;
    }
    static Point Fit(IntPtr near, Rect at)
    {
        var screen = new MonitorInfo { size = 40 };
        if (!GetMonitorInfo(near != IntPtr.Zero ? MonitorFromWindow(near, 2) : MonitorFromRect(ref at, 2), ref screen)) return new Point { X = at.Left, Y = at.Top };
        return new Point {
            X = Math.Min(Math.Max(at.Left, screen.work.Left), Math.Max(screen.work.Left, screen.work.Right-(at.Right-at.Left))),
            Y = Math.Min(Math.Max(at.Top, screen.work.Top), Math.Max(screen.work.Top, screen.work.Bottom-(at.Bottom-at.Top))) };
    }
    bool Draw(Point at)
    {
        var extent = new Point { X = Size, Y = Size };
        var from = new Point();
        var blend = new Blend { opacity = opacity, format = 1 };
        return UpdateLayeredWindow(window, IntPtr.Zero, ref at, ref extent, dc, ref from, 0, ref blend, 2);
    }

    void Present()
    {
        Rect at;
        if (visible)
        {
            Marshal.Copy(picture, 0, bits, Whole);
            if (GetWindowRect(window, out at) && Draw(new Point { X = at.Left, Y = at.Top })) Say("consumed");
            else Return();
            return;
        }
        // The small window only goes once there is a real picture of the record.
        int covered = 0;
        for (int y = 24; y < Size-24 && covered < 12; y += 8)
            for (int x = 24; x < Size-24; x += 8) if (picture[(y*Size+x)*4+3] > 32) covered++;
        if (covered < 12 || !IsWindow(owner)) { Say("consumed"); return; }
        if (DwmGetWindowAttribute(owner, 9, out at, 16) != 0) GetWindowRect(owner, out at);
        int left_ = at.Left+(at.Right-at.Left-Size)/2, top = at.Top+(at.Bottom-at.Top-Size)/2;
        first = Fit(owner, new Rect { Left = left_, Top = top, Right = left_+Size, Bottom = top+Size });
        Marshal.Copy(picture, 0, bits, Whole);
        if (!Draw(first)) { Return(); return; }
        // It stays there for its page, but lets everything through: nothing to see and nothing to click.
        ownerStyle = GetWindowLongPtr(owner, -20);
        SetWindowLongPtr(owner, -20, new IntPtr(ownerStyle.ToInt64() | 0x80020));
        if (!SetLayeredWindowAttributes(owner, 0, 254, 2)) { SetWindowLongPtr(owner, -20, ownerStyle); Return(); return; }
        visible = true;
        Fade(false);
        ShowWindow(window, 4);
        SetTimer(window, new IntPtr(1), 16, IntPtr.Zero);
        Say("shown");
        Say("consumed");
    }
    void Fade(bool back)
    {
        returning = back;
        fadeFrom = opacity;
        fadeStart = Environment.TickCount;
        fading = true;
    }
    void Animate()
    {
        if (!IsWindow(owner)) { Return(); return; }
        if (!fading) return;
        double t = Math.Min(1, unchecked(Environment.TickCount-fadeStart)/220.0), ease = t*t*t*(10+t*(-15+6*t));
        opacity = (byte)Math.Round(fadeFrom+((returning ? 0 : 255)-fadeFrom)*ease);
        SetLayeredWindowAttributes(owner, 0, (byte)(255-opacity), 2);
        Rect at;
        if (!GetWindowRect(window, out at) || !Draw(new Point { X = at.Left, Y = at.Top }) || t >= 1 && returning) { Return(); return; }
        if (t < 1) return;
        fading = false;
        SetTimer(window, new IntPtr(1), 750, IntPtr.Zero);
    }
    // The small window comes back as far away as the record has been moved.
    void PlaceOwner()
    {
        Rect record, at;
        if (!GetWindowRect(window, out record) || !GetWindowRect(owner, out at)) return;
        int dx = record.Left-first.X, dy = record.Top-first.Y;
        if (dx == 0 && dy == 0) return;
        var to = Fit(IntPtr.Zero, new Rect { Left = at.Left+dx, Top = at.Top+dy, Right = at.Right+dx, Bottom = at.Bottom+dy });
        SetWindowPos(owner, IntPtr.Zero, to.X, to.Y, 0, 0, 0x15);
    }
    void Return()
    {
        if (ended) return;
        ended = true;
        if (visible && IsWindow(owner))
        {
            if (!returning) PlaceOwner();
            SetLayeredWindowAttributes(owner, 0, 255, 2);
            SetWindowLongPtr(owner, -20, ownerStyle);
            RedrawWindow(owner, IntPtr.Zero, IntPtr.Zero, 0x481);
            if (!left) SetForegroundWindow(owner);
        }
        Say("mini-idle");
        DestroyWindow(window);
        PostQuitMessage(0);
    }
    void FadeBack()
    {
        if (returning) return;
        KillTimer(window, new IntPtr(2));
        lastClickTime = 0;
        PlaceOwner();
        Fade(true);
        SetTimer(window, new IntPtr(1), 16, IntPtr.Zero);
    }

    // ---- The mouse --------------------------------------------------------------------
    // Pulling turns it, with Shift it moves; a click opens the case, two go back.
    void Turn()
    {
        KillTimer(window, new IntPtr(3));
        var by = turn;
        turn = new Point();
        if (by.X != 0 || by.Y != 0) Say("mini-rotate:"+by.X+":"+by.Y);
    }
    void Drag(IntPtr at)
    {
        var cursor = At(at);
        if (!pressed || !ClientToScreen(window, ref cursor)) return;
        int dx = cursor.X-press.X, dy = cursor.Y-press.Y;
        if (Math.Abs(dx) >= GetSystemMetrics(68) || Math.Abs(dy) >= GetSystemMetrics(69)) dragging = true;
        if (!dragging) return;
        if (moving) { SetWindowPos(window, IntPtr.Zero, origin.X+dx, origin.Y+dy, 0, 0, 0x15); return; }
        int x = cursor.X-previous.X, y = cursor.Y-previous.Y;
        previous = cursor;
        if (x == 0 && y == 0) return;
        bool begins = turn.X == 0 && turn.Y == 0;
        turn.X += x;
        turn.Y += y;
        if (begins) SetTimer(window, new IntPtr(3), 12, IntPtr.Zero);
    }
    void OpenCase()
    {
        KillTimer(window, new IntPtr(2));
        lastClickTime = 0;
        Say("mini-toggle-case");
    }
    static Point At(IntPtr place) { long both = place.ToInt64(); return new Point { X = (short)(both & 0xFFFF), Y = (short)(both >> 16 & 0xFFFF) }; }
    static int Now() { int time = Environment.TickCount; return time == 0 ? 1 : time; }
    static bool Shift { get { return GetKeyState(16) < 0; } }

    static IntPtr Handle(IntPtr window, uint message, IntPtr w, IntPtr l)
    {
        var record = mine;
        // Nothing may leave this the hard way: Windows would end the whole program.
        try { if (record != null && record.window == window && !record.ended && record.Did(message, w, l)) return new IntPtr(message == 0x20 ? 1 : 0); }
        catch (Exception problem) { Helper.Log("floating record: "+problem.Message); record.Return(); return IntPtr.Zero; }
        return DefWindowProc(window, message, w, l);
    }
    bool Did(uint message, IntPtr w, IntPtr l)
    {
        Rect at;
        switch (message)
        {
            case Picture: Present(); return true;
            case Gone: case 0x10: Return(); return true;
            case 0x20:                  // which pointer
                if (!(pressed ? moving : Shift)) return false;
                SetCursor(LoadCursor(IntPtr.Zero, new IntPtr(32646)));
                return true;
            case 0x201: case 0x203:     // left button, once and twice
                if (returning) return true;
                var cursor = At(l);
                if (!ClientToScreen(window, ref cursor) || !GetWindowRect(window, out at)) return true;
                moving = (w.ToInt64() & 4) != 0;
                bool near = Math.Abs(cursor.X-lastClick.X)*2 <= GetSystemMetrics(36) && Math.Abs(cursor.Y-lastClick.Y)*2 <= GetSystemMetrics(37);
                if (!moving && lastClickTime != 0 && (message == 0x203 || near && unchecked(Environment.TickCount-lastClickTime) <= GetDoubleClickTime())) { FadeBack(); return true; }
                press = previous = cursor;
                origin = new Point { X = at.Left, Y = at.Top };
                pressed = true;
                dragging = clicked = false;
                SetCapture(window);
                return true;
            case 0x200: Drag(l); return true;
            case 0x202:
                Drag(l);
                Turn();
                clicked = pressed && !dragging && !moving;
                if (dragging && moving && GetWindowRect(window, out at))
                {
                    var to = Fit(IntPtr.Zero, at);
                    SetWindowPos(window, IntPtr.Zero, to.X, to.Y, 0, 0, 0x15);
                }
                if (clicked)
                {
                    if (lastClickTime != 0) OpenCase();
                    lastClick = press;
                    lastClickTime = Now();
                    // It might become two: a single click counts when the time for the second is over.
                    SetTimer(window, new IntPtr(2), GetDoubleClickTime(), IntPtr.Zero);
                }
                pressed = dragging = false;
                if (GetCapture() == window) ReleaseCapture();
                return true;
            case 0x215: Turn(); pressed = dragging = false; return true;
            case 0x100:
                int key = w.ToInt32();
                if (key != 27 && key != 13 && key != 32) return false;
                Return();
                return true;
            case 0x113:
                if (w == new IntPtr(1)) Animate();
                else if (w == new IntPtr(3)) Turn();
                else if (lastClickTime != 0 && unchecked(Environment.TickCount-lastClickTime) >= GetDoubleClickTime()) OpenCase();
                return true;
        }
        return false;
    }

    // ---- Windows ------------------------------------------------------------------------
    delegate IntPtr Procedure(IntPtr window, uint message, IntPtr w, IntPtr l);
    delegate bool EachWindow(IntPtr window, IntPtr data);
    [StructLayout(LayoutKind.Sequential)] struct Point { public int X, Y; }
    [StructLayout(LayoutKind.Sequential)] struct Rect { public int Left, Top, Right, Bottom; }
    [StructLayout(LayoutKind.Sequential)] struct Message { public IntPtr window; public uint message; public IntPtr w, l; public uint time; public Point at; }
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] struct WindowClass { public uint style; public Procedure procedure; public int extra, windowExtra; public IntPtr instance, icon, cursor, background; public string menu, name; }
    [StructLayout(LayoutKind.Sequential)] struct BitmapInfo { public int size, width, height; public short planes, bits; public int compression, imageSize, x, y, used, important, colours; }
    [StructLayout(LayoutKind.Sequential)] struct MonitorInfo { public int size; public Rect all, work; public int flags; }
    [StructLayout(LayoutKind.Sequential, Pack = 1)] struct Blend { public byte operation, flags, opacity, format; }
    [DllImport("user32.dll")] static extern IntPtr SetThreadDpiAwarenessContext(IntPtr context);
    [DllImport("user32.dll", CharSet = CharSet.Unicode, SetLastError = true)] static extern ushort RegisterClass(ref WindowClass kind);
    [DllImport("user32.dll", CharSet = CharSet.Unicode, SetLastError = true)] static extern IntPtr CreateWindowEx(int extended, string kind, string title, uint style, int x, int y, int wide, int high, IntPtr parent, IntPtr menu, IntPtr instance, IntPtr data);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr DefWindowProc(IntPtr window, uint message, IntPtr w, IntPtr l);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetMessage(out Message message, IntPtr window, uint from, uint to);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr DispatchMessage(ref Message message);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern bool PostMessage(IntPtr window, uint message, IntPtr w, IntPtr l);
    [DllImport("user32.dll")] static extern void PostQuitMessage(int code);
    [DllImport("user32.dll")] static extern bool DestroyWindow(IntPtr window);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr window, int how);
    [DllImport("user32.dll")] static extern bool IsWindow(IntPtr window);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr window);
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr window, out Rect at);
    [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr window, IntPtr after, int x, int y, int wide, int high, uint flags);
    [DllImport("user32.dll")] static extern bool RedrawWindow(IntPtr window, IntPtr rect, IntPtr region, uint flags);
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr window);
    [DllImport("user32.dll", EntryPoint = "GetWindowLongPtrW")] static extern IntPtr GetWindowLongPtr(IntPtr window, int which);
    [DllImport("user32.dll", EntryPoint = "SetWindowLongPtrW")] static extern IntPtr SetWindowLongPtr(IntPtr window, int which, IntPtr value);
    [DllImport("user32.dll")] static extern bool SetLayeredWindowAttributes(IntPtr window, uint key, byte alpha, uint flags);
    [DllImport("user32.dll")] static extern bool UpdateLayeredWindow(IntPtr window, IntPtr screen, ref Point to, ref Point extent, IntPtr from, ref Point origin, uint key, ref Blend blend, uint flags);
    [DllImport("user32.dll")] static extern bool EnumWindows(EachWindow each, IntPtr data);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr window, StringBuilder name, int length);
    [DllImport("user32.dll")] static extern int GetWindowThreadProcessId(IntPtr window, out int process);
    [DllImport("user32.dll")] static extern IntPtr MonitorFromWindow(IntPtr window, uint how);
    [DllImport("user32.dll")] static extern IntPtr MonitorFromRect(ref Rect at, uint how);
    [DllImport("user32.dll")] static extern bool GetMonitorInfo(IntPtr monitor, ref MonitorInfo info);
    [DllImport("user32.dll")] static extern IntPtr SetTimer(IntPtr window, IntPtr id, int time, IntPtr call);
    [DllImport("user32.dll")] static extern bool KillTimer(IntPtr window, IntPtr id);
    [DllImport("user32.dll")] static extern bool ClientToScreen(IntPtr window, ref Point at);
    [DllImport("user32.dll")] static extern IntPtr SetCapture(IntPtr window);
    [DllImport("user32.dll")] static extern IntPtr GetCapture();
    [DllImport("user32.dll")] static extern bool ReleaseCapture();
    [DllImport("user32.dll")] static extern IntPtr LoadCursor(IntPtr instance, IntPtr name);
    [DllImport("user32.dll")] static extern IntPtr SetCursor(IntPtr cursor);
    [DllImport("user32.dll")] static extern short GetKeyState(int key);
    [DllImport("user32.dll")] static extern int GetSystemMetrics(int which);
    [DllImport("user32.dll")] static extern int GetDoubleClickTime();
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern IntPtr GetModuleHandle(string name);
    [DllImport("gdi32.dll")] static extern IntPtr CreateCompatibleDC(IntPtr dc);
    [DllImport("gdi32.dll")] static extern IntPtr CreateDIBSection(IntPtr dc, ref BitmapInfo info, uint usage, out IntPtr bits, IntPtr section, uint offset);
    [DllImport("gdi32.dll")] static extern IntPtr SelectObject(IntPtr dc, IntPtr thing);
    [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr thing);
    [DllImport("gdi32.dll")] static extern bool DeleteDC(IntPtr dc);
    [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr window, int which, out Rect value, int size);
}
