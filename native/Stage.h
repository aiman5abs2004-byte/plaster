// ---- The stage behind the Full-Screen Player ------------------------------------
// One page draws the plaster room, the lyrics and the record straight to the screen,
// behind Apple's own controls. Nothing is copied from the page into the app. A second,
// clear page lies over the cover and passes on what the mouse, touch and keyboard do there.
constexpr wchar_t StageAddress[] = L"http://127.0.0.1:4189/gallery.html";

struct Stage {
    InstanceHandle root = 0, artwork = 0, page = 0, blank = 0;
    bool listening = false, ready = false, shown = false, coverHidden = false, missing = false;
    ULONGLONG giveUpAt = 0;
    wchar_t layout[160]{};
    int lyrics = -1, record = -1;
};
thread_local Stage stage;

void ReceiveFullscreenFormat(const wchar_t* format);
void ReceiveArtworkFinish(const wchar_t* selection);
void InkStage(bool pale, unsigned plaster, bool slowly = false);
void ShowPlasterChoice();
void TurnPages(unsigned wait);
void ForgetLyricSheet();
void ShowStage();
void HideNativeCover(bool hide);

void PostToStage(const wchar_t* message) {
    if (stage.listening && Find(stage.page)) PostArtworkCommand(stage.page, message);
}

// ---- The plaster ----
// One colour for the whole app. The menu in the row of words and the one in the player both end in
// ChoosePlaster. Before anybody has chosen it goes by Windows' own setting. The player's page draws
// the rooms; the app adds its writing and the bare wall, which is all there is before the page's
// first picture. What is kept is the number in the list; versions that knew only two read it as light or dark.
constexpr wchar_t StageWall[] = SOLID(L"#ffeeedea");
constexpr wchar_t ModeKey[] = L"Software\\Plaster", ModeValue[] = L"DarkPlayer";
struct StageChoice { bool known = false; unsigned plaster = BrightPlaster; };
thread_local StageChoice stageChoice;
Color WallOf(unsigned plaster) { return Tinted(plaster, Plasters[plaster].dark ? Color{255,76,74,72} : Color{255,238,237,234}); }

