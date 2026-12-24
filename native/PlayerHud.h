// ---- Controls of the Full-Screen Player ----------------------------------------
// Apple's title, timeline and buttons stand straight on the floor of the room, in dark ink or,
// in the dark room, in pale ink. In focus mode they fade away and the record comes closer.
struct HudElement {
    InstanceHandle id = 0;
    double opacity = 1.;
    boolean hitTest = true;
    bool top = false;
};

struct FullscreenHud {
    InstanceHandle root = 0, artwork = 0, toggle = 0, brush = 0, mode = 0;
    int modeShown = -1;
    InstanceHandle finishPanels[3]{};
    InstanceHandle finishButtons[23]{};
    unsigned finishChoices[5]{};
    unsigned finishFormat = 0;
    bool finishOpen = false;
    InstanceHandle formatButtons[3][3]{};
    unsigned format = 1;
    std::vector<HudElement> elements;
    double width = 0, height = 0;
    double placedWidth = 0, placedHeight = 0;
    ULONGLONG measuredAt = 0;
    double progress = 0, startProgress = 0;
    ULONGLONG start = 0;
    UINT_PTR timer = 0;
    bool focus = false;
    bool hasRecord = true;
};
thread_local FullscreenHud hud;

constexpr const wchar_t* ArtworkFormats[] = {L"cd", L"vinyl", L"tape"};
constexpr const wchar_t* FinishKeys[] = {L"caseColor", L"turntable", L"vinylColor", L"tapeColor", L"ribbonColor"};
struct FinishChoice { unsigned group; const wchar_t* value; const wchar_t* label; const wchar_t* stone = nullptr; };
constexpr FinishChoice FinishChoices[] = {
    {0,L"crystal",L"Hydrostone",L"#FFE7E6E3"}, {0,L"smoke",L"Volcanic ash",L"#FF585A5D"}, {0,L"ice",L"Blue calcite",L"#FF9EC2D4"},
    {0,L"rose",L"Rose quartz",L"#FFDBB0B0"}, {0,L"amber",L"Honey calcite",L"#FFDBB885"},
    {1,L"pp2",L"PP–2"}, {1,L"lp70",L"AT–LP70"}, {1,L"e12",L"E1.2"},
    {2,L"smoke",L"Volcanic ash",L"#FF585A5D"}, {2,L"crystal",L"Hydrostone",L"#FFE7E6E3"}, {2,L"ice",L"Blue calcite",L"#FF9EC2D4"},
    {2,L"jade",L"Fluorite",L"#FF99BFAB"}, {2,L"violet",L"Amethyst",L"#FFB5A6CC"}, {2,L"amber",L"Honey calcite",L"#FFDBB885"},
    {3,L"crystal",L"Hydrostone",L"#FFE7E6E3"}, {3,L"smoke",L"Volcanic ash",L"#FF585A5D"}, {3,L"ice",L"Blue calcite",L"#FF9EC2D4"},
    {3,L"rose",L"Rose quartz",L"#FFDBB0B0"}, {3,L"jade",L"Fluorite",L"#FF99BFAB"}, {3,L"amber",L"Honey calcite",L"#FFDBB885"},
    {4,L"oxide",L"Oxide",L"#FF8F7566"}, {4,L"graphite",L"Graphite",L"#FF77797C"}, {4,L"copper",L"Copper",L"#FFC2957B"},
};
static_assert(ARRAYSIZE(FinishChoices) == sizeof(FullscreenHud::finishButtons) / sizeof(InstanceHandle));
void SetFinishMenuOpen(bool open);

// The ink of the player: dark in the light room, pale in the dark one. These few brushes are
// shared, so everything written in them turns together. The panel with the stones is plaster in
// the light room and concrete in the dark one.
constexpr wchar_t StageInk[] = SOLID(L"#ff151617");
constexpr wchar_t StageDust[] = SOLID(L"#ff5c5b59");
constexpr wchar_t StageTrack[] = SOLID(L"#42151617");
constexpr wchar_t StageSign[] = SOLID(L"#fff2f1ee");       // what stands on a solid block of ink
constexpr wchar_t StagePanel[] = SOLID(L"#fff7f6f4");
constexpr wchar_t StagePanelEdge[] = SOLID(L"#Ff151617");
struct InkTurn { double pale = 0.; bool wanted = false; ULONGLONG at = 0; UINT_PTR timer = 0; };
thread_local InkTurn inkTurn;
void MixStageInk() {
    constexpr struct { const wchar_t* ink; Color dark, pale; } inks[] = {
        {StageInk, {255,21,22,23}, {255,242,241,238}}, {StageDust, {255,92,91,89}, {255,189,188,184}},
        {StageTrack, {66,21,22,23}, {84,242,241,238}}, {StageSign, {255,242,241,238}, {255,21,22,23}},
        {StagePanel, {255,247,246,244}, {255,43,43,44}}, {StagePanelEdge, {255,21,22,23}, {255,90,90,92}}};
    const auto mix = [](unsigned char from, unsigned char to) {
        return static_cast<unsigned char>(from + (to - from) * inkTurn.pale + .5);
    };
    for (const auto& one : inks) TintShared(one.ink, {mix(one.dark.alpha, one.pale.alpha), mix(one.dark.red, one.pale.red),
        mix(one.dark.green, one.pale.green), mix(one.dark.blue, one.pale.blue)});
}
void CALLBACK TurnStageInk(HWND, UINT, UINT_PTR id, DWORD) {
    const auto now = GetTickCount64();
    const double step = (now - inkTurn.at) / 260.;
    inkTurn.at = now;
    inkTurn.pale = inkTurn.wanted ? (std::min)(1., inkTurn.pale + step) : (std::max)(0., inkTurn.pale - step);
    MixStageInk();
    if (inkTurn.pale != (inkTurn.wanted ? 1. : 0.)) return;
    KillTimer(nullptr, id);
    inkTurn.timer = 0;
}
void InkStage(bool pale, bool slowly) {
    inkTurn.wanted = pale;
    if (slowly && stage.shown && ThemeMotionEnabled()) {
        inkTurn.at = GetTickCount64();
        if (!inkTurn.timer) inkTurn.timer = SetTimer(nullptr, 0, 10, TurnStageInk);
        if (inkTurn.timer) return;
    }
    if (inkTurn.timer) KillTimer(nullptr, inkTurn.timer);
    inkTurn.timer = 0;
    inkTurn.pale = pale ? 1. : 0.;
    MixStageInk();
}

