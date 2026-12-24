// Listens to what is playing, so that the lights of the stage follow the music. It hears only the one app that shows the
// stage, never the microphone nor any other program, and only while the stage is on the screen. Nothing is kept: every
// hundredth of a second becomes 24 numbers, how loud each part of the sound from low to high is, and is forgotten.
using System;
using System.Collections.Generic;
using System.IO;
using System.Net.Sockets;
using System.Runtime.InteropServices;
using System.Threading;
using System.Threading.Tasks;

static class Sound
{
    public const int Bands = 24;

    // Over the same connection as the pages (Server.cs). Every message is the number of the ear, a number that counts the
    // hundredths of a second, and the loudness of the bands. The page itself says nothing; when it is gone, so are the ears.
    public static async Task Talk(NetworkStream stream)
    {
        var turn = new object();
        bool open = true;
        stream.WriteTimeout = 500;      // a page that no longer listens must not hold anything up
        var ears = new Ears(false, message =>
        {
            try { lock (turn) if (open) stream.Write(message, 0, message.Length); }
            catch (Exception) { open = false; }
        });
        var word = new byte[128];
        var read = stream.ReadAsync(word, 0, word.Length);
        try
        {
            while (open)
            {
                ears.Look();
                if (await Task.WhenAny(read, Task.Delay(2000)) != read) continue;
                if (await read == 0 || (word[0] & 15) == 8) break;
                read = stream.ReadAsync(word, 0, word.Length);
            }
        }
        catch (Exception) { }       // the page went away
        finally { lock (turn) open = false; ears.Stop(); }
    }
    // Spotify's page may not open a connection to this PC. It asks for the news the way it asks for its files (Spotify.cs),
    // again and again, and is answered as soon as there is some.
    static readonly List<byte[]> news = new List<byte[]>();
    static TaskCompletionSource<bool> waiting;
    static Ears asked;
    static DateTime lately;
    public static async Task<byte[]> Next()
    {
        Task some = null;
        lock (news)
        {
            lately = DateTime.UtcNow;
            if (asked == null) { news.Clear(); asked = new Ears(true, Keep); var mind = Task.Run((Func<Task>)Mind); }
            if (news.Count < 3) some = (waiting = waiting ?? new TaskCompletionSource<bool>()).Task;
        }
        if (some != null) await Task.WhenAny(some, Task.Delay(1000));
        lock (news)
        {
            waiting = null;
            var all = new MemoryStream();
            foreach (byte[] message in news) all.Write(message, 2, message.Length-2);
            news.Clear();
            return all.ToArray();
        }
    }
    static void Keep(byte[] message)
    {
        TaskCompletionSource<bool> some = null;
        lock (news)
        {
            news.Add(message);
            if (news.Count > 100) news.RemoveAt(0);
            if (news.Count >= 3) some = waiting;
        }
        if (some != null) Task.Run(() => some.TrySetResult(true));      // whoever waits goes on elsewhere, for this thread listens
    }
    static async Task Mind()
    {
        while (true)
        {
            try { asked.Look(); } catch (Exception) { }
            await Task.Delay(2000);
            lock (news) if (DateTime.UtcNow-lately > TimeSpan.FromSeconds(4)) { asked.Stop(); asked = null; return; }      // nobody asks any more
        }
    }
    // All the programs that play the sound of one app. It may give its sound to another of them, or start that one later.
    sealed class Ears
    {
        readonly List<Ear> all = new List<Ear>();
        readonly HashSet<int> known = new HashSet<int>();
        readonly bool spotify;
        readonly Action<byte[]> say;
        public Ears(bool ofSpotify, Action<byte[]> tell) { spotify = ofSpotify; say = tell; }
        public void Look() { foreach (int id in Who(spotify)) if (known.Add(id)) all.Add(new Ear(id, (byte)all.Count, say)); }
        public void Stop() { foreach (var ear in all) ear.Stop(); }
    }
    // Apple Music has a second program that plays the sound for it. Tests name one of their own.
    static readonly string told = Environment.GetEnvironmentVariable("STUDIO_SOUND_OF");
    static IEnumerable<int> Who(bool spotify)
    {
        foreach (int id in Helper.All())
        {
            string path = Helper.PathOf(id);
            if (path == null) continue;
            string name = Path.GetFileName(path).ToLowerInvariant();
            if (told != null ? name == told.ToLowerInvariant() : spotify ? name == "spotify.exe" && id == Spotify.Owner :
                path.IndexOf(@"\AppleInc.AppleMusicWin_", StringComparison.OrdinalIgnoreCase) >= 0 && (name == "applemusic.exe" || name == "amplibraryagent.exe")) yield return id;
        }
    }

    // ---- One program's sound ----------------------------------------------------------
    sealed class Ear
    {
        const int Rate = 48000, Step = Rate/100, Window = 2048;
        readonly int program;
        readonly byte number;
        readonly Action<byte[]> say;
        readonly Thread thread;
        volatile bool stop;
        static bool refused;