// Everything painted with a shared brush turns with it.
void TintBrush(IUnknown* shared, Color color) {
    const GUID solidBrush = {0xb3865c31,0x37c8,0x55c1,{0x8a,0x72,0xd4,0x1c,0x67,0x64,0x2e,0x2a}};
    using PutColor = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, Color);
    ComRef brush;
    if (shared && SUCCEEDED(shared->QueryInterface(solidBrush, reinterpret_cast<void**>(&brush.value))))
        Slot<PutColor>(brush.value, 7)(brush.value, color);
}
void TintShared(const wchar_t* markup, Color color) { TintBrush(SharedObject(markup), color); }
void PaintStageWall() {
    TintShared(StageWall, WallOf(stageChoice.plaster));
}
unsigned StagePlaster() {
    if (stageChoice.known) return stageChoice.plaster;
    stageChoice.known = true;
    const auto read = [](const wchar_t* key, const wchar_t* name, DWORD& value) {
        DWORD size = sizeof(value);
        return RegGetValueW(HKEY_CURRENT_USER, key, name, RRF_RT_REG_DWORD, nullptr, &value, &size) == ERROR_SUCCESS;
    };
    DWORD value = 0;
    if (read(ModeKey, ModeValue, value)) stageChoice.plaster = value < ARRAYSIZE(Plasters) ? value : DarkPlaster;
    else if (read(L"Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize", L"AppsUseLightTheme", value)) stageChoice.plaster = value ? BrightPlaster : DarkPlaster;
    PaintStageWall();
    return stageChoice.plaster;
}
// ---- The theme ----
// What the player's room is: the walls with the shards, a DJ set on one of the stages, the square between the buildings, or the globe seen from the air. The lists are those of
// colours.js, and the choice is kept beside the colour. Only the player's page has rooms, so nothing else in the app
// has to turn. The stage is remembered while the shards are chosen.
struct ThemeName { const wchar_t *id, *name, *sign; };
constexpr ThemeName Themes[] = {
    {L"shards", L"Shards", L"M 4,17 L 9,5 13,2 15,7 10,18 Z M 16,18 L 20,9 25,6 23,13 19,18 Z"},
    {L"dj", L"DJ Set", L"F0 M 1,4 H 27 V 17 H 1 Z M 3,10.5 A 4,4 0 0 0 11,10.5 A 4,4 0 0 0 3,10.5 Z M 17,10.5 A 4,4 0 0 0 25,10.5 A 4,4 0 0 0 17,10.5 Z M 13,6 V 15 H 15 V 6 Z M 6,10.5 A 1,1 0 0 1 8,10.5 A 1,1 0 0 1 6,10.5 Z M 20,10.5 A 1,1 0 0 1 22,10.5 A 1,1 0 0 1 20,10.5 Z"},
    {L"building", L"Building", L"F0 M 11,18 V 4.5 L 13.4,3.2 V 1 H 14.6 V 3.2 L 17,4.5 V 18 Z M 12.4,6 V 9.6 H 15.6 V 6 Z M 12.4,11 V 14.6 H 15.6 V 11 Z M 2,18 V 8 H 9.6 V 18 Z M 3.4,9.6 V 13.2 H 8.2 V 9.6 Z M 18.4,18 V 6 H 26 V 18 Z M 19.8,7.6 V 12.4 H 24.6 V 7.6 Z"},
    {L"globe", L"Globe", L"F0 M 6,15 A 8.6,8.6 0 1 1 22,15 Z M 6.4,8.2 V 9.2 H 21.6 V 8.2 Z M 5.7,11.6 V 12.6 H 22.3 V 11.6 Z M 3,16.3 H 25 L 23.4,18.4 H 4.6 Z"}};
constexpr ThemeName Stages[] = {
    {L"dj-2026", L"2026", L"M 2,18 V 10 H 7 V 5 H 11 A 3,3 0 0 1 17,5 H 21 V 10 H 26 V 18 Z M 11,18 V 11 A 3,3 0 0 1 17,11 V 18 Z M 4,18 V 14.5 A 1.75,1.75 0 0 1 7.5,14.5 V 18 Z M 20.5,18 V 14.5 A 1.75,1.75 0 0 1 24,14.5 V 18 Z"},
    {L"dj-2018", L"2018", L"F0 M 14,18 L 11,18 11,16 2,9 A 4,4 0 0 1 6,4.5 A 4.6,4.6 0 0 1 14,2 A 4.6,4.6 0 0 1 22,4.5 A 4,4 0 0 1 26,9 L 17,16 17,18 Z M 13.4,15 L 13.4,5 14.6,5 14.6,15 Z M 11.6,14.6 L 7.4,7.2 8.5,6.6 12.7,14.2 Z M 16.4,14.6 L 20.6,7.2 19.5,6.6 15.3,14.2 Z"}};