// A chosen block is solid ink with the type left open, all others are bare.
void PaintChoice(InstanceHandle button, bool chosen) {
    const auto* node = Find(button);
    if (!node) return;
    SetThemeResource(*node, L"Background", chosen ? StageInk : ClearSurface);
    SetThemeResource(*node, L"Foreground", chosen ? StageSign : StageInk);
}

void RefreshFinishChoices() {
    for (unsigned i = 0; i < ARRAYSIZE(FinishChoices); ++i)
        PaintChoice(hud.finishButtons[i], hud.finishChoices[FinishChoices[i].group] == i);
}

void ReceiveArtworkFinish(const wchar_t* selection) {
    const wchar_t* separator = wcschr(selection, L':');
    if (!separator) return;
    const std::wstring key(selection, separator);
    for (unsigned i = 0; i < ARRAYSIZE(FinishChoices); ++i) {
        const auto& choice = FinishChoices[i];
        if (key != FinishKeys[choice.group] || wcscmp(choice.value, separator + 1)) continue;
        if (hud.finishChoices[choice.group] == i) return;
        hud.finishChoices[choice.group] = i;
        RefreshFinishChoices();
        return;
    }
}

void ReceiveFullscreenFormat(const wchar_t* format) {
    for (unsigned i = 0; i < ARRAYSIZE(ArtworkFormats); ++i) {
        if (wcscmp(format, ArtworkFormats[i])) continue;
        const bool changed = hud.format != i;
        hud.format = i;
        if (changed && hud.finishOpen) SetFinishMenuOpen(true);
    }
    for (const auto& row : hud.formatButtons) for (unsigned i = 0; i < 3; ++i) PaintChoice(row[i], i == hud.format);
}

void PickHudFormat(InstanceHandle root, unsigned index) {
    if (hud.root != root || index > 3) return;
    PostToStage((index == 3 ? std::wstring(L"studio-reset") : std::wstring(L"studio-format:") + ArtworkFormats[index]).c_str());
}

void PickArtworkFinish(InstanceHandle root, unsigned index) {
    if (hud.root != root || index >= ARRAYSIZE(FinishChoices)) return;
    const auto& choice = FinishChoices[index];
    PostToStage((std::wstring(L"studio-style:") + FinishKeys[choice.group] + L":" + choice.value).c_str());
    hud.finishChoices[choice.group] = index;
    RefreshFinishChoices();
}

void ToggleArtworkBrush(InstanceHandle root, unsigned) {
    if (hud.root == root && !hud.focus) SetFinishMenuOpen(!hud.finishOpen);
}

void ToggleStageMode(InstanceHandle root, unsigned) {
    if (hud.root == root) PostToStage(L"stage-mode:other");
}

// The button shows where it leads: a moon in the light room, a sun in the dark one.
void ShowModeSign() {
    const Node* button = Find(hud.mode);
    const bool dark = DarkStage();
    if (!button || hud.modeShown == static_cast<int>(dark)) return;
    unsigned found = 0;
    for (const auto& part : nodes) {
        if (!part.id || wcsncmp(part.name, L"StudioSign", 10)) continue;
        const bool sun = !wcscmp(part.name, L"StudioSignSun");
        if (!sun && wcscmp(part.name, L"StudioSignMoon")) continue;
        SetOpacityOf(part.id, sun == dark ? 1. : 0.);
        ++found;
    }
    if (found < 2) return;             // its parts have not arrived yet
    hud.modeShown = dark;
    Log(L"player-mode-sign", button, SetLiteral(*button, L"AutomationProperties.Name", L"String", dark ? L"Switch to light mode" : L"Switch to dark mode"));
}

void PlaceHudElement(InstanceHandle id, double x, double y, double width, double height) {
    ComRef frame;
    if (FAILED(GetInterface(id, FrameworkElement, &frame.value))) return;
    using PutMargin = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, Edges);
    Slot<PutDouble>(frame.value, 16)(frame.value, width);
    Slot<PutDouble>(frame.value, 18)(frame.value, height);
    Slot<PutMargin>(frame.value, 32)(frame.value, {x, y, 0, 0});
}

