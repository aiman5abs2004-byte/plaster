// ---- The plaster of the pages ----------------------------------------------------------
// How the pages are painted right now. They are painted with a few shared brushes and take the
// rest from the theme they ask for, light or dark, so changing the plaster is one step (see SwitchPages).
struct PagePaint { const wchar_t* brush; Color light, dark; };
constexpr PagePaint PagePaints[] = {
    {PlasterWall, {255,238,237,234}, {255,76,74,72}}, {PlasterFace, {255,247,246,244}, {255,67,65,64}},
    {AshInk, {255,21,22,23}, {255,242,241,238}}, {DustInk, {255,98,97,96}, {255,189,188,184}},      // dark: 7.8 and 4.7 to 1
    {BlockInk, {255,242,241,238}, {255,21,22,23}}, {WallJoint, {255,21,22,23}, {255,38,37,35}},
    {MenuFace, {255,247,246,244}, {255,43,43,44}}, {MenuEdge, {255,21,22,23}, {255,90,90,92}},
    {PageTrack, {64,21,22,23}, {64,242,241,238}}, {MiniTrack, {66,21,22,23}, {66,242,241,238}},
    {QuestionFace, {255,255,255,255}, {13,255,255,255}},
    // the concrete beside the pages and what is written on it
    {ConcreteFace, {255,43,43,44}, {255,43,43,44}}, {ConcreteEdge, {255,90,90,92}, {255,90,90,92}}, {PaleInk, {255,242,241,238}, {255,242,241,238}},
    {PaleDustInk, {255,169,168,164}, {255,169,168,164}}, {PictureDustInk, {255,214,213,209}, {255,214,213,209}}, {CoalInk, {255,21,22,23}, {255,21,22,23}}};
struct PageChoice { bool known = false; unsigned plaster = BrightPlaster; };
thread_local PageChoice pageChoice;
void PaintPages(unsigned plaster) {
    pageChoice = {true, plaster};
    for (const auto& paint : PagePaints) TintShared(paint.brush, Tinted(plaster, Plasters[plaster].dark ? paint.dark : paint.light));
}
unsigned PagesPlaster() {
    if (!pageChoice.known) PaintPages(StagePlaster());
    return pageChoice.plaster;
}
bool PagesDark() { return Plasters[PagesPlaster()].dark; }
INT PagesTheme() { return PagesDark() ? ThemeDark : ThemeLight; }
// The parts this theme adds. They are told their theme before the window gets them, so they load
// the pictures of one mode only, whatever Windows is set to.
HRESULT LoadOwn(const wchar_t* markup, InstanceHandle* part) {
    const HRESULT hr = Load(markup, part);
    return SUCCEEDED(hr) ? SetThemeOf(*part, PagesTheme()) : hr;
}

// ---- App-wide resources ------------------------------------------------------------
// Apple's pages take their rounding and accent colours from named resources.
HRESULT OpenAppResources(ComRef& dictionary) {
    const GUID staticsId = {0x4e0d09f5,0x4358,0x512c,{0xa9,0x87,0x50,0x3b,0x52,0x84,0x8e,0x95}};
    const GUID applicationId = {0x06a8f4e7,0x1146,0x55af,{0x82,0x0d,0xeb,0xd5,0x56,0x43,0xb0,0x21}};
    ComRef statics, instance, application;
    HRESULT hr = ActivateXaml(L"Microsoft.UI.Xaml.Application", staticsId, statics);
    if (SUCCEEDED(hr)) hr = Slot<GetObject>(statics.value, 6)(statics.value, &instance.value);
    if (SUCCEEDED(hr)) hr = instance.As(applicationId, application);
    if (SUCCEEDED(hr)) hr = Slot<GetObject>(application.value, 6)(application.value, &dictionary.value);
    return SUCCEEDED(hr) && !dictionary.value ? E_POINTER : hr;
}

// Square, everywhere: buttons, covers, cards, menus, lists and sliders.
constexpr const wchar_t* CornerResources[] = {
    L"AppleButtonCornerRadius", L"BadgeCornerRadius", L"ColorPickerSliderCornerRadius",
    L"ComboBoxDropDownButtonBackgroundCornerRadius", L"ComboBoxHiglightBorderCornerRadius", L"ComboBoxItemCornerRadius",
    L"ComboBoxItemPillCornerRadius", L"ControlCornerRadius", L"DetailHeaderArtworkCornerRadius",
    L"ExtraLargeLockupCornerRadius", L"GridViewItemCheckBoxCornerRadius", L"GridViewItemCornerRadius",
    L"InfoBarActionButtonCornerRadius", L"LargeLockupBottomOnlyCornerRadius", L"LargeLockupCornerRadius",
    L"LargeLockupTopOnlyCornerRadius", L"ListViewItemCheckBoxCornerRadius", L"ListViewItemCornerRadius",
    L"ListViewItemSelectionIndicatorCornerRadius", L"LockupCornerRadius", L"MediumLockupCornerRadius", L"OverlayCornerRadius",
    L"PivotHeaderItemSelectedPipeCornerRadius", L"ProgressBarCornerRadius", L"ProgressBarTrackCornerRadius",
    L"RoundButtonCornerRadius", L"RoundLargeButtonCornerRadius", L"RoundMediumButtonCornerRadius", L"ScrollBarCornerRadius",
    L"SliderThumbCornerRadius", L"SliderTrackCornerRadius", L"SmallBadgeCornerRadius", L"SmallLockupCornerRadius",
    L"SmallLockupLeftSideCornerRadius", L"TallVideoLockupCornerRadius", L"ThumbCornerRadius", L"VideoLockupCornerRadius"};
// Everything Apple paints in its own blue is ash on the pages and pale on the concrete.
constexpr const wchar_t* AccentResources[] = {
    L"AccentAAFillColorDefaultBrush", L"AccentAAFillColorSecondaryBrush", L"AccentAAFillColorTertiaryBrush",
    L"AccentButtonBackground", L"AccentButtonBackgroundDisabled", L"AccentButtonBackgroundPointerOver",
    L"AccentButtonBackgroundPressed", L"AccentFillColorDefaultBrush", L"AccentFillColorSecondaryBrush",
    L"AccentFillColorSelectedTextBackgroundBrush", L"AccentFillColorTertiaryBrush", L"AccentTextFillColorPrimaryBrush",
    L"AccentTextFillColorSecondaryBrush", L"AccentTextFillColorTertiaryBrush", L"ButtonAccentTextFillColorPrimaryBrush",
    L"ComboBoxItemPillFillBrush", L"ContentDialogBorderThemeBrush", L"GridViewItemCheckBoxSelectedBrush",
    L"GridViewItemCheckBoxSelectedPointerOverBrush", L"GridViewItemCheckBoxSelectedPressedBrush",
    L"GridViewItemSelectedBorderBrush", L"GridViewItemSelectedPointerOverBorderBrush",
    L"GridViewItemSelectedPressedBorderBrush", L"HoverUIButtonBackgroundPointerOverBrush",
    L"HoverUIButtonBackgroundPressedBrush", L"HyperlinkButtonForeground", L"HyperlinkForeground", L"InfoBadgeBackground",
    L"ItemContainerSelectionVisualBackground", L"ItemContainerSelectionVisualPointerOverBackground",
    L"ItemContainerSelectionVisualPressedBackground", L"ListViewItemCheckBoxSelectedBrush",
    L"ListViewItemCheckBoxSelectedPointerOverBrush", L"ListViewItemCheckBoxSelectedPressedBrush",
    L"ListViewItemMultiArrangeOverlayTextBackground", L"ListViewItemSelectionIndicatorBrush",
    L"ListViewItemSelectionIndicatorPointerOverBrush", L"ListViewItemSelectionIndicatorPressedBrush",
    L"NavigationViewSelectionIndicatorForeground", L"ProgressBarForeground", L"ProgressRingForegroundThemeBrush",
    L"SliderThumbBackground", L"SystemControlBackgroundAccentBrush", L"SystemControlForegroundAccentBrush",
    L"SystemControlHighlightAccentBrush", L"SystemControlHighlightAltAccentBrush",
    L"SystemControlHighlightAltListAccentHighBrush", L"SystemControlHighlightAltListAccentLowBrush",
    L"SystemControlHighlightAltListAccentMediumBrush", L"SystemControlHighlightListAccentHighBrush",
    L"SystemControlHighlightListAccentLowBrush", L"SystemControlHighlightListAccentMediumBrush",
    L"SystemControlHighlightListAccentMediumLowBrush", L"SystemControlHighlightListAccentVeryHighBrush",
    L"SystemControlHyperlinkTextBrush", L"SystemFillColorAttentionBrush", L"TextControlSelectionHighlightColor",
    L"VerticalThumbBrush", L"PivotHeaderItemSelectedPipeFill", L"SliderThumbBackgroundPointerOver", L"SliderThumbBackgroundPressed",
    // Boxes, switches and round buttons in the settings and in a song's properties.
    L"CheckBoxCheckBackgroundFillChecked", L"CheckBoxCheckBackgroundFillCheckedPointerOver",
    L"CheckBoxCheckBackgroundFillCheckedPressed", L"CheckBoxCheckBackgroundStrokeChecked",
    L"CheckBoxCheckBackgroundStrokeCheckedPointerOver", L"CheckBoxCheckBackgroundStrokeCheckedPressed",
    L"CheckBoxCheckBackgroundFillIndeterminate", L"CheckBoxCheckBackgroundFillIndeterminatePointerOver",
    L"CheckBoxCheckBackgroundFillIndeterminatePressed", L"CheckBoxCheckBackgroundStrokeIndeterminate",
    L"CheckBoxCheckBackgroundStrokeIndeterminatePointerOver", L"CheckBoxCheckBackgroundStrokeIndeterminatePressed",
    L"ToggleSwitchFillOn", L"ToggleSwitchFillOnPointerOver", L"ToggleSwitchFillOnPressed", L"ToggleSwitchStrokeOn",
    L"ToggleSwitchStrokeOnPointerOver", L"ToggleSwitchStrokeOnPressed", L"RadioButtonOuterEllipseCheckedFill",
    L"RadioButtonOuterEllipseCheckedFillPointerOver", L"RadioButtonOuterEllipseCheckedFillPressed",
    L"RadioButtonOuterEllipseCheckedStroke", L"RadioButtonOuterEllipseCheckedStrokePointerOver",
    L"RadioButtonOuterEllipseCheckedStrokePressed", L"SliderTrackValueFill", L"SliderTrackValueFillPointerOver",
    L"SliderTrackValueFillPressed", L"ToggleButtonBackgroundChecked", L"ToggleButtonBackgroundCheckedPointerOver",
    L"ToggleButtonBackgroundCheckedPressed", L"ToggleButtonBorderBrushChecked",
    L"ToggleButtonBorderBrushCheckedPointerOver", L"ToggleButtonBorderBrushCheckedPressed"};
// Writing on top of those.
constexpr const wchar_t* OnAccentResources[] = {L"AccentButtonForeground", L"AccentButtonForegroundPointerOver", L"AccentButtonForegroundPressed",
    L"TextOnAccentFillColorDefaultBrush", L"TextOnAccentFillColorPrimaryBrush", L"TextOnAccentFillColorSecondaryBrush",
    L"TextOnAccentFillColorSelectedTextBrush", L"InfoBadgeForeground", L"ComboBoxItemForegroundSelected",
    L"CheckBoxCheckGlyphForegroundChecked", L"CheckBoxCheckGlyphForegroundCheckedPointerOver",
    L"CheckBoxCheckGlyphForegroundCheckedPressed", L"CheckBoxCheckGlyphForegroundIndeterminate",
    L"CheckBoxCheckGlyphForegroundIndeterminatePointerOver", L"CheckBoxCheckGlyphForegroundIndeterminatePressed",
    L"ToggleSwitchKnobFillOn", L"ToggleSwitchKnobFillOnPointerOver", L"ToggleSwitchKnobFillOnPressed",
    L"RadioButtonCheckGlyphFill", L"RadioButtonCheckGlyphFillPointerOver", L"RadioButtonCheckGlyphFillPressed",
    L"ToggleButtonForegroundChecked", L"ToggleButtonForegroundCheckedPointerOver",
    L"ToggleButtonForegroundCheckedPressed"};
// Whole pages, then what lies or opens on top of them.
constexpr const wchar_t* WallResources[] = {L"ApplicationPageBackgroundThemeBrush", L"SettingsPageBackground",
    L"SolidBackgroundFillColorBaseBrush", L"SolidBackgroundFillColorSecondaryBrush"};
constexpr const wchar_t* FaceResources[] = {L"ContentDialogBackground", L"MenuFlyoutPresenterBackground",
    L"FlyoutPresenterBackground", L"ToolTipBackgroundBrush", L"ComboBoxDropDownBackground", L"AutoSuggestBoxSuggestionsListBackground"};
constexpr const wchar_t* TileResources[] = {L"CardBackgroundBrush", L"TextControlBackground", L"TextControlBackgroundPointerOver",
    L"TextControlBackgroundFocused"};
constexpr const wchar_t* EdgeResources[] = {L"ContentDialogBorderBrush", L"MenuFlyoutPresenterBorderBrush", L"FlyoutBorderThemeBrush",
    L"ToolTipBorderBrush", L"ComboBoxDropDownBorderBrush", L"AutoSuggestBoxSuggestionsListBorderBrush"};
constexpr const wchar_t* FieldResources[] = {L"TextControlBorderBrush", L"TextControlBorderBrushPointerOver", L"TextControlBorderBrushFocused"};
// The veils on the rows of songs: every second one, under the pointer, chosen, and both. Apple's own are white in the dark
// and would lift the wall towards the quiet writing on it. These are as strong as those on the white wall: 4.8 to 5.7 to 1.
constexpr wchar_t DarkRows[] = LR"(<SolidColorBrush x:Key="AlternatingRowBackgroundBrush" Color="#08000000"/>
    <Color x:Key="AlternatingRowBackgroundPointerOverColor">#15000000</Color><Color x:Key="AlternatingRowBackgroundSelectedColor">#1F000000</Color>
    <Color x:Key="AlternatingRowBackgroundSelectedPointerOverColor">#2C000000</Color>)";

// The quiet writing: artists, times, explanations. Apple's own is a little too faint on plaster.
constexpr const wchar_t* QuietResources[] = {L"SecondaryTextBrush", L"TextFillColorSecondaryBrush", L"TextControlPlaceholderForeground",
    L"TextControlPlaceholderForegroundPointerOver", L"TextControlPlaceholderForegroundFocused"};

// White pages, and what is dark beside them: the bar, menus over it, an artist's picture. In the dark
// mode the third answers for both, because Apple opens the page of a light cover in its light theme
// and the page must not be white for a moment before it is turned.
struct Side { const wchar_t *accent, *over, *pressed, *off, *onAccent, *wall, *face, *edge, *quiet, *tile, *field; };
constexpr Side Sides[] = {
    {L"#FF151617", L"#FF3B3C3D", L"#FF5C5D5E", L"#59151617", L"#FFF2F1EE", L"#FFEEEDEA", L"#FFF7F6F4", L"#FF151617", L"#ff626160", L"#FFF7F6F4", L"#FF151617"},
    {L"#FFF2F1EE", L"#FFFFFFFF", L"#FFC9C8C4", L"#59F2F1EE", L"#FF151617", L"#FF232324", L"#FF2B2B2C", L"#FF5A5A5C", L"#FFA9A8A4", L"#FF2B2B2C", L"#FF5A5A5C"},
    {L"#FFF2F1EE", L"#FFFFFFFF", L"#FFC9C8C4", L"#59F2F1EE", L"#FF151617", L"#FF4C4A48", L"#FF2B2B2C", L"#FF5A5A5C", L"#FFBDBCB8", L"#FF434140", L"#FFF2F1EE"}};

using GetIndex = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, IUnknown*, UINT*, boolean*);
using SetIndex = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, UINT, IUnknown*);
// A last dictionary answers before Apple's own; a later one of ours takes the place of the one before.
HRESULT PutAppResources(const std::wstring& markup, ComRef& dictionary, IUnknown* before = nullptr) {
    const GUID dictionaryId = {0x1b690975,0xa710,0x5783,{0xa6,0xe1,0x15,0x83,0x6f,0x61,0x86,0xc2}};
    ComRef app, merged;
    HRESULT hr = OpenAppResources(app);
    if (SUCCEEDED(hr)) hr = Slot<GetObject>(app.value, 8)(app.value, &merged.value);
    if (SUCCEEDED(hr) && !dictionary.value) {
        InstanceHandle loaded = 0;
        hr = Load(markup.c_str(), &loaded);
        if (SUCCEEDED(hr)) hr = GetInterface(loaded, dictionaryId, &dictionary.value);
    }
    UINT place = 0;
    boolean found = false;
    if (SUCCEEDED(hr) && before) Slot<GetIndex>(merged.value, 9)(merged.value, before, &place, &found);
    if (SUCCEEDED(hr)) hr = found ? Slot<SetIndex>(merged.value, 10)(merged.value, place, dictionary.value) :
        Slot<SetObject>(merged.value, 13)(merged.value, dictionary.value);
    return hr;
}

// What a dictionary has under a name. The two theme dictionaries go by "Light" and "Default".
bool LookUp(IUnknown* dictionary, const std::wstring& name, ComRef& found) {
    const GUID mapId = {0xf5f69427,0x55ed,0x5512,{0x84,0x29,0xd4,0xf6,0x62,0x6d,0xfc,0xdd}};       // IMap<Object, Object>
    const GUID valuesId = {0x629bdbc8,0xd932,0x4ff4,{0x96,0xb9,0x8d,0x96,0xc5,0xc1,0xe8,0x58}};
    thread_local ComRef values;
    ComRef map, key;
    HSTRING text = nullptr;
    if (!values.value) RuntimeFactory(L"Windows.Foundation.PropertyValue", valuesId, values);
    if (!dictionary || !values.value || FAILED(dictionary->QueryInterface(mapId, reinterpret_cast<void**>(&map.value))) ||
        FAILED(Strings().create(name.c_str(), static_cast<UINT32>(name.size()), &text))) return false;
    HRESULT hr = Slot<HRESULT (STDMETHODCALLTYPE*)(IUnknown*, HSTRING, IUnknown**)>(values.value, 18)(values.value, text, &key.value);
    Strings().remove(text);
    using Get = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, IUnknown*, IUnknown**);
    if (SUCCEEDED(hr)) hr = Slot<Get>(map.value, 6)(map.value, key.value, &found.value);
    return SUCCEEDED(hr) && found.value;
}
bool ThemePart(IUnknown* dictionary, bool dark, ComRef& part) {
    ComRef themes;
    return dictionary && SUCCEEDED(Slot<GetObject>(dictionary, 9)(dictionary, &themes.value)) && LookUp(themes.value, dark ? L"Default" : L"Light", part);
}