// One number of the registry that stands for a line of a list.
struct KeptChoice {
    const wchar_t* name;
    DWORD count, value = 0;
    bool read = false;
    DWORD Get() {
        DWORD kept = 0, size = sizeof(kept);
        if (!read && RegGetValueW(HKEY_CURRENT_USER, ModeKey, name, RRF_RT_REG_DWORD, nullptr, &kept, &size) == ERROR_SUCCESS && kept < count) value = kept;
        read = true;
        return value;
    }
    bool Set(DWORD next) {
        if (next >= count || Get() == next) return false;
        value = next;
        const auto kept = RegSetKeyValueW(HKEY_CURRENT_USER, ModeKey, name, REG_DWORD, &value, sizeof(value));
        Log((std::wstring(name) + L"-" + std::to_wstring(next)).c_str(), Find(stage.page), HRESULT_FROM_WIN32(kept));
        return true;
    }
};
thread_local KeptChoice keptTheme{L"PlayerTheme", ARRAYSIZE(Themes)}, keptStage{L"PlayerStage", ARRAYSIZE(Stages)};
bool DjSet() { return keptTheme.Get() == 1; }
const wchar_t* StageRoom() { return DjSet() ? Stages[keptStage.Get()].id : Themes[keptTheme.Get()].id; }
void TellStageTheme() { PostToStage((std::wstring(L"stage-theme:") + StageRoom()).c_str()); }
void ChooseRoom(KeptChoice& choice, unsigned index) {
    if (choice.Set(index)) TellStageTheme();
    ShowPlasterChoice();
}
bool DarkStage() { return Plasters[StagePlaster()].dark; }
void TellStagePlaster() { PostToStage((std::wstring(L"stage-mode:") + Plasters[StagePlaster()].id).c_str()); }
void ChoosePlaster(unsigned plaster, bool inPlayer) {
    if (plaster < ARRAYSIZE(Plasters) && StagePlaster() != plaster) {
        stageChoice.plaster = plaster;
        const DWORD value = plaster;
        const auto kept = RegSetKeyValueW(HKEY_CURRENT_USER, ModeKey, ModeValue, REG_DWORD, &value, sizeof(value));
        PaintStageWall();
        if (!stage.shown) InkStage(DarkStage(), plaster);       // later on the page says when the room has turned
        Log((std::wstring(L"plaster-") + Plasters[plaster].id).c_str(), Find(stage.page), HRESULT_FROM_WIN32(kept));
        TellStagePlaster();
        TurnPages(inPlayer ? 1200 : 0);         // the pages behind an open player wait until its room has turned
    }
    ShowPlasterChoice();
}