// A slab with the format in heavy type and, below it, the stones of that format.
constexpr double FinishWidth = 332.;
void BuildFinishPanel(unsigned format) {
    if (hud.finishPanels[format]) return;
    InstanceHandle panel = 0;
    HRESULT hr = Load(LR"(<Grid xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
        xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml" x:Name="StudioFinishes"
        Grid.RowSpan="16" Grid.ColumnSpan="16" HorizontalAlignment="Left" VerticalAlignment="Top"
        BorderThickness="1" Opacity="0" Visibility="Collapsed"/>)", &panel);
    if (SUCCEEDED(hr)) hr = PutBrush(panel, L"Background", SharedObject(StagePanel));
    if (SUCCEEDED(hr)) hr = PutBrush(panel, L"BorderBrush", SharedObject(StagePanelEdge));
    if (SUCCEEDED(hr)) hr = AppendToPanel(hud.root, panel);
    if (FAILED(hr)) { Log(L"player-panel", Find(hud.root), hr); return; }
    hud.finishPanels[format] = panel;
    const auto add = [&](const std::wstring& content, const wchar_t* name, const wchar_t* look,
        void (*action)(InstanceHandle, unsigned), unsigned index, double x, double y, double width, double height) {
        const std::wstring markup = LR"(<Button xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
            xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml" HorizontalAlignment="Left" VerticalAlignment="Top"
            Padding="0" CornerRadius="0" BorderThickness="0" Background="Transparent" )" + std::wstring(look) +
            L" AutomationProperties.Name=\"" + name + L"\">" + SlabButtonTemplate + content + L"</Button>";
        InstanceHandle item = 0;
        HRESULT made = Load(markup.c_str(), &item);
        if (SUCCEEDED(made)) made = PutBrush(item, L"Foreground", SharedObject(StageInk));
        if (SUCCEEDED(made)) made = ConnectStudioClick(item, action, hud.root, index);
        if (SUCCEEDED(made)) made = AppendToPanel(panel, item);
        if (SUCCEEDED(made)) PlaceHudElement(item, x, y, width, height);
        else Log(L"player-panel-button", Find(panel), made);
        return SUCCEEDED(made) ? item : InstanceHandle{};
    };
    const auto word = [](const wchar_t* text, const wchar_t* font, const wchar_t* size) {
        return std::wstring(L"<TextBlock Text=\"") + text + L"\" FontFamily=\"" + font + L"\" FontSize=\"" + size + L"\" TextLineBounds=\"Tight\"/>";
    };
    const wchar_t* formats[] = {L"CD", L"VINYL", L"TAPE"};
    for (unsigned i = 0; i < 3; ++i)
        hud.formatButtons[format][i] = add(word(formats[i], BlockFont, L"18"), formats[i], L"", PickHudFormat, i, 16. + i * 86., 16., 84., 44.);
    add(LR"(<Path Width="15" Height="15" Stretch="Uniform" Stroke="{Binding Foreground, ElementName=StudioReset}" StrokeThickness="2" Data="M 14,8 A 6,6 0 1 1 11.6,3.2 M 12,0 L 12,4 8,4"/>)",
        L"Reset artwork angle", L"x:Name=\"StudioReset\" ToolTipService.ToolTip=\"Reset artwork angle\"", PickHudFormat, 3, 274., 16., 42., 44.);

    const wchar_t* headings[] = {L"Case", L"Turntable", L"Record", L"Cassette", L"Tape"};
    const unsigned first = format == 0 ? 0 : format == 1 ? 1 : 3, last = format == 0 ? 0 : format == 1 ? 2 : 4;
    double y = 78.;
    for (unsigned group = first; group <= last; ++group) {
        const std::wstring title = LR"(<TextBlock xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
            HorizontalAlignment="Left" VerticalAlignment="Top" FontSize="13" FontFamily=")" +
            std::wstring(PlainFont) + L"\" Text=\"" + headings[group] + L"\"/>";
        InstanceHandle heading = 0;
        if (SUCCEEDED(Load(title.c_str(), &heading)) && SUCCEEDED(PutBrush(heading, L"Foreground", SharedObject(StageDust))) &&
            SUCCEEDED(AppendToPanel(panel, heading))) PlaceHudElement(heading, 17., y, 260., 18.);
        y += 24.;
        // Stones stand two to a row with a sample of their colour, turntables three to a row.
        const bool stones = group != 1;
        const unsigned columns = stones ? 2 : 3;
        const double wide = 298. / columns;
        unsigned count = 0;
        for (unsigned i = 0; i < ARRAYSIZE(FinishChoices); ++i) {
            const auto& choice = FinishChoices[i];
            if (choice.group != group) continue;
            std::wstring content = word(choice.label, PlainFont, L"14");
            if (choice.stone) content = LR"(<StackPanel Orientation="Horizontal" Spacing="10" Width=")" + std::to_wstring(static_cast<int>(wide) - 24) +
                LR"("><Border Width="16" Height="16" BorderThickness="1" BorderBrush="#66151617" VerticalAlignment="Center" Background=")" + choice.stone + L"\"/>" +
                content.replace(content.size() - 2, 2, LR"( VerticalAlignment="Center"/>)") + L"</StackPanel>";
            hud.finishButtons[i] = add(content, choice.label, L"", PickArtworkFinish, i,
                16. + (count % columns) * wide, y + (count / columns) * 40., wide, 38.);
            ++count;
        }
        y += ((count + columns - 1) / columns) * 40. + 14.;
    }
    PlaceHudElement(panel, 0., 0., FinishWidth, y + 2.);
    ComRef element;
    if (ThemeMotionEnabled() && SUCCEEDED(GetInterface(panel, ElementInterface, &element.value))) {
        thread_local ComRef fade, slide;
        if (!fade.value) {
            CreateMotionTransition(L"Microsoft.UI.Xaml.ScalarTransition", 150*Milliseconds, fade);
            CreateMotionTransition(L"Microsoft.UI.Xaml.Vector3Transition", 240*Milliseconds, slide);
        }
        Slot<SetObject>(element.value, SlotOpacityTransition)(element.value, fade.value);
        Slot<SetObject>(element.value, SlotScaleTransition)(element.value, slide.value);
    }
    RefreshFinishChoices();
    ReceiveFullscreenFormat(ArtworkFormats[hud.format]);
    Log(L"player-panel", Find(panel), hr);
}