        public Ear(int id, byte which, Action<byte[]> tell)
        {
            program = id;
            number = which;
            say = tell;
            thread = new Thread(Run) { IsBackground = true, Priority = ThreadPriority.AboveNormal };
            thread.SetApartmentState(ApartmentState.MTA);
            thread.Start();
        }
        public void Stop() { stop = true; }

        void Run()
        {
            IAudioClient client = null;
            var ready = new AutoResetEvent(false);
            IntPtr format = IntPtr.Zero;
            try
            {
                client = Reach(program);
                // 48000 times a second, two sides, as fractions. Windows converts whatever the app plays.
                format = Marshal.AllocHGlobal(18);
                Marshal.Copy(new short[] { 3, 2, unchecked((short)Rate), 0, unchecked((short)(Rate*8 & 0xffff)), (short)(Rate*8 >> 16), 8, 32, 0 }, 0, format, 9);
                Check(client.Initialize(0, Loopback|EventCallback|AutoConvert|GoodQuality, 0, 0, format, IntPtr.Zero));
                Check(client.SetEventHandle(ready.SafeWaitHandle.DangerousGetHandle()));
                object service;
                Guid id = typeof(IAudioCaptureClient).GUID;
                Check(client.GetService(ref id, out service));
                var capture = (IAudioCaptureClient)service;
                Check(client.Start());
                Listen(capture, ready);
                client.Stop();
            }
            catch (Exception problem)
            {
                if (!refused) Helper.Log("the music cannot be heard, the lights keep their own time: "+problem.Message);
                refused = true;
            }
            finally
            {
                if (client != null) Marshal.ReleaseComObject(client);
                Marshal.FreeHGlobal(format);
                ready.Dispose();
            }
        }
        void Listen(IAudioCaptureClient capture, AutoResetEvent ready)
        {
            var ring = new float[Window];       // both sides as one, the last 43 thousandths of a second
            var part = new float[8192];
            int at = 0, due = Step, quiet = 1000;
            uint count = 0;
            while (!stop)
            {
                ready.WaitOne(200);
                uint waiting;
                while (!stop && capture.GetNextPacketSize(out waiting) == 0 && waiting > 0)
                {
                    IntPtr data; uint frames, flags; ulong place, time;
                    if (capture.GetBuffer(out data, out frames, out flags, out place, out time) != 0) break;
                    int floats = (int)frames*2;
                    bool silent = (flags & 2) != 0;
                    if (part.Length < floats) part = new float[floats];
                    if (!silent) Marshal.Copy(data, part, 0, floats);
                    capture.ReleaseBuffer(frames);
                    for (int i = 0; i < floats; i += 2)
                    {
                        float value = silent ? 0 : (part[i]+part[i+1])*.5f;
                        ring[at] = value;
                        at = (at+1) % Window;
                        if (value > 1e-5f || value < -1e-5f) quiet = 0;
                        if (--due > 0) continue;
                        due = Step;
                        count++;
                        // After three seconds without a sound there is nothing more to say until the next one.
                        if (quiet++ < 300) say(Message(count, ring, at));
                    }
                }
            }
        }

        // ---- From sound to numbers ----
        readonly double[] re = new double[Window], im = new double[Window];
        static readonly double[] hann = Table(i => .5-.5*Math.Cos(2*Math.PI*i/Window), Window), cos = Table(i => Math.Cos(2*Math.PI*i/Window), Window/2), sin = Table(i => -Math.Sin(2*Math.PI*i/Window), Window/2);
        static double[] Table(Func<int, double> f, int length) { var all = new double[length]; for (int i = 0; i < length; i++) all[i] = f(i); return all; }
        static readonly int[] edges = Edges();
        // From 35 to 16000 beats a second, evenly as the ear hears it, each at least one line of the spectrum wide.
        static int[] Edges()
        {
            var all = new int[Bands+1];
            for (int i = 0; i <= Bands; i++)
            {
                all[i] = (int)Math.Round(35*Math.Pow(16000/35.0, i/(double)Bands)*Window/Rate);
                if (i > 0 && all[i] <= all[i-1]) all[i] = all[i-1]+1;
            }
            return all;
        }
        byte[] Message(uint count, float[] ring, int at)
        {
            for (int i = 0, j = 0; i < Window; i++)
            {
                re[j] = ring[(at+i) % Window]*hann[i];
                im[j] = 0;
                int bit = Window >> 1;
                for (; (j & bit) != 0; bit >>= 1) j ^= bit;
                j ^= bit;
            }
            for (int size = 2; size <= Window; size <<= 1)
                for (int from = 0, half = size >> 1, skip = Window/size; from < Window; from += size)
                    for (int k = 0, a = from, b = from+half; k < half; k++, a++, b++)
                    {
                        double c = cos[k*skip], s = sin[k*skip], x = re[b]*c-im[b]*s, y = re[b]*s+im[b]*c;
                        re[b] = re[a]-x; im[b] = im[a]-y; re[a] += x; im[a] += y;
                    }
            var message = new byte[2+4+Bands];
            message[0] = 0x82;
            message[1] = 4+Bands;
            message[2] = number;
            for (int i = 0; i < 3; i++) message[3+i] = (byte)(count >> 8*i);
            for (int band = 0; band < Bands; band++)
            {
                double sum = 0;
                for (int i = edges[band]; i < edges[band+1]; i++) sum += re[i]*re[i]+im[i]*im[i];
                // 0 is a hundred decibels below the loudest, 255 the loudest.
                double loud = 10*Math.Log10(sum/(Window*Window/16.0)+1e-12);
                message[6+band] = (byte)Math.Max(0, Math.Min(255, (loud+100)*2.55));
            }
            return message;
        }
    }