class StageReceiver final : public IUnknown {
    LONG refs = 1;
    InstanceHandle page;
public:
    explicit StageReceiver(InstanceHandle browser) : page(browser) {}
    HRESULT STDMETHODCALLTYPE QueryInterface(REFIID iid, void** out) override {
        if (!out) return E_POINTER;
        *out = nullptr;
        if (iid != __uuidof(IUnknown) && iid != WebMessageHandler) return E_NOINTERFACE;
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
    virtual HRESULT STDMETHODCALLTYPE Invoke(IUnknown*, IUnknown* args) {
        if (!args || page != stage.page || !Find(page)) return S_OK;
        std::wstring message;
        if (!ReadPageMessage(args, StageAddress, message)) return S_OK;
        const auto starts = [&](const wchar_t* prefix) { return !message.compare(0, wcslen(prefix), prefix); };
        if (message == L"stage-listening") {
            // A new or reloaded page knows nothing yet: tell it everything again.
            stage.listening = true;
            stage.layout[0] = 0;
            stage.lyrics = stage.record = -1;
            TellStagePlaster();
            TellStageTheme();
            ForgetLyricSheet();
            if (!timer) timer = SetTimer(nullptr, 0, 10, Apply);
        } else if (message == L"stage-ready") {
            stage.ready = true;
            if (timer) KillTimer(nullptr, timer);
            timer = SetTimer(nullptr, 0, 10, Apply);
        }
        else if (starts(L"stage-fps:")) Log(message.c_str(), Find(page));
        else if (starts(L"studio-format:")) ReceiveFullscreenFormat(message.c_str() + 14);
        else if (starts(L"studio-selected:")) ReceiveArtworkFinish(message.c_str() + 16);
        else if (starts(L"stage-ink:")) {
            // pale or dark and, where the walls have a colour, which one
            const auto name = message.find(L':', 10);
            const unsigned plaster = name == message.npos ? BrightPlaster : PlasterCalled(message.substr(name + 1));
            InkStage(starts(L"stage-ink:pale"), plaster < ARRAYSIZE(Plasters) ? plaster : BrightPlaster, true);
        }
        else if (starts(L"studio-mode:")) ChoosePlaster(PlasterCalled(message.substr(12)), true);
        else if (message == L"stage-unavailable") stage.giveUpAt = 0;
        else KeepCustomization(message);
        return S_OK;
    }
};

const Node* PlayerRoot(const Node& part) {
    for (const Node* node = &part; node; node = Find(node->parent))
        if (!wcscmp(node->name, L"MainGrid")) return InFullscreen(*node) ? node : nullptr;
    return nullptr;
}

// True as long as the player has its page.
bool StartStage(const Node& part) {
    const Node* root = PlayerRoot(part);
    if (!root) return false;
    if (stage.root == root->id && Find(stage.page)) return !stage.missing;
    stage = {};
    stage.root = root->id;
    // Until the first picture is there the player is a bare plaster wall.
    SetThemeResource(*root, L"Background", StageWall);
    InkStage(DarkStage(), StagePlaster());
    HRESULT hr = Load((std::wstring(LR"(<WebView2 xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
        xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml" x:Name="StudioStage"
        Grid.RowSpan="16" Grid.ColumnSpan="16" HorizontalAlignment="Stretch" VerticalAlignment="Stretch"
        Opacity="0" IsHitTestVisible="False" IsTabStop="False" DefaultBackgroundColor=")") + ColorText(WallOf(StagePlaster())) + LR"("
        AutomationProperties.AccessibilityView="Raw" Source=")" + StageAddress + L"?mode=" + Plasters[StagePlaster()].id + L"&amp;theme=" + StageRoom() + L"\"/>").c_str(), &stage.page);
    if (SUCCEEDED(hr)) hr = ListenToPage(stage.page, new (std::nothrow) StageReceiver(stage.page));
    if (SUCCEEDED(hr)) hr = AppendToPanel(root->id, stage.page, true);
    Log(L"stage", root, hr);
    if (FAILED(hr)) stage.page = 0;
    stage.giveUpAt = GetTickCount64() + 8000;       // a weak PC may take a while the first time
    return SUCCEEDED(hr);
}

void OpenStage(const Node& artwork) {
    if (!StartStage(artwork) || stage.artwork == artwork.id) return;
    stage.artwork = artwork.id;
    stage.coverHidden = false;
    HideNativeCover(true);
    InstanceHandle pad = 0;
    HRESULT hr = Load(LR"(<WebView2 xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
        xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml" x:Name="StudioArtworkFast" Opacity="0"
        DefaultBackgroundColor="#00000000" Source="http://127.0.0.1:4189/fullscreen-input.html"
        HorizontalAlignment="Stretch" VerticalAlignment="Stretch"/>)", &pad);
    if (SUCCEEDED(hr)) hr = AppendToPanel(artwork.id, pad);
    Log(L"stage-pad", &artwork, hr);
}

// Nothing is playing: the empty room, instead of Apple's dark square with a note.
void OpenEmptyStage(const Node& blank) {
    if (!StartStage(blank) || stage.blank == blank.id) return;
    stage.blank = blank.id;
    Log(L"stage-empty", &blank, SetOpacityOf(blank.id, 0.));
}

// Apple paints a backdrop and a flat cover in the place of the record. The panels keep
// their size and their place, only the paint goes.
void HideNativeCover(bool hide) {
    if (stage.coverHidden == hide || !Find(stage.artwork)) return;
    stage.coverHidden = hide;
    const GUID previewId = {0x84da5a6c,0x0cfa,0x532b,{0x9b,0x15,0xcc,0xd9,0x86,0x37,0x43,0x42}};
    const GUID visualId = {0xc0eeab6c,0xc897,0x5ac6,{0xa1,0xc9,0x63,0xab,0xd5,0x05,0x5b,0x9b}};
    ComRef preview;
    ActivateXaml(L"Microsoft.UI.Xaml.Hosting.ElementCompositionPreview", previewId, preview);
    for (const Node* node = Find(stage.artwork); node && node->id != stage.root; node = Find(node->parent)) {
        ComRef surface, old;
        if (SUCCEEDED(GetInterface(node->id, PanelInterface, &surface.value))) {
            if (SUCCEEDED(Slot<GetObject>(surface.value, 7)(surface.value, &old.value)) && old.value)
                Slot<SetObject>(surface.value, 8)(surface.value, nullptr);
        } else if (SUCCEEDED(GetInterface(node->id, BorderInterface, &surface.value))) {
            if (SUCCEEDED(Slot<GetObject>(surface.value, 10)(surface.value, &old.value)) && old.value)
                Slot<SetObject>(surface.value, 11)(surface.value, nullptr);
        }
        if (node->id != stage.artwork && wcscmp(node->name, L"ActualArtwork")) continue;
        ComRef element, native, visual;
        using GetVisual = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, IUnknown*, IUnknown**);
        using PutScalar = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, float);
        if (preview.value && SUCCEEDED(GetInterface(node->id, ElementInterface, &element.value)) &&
            SUCCEEDED(Slot<GetVisual>(preview.value, 7)(preview.value, element.value, &native.value)) &&
            SUCCEEDED(native.As(visualId, visual))) Slot<PutScalar>(visual.value, 23)(visual.value, hide ? 0.f : 1.f);
    }
    for (size_t i = 0, count = nodes.size(); i < count; ++i) {
        const auto& child = nodes[i];
        if (child.id && child.parent == stage.artwork && wcscmp(child.name, L"StudioArtworkFast")) SetOpacityOf(child.id, hide ? 0. : 1.);
    }
}