// Between light and dark walls the dictionaries take turns: what was looked up earlier is asked for
// again when the theme of the pages changes, right after this. The colour of the plaster is given to
// the brushes that are in use already, so nothing has to be asked for again.
void RestyleAppResources() {
    thread_local int used = -1;
    thread_local unsigned worn = ARRAYSIZE(Plasters);
    thread_local ComRef kept[2];
    thread_local std::vector<std::pair<const wchar_t*, Color>> brushes[2][2];
    const int dark = PagesDark();
    if (worn == PagesPlaster()) return;
    worn = PagesPlaster();
    const auto cast = [&] {
        unsigned missing = 0;
        for (const bool light : {true, false}) {
            ComRef part;
            if (!ThemePart(kept[dark].value, !light, part)) { ++missing; continue; }
            for (const auto& [name, color] : brushes[dark][light]) {
                ComRef brush;
                if (LookUp(part.value, name, brush)) TintBrush(brush.value, Tinted(worn, color)); else ++missing;
            }
        }
        if (missing) Log(L"plaster-brushes-missing", nullptr, static_cast<HRESULT>(missing));
    };
    if (used == dark) { cast(); return; }
    brushes[dark][0].clear();
    brushes[dark][1].clear();
    std::wstring markup = LR"(<ResourceDictionary xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation" xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml">)";
    for (const auto* name : CornerResources) markup += std::wstring(L"<CornerRadius x:Key=\"") + name + L"\">0</CornerRadius>";
    markup += L"<ResourceDictionary.ThemeDictionaries>";
    for (const bool light : {true, false}) {
        const auto& side = Sides[dark ? 2 : light ? 0 : 1];
        const auto add = [&](const wchar_t* name, const wchar_t* color) {
            markup += std::wstring(L"<SolidColorBrush x:Key=\"") + name + L"\" Color=\"" + color + L"\"/>";
            const auto bits = wcstoul(color + 1, nullptr, 16);
            brushes[dark][light].push_back({name, {static_cast<unsigned char>(bits >> 24), static_cast<unsigned char>(bits >> 16), static_cast<unsigned char>(bits >> 8), static_cast<unsigned char>(bits)}});
        };
        markup += light ? L"<ResourceDictionary x:Key=\"Light\">" : L"<ResourceDictionary x:Key=\"Default\">";
        for (const auto* name : AccentResources)
            add(name, wcsstr(name, L"Disabled") ? side.off : wcsstr(name, L"Pressed") || wcsstr(name, L"Tertiary") ? side.pressed :
                wcsstr(name, L"PointerOver") || wcsstr(name, L"Secondary") ? side.over : side.accent);
        for (const auto* name : OnAccentResources) add(name, side.onAccent);
        for (const auto* name : WallResources) add(name, side.wall);
        // The sheet under every page. On pages with a dark picture Apple's own stays.
        if (dark || light) add(L"ContentAreaBackgroundBrush", side.wall);
        for (const auto* name : FaceResources) add(name, side.face);
        for (const auto* name : TileResources) add(name, side.tile);
        for (const auto* name : EdgeResources) add(name, side.edge);
        for (const auto* name : FieldResources) add(name, side.field);
        for (const auto* name : QuietResources) add(name, side.quiet);
        if (dark) markup += DarkRows;
        markup += L"</ResourceDictionary>";
    }
    markup += L"</ResourceDictionary.ThemeDictionaries></ResourceDictionary>";
    Log(L"plaster-resources", nullptr, PutAppResources(markup, kept[dark], used < 0 ? nullptr : kept[used].value));
    used = dark;
    cast();
}

// The signs that close and resize the window are drawn by Windows, in white until told otherwise.
class ColorReference final : public IInspectable {
    LONG refs = 1;
    Color color;
public:
    explicit ColorReference(Color value) : color(value) {}
    HRESULT STDMETHODCALLTYPE QueryInterface(REFIID iid, void** out) override {
        const GUID reference = {0xab8e5d11,0xb0c1,0x5a21,{0x95,0xae,0xf1,0x6b,0xf3,0xa3,0x76,0x24}};
        if (!out) return E_POINTER;
        *out = nullptr;
        if (iid != __uuidof(IUnknown) && iid != __uuidof(IInspectable) && iid != reference) return E_NOINTERFACE;
        *out = this;
        AddRef();
        return S_OK;
    }
    ULONG STDMETHODCALLTYPE AddRef() override { return InterlockedIncrement(&refs); }
    ULONG STDMETHODCALLTYPE Release() override {
        const auto count = InterlockedDecrement(&refs);
        if (!count) delete this;
        return count;
    }
    HRESULT STDMETHODCALLTYPE GetIids(ULONG* count, IID** ids) override { *count = 0; *ids = nullptr; return S_OK; }
    HRESULT STDMETHODCALLTYPE GetRuntimeClassName(HSTRING* name) override { *name = nullptr; return S_OK; }
    HRESULT STDMETHODCALLTYPE GetTrustLevel(TrustLevel* level) override { *level = BaseTrust; return S_OK; }
    virtual HRESULT STDMETHODCALLTYPE get_Value(Color* value) { *value = color; return S_OK; }
};

// The window an element is shown in.
UINT64 WindowOf(InstanceHandle id) {
    const GUID root2Id = {0xbdee0f42,0x71cb,0x50c5,{0x82,0x9b,0x46,0x14,0xd9,0x8c,0x57,0x94}};
    const GUID islandId = {0xc334236d,0xda88,0x566d,{0x81,0x1d,0x74,0xae,0xf2,0xeb,0xa9,0x78}};
    ComRef element, root, root2, raw, island;
    UINT64 window = 0;
    if (SUCCEEDED(GetInterface(id, ElementInterface, &element.value)) &&
        SUCCEEDED(Slot<GetObject>(element.value, 109)(element.value, &root.value)) && SUCCEEDED(root.As(root2Id, root2)) &&
        SUCCEEDED(Slot<GetObject>(root2.value, 6)(root2.value, &raw.value)) && SUCCEEDED(raw.As(islandId, island)))
        Slot<HRESULT (STDMETHODCALLTYPE*)(IUnknown*, UINT64*)>(island.value, 6)(island.value, &window);
    return window;
}

// A window with the ordinary Windows caption: the caption takes the colour of the plaster.
// (Colouring it through AppWindow would lay a second caption over the content.)
void TintCaption(UINT64 window) {
    using SetAttribute = HRESULT (WINAPI*)(HWND, DWORD, LPCVOID, DWORD);
    static const auto set = reinterpret_cast<SetAttribute>(GetProcAddress(
        LoadLibraryExW(L"dwmapi.dll", nullptr, LOAD_LIBRARY_SEARCH_SYSTEM32), "DwmSetWindowAttribute"));
    if (!set || !window) return;
    const HWND frame = reinterpret_cast<HWND>(static_cast<UINT_PTR>(window));
    const BOOL dark = PagesDark();
    const auto cast = [](Color color) { color = Tinted(PagesPlaster(), color); return RGB(color.red, color.green, color.blue); };
    const COLORREF face = cast(dark ? Color{255,76,74,72} : Color{255,238,237,234}), ink = cast(dark ? Color{255,242,241,238} : Color{255,21,22,23}), edge = dark ? cast({255,38,37,35}) : ink;
    HRESULT hr = set(frame, 20, &dark, sizeof(dark));               // dark mode
    for (const auto& part : {std::pair<DWORD, const COLORREF*>{34, &edge}, {35, &face}, {36, &ink}})      // edge, caption, writing
        if (SUCCEEDED(hr)) hr = set(frame, part.first, part.second, sizeof(COLORREF));
    Log(L"caption-plaster", nullptr, hr);
}

void InkWindowButtons(UINT64 window) {
    const GUID staticsId = {0x3c315c24,0xd540,0x5d72,{0xb5,0x18,0xb2,0x26,0xb8,0x36,0x27,0xcb}};
    const GUID windowId = {0xcfa788b3,0x643b,0x5c5e,{0xad,0x4e,0x32,0x1d,0x48,0xa8,0x2a,0xcd}};
    const GUID barId = {0x5574efa2,0xc91c,0x5700,{0xa3,0x63,0x53,0x9c,0x71,0xa7,0xaa,0xf4}};
    ComRef statics, instance, appWindow, rawBar, bar;
    HRESULT hr = RuntimeFactory(L"Microsoft.UI.Windowing.AppWindow", staticsId, statics);
    using FromId = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, UINT64, IUnknown**);
    if (SUCCEEDED(hr)) hr = Slot<FromId>(statics.value, 9)(statics.value, window, &instance.value);
    if (SUCCEEDED(hr)) hr = instance.As(windowId, appWindow);
    if (SUCCEEDED(hr)) hr = Slot<GetObject>(appWindow.value, 16)(appWindow.value, &rawBar.value);
    if (SUCCEEDED(hr)) hr = rawBar.As(barId, bar);
    constexpr struct { UINT slot; Color light, dark; } parts[] = {
        {11, {255,21,22,23}, {255,242,241,238}}, {15, {255,21,22,23}, {255,242,241,238}}, {13, {30,21,22,23}, {30,242,241,238}},      // sign, sign and face under the pointer
        {23, {255,21,22,23}, {255,242,241,238}}, {21, {60,21,22,23}, {60,242,241,238}}, {19, {255,130,129,127}, {255,161,160,157}}};      // pressed, window not in front
    for (const auto& part : parts) {
        if (FAILED(hr)) break;
        ComRef color;
        color.value = new (std::nothrow) ColorReference(Tinted(PagesPlaster(), PagesDark() ? part.dark : part.light));
        if (color.value) hr = Slot<SetObject>(bar.value, part.slot)(bar.value, color.value);
    }
    Log(L"window-buttons", nullptr, hr);
}

// ---- Browsing --------------------------------------------------------------------
// One row of heavy words is both the navigation and the title of the page. Navigation
// invokes Apple's existing items; the pages and playback stay Apple's own.
struct XmbShell {
    InstanceHandle root = 0, navigation = 0, host = 0, row = 0, rail = 0;
    InstanceHandle routes[5]{}, buttons[6]{}, mode = 0;
    unsigned selected = 0, inked = 99;     // the page that is open, and the word that shows it
    bool ready = false, searchPage = false, searchFocus = false;
    bool focusSettled = false;             // the first focus of all has found its place
    ULONGLONG focusUntil = 0;
    bool leftSearch = false;               // the app keeps its search page until the next one has loaded
    InstanceHandle going = 0;              // where the word leads that was just pressed
    InstanceHandle landed = 0;             // the page a word has led to, and which word it was
    unsigned landedBy = 0;
    UINT_PTR searchTimer = 0, goTimer = 0, fieldTimer = 0;
};
thread_local XmbShell xmb;
thread_local InstanceHandle xmbSearch = 0;

// ---- How pages change ----------------------------------------------------------------
// In two steps: the old page fades where it stands, and once the app has put the new one in
// its place, that grows out of the word that opened it. All motion runs as implicit
// composition transitions, so it stays smooth while the app builds the incoming page.
struct PageMorph {
    InstanceHandle frame = 0, leaving = 0;
    const wchar_t* awaited = nullptr;      // the kind of page that has to come, where the app takes a detour
    ComRef scale, translation, opacity, leave;
    UINT_PTR timer = 0;
    ULONGLONG since = 0, placed = 0;
    unsigned patience = 0, word = 0;       // the word that was pressed; those of the library count from ten
    Point2 from{};
    float direction = 0;
    bool supported = true;
};
thread_local PageMorph morph;
thread_local unsigned styledUpTo = 0;      // every change of the tree up to this one has its look
constexpr unsigned LeaveTime = 110, GoneAfter = 180;      // how long a page fades, and when it is surely gone

bool PrepareMorphTransitions() {
    if (!morph.supported) return false;
    if (morph.scale.value && morph.translation.value && morph.opacity.value && morph.leave.value) return true;
    HRESULT hr = CreateMotionTransition(L"Microsoft.UI.Xaml.Vector3Transition", 420*Milliseconds, morph.scale);
    if (SUCCEEDED(hr)) hr = CreateMotionTransition(L"Microsoft.UI.Xaml.Vector3Transition", 380*Milliseconds, morph.translation);
    if (SUCCEEDED(hr)) hr = CreateMotionTransition(L"Microsoft.UI.Xaml.ScalarTransition", 240*Milliseconds, morph.opacity);
    if (SUCCEEDED(hr)) hr = CreateMotionTransition(L"Microsoft.UI.Xaml.ScalarTransition", LeaveTime*Milliseconds, morph.leave);
    Log(L"page-morph", nullptr, hr);
    return morph.supported = SUCCEEDED(hr);
}
// Things leave quickly and arrive softly.
void FadeTo(IUnknown* element, double opacity) {
    const bool moves = ThemeMotionEnabled() && PrepareMorphTransitions();
    Slot<SetObject>(element, SlotOpacityTransition)(element, !moves ? nullptr : opacity > 0. ? morph.opacity.value : morph.leave.value);
    Slot<PutDouble>(element, SlotOpacity)(element, opacity);
}

// What the app loads into a page stays unseen until it has been styled. Otherwise Apple's own
// look shows for a moment and the page jumps when its name goes.
struct PageVeil { std::vector<InstanceHandle> parts; ULONGLONG since = 0, last = 0; unsigned changes = 0; };
thread_local PageVeil pageVeil;
void VeilPage(const Node& node) {
    const Node* holder = Find(node.parent);
    const Node* part = holder ? Find(holder->parent) : nullptr;
    const Node* content = part ? Find(part->parent) : nullptr;
    ComRef element;
    if (!content || wcscmp(content->name, L"MainContent") || wcscmp(part->type, L"Microsoft.UI.Xaml.Controls.ContentControl") ||
        !InSidebar(*content) || !xmb.ready || FAILED(GetInterface(part->id, ElementInterface, &element.value))) return;
    Slot<SetObject>(element.value, SlotOpacityTransition)(element.value, nullptr);
    Slot<PutDouble>(element.value, SlotOpacity)(element.value, 0.);
    pageVeil.last = GetTickCount64();
    pageVeil.changes = treeChanges;
    if (pageVeil.parts.empty()) pageVeil.since = pageVeil.last;
    pageVeil.parts.push_back(part->id);
}
void UnveilPage() {
    if (pageVeil.parts.empty() || (styledUpTo <= pageVeil.changes && GetTickCount64() - pageVeil.since < 1200)) return;
    for (const auto id : pageVeil.parts) {
        ComRef element;
        if (FAILED(GetInterface(id, ElementInterface, &element.value))) continue;
        if (morph.timer && !morph.placed) Slot<PutDouble>(element.value, SlotOpacity)(element.value, 1.);      // the whole page fades in
        else FadeTo(element.value, 1.);
    }
    Log(L"page-content-shown", Find(pageVeil.parts.back()), static_cast<HRESULT>(GetTickCount64() - pageVeil.since));
    pageVeil.parts.clear();
}

InstanceHandle PageFrame() {
    for (const auto& node : nodes) if (node.id && !wcscmp(node.name, L"ContentFrame") && InSidebar(node)) return node.id;
    return 0;
}
const Node* OpenPage(InstanceHandle frame) {
    for (const auto& node : nodes) {
        const Node* holder = node.id ? Find(node.parent) : nullptr;
        if (holder && holder->parent == frame && wcsstr(node.type, L"Page")) return &node;
    }
    return nullptr;
}

void CALLBACK RevealPage(HWND, UINT, UINT_PTR id, DWORD) {
    const auto now = GetTickCount64();
    ComRef frame;
    if (FAILED(GetInterface(morph.frame, ElementInterface, &frame.value))) {
        KillTimer(nullptr, id);
        morph.timer = 0;
        return;
    }
    if (!morph.placed) {
        const auto waited = now - morph.since;
        if (waited < GoneAfter) return;
        const Node* page = waited < morph.patience ? OpenPage(morph.frame) : nullptr;
        if (waited < morph.patience && !(page && pageVeil.parts.empty() && pageVeil.last >= morph.since &&
            (morph.awaited ? !wcscmp(page->type, morph.awaited) : page->id != morph.leaving))) return;
        Log(page ? L"page-arrived" : L"page-not-waited-for", page, static_cast<HRESULT>(waited));
        if (!page) page = OpenPage(morph.frame);
        if (page && page->id != morph.leaving) { xmb.landed = page->id; xmb.landedBy = morph.word; }
        // Nobody sees it yet: it becomes a small card under the pressed word...
        Slot<SetObject>(frame.value, SlotScaleTransition)(frame.value, nullptr);
        Slot<SetObject>(frame.value, SlotTranslationTransition)(frame.value, nullptr);
        Slot<PutVector>(frame.value, SlotCenterPoint)(frame.value, {morph.from.x, (std::max)(morph.from.y, 0.f), 0.f});
        Slot<PutVector>(frame.value, SlotScale)(frame.value, {.88f, .88f, 1.f});
        Slot<PutVector>(frame.value, SlotTranslation)(frame.value, {morph.direction, 0.f, 0.f});
        morph.placed = now;
        return;
    }
    // ...and one picture later the compositor lets it grow into the page.
    if (now - morph.placed < 30) return;
    KillTimer(nullptr, id);
    morph.timer = 0;
    const bool moves = ThemeMotionEnabled();
    Slot<SetObject>(frame.value, SlotScaleTransition)(frame.value, moves ? morph.scale.value : nullptr);
    Slot<SetObject>(frame.value, SlotTranslationTransition)(frame.value, moves ? morph.translation.value : nullptr);
    Slot<PutVector>(frame.value, SlotScale)(frame.value, {1.f, 1.f, 1.f});
    Slot<PutVector>(frame.value, SlotTranslation)(frame.value, {0.f, 0.f, 0.f});
    FadeTo(frame.value, 1.);
}

// Hides the page and shows the next one as soon as it is there; without patience, the same one.
void CoverPage(float direction, InstanceHandle origin, unsigned patience, const wchar_t* awaited = nullptr) {
    const auto id = PageFrame();
    ComRef frame;
    if (!id || FAILED(GetInterface(id, ElementInterface, &frame.value))) return;
    // Without animations one page simply replaces the other. Under the open library, though, the
    // old one is already out of sight and must not come back for a moment.
    if (!ThemeMotionEnabled() || !PrepareMorphTransitions()) {
        double seen = 1.;
        Slot<HRESULT (STDMETHODCALLTYPE*)(IUnknown*, double*)>(frame.value, SlotOpacity - 1)(frame.value, &seen);
        if (!patience || seen > .5) { FadeTo(frame.value, 1.); return; }
    }
    double width = 0, height = 0;
    if (!origin || !ReadSize(origin, width, height) ||
        !ReadOrigin(origin, id, morph.from, {static_cast<float>(width*.5), static_cast<float>(height*.5)})) {
        ReadSize(id, width, height);
        morph.from = {static_cast<float>(width*.5), 0.f};
    }
    const Node* page = OpenPage(id);
    morph.frame = id;
    morph.leaving = page ? page->id : 0;
    morph.awaited = awaited;
    morph.direction = direction;
    morph.patience = patience;
    morph.since = GetTickCount64();
    morph.placed = 0;
    FadeTo(frame.value, 0.);
    if (!morph.timer) morph.timer = SetTimer(nullptr, 0, 16, RevealPage);
    if (!morph.timer) FadeTo(frame.value, 1.);
}
void HidePage() {
    ComRef frame;
    if (morph.timer) KillTimer(nullptr, morph.timer);
    morph.timer = 0;
    if (SUCCEEDED(GetInterface(PageFrame(), ElementInterface, &frame.value))) FadeTo(frame.value, 0.);
}

struct LibraryPage {
    bool returning = false;                // closed with its own "Back"
    InstanceHandle item = 0, sidebar = 0, surface = 0, opener = 0;
    InstanceHandle sections[4]{}, words[4]{};
    unsigned destination = 0;
    ULONGLONG routeUntil = 0;
    UINT_PTR routeTimer = 0, shelfTimer = 0;
    bool visible = false;
};
thread_local LibraryPage library;
constexpr const wchar_t* LibrarySections[] = {L"Recently Added", L"Artists", L"Albums", L"Songs"};
void CALLBACK RouteLibrary(HWND, UINT, UINT_PTR, DWORD);

bool ReadSelected(InstanceHandle handle) {
    const GUID selector = {0x5772c4de,0x60ea,0x5492,{0x8c,0x5e,0xb3,0x32,0x3d,0x5a,0x3c,0xa6}};
    const GUID navigation = {0xd94ee683,0xd437,0x5523,{0x9c,0x5c,0x11,0xd4,0x80,0x4e,0x47,0x1e}};
    ComRef row;
    if (!Find(handle) || (FAILED(GetInterface(handle, selector, &row.value)) &&
        FAILED(GetInterface(handle, navigation, &row.value)))) return false;
    boolean selected = false;
    return SUCCEEDED(Slot<GetFlag>(row.value, 6)(row.value, &selected)) && selected;
}