// The panel unfolds downwards from the button that opened it.
void ShowFinishPanel(InstanceHandle panel, bool open) {
    ComRef element;
    if (FAILED(GetInterface(panel, ElementInterface, &element.value))) return;
    double width = 0, height = 0;
    ReadSize(panel, width, height);
    Slot<PutInt>(element.value, SlotVisibility)(element.value, 0);
    Slot<PutFlag>(element.value, SlotHitTest)(element.value, open);
    Slot<PutVector>(element.value, SlotCenterPoint)(element.value, {0.f, 0.f, 0.f});
    if (open) {
        ComRef glide;
        Slot<GetObject>(element.value, SlotScaleTransition - 1)(element.value, &glide.value);
        Slot<SetObject>(element.value, SlotScaleTransition)(element.value, nullptr);
        Slot<PutVector>(element.value, SlotScale)(element.value, {1.f, .72f, 1.f});
        Slot<SetObject>(element.value, SlotScaleTransition)(element.value, glide.value);
    }
    Slot<PutVector>(element.value, SlotScale)(element.value, {1.f, open ? 1.f : .86f, 1.f});
    Slot<PutDouble>(element.value, SlotOpacity)(element.value, open ? 1. : 0.);
}

void SetFinishMenuOpen(bool open) {
    if (hud.finishOpen && (!open || hud.finishFormat != hud.format)) ShowFinishPanel(hud.finishPanels[hud.finishFormat], false);
    if (open) {
        const bool again = hud.finishOpen && hud.finishFormat == hud.format;
        hud.finishFormat = hud.format;
        BuildFinishPanel(hud.format);
        const auto panel = hud.finishPanels[hud.format];
        if (!panel) return;
        ComRef frame;
        if (SUCCEEDED(GetInterface(panel, FrameworkElement, &frame.value))) {
            using PutMargin = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, Edges);
            Slot<PutMargin>(frame.value, 32)(frame.value, {(std::max)(8., hud.width - FinishWidth - 16.), 56., 0, 0});
        }
        if (!again) ShowFinishPanel(panel, true);
    }
    hud.finishOpen = open;
}

void ApplyHudMotion() {
    const double t = hud.progress, eased = t * t * (3. - 2. * t);
    const float drop = static_cast<float>(24. * eased);
    const double left = (std::max)(0., 1. - t / .5);
    for (const auto& part : hud.elements) {
        ComRef element;
        if (FAILED(GetInterface(part.id, ElementInterface, &element.value))) continue;
        if (!part.top) Slot<PutMatrix>(element.value, SlotTransformMatrix)(element.value,
            Matrix4{{1,0,0,0, 0,1,0,0, 0,0,1,0, 0,drop,0,1}});
        Slot<PutDouble>(element.value, SlotOpacity)(element.value, part.opacity * left);
        Slot<PutFlag>(element.value, SlotHitTest)(element.value, part.hitTest && t == 0.);
    }
}

void CALLBACK AnimateHud(HWND, UINT, UINT_PTR id, DWORD) {
    if (Find(hud.root)) {
        const double step = (GetTickCount64() - hud.start) / 620.;
        hud.progress = hud.focus ? (std::min)(1., hud.startProgress + step) : (std::max)(0., hud.startProgress - step);
        ApplyHudMotion();
        if (hud.progress != (hud.focus ? 1. : 0.)) return;
        Log(hud.focus ? L"player-focus" : L"player-controls", Find(hud.root));
    }
    KillTimer(nullptr, id);
    hud.timer = 0;
}

void ToggleHud(InstanceHandle root, unsigned) {
    if (hud.root != root || hud.elements.empty()) return;
    hud.focus = !hud.focus;
    if (hud.focus && hud.finishOpen) SetFinishMenuOpen(false);
    PostToStage(hud.focus ? L"stage-focus:1" : L"stage-focus:0");
    hud.startProgress = hud.progress;
    hud.start = GetTickCount64();
    if (ThemeMotionEnabled() && !hud.timer) hud.timer = SetTimer(nullptr, 0, 10, AnimateHud);
    if (!hud.timer) {
        hud.progress = hud.focus ? 1. : 0.;
        ApplyHudMotion();
    }
}

