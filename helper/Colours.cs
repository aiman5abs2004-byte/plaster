// Casts the words, breaks and covers of the theme in its other colours. There are pictures of the white and of
// the dark grey plaster only; every other plaster is one of these two with a pigment (../colours.js). A picture
// is ready after a few hundredths of a second, so none of them has to be kept or downloaded.
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Imaging;
using System.Globalization;
using System.IO;
using System.Runtime.InteropServices;
using System.Text.RegularExpressions;

sealed class Colour
{
    public bool Dark;
    public string Mark;     // changes with its tones, so nobody keeps an old picture
    byte[] tones;           // blue, green and red for each of the 256 greys

    static readonly object reading = new object();
    static Dictionary<string, Colour> all;
    static DateTime since;
    // The colour with this name, or nothing. The list is read again when it has changed.
    public static Colour Of(string name)
    {
        string file = Path.Combine(Helper.Root, "colours.js");
        lock (reading)
        {
            DateTime now = File.GetLastWriteTimeUtc(file);
            if (all == null || now != since) { all = Read(File.Exists(file) ? File.ReadAllText(file) : ""); since = now; }
            Colour one;
            return all.TryGetValue(name, out one) ? one : null;
        }
    }
    static Dictionary<string, Colour> Read(string text)
    {
        var found = new Dictionary<string, Colour>();
        foreach (Match one in Regex.Matches(text, @"id:'([a-z]+)'[^\r\n]*dark:(true|false), tones:'([0-9A-F: ]+)'"))
        {
            var tones = new byte[768];
            int low = 0, from = 0;
            foreach (string stop in one.Groups[3].Value.Split(' '))
            {
                string[] pair = stop.Split(':');
                int high = Math.Min(255, int.Parse(pair[0], CultureInfo.InvariantCulture)), to = int.Parse(pair[1], NumberStyles.HexNumber, CultureInfo.InvariantCulture);
                for (int grey = low; grey <= high; grey++) for (int c = 0; c < 3; c++)
                {
                    int a = from>>8*c&255, b = to>>8*c&255;
                    tones[grey*3+c] = (byte)Math.Floor(high == low ? b : a+(b-a)*(double)(grey-low)/(high-low)+.5);
                }
                low = high; from = to;
            }
            found[one.Groups[1].Value] = new Colour { Dark = one.Groups[2].Value == "true", Mark = one.Groups[1].Value+(uint)one.Groups[3].Value.GetHashCode(), tones = tones };
        }
        return found;
    }
    // Plaster takes the pigment, a crystal keeps most of its own clear colour. In the pictures the plaster is
    // always a little warm and the crystals are a little blue; that tells them apart.
    public byte[] Cast(string file)
    {
        using (var data = new FileStream(file, FileMode.Open, FileAccess.Read, FileShare.ReadWrite|FileShare.Delete))
        using (var picture = new Bitmap(data))
        using (var made = new MemoryStream())
        {
            var bits = picture.LockBits(new Rectangle(0, 0, picture.Width, picture.Height), ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
            try
            {
                var points = new byte[bits.Stride*bits.Height];
                Marshal.Copy(bits.Scan0, points, 0, points.Length);
                for (int i = 0; i < points.Length; i += 4)
                {
                    if (points[i+3] == 0) continue;
                    int blue = points[i], green = points[i+1], red = points[i+2], tone = (red*299+green*587+blue*114+500)/1000*3, own = Math.Max(0, Math.Min(159, (blue-red+1)*159/6));
                    points[i] = (byte)(tones[tone]+(blue-tones[tone])*own/256);
                    points[i+1] = (byte)(tones[tone+1]+(green-tones[tone+1])*own/256);
                    points[i+2] = (byte)(tones[tone+2]+(red-tones[tone+2])*own/256);
                }
                Marshal.Copy(points, 0, bits.Scan0, points.Length);
            }
            finally { picture.UnlockBits(bits); }
            picture.Save(made, ImageFormat.Png);
            return made.ToArray();
        }
    }
}