// Everything stands on one white wall. It is broken open at the top right of the pages, and
// much wider beside the four words of the library.
thread_local InstanceHandle wall = 0;
void ShowWallBreak() {
    ComRef page, shelf;
    if (!Find(wall)) return;
    if (FindPart(wall, L"PageBreak", ElementInterface, page)) FadeTo(page.value, library.visible ? 0. : 1.);
    if (FindPart(wall, L"ShelfBreak", ElementInterface, shelf)) FadeTo(shelf.value, library.visible ? 1. : 0.);
}

// A soft change between two pictures that lie on one another.
std::wstring SoftFade(const wchar_t* element, unsigned milliseconds) {
    if (!ThemeMotionEnabled()) return {};
    wchar_t markup[200];
    swprintf(markup, ARRAYSIZE(markup), L"<%ls.OpacityTransition><ScalarTransition Duration=\"0:0:0.%03u\"/></%ls.OpacityTransition>", element, milliseconds, element);
    return markup;
}

// The states of a button whose parts change softly under the pointer. A state must never set a part
// that has a SoftFade: the framework then keeps the value for good, and a word that was touched
// once stays dark. So the states bring their own animation.
struct SoftState { const wchar_t *state, *part, *opacity; };
std::wstring SoftStates(unsigned milliseconds, std::initializer_list<SoftState> values) {
    std::wstring markup = LR"(<VisualStateManager.VisualStateGroups><VisualStateGroup x:Name="CommonStates">)";
    if (ThemeMotionEnabled()) {
        wchar_t duration[16];
        swprintf(duration, ARRAYSIZE(duration), L"0:0:0.%03u", milliseconds);
        markup += std::wstring(L"<VisualStateGroup.Transitions><VisualTransition GeneratedDuration=\"") + duration + L"\"/></VisualStateGroup.Transitions>";
    }
    markup += LR"(<VisualState x:Name="Normal"/>)";
    for (const auto* state : {L"PointerOver", L"Pressed"}) {
        markup += std::wstring(L"<VisualState x:Name=\"") + state + L"\"><Storyboard>";
        for (const auto& value : values)
            if (!wcscmp(value.state, state)) markup += std::wstring(L"<DoubleAnimation Storyboard.TargetName=\"") + value.part +
                L"\" Storyboard.TargetProperty=\"Opacity\" To=\"" + value.opacity + L"\" Duration=\"0:0:0\"/>";
        markup += L"</Storyboard></VisualState>";
    }
    return markup + L"</VisualStateGroup></VisualStateManager.VisualStateGroups>";
}

void CALLBACK SettleShelf(HWND, UINT, UINT_PTR id, DWORD) {
    KillTimer(nullptr, id);
    library.shelfTimer = 0;
    ComRef shelf;
    if (FAILED(GetInterface(library.surface, ElementInterface, &shelf.value))) return;
    if (library.visible) { FadeTo(shelf.value, 1.); return; }
    // The focus would jump to some button of the page, which then explains itself.
    ComRef word;
    boolean taken = false;
    // Who asked for the search page is already in its field.
    if ((xmb.selected < 5 || library.returning) && SUCCEEDED(GetInterface(xmb.buttons[xmb.selected], ElementInterface, &word.value)))
        Slot<HRESULT (STDMETHODCALLTYPE*)(IUnknown*, INT, boolean*)>(word.value, SlotFocus)(word.value, 3, &taken);
    library.returning = false;
    Slot<PutInt>(shelf.value, SlotVisibility)(shelf.value, 1);
}
void SetLibraryOpen(bool visible) {
    ComRef shelf;
    if (visible == library.visible || FAILED(GetInterface(library.surface, ElementInterface, &shelf.value))) return;
    library.visible = visible;
    if (library.shelfTimer) KillTimer(nullptr, library.shelfTimer);
    if (visible) {
        HidePage();
        Slot<PutInt>(shelf.value, SlotVisibility)(shelf.value, 0);
    } else {
        FadeTo(shelf.value, 0.);
        if (!morph.timer) CoverPage(0.f, 0, 0);
    }
    library.shelfTimer = SetTimer(nullptr, 0, !ThemeMotionEnabled() ? 1 : visible ? LeaveTime + 30 : GoneAfter, SettleShelf);
    ShowWallBreak();
    if (!timer) timer = SetTimer(nullptr, 0, 16, Apply);      // the row of words follows
}

void ExpandLibraryItem(bool expanded) {
    const GUID itemId = {0x2d5bd889,0x9dac,0x5675,{0xb2,0x54,0x68,0x22,0x6f,0x07,0x7a,0x61}};
    ComRef item;
    if (SUCCEEDED(GetInterface(library.item, itemId, &item.value))) Slot<PutFlag>(item.value, 9)(item.value, expanded);
}

// An item that is already chosen leads nowhere, so from deeper inside its page it is let go first.
HRESULT InvokeLibraryItem(InstanceHandle id, bool again = false) {
    const GUID staticsId = {0x081f6fbe,0x6500,0x528a,{0xa5,0x06,0xf5,0xa4,0xd4,0x1d,0xdf,0x6c}};
    const GUID selectionId = {0xc9dfdd81,0xd4ac,0x5d31,{0xbe,0x7f,0x24,0xfa,0xb1,0x60,0x60,0xe4}};
    ComRef statics, element, peer, selection;
    HRESULT hr = ActivateXaml(L"Microsoft.UI.Xaml.Automation.Peers.FrameworkElementAutomationPeer", staticsId, statics);
    if (SUCCEEDED(hr)) hr = GetInterface(id, ElementInterface, &element.value);
    using CreatePeer = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, IUnknown*, IUnknown**);
    if (SUCCEEDED(hr)) hr = Slot<CreatePeer>(statics.value, 7)(statics.value, element.value, &peer.value);
    if (SUCCEEDED(hr)) hr = peer.As(selectionId, selection);
    using Select = HRESULT (STDMETHODCALLTYPE*)(IUnknown*);
    if (SUCCEEDED(hr) && again) Slot<Select>(selection.value, 9)(selection.value);
    if (SUCCEEDED(hr)) hr = Slot<Select>(selection.value, 10)(selection.value);
    if (SUCCEEDED(hr)) return hr;
    const GUID navigationId = {0xe77a4b36,0x3dd1,0x53d9,{0x9f,0x97,0x65,0xdc,0xca,0xa7,0x4a,0x5c}};
    const GUID dependencyId = {0xe7beaee7,0x160e,0x50f7,{0x87,0x89,0xd6,0x34,0x63,0xf9,0x79,0xfa}};
    ComRef item, nav, data;
    if (FAILED(GetInterface(id, dependencyId, &item.value))) return hr;
    for (const Node* parent = Find(id); parent; parent = Find(parent->parent))
        if (SUCCEEDED(GetInterface(parent->id, navigationId, &nav.value))) break;
    if (!nav.value) return hr;
    using GetItem = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, IUnknown*, IUnknown**);
    hr = Slot<GetItem>(nav.value, 50)(nav.value, item.value, &data.value);
    if (SUCCEEDED(hr) && data.value) hr = Slot<SetObject>(nav.value, 35)(nav.value, data.value);
    else if (SUCCEEDED(hr)) hr = E_FAIL;
    return hr;
}

void ClickLibraryPage(InstanceHandle target, unsigned index) {
    if (target != library.item) return;
    if (!library.visible && index != 4) return;      // a second press while the words fade
    if (index == 5) {
        // The page underneath comes back with its own word, and the search page with its field.
        xmb.leftSearch = xmb.searchPage = false;
        library.returning = true;
        SetLibraryOpen(false);
        return;
    }
    if (index == 4) {
        ExpandLibraryItem(false);
        SetLibraryOpen(true);
        return;
    }
    library.destination = index;
    library.routeUntil = GetTickCount64() + 1800;
    Log(L"library-page-request", Find(library.item), static_cast<HRESULT>(index));
    if (!library.routeTimer) library.routeTimer = SetTimer(nullptr, 0, 80, RouteLibrary);
    ExpandLibraryItem(true);
    RouteLibrary(nullptr, 0, library.routeTimer, 0);
}

InstanceHandle NavigationItem(const Node& node) {
    for (const Node* parent = Find(node.parent); parent; parent = Find(parent->parent)) {
        if (wcsstr(parent->type, L"NavigationViewItem") && !wcsstr(parent->type, L"Presenter")) return parent->id;
        if (!wcscmp(parent->name, L"PaneContentGrid")) break;
    }
    return 0;
}

void ConnectLibraryTiles(Node& node) {
    if (node.embedded || !library.surface || wcscmp(node.type, L"Microsoft.UI.Xaml.Controls.Button")) return;
    const Node* parent = Find(node.parent);
    if (!parent || wcscmp(parent->type, L"Microsoft.UI.Xaml.Controls.StackPanel")) return;
    for (; parent && parent->id != library.surface; parent = Find(parent->parent)) {}
    if (!parent || node.index > 4) return;
    node.embedded = true;
    if (node.index < 4) library.words[node.index] = node.id;
    SetThemeResource(node, L"Foreground", node.index < 4 ? AshInk : DustInk);
    Log(L"library-word", &node, ConnectStudioClick(node.id, ClickLibraryPage, library.item, node.index == 4 ? 5 : node.index));
}

void DismissLibrary(InstanceHandle, unsigned) {
    if (library.visible) SetLibraryOpen(false);
}

void HookLibraryDismiss(Node& node) {
    if (!node.libraryDismissHook && !wcscmp(node.name, L"NavigationViewBackButton"))
        node.libraryDismissHook = SUCCEEDED(ConnectStudioClick(node.id, DismissLibrary, node.id, 0));
    if (node.libraryDismissHook || wcscmp(node.type, L"Microsoft.UI.Xaml.Controls.TextBlock")) return;
    // Only navigation labels can dismiss the library. Avoid querying every
    // song title through the diagnostics COM bridge.
    if (!NavigationItem(node)) { node.libraryDismissHook = true; return; }
    const auto label = ReadNodeText(node);
    if (label != L"Home" && label != L"New" && label != L"Radio" && label != L"Playlists") return;
    auto* row = Find(NavigationItem(node));
    if (!row || row->libraryDismissHook) return;
    ComRef element;
    if (FAILED(GetInterface(row->id, ElementInterface, &element.value))) return;
    auto* handler = new (std::nothrow) StudioClick(DismissLibrary, row->id, 0);
    if (!handler) return;
    using AddHandler = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, IUnknown*, INT64*);
    INT64 token = 0;
    row->libraryDismissHook = SUCCEEDED(Slot<AddHandler>(element.value, 152)(element.value, handler, &token));
    handler->Release();
    node.libraryDismissHook = row->libraryDismissHook;
}

void CALLBACK RouteLibrary(HWND, UINT, UINT_PTR routeTimer, DWORD) {
    HRESULT routed = HRESULT_FROM_WIN32(ERROR_NOT_FOUND);
    const unsigned index = library.destination;
    if (index < ARRAYSIZE(LibrarySections)) {
        auto destination = library.sections[index];
        if (!Find(destination)) {
            destination = 0;
            for (const auto& node : nodes) {
                if (!node.id || wcscmp(node.type, L"Microsoft.UI.Xaml.Controls.TextBlock")) continue;
                const auto item = NavigationItem(node);
                if (item && ReadNodeText(node) == LibrarySections[index]) { destination = item; break; }
            }
        }
        if (destination) {
            library.sections[index] = destination;
            const Node* page = OpenPage(PageFrame());
            const bool there = page && page->id == xmb.landed && xmb.landedBy == index + 10;
            CoverPage(18.f, library.words[index], there ? 0 : 900);
            morph.word = index + 10;
            routed = there ? S_OK : InvokeLibraryItem(destination, ReadSelected(destination));
        }
    }
    if (FAILED(routed) && GetTickCount64() < library.routeUntil) return;
    KillTimer(nullptr, routeTimer);
    library.routeTimer = 0;
    library.routeUntil = 0;
    Log(L"library-page-route", Find(library.item), routed);
    SetLibraryOpen(false);
    if (SUCCEEDED(routed)) ExpandLibraryItem(false);
}

// ---- The cast pieces -----------------------------------------------------------------
// Every large word is a picture of real letters, cast twice: in the plaster of the wall, and in
// black ash for the page that is open. The pictures carry 22 points of wall all around, those of
// the library twice as much. All of them exist in white and in dark plaster, under one name; the
// helper casts the other colours from these when it is asked. They lie in a dictionary with a light and
// a dark side, so they change together with the theme of the pages.
struct CastWord { const wchar_t* label; const wchar_t* piece; int width; };     // the width of its picture
constexpr CastWord RailWords[] = {{L"Home", L"home", 143}, {L"New", L"new", 121}, {L"Radio", L"radio", 152},
    {L"Library", L"library", 193}, {L"Playlists", L"playlists", 222}, {L"Search", L"search", 182}};
constexpr CastWord ShelfWords[] = {{L"Recently Added", L"recently-added", 857}, {L"Artists", L"artists", 449},
    {L"Albums", L"albums", 456}, {L"Songs", L"songs", 397}, {L"Back"}};
constexpr CastWord ColourWord = {L"Theme and colour", L"colour", 84};
std::wstring PieceFile(const std::wstring& name, unsigned plaster) {
    return std::wstring(PIECES) + (plaster == BrightPlaster ? L"" : std::wstring(Plasters[plaster].id) + L"/") + name + L".png";
}
struct CastPieces { ComRef dictionary; std::vector<std::wstring> names; unsigned cast[2] = {BrightPlaster, DarkPlaster}; };     // light side, dark side
thread_local CastPieces pieces;
// The side the pages are about to show gets its pictures in their plaster. Only those in sight are loaded.
void CastPiecesFor(unsigned plaster) {
    const GUID addressId = {0x44a9796f,0x723e,0x4fdf,{0xa2,0x18,0x03,0x3e,0x75,0xb0,0xc0,0x84}}, bitmapId = {0x5cc29916,0xa411,0x5bc2,{0xa3,0xc5,0xa0,0x0d,0x99,0xa5,0x9d,0xa8}};
    const bool dark = Plasters[plaster].dark;
    ComRef part, addresses;
    if (pieces.cast[dark] == plaster || !pieces.dictionary.value) return;
    HRESULT hr = ThemePart(pieces.dictionary.value, dark, part) ? RuntimeFactory(L"Windows.Foundation.Uri", addressId, addresses) : E_NOINTERFACE;
    for (const auto& name : pieces.names) {
        ComRef object, bitmap, address;
        HSTRING text = nullptr;
        const auto file = PieceFile(name, plaster);
        if (SUCCEEDED(hr)) hr = LookUp(part.value, L"Studio-" + name, object) ? object.As(bitmapId, bitmap) : E_NOINTERFACE;
        if (SUCCEEDED(hr)) hr = Strings().create(file.c_str(), static_cast<UINT32>(file.size()), &text);
        if (SUCCEEDED(hr)) hr = Slot<HRESULT (STDMETHODCALLTYPE*)(IUnknown*, HSTRING, IUnknown**)>(addresses.value, 6)(addresses.value, text, &address.value);
        Strings().remove(text);
        if (SUCCEEDED(hr)) hr = Slot<SetObject>(bitmap.value, 9)(bitmap.value, address.value);
    }
    pieces.cast[dark] = plaster;
    Log(L"cast-pieces-colour", nullptr, hr);
}
// The end of the row of words, where they go out softly.
std::wstring SoftEdge() {
    const auto wall = ColorText(WallOf(PagesPlaster())).substr(3);
    return LR"(<LinearGradientBrush xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation" StartPoint="0,0" EndPoint="1,0"><GradientStop Color="#00)" + wall +
        L"\"/><GradientStop Offset=\".8\" Color=\"#FF" + wall + L"\"/></LinearGradientBrush>";
}
bool LoadPieces() {
    auto& names = pieces.names = {L"page-break", L"shelf-break"};
    pieces.cast[PagesDark()] = PagesPlaster();
    const auto both = [&](const std::wstring& kind, const wchar_t* piece) { names.push_back(kind + piece); names.push_back(kind + L"ash-" + piece); };
    for (const auto& word : RailWords) both(L"word-", word.piece);
    for (const auto& word : ShelfWords) if (word.piece) both(L"shelf-", word.piece);
    both(L"word-", ColourWord.piece);
    std::wstring markup = LR"(<ResourceDictionary xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation" xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml"><ResourceDictionary.ThemeDictionaries>)";
    for (const bool dark : {false, true}) {
        markup += dark ? L"<ResourceDictionary x:Key=\"Default\">" : L"<ResourceDictionary x:Key=\"Light\">";
        for (const auto& name : names) markup += L"<BitmapImage x:Key=\"Studio-" + name + L"\" UriSource=\"" + PieceFile(name, pieces.cast[dark]) + L"\"/>";
        markup += L"</ResourceDictionary>";
    }
    const HRESULT hr = PutAppResources(markup + L"</ResourceDictionary.ThemeDictionaries></ResourceDictionary>", pieces.dictionary);
    Log(L"cast-pieces", nullptr, hr);
    return SUCCEEDED(hr);
}
bool PiecesKept() { thread_local const bool kept = LoadPieces(); return kept; }
// The source of a picture. Without the dictionary it is the file itself, in the plaster of this moment.
std::wstring Piece(const std::wstring& name) { return PiecesKept() ? L"{ThemeResource Studio-" + name + L"}" : PieceFile(name, PagesPlaster()); }

// The library is a list of four very large words, cast like the ones above them, with a
// black joint below each. Under the pointer a word turns to ash.
std::wstring LibraryMarkup() {
    std::wstring xaml = LR"(<Grid xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
      xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml" x:Name="StudioLibrary"
      Grid.RowSpan="16" Grid.ColumnSpan="16" Visibility="Collapsed" Opacity="0" Background="Transparent">
      <ScrollViewer VerticalScrollBarVisibility="Auto"><Grid Margin="40,24,40,32" MaxWidth="880" HorizontalAlignment="Left">
        <StackPanel Margin="0,1,0,0" Width="880">)";
    for (unsigned i = 0; i < ARRAYSIZE(ShelfWords); ++i) {
        const auto& word = ShelfWords[i];
        xaml += LR"(<Button x:Name="StudioLibraryDestination)" + std::to_wstring(i) + L"\" AutomationProperties.Name=\"" + word.label +
            L"\" Height=\"" + (word.piece ? L"116" : L"72") + LR"(" Padding="0" CornerRadius="0" HorizontalAlignment="Stretch"
            BorderThickness="0" Background="Transparent"><Button.Template><ControlTemplate TargetType="Button">
              <Grid Background="Transparent">)";
        if (!word.piece) {
            xaml += LR"(
                <VisualStateManager.VisualStateGroups><VisualStateGroup x:Name="CommonStates"><VisualState x:Name="Normal"/>
                  <VisualState x:Name="PointerOver"><VisualState.Setters><Setter Target="Word.Foreground" Value="{ThemeResource AccentFillColorDefaultBrush}"/></VisualState.Setters></VisualState>
                  <VisualState x:Name="Pressed"><VisualState.Setters><Setter Target="Word.Foreground" Value="{ThemeResource AccentFillColorDefaultBrush}"/></VisualState.Setters></VisualState>
                </VisualStateGroup></VisualStateManager.VisualStateGroups>)";
        } else {
            const std::wstring place = L"Width=\"" + std::to_wstring(word.width) + LR"(" Height="150" Margin="-44,-17" HorizontalAlignment="Left"
                VerticalAlignment="Center" Stretch="Fill" Source=")";
            xaml += SoftStates(160, {{L"PointerOver", L"Ash", L"1"}, {L"PointerOver", L"Cast", L"0"}, {L"Pressed", L"Ash", L".8"}, {L"Pressed", L"Cast", L"0"}}) +
                L"<Image x:Name=\"Cast\" " + place + Piece(std::wstring(L"shelf-") + word.piece) + L"\"/><Image x:Name=\"Ash\" Opacity=\"0\" " + place +
                Piece(std::wstring(L"shelf-ash-") + word.piece) + L"\"/>";
        }
        xaml += LR"(<ContentPresenter x:Name="Word" Content="{TemplateBinding Content}" Foreground="{TemplateBinding Foreground}"
                  HorizontalAlignment="Left" VerticalAlignment="Center"/>
              </Grid></ControlTemplate></Button.Template><TextBlock x:Name="Plain)" + std::to_wstring(i) + L"\" TextLineBounds=\"Tight\" FontFamily=\"" + BlockFont +
              L"\" FontSize=\"" + (word.piece ? L"84" : L"20") + L"\" Opacity=\"" + (word.piece ? L"0" : L"1") + L"\" Text=\"" + word.label + L"\"/></Button>";
    }
    // The joints between them lie over the pictures, so no shadow of a letter pales them.
    xaml += L"</StackPanel><StackPanel IsHitTestVisible=\"False\"><Border x:Name=\"Joint\" Height=\"1\"/>";
    for (const auto& word : ShelfWords) if (word.piece) xaml += std::wstring(L"<Border x:Name=\"Joint-") + word.piece + L"\" Height=\"1\" Margin=\"0,115,0,0\"/>";
    return xaml + L"</StackPanel></Grid></ScrollViewer></Grid>";
}