// The first picture is ready: the room comes up out of the bare wall.
void ShowStage() {
    ComRef page;
    if (stage.shown || !Find(stage.page) || FAILED(GetInterface(stage.page, ElementInterface, &page.value))) return;
    stage.shown = true;
    HideNativeCover(true);
    // A web view that fades is blended over black; the page has the same wall on top and
    // fades that instead.
    Slot<PutDouble>(page.value, SlotOpacity)(page.value, 1.);
    PostToStage(L"stage-shown:1");
    Log(L"stage-shown", Find(stage.page));
}

// If the page never answers, the player falls back to Apple's own cover.
void WatchStage() {
    if (stage.shown || stage.missing || !Find(stage.page) || GetTickCount64() < stage.giveUpAt) return;
    stage.missing = true;
    HideNativeCover(false);
    if (Find(stage.blank)) SetOpacityOf(stage.blank, 1.);
    Log(L"stage-missing", Find(stage.page), E_FAIL);
}

// With nothing to play there is no record either.
void TellRecord(bool present) {
    if (!stage.listening || stage.record == static_cast<int>(present)) return;
    stage.record = present;
    PostToStage(present ? L"stage-record:1" : L"stage-record:0");
    Log(present ? L"stage-record" : L"stage-no-record", Find(stage.page));
}

// Where Apple's player keeps its cover: the record stands exactly there.
void PlaceStage(double width, double height, const Point2& origin, double artWidth, double artHeight) {
    if (!stage.listening) return;
    wchar_t message[160];
    swprintf(message, ARRAYSIZE(message), L"stage-layout:%.1f,%.1f,%.1f,%.1f,%.1f,%.1f",
        width, height, origin.x, origin.y, artWidth, artHeight);
    if (!wcscmp(message, stage.layout)) return;
    wcscpy_s(stage.layout, message);
    PostToStage(message);
}

// ---- Lyrics --------------------------------------------------------------------
// Apple's own lyric sheet, with the time of every line and word. The page gets the
// whole sheet once per song and the song's clock as it runs; it does the rest itself.
struct LyricFeed {
    InstanceHandle view = 0;
    ComRef model;
    unsigned long long sent = 0;
    ULONGLONG checkAt = 0;
    INT64 time = -1;
    UINT_PTR clock = 0;
};
thread_local LyricFeed feed;
using GetFlag = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, boolean*);
using GetTime = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, INT64*);
using GetInt = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, INT32*);

void ForgetLyricSheet() {
    feed.sent = 0;
    feed.checkAt = 0;
    feed.time = -1;
}