void CollectHudElements(InstanceHandle parent, const Node& root, double bottom, unsigned depth) {
    if (depth > 12) return;
    for (const auto& node : nodes) {
        if (!node.id || node.parent != parent || node.id == hud.artwork || node.id == hud.toggle ||
            node.id == hud.brush || node.id == hud.mode || node.id == stage.page || node.id == fullscreenLayout.lyrics ||
            std::find(std::begin(hud.finishPanels), std::end(hud.finishPanels), node.id) != std::end(hud.finishPanels)) continue;
        Point2 origin{};
        double width = 0, height = 0;
        if (!ReadSize(node.id, width, height) || !ReadOrigin(node.id, root.id, origin)) continue;
        const bool bottomControl = origin.y >= bottom && width <= hud.width * .78 &&
            height < hud.height * .31 && origin.x >= -1 && origin.x + width <= hud.width + 1;
        const bool windowControl = origin.y < 65 && height <= 75 && origin.x > hud.width * .69;
        if (!(bottomControl || windowControl)) {
            CollectHudElements(node.id, root, bottom, depth + 1);
            continue;
        }
        ComRef element;
        if (FAILED(GetInterface(node.id, ElementInterface, &element.value))) continue;
        HudElement part{node.id};
        part.top = windowControl;
        using GetDouble = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, double*);
        Slot<GetDouble>(element.value, 9)(element.value, &part.opacity);
        Slot<GetFlag>(element.value, 21)(element.value, &part.hitTest);
        hud.elements.push_back(part);
    }
}

// ---- Shuffle and repeat ----
// Apple leaves them out in full screen. Ours stand in the same row, left of back and right of
// next. State and action are the very ones that the buttons in the app's bar use.
struct PlayModes {
    InstanceHandle root = 0, row = 0, buttons[2]{};
    int shown[2] = {-1, -1};       // shuffle: 0 off, 1 on | repeat: 0 off, 1 all, 2 one
    int usable[2] = {-1, -1};
    ComRef model;
};
thread_local PlayModes modes;

void ShowPlayModes() {
    auto* model = modes.model.value;
    if (!model || modes.root != hud.root) return;
    boolean shuffle = false, all = false;
    ComRef repeat, actions[2];
    if (FAILED(Slot<GetFlag>(model, 16)(model, &shuffle)) || FAILED(Slot<GetObject>(model, 13)(model, &repeat.value))) return;
    if (repeat.value) Slot<GetFlag>(repeat.value, 6)(repeat.value, &all);
    Slot<GetObject>(model, 17)(model, &actions[0].value);
    Slot<GetObject>(model, 14)(model, &actions[1].value);
    const int now[] = {shuffle ? 1 : 0, !repeat.value ? 2 : all ? 1 : 0};      // neither on nor off: the one song
    constexpr const wchar_t* names[2][3] = {{L"Shuffle off", L"Shuffle on"}, {L"Repeat off", L"Repeat all", L"Repeat one"}};
    for (unsigned i = 0; i < 2; ++i) {
        const Node* button = Find(modes.buttons[i]);
        if (!button) continue;
        if (const int usable = actions[i].value ? 1 : 0; modes.usable[i] != usable) {
            modes.usable[i] = usable;
            SetLiteral(*button, L"IsEnabled", L"Boolean", usable ? L"True" : L"False");
        }
        if (modes.shown[i] == now[i]) continue;
        bool marked = false;
        for (const auto& part : nodes) {
            if (!part.id || wcsncmp(part.name, L"Studio", 6)) continue;
            const bool mark = !wcscmp(part.name, L"StudioMark"), whole = !wcscmp(part.name, L"StudioSignAll");
            if (!mark && !whole && wcscmp(part.name, L"StudioSignOne")) continue;
            const Node* owner = Find(part.parent);
            while (owner && owner->id != button->id) owner = Find(owner->parent);
            if (!owner) continue;
            marked |= mark;
            SetOpacityOf(part.id, (mark ? now[i] > 0 : whole ? now[i] < 2 : now[i] == 2) ? 1. : 0.);
        }
        if (!marked) continue;         // its parts have not arrived yet
        modes.shown[i] = now[i];
        SetLiteral(*button, L"AutomationProperties.Name", L"String", names[i][now[i]]);
        Log(i ? L"player-repeat" : L"player-shuffle", button, now[i]);
    }
}
void PlayModeChanged(InstanceHandle, unsigned) { ShowPlayModes(); }

void PressPlayMode(InstanceHandle root, unsigned which) {
    auto* model = modes.model.value;
    if (!model || modes.root != root) return;
    const GUID buttonBase = {0x65714269,0x2473,0x5327,{0xa6,0x52,0x0e,0xa6,0xbc,0xe7,0xf4,0x03}};
    const GUID commandId = {0xe5af3542,0xca67,0x4081,{0x99,0x5b,0x70,0x9d,0xd1,0x37,0x92,0xdf}};
    ComRef action, command;
    HRESULT hr = Slot<GetObject>(model, which ? 14 : 17)(model, &action.value);
    // All buttons of Apple's player share one command, which runs whatever action it is given.
    for (const auto& node : nodes) {
        if (command.value || !node.id || node.parent != modes.row || !wcsstr(node.type, L"AppBarButton")) continue;
        ComRef button, raw;
        if (SUCCEEDED(GetInterface(node.id, buttonBase, &button.value)) &&
            SUCCEEDED(Slot<GetObject>(button.value, 10)(button.value, &raw.value))) raw.As(commandId, command);
    }
    if (SUCCEEDED(hr)) hr = action.value && command.value ? Slot<SetObject>(command.value, 9)(command.value, action.value) : E_POINTER;
    Log(which ? L"repeat-pressed" : L"shuffle-pressed", Find(modes.buttons[which]), hr);
    hud.measuredAt = 0;                // look again with the next pass
}