void PaintJoint(const Node& node) {
    if (!wcsncmp(node.name, L"Joint", 5)) SetThemeResource(node, L"Background", WallJoint);
}

void UpdateLibraryPage() {
    if (library.item && !Find(library.item)) {
        if (library.routeTimer) KillTimer(nullptr, library.routeTimer);
        library = {};
    }
    if (library.opener) return;
    const Node* sidebar = nullptr;
    const Node* content = nullptr;
    const Node* header = nullptr;
    for (const auto& node : nodes) {
        if (!node.id) continue;
        if (!wcscmp(node.name, L"MainSidebar")) sidebar = &node;
        if (!content && !wcscmp(node.name, L"ContentRoot") && InSidebar(node)) {
            const Node* parent = Find(node.parent);
            for (int depth = 0; parent && depth < 4; ++depth, parent = Find(parent->parent)) {
                if (!wcscmp(parent->name, L"RootSplitView") || wcsstr(parent->type, L"SplitView")) { content = &node; break; }
            }
        }
        if (wcscmp(node.type, L"Microsoft.UI.Xaml.Controls.TextBlock") || !InSidebar(node)) continue;
        const auto navigationItem = NavigationItem(node);
        if (!navigationItem) continue;
        const auto label = ReadNodeText(node);
        for (unsigned index = 0; index < ARRAYSIZE(LibrarySections); ++index)
            if (label == LibrarySections[index]) library.sections[index] = navigationItem;
        if (label == L"Library") {
            library.item = navigationItem;
            for (const Node* p = Find(node.parent); p && p->id != library.item; p = Find(p->parent)) {
                if (!wcscmp(p->name, L"LayoutRoot")) { header = p; break; }
                double width = 0, height = 0;
                if (!wcscmp(p->type, L"Microsoft.UI.Xaml.Controls.Grid") &&
                    ReadSize(p->id, width, height) && width >= 160 && height <= 52) header = p;
            }
        }
    }
    if (!header || !content || !sidebar || !library.item) return;
    library.sidebar = sidebar->id;
    HRESULT hr = LoadOwn(LibraryMarkup().c_str(), &library.surface);
    if (SUCCEEDED(hr)) hr = AppendToPanel(content->id, library.surface);
    if (SUCCEEDED(hr)) hr = Load(LR"(<Button xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
      xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml" x:Name="StudioLibraryOpen"
      Grid.RowSpan="16" Grid.ColumnSpan="16" HorizontalAlignment="Stretch" VerticalAlignment="Stretch"
      Background="Transparent" BorderThickness="0" Padding="0" AutomationProperties.Name="Open Library page"/>)", &library.opener);
    if (SUCCEEDED(hr)) hr = ConnectStudioClick(library.opener, ClickLibraryPage, library.item, 4);
    if (SUCCEEDED(hr)) hr = AppendToPanel(header->id, library.opener);
    Log(L"library-page-created", sidebar, hr);
    if (SUCCEEDED(hr)) {
        ExpandLibraryItem(false);
        for (const auto& node : nodes)
            if (wcsstr(node.name, L"Chevron") && NavigationItem(node) == library.item) SetOpacityOf(node.id, 0.);
    }
}

// ---- The row of words ------------------------------------------------------------
// The last piece in it is the sign for the other mode.
constexpr int RailHeight = 68;
constexpr double RailTop = 40., PageTop = RailTop + RailHeight, BarHeight = 72.;
constexpr double PageStrip = 56.;      // Apple keeps this empty at the top of every page, for a title bar

void InkRailWords() {
    xmb.inked = xmb.selected;
    for (unsigned i = 0; i < ARRAYSIZE(xmb.buttons); ++i) {
        const auto* button = Find(xmb.buttons[i]);
        ComRef cast, ash;
        if (!button) continue;
        const bool chosen = i == xmb.selected;
        if (FindPart(button->id, L"Cast", ElementInterface, cast)) Slot<PutDouble>(cast.value, SlotOpacity)(cast.value, chosen ? 0. : 1.);
        if (FindPart(button->id, L"Ash", ElementInterface, ash)) Slot<PutDouble>(ash.value, SlotOpacity)(ash.value, chosen ? 1. : 0.);
        SetThemeResource(*button, L"Foreground", chosen ? AshInk : DustInk);
    }
}

// Whether a picture has arrived. One that cannot be asked counts as here.
constexpr GUID ImageInterface = {0x220d3d8d,0x66de,0x53a1,{0xa2,0x15,0xba,0x9c,0x16,0x55,0x65,0xab}};
bool PieceHere(InstanceHandle root, const wchar_t* part) {
    const GUID bitmapId = {0x8424269d,0x9b82,0x534f,{0x8f,0xea,0xaf,0x5b,0x5e,0xf9,0x6b,0xf2}};
    ComRef image, source, bitmap;
    INT width = 0;
    return !FindPart(root, part, ImageInterface, image) || FAILED(Slot<GetObject>(image.value, 6)(image.value, &source.value)) ||
        FAILED(source.As(bitmapId, bitmap)) || FAILED(Slot<HRESULT (STDMETHODCALLTYPE*)(IUnknown*, INT*)>(bitmap.value, 6)(bitmap.value, &width)) || width;
}
// The pictures come from the theme's own local server. If it is not there, the same words
// are written in type, so the app can always be used.
thread_local bool piecesMissing = false;
void CALLBACK CheckPieces(HWND, UINT, UINT_PTR id, DWORD) {
    KillTimer(nullptr, id);
    const bool missing = piecesMissing = !PieceHere(xmb.buttons[1], L"Cast");
    if (missing) Log(L"cast-words-missing", Find(xmb.rail), E_FAIL);
    const auto show = [&](InstanceHandle root, const wchar_t* name) {
        ComRef text;
        if (FindPart(root, name, ElementInterface, text)) Slot<PutDouble>(text.value, SlotOpacity)(text.value, missing ? 1. : 0.);
    };
    for (const auto button : xmb.buttons) show(button, L"Plain");
    for (const auto* name : {L"Plain0", L"Plain1", L"Plain2", L"Plain3"}) show(library.surface, name);
    show(xmb.mode, L"Plain");
}

void RefreshXmbSelection() { InkRailWords(); }

// The very first focus lands on the Back arrow, which then shows a frame and, right over the
// words, its name. The word of the open page takes it instead, without a frame. Only this once
// and right at the start: later the focus stays wherever keys, mouse or Clay Home send it.
INT FocusOf(InstanceHandle id) {
    ComRef element;
    INT state = 0;
    if (SUCCEEDED(GetInterface(id, ElementInterface, &element.value)))
        Slot<HRESULT (STDMETHODCALLTYPE*)(IUnknown*, INT*)>(element.value, SlotFocusState)(element.value, &state);
    return state;       // 0 none, 1 by mouse, 2 by key or by the app itself, 3 by a program
}
void SettleFirstFocus(InstanceHandle arrow, unsigned) {
    if (xmb.focusSettled) return;
    const auto now = GetTickCount64();
    if (!xmb.focusUntil) xmb.focusUntil = now + 3000;      // it can rest somewhere else for a moment
    xmb.focusSettled = now > xmb.focusUntil;
    if (xmb.focusSettled || FocusOf(arrow) != 2) return;
    xmb.focusSettled = true;
    ComRef word;
    boolean taken = false;
    if (FAILED(GetInterface(xmb.buttons[xmb.selected], ElementInterface, &word.value))) return;
    const HRESULT hr = Slot<HRESULT (STDMETHODCALLTYPE*)(IUnknown*, INT, boolean*)>(word.value, SlotFocus)(word.value, 1, &taken);
    Log(L"first-focus", Find(arrow), SUCCEEDED(hr) && !taken ? S_FALSE : hr);
}
void WatchFirstFocus() {
    InstanceHandle arrow = 0;
    for (const auto& node : nodes) if (node.id && !wcscmp(node.name, L"NavigationViewBackButton")) arrow = node.id;
    ComRef root;
    if (!arrow || FAILED(GetInterface(xmb.root, ElementInterface, &root.value))) return;
    if (FocusOf(arrow)) SettleFirstFocus(arrow, 0);
    auto* handler = new (std::nothrow) StudioClick(SettleFirstFocus, arrow, 0);      // the event rises from every element inside
    if (!handler) return;
    INT64 token = 0;
    const HRESULT hr = Slot<HRESULT (STDMETHODCALLTYPE*)(IUnknown*, IUnknown*, INT64*)>(root.value, SlotGotFocus)(root.value, handler, &token);
    handler->Release();
    if (FAILED(hr)) Log(L"first-focus-not-watched", Find(xmb.root), hr);
}

void RefreshXmbRoutes() {
    // A native theme change recreates NavigationView and its item containers.
    // Resolve the current handles before every click instead of retaining stale ones.
    for (const auto& node : nodes) {
        if (!node.id || !InSidebar(node)) continue;
        if (!wcscmp(node.type, L"Microsoft.UI.Xaml.Controls.NavigationView")) xmb.navigation = node.id;
        if (wcscmp(node.type, L"Microsoft.UI.Xaml.Controls.TextBlock")) continue;
        const auto row = NavigationItem(node);
        if (!row) continue;
        const auto label = ReadNodeText(node);
        for (unsigned i = 0; i < 4; ++i) if (label == RailWords[i].label) xmb.routes[i] = row;
        if (label == L"All Playlists") xmb.routes[4] = row;
    }
}

bool IsXmbNode(const Node& node) { return NodeZones(node) & ZoneStudio; }

// Apple's own search field, moved under the row of words.
void PlaceSearch(const Node& search) {
    wchar_t margin[64];
    swprintf(margin, ARRAYSIZE(margin), L"40,%.0f,40,0", PageTop + 4.);
    SetLiteral(search, L"VerticalAlignment", L"Microsoft.UI.Xaml.VerticalAlignment", L"Top");
    SetLiteral(search, L"HorizontalAlignment", L"Microsoft.UI.Xaml.HorizontalAlignment", L"Left");
    SetLiteral(search, L"Width", L"Double", L"640");
    SetLiteral(search, L"MaxWidth", L"Double", L"640");
    SetLiteral(search, L"Margin", L"Microsoft.UI.Xaml.Thickness", margin);
    SetLiteral(search, L"Visibility", L"Microsoft.UI.Xaml.Visibility", L"Visible");
}

void CALLBACK ShowSearch(HWND, UINT, UINT_PTR id, DWORD) {
    KillTimer(nullptr, id);
    xmb.fieldTimer = 0;
    ComRef field;
    if (SUCCEEDED(GetInterface(xmbSearch, ElementInterface, &field.value))) FadeTo(field.value, 1.);
}
void OpenXmbSearch() {
    if (xmbSearch && !Find(xmbSearch)) xmbSearch = 0;
    if (!xmbSearch) {
        for (const auto& node : nodes) {
            if (!node.id || !InSidebar(node) || !wcsstr(node.type, L"AutoSuggestBox")) continue;
            ComRef panel, collection, children, child;
            const Node* movable = &node;
            while (movable && FAILED(GetInterface(movable->parent, PanelInterface, &panel.value))) movable = Find(movable->parent);
            if (!movable) continue;
            if (FAILED(Slot<GetObject>(panel.value, 6)(panel.value, &collection.value)) ||
                FAILED(collection.As(ElementVectorInterface, children)) ||
                FAILED(GetInterface(movable->id, ElementInterface, &child.value))) continue;
            using IndexOf = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, IUnknown*, UINT*, boolean*);
            using RemoveAt = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, UINT);
            UINT index = 0;
            boolean found = false;
            if (FAILED(Slot<IndexOf>(children.value, 9)(children.value, child.value, &index, &found)) || !found) continue;
            auto handle = movable->id;
            const auto originalParent = movable->parent;
            if (FAILED(Slot<RemoveAt>(children.value, 12)(children.value, index))) continue;
            diagnostics->RegisterInstance(reinterpret_cast<IInspectable*>(child.value), &handle);
            const HRESULT attached = AppendToPanel(xmb.host, handle);
            Log(L"search-reparent", nullptr, attached);
            if (FAILED(attached)) { AppendToPanel(originalParent, handle); return; }
            Node moved{};
            moved.id = handle;
            PlaceSearch(moved);
            xmbSearch = handle;
            break;
        }
    }
    if (const auto* search = Find(xmbSearch)) {
        for (const auto& field : nodes) {
            if (!field.id || wcscmp(field.type, L"Microsoft.UI.Xaml.Controls.TextBox")) continue;
            for (auto* ancestor = Find(field.parent); ancestor; ancestor = Find(ancestor->parent)) {
                if (ancestor->id != xmbSearch) continue;
                SetThemeResource(field, L"Background", PlasterFace);
                SetThemeResource(field, L"BorderBrush", AshInk);
                SetLiteral(field, L"BorderThickness", L"Microsoft.UI.Xaml.Thickness", L"1");
                SetLiteral(field, L"CornerRadius", L"Microsoft.UI.Xaml.CornerRadius", L"0");
                SetLiteral(field, L"FontFamily", L"Microsoft.UI.Xaml.Media.FontFamily", PlainFont);
                SetLiteral(field, L"FontSize", L"Double", L"20");
                break;
            }
        }
        if (ComRef field; xmb.selected != 5 && SUCCEEDED(GetInterface(xmbSearch, ElementInterface, &field.value))) {
            Slot<SetObject>(field.value, SlotOpacityTransition)(field.value, nullptr);
            Slot<PutDouble>(field.value, SlotOpacity)(field.value, 0.);
            if (!xmb.fieldTimer) xmb.fieldTimer = SetTimer(nullptr, 0, ThemeMotionEnabled() ? LeaveTime + 30 : 1, ShowSearch);
            if (!xmb.fieldTimer) FadeTo(field.value, 1.);
        }
        PlaceSearch(*search);
        SetLibraryOpen(false);
        xmb.selected = 5;
        xmb.searchFocus = true;
    }
}

void HideSearch() {
    if (const auto* search = Find(xmbSearch)) SetLiteral(*search, L"Visibility", L"Microsoft.UI.Xaml.Visibility", L"Collapsed");
    xmb.searchFocus = false;
}

// The app goes to its own search page when its field gets the focus.
void FocusSearch() {
    for (const auto& field : nodes) {
        if (!field.id || wcscmp(field.type, L"Microsoft.UI.Xaml.Controls.TextBox")) continue;
        const Node* parent = Find(field.parent);
        for (; parent && parent->id != xmbSearch; parent = Find(parent->parent)) {}
        ComRef element;
        if (!parent || FAILED(GetInterface(field.id, ElementInterface, &element.value))) continue;
        boolean taken = false;
        const HRESULT hr = Slot<HRESULT (STDMETHODCALLTYPE*)(IUnknown*, INT, boolean*)>(element.value, SlotFocus)(element.value, 3, &taken);
        if (FAILED(hr) || taken) xmb.searchFocus = false;
        Log(L"search-focus", &field, taken ? S_OK : S_FALSE);
        return;
    }
}

void CALLBACK FocusSearchTick(HWND, UINT, UINT_PTR id, DWORD) {
    thread_local unsigned tries = 0;
    if (xmb.searchFocus && ++tries < 24) {
        FocusSearch();
        if (xmb.searchFocus) return;
    }
    KillTimer(nullptr, id);
    tries = 0;
    xmb.searchTimer = 0;
}

// The app can be busy for a long moment once it starts on a page, so the word and the old page
// react first.
void CALLBACK FollowWord(HWND, UINT, UINT_PTR id, DWORD) {
    if (id) KillTimer(nullptr, id);
    xmb.goTimer = 0;
    const auto target = xmb.going;
    xmb.going = 0;
    const HRESULT hr = Find(target) ? InvokeLibraryItem(target, ReadSelected(target)) : E_FAIL;
    Log(L"xmb-native-route", Find(target), hr);
    if (const auto* sidebar = Find(xmb.root)) SetLiteral(*sidebar, L"IsFlyoutOpen", L"Boolean", L"False");
    if (const auto* navigation = Find(xmb.navigation)) SetLiteral(*navigation, L"IsPaneOpen", L"Boolean", L"False");
    if (!timer) timer = SetTimer(nullptr, 0, 16, Apply);
}

void ClickXmb(InstanceHandle, unsigned index) {
    RefreshXmbRoutes();
    if (index >= ARRAYSIZE(xmb.buttons)) return;
    const bool here = index == xmb.selected && !library.visible;
    if (xmb.goTimer) KillTimer(nullptr, xmb.goTimer);
    xmb.goTimer = 0;
    xmb.going = 0;
    if (index == 5) {
        xmb.leftSearch = false;
        // Under the open library the search page can still be there, and no new one will come.
        const Node* page = library.visible ? OpenPage(PageFrame()) : nullptr;
        const bool under = page && !wcscmp(page->type, L"AMP.UI.Views.SearchPage");
        if (!here) CoverPage(18.f, xmb.buttons[5], under ? 0 : 1500, under ? nullptr : L"AMP.UI.Views.SearchPage");
        morph.word = 5;
        OpenXmbSearch();
        RefreshXmbSelection();
        // The field needs a moment to come on screen before it can take the focus.
        if (!xmb.searchTimer) xmb.searchTimer = SetTimer(nullptr, 0, 50, FocusSearchTick);
        return;
    }
    if (index == 3 && Find(library.surface) && Find(library.item)) ClickLibraryPage(library.item, 4);
    else {
        const auto target = xmb.routes[index];
        if (!Find(target)) return;
        // The word's own page, and not something opened from it.
        const Node* page = OpenPage(PageFrame());
        const bool there = page && page->id == xmb.landed && xmb.landedBy == index && ReadSelected(target);
        if (there && here) return;
        CoverPage(index >= xmb.selected ? 18.f : -18.f, xmb.buttons[index], there ? 0 : 900);
        morph.word = index;
        SetLibraryOpen(false);
        if (!there) {
            xmb.going = target;
            xmb.goTimer = SetTimer(nullptr, 0, 50, FollowWord);
            if (!xmb.goTimer) FollowWord(nullptr, 0, 0, 0);
        }
    }
    HideSearch();
    xmb.leftSearch = true;
    xmb.selected = index;
    RefreshXmbSelection();
}

