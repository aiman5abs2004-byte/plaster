// Just enough JSON. The setup reads GitHub's answers with the same file.
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Text;

static class Json
{
    public static string Quote(string text)
    {
        if (text == null) return "null";
        var out_ = new StringBuilder(text.Length+2).Append('"');
        foreach (char c in text)
        {
            if (c == '"' || c == '\\') out_.Append('\\').Append(c);
            else if (c < 32 || c == '\u2028' || c == '\u2029') out_.Append("\\u").Append(((int)c).ToString("x4"));
            else out_.Append(c);
        }
        return out_.Append('"').ToString();
    }
    public static string Number(double value) { return double.IsNaN(value) || double.IsInfinity(value) ? "0" : value.ToString("R", CultureInfo.InvariantCulture); }

    // Objects become Dictionary<string, object>, lists List<object>, numbers double.
    public static object Read(string text)
    {
        int at = 0;
        object value = Value(text, ref at, 0);
        Space(text, ref at);
        if (at != text.Length) throw new FormatException("JSON goes on after its end");
        return value;
    }
    public static object Get(object from, params string[] path)
    {
        foreach (string name in path)
        {
            var map = from as Dictionary<string, object>;
            if (map == null || !map.TryGetValue(name, out from)) return null;
        }
        return from;
    }
    static void Space(string s, ref int at) { while (at < s.Length && s[at] <= ' ') at++; }
    static object Value(string s, ref int at, int depth)
    {
        Space(s, ref at);
        if (at >= s.Length || depth > 64) throw new FormatException("JSON ends too early");
        char c = s[at];
        if (c == '{')
        {
            var map = new Dictionary<string, object>();
            at++;
            Space(s, ref at);
            if (at < s.Length && s[at] == '}') { at++; return map; }
            while (true)
            {
                Space(s, ref at);
                string name = Text(s, ref at);
                Space(s, ref at);
                if (at >= s.Length || s[at++] != ':') throw new FormatException("JSON misses a colon");
                map[name] = Value(s, ref at, depth+1);
                Space(s, ref at);
                if (at >= s.Length) throw new FormatException("JSON ends too early");
                if (s[at] == ',') { at++; continue; }
                if (s[at++] == '}') return map;
                throw new FormatException("JSON misses a comma");
            }
        }
        if (c == '[')
        {
            var list = new List<object>();
            at++;
            Space(s, ref at);
            if (at < s.Length && s[at] == ']') { at++; return list; }
            while (true)
            {
                list.Add(Value(s, ref at, depth+1));
                Space(s, ref at);
                if (at >= s.Length) throw new FormatException("JSON ends too early");
                if (s[at] == ',') { at++; continue; }
                if (s[at++] == ']') return list;
                throw new FormatException("JSON misses a comma");
            }
        }
        if (c == '"') return Text(s, ref at);
        if (string.CompareOrdinal(s, at, "true", 0, 4) == 0) { at += 4; return true; }
        if (string.CompareOrdinal(s, at, "false", 0, 5) == 0) { at += 5; return false; }
        if (string.CompareOrdinal(s, at, "null", 0, 4) == 0) { at += 4; return null; }
        int from = at;
        while (at < s.Length && "+-0123456789.eE".IndexOf(s[at]) >= 0) at++;
        return double.Parse(s.Substring(from, at-from), NumberStyles.Float, CultureInfo.InvariantCulture);
    }
    static string Text(string s, ref int at)
    {
        if (at >= s.Length || s[at] != '"') throw new FormatException("JSON misses a text");
        int from = ++at;
        while (at < s.Length && s[at] != '"' && s[at] != '\\') at++;
        if (at < s.Length && s[at] == '"') return s.Substring(from, at++-from);
        var out_ = new StringBuilder().Append(s, from, at-from);
        while (at < s.Length)
        {
            char c = s[at++];
            if (c == '"') return out_.ToString();
            if (c != '\\') { out_.Append(c); continue; }
            if (at >= s.Length) break;
            c = s[at++];
            if (c == 'n') out_.Append('\n');
            else if (c == 't') out_.Append('\t');
            else if (c == 'r') out_.Append('\r');
            else if (c == 'b') out_.Append('\b');
            else if (c == 'f') out_.Append('\f');
            else if (c == 'u' && at+4 <= s.Length) { out_.Append((char)int.Parse(s.Substring(at, 4), NumberStyles.HexNumber, CultureInfo.InvariantCulture)); at += 4; }
            else out_.Append(c);
        }
        throw new FormatException("JSON text does not end");
    }
}