std::wstring PlayModeMarkup(unsigned i) {
    constexpr const wchar_t* signs[] = {
        LR"(<Path x:Name="StudioSignLine" Stroke="#FF151617" StrokeThickness="2" Data="M 1,5 H 4.6 L 12,15 H 17 M 1,15 H 4.6 L 6.7,12.2 M 9.9,7.8 L 12,5 H 17"/>
            <Path x:Name="StudioSignTip" Fill="#FF151617" Data="M 15.2,1.4 L 19.4,5 15.2,8.6 Z M 15.2,11.4 L 19.4,15 15.2,18.6 Z"/>)",
        LR"(<Path x:Name="StudioSignLine" Stroke="#FF151617" StrokeThickness="2" Data="M 2.5,10.5 V 5 H 9 M 17.5,9.5 V 15 H 5"/>
            <Path x:Name="StudioSignTip" Fill="#FF151617" Data="M 6.6,11.4 L 2.4,15 6.6,18.6 Z"/>
            <Path x:Name="StudioSignAll" Fill="#FF151617" Data="M 8.8,4 H 13.4 V 1.4 L 17.6,5 13.4,8.6 V 6 H 8.8 Z"/>
            <Path x:Name="StudioSignOne" Fill="#FF151617" Opacity="0" Data="M 13.4,1 H 15.8 V 8.2 H 13.4 V 3.6 L 11.5,4.3 V 2.2 Z"/>)"};
    const std::wstring name = i ? L"Repeat" : L"Shuffle";
    return LR"(<Button xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
            xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml" x:Name="Studio)" + name + LR"(" Width="42" Height="40" Padding="0" CornerRadius="0"
            BorderThickness="0" Background="Transparent" Foreground="#FF151617" VerticalAlignment="Center" AutomationProperties.Name=")" + name +
            L"\" ToolTipService.ToolTip=\"" + name + L"\">" + SlabButtonTemplate + LR"(<Grid Width="42" Height="40">
              <Viewbox Width="17" Height="17"><Canvas Width="20" Height="20">)" + signs[i] + LR"(</Canvas></Viewbox>
              <Rectangle x:Name="StudioMark" Width="22" Height="3" VerticalAlignment="Bottom" Fill="#FF151617" Opacity="0"/></Grid></Button>)";
}

void BuildPlayModes(const Node& root) {
    if (modes.root == root.id) return;
    const Node *row = nullptr, *transport = nullptr;
    for (const auto& node : nodes) {
        if (!node.id || !wcsstr(node.type, L"AppBarButton") || !InFullscreen(node)) continue;
        for (transport = Find(node.parent); transport && wcscmp(transport->type, L"AMP.UI.Views.TransportControl"); ) transport = Find(transport->parent);
        if (transport) { row = Find(node.parent); break; }
    }
    if (!row) return;
    modes = {};
    modes.root = root.id;
    modes.row = row->id;
    const GUID controlId = {0x09f4839a,0xbeb7,0x5f99,{0x91,0x9d,0xbd,0x99,0xac,0xfa,0xa9,0xc1}};
    const GUID modelId = {0x28046bcc,0x854c,0x5f94,{0xac,0x27,0xb0,0x13,0x3d,0xf0,0x87,0xb9}};
    ComRef control, raw;
    HRESULT hr = GetInterface(transport->id, controlId, &control.value);
    if (SUCCEEDED(hr)) hr = Slot<GetObject>(control.value, 6)(control.value, &raw.value);
    if (SUCCEEDED(hr)) hr = raw.As(modelId, modes.model);
    Log(L"player-modes", transport, hr);
    if (FAILED(hr)) return;            // without them the row stays as Apple made it
    for (unsigned i = 0; i < 2 && SUCCEEDED(hr); ++i) {
        hr = Load(PlayModeMarkup(i).c_str(), &modes.buttons[i]);
        if (SUCCEEDED(hr)) hr = ConnectStudioClick(modes.buttons[i], PressPlayMode, root.id, i);
        if (SUCCEEDED(hr)) hr = AppendToPanel(modes.row, modes.buttons[i], !i);
        Log(i ? L"player-repeat-button" : L"player-shuffle-button", row, hr);
    }
    // One listener for each model: Apple shows the same one in every player it opens.
    thread_local ComRef heard;
    if (heard.value == modes.model.value) return;
    const GUID notifyId = {0x90b17601,0xb065,0x586e,{0x83,0xd9,0x9a,0xdc,0x3a,0x69,0x52,0x84}};
    ComRef notify;
    if (FAILED(modes.model.As(notifyId, notify))) return;       // then they are looked at now and then
    if (auto* handler = new (std::nothrow) StudioClick(PlayModeChanged, 0, 0)) {
        INT64 token = 0;
        if (SUCCEEDED(Slot<HRESULT (STDMETHODCALLTYPE*)(IUnknown*, IUnknown*, INT64*)>(notify.value, 6)(notify.value, handler, &token)))
            modes.model.As(modelId, heard);
        handler->Release();
    }
}