// A tiny, invisible copy of the player's page. It starts the browser engine and compiles
// the shaders while the user is browsing, so the player opens at once.
void PrewarmPlayer(InstanceHandle host) {
    // With little memory the engine only starts when the player is really opened.
    MEMORYSTATUSEX memory{sizeof(memory)};
    if (GlobalMemoryStatusEx(&memory) && memory.ullTotalPhys < 5ull << 30) { Log(L"player-prewarm-left-out", Find(host)); return; }
    InstanceHandle warm = 0;
    HRESULT hr = Load(LR"(<WebView2 xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
        xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml" x:Name="StudioArtworkWarm"
        Width="2" Height="2" Opacity="0" IsHitTestVisible="False" IsTabStop="False"
        HorizontalAlignment="Left" VerticalAlignment="Top" DefaultBackgroundColor="#00000000"
        AutomationProperties.AccessibilityView="Raw" Source="http://127.0.0.1:4189/gallery.html?warm=1"/>)", &warm);
    if (SUCCEEDED(hr)) hr = AppendToPanel(host, warm, true);
    Log(L"player-prewarm", Find(host), hr);
}

void AddWall(InstanceHandle host) {
    const std::wstring markup = std::wstring(LR"(<Grid xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
        xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml" x:Name="StudioWall" IsHitTestVisible="False"
        Grid.RowSpan="16" Grid.ColumnSpan="16">
        <Image x:Name="PageBreak" MaxWidth="900" Margin="1024,0,44,0" Stretch="Uniform" HorizontalAlignment="Right" VerticalAlignment="Top"
          AutomationProperties.AccessibilityView="Raw" Source=")") + Piece(L"page-break") + L"\">" + SoftFade(L"Image", 320) + LR"(</Image>
        <Image x:Name="ShelfBreak" MaxWidth="1200" Margin="940,40,0,72" Stretch="Uniform" HorizontalAlignment="Right" VerticalAlignment="Center"
          Opacity="0" AutomationProperties.AccessibilityView="Raw" Source=")" + Piece(L"shelf-break") + L"\">" + SoftFade(L"Image", 320) + L"</Image></Grid>";
    HRESULT hr = LoadOwn(markup.c_str(), &wall);
    if (SUCCEEDED(hr)) hr = PutBrush(wall, L"Background", SharedObject(PlasterWall));
    if (SUCCEEDED(hr)) hr = AppendToPanel(host, wall, true);
    Log(L"plaster-wall", Find(host), hr);
}

// One piece of the row. `plain` is shown in its place when the pictures are missing.
std::wstring RailButtonMarkup(const CastWord& word, const std::wstring& attributes, const std::wstring& plain) {
    const std::wstring place = L"Width=\"" + std::to_wstring(word.width) + L"\" Height=\"" + std::to_wstring(RailHeight) +
        LR"(" Margin="-2,0" Stretch="Fill" AutomationProperties.AccessibilityView="Raw" Source=")";
    const std::wstring fade = SoftFade(L"Image", 180) + L"</Image>", cast = Piece(std::wstring(L"word-") + word.piece), ash = Piece(std::wstring(L"word-ash-") + word.piece);
    return LR"(<Button xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
      xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml" Padding="0" CornerRadius="0"
      BorderThickness="0" Background="Transparent" )" + attributes + L" AutomationProperties.Name=\"" + word.label +
      L"\" Width=\"" + std::to_wstring(word.width - 4) + L"\" Height=\"" + std::to_wstring(RailHeight) + LR"("><Button.Template><ControlTemplate TargetType="Button">
          <Grid Background="Transparent">
            )" + SoftStates(180, {{L"PointerOver", L"Shade", L".34"}, {L"Pressed", L"Shade", L".7"}}) + LR"(
            <ContentPresenter Content="{TemplateBinding Content}" Foreground="{TemplateBinding Foreground}"
              HorizontalAlignment="Center" VerticalAlignment="Center"/>
            <Image x:Name="Shade" Opacity="0" )" + place + ash + LR"("/>
          </Grid></ControlTemplate></Button.Template>
          <Grid><Image x:Name="Cast" )" + place + cast + L"\">" + fade + L"<Image x:Name=\"Ash\" Opacity=\"0\" " + place + ash + L"\">" + fade + plain + L"</Grid></Button>";
}
std::wstring RailWordMarkup(const CastWord& word) {
    return RailButtonMarkup(word, L"x:Name=\"StudioXmbCategory\"",
        LR"(<TextBlock x:Name="Plain" Opacity="0" HorizontalAlignment="Center" VerticalAlignment="Center" TextLineBounds="Tight" FontSize="33" FontFamily=")" +
        std::wstring(BlockFont) + L"\" Text=\"" + word.label + L"\"/>");
}
std::wstring ColourWordMarkup() {
    std::wstring markup = RailButtonMarkup(ColourWord, LR"(x:Name="StudioXmbMode" Grid.Column="1" ToolTipService.ToolTip="Theme and colour")",
        std::wstring(L"<Path x:Name=\"Plain\" Opacity=\"0\" Width=\"18\" Height=\"18\" HorizontalAlignment=\"Center\" VerticalAlignment=\"Center\" Fill=\"{ThemeResource AccentFillColorDefaultBrush}\" Data=\"") + ColourShape + L"\"/>");
    const std::wstring after = L"</Button.Template>";
    return markup.insert(markup.find(after) + after.size(), PlasterFlyout(L"BottomEdgeAlignedLeft"));
}

// ---- From one plaster to another -------------------------------------------------------
// A picture of the window is laid over it, everything beneath changes in one go, and when the
// words have arrived in the other plaster the picture fades. One turn ends before the next one
// begins, however often somebody chooses: white and dark in quick turns would be a flash.
enum class TurnStep { Rest, Wait, Take, Settle, Fade };
struct PageTurn {
    TurnStep step = TurnStep::Rest;
    InstanceHandle sheet = 0;              // shows the picture
    ComRef picture, taking;
    UINT_PTR timer = 0;
    ULONGLONG since = 0;
    unsigned wait = 0, changes = 0;
};
thread_local PageTurn turn;
constexpr unsigned TurnFade = 300, TurnRest = 420;
void SwitchPages();
bool PictureBehind();

// The part of the window that holds everything, the arrow back included.
InstanceHandle TurnHost() {
    const Node* shelf = Find(library.surface);
    for (const Node* part = shelf; part; part = Find(part->parent)) if (!wcscmp(part->name, L"RootGrid")) return part->id;
    return shelf ? shelf->parent : 0;
}
// Apple paints the picture behind an artist's page in a way no photograph gets, so that page changes
// at once. So does everything when Windows' animations are off.
bool TakePicture() {
    const GUID pictureId = {0xcf10407d,0xfa8b,0x57a3,{0x95,0x74,0x71,0x05,0x29,0xae,0x0b,0x04}};
    ComRef element, instance;
    turn.picture = {};
    turn.taking = {};
    if (!ThemeMotionEnabled() || !xmb.ready || PictureBehind() || FAILED(GetInterface(TurnHost(), ElementInterface, &element.value)) ||
        FAILED(CreateXamlObject(L"Microsoft.UI.Xaml.Media.Imaging.RenderTargetBitmap", instance)) || FAILED(instance.As(pictureId, turn.picture))) return false;
    using Render = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, IUnknown*, IUnknown**);
    return SUCCEEDED(Slot<Render>(turn.picture.value, 8)(turn.picture.value, element.value, &turn.taking.value)) && turn.taking.value;
}
// 0 while it is being taken, 1 when it is there; everything else is a failure.
INT PictureState() {
    const GUID infoId = {0x00000036,0,0,{0xc0,0,0,0,0,0,0,0x46}};
    ComRef info;
    INT state = 3;
    if (SUCCEEDED(turn.taking.As(infoId, info))) Slot<HRESULT (STDMETHODCALLTYPE*)(IUnknown*, INT*)>(info.value, 7)(info.value, &state);
    return state;
}
void ShowPicture(bool show) {
    const GUID sourceId = {0x6c2038f6,0xd6d5,0x55e9,{0x9b,0x9e,0x08,0x2f,0x12,0xdb,0xff,0x60}};
    ComRef image, element, source;
    if (show && FAILED(GetInterface(turn.sheet, ImageInterface, &image.value))) {
        HRESULT hr = Load(LR"(<Image xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation" xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml"
            x:Name="StudioTurn" Grid.RowSpan="16" Grid.ColumnSpan="16" Canvas.ZIndex="200" Stretch="Fill" IsHitTestVisible="False" Visibility="Collapsed"
            AutomationProperties.AccessibilityView="Raw"/>)", &turn.sheet);
        if (SUCCEEDED(hr)) hr = AppendToPanel(TurnHost(), turn.sheet);
        if (FAILED(hr)) Log(L"turn-sheet", nullptr, hr);
    }
    if (show) turn.picture.As(sourceId, source);
    if ((image.value || SUCCEEDED(GetInterface(turn.sheet, ImageInterface, &image.value))) && SUCCEEDED(image.As(ElementInterface, element))) {
        Slot<SetObject>(element.value, SlotOpacityTransition)(element.value, nullptr);
        Slot<PutDouble>(element.value, SlotOpacity)(element.value, 1.);
        Slot<SetObject>(image.value, 7)(image.value, source.value);
        Slot<PutInt>(element.value, SlotVisibility)(element.value, show ? 0 : 1);
    }
    if (show) return;
    turn.picture = {};
    turn.taking = {};
}
bool PiecesHere() {
    if (piecesMissing) return true;      // the words are written in type, there is nothing to wait for
    for (unsigned i = 0; i < ARRAYSIZE(xmb.buttons); ++i) if (!PieceHere(xmb.buttons[i], i == xmb.selected ? L"Ash" : L"Cast")) return false;
    return PieceHere(xmb.mode, L"Cast") && PieceHere(wall, library.visible ? L"ShelfBreak" : L"PageBreak");
}
void CALLBACK FollowTurn(HWND, UINT, UINT_PTR id, DWORD) {
    const auto now = GetTickCount64();
    const auto waited = now - turn.since;
    const auto next = [&](TurnStep step) { turn.step = step; turn.since = now; };
    if (turn.step == TurnStep::Wait) {
        if (waited < turn.wait) return;
        if (StagePlaster() != PagesPlaster()) {
            if (TakePicture()) { next(TurnStep::Take); return; }
            SwitchPages();
        }
        next(TurnStep::Fade);
    } else if (turn.step == TurnStep::Take) {
        const INT state = PictureState();
        if (!state && waited < 500) return;
        if (state == 1) ShowPicture(true);
        else Log(L"turn-without-picture", nullptr, S_FALSE);
        SwitchPages();
        turn.changes = treeChanges;
        next(TurnStep::Settle);
    } else if (turn.step == TurnStep::Settle) {
        if (waited < 900 && (waited < 40 || styledUpTo < turn.changes || !PiecesHere())) return;
        ComRef sheet, fade;
        if (SUCCEEDED(GetInterface(turn.sheet, ElementInterface, &sheet.value))) {
            CreateMotionTransition(L"Microsoft.UI.Xaml.ScalarTransition", TurnFade*Milliseconds, fade);
            Slot<SetObject>(sheet.value, SlotOpacityTransition)(sheet.value, fade.value);
            Slot<PutDouble>(sheet.value, SlotOpacity)(sheet.value, 0.);
        }
        Log(L"turn-settled", nullptr, static_cast<HRESULT>(waited));
        next(TurnStep::Fade);
    } else if (waited >= TurnRest) {
        ShowPicture(false);
        KillTimer(nullptr, id);
        turn.timer = 0;
        turn.step = TurnStep::Rest;
        if (StagePlaster() != PagesPlaster()) TurnPages(0);
    }
}
// The plaster has changed: the pages follow, at once or after a while.
void TurnPages(unsigned wait) {
    if (turn.step != TurnStep::Rest) return;      // looks again when it is over
    turn.wait = wait;
    turn.since = GetTickCount64();
    turn.step = TurnStep::Wait;
    turn.timer = SetTimer(nullptr, 0, 10, FollowTurn);
    if (!turn.timer) { turn.step = TurnStep::Rest; SwitchPages(); }
}
void PickPlaster(InstanceHandle, unsigned index) { ChoosePlaster(index, false); }

void UpdateXmbShell() {
    if (xmb.root && !Find(xmb.root)) { xmb = {}; turn.sheet = 0; }
    if (xmb.ready) {
        bool searchPage = false;
        for (const auto& node : nodes) if (node.id && !wcscmp(node.type, L"AMP.UI.Views.SearchPage")) { searchPage = true; break; }
        unsigned selected = xmb.selected;
        if (!searchPage) xmb.leftSearch = false;
        if (library.visible) selected = 3;
        else if (xmb.going) {}
        else if (searchPage && !xmb.leftSearch) {
            // Apple can also open this page by itself, so the field always comes along.
            if (!xmb.searchPage && selected != 5) { OpenXmbSearch(); xmb.searchFocus = false; }
            selected = 5;
        } else if (selected != 5 || xmb.searchPage) {
            if (selected == 5) HideSearch();
            for (unsigned i = 0; i < 5; ++i) if (ReadSelected(xmb.routes[i])) selected = i;
            for (const auto section : library.sections) if (ReadSelected(section)) selected = 3;
        }
        xmb.searchPage = searchPage;
        xmb.selected = selected;
        if (selected != xmb.inked) RefreshXmbSelection();
        return;
    }
    Node* root = nullptr;
    Node* host = nullptr;
    for (auto& node : nodes) {
        if (!node.id) continue;
        if (!wcscmp(node.name, L"MainSidebar")) root = &node;
        if (!wcscmp(node.type, L"Microsoft.UI.Xaml.Controls.NavigationView") && InSidebar(node)) xmb.navigation = node.id;
        if (!wcscmp(node.name, L"ContentRoot") && InSidebar(node)) {
            auto* parent = Find(node.parent);
            for (int depth = 0; parent && depth < 4; ++depth, parent = Find(parent->parent))
                if (!wcscmp(parent->name, L"RootSplitView") || wcsstr(parent->type, L"SplitView")) { host = &node; break; }
        }
        if (wcscmp(node.type, L"Microsoft.UI.Xaml.Controls.TextBlock") || !InSidebar(node)) continue;
        const auto row = NavigationItem(node);
        if (!row) continue;
        const auto label = ReadNodeText(node);
        for (unsigned i = 0; i < 4; ++i) if (label == RailWords[i].label) xmb.routes[i] = row;
        if (label == L"All Playlists") xmb.routes[4] = row;
    }
    if (!root || !host || !xmb.routes[0] || !library.surface) return;
    xmb.root = root->id;
    xmb.host = host->id;
    // Build before changing the native layout, so a parse failure leaves the
    // normal navigation available. A horizontal scroller handles small windows: there the sign for
    // the colours stays in sight, and the words go out softly beside it.
    HRESULT hr = S_OK;
    if (!xmb.rail) {
        wchar_t markup[2400];
        swprintf(markup, ARRAYSIZE(markup), LR"(<Grid xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
          xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml" x:Name="StudioXmbRow" Grid.RowSpan="16" Grid.ColumnSpan="16"
          VerticalAlignment="Top" HorizontalAlignment="Left" Height="%d" Margin="20,%.0f,40,0" XYFocusKeyboardNavigation="Enabled">
          <Grid.ColumnDefinitions><ColumnDefinition/><ColumnDefinition Width="Auto"/></Grid.ColumnDefinitions>
          <ScrollViewer x:Name="StudioXmbRail" HorizontalScrollBarVisibility="Hidden" VerticalScrollBarVisibility="Disabled"
            HorizontalScrollMode="Enabled" VerticalScrollMode="Disabled" Background="Transparent" XYFocusKeyboardNavigation="Enabled"/>%s</Grid>)",
          RailHeight, RailTop, PiecesKept() ? (LR"(<Rectangle x:Name="StudioSoftEdge" Width="30" HorizontalAlignment="Right" IsHitTestVisible="False"
            Opacity="{Binding ScrollableWidth, ElementName=StudioXmbRail}"><Rectangle.Fill>)" + SoftEdge() + L"</Rectangle.Fill></Rectangle>").c_str() : L"");
        ComRef words;
        hr = LoadOwn(markup, &xmb.row);
        if (SUCCEEDED(hr)) hr = FindPart(xmb.row, L"StudioXmbRail", __uuidof(IInspectable), words) ? diagnostics->RegisterInstance(static_cast<IInspectable*>(words.value), &xmb.rail) : E_NOINTERFACE;
        if (SUCCEEDED(hr)) hr = AppendToPanel(host->id, xmb.row);
        if (FAILED(hr)) { xmb.rail = 0; Log(L"xmb-rail-failed", root, hr); return; }
    }
    InstanceHandle words = 0;
    UINT contentIndex = 0;
    hr = Load(LR"(<StackPanel xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation" Orientation="Horizontal"/>)", &words);
    if (SUCCEEDED(hr)) hr = PropertyIndex(xmb.rail, L"Content", &contentIndex) ? tree->SetProperty(xmb.rail, words, contentIndex) : E_NOINTERFACE;
    if (FAILED(hr)) { Log(L"xmb-words-missing", root, hr); return; }
    for (unsigned i = 0; i < ARRAYSIZE(xmb.buttons); ++i) {
        hr = Load(RailWordMarkup(RailWords[i]).c_str(), &xmb.buttons[i]);
        if (SUCCEEDED(hr)) hr = ConnectStudioClick(xmb.buttons[i], ClickXmb, root->id, i);
        if (SUCCEEDED(hr)) hr = AppendToPanel(words, xmb.buttons[i]);
        if (FAILED(hr)) { Log(L"xmb-word-failed", root, hr); return; }
    }
    hr = Load(ColourWordMarkup().c_str(), &xmb.mode);
    if (SUCCEEDED(hr)) hr = FillPlasterMenu(false, xmb.mode, {MenuFace, MenuEdge, AshInk, DustInk, BlockInk}, PickPlaster, root->id);
    if (SUCCEEDED(hr)) hr = AppendToPanel(xmb.row, xmb.mode);
    if (FAILED(hr)) Log(L"colour-word-failed", root, hr);
    // The focus waits on the row of words while Apple's sidebar goes. It would fall into the search
    // field there for a moment, and that opens the search page: the app would never start at home.
    {
        ComRef row, word;
        boolean taken = false;
        unsigned open = 0;
        while (open < 5 && !ReadSelected(xmb.routes[open])) ++open;
        if (SUCCEEDED(GetInterface(xmb.rail, ElementInterface, &row.value))) Slot<HRESULT (STDMETHODCALLTYPE*)(IUnknown*)>(row.value, SlotUpdateLayout)(row.value);
        if (SUCCEEDED(GetInterface(xmb.buttons[open < 5 ? open : 0], ElementInterface, &word.value)))
            Slot<HRESULT (STDMETHODCALLTYPE*)(IUnknown*, INT, boolean*)>(word.value, SlotFocus)(word.value, 1, &taken);
        Log(L"focus-parked", root, taken ? S_OK : S_FALSE);
    }
    // ContentRoot is the SplitView content grid, not its pane. Shift only its
    // pre-existing children; the native transport and page remain one unit.
    wchar_t margin[64];
    swprintf(margin, ARRAYSIZE(margin), L"0,%.0f,0,%.0f", PageTop - PageStrip, BarHeight);
    for (auto& node : nodes) {
        if (node.parent != host->id || IsXmbNode(node) || !wcscmp(node.name, L"LightDismissLayer")) continue;
        Log(L"xmb-native-content", &node);
        SetLiteral(node, L"Margin", L"Microsoft.UI.Xaml.Thickness", margin);
        Log(L"page-strip", &node, SetXaml(node, L"Clip", LR"(<RectangleGeometry xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation" Rect="0,64,20000,20000"/>)"));
    }
    swprintf(margin, ARRAYSIZE(margin), L"0,%.0f,0,%.0f", PageTop, BarHeight);
    if (const auto* page = Find(library.surface)) SetLiteral(*page, L"Margin", L"Microsoft.UI.Xaml.Thickness", margin);
    auto* navigation = Find(xmb.navigation);
    if (!navigation) { Log(L"xmb-navigation-missing", root, E_PENDING); return; }
    hr = SetLiteral(*navigation, L"PaneDisplayMode", L"Microsoft.UI.Xaml.Controls.NavigationViewPaneDisplayMode", L"LeftMinimal");
    Log(L"xmb-pane-mode", root, hr);
    SetLiteral(*navigation, L"IsPaneToggleButtonVisible", L"Boolean", L"False");
    SetLiteral(*navigation, L"IsPaneOpen", L"Boolean", L"False");
    AddWall(xmb.host);
    PrewarmPlayer(xmb.host);
    xmb.ready = true;
    // Going through the other theme first makes everything that is already on screen ask for its
    // colours again, whatever Windows is set to.
    SetThemeOf(root->id, PagesDark() ? ThemeLight : ThemeDark);
    const HRESULT dressed = SetThemeOf(root->id, PagesTheme());
    Log(L"plaster-pages", root, dressed);
    for (const auto& node : nodes) if (node.id && !wcscmp(node.name, L"TransportBar")) SetThemeOf(node.id, ThemeDark);
    InkWindowButtons(WindowOf(root->id));
    SetTimer(nullptr, 0, 3000, CheckPieces);
    if (const Node* page = OpenPage(PageFrame()); page && ReadSelected(xmb.routes[0]) && wcscmp(page->type, L"AMP.UI.Views.SearchPage"))
        xmb.landed = page->id;      // the app usually starts at home
    RefreshXmbSelection();
    WatchFirstFocus();
    Log(L"xmb-shell-ready", root);
}

// ---- Flat surfaces -----------------------------------------------------------------
// The row of words already says which page this is, so Apple's own page name goes. Everything
// else that is a heading gets the heavy type.
void StylePageHeading(Node& node) {
    if (node.embedded || wcscmp(node.type, L"Microsoft.UI.Xaml.Controls.TextBlock")) return;
    const wchar_t* size = nullptr;
    const Node* page = nullptr;
    const Node* parent = Find(node.parent);
    for (int depth = 0; parent && depth < 9 && !size; ++depth, parent = Find(parent->parent)) {
        if (!wcscmp(parent->name, L"NavigationBreadcrumbBar") && wcsncmp(node.name, L"PART_", 5)) size = L"30";     // the settings
        else if (depth < 3 && !wcscmp(parent->name, L"Title") && wcsstr(node.name, L"TextBlock")) size = L"22";
        else if (!depth && !wcscmp(parent->name, L"GroupedItemsHeaderContent")) size = L"22";
        else if (depth < 3 && !wcscmp(parent->name, L"FixedDetailListSectionHeaderContent") && wcsstr(node.name, L"TextBlock")) size = L"34";
        else if (depth < 3 && !wcscmp(parent->name, L"ArtistDetailHeaderContent") && !wcscmp(node.name, L"TitleTextBlock")) size = L"52";
        else if (depth < 4 && !wcscmp(parent->name, L"PageFlatHeaderContent") && !wcscmp(node.name, L"TitleTextBlock")) { size = L"52"; page = parent; }
        else if (depth < 8 && !wcsncmp(parent->name, L"ContainerDetailHeader", 21)) {
            const Node* place = Find(node.parent);
            place = place && !wcscmp(place->type, L"AMP.UI.Controls.FirstColumnAdjustableGrid") ? Find(place->parent) : nullptr;
            if (!place || !wcsstr(place->type, L"InlineEditGrid")) return;
            size = L"44";
        }
    }
    if (!size && !*node.name) {
        // The name of a category stands beside its "more" button.
        const Node* row = Find(node.parent);
        const Node* section = row;
        for (int depth = 0; section && depth < 4; ++depth) section = Find(section->parent);
        if (section && !wcscmp(section->name, L"SingleItemSectionContent"))
            for (const auto& other : nodes) if (other.id && other.parent == row->id && !wcscmp(other.name, L"MoreButton")) { size = L"44"; break; }
    }
    if (!size) return;
    if (page) {
        const auto label = ReadNodeText(node);
        if (label.empty()) { node.shellPasses = 0; return; }      // not written yet: look again
        if (label == L"Home" || label == L"New" || label == L"Radio") {
            for (int depth = 0; page && depth < 4 && wcscmp(page->name, L"StackedPageHeader"); ++depth) page = Find(page->parent);
            node.embedded = true;
            if (page && !wcscmp(page->name, L"StackedPageHeader")) Log(L"page-name-hidden", page, SetLiteral(*page, L"Visibility", L"Microsoft.UI.Xaml.Visibility", L"Collapsed"));
            return;
        }
    }
    node.embedded = true;
    SetLiteral(node, L"FontFamily", L"Microsoft.UI.Xaml.Media.FontFamily", BlockFont);
    SetLiteral(node, L"FontSize", L"Double", size);
    SetThemeResource(node, L"Foreground", PageInk(node));
}

HRESULT KeepNavigationRowClear(Node& row) {
    const GUID storyboardId = {0x04d41bb3,0x8721,0x519e,{0x8e,0x53,0xfb,0x8b,0x34,0x92,0x03,0x05}};
    const GUID staticsId = {0xdd18519b,0xd4e4,0x597d,{0xa0,0xb7,0x65,0x5e,0xbd,0xd3,0x5e,0xfa}};
    const GUID timelineId = {0xd0f9b330,0xcc2a,0x5b05,{0x97,0x86,0x2d,0xa4,0xc6,0x58,0x45,0x81}};
    const GUID dependencyId = {0xe7beaee7,0x160e,0x50f7,{0x87,0x89,0xd6,0x34,0x63,0xf9,0x79,0xfa}};
    InstanceHandle animation = 0;
    HRESULT hr = Load(LR"(
        <Storyboard xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation">
          <ObjectAnimationUsingKeyFrames Storyboard.TargetProperty="Background" EnableDependentAnimation="True">
            <DiscreteObjectKeyFrame KeyTime="0">
              <DiscreteObjectKeyFrame.Value><SolidColorBrush Color="Transparent"/></DiscreteObjectKeyFrame.Value>
            </DiscreteObjectKeyFrame>
          </ObjectAnimationUsingKeyFrames>
        </Storyboard>)", &animation);
    ComRef storyboard, statics, timeline, target;
    if (SUCCEEDED(hr)) hr = GetInterface(animation, storyboardId, &storyboard.value);
    if (SUCCEEDED(hr)) hr = storyboard.As(timelineId, timeline);
    if (SUCCEEDED(hr)) hr = GetInterface(row.id, dependencyId, &target.value);
    if (SUCCEEDED(hr)) hr = ActivateXaml(L"Microsoft.UI.Xaml.Media.Animation.Storyboard", staticsId, statics);
    using SetTarget = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, IUnknown*, IUnknown*);
    using Begin = HRESULT (STDMETHODCALLTYPE*)(IUnknown*);
    if (SUCCEEDED(hr)) hr = Slot<SetTarget>(statics.value, 12)(statics.value, timeline.value, target.value);
    if (SUCCEEDED(hr)) hr = Slot<Begin>(storyboard.value, 9)(storyboard.value);
    if (SUCCEEDED(hr)) row.navigationFill = storyboard.Take();
    return hr;
}