template<typename Visit>
void EachItem(IUnknown* collection, REFIID iterable, REFIID item, unsigned most, Visit visit) {
    ComRef all, step;
    if (!collection || FAILED(collection->QueryInterface(iterable, reinterpret_cast<void**>(&all.value))) ||
        FAILED(Slot<GetObject>(all.value, 6)(all.value, &step.value)) || !step.value) return;
    boolean more = false;
    if (FAILED(Slot<GetFlag>(step.value, 7)(step.value, &more))) return;
    for (unsigned i = 0; more && i < most; ++i) {
        ComRef raw, value;
        if (FAILED(Slot<GetObject>(step.value, 6)(step.value, &raw.value))) return;
        if (SUCCEEDED(raw.As(item, value))) visit(value.value);
        if (FAILED(Slot<GetFlag>(step.value, 8)(step.value, &more))) return;
    }
}
const GUID LyricLines = {0x0da1fdb4,0x6f3b,0x5e51,{0x94,0x96,0x85,0x0e,0x23,0xe8,0x33,0x76}};
const GUID LyricLine = {0xad6b009b,0xe221,0x5827,{0x8a,0x3b,0x85,0xdc,0x8b,0x27,0xdd,0x87}};
const GUID LyricWords = {0xc88bb05a,0x8071,0x5137,{0xb1,0x4c,0x69,0x4e,0x04,0xe8,0x22,0x35}};
const GUID LyricWord = {0x291c0608,0x078a,0x5ca2,{0xbf,0x99,0x7b,0xa6,0xeb,0x15,0x48,0xeb}};

// Changes with the song: a mark over the start and end of every line.
unsigned long long MarkLyrics(IUnknown* lines) {
    unsigned long long mark = 1469598103934665603ull;
    EachItem(lines, LyricLines, LyricLine, 600, [&](IUnknown* line) {
        INT64 start = 0, end = 0;
        Slot<GetTime>(line, 17)(line, &start);
        Slot<GetTime>(line, 6)(line, &end);
        for (const INT64 part : {start, end}) mark = (mark ^ static_cast<unsigned long long>(part)) * 1099511628211ull;
    });
    return mark | 1;
}

void AddQuoted(std::wstring& out, const std::wstring& text) {
    out += L'"';
    for (const wchar_t c : text) {
        if (c == L'"' || c == L'\\') out += L'\\';
        out += c < 32 ? L' ' : c;
    }
    out += L'"';
}

std::wstring WriteLyrics(IUnknown* lines, unsigned long long mark) {
    std::wstring sheet = L"stage-sheet:{\"key\":\"" + std::to_wstring(mark) + L"\",\"lines\":[";
    bool firstLine = true;
    EachItem(lines, LyricLines, LyricLine, 600, [&](IUnknown* line) {
        INT64 start = 0, end = 0;
        boolean instrumental = false, timed = false;
        Slot<GetTime>(line, 17)(line, &start);
        Slot<GetTime>(line, 6)(line, &end);
        Slot<GetFlag>(line, 13)(line, &instrumental);
        Slot<GetFlag>(line, 22)(line, &timed);
        if (!firstLine) sheet += L',';
        firstLine = false;
        sheet += L'[' + std::to_wstring(start / 10000) + L',' + std::to_wstring(end / 10000) + L',';
        AddQuoted(sheet, ReadString(line, 20));
        sheet += instrumental ? L",1," : L",0,";
        std::wstring words;
        ComRef list;
        if (timed && SUCCEEDED(Slot<GetObject>(line, 19)(line, &list.value)))
            EachItem(list.value, LyricWords, LyricWord, 200, [&](IUnknown* word) {
                INT32 begin = 0, finish = 0;
                boolean space = false;
                Slot<GetInt>(word, 14)(word, &begin);
                Slot<GetInt>(word, 16)(word, &finish);
                Slot<GetFlag>(word, 12)(word, &space);
                words += words.empty() ? L"[[" : L",[";
                AddQuoted(words, ReadString(word, 6));
                words += L',' + std::to_wstring(begin) + L',' + std::to_wstring(finish) + (space ? L",1]" : L",0]");
            });
        sheet += words.empty() ? L"null]" : words + L"]]";
    });
    return sheet + L"]}";
}