// Moon and sun, drawn in a field of 18. The row of words has them cast in plaster.
constexpr wchar_t MoonShape[] = L"M 7.5,1.8 A 7.6,7.6 0 1 0 16.12,10.95 A 6.3,6.3 0 0 1 7.5,1.8 Z";
constexpr wchar_t SunShape[] = L"M 5.3,9 A 3.7,3.7 0 1 1 12.7,9 A 3.7,3.7 0 1 1 5.3,9 Z M 14.9,10 L 17.9,10 L 17.9,8 L 14.9,8 Z M 12.46,13.88 L 14.59,16 L 16,14.59 L 13.88,12.46 Z "
    L"M 8,14.9 L 8,17.9 L 10,17.9 L 10,14.9 Z M 4.12,12.46 L 2,14.59 L 3.41,16 L 5.54,13.88 Z M 3.1,8 L 0.1,8 L 0.1,10 L 3.1,10 Z M 5.54,4.12 L 3.41,2 L 2,3.41 L 4.12,5.54 Z "
    L"M 10,3.1 L 10,0.1 L 8,0.1 L 8,3.1 Z M 13.88,5.54 L 16,3.41 L 14.59,2 L 12.46,4.12 Z";
// Left of the button for the finishes; the rest of its markup is the same for all these buttons.
std::wstring ModeButtonMarkup() {
    return LR"(x:Name="StudioMode" HorizontalAlignment="Right" VerticalAlignment="Top" Margin="0,6,138,0"
            AutomationProperties.Name="Dark or light mode" ToolTipService.ToolTip="Dark or light mode" ToolTipService.Placement="Left">)" + std::wstring(SlabButtonTemplate) +
            LR"(<Grid Width="18" Height="18"><Path x:Name="StudioSignMoon" Fill="#FF151617" Opacity="0"
              Data=")" + MoonShape + LR"("/>
            <Path x:Name="StudioSignSun" Fill="#FF151617" Opacity="0"
              Data=")" + SunShape + LR"("/></Grid></Button>)";
}

void UpdateFullscreenHud(const Node* artwork) {
    const Node* root = artwork ? PlayerRoot(*artwork) : nullptr;
    if (!root) return;
    if (hud.root != root->id) {
        if (hud.timer) KillTimer(nullptr, hud.timer);
        hud = {};
        hud.finishChoices[1] = 5;
        hud.finishChoices[2] = 8;
        hud.finishChoices[3] = 14;
        hud.finishChoices[4] = 20;
        hud.root = root->id;
    }
    hud.artwork = artwork->id;
    if (hud.progress != 0 || hud.timer) return;
    double artWidth = 0, artHeight = 0;
    Point2 origin{};
    if (!ReadSize(root->id, hud.width, hud.height) || !ReadSize(artwork->id, artWidth, artHeight) ||
        !ReadOrigin(artwork->id, root->id, origin)) return;
    PlaceStage(hud.width, hud.height, origin, artWidth, artHeight);
    if (!hud.toggle) {
        const std::wstring square = LR"(<Button xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
            xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml" Grid.RowSpan="16" Grid.ColumnSpan="16"
            Width="42" Height="42" Padding="0" CornerRadius="0" BorderThickness="0" Background="Transparent" )";
        HRESULT hr = Load((square + LR"(x:Name="StudioFocusToggle" HorizontalAlignment="Left" VerticalAlignment="Bottom" Margin="17,0,0,18"
            AutomationProperties.Name="Toggle fullscreen focus mode" ToolTipService.ToolTip="Toggle focus mode">)" + SlabButtonTemplate +
            LR"(<Path x:Name="StudioSign" Width="16" Height="16" Stretch="Fill" Stroke="#FF151617" StrokeThickness="2"
              Data="M 0,5 L 0,0 5,0 M 11,0 L 16,0 16,5 M 16,11 L 16,16 11,16 M 5,16 L 0,16 0,11"/></Button>)").c_str(), &hud.toggle);
        if (SUCCEEDED(hr)) hr = ConnectStudioClick(hud.toggle, ToggleHud, root->id, 0);
        if (SUCCEEDED(hr)) hr = AppendToPanel(root->id, hud.toggle);
        Log(L"player-focus-button", root, hr);
        hr = Load((square + LR"(x:Name="StudioCustomize" HorizontalAlignment="Right" VerticalAlignment="Top" Margin="0,6,96,0"
            AutomationProperties.Name="Customize artwork" ToolTipService.ToolTip="Customize artwork" ToolTipService.Placement="Left">)" + SlabButtonTemplate +
            LR"(<Path x:Name="StudioSign" Width="16" Height="14" Stretch="Fill" Fill="#FF151617"
              Data="M 0,2 H 9 V 0 H 13 V 2 H 16 V 4 H 13 V 6 H 9 V 4 H 0 Z M 0,10 H 3 V 8 H 7 V 10 H 16 V 12 H 7 V 14 H 3 V 12 H 0 Z"/></Button>)").c_str(), &hud.brush);
        if (SUCCEEDED(hr)) hr = ConnectStudioClick(hud.brush, ToggleArtworkBrush, root->id, 0);
        if (SUCCEEDED(hr)) hr = AppendToPanel(root->id, hud.brush);
        Log(L"player-customize-button", root, hr);
        hr = Load((square + ModeButtonMarkup()).c_str(), &hud.mode);
        if (SUCCEEDED(hr)) hr = ConnectStudioClick(hud.mode, ToggleStageMode, root->id, 0);
        if (SUCCEEDED(hr)) hr = AppendToPanel(root->id, hud.mode);
        Log(L"player-mode-button", root, hr);
    }
    ShowModeSign();
    BuildPlayModes(*root);
    const bool resized = hud.placedWidth != hud.width || hud.placedHeight != hud.height;
    const auto now = GetTickCount64();
    if (!resized && now - hud.measuredAt < 400) return;
    hud.measuredAt = now;
    hud.placedWidth = hud.width;
    hud.placedHeight = hud.height;
    if (resized && hud.finishOpen) SetFinishMenuOpen(true);
    ShowPlayModes();
    hud.elements.clear();
    CollectHudElements(root->id, *root, hud.height * .752, 0);
    for (const auto id : {hud.brush, hud.mode}) if (id) hud.elements.push_back({id, 1., true, true});
}