bool StyleNavigationSurface(Node& node) {
    const bool pane = !wcscmp(node.name, L"PaneContentGrid") || !wcscmp(node.name, L"PaneRoot");
    const bool content = !wcscmp(node.name, L"ContentGrid") || !wcscmp(node.name, L"ContentRoot");
    const bool rowFace = !wcscmp(node.name, L"RootGrid") || !wcscmp(node.name, L"LayoutRoot");
    const bool footer = !wcscmp(node.name, L"FooterContentBorder");
    if (!(pane || content || rowFace || footer) || !InSidebar(node)) return false;
    if (content || rowFace) {
        const Node* parent = Find(node.parent);
        for (int depth = 0; parent && depth < 3; ++depth, parent = Find(parent->parent)) {
            if (content && (!wcscmp(parent->name, L"RootSplitView") || wcsstr(parent->type, L"NavigationView"))) break;
            if (rowFace && wcsstr(parent->type, L"NavigationViewItemPresenter")) break;
            if (depth == 2 || !Find(parent->parent)) return false;
        }
        if (!parent) return false;
    }
    SetThemeResource(node, L"Background", ClearSurface);
    SetThemeResource(node, L"BorderBrush", ClearSurface);
    SetLiteral(node, L"BorderThickness", L"Microsoft.UI.Xaml.Thickness", L"0");
    if (rowFace) KeepNavigationRowClear(node);
    return true;
}

bool HideNavigationRule(const Node& node) {
    const bool rule = !wcscmp(node.type, L"Microsoft.UI.Xaml.Shapes.Rectangle") ||
        !wcscmp(node.type, L"Microsoft.UI.Xaml.Shapes.Line") ||
        !wcscmp(node.type, L"Microsoft.UI.Xaml.Controls.Border");
    if (!rule || !InSidebar(node)) return false;
    const Node* sidebar = &node;
    for (; sidebar && wcscmp(sidebar->name, L"MainSidebar"); sidebar = Find(sidebar->parent)) {
        if (wcsstr(sidebar->type, L"ScrollBar") || wcsstr(sidebar->type, L"TextBox") ||
            wcsstr(sidebar->type, L"AutoSuggestBox") || wcsstr(sidebar->type, L"Tracklist")) return false;
    }
    double width = 0, height = 0, shellWidth = 0, shellHeight = 0;
    Point2 origin{};
    if (!sidebar || !ReadSize(node.id, width, height) ||
        !((width >= 180 && height <= 2) || (width <= 2 && height >= 160)) ||
        !ReadSize(sidebar->id, shellWidth, shellHeight) || !ReadOrigin(node.id, sidebar->id, origin)) return false;
    const bool sidebarRule = origin.x < 335 && (origin.y > shellHeight - 62 || width <= 2);
    const bool transportRule = origin.y < 75 && width > shellWidth * .55;
    return (sidebarRule || transportRule) && SUCCEEDED(SetOpacityOf(node.id, 0.));
}

bool HideNavigationScrollTrack(const Node& node) {
    if (wcscmp(node.type, L"Microsoft.UI.Xaml.Controls.ScrollViewer") || !InSidebar(node)) return false;
    for (const auto* p = Find(node.parent); p; p = Find(p->parent)) {
        if (wcscmp(p->name, L"PaneContentGrid")) continue;
        return SUCCEEDED(SetLiteral(node, L"VerticalScrollBarVisibility",
            L"Microsoft.UI.Xaml.Controls.ScrollBarVisibility", L"Hidden"));
    }
    return false;
}

// The list of playlists has no bar of its own here, so it moves up into that space.
void LiftPlaylists(InstanceHandle page) {
    if (!page) return;
    for (auto& node : nodes) {
        if (!node.id || node.fullscreenHook || wcscmp(node.name, L"FixedGroupedGridSectionContent")) continue;
        const Node* parent = Find(node.parent);
        for (; parent && parent->id != page; parent = Find(parent->parent)) {}
        if (!parent) continue;
        node.fullscreenHook = true;
        Log(L"playlists-lifted", &node, SetLiteral(node, L"Margin", L"Microsoft.UI.Xaml.Thickness", L"0,-76,0,0"));
    }
}
thread_local InstanceHandle playlistsPage = 0;

// Apple turns the page of an album or a playlist dark when its cover is dark, and light when it is
// light. Here every page stays the plaster of the mode, so it is turned back whenever that happens.
enum : unsigned char { PageKept = 1, PageFollows = 2 };
thread_local InstanceHandle picturePage;       // the last page that follows its picture
bool PictureBehind() { return Find(picturePage) != nullptr; }
// Buttons, signs and writing of a page get their ink once more.
void InkPageAgain(InstanceHandle page) {
    for (auto& node : nodes) {
        if (!node.id || !(node.buttonStyled || node.glyphStyled || node.embedded || node.xmbStyled)) continue;
        const Node* parent = Find(node.parent);
        while (parent && parent->id != page) parent = Find(parent->parent);
        if (!parent) continue;
        node.buttonStyled = 0;
        node.glyphStyled = node.embedded = node.xmbStyled = false;
        node.shellPasses = 0;
    }
    ++treeChanges;
    if (!timer) timer = SetTimer(nullptr, 0, 16, Apply);
}
void KeepPageTone(InstanceHandle page, unsigned) {
    auto* node = Find(page);
    if (!node) return;
    if (node->pageTone == PageFollows) { InkPageAgain(page); return; }
    if (IsDark(page) == PagesDark()) return;
    node->pageTone = PageKept;
    Log(L"page-kept", node, SetThemeOf(page, PagesTheme()));
}
// An artist's page has its large picture behind the writing, so it stays as Apple wants it.
void FollowPicture(const Node& view) {
    auto* page = Find(view.parent);
    while (page && wcscmp(page->type, L"AMP.UI.Views.ContentPage")) page = Find(page->parent);
    if (!page || page->pageTone == PageFollows) return;
    const bool turned = page->pageTone == PageKept;
    page->pageTone = PageFollows;
    picturePage = page->id;
    Log(L"page-picture", page, turned ? SetThemeOf(page->id, PagesDark() ? ThemeLight : ThemeDark) : S_FALSE);
    InkPageAgain(page->id);
}
void WatchPageTheme(Node& node) {
    if (node.fullscreenHook) return;
    node.fullscreenHook = true;
    ComRef frame;
    HRESULT hr = GetInterface(node.id, FrameworkElement, &frame.value);
    auto* handler = SUCCEEDED(hr) ? new (std::nothrow) StudioClick(KeepPageTone, node.id, 0) : nullptr;
    if (SUCCEEDED(hr)) {
        INT64 token = 0;
        hr = !handler ? E_OUTOFMEMORY : Slot<HRESULT (STDMETHODCALLTYPE*)(IUnknown*, IUnknown*, INT64*)>(frame.value, 73)(frame.value, handler, &token);
    }
    if (handler) handler->Release();
    if (FAILED(hr)) Log(L"page-theme-watch", &node, hr);
    KeepPageTone(node.id, 0);
}
HRESULT PaintMiniBlank();
std::wstring ConcretePicture();
// Everything outside the player changes its plaster, in one step.
void SwitchPages() {
    PaintPages(StagePlaster());
    RestyleAppResources();
    CastPiecesFor(PagesPlaster());
    if (!xmb.ready) return;
    const HRESULT hr = SetThemeOf(xmb.root, PagesTheme());
    for (const auto own : {wall, library.surface, xmb.row}) if (Find(own)) SetThemeOf(own, PagesTheme());
    // New parts can arrive while this goes on, so it counts instead of walking the list.
    for (size_t i = 0, count = nodes.size(); i < count; ++i) {
        const auto& node = nodes[i];
        if (!node.id) continue;
        const bool window = !wcscmp(node.type, L"AMP.UI.Controls.PrimaryPage"), mini = !wcscmp(node.type, L"AMP.UI.Views.MiniPlayerView");
        if (window || !wcscmp(node.type, L"AMP.UI.Views.ContentPage")) {
            KeepPageTone(node.id, 0);
            if (node.pageTone != PageFollows) InkPageAgain(node.id);
        }
        if (mini || !wcscmp(node.type, L"Microsoft.UI.Xaml.Controls.ContentDialog")) SetThemeOf(node.id, PagesTheme());
        if (mini) { TintCaption(WindowOf(node.id)); PaintMiniBlank(); }
        if (window) InkWindowButtons(WindowOf(node.id));
        if (!wcscmp(node.name, L"StudioConcrete")) SetXaml(node, L"Background", ConcretePicture().c_str());
        if (!wcscmp(node.name, L"StudioSoftEdge")) SetXaml(node, L"Fill", SoftEdge().c_str());
        // The queue and the lyrics beside the page.
        if (!wcscmp(node.name, L"PaneRoot"))
            if (const Node* frame = Find(node.parent); frame && Find(frame->parent) && !wcscmp(Find(frame->parent)->name, L"ContentSplitView")) InkPageAgain(node.id);
    }
    InkWindowButtons(WindowOf(xmb.root));
    SetTimer(nullptr, 0, 3000, CheckPieces);
    Log((std::wstring(L"pages-") + Plasters[PagesPlaster()].id).c_str(), Find(xmb.root), hr);
}

void StyleXmbSurface(Node& node) {
    if (node.xmbStyled || !InSidebar(node) || IsXmbNode(node)) return;
    if (!wcscmp(node.type, L"AMP.UI.Views.ContentPage")) WatchPageTheme(node);
    // The shadow over a page, and the coloured sheet behind an album or playlist. An artist's
    // page keeps its large picture there.
    if (wcsstr(node.type, L"ArtistPageBackground")) {
        node.xmbStyled = true;
        FollowPicture(node);
        return;
    }
    const Node* holder = Find(node.parent);
    const bool sheet = holder && !wcscmp(holder->name, L"PageBackground");
    if (sheet || !wcscmp(node.name, L"ContentPageShadowGrid") || !wcscmp(node.name, L"ShadowElement")) {
        SetOpacityOf(node.id, 0.);
        node.xmbStyled = true;
        return;
    }
    // The queue and the lyrics stand on a slab of their own beside the page.
    if (!wcscmp(node.type, L"Microsoft.UI.Xaml.Controls.Border")) {
        const Node* pane = Find(node.parent);
        const Node* frame = pane && !wcscmp(pane->name, L"PaneRoot") ? Find(pane->parent) : nullptr;
        const Node* split = frame ? Find(frame->parent) : nullptr;
        if (split && !wcscmp(split->name, L"ContentSplitView")) {
            node.xmbStyled = node.embedded = true;
            SetThemeResource(node, L"BorderBrush", WallJoint);
            SetLiteral(node, L"BorderThickness", L"Microsoft.UI.Xaml.Thickness", L"1,0,0,0");
            Log(L"side-slab", &node, SetThemeResource(node, L"Background", PlasterFace));
            return;
        }
    }
    for (const auto* parent = &node; parent; parent = Find(parent->parent)) {
        if (wcscmp(parent->name, L"PageHeaderBar")) continue;
        // Clear the template layers individually, preserving filter and sort.
        ClearPaint(node, L"Background");
        ClearPaint(node, L"BorderBrush");
        ClearPaint(node, L"Fill");
        break;
    }
    const bool text = !wcscmp(node.type, L"Microsoft.UI.Xaml.Controls.TextBlock");
    if (text && xmb.selected == 4 && !NavigationItem(node)) {
        for (auto* parent = Find(node.parent); parent; parent = Find(parent->parent)) {
            if (wcscmp(parent->name, L"PageHeaderBar")) continue;
            if (ReadNodeText(node) != L"All Playlists") break;
            SetLiteral(*parent, L"Visibility", L"Microsoft.UI.Xaml.Visibility", L"Collapsed");
            for (; parent && wcscmp(parent->name, L"SingleSectionPageContent"); parent = Find(parent->parent)) {}
            LiftPlaylists(playlistsPage = parent ? parent->id : 0);
            break;
        }
    }
    if (!wcscmp(node.name, L"FixedGroupedGridSectionContent") && Find(playlistsPage)) LiftPlaylists(playlistsPage);
    if (text && !NavigationItem(node)) {
        node.xmbStyled = true;
        return;
    }
    if (!wcscmp(node.name, L"ContentGridViewWrapper")) {
        SetThemeResource(node, L"Background", ClearSurface);
        node.xmbStyled = true;
        return;
    }
    if (!wcscmp(node.type, L"Microsoft.UI.Xaml.Controls.ScrollViewer")) {
        for (const auto* parent = Find(node.parent); parent; parent = Find(parent->parent)) {
            if (!wcscmp(parent->name, L"ContentGridViewWrapper")) {
                SetLiteral(node, L"HorizontalScrollBarVisibility", L"Microsoft.UI.Xaml.Controls.ScrollBarVisibility", L"Auto");
                SetLiteral(node, L"HorizontalScrollMode", L"Microsoft.UI.Xaml.Controls.ScrollMode", L"Enabled");
                node.xmbStyled = true;
                return;
            }
            if (!wcscmp(parent->name, L"ContentFrame")) break;
        }
    }
    const bool surface = !wcscmp(node.type, L"Microsoft.UI.Xaml.Controls.Grid") ||
        !wcscmp(node.type, L"Microsoft.UI.Xaml.Controls.Border") ||
        !wcscmp(node.type, L"Microsoft.UI.Xaml.Controls.ScrollViewer") ||
        !wcscmp(node.type, L"Microsoft.UI.Xaml.Controls.Frame") ||
        wcsstr(node.type, L"ContentPage");
    if (!wcscmp(node.name, L"PageHeaderBar")) { node.xmbStyled = true; return; }
    if (node.id == library.surface || !wcscmp(node.name, L"LightDismissLayer")) return;
    double width = 0, height = 0, hostWidth = 0, hostHeight = 0;
    if (!xmb.host || !ReadSize(xmb.host, hostWidth, hostHeight) ||
        !ReadSize(node.id, width, height) || width < hostWidth * .78 || height < 28) return;
    if (!wcscmp(node.type, L"AMP.UI.Controls.BackDrop") && height <= 72) {
        SetOpacityOf(node.id, 0.);
        node.xmbStyled = true;
        return;
    }
    if (!surface && height > 100) { node.xmbStyled = true; return; }
    node.xmbStyled = true;
    // The ground of a song under the pointer, or of a chosen one, is the list's own and stays. Only the
    // stripe on every second song goes, which is fainter than all of those.
    if (Color veil{}; holder && wcsstr(holder->type, L"ListViewItemPresenter")) {
        if (ReadPaint(node.id, L"Background", veil) && veil.alpha < 12) ClearPaint(node, L"Background");
        return;
    }
    // Null backgrounds deliberately allow pointer input through template
    // overlays. Never turn those into transparent, hit-testable surfaces.
    ClearPaint(node, L"Background");
    ClearPaint(node, L"BorderBrush");
    ClearPaint(node, L"Fill");
    if (!wcscmp(node.name, L"ContentFrame"))
        SetXaml(node, L"ContentTransitions", LR"(<TransitionCollection xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"><NavigationThemeTransition><NavigationThemeTransition.DefaultNavigationTransitionInfo><SuppressNavigationTransitionInfo/></NavigationThemeTransition.DefaultNavigationTransitionInfo></NavigationThemeTransition></TransitionCollection>)");
}