bool OpenLyricModel() {
    const GUID viewId = {0x5624806d,0xdc72,0x5b58,{0xaa,0x8e,0x07,0xf5,0xfe,0x7d,0x4e,0x1b}};
    const GUID modelId = {0xa454ea99,0x2dc3,0x540f,{0x88,0x3a,0x05,0xe1,0xeb,0x4f,0xa2,0xae}};
    feed.model = {};
    const Node* view = Find(feed.view);
    if (!view || !PlayerRoot(*view) || PlayerRoot(*view)->id != stage.root) {
        feed.view = 0;
        for (const auto& node : nodes) {
            if (!node.id || wcscmp(node.type, L"AMP.UI.Views.KaraokeLyricsView")) continue;
            const Node* root = PlayerRoot(node);
            if (root && root->id == stage.root) { feed.view = node.id; break; }
        }
    }
    ComRef control, model;
    return feed.view && SUCCEEDED(GetInterface(feed.view, viewId, &control.value)) &&
        SUCCEEDED(Slot<GetObject>(control.value, 22)(control.value, &model.value)) &&
        SUCCEEDED(model.As(modelId, feed.model));
}

void CALLBACK FeedLyricClock(HWND, UINT, UINT_PTR id, DWORD) {
    if (!Find(stage.page) || !feed.model.value) {
        KillTimer(nullptr, id);
        feed.clock = 0;
        return;
    }
    INT64 now = -1;
    if (!stage.listening || FAILED(Slot<GetTime>(feed.model.value, 7)(feed.model.value, &now)) || now == feed.time) return;
    feed.time = now;
    wchar_t message[64];
    swprintf(message, ARRAYSIZE(message), L"stage-clock:%.1f", now / 10000.);
    PostToStage(message);
}

void FeedLyrics() {
    if (!stage.listening || !Find(stage.page)) return;
    // Apple's own lyrics button still decides whether there are any.
    ComRef source;
    INT visibility = 1;
    using GetVisibility = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, INT*);
    if (SUCCEEDED(GetInterface(fullscreenLayout.lyrics, ElementInterface, &source.value)))
        Slot<GetVisibility>(source.value, 23)(source.value, &visibility);
    const int wanted = visibility == 0;
    if (wanted != stage.lyrics) {
        stage.lyrics = wanted;
        PostToStage(wanted ? L"stage-lyrics:1" : L"stage-lyrics:0");
    }
    const auto now = GetTickCount64();
    if (now < feed.checkAt) return;
    feed.checkAt = now + 250;
    unsigned long long mark = 1;
    ComRef lines;
    boolean timed = false, complete = false;
    if (OpenLyricModel()) {
        Slot<GetFlag>(feed.model.value, 10)(feed.model.value, &timed);
        Slot<GetFlag>(feed.model.value, 11)(feed.model.value, &complete);
        if (timed && complete && SUCCEEDED(Slot<GetObject>(feed.model.value, 12)(feed.model.value, &lines.value)) && lines.value)
            mark = MarkLyrics(lines.value);
    }
    if (mark != feed.sent) {
        feed.sent = mark;
        const std::wstring sheet = mark == 1 ? L"stage-sheet:{\"key\":\"\",\"lines\":[]}" : WriteLyrics(lines.value, mark);
        PostToStage(sheet.c_str());
        Log(L"lyric-sheet", Find(feed.view), static_cast<HRESULT>(sheet.size()));
        feed.time = -1;
    }
    // The page runs its own clock; this only keeps it right.
    if (feed.model.value && !feed.clock) feed.clock = SetTimer(nullptr, 0, 48, FeedLyricClock);
}