// What belongs to the record leaves with it.
void ShowRecordButtons(bool show) {
    if (hud.hasRecord == show || !Find(hud.toggle)) return;
    hud.hasRecord = show;
    if (!show && hud.finishOpen) SetFinishMenuOpen(false);
    if (!show && hud.focus) ToggleHud(hud.root, 0);
    for (const auto id : {hud.toggle, hud.brush}) {
        ComRef element;
        if (SUCCEEDED(GetInterface(id, ElementInterface, &element.value))) Slot<PutInt>(element.value, SlotVisibility)(element.value, show ? 0 : 1);
    }
    // Dark and light stay, and move up into the gap.
    ComRef frame;
    using PutMargin = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, Edges);
    if (SUCCEEDED(GetInterface(hud.mode, FrameworkElement, &frame.value))) Slot<PutMargin>(frame.value, 32)(frame.value, {0, 6, show ? 138. : 96., 0});
}

void KeepInk(Node& node, const wchar_t* ink);
// One time per element: heavy type for the title, plain type for the rest, all of it in
// the ink of the stage.
void StylePlayerPart(Node& node) {
    if (node.playerStyled) return;
    node.playerStyled = true;
    if (!wcscmp(node.name, L"StudioFocusToggle") || !wcscmp(node.name, L"StudioCustomize") || !wcscmp(node.name, L"StudioMode") ||
        !wcscmp(node.name, L"StudioShuffle") || !wcscmp(node.name, L"StudioRepeat")) {
        SetThemeResource(node, L"Foreground", StageInk);
        return;
    }
    if (!wcsncmp(node.name, L"StudioSign", 10) || !wcscmp(node.name, L"StudioMark")) {
        SetThemeResource(node, Paints(node, L"Fill") ? L"Fill" : L"Stroke", StageInk);
        return;
    }
    if (!wcscmp(node.name, L"immersionLockup")) {
        // Apple's own moving backdrop: the room stands in front of it, so it need not run.
        Log(L"player-backdrop-off", &node, SetLiteral(node, L"Visibility", L"Microsoft.UI.Xaml.Visibility", L"Collapsed"));
        return;
    }
    const bool text = !wcscmp(node.type, L"Microsoft.UI.Xaml.Controls.TextBlock");
    if (text ? !wcscmp(node.name, L"AudioBadgeLabel") : !wcscmp(node.type, L"Microsoft.UI.Xaml.Shapes.Path")) {
        for (const Node* p = Find(node.parent); p; p = Find(p->parent)) {
            if (wcsncmp(p->name, L"AudioBadge", 10)) continue;
            SetThemeResource(node, text ? L"Foreground" : L"Fill", StageInk);
            return;
        }
        return;
    }
    if (!text) return;
    const bool time = !wcscmp(node.name, L"CurrentTime") || !wcscmp(node.name, L"Duration");
    if (!time && wcscmp(node.name, L"ScrollingText")) return;
    bool title = false;
    for (const Node* p = Find(node.parent); p && !title; p = Find(p->parent)) {
        if (!wcscmp(p->name, L"ArtistTitleTickerTape")) break;
        title = !wcscmp(p->name, L"TrackTitleTickerTape");
        // Apple gives the title a row of 30. The heavy type is taller and grows upwards.
        if (const auto* row = title ? Find(p->parent) : nullptr)
            Log(L"player-title-room", row, SetLiteral(*row, L"Margin", L"Microsoft.UI.Xaml.Thickness", L"0,-10,0,0"));
    }
    SetLiteral(node, L"FontFamily", L"Microsoft.UI.Xaml.Media.FontFamily", title ? BlockFont : PlainFont);
    SetLiteral(node, L"FontSize", L"Double", title ? L"30" : time ? L"13" : L"17");
    KeepInk(node, title ? StageInk : StageDust);
    Log(L"player-type", &node);
}