// ---- The bar at the bottom -----------------------------------------------------------
// One slab of dark concrete, cast against boards, under everything that plays.
std::wstring ConcretePicture() {
    const auto& plaster = Plasters[PagesPlaster()];
    return std::wstring(LR"(<ImageBrush xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation" Stretch="None" AlignmentX="Left" AlignmentY="Top" ImageSource=")" PIECES) +
        (*plaster.tones ? std::wstring(plaster.id) + L"/" : L"") + L"bar.png\"/>";
}
void StyleTransport(const Node& bar) {
    SetThemeOf(bar.id, ThemeDark);
    SetThemeResource(bar, L"Background", ConcreteFace);
    SetThemeResource(bar, L"BorderBrush", ClearSurface);
    SetLiteral(bar, L"BorderThickness", L"Microsoft.UI.Xaml.Thickness", L"0");
    if (const auto* host = Find(bar.parent)) {
        SetLiteral(bar, L"VerticalAlignment", L"Microsoft.UI.Xaml.VerticalAlignment", L"Bottom");
        SetLiteral(bar, L"Height", L"Double", L"72");
        for (const auto& child : nodes)
            if (child.id && child.parent == host->id && wcsstr(child.type, L"BackDrop")) SetOpacityOf(child.id, 0.);
    }
    InstanceHandle slab = 0;
    HRESULT hr = Load((LR"(<Border xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
        xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml" x:Name="StudioConcrete" IsHitTestVisible="False"
        Grid.RowSpan="16" Grid.ColumnSpan="16"><Border.Background>)" + ConcretePicture() + L"</Border.Background></Border>").c_str(), &slab);
    if (SUCCEEDED(hr)) hr = AppendToPanel(bar.id, slab, true);
    Log(L"concrete-bar", &bar, hr);
}

bool InTransport(const Node& node) { return NodeZones(node) & ZoneTransport; }

// The ink of the pages is ash, or pale on dark walls: one brush, so nobody has to ask. What is dark
// in both modes gets the pale ink that never changes: the bar, and a page that follows its picture.
// Apple can also turn a page over for a moment before it is turned back.
const Node* PageOf(const Node& node) {
    const Node* page = &node;
    while (page && wcscmp(page->type, L"AMP.UI.Views.ContentPage")) page = Find(page->parent);
    return page;
}
bool OnDark(const Node& node) {
    const Node* page = PageOf(node);
    if (!page && PagesDark()) return InTransport(node);
    return (!page || page->pageTone == PageFollows) && IsDark(node.id);
}
bool OnPicture(const Node& node) {
    if (!Find(picturePage)) return false;
    const Node* page = PageOf(node);
    return page && page->pageTone == PageFollows && IsDark(node.id);
}
const wchar_t* PageInk(const Node& node, bool quiet) {
    return !OnDark(node) ? quiet ? DustInk : AshInk : !quiet ? PaleInk : OnPicture(node) ? PictureDustInk : PaleDustInk;
}
bool ReadInk(InstanceHandle id, Color& color) {
    const GUID solidBrush = {0xb3865c31,0x37c8,0x55c1,{0x8a,0x72,0xd4,0x1c,0x67,0x64,0x2e,0x2a}};
    ComRef text, brush, solid;
    return SUCCEEDED(GetInterface(id, TextBlockInterface, &text.value)) &&
        SUCCEEDED(Slot<HRESULT (STDMETHODCALLTYPE*)(IUnknown*, IUnknown**)>(text.value, 18)(text.value, &brush.value)) && brush.value &&
        SUCCEEDED(brush.As(solidBrush, solid)) &&
        SUCCEEDED(Slot<HRESULT (STDMETHODCALLTYPE*)(IUnknown*, Color*)>(solid.value, 6)(solid.value, &color));
}
// The small writing of an artist's page lies on the picture, so it is lighter than on concrete.
void InkPictureText(Node& node) {
    if (node.glyphStyled || wcscmp(node.type, L"Microsoft.UI.Xaml.Controls.TextBlock") || !OnPicture(node)) return;
    Color color{};
    if (ReadInk(node.id, color) && ((color.red == 0xA9 && color.green == 0xA8 && color.blue == 0xA4) || (color.red == 0xBD && color.green == 0xBC && color.blue == 0xB8)))
        node.glyphStyled = SUCCEEDED(SetThemeResource(node, L"Foreground", PictureDustInk));
}
// Apple keeps a space for the picture that is half as high as the page is wide, with the name at
// its lower end. Without the sidebar that is more than the window shows, and the name would lie
// behind the bar. So the space ends early enough for the name and the first line below it.
void FitPicture(InstanceHandle header, unsigned) {
    const Node* node = Find(header);
    const Node* page = node ? PageOf(*node) : nullptr;
    double width = 0., height = 0.;
    if (!page || !ReadSize(page->id, width, height) || height < 1.) return;
    for (const auto& space : nodes) {
        if (!space.id || space.parent != header || !wcsstr(space.type, L".AspectRatioGrid")) continue;
        ComRef frame;
        if (SUCCEEDED(GetInterface(space.id, FrameworkElement, &frame.value)))
            Slot<HRESULT (STDMETHODCALLTYPE*)(IUnknown*, double)>(frame.value, 26)(frame.value, height > 500. ? height - PageStrip - 98. : 350.);
        break;
    }
}
HRESULT KeepPictureFitting(const Node& header) {
    const Node* page = PageOf(header);
    ComRef frame;
    HRESULT hr = page ? GetInterface(page->id, FrameworkElement, &frame.value) : E_PENDING;
    if (FAILED(hr)) return hr;
    FitPicture(header.id, 0);
    auto* handler = new (std::nothrow) StudioClick(FitPicture, header.id, 0);
    INT64 token = 0;
    hr = !handler ? E_OUTOFMEMORY : Slot<HRESULT (STDMETHODCALLTYPE*)(IUnknown*, IUnknown*, INT64*)>(frame.value, 67)(frame.value, handler, &token);
    if (handler) handler->Release();
    return hr;
}
// The picture can be white where the first lines come into view. A shade moves with them: it
// starts under the title, is darkest behind the songs and ends below them.
void ShadePicture(Node& node) {
    if (node.embedded || wcscmp(node.name, L"ArtistDetailHeaderContent") || !OnPicture(node)) return;
    node.embedded = true;
    for (const auto& child : nodes) if (child.id && child.parent == node.id && !wcscmp(child.name, L"StudioPictureShade")) return;
    InstanceHandle shade = 0;
    HRESULT hr = Load(LR"(<Canvas xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
        xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml" x:Name="StudioPictureShade" IsHitTestVisible="False"
        Height="0" VerticalAlignment="Bottom" Grid.RowSpan="16" Grid.ColumnSpan="16">
        <Rectangle Canvas.Top="-530" Width="8000" Height="980"><Rectangle.Fill><LinearGradientBrush StartPoint="0,0" EndPoint="0,1">
          <GradientStop Offset="0" Color="#00151617"/><GradientStop Offset=".2" Color="#2E151617"/><GradientStop Offset=".385" Color="#82151617"/>
          <GradientStop Offset=".557" Color="#99151617"/><GradientStop Offset=".812" Color="#99151617"/><GradientStop Offset=".91" Color="#40151617"/>
          <GradientStop Offset="1" Color="#00151617"/></LinearGradientBrush></Rectangle.Fill></Rectangle></Canvas>)", &shade);
    if (SUCCEEDED(hr)) hr = AppendToPanel(node.id, shade, true);
    Log(L"picture-shade", &node, hr);
    Log(L"picture-fits", &node, KeepPictureFitting(node));
}
bool InMini(const Node& node) { return NodeZones(node) & ZoneMini; }
const wchar_t* InkFor(const Node& node) {
    return InFullscreen(node) ? StageInk : InTransport(node) ? PaleInk : InMini(node) ? AshInk : PageInk(node);
}

// Straight lines and a square block instead of round tracks and knobs.
void StyleSlider(Node& node) {
    if (node.xmbStyled || (wcscmp(node.type, L"Microsoft.UI.Xaml.Controls.Slider") && !wcsstr(node.type, L".SoundEnhanceSlider"))) return;
    const Node* flyout = nullptr;
    for (const auto* parent = Find(node.parent); parent; parent = Find(parent->parent))
        if (wcsstr(parent->type, L"FlyoutPresenter")) { flyout = parent; break; }
    const bool player = InFullscreen(node);
    if (!flyout && !player && !InSidebar(node) && !InMini(node)) return;
    node.xmbStyled = true;
    const bool dark = !player && OnDark(node);
    SetThemeResource(node, L"Background", player ? StageTrack : dark ? SOLID(L"#40F2F1EE") : PageTrack);
    SetThemeResource(node, L"Foreground", player ? StageInk : dark ? PaleInk : AshInk);
    const HRESULT shaped = SetThemeResource(node, L"Template", LR"(<ControlTemplate xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
        xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml" TargetType="Slider">
      <Grid x:Name="SliderContainer" Background="Transparent" Control.IsTemplateFocusTarget="True">
        <VisualStateManager.VisualStateGroups><VisualStateGroup x:Name="CommonStates">
          <VisualState x:Name="Normal"/><VisualState x:Name="PointerOver"/><VisualState x:Name="Pressed"/>
          <VisualState x:Name="Disabled"><VisualState.Setters><Setter Target="SliderContainer.Opacity" Value=".4"/></VisualState.Setters></VisualState>
        </VisualStateGroup></VisualStateManager.VisualStateGroups>
        <Grid x:Name="HorizontalTemplate" MinHeight="14">
          <Grid.ColumnDefinitions><ColumnDefinition Width="Auto"/><ColumnDefinition Width="Auto"/><ColumnDefinition Width="*"/></Grid.ColumnDefinitions>
          <Rectangle x:Name="HorizontalTrackRect" Grid.ColumnSpan="3" Height="3" VerticalAlignment="Center" Fill="{TemplateBinding Background}"/>
          <Rectangle x:Name="HorizontalDecreaseRect" Height="3" VerticalAlignment="Center" Fill="{TemplateBinding Foreground}"/>
          <TickBar x:Name="BottomTickBar" Grid.ColumnSpan="3" Height="4" VerticalAlignment="Bottom" Fill="{TemplateBinding Foreground}" Visibility="Collapsed"/>
          <Thumb x:Name="HorizontalThumb" Grid.Column="1" Width="6" Height="14" VerticalAlignment="Center" Foreground="{TemplateBinding Foreground}"
            AutomationProperties.AccessibilityView="Raw"><Thumb.Template><ControlTemplate TargetType="Thumb"><Border Background="{TemplateBinding Foreground}"/></ControlTemplate></Thumb.Template></Thumb>
        </Grid>
        <Grid x:Name="VerticalTemplate" MinWidth="14" Visibility="Collapsed">
          <Grid.RowDefinitions><RowDefinition Height="*"/><RowDefinition Height="Auto"/><RowDefinition Height="Auto"/></Grid.RowDefinitions>
          <Rectangle x:Name="VerticalTrackRect" Grid.RowSpan="3" Width="3" HorizontalAlignment="Center" Fill="{TemplateBinding Background}"/>
          <Rectangle x:Name="VerticalDecreaseRect" Grid.Row="2" Width="3" HorizontalAlignment="Center" Fill="{TemplateBinding Foreground}"/>
          <Thumb x:Name="VerticalThumb" Grid.Row="1" Width="14" Height="6" HorizontalAlignment="Center" Foreground="{TemplateBinding Foreground}"
            AutomationProperties.AccessibilityView="Raw"><Thumb.Template><ControlTemplate TargetType="Thumb"><Border Background="{TemplateBinding Foreground}"/></ControlTemplate></Thumb.Template></Thumb>
        </Grid>
      </Grid></ControlTemplate>)");
    if (flyout) {
        SetThemeResource(*flyout, L"Background", dark ? ConcreteFace : MenuFace);
        SetThemeResource(*flyout, L"BorderBrush", dark ? ConcreteEdge : MenuEdge);
        SetLiteral(*flyout, L"CornerRadius", L"Microsoft.UI.Xaml.CornerRadius", L"0");
    }
    Log(L"slab-slider", &node, shaped);
}

// Apple's own seek bars keep their template. Their two bars become one straight line.
void StyleSeekLine(Node& node) {
    if (node.xmbStyled || wcscmp(node.type, L"Microsoft.UI.Xaml.Shapes.Rectangle") || wcsncmp(node.name, L"Horizontal", 10)) return;
    const bool done = !wcscmp(node.name, L"HorizontalDecreaseRect");
    if (!done && wcscmp(node.name, L"HorizontalTrackRect")) return;
    const Node* seek = Find(node.parent);
    for (int depth = 0; seek && depth < 5 && !wcsstr(seek->type, L"ScrubberControl"); ++depth) seek = Find(seek->parent);
    if (!seek || !wcsstr(seek->type, L"ScrubberControl")) return;
    node.xmbStyled = true;
    const bool player = InFullscreen(node), mini = InMini(node);
    SetLiteral(node, L"RadiusX", L"Double", L"0");
    SetLiteral(node, L"RadiusY", L"Double", L"0");
    if (player) SetLiteral(node, L"Height", L"Double", L"4");
    SetThemeResource(node, L"Fill", done ? player ? StageInk : mini ? AshInk : PaleInk :
        player ? StageTrack : mini ? MiniTrack : SOLID(L"#4DF2F1EE"));
    Log(L"seek-line", &node);
}

bool IsPlayButton(const Node& button) {
    return wcsstr(button.type, L"AppBarButton") &&
        PropertyText(button.id, L"AutomationProperties.AutomationId") == L"TransportControl_PlayPauseStop";
}

void StyleButton(Node& button) {
    if (button.buttonStyled || !wcsstr(button.type, L"Button") || (!InFullscreen(button) && !InSidebar(button) && !InMini(button)) ||
        IsXmbNode(button) || !wcsncmp(button.name, L"Studio", 6) || !wcscmp(button.name, L"ExpanderHeader")) return;
    if (wcsstr(button.type, L"CutoutButton")) {
        // Play at the top of an album or playlist: one solid block of ash.
        button.buttonStyled = 3;
        const bool dark = OnDark(button);
        SetThemeResource(button, L"Foreground", dark ? CoalInk : BlockInk);
        SetThemeResource(button, L"BorderBrush", ClearSurface);
        SetLiteral(button, L"CornerRadius", L"Microsoft.UI.Xaml.CornerRadius", L"0");
        Log(L"page-play", &button, SetThemeResource(button, L"Background", dark ? PaleInk : AshInk));
        return;
    }
    for (const auto* parent = Find(button.parent); parent; parent = Find(parent->parent))
        if (!wcscmp(parent->type, L"Microsoft.UI.Xaml.Controls.Slider")) return;
    if (FAILED(SetThemeResource(button, L"Background", ClearSurface))) return;
    button.buttonStyled = 1;
    SetThemeResource(button, L"BorderBrush", ClearSurface);
    SetLiteral(button, L"BorderThickness", L"Microsoft.UI.Xaml.Thickness", L"0");
    SetLiteral(button, L"CornerRadius", L"Microsoft.UI.Xaml.CornerRadius", L"0");
    SetThemeResource(button, L"Foreground", InkFor(button));
    if (Node* row = Find(button.parent)) {
        // Share and "more" of an artist lie on the bare picture: a plate of concrete holds them.
        const Node* header = Find(row->parent);
        if (header && !wcscmp(header->name, L"ArtistDetailHeaderContent") && OnPicture(button)) SetThemeResource(*row, L"Background", ConcreteFace);
    }
    if (!wcscmp(button.type, L"Microsoft.UI.Xaml.Controls.Button") && wcsncmp(button.name, L"PART_", 5)) {
        // Buttons in the settings are words, so they get an outline to be seen as buttons.
        const Node* row = Find(button.parent);
        for (int depth = 0; row && depth < 12 && !wcsstr(row->type, L"SettingContainerView"); ++depth) row = Find(row->parent);
        if (row && wcsstr(row->type, L"SettingContainerView")) {
            button.buttonStyled = 4;
            SetThemeResource(button, L"BorderBrush", InkFor(button));
            SetLiteral(button, L"BorderThickness", L"Microsoft.UI.Xaml.Thickness", L"1");
        }
    }
    if (IsPlayButton(button)) {
        // The one solid block: a slab of ink with the sign left open in it.
        button.buttonStyled = 2;
        SetThemeResource(button, L"BorderBrush", InFullscreen(button) ? StageSign : InMini(button) ? BlockInk : CoalInk);
        SetLiteral(button, L"Width", L"Double", L"52");
        Log(L"play-slab", &button, SetXaml(button, L"Template", LR"(<ControlTemplate xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
            xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml" TargetType="AppBarButton">
          <Grid x:Name="Face" Background="{TemplateBinding Foreground}" Height="40">
            <VisualStateManager.VisualStateGroups><VisualStateGroup x:Name="CommonStates">
              <VisualState x:Name="Normal"/>
              <VisualState x:Name="PointerOver"><VisualState.Setters><Setter Target="Face.Opacity" Value=".86"/></VisualState.Setters></VisualState>
              <VisualState x:Name="Pressed"><VisualState.Setters><Setter Target="Face.Opacity" Value=".7"/></VisualState.Setters></VisualState>
              <VisualState x:Name="Disabled"><VisualState.Setters><Setter Target="Face.Opacity" Value=".3"/></VisualState.Setters></VisualState>
            </VisualStateGroup></VisualStateManager.VisualStateGroups>
            <Viewbox Height="17" HorizontalAlignment="Center" VerticalAlignment="Center">
              <ContentPresenter x:Name="Content" Content="{TemplateBinding Icon}" Foreground="{TemplateBinding BorderBrush}"/>
            </Viewbox>
          </Grid></ControlTemplate>)"));
        return;
    }
    if (wcscmp(button.type, L"Microsoft.UI.Xaml.Controls.Primitives.ToggleButton")) return;
    // WinUI paints a checked button in the Windows colour. Ours gets a thick stroke below its
    // sign instead. Shuffle has a dot of its own there.
    std::wstring look = LR"(<ControlTemplate xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
        xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml" TargetType="ToggleButton">
      <Grid Background="Transparent">
        <VisualStateManager.VisualStateGroups><VisualStateGroup x:Name="CommonStates">)";
    for (const wchar_t* set : {L"", L"Checked", L"Indeterminate"})
        for (const wchar_t* state : {L"", L"PointerOver", L"Pressed", L"Disabled"}) {
            const std::wstring name = std::wstring(set) + (*set || *state ? state : L"Normal");
            look += L"<VisualState x:Name=\"" + name + L"\"><VisualState.Setters>";
            if (*set) look += L"<Setter Target=\"Mark.Opacity\" Value=\"1\"/>";
            if (*state) look += !wcscmp(state, L"Disabled") ? L"<Setter Target=\"Glyph.Opacity\" Value=\".4\"/>" :
                !wcscmp(state, L"Pressed") ? L"<Setter Target=\"Tint.Opacity\" Value=\".24\"/>" : L"<Setter Target=\"Tint.Opacity\" Value=\".12\"/>";
            look += L"</VisualState.Setters></VisualState>";
        }
    look += LR"(</VisualStateGroup></VisualStateManager.VisualStateGroups>
        <Border x:Name="Tint" Background="{TemplateBinding Foreground}" Opacity="0"/>
        <ContentPresenter x:Name="Glyph" Content="{TemplateBinding Content}" ContentTemplate="{TemplateBinding ContentTemplate}"
          Padding="{TemplateBinding Padding}" Foreground="{TemplateBinding Foreground}" HorizontalContentAlignment="Center" VerticalContentAlignment="Center"/>
        <Rectangle x:Name="Mark" Width=")" + std::wstring(wcscmp(button.name, L"ShuffleButton") ? L"22" : L"0") + LR"(" Height="3" VerticalAlignment="Bottom" Fill="{TemplateBinding Foreground}" Opacity="0"/>
      </Grid></ControlTemplate>)";
    Log(L"toggle-sign", &button, SetXaml(button, L"Template", look.c_str()));
}

