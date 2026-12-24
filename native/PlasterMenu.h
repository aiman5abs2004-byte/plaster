// ---- The menu with the theme, its stages and the colours -----------------------------------
// The sign at the end of the words opens it, and so does the button in the player. It is a flyout, so a
// click beside it, Escape and a controller's B close it; it stays open while somebody tries one colour
// after another. Its brushes are shared ones and turn with everything else.
struct MenuInks { const wchar_t *face, *edge, *ink, *dust, *block; };
// The items themselves are held: the diagnostics service forgets what is not on screen, and that is every closed menu.
struct PlasterMenu { MenuInks inks{}; ComRef themes[ARRAYSIZE(Themes)], row, stages[ARRAYSIZE(Stages)], colours[ARRAYSIZE(Plasters)]; };
thread_local PlasterMenu plasterMenus[2];      // of the pages, of the player
constexpr GUID ControlInterface = {0x857d6e8a,0xd45a,0x5c69,{0xa9,0x9c,0xbf,0x6a,0x5c,0x54,0xfb,0x38}};

// Two halves of one disc, drawn in a field of 18. The row of words has it cast in plaster.
constexpr wchar_t ColourShape[] = L"M 9,1 A 8,8 0 1 1 9,17 A 8,8 0 0 1 9,1 Z M 9,3 V 15 A 6,6 0 0 0 9,3 Z";

std::wstring PlasterFlyout(const wchar_t* place) {
    const auto item = [](const std::wstring& name, const wchar_t* label, const std::wstring& sample) {
        return L"<Button x:Name=\"" + name + LR"(" Width="150" Height="38" Padding="0" CornerRadius="0" BorderThickness="0" Background="Transparent" AutomationProperties.Name=")" +
            label + L"\">" + SlabButtonTemplate + LR"(<StackPanel Orientation="Horizontal" Spacing="10" Width="126">)" + sample +
            L"<TextBlock VerticalAlignment=\"Center\" FontSize=\"14\" TextLineBounds=\"Tight\" FontFamily=\"" + PlainFont + L"\" Text=\"" + label + L"\"/></StackPanel></Button>";
    };
    const auto title = [](const wchar_t* name, const wchar_t* text, const wchar_t* margin) {
        return std::wstring(L"<TextBlock x:Name=\"") + name + L"\" Margin=\"" + margin + L"\" FontSize=\"13\" FontFamily=\"" + PlainFont + L"\" Text=\"" + text + L"\"/>";
    };
    const std::wstring row = LR"(<StackPanel Orientation="Horizontal">)", end = L"</StackPanel>";
    std::wstring markup = std::wstring(L"<Button.Flyout><Flyout Placement=\"") + place + LR"("><Flyout.FlyoutPresenterStyle><Style TargetType="FlyoutPresenter">
        <Setter Property="Padding" Value="0"/><Setter Property="BorderThickness" Value="0"/><Setter Property="CornerRadius" Value="0"/>
        <Setter Property="MinWidth" Value="0"/><Setter Property="MinHeight" Value="0"/><Setter Property="IsDefaultShadowEnabled" Value="False"/>
        </Style></Flyout.FlyoutPresenterStyle><Border x:Name="StudioPlasters" Padding="15,13,15,15" BorderThickness="1"><StackPanel Spacing="2"
        XYFocusKeyboardNavigation="Enabled" AutomationProperties.Name="Theme and colour">)" + title(L"StudioPlastersTheme", L"Theme", L"1,0,0,4") + row;
    const auto drawn = [&](const std::wstring& name, const ThemeName& one) {
        return item(name, one.name, std::wstring(L"<Path Width=\"28\" Height=\"20\" Data=\"") + one.sign + L"\" Fill=\"{Binding Foreground, ElementName=" + name + L"}\"/>");
    };
    for (unsigned i = 0; i < ARRAYSIZE(Themes); ++i) markup += drawn(L"StudioTheme" + std::to_wstring(i), Themes[i]);
    markup += end + L"<StackPanel x:Name=\"StudioPlastersStages\" Spacing=\"2\">" + title(L"StudioPlastersStage", L"Stage", L"1,12,0,4");
    for (unsigned i = 0; i < ARRAYSIZE(Stages); ++i) {
        if (!(i & 1)) markup += row;
        markup += drawn(L"StudioSet" + std::to_wstring(i), Stages[i]);
        if (i & 1 || i + 1 == ARRAYSIZE(Stages)) markup += end;
    }
    markup += end + title(L"StudioPlastersColour", L"Colour", L"1,12,0,4");
    for (unsigned i = 0; i < ARRAYSIZE(Plasters); ++i) {
        const auto& plaster = Plasters[i];
        const std::wstring wall = ColorText(Tinted(i, plaster.dark ? Color{255,76,74,72} : Color{255,238,237,234})),
            facet = ColorText(Tinted(i, plaster.dark ? Color{255,126,124,121} : Color{255,207,206,202}));
        if (!(i & 1)) markup += row;
        markup += item(L"StudioPlaster" + std::to_wstring(i), plaster.name, LR"(<Border Width="28" Height="20" BorderThickness="1" BorderBrush="#99808080" VerticalAlignment="Center"><Border.Background>
            <LinearGradientBrush StartPoint="0,0" EndPoint="1,.45"><GradientStop Offset=".38" Color=")" + facet + L"\"/><GradientStop Offset=\".39\" Color=\"" + wall + L"\"/></LinearGradientBrush></Border.Background></Border>");
        if (i & 1 || i + 1 == ARRAYSIZE(Plasters)) markup += end;
    }
    return markup + L"</StackPanel></Border></Flyout></Button.Flyout>";
}

