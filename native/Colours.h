// ---- The plasters ------------------------------------------------------------------------
// The same list as in ../colours.js, which says how it works. The setup is only built when both are equal.
struct Plaster { const wchar_t *id, *name; bool dark; const wchar_t* tones; };
constexpr Plaster Plasters[] = {
    {L"light", L"Bright", false, L""},
    {L"dark", L"Dark", true, L""},
    {L"crimson", L"Crimson", true, L"0:000000 38:490616 58:661827 74:7B2836 116:A75760 160:C78D92 188:D6B1B3 241:F8EDEE 255:FEFEFE"},
    {L"malachite", L"Malachite", true, L"0:000000 38:062D20 58:174232 74:275342 116:557E6C 160:8BA79A 188:B2C3BB 241:EDF1EF 255:FEFEFE"},
    {L"lapis", L"Lapis", true, L"0:000000 38:122446 58:223861 74:314874 116:5B739F 160:8FA0BF 188:B1BCCF 241:EDF0F6 255:FEFEFE"},
    {L"umber", L"Umber", true, L"0:000000 38:332013 58:4A3323 74:5C4332 116:866D5D 160:AD9B8F 188:C4B9B1 241:F3EFED 255:FEFEFE"},
    {L"sandstone", L"Sandstone", false, L"0:000000 22:171614 97:62594D 125:7D7262 207:C9B8A2 227:DBC9B2 237:E3D2BB 246:F1E3D1 255:FBF5ED"},
    {L"rose", L"Rose Quartz", false, L"0:000000 22:171616 97:655758 125:806F6F 207:CDB4B5 227:DFC5C6 237:E7CECF 246:F4DFE0 255:FDF3F4"},
};
constexpr unsigned BrightPlaster = 0, DarkPlaster = 1;

// The number of a name, or nothing that is on the list.
unsigned PlasterCalled(const std::wstring& id) {
    unsigned at = 0;
    while (at < ARRAYSIZE(Plasters) && id != Plasters[at].id) ++at;
    return at;
}
// A colour of the white or the dark theme in one of the plasters. How clear it is stays.
// Quiet writing keeps clear of its ground, which a pigment brings nearer: #626160 is taken deeper, #A9A8A4 lighter.
Color Tinted(unsigned plaster, Color color) {
    const auto is = [&](int red, int green, int blue) { return color.red == red && color.green == green && color.blue == blue; };
    const int grey = is(98, 97, 96) ? 85 : is(169, 168, 164) ? 185 : (color.red * 299 + color.green * 587 + color.blue * 114 + 500) / 1000;
    int low = 0, from = 0;
    for (const wchar_t* at = Plasters[plaster].tones; *at; ) {
        wchar_t* end = nullptr;
        const int high = static_cast<int>(wcstol(at, &end, 10)), to = static_cast<int>(wcstol(end + 1, &end, 16));
        if (grey <= high) {
            const auto mix = [&](int shift) {
                const int a = from >> shift & 255, b = to >> shift & 255;
                return static_cast<unsigned char>(high == low ? b : a + (b - a) * double(grey - low) / (high - low) + .5);
            };
            return {color.alpha, mix(16), mix(8), mix(0)};
        }
        low = high;
        from = to;
        at = *end ? end + 1 : end;
    }
    return color;
}
std::wstring ColorText(Color color) {
    wchar_t text[10];
    swprintf(text, ARRAYSIZE(text), L"#%02X%02X%02X%02X", color.alpha, color.red, color.green, color.blue);
    return text;
}