    // ---- How Windows lets one program be heard ------------------------------------------
    const uint Loopback = 0x00020000, EventCallback = 0x00040000, GoodQuality = 0x08000000, AutoConvert = 0x80000000;
    static void Check(int result) { if (result < 0) Marshal.ThrowExceptionForHR(result); }
    static IAudioClient Reach(int program)
    {
        // Which program, and that everything it has started belongs to it.
        IntPtr wish = Marshal.AllocHGlobal(12), told = Marshal.AllocHGlobal(24);
        try
        {
            Marshal.WriteInt32(wish, 0, 1);
            Marshal.WriteInt32(wish, 4, program);
            Marshal.WriteInt32(wish, 8, 0);
            for (int i = 0; i < 24; i += 8) Marshal.WriteInt64(told, i, 0);
            Marshal.WriteInt16(told, 0, 65);
            Marshal.WriteInt32(told, 8, 12);
            Marshal.WriteIntPtr(told, 16, wish);
            var answer = new Answer();
            IActivateAudioInterfaceAsyncOperation operation;
            Guid id = typeof(IAudioClient).GUID;
            Check(ActivateAudioInterfaceAsync(@"VAD\Process_Loopback", ref id, told, answer, out operation));
            if (!answer.Done.WaitOne(5000)) throw new TimeoutException("Windows does not answer");
            int result;
            object client;
            Check(operation.GetActivateResult(out result, out client));
            Check(result);
            GC.KeepAlive(answer);
            return (IAudioClient)client;
        }
        finally { Marshal.FreeHGlobal(told); Marshal.FreeHGlobal(wish); }
    }
    // Windows answers from a thread of its own, and wants to see by this mark that it may.
    [ComImport, Guid("94EA2B94-E9CC-49E0-C0FF-EE64CA8F5B90"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IAgileObject { }
    sealed class Answer : IActivateAudioInterfaceCompletionHandler, IAgileObject
    {
        public readonly ManualResetEvent Done = new ManualResetEvent(false);
        public void ActivateCompleted(IActivateAudioInterfaceAsyncOperation operation) { Done.Set(); }
    }
    [DllImport("Mmdevapi.dll", CharSet = CharSet.Unicode, ExactSpelling = true)]
    static extern int ActivateAudioInterfaceAsync(string path, ref Guid id, IntPtr wish, IActivateAudioInterfaceCompletionHandler answer, out IActivateAudioInterfaceAsyncOperation operation);

    [ComImport, Guid("41D949AB-9862-444A-80F6-C261334DA5EB"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IActivateAudioInterfaceCompletionHandler { void ActivateCompleted(IActivateAudioInterfaceAsyncOperation operation); }
    [ComImport, Guid("72A22D78-CDE4-431D-B8CC-843A71199B6D"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IActivateAudioInterfaceAsyncOperation { [PreserveSig] int GetActivateResult(out int result, [MarshalAs(UnmanagedType.IUnknown)] out object client); }
    [ComImport, Guid("1CB9AD4C-DBFA-4c32-B178-C2F568A703B2"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IAudioClient
    {
        [PreserveSig] int Initialize(int share, uint flags, long duration, long period, IntPtr format, IntPtr session);
        [PreserveSig] int GetBufferSize(out uint frames);
        [PreserveSig] int GetStreamLatency(out long latency);
        [PreserveSig] int GetCurrentPadding(out uint frames);
        [PreserveSig] int IsFormatSupported(int share, IntPtr format, IntPtr closest);
        [PreserveSig] int GetMixFormat(out IntPtr format);
        [PreserveSig] int GetDevicePeriod(out long usual, out long least);
        [PreserveSig] int Start();
        [PreserveSig] int Stop();
        [PreserveSig] int Reset();
        [PreserveSig] int SetEventHandle(IntPtr handle);
        [PreserveSig] int GetService(ref Guid id, [MarshalAs(UnmanagedType.IUnknown)] out object service);
    }
    [ComImport, Guid("C8ADBD64-E71E-48a0-A4DE-185C395CD317"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IAudioCaptureClient
    {
        [PreserveSig] int GetBuffer(out IntPtr data, out uint frames, out uint flags, out ulong place, out ulong time);
        [PreserveSig] int ReleaseBuffer(uint frames);
        [PreserveSig] int GetNextPacketSize(out uint frames);
    }
}