// The chosen block is solid ink with its writing left open, as in the panel with the stones.
void ShowPlasterChoice() {
    const GUID namesId = {0xb1e3e0f3,0x112f,0x5966,{0x87,0xdc,0x78,0x62,0xd4,0xad,0x50,0xe5}}, objectId = {0xe7beaee7,0x160e,0x50f7,{0x87,0x89,0xd6,0x34,0x63,0xf9,0x79,0xfa}},
        brushId = {0x2de3cb83,0x1329,0x5679,{0x88,0xf8,0xc8,0x22,0xbc,0x54,0x42,0xcb}};
    ComRef names;
    RuntimeFactory(L"Microsoft.UI.Xaml.Automation.AutomationProperties", namesId, names);
    for (const auto& menu : plasterMenus) {
        const auto paint = [&](const ComRef& item, const wchar_t* name, bool chosen) {
            ComRef object;
            if (!item.value) return;
            const auto put = [&](UINT slot, const wchar_t* color) {
                ComRef brush;
                IUnknown* shared = SharedObject(color);
                if (shared && SUCCEEDED(shared->QueryInterface(brushId, reinterpret_cast<void**>(&brush.value)))) Slot<SetObject>(item.value, slot)(item.value, brush.value);
            };
            put(41, chosen ? menu.inks.ink : ClearSurface);         // the ground
            put(25, chosen ? menu.inks.block : menu.inks.ink);      // the writing
            const std::wstring spoken = std::wstring(name) + (chosen ? L", chosen" : L"");
            HSTRING text = nullptr;
            if (names.value && SUCCEEDED(item.As(objectId, object)) && SUCCEEDED(Strings().create(spoken.c_str(), static_cast<UINT32>(spoken.size()), &text)))
                Slot<HRESULT (STDMETHODCALLTYPE*)(IUnknown*, IUnknown*, HSTRING)>(names.value, 32)(names.value, object.value, text);
            Strings().remove(text);
        };
        for (unsigned i = 0; i < ARRAYSIZE(Themes); ++i) paint(menu.themes[i], Themes[i].name, i == keptTheme.Get());
        for (unsigned i = 0; i < ARRAYSIZE(Stages); ++i) paint(menu.stages[i], Stages[i].name, i == keptStage.Get());
        if (menu.row.value) Slot<PutInt>(menu.row.value, SlotVisibility)(menu.row.value, DjSet() ? 0 : 1);
        for (unsigned i = 0; i < ARRAYSIZE(Plasters); ++i) paint(menu.colours[i], Plasters[i].name, i == StagePlaster());
    }
}
// `button` was loaded with PlasterFlyout in it.
void PickTheme(InstanceHandle, unsigned index) { ChooseRoom(keptTheme, index); }
void PickStage(InstanceHandle, unsigned index) { ChooseRoom(keptStage, index); }
HRESULT FillPlasterMenu(bool player, InstanceHandle button, const MenuInks& inks, void (*pick)(InstanceHandle, unsigned), InstanceHandle target) {
    const auto part = [&](const std::wstring& name) {
        ComRef found;
        InstanceHandle handle = 0;
        if (FindPart(button, name.c_str(), __uuidof(IInspectable), found)) diagnostics->RegisterInstance(static_cast<IInspectable*>(found.value), &handle);
        return handle;
    };
    PlasterMenu menu{inks};
    const auto sheet = part(L"StudioPlasters");
    HRESULT hr = PutBrush(sheet, L"Background", SharedObject(inks.face));
    if (SUCCEEDED(hr)) hr = PutBrush(sheet, L"BorderBrush", SharedObject(inks.edge));
    for (const auto* title : {L"StudioPlastersTheme", L"StudioPlastersStage", L"StudioPlastersColour"}) if (SUCCEEDED(hr)) hr = PutBrush(part(title), L"Foreground", SharedObject(inks.dust));
    for (unsigned i = 0; i < ARRAYSIZE(Themes) && SUCCEEDED(hr); ++i) {
        const auto name = L"StudioTheme" + std::to_wstring(i);
        hr = FindPart(button, name.c_str(), ControlInterface, menu.themes[i]) ? ConnectStudioClick(part(name), PickTheme, target, i) : E_NOINTERFACE;
    }
    for (unsigned i = 0; i < ARRAYSIZE(Stages) && SUCCEEDED(hr); ++i) {
        const auto name = L"StudioSet" + std::to_wstring(i);
        hr = FindPart(button, name.c_str(), ControlInterface, menu.stages[i]) ? ConnectStudioClick(part(name), PickStage, target, i) : E_NOINTERFACE;
    }
    if (SUCCEEDED(hr) && !FindPart(button, L"StudioPlastersStages", ElementInterface, menu.row)) hr = E_NOINTERFACE;
    for (unsigned i = 0; i < ARRAYSIZE(Plasters) && SUCCEEDED(hr); ++i) {
        const auto name = L"StudioPlaster" + std::to_wstring(i);
        hr = FindPart(button, name.c_str(), ControlInterface, menu.colours[i]) ? ConnectStudioClick(part(name), pick, target, i) : E_NOINTERFACE;
    }
    if (SUCCEEDED(hr)) plasterMenus[player] = std::move(menu);
    ShowPlasterChoice();
    return hr;
}