// Switches: a square bolt in a square slot.
void SquareSwitch(Node& node) {
    if (node.glyphStyled) return;
    const bool bolt = !wcscmp(node.name, L"SwitchKnobOn");
    if (!bolt && wcscmp(node.name, L"SwitchKnobOff") && wcscmp(node.name, L"SwitchKnobBounds") && wcscmp(node.name, L"OuterBorder")) return;
    node.glyphStyled = true;
    if (bolt) { SetLiteral(node, L"CornerRadius", L"Microsoft.UI.Xaml.CornerRadius", L"0"); return; }
    if (wcscmp(node.type, L"Microsoft.UI.Xaml.Shapes.Rectangle")) return;
    SetLiteral(node, L"RadiusX", L"Double", L"0");
    SetLiteral(node, L"RadiusY", L"Double", L"0");
}

// Apple's code writes its own colours into the words of the playing song whenever the song
// changes, now and then those of the other theme: a dark artist on the dark bar. These words
// have an owner who puts the right ink back in the same moment.
const wchar_t* const KeptInks[] = {PaleInk, PaleDustInk, StageInk, StageDust, AshInk, DustInk};
void RestoreInk(InstanceHandle id, unsigned ink) {
    thread_local bool busy = false;
    const auto* node = Find(id);
    if (busy || !node) return;
    ComRef block, brush, painted;
    if (FAILED(GetInterface(id, TextBlockInterface, &block.value)) ||
        FAILED(Slot<GetObject>(block.value, 18)(block.value, &brush.value))) return;
    if (brush.value && SUCCEEDED(brush.As(__uuidof(IUnknown), painted)) && painted.value == SharedObject(KeptInks[ink])) return;
    busy = true;
    const HRESULT hr = SetThemeResource(*node, L"Foreground", KeptInks[ink]);
    busy = false;
    Log(L"ink-restored", node, hr);
}
HRESULT WatchInk(InstanceHandle text, void (*action)(InstanceHandle, unsigned), unsigned number) {
    const GUID statics = {0x3187104b,0x65c2,0x5e53,{0xb8,0x89,0xc8,0x27,0x2b,0x13,0x14,0xcd}};
    const GUID dependency = {0xe7beaee7,0x160e,0x50f7,{0x87,0x89,0xd6,0x34,0x63,0xf9,0x79,0xfa}};
    ComRef factory, property, object;
    HRESULT hr = RuntimeFactory(L"Microsoft.UI.Xaml.Controls.TextBlock", statics, factory);
    if (SUCCEEDED(hr)) hr = Slot<GetObject>(factory.value, 12)(factory.value, &property.value);
    if (SUCCEEDED(hr)) hr = GetInterface(text, dependency, &object.value);
    if (FAILED(hr)) return hr;
    auto* handler = new (std::nothrow) StudioClick(action, text, number);
    INT64 token = 0;
    hr = !handler ? E_OUTOFMEMORY : Slot<HRESULT (STDMETHODCALLTYPE*)(IUnknown*, IUnknown*, IUnknown*, INT64*)>(object.value, 11)(object.value, property.value, handler, &token);
    if (handler) handler->Release();
    return hr;
}
void KeepInk(Node& node, const wchar_t* ink) {
    HRESULT hr = SetThemeResource(node, L"Foreground", ink);
    unsigned index = 0;
    while (index < ARRAYSIZE(KeptInks) && KeptInks[index] != ink) ++index;
    if (SUCCEEDED(hr) && index == ARRAYSIZE(KeptInks)) hr = E_INVALIDARG;
    if (SUCCEEDED(hr)) hr = WatchInk(node.id, RestoreInk, index);
    Log(L"ink-kept", &node, hr);
}
// The app writes white on many of its cards, also on yellow ones. A shade at the foot of the
// picture keeps that readable. Cards are used again while a page scrolls, so it follows the ink.
constexpr wchar_t CardShade[] = LR"(<LinearGradientBrush xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation" StartPoint="0,0" EndPoint="0,1">
    <GradientStop Offset=".48" Color="#00151617"/><GradientStop Offset=".62" Color="#3D151617"/><GradientStop Offset=".78" Color="#99151617"/>
    <GradientStop Offset="1" Color="#B3151617"/></LinearGradientBrush>)";
void ShadeCard(InstanceHandle words, unsigned) {
    const Node* card = Find(words);
    while (card && wcscmp(card->name, L"BottomContent") && wcscmp(card->name, L"SearchLandingBrickLockup")) card = Find(card->parent);
    if (card && !wcscmp(card->name, L"BottomContent")) card = Find(card->parent);
    const Node* frame = nullptr;       // Apple's thin frame lies right on the picture
    if (card) for (const auto& node : nodes)
        if (node.id && node.parent == card->id && !wcscmp(node.type, L"Microsoft.UI.Xaml.Controls.Border") && (!frame || node.index < frame->index)) frame = &node;
    Color ink{};
    if (frame && ReadInk(words, ink))
        SetThemeResource(*frame, L"Background", ink.red > 0xB0 && ink.green > 0xB0 && ink.blue > 0xB0 ? CardShade : ClearSurface);
}
void WatchCard(Node& node) {
    if (node.glyphStyled || wcscmp(node.type, L"Microsoft.UI.Xaml.Controls.TextBlock")) return;
    const Node* parent = Find(node.parent);
    bool card = parent && !wcscmp(parent->name, L"SearchLandingBrickLockup");
    if (!card && !wcscmp(node.name, L"HeadlineTextBlock"))
        for (int depth = 0; parent && depth < 6 && !card; ++depth, parent = Find(parent->parent)) card = !wcscmp(parent->name, L"BottomContent");
    if (!card) return;
    node.glyphStyled = true;
    ShadeCard(node.id, 0);
    if (node.cardWatched) return;
    node.cardWatched = true;
    if (const HRESULT hr = WatchInk(node.id, ShadeCard, 0); FAILED(hr)) Log(L"card-shade", &node, hr);
}
// Apple fades the small line under the name of an album a little more. On plaster it needs all its ink.
void FirmSmallLine(Node& node) {
    if (node.glyphStyled || wcscmp(node.type, L"Microsoft.UI.Xaml.Controls.TextBlock")) return;
    const Node* parent = Find(node.parent);
    for (int depth = 0; parent && depth < 7 && !wcsstr(parent->name, L"ContainerDetailHeaderLockup"); ++depth) parent = Find(parent->parent);
    if (!parent || !wcsstr(parent->name, L"ContainerDetailHeaderLockup")) return;
    node.glyphStyled = true;
    ComRef text;
    double opacity = 1.;
    if (SUCCEEDED(GetInterface(node.id, ElementInterface, &text.value)) &&
        SUCCEEDED(Slot<HRESULT (STDMETHODCALLTYPE*)(IUnknown*, double*)>(text.value, SlotOpacity - 1)(text.value, &opacity)) && opacity > .8 && opacity < 1.)
        SetOpacityOf(node.id, 1.);
}
// The song in the bar and in the mini player: its name loud, artist and times quiet.
void StyleSongText(Node& node, const wchar_t* loud, const wchar_t* quiet) {
    if (node.playerStyled || wcscmp(node.type, L"Microsoft.UI.Xaml.Controls.TextBlock")) return;
    bool title = false;
    if (!wcscmp(node.name, L"ScrollingText")) {
        const Node* tape = Find(node.parent);
        for (int depth = 0; tape && depth < 8 && !wcsstr(tape->type, L"TickerTapeControl"); ++depth) tape = Find(tape->parent);
        if (!tape) return;
        title = !wcscmp(tape->name, L"TrackTitleTickerTape");
        if (!title && wcscmp(tape->name, L"ArtistTitleTickerTape")) return;
    } else if (!wcscmp(node.name, L"AudioBadgeLabel")) title = true;        // already made fainter by Apple
    else if (wcscmp(node.name, L"CurrentTime") && wcscmp(node.name, L"Duration")) return;
    node.playerStyled = true;
    KeepInk(node, title ? loud : quiet);
}

struct Corners { double left, top, right, bottom; };
bool CornersOf(InstanceHandle id, ComRef& element, Corners& corners) {
    const GUID grid = {0xc4496219,0x9014,0x58a1,{0xb4,0xad,0xc5,0x04,0x49,0x13,0xa5,0xbb}};
    if (FAILED(GetInterface(id, grid, &element.value)) && FAILED(GetInterface(id, BorderInterface, &element.value))) return false;
    return SUCCEEDED(Slot<HRESULT (STDMETHODCALLTYPE*)(IUnknown*, Corners*)>(element.value, 14)(element.value, &corners));
}
HRESULT PutCorners(const ComRef& element, double radius) {
    return Slot<HRESULT (STDMETHODCALLTYPE*)(IUnknown*, Corners)>(element.value, 15)(element.value, Corners{radius, radius, radius, radius});
}
// Square corners also where the new sizes don't reach: the coloured cards of the search page round theirs
// by themselves, and a page that was open before the theme came still has Apple's. Portraits stay round.
void SquareCard(Node& node) {
    if (node.glyphStyled || (wcscmp(node.type, L"Microsoft.UI.Xaml.Controls.Border") && !wcsstr(node.type, L"Grid"))) return;
    ComRef element;
    Corners corners{};
    if (!CornersOf(node.id, element, corners)) return;
    const Node* card = &node;
    for (int depth = 0; card && depth < 4 && wcscmp(card->name, L"SearchLandingBrickLockup"); ++depth) card = Find(card->parent);
    const bool search = card && !wcscmp(card->name, L"SearchLandingBrickLockup");
    if (search) node.glyphStyled = true;
    if (search || (corners.left >= 1. && corners.left <= 16.) || (corners.right >= 1. && corners.right <= 16.)) PutCorners(element, 0.);
}
// A moving cover can begin with a black line, one pixel wide. Apple lets the film reach a quarter of a pixel past
// the picture to hide it, which isn't enough at every size. Here it is a whole pixel, and a corner far too small
// to see makes the picture cut off what is over.
void TrimFilm(const Node& node) {
    if (wcscmp(node.name, L"MotionArtworkPlayer")) return;
    const Node* picture = Find(node.parent);
    ComRef element;
    Corners corners{};
    if (!picture || !CornersOf(picture->id, element, corners)) return;
    HRESULT result = corners.left < .01 ? PutCorners(element, .01) : S_OK;
    if (SUCCEEDED(result)) result = SetLiteral(node, L"Margin", L"Microsoft.UI.Xaml.Thickness", L"-1");
    if (FAILED(result)) Log(L"trim-film", &node, result);
}

void ClearButtonFace(Node& node) {
    if (node.xmbStyled) return;
    if (wcscmp(node.type, L"Microsoft.UI.Xaml.Controls.ContentPresenter") && wcscmp(node.type, L"Microsoft.UI.Xaml.Controls.Grid") &&
        wcscmp(node.type, L"Microsoft.UI.Xaml.Controls.Border")) return;
    const Node* parent = Find(node.parent);
    for (unsigned depth = 0; parent && depth < 3; ++depth, parent = Find(parent->parent)) {
        if (parent->buttonStyled == 2) { node.xmbStyled = true; return; }
        if (!parent->buttonStyled) continue;
        node.xmbStyled = true;
        if (parent->buttonStyled == 3) {
            if (depth == 0) SetThemeResource(node, L"Background", PageInk(node));
            return;
        }
        ClearPaint(node, L"Background");
        if (parent->buttonStyled != 4) ClearPaint(node, L"BorderBrush");
        return;
    }
}

void StyleGlyph(Node& node) {
    if (node.glyphStyled) return;
    const bool text = !wcscmp(node.type, L"Microsoft.UI.Xaml.Controls.TextBlock");
    const bool icon = wcsstr(node.type, L"Icon") && !wcsstr(node.type, L"IconSource");
    const bool shape = !wcscmp(node.type, L"Microsoft.UI.Xaml.Shapes.Path");
    if (!(text || icon || shape) || (!InSidebar(node) && !InFullscreen(node) && !InMini(node))) return;
    // Leave the seek track and the song's cover to their templates.
    const Node* button = Find(node.parent);
    for (; button; button = Find(button->parent)) {
        if (!wcscmp(button->type, L"Microsoft.UI.Xaml.Controls.Frame") || !wcscmp(button->type, L"Microsoft.UI.Xaml.Controls.Slider")) return;
        if (wcsstr(button->type, L"Button")) break;
    }
    if (!button || !button->buttonStyled) return;
    // A toggle's template owns its colour, and Apple lights the repeat sign itself.
    if (!wcscmp(button->type, L"Microsoft.UI.Xaml.Controls.Primitives.ToggleButton") || !wcscmp(button->name, L"RepeatButton")) return;
    if (shape) {
        double width = 0, height = 0;
        if (!ReadSize(node.id, width, height) || width > 24 || height > 24) return;
    }
    if (text && button->buttonStyled != 3) {
        const auto label = ReadNodeText(node);
        // Apple's signs sit in the private areas of its font: one unit, or a pair for the high ones.
        if (label.empty() || !std::all_of(label.begin(), label.end(), [](wchar_t c) {
            return (c >= 0xE000 && c <= 0xF8FF) || (c >= 0xDB80 && c <= 0xDFFF) || c == 0xFFFC; })) return;
    }
    const wchar_t* ink = button->buttonStyled == 3 ? OnDark(node) ? CoalInk : BlockInk : button->buttonStyled != 2 ? InkFor(node) : InFullscreen(node) ? StageSign : InMini(node) ? BlockInk : CoalInk;
    if (SUCCEEDED(SetThemeResource(node, shape ? L"Fill" : L"Foreground", ink))) node.glyphStyled = true;
}

// The small E beside an explicit song is written in the ink of its title.
void StyleExplicitSign(Node& node) {
    if (node.glyphStyled || wcscmp(node.type, L"Microsoft.UI.Xaml.Controls.FontIcon")) return;
    for (const auto& title : nodes) {
        if (!title.id || title.parent != node.parent || wcscmp(title.name, L"TrackTitleTickerTape")) continue;
        node.glyphStyled = SUCCEEDED(SetThemeResource(node, L"Foreground", InFullscreen(node) ? StageInk : AshInk));
        return;
    }
}

// The upper half of a question lies in a part without a name, and the framework paints it white whatever the resources say.
void StyleQuestion(Node& node) {
    if (node.xmbStyled || wcscmp(node.type, L"Microsoft.UI.Xaml.Controls.Grid")) return;
    const Node* inside = Find(node.parent);
    if (!inside || wcscmp(inside->type, L"Microsoft.UI.Xaml.Controls.ScrollContentPresenter")) return;
    for (int depth = 0; inside && depth < 5 && wcscmp(inside->name, L"ContentScrollViewer"); ++depth) inside = Find(inside->parent);
    const Node* space = inside ? Find(inside->parent) : nullptr;
    if (!space || wcscmp(space->name, L"DialogSpace")) return;
    node.xmbStyled = true;
    Log(L"question-face", &node, SetThemeResource(node, L"Background", QuestionFace));
}
// Menus are slabs too: plaster over the white pages, concrete over the bar and over dark pages.
void StylePopup(Node& node) {
    StyleQuestion(node);
    if (!node.xmbStyled && !wcscmp(node.type, L"Microsoft.UI.Xaml.Controls.Border")) {
        // Some of Apple's small panels round the plate inside them as well.
        const Node* panel = Find(node.parent);
        if (!panel || wcscmp(panel->type, L"Microsoft.UI.Xaml.Controls.FlyoutPresenter")) return;
        node.xmbStyled = true;
        SetLiteral(node, L"CornerRadius", L"Microsoft.UI.Xaml.CornerRadius", L"0");
        return;
    }
    if (node.xmbStyled || !(wcsstr(node.type, L"MenuFlyoutPresenter") || wcsstr(node.type, L"FlyoutPresenter") ||
        !wcscmp(node.type, L"Microsoft.UI.Xaml.Controls.ToolTip"))) return;
    node.xmbStyled = true;
    const bool dark = IsDark(node.id);
    SetThemeResource(node, L"Background", dark ? ConcreteFace : MenuFace);
    SetThemeResource(node, L"BorderBrush", dark ? ConcreteEdge : MenuEdge);
    SetLiteral(node, L"CornerRadius", L"Microsoft.UI.Xaml.CornerRadius", L"0");
}

// Apple's code gives the words in a list of songs the colours of the dark theme, whatever
// the page itself is. The name of the song is ash, everything beside it is dust.
void StyleTrackText(Node& node) {
    if (node.glyphStyled || wcscmp(node.type, L"Microsoft.UI.Xaml.Controls.TextBlock") || !InTracklist(node)) return;
    const Node* parent = Find(node.parent);
    if (!parent || wcsstr(parent->type, L"Icon")) return;
    bool name = false, head = false;
    for (const Node* p = parent; p; p = Find(p->parent)) {
        if (wcsstr(p->type, L"Button")) return;
        if (!wcscmp(p->type, L"AMP.UI.Views.TracklistGrid")) { head = !wcscmp(p->name, L"ColumnsTracklistGrid"); break; }
        if (wcsstr(p->type, L"InlineEditGrid") || wcsstr(p->type, L"FirstColumnAdjustableGrid")) name = true;
    }
    if (SUCCEEDED(SetThemeResource(node, L"Foreground", PageInk(node, !name || head)))) node.glyphStyled = true;
}
