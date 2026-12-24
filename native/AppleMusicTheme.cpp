#include <windows.h>
#include <windowsx.h>
#include <ocidl.h>
#include <xamlom.h>
#include <winstring.h>
#include <cstdio>
#include <cwchar>
#include <cmath>
#include <new>
#include <deque>
#include <unordered_map>
#include <vector>
#include <string>
#include <algorithm>
#include <chrono>
#include <utility>

namespace {
const CLSID ThemeClass = {0xe48217d2,0xce26,0x40cf,{0xb8,0x1b,0xa1,0x48,0x6f,0x16,0x37,0x36}};
const GUID ReaderInterface = {0x82a4cd9e,0x435e,0x5aeb,{0x8c,0x4f,0x30,0x0c,0xec,0xe4,0x5c,0xae}};
const GUID PanelInterface = {0x27a1b418,0x56f3,0x525e,{0xb8,0x83,0xce,0xfe,0xd9,0x05,0xee,0xd3}};
const GUID AppleListView = {0x9b6924a1,0xad59,0x54d9,{0x99,0xf8,0x2a,0x75,0x87,0xcd,0x89,0x3b}};
const GUID ElementInterface = {0xc3c01020,0x320c,0x5cf6,{0x9d,0x24,0xd3,0x96,0xbb,0xfa,0x4d,0x8b}};
const GUID FrameworkElement = {0xfe08f13d,0xdc6a,0x5495,{0xad,0x44,0xc2,0xd8,0xd2,0x18,0x63,0xb0}};
const GUID BorderInterface = {0x1ca13b47,0xff5c,0x5abc,{0xa4,0x11,0xa1,0x77,0xdf,0x94,0x82,0xa9}};
const GUID ElementVectorInterface = {0xea4a1af0,0x4286,0x5f11,{0x81,0x42,0x6b,0x01,0x69,0xf4,0xe9,0xde}};
const GUID WebViewInterface = {0x2b2c76c2,0x997c,0x5069,{0xa8,0xf0,0x9b,0x84,0xcd,0x7e,0x62,0x4b}};
const GUID WebMessageHandler = {0xa45bf5ce,0x5896,0x55ab,{0x88,0xe2,0xc6,0x22,0xbe,0x25,0xe0,0x9c}};
const GUID WebCore2 = {0x578cb133,0x2873,0x5408,{0xbd,0x9e,0x38,0x9b,0xbe,0x9f,0xa7,0xfa}};
const GUID WebCore17 = {0x2345f9db,0x5488,0x559a,{0x82,0xaf,0x90,0x86,0xcc,0x4f,0x79,0x88}};
const GUID WebEnvironment12 = {0x82531ddb,0xbe63,0x5254,{0x81,0x2f,0x88,0x0d,0x9f,0x0e,0xc5,0x4e}};
const GUID TextBlockInterface = {0x1ac8d84f,0x392c,0x5c7e,{0x83,0xf5,0xa5,0x3e,0x3b,0xf0,0xab,0xb0}};
HMODULE module;
IXamlDiagnostics* diagnostics;
IVisualTreeService3* tree;

struct XamlReader : IInspectable {
    virtual HRESULT STDMETHODCALLTYPE Load(HSTRING markup, IInspectable** result) = 0;
};

struct Node {
    InstanceHandle id;
    InstanceHandle parent;
    UINT index;
    wchar_t type[128];
    wchar_t name[96];
    bool pending;
    bool embedded;
    bool glyphStyled;
    bool playerStyled;
    unsigned char buttonStyled;     // 1 bare, 2 the solid play block, 3 the play block of a page, 4 outlined
    unsigned char pageTone;         // of a page: 1 kept light, 2 follows its large picture
    IUnknown* navigationFill;
    bool libraryDismissHook;
    bool fullscreenHook;
    bool xmbStyled;
    bool cardWatched;
    unsigned char shellPasses;
    IUnknown* frameReceiver;
    // Cached ancestry (sidebar / fullscreen / tracklist). Theme passes ask these
    // questions for every node; walking up to 64 parents each time made a single
    // fullscreen pass cost a whole frame.
    mutable unsigned zoneGeneration;
    mutable unsigned char zones;
};
// WinUI can keep large library views alive behind the fullscreen window.
// Keep node addresses stable as the tree grows and recycle removed slots.
thread_local std::deque<Node> nodes;
thread_local std::unordered_map<InstanceHandle, Node*> activeNodes;
thread_local std::vector<Node*> freeNodes;
thread_local UINT_PTR timer;
thread_local unsigned treeChanges;

void Log(const wchar_t* event, const Node* node = nullptr, HRESULT result = S_OK) {
    // The file stays open: opening and closing it for every line takes forty times as long.
    static const HANDLE file = [] {
        wchar_t path[MAX_PATH];
        const DWORD length = GetModuleFileNameW(module, path, MAX_PATH);
        wchar_t* leaf = length && length < MAX_PATH ? wcsrchr(path, L'\\') : nullptr;
        if (!leaf || leaf - path + 26 >= MAX_PATH) return INVALID_HANDLE_VALUE;
        wcscpy(leaf + 1, L"apple-music-native.log");
        return CreateFileW(path, FILE_APPEND_DATA, FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE,
            nullptr, OPEN_ALWAYS, FILE_ATTRIBUTE_NORMAL, nullptr);
    }();
    if (file == INVALID_HANDLE_VALUE) return;
    wchar_t line[480];
    swprintf(line, 480, L"%ls\t%llx\t%llx\t%u\t%ls\t%ls\t0x%08lx\r\n", event,
        node ? node->id : 0, node ? node->parent : 0, node ? node->index : 0,
        node ? node->type : L"", node ? node->name : L"", static_cast<unsigned long>(result));
    char utf8[1900];
    const int count = WideCharToMultiByte(CP_UTF8, 0, line, -1, utf8, sizeof(utf8), nullptr, nullptr);
    DWORD written;
    if (count > 1) WriteFile(file, utf8, count - 1, &written, nullptr);
}

Node* Find(InstanceHandle id) {
    const auto found = activeNodes.find(id);
    return found == activeNodes.end() ? nullptr : found->second;
}

thread_local unsigned zoneGeneration = 1;
enum : unsigned char { ZoneSidebar = 1, ZoneFullscreen = 2, ZoneTracklist = 4, ZoneStudio = 8, ZoneTransport = 16, ZoneMini = 32 };

unsigned char NodeZones(const Node& node) {
    if (node.zoneGeneration == zoneGeneration) return node.zones;
    unsigned char zones = 0;
    const Node* current = &node;
    bool complete = false;
    for (int depth = 0; current; ++depth) {
        if (depth >= 120) { complete = true; break; }
        if (!wcscmp(current->name, L"MainSidebar")) zones |= ZoneSidebar;
        if (!wcscmp(current->name, L"TransportBar")) zones |= ZoneTransport;
        if (!wcscmp(current->type, L"AMP.UI.Views.MiniPlayerView")) zones |= ZoneMini;
        if (!wcsncmp(current->name, L"Studio", 6)) zones |= ZoneStudio;     // everything this theme adds
        if (wcsstr(current->type, L"FullScreenPlayer")) zones |= ZoneFullscreen;
        if (!wcscmp(current->type, L"AMP.UI.Views.TracklistGrid")) zones |= ZoneTracklist;
        if (!current->parent) { complete = true; break; }
        current = Find(current->parent);
    }
    // A parent that is not registered yet can still arrive; only cache whole chains.
    if (complete) {
        node.zones = zones;
        node.zoneGeneration = zoneGeneration;
    }
    return zones;
}

bool InFullscreen(const Node& node) { return NodeZones(node) & ZoneFullscreen; }
bool InSidebar(const Node& node) { return NodeZones(node) & ZoneSidebar; }
bool InTracklist(const Node& node) { return NodeZones(node) & ZoneTracklist; }
HRESULT Load(const wchar_t* markup, InstanceHandle* handle) {
    HMODULE xaml = GetModuleHandleW(L"Microsoft.UI.Xaml.dll");
    HMODULE combase = GetModuleHandleW(L"combase.dll");
    if (!xaml || !combase) return HRESULT_FROM_WIN32(ERROR_MOD_NOT_FOUND);
    using Activate = HRESULT (WINAPI*)(HSTRING, IUnknown**);
    using CreateString = HRESULT (WINAPI*)(PCNZWCH, UINT32, HSTRING*);
    using DeleteString = HRESULT (WINAPI*)(HSTRING);
    const auto activate = reinterpret_cast<Activate>(GetProcAddress(xaml, "DllGetActivationFactory"));
    const auto create = reinterpret_cast<CreateString>(GetProcAddress(combase, "WindowsCreateString"));
    const auto remove = reinterpret_cast<DeleteString>(GetProcAddress(combase, "WindowsDeleteString"));
    if (!activate || !create || !remove) return HRESULT_FROM_WIN32(ERROR_PROC_NOT_FOUND);
    const wchar_t name[] = L"Microsoft.UI.Xaml.Markup.XamlReader";
    HSTRING className = nullptr;
    HRESULT result = create(name, ARRAYSIZE(name) - 1, &className);
    IUnknown* factory = nullptr;
    if (SUCCEEDED(result)) result = activate(className, &factory);
    remove(className);
    if (FAILED(result)) return result;
    XamlReader* reader = nullptr;
    result = factory->QueryInterface(ReaderInterface, reinterpret_cast<void**>(&reader));
    factory->Release();
    if (FAILED(result)) return result;
    HSTRING input = nullptr;
    result = create(markup, static_cast<UINT>(wcslen(markup)), &input);
    IInspectable* value = nullptr;
    if (SUCCEEDED(result)) result = reader->Load(input, &value);
    remove(input);
    reader->Release();
    if (SUCCEEDED(result) && value) {
        result = diagnostics->RegisterInstance(value, handle);
        value->Release();
    }
    return result;
}

// Finding a property's number means listing everything the element has, which takes several
// milliseconds. The numbers are the same for every element of one type, so one listing is
// kept for each type.
using PropertyNumbers = std::unordered_map<std::wstring, UINT>;
thread_local std::unordered_map<std::wstring, PropertyNumbers> propertyNumbers;

PropertyNumbers ListProperties(InstanceHandle handle) {
    PropertyNumbers numbers;
    UINT sourceCount = 0, valueCount = 0;
    PropertyChainSource* sources = nullptr;
    PropertyChainValue* values = nullptr;
    if (FAILED(tree->GetPropertyValuesChain(handle, &sourceCount, &sources, &valueCount, &values))) return numbers;
    for (UINT i = 0; i < valueCount; ++i) {
        const auto& value = values[i];
        if (value.PropertyName && !(value.MetadataBits & IsPropertyReadOnly)) numbers.emplace(value.PropertyName, value.Index);
        SysFreeString(value.Type);
        SysFreeString(value.DeclaringType);
        SysFreeString(value.ValueType);
        SysFreeString(value.ItemType);
        SysFreeString(value.Value);
        SysFreeString(value.PropertyName);
    }
    for (UINT i = 0; i < sourceCount; ++i) {
        SysFreeString(sources[i].TargetType);
        SysFreeString(sources[i].Name);
        SysFreeString(sources[i].SrcInfo.FileName);
        SysFreeString(sources[i].SrcInfo.Hash);
    }
    CoTaskMemFree(sources);
    CoTaskMemFree(values);
    return numbers;
}

bool PropertyIndex(InstanceHandle handle, const wchar_t* name, UINT* index) {
    const Node* node = Find(handle);
    if (!node || !*node->type) {
        const auto numbers = ListProperties(handle);
        const auto found = numbers.find(name);
        if (found == numbers.end()) return false;
        *index = found->second;
        return true;
    }
    auto& known = propertyNumbers[node->type];
    auto found = known.find(name);
    if (found == known.end()) {      // a type not seen yet, or a property only this element has
        for (auto& entry : ListProperties(handle)) known.insert(entry);
        found = known.find(name);
        if (found == known.end()) return false;
    }
    *index = found->second;
    return true;
}

HRESULT SetXaml(const Node& node, const wchar_t* property, const wchar_t* xaml) {
    UINT index;
    if (!PropertyIndex(node.id, property, &index)) return HRESULT_FROM_WIN32(ERROR_NOT_FOUND);
    InstanceHandle value = 0;
    HRESULT result = Load(xaml, &value);
    if (SUCCEEDED(result) && value) result = tree->SetProperty(node.id, value, index);
    return result;
}

HRESULT SetLiteral(const Node& node, const wchar_t* property, const wchar_t* type, const wchar_t* text) {
    UINT index;
    if (!PropertyIndex(node.id, property, &index)) return HRESULT_FROM_WIN32(ERROR_NOT_FOUND);
    BSTR valueType = SysAllocString(type);
    BSTR literal = SysAllocString(text);
    InstanceHandle value = 0;
    HRESULT result = valueType && literal ? tree->CreateInstance(valueType, literal, &value) : E_OUTOFMEMORY;
    SysFreeString(valueType);
    SysFreeString(literal);
    if (SUCCEEDED(result) && value) result = tree->SetProperty(node.id, value, index);
    return result;
}

HRESULT GetInterface(InstanceHandle handle, REFIID iid, IUnknown** result) {
    IInspectable* object = nullptr;
    HRESULT hr = diagnostics->GetIInspectableFromHandle(handle, &object);
    if (FAILED(hr) || !object) return FAILED(hr) ? hr : E_POINTER;
    hr = object->QueryInterface(iid, reinterpret_cast<void**>(result));
    object->Release();
    return hr;
}

template<typename Method>
Method Slot(IUnknown* object, UINT index) {
    return reinterpret_cast<Method>((*reinterpret_cast<void***>(object))[index]);
}

struct ComRef {
    IUnknown* value = nullptr;
    ComRef() = default;
    ComRef(const ComRef&) = delete;
    ComRef& operator=(const ComRef&) = delete;
    ComRef(ComRef&& other) noexcept : value(other.Take()) {}
    ComRef& operator=(ComRef&& other) noexcept {
        if (this != &other) {
            if (value) value->Release();
            value = other.Take();
        }
        return *this;
    }
    ~ComRef() { if (value) value->Release(); }
    HRESULT As(REFIID iid, ComRef& out) const {
        return value ? value->QueryInterface(iid, reinterpret_cast<void**>(&out.value)) : E_POINTER;
    }
    IUnknown* Take() {
        IUnknown* result = value;
        value = nullptr;
        return result;
    }
};

struct Color { unsigned char alpha, red, green, blue; };
using GetObject = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, IUnknown**);
using SetObject = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, IUnknown*);

HRESULT ActivateXaml(const wchar_t* className, REFIID iid, ComRef& result) {
    const auto xaml = GetModuleHandleW(wcsstr(className, L"Microsoft.UI.Composition.") == className ?
        L"dcompi.dll" : L"Microsoft.UI.Xaml.dll");
    const auto combase = GetModuleHandleW(L"combase.dll");
    if (!xaml || !combase) return E_FAIL;
    using Activate = HRESULT (WINAPI*)(HSTRING, IUnknown**);
    using CreateString = HRESULT (WINAPI*)(PCNZWCH, UINT32, HSTRING*);
    using DeleteString = HRESULT (WINAPI*)(HSTRING);
    const auto activate = reinterpret_cast<Activate>(GetProcAddress(xaml, "DllGetActivationFactory"));
    const auto create = reinterpret_cast<CreateString>(GetProcAddress(combase, "WindowsCreateString"));
    const auto remove = reinterpret_cast<DeleteString>(GetProcAddress(combase, "WindowsDeleteString"));
    if (!activate || !create || !remove) return E_FAIL;
    HSTRING name = nullptr;
    HRESULT hr = create(className, static_cast<UINT32>(wcslen(className)), &name);
    ComRef factory;
    if (SUCCEEDED(hr)) hr = activate(name, &factory.value);
    remove(name);
    return SUCCEEDED(hr) ? factory.As(iid, result) : hr;
}

// ---- The look ------------------------------------------------------------------
// White plaster walls with letters cast in the same plaster, black ash for whatever is
// chosen, hard edges, and one slab of dark concrete at the bottom of the window. In dark
// plaster whatever is chosen is pale. The other colours are casts of these two (Colours.h).
#define SOLID(color) LR"(<SolidColorBrush xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation" Color=")" color LR"("/>)"
constexpr wchar_t ClearSurface[] = SOLID(L"Transparent");
// These belong to the pages and change with them; PagePaints in Browsing.h has both colours.
constexpr wchar_t PlasterWall[] = SOLID(L"#FFEEEDEA");
constexpr wchar_t PlasterFace[] = SOLID(L"#FFF7F6F4");
constexpr wchar_t AshInk[] = SOLID(L"#FF151617");
constexpr wchar_t DustInk[] = SOLID(L"#ff626160");          // 5.3 to 1 on the wall, 4.6 on a tile
constexpr wchar_t BlockInk[] = SOLID(L"#F2F1EE");            // the sign left open in a block of ash
constexpr wchar_t WallJoint[] = SOLID(L"#151617");           // the gap between two pieces of the wall
constexpr wchar_t MenuFace[] = SOLID(L"#F7F6F4"), MenuEdge[] = SOLID(L"#fF151617");
constexpr wchar_t QuestionFace[] = SOLID(L"#FfFFFFFf");
constexpr wchar_t PageTrack[] = SOLID(L"#40151617"), MiniTrack[] = SOLID(L"#42151617");
// These are the same on light and on dark walls; they are cast in the colour of the walls as well.
constexpr wchar_t ConcreteFace[] = SOLID(L"#FF2B2B2C");
constexpr wchar_t ConcreteEdge[] = SOLID(L"#FF5A5A5C");
constexpr wchar_t PaleInk[] = SOLID(L"#FFF2F1EE");
constexpr wchar_t PaleDustInk[] = SOLID(L"#FFA9A8A4");
constexpr wchar_t PictureDustInk[] = SOLID(L"#FFD6D5D1");    // the same on a picture, which can be bright
constexpr wchar_t CoalInk[] = SOLID(L"#ff151617");           // the sign in a pale block
constexpr wchar_t BlockFont[] = L"Franklin Gothic Heavy,ms-appdata:///local/StudioFonts/ArchivoBlack-Regular.ttf#Archivo Black,ms-appx:///AMP.UI.Controls/Assets/SFHello.ttc#SF Hello";
constexpr wchar_t PlainFont[] = L"ms-appx:///AMP.UI.Controls/Assets/SFHello.ttc#SF Hello";   // the app's own
#define PIECES L"http://127.0.0.1:4189/plaster/"           // the cast words and the broken wall
// A flat button: no frame and no rounding, only a light tint of its own ink under the pointer.
constexpr wchar_t SlabButtonTemplate[] = LR"(<Button.Template><ControlTemplate TargetType="Button">
  <Grid Background="{TemplateBinding Background}">
    <VisualStateManager.VisualStateGroups><VisualStateGroup x:Name="CommonStates">
      <VisualState x:Name="Normal"/>
      <VisualState x:Name="PointerOver"><VisualState.Setters><Setter Target="Tint.Opacity" Value=".12"/></VisualState.Setters></VisualState>
      <VisualState x:Name="Pressed"><VisualState.Setters><Setter Target="Tint.Opacity" Value=".24"/></VisualState.Setters></VisualState>
      <VisualState x:Name="Disabled"><VisualState.Setters><Setter Target="Face.Opacity" Value=".4"/></VisualState.Setters></VisualState>
    </VisualStateGroup></VisualStateManager.VisualStateGroups>
    <Border x:Name="Tint" Background="{TemplateBinding Foreground}" Opacity="0"/>
    <ContentPresenter x:Name="Face" Content="{TemplateBinding Content}" Foreground="{TemplateBinding Foreground}"
      HorizontalAlignment="Center" VerticalAlignment="Center"/>
  </Grid></ControlTemplate></Button.Template>)";

// Shared values are made once and held for good.
IUnknown* SharedObject(const wchar_t* markup) {
    thread_local std::unordered_map<const wchar_t*, IUnknown*> kept;
    auto& object = kept[markup];
    InstanceHandle handle = 0;
    if (!object && SUCCEEDED(Load(markup, &handle))) GetInterface(handle, __uuidof(IUnknown), &object);
    return object;
}

// Where each kind of element keeps its brushes. The writing slot follows the reading one.
struct BrushPlace { GUID id; UINT background, edge, fill, ink; };
const BrushPlace BrushPlaces[] = {
    {BorderInterface, 10, 6, 0, 0}, {PanelInterface, 7, 0, 0, 0}, {TextBlockInterface, 0, 0, 0, 18},
    {{0xc4496219,0x9014,0x58a1,{0xb4,0xad,0xc5,0x04,0x49,0x13,0xa5,0xbb}}, 0, 10, 0, 0},       // Grid
    {{0x075e6ca8,0xda46,0x5ec6,{0x8c,0x64,0x03,0xb3,0xdd,0xea,0xf7,0x4f}}, 52, 44, 0, 26},     // ContentPresenter
    {{0x857d6e8a,0xd45a,0x5c69,{0xa9,0x9c,0xbf,0x6a,0x5c,0x54,0xfb,0x38}}, 40, 46, 0, 24},     // Control
    {{0x18f69350,0x279e,0x50ea,{0x8d,0x23,0x13,0x8e,0x71,0x7e,0xd9,0x39}}, 0, 0, 0, 6},        // IconElement
    {{0x9941aad3,0x6af2,0x5ba2,{0x90,0x85,0x85,0x06,0xd5,0xf2,0x48,0x5e}}, 0, 0, 6, 0}};       // Shape

UINT FindBrush(InstanceHandle id, const wchar_t* property, ComRef& element) {
    for (const auto& place : BrushPlaces) {
        const UINT slot = !wcscmp(property, L"Background") ? place.background : !wcscmp(property, L"BorderBrush") ? place.edge :
            !wcscmp(property, L"Fill") ? place.fill : !wcscmp(property, L"Foreground") ? place.ink : 0;
        if (slot && SUCCEEDED(GetInterface(id, place.id, &element.value))) return slot;
    }
    return 0;
}

HRESULT PutBrush(InstanceHandle id, const wchar_t* property, IUnknown* object) {
    const GUID brushId = {0x2de3cb83,0x1329,0x5679,{0x88,0xf8,0xc8,0x22,0xbc,0x54,0x42,0xcb}};
    ComRef element, brush;
    const UINT slot = object ? FindBrush(id, property, element) : 0;
    if (!slot || FAILED(object->QueryInterface(brushId, reinterpret_cast<void**>(&brush.value)))) return E_NOINTERFACE;
    return Slot<SetObject>(element.value, slot + 1)(element.value, brush.value);
}

// Whether an element paints anything here, asked of the element itself.
bool Paints(const Node& node, const wchar_t* property) {
    ComRef element, brush;
    const UINT slot = FindBrush(node.id, property, element);
    return slot && SUCCEEDED(Slot<GetObject>(element.value, slot)(element.value, &brush.value)) && brush.value;
}

HRESULT SetThemeResource(const Node& node, const wchar_t* property, const wchar_t* markup) {
    auto* object = SharedObject(markup);
    if (!object) return E_FAIL;
    if (!wcsstr(property, L"Template") && SUCCEEDED(PutBrush(node.id, property, object))) return S_OK;
    UINT index;
    if (!PropertyIndex(node.id, property, &index)) return HRESULT_FROM_WIN32(ERROR_NOT_FOUND);
    // The diagnostics service forgets a value once nothing on screen uses it, so it gets a
    // new number for it each time.
    ComRef inspectable;
    InstanceHandle handle = 0;
    HRESULT hr = object->QueryInterface(__uuidof(IInspectable), reinterpret_cast<void**>(&inspectable.value));
    if (SUCCEEDED(hr)) hr = diagnostics->RegisterInstance(reinterpret_cast<IInspectable*>(inspectable.value), &handle);
    return SUCCEEDED(hr) ? tree->SetProperty(node.id, handle, index) : hr;
}

// The colour of a part, if it is a plain one.
bool ReadPaint(InstanceHandle id, const wchar_t* property, Color& color) {
    const GUID solidBrush = {0xb3865c31,0x37c8,0x55c1,{0x8a,0x72,0xd4,0x1c,0x67,0x64,0x2e,0x2a}};
    ComRef element, brush, solid;
    const UINT slot = FindBrush(id, property, element);
    return slot && SUCCEEDED(Slot<GetObject>(element.value, slot)(element.value, &brush.value)) && brush.value && SUCCEEDED(brush.As(solidBrush, solid)) &&
        SUCCEEDED(Slot<HRESULT (STDMETHODCALLTYPE*)(IUnknown*, Color*)>(solid.value, 6)(solid.value, &color));
}

void ClearPaint(const Node& node, const wchar_t* property) {
    if (Paints(node, property)) SetThemeResource(node, property, ClearSurface);
}

bool ThemeMotionEnabled() {
    BOOL animations = TRUE;
    SystemParametersInfoW(SPI_GETCLIENTAREAANIMATION, 0, &animations, 0);
    return animations;
}

HRESULT CreateXamlObject(const wchar_t* className, ComRef& instance) {
    const GUID factoryInterface = {0x00000035,0,0,{0xc0,0,0,0,0,0,0,0x46}};
    ComRef factory;
    const HRESULT hr = ActivateXaml(className, factoryInterface, factory);
    return SUCCEEDED(hr) ? Slot<GetObject>(factory.value, 6)(factory.value, &instance.value) : hr;
}

// Implicit transitions run on the compositor, so they stay smooth while the app works.
constexpr INT64 Milliseconds = 10000;
HRESULT CreateMotionTransition(const wchar_t* className, INT64 duration, ComRef& transition) {
    HRESULT hr = CreateXamlObject(className, transition);
    using SetDuration = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, INT64);
    if (SUCCEEDED(hr)) hr = Slot<SetDuration>(transition.value, 7)(transition.value, duration);
    if (FAILED(hr)) transition = {};
    return hr;
}

// ---- Small helpers around the app's own objects ----------------------------------
struct Vector3 { float x, y, z; };
struct Matrix4 { float values[16]; };
struct Point2 { float x, y; };
struct Edges { double left, top, right, bottom; };
using PutDouble = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, double);
using PutInt = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, INT);
using PutFlag = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, boolean);
using PutVector = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, Vector3);
using PutMatrix = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, Matrix4);
// Setters of UIElement, by their place in its interface.
enum : UINT { SlotOpacity = 10, SlotHitTest = 22, SlotVisibility = 24, SlotOpacityTransition = 88, SlotTranslation = 90,
    SlotTranslationTransition = 92, SlotScale = 98, SlotScaleTransition = 100, SlotTransformMatrix = 102, SlotCenterPoint = 104, SlotFocusState = 115, SlotGotFocus = 134, SlotUpdateLayout = 220,
    SlotFocus = 226 };

struct RuntimeStrings {
    HRESULT (WINAPI* create)(PCNZWCH, UINT32, HSTRING*) = nullptr;
    PCWSTR (WINAPI* read)(HSTRING, UINT32*) = nullptr;
    HRESULT (WINAPI* remove)(HSTRING) = nullptr;
};
const RuntimeStrings& Strings() {
    static const RuntimeStrings strings = [] {
        RuntimeStrings found;
        const HMODULE combase = GetModuleHandleW(L"combase.dll");
        found.create = reinterpret_cast<decltype(found.create)>(GetProcAddress(combase, "WindowsCreateString"));
        found.read = reinterpret_cast<decltype(found.read)>(GetProcAddress(combase, "WindowsGetStringRawBuffer"));
        found.remove = reinterpret_cast<decltype(found.remove)>(GetProcAddress(combase, "WindowsDeleteString"));
        return found;
    }();
    return strings;
}

HRESULT RuntimeFactory(const wchar_t* name, REFIID iid, ComRef& result) {
    using Get = HRESULT (WINAPI*)(HSTRING, REFIID, void**);
    const auto get = reinterpret_cast<Get>(GetProcAddress(GetModuleHandleW(L"combase.dll"), "RoGetActivationFactory"));
    HSTRING text = nullptr;
    HRESULT hr = Strings().create(name, static_cast<UINT32>(wcslen(name)), &text);
    if (SUCCEEDED(hr)) hr = get(text, iid, reinterpret_cast<void**>(&result.value));
    Strings().remove(text);
    return hr;
}

std::wstring ReadString(IUnknown* object, UINT slot) {
    using GetString = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, HSTRING*);
    HSTRING value = nullptr;
    if (!object || FAILED(Slot<GetString>(object, slot)(object, &value))) return {};
    std::wstring text = Strings().read(value, nullptr);
    Strings().remove(value);
    return text;
}
std::wstring ReadText(IUnknown* block) { return ReadString(block, 26); }
std::wstring ReadNodeText(const Node& node) {
    ComRef block;
    return SUCCEEDED(GetInterface(node.id, TextBlockInterface, &block.value)) ? ReadText(block.value) : std::wstring{};
}

// A named part of something this theme loaded itself.
bool FindPart(InstanceHandle root, const wchar_t* name, REFIID iid, ComRef& part) {
    using FindNamed = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, HSTRING, IUnknown**);
    ComRef frame, found;
    HSTRING text = nullptr;
    if (FAILED(GetInterface(root, FrameworkElement, &frame.value)) ||
        FAILED(Strings().create(name, static_cast<UINT32>(wcslen(name)), &text))) return false;
    const HRESULT hr = Slot<FindNamed>(frame.value, 77)(frame.value, text, &found.value);
    Strings().remove(text);
    return SUCCEEDED(hr) && found.value && SUCCEEDED(found.As(iid, part));
}

// The pages are in the mode that was chosen and the bar is dark, whatever Windows is set to.
enum : INT { ThemeLight = 1, ThemeDark = 2 };
// TypedEventHandler<FrameworkElement, Object>
constexpr GUID ThemeChangeHandler = {0x53876073,0xbe4f,0x5dac,{0x9a,0xe0,0x01,0x5d,0xb6,0xe4,0x0c,0x74}};
// DependencyPropertyChangedCallback
constexpr GUID PropertyChangeHandler = {0xf055bb21,0x219b,0x5b0c,{0x80,0x5d,0xbc,0xae,0xda,0xe1,0x54,0x58}};
constexpr GUID PlainEventHandler = {0xc50898f6,0xc536,0x5f47,{0x85,0x83,0x8b,0x2c,0x24,0x38,0xa1,0x3b}};
constexpr GUID ModelChangeHandler = {0xe3de52f6,0x1e32,0x5da6,{0xbb,0x2d,0xb5,0xb6,0x09,0x6c,0x96,0x2d}};
HRESULT SetThemeOf(InstanceHandle id, INT theme) {
    ComRef frame;
    const HRESULT hr = GetInterface(id, FrameworkElement, &frame.value);
    return SUCCEEDED(hr) ? Slot<PutInt>(frame.value, 58)(frame.value, theme) : hr;
}
bool IsDark(InstanceHandle id);
// The writing on a page: ash on plaster, pale where Apple has a dark picture behind it.
const wchar_t* PageInk(const struct Node& node, bool quiet = false);
bool IsDark(InstanceHandle id) {
    ComRef frame;
    INT theme = 0;
    return SUCCEEDED(GetInterface(id, FrameworkElement, &frame.value)) &&
        SUCCEEDED(Slot<HRESULT (STDMETHODCALLTYPE*)(IUnknown*, INT*)>(frame.value, 60)(frame.value, &theme)) && theme == ThemeDark;
}

HRESULT SetOpacityOf(InstanceHandle id, double opacity) {
    ComRef element;
    const HRESULT hr = GetInterface(id, ElementInterface, &element.value);
    return SUCCEEDED(hr) ? Slot<PutDouble>(element.value, SlotOpacity)(element.value, opacity) : hr;
}

bool ReadSize(InstanceHandle id, double& width, double& height) {
    ComRef frame;
    if (FAILED(GetInterface(id, FrameworkElement, &frame.value))) return false;
    using GetSize = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, double*);
    return SUCCEEDED(Slot<GetSize>(frame.value, 13)(frame.value, &width)) &&
        SUCCEEDED(Slot<GetSize>(frame.value, 14)(frame.value, &height)) && width > 0 && height > 0;
}

// Where a point of one element lies inside another one; without another one, in the window.
bool ReadOrigin(InstanceHandle id, InstanceHandle root, Point2& origin, Point2 point = {}) {
    const GUID generalTransform = {0x04eedeeb,0x31e5,0x54c0,{0xae,0x3f,0x8b,0xd0,0x66,0x45,0xd3,0x39}};
    ComRef element, parent, result, transform;
    if (FAILED(GetInterface(id, ElementInterface, &element.value)) ||
        (root && FAILED(GetInterface(root, ElementInterface, &parent.value)))) return false;
    using TransformTo = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, IUnknown*, IUnknown**);
    if (FAILED(Slot<TransformTo>(element.value, 217)(element.value, parent.value, &result.value)) ||
        FAILED(result.As(generalTransform, transform))) return false;
    using TransformPoint = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, Point2, Point2*);
    return SUCCEEDED(Slot<TransformPoint>(transform.value, 7)(transform.value, point, &origin));
}

HRESULT AppendToPanel(InstanceHandle panelHandle, InstanceHandle childHandle, bool behind = false) {
    IUnknown* panel = nullptr;
    HRESULT result = GetInterface(panelHandle, PanelInterface, &panel);
    if (FAILED(result)) return result;
    using GetChildren = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, IUnknown**);
    IUnknown* collection = nullptr;
    result = Slot<GetChildren>(panel, 6)(panel, &collection);
    panel->Release();
    if (FAILED(result) || !collection) return FAILED(result) ? result : E_POINTER;
    IUnknown* children = nullptr;
    result = collection->QueryInterface(ElementVectorInterface, reinterpret_cast<void**>(&children));
    collection->Release();
    if (FAILED(result)) return result;
    IUnknown* child = nullptr;
    result = GetInterface(childHandle, ElementInterface, &child);
    if (SUCCEEDED(result)) {
        using Append = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, IUnknown*);
        using Insert = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, UINT, IUnknown*);
        result = behind ? Slot<Insert>(children, 11)(children, 0, child) :
            Slot<Append>(children, 13)(children, child);
        child->Release();
    }
    children->Release();
    return result;
}

// ---- Talking to the local pages ----------------------------------------------------
void PostToCore(IUnknown* core, const wchar_t* message) {
    using PostString = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, HSTRING);
    HSTRING value = nullptr;
    if (FAILED(Strings().create(message, static_cast<UINT32>(wcslen(message)), &value))) return;
    Slot<PostString>(core, 53)(core, value);
    Strings().remove(value);
}

void PostArtworkCommand(InstanceHandle browserId, PCWSTR command) {
    ComRef browser, core;
    if (FAILED(GetInterface(browserId, WebViewInterface, &browser.value)) ||
        FAILED(Slot<GetObject>(browser.value, 6)(browser.value, &core.value)) || !core.value) return;
    PostToCore(core.value, command);
}

// Takes text only, and only from the one page it is meant for. What stands behind a question
// mark in the page's address does not matter.
bool ReadPageMessage(IUnknown* args, const wchar_t* address, std::wstring& message) {
    const std::wstring sender = ReadString(args, 6);
    const size_t length = wcslen(address);
    if (sender.compare(0, length, address) || (sender.size() > length && sender[length] != L'?')) return false;
    message = ReadString(args, 8);
    return !message.empty();
}

HRESULT ListenToPage(InstanceHandle browser, IUnknown* receiver) {
    if (!receiver) return E_OUTOFMEMORY;
    ComRef webview, owned;
    owned.value = receiver;
    HRESULT hr = GetInterface(browser, WebViewInterface, &webview.value);
    using AddHandler = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, IUnknown*, INT64*);
    INT64 token = 0;
    if (SUCCEEDED(hr)) hr = Slot<AddHandler>(webview.value, 24)(webview.value, receiver, &token);
    return hr;
}

// The finishes chosen in the player, passed on to the mini player's model.
constexpr wchar_t CustomizationPrefix[] = L"studio-customization:";
SRWLOCK artworkCustomizationLock = SRWLOCK_INIT;
wchar_t artworkCustomization[320] = L"studio-customization:";
void KeepCustomization(const std::wstring& message) {
    if (message.compare(0, ARRAYSIZE(CustomizationPrefix)-1, CustomizationPrefix) ||
        message.size() >= ARRAYSIZE(artworkCustomization)) return;
    AcquireSRWLockExclusive(&artworkCustomizationLock);
    wcscpy_s(artworkCustomization, message.c_str());
    ReleaseSRWLockExclusive(&artworkCustomizationLock);
}

// ---- Pictures for the floating model of the mini player -------------------------------
constexpr DWORD MiniFrameSize = 384;
constexpr DWORD MiniFrameBytes = MiniFrameSize*MiniFrameSize*4;
constexpr wchar_t MiniAddress[] = L"http://127.0.0.1:4189/fullscreen-artwork.html?alpha=fast&mini=1";
HRESULT PresentMiniFloat(InstanceHandle panel, const BYTE* pixels);
bool MiniFramesWanted(InstanceHandle panel);

class MiniReceiver final : public IUnknown {
    LONG refs = 1;
    InstanceHandle panel;
    ComRef shared;
    IStream* stream = nullptr;
    std::vector<BYTE> pixels;
    bool failed = false;

    HRESULT ShareBuffer(IUnknown* core) {
        ComRef browser2, browser17, environment, environment12;
        HRESULT hr = core->QueryInterface(WebCore2, reinterpret_cast<void**>(&browser2.value));
        if (SUCCEEDED(hr)) hr = Slot<GetObject>(browser2.value, 7)(browser2.value, &environment.value);
        if (SUCCEEDED(hr)) hr = environment.As(WebEnvironment12, environment12);
        if (SUCCEEDED(hr)) hr = core->QueryInterface(WebCore17, reinterpret_cast<void**>(&browser17.value));
        if (FAILED(hr)) return hr;
        if (!stream) {
            ComRef next, randomStream;
            using CreateBuffer = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, UINT64, IUnknown**);
            hr = Slot<CreateBuffer>(environment12.value, 6)(environment12.value, MiniFrameBytes, &next.value);
            if (SUCCEEDED(hr)) hr = Slot<GetObject>(next.value, 7)(next.value, &randomStream.value);
            using StreamAdapter = HRESULT (WINAPI*)(IUnknown*, REFIID, void**);
            static const auto adapter = [] {
                HMODULE shcore = LoadLibraryExW(L"shcore.dll", nullptr, LOAD_LIBRARY_SEARCH_SYSTEM32);
                return shcore ? reinterpret_cast<StreamAdapter>(GetProcAddress(shcore, "CreateStreamOverRandomAccessStream")) : nullptr;
            }();
            if (SUCCEEDED(hr)) hr = adapter ? adapter(randomStream.value, __uuidof(IStream), reinterpret_cast<void**>(&stream)) : E_NOTIMPL;
            if (SUCCEEDED(hr)) shared = std::move(next);
        }
        if (FAILED(hr) || !stream) return FAILED(hr) ? hr : E_UNEXPECTED;
        using PostBuffer = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, IUnknown*, INT, HSTRING);
        return Slot<PostBuffer>(browser17.value, 6)(browser17.value, shared.value, 1, nullptr);
    }

    HRESULT PresentFrame(bool premultiplied) {
        LARGE_INTEGER start{};
        HRESULT hr = stream->Seek(start, STREAM_SEEK_SET, nullptr);
        ULONG bytes = 0;
        if (pixels.empty()) pixels.resize(MiniFrameBytes);
        if (SUCCEEDED(hr)) hr = stream->Read(pixels.data(), MiniFrameBytes, &bytes);
        if (FAILED(hr) || bytes != MiniFrameBytes) return FAILED(hr) ? hr : E_FAIL;
        for (DWORD i = 0; !premultiplied && i < MiniFrameBytes; i += 4) {
            const unsigned r = pixels[i], g = pixels[i + 1], b = pixels[i + 2], a = pixels[i + 3];
            pixels[i] = static_cast<BYTE>((b * a + 127) / 255);
            pixels[i + 1] = static_cast<BYTE>((g * a + 127) / 255);
            pixels[i + 2] = static_cast<BYTE>((r * a + 127) / 255);
        }
        return PresentMiniFloat(panel, pixels.data());
    }

public:
    explicit MiniReceiver(InstanceHandle panelHandle) : panel(panelHandle) {}
    void ReleaseFrames() {
        if (stream) stream->Release();
        stream = nullptr;
        shared = {};
        std::vector<BYTE>().swap(pixels);
    }
    ~MiniReceiver() { ReleaseFrames(); }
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
    virtual HRESULT STDMETHODCALLTYPE Invoke(IUnknown* sender, IUnknown* args) {
        if (failed || !sender || !args || !Find(panel)) return S_OK;
        std::wstring message;
        if (!ReadPageMessage(args, MiniAddress, message)) return S_OK;
        const bool connect = message == L"connect", sync = message == L"mini-sync";
        const bool premultiplied = message == L"frame-bgra" || message == L"mini-frame-bgra";
        const bool frame = premultiplied || message == L"frame";
        if (message == L"studio-track-transition") Log(L"mini-track-transition", Find(panel));
        if (message == L"mini-release" && !MiniFramesWanted(panel)) { ReleaseFrames(); return S_OK; }
        if (!connect && !sync && !(frame && stream)) return S_OK;
        ComRef webview, core;
        HRESULT hr = sender->QueryInterface(WebViewInterface, reinterpret_cast<void**>(&webview.value));
        if (SUCCEEDED(hr)) hr = Slot<GetObject>(webview.value, 6)(webview.value, &core.value);
        if (FAILED(hr) || !core.value) return S_OK;
        if (sync) {
            wchar_t snapshot[ARRAYSIZE(artworkCustomization)];
            AcquireSRWLockShared(&artworkCustomizationLock);
            wcscpy_s(snapshot, artworkCustomization);
            ReleaseSRWLockShared(&artworkCustomizationLock);
            PostToCore(core.value, snapshot);
            return S_OK;
        }
        if (connect) {
            hr = ShareBuffer(core.value);
            Log(L"mini-shared-buffer", Find(panel), hr);
            if (SUCCEEDED(hr) && MiniFramesWanted(panel)) PostToCore(core.value, L"mini-active");
        } else if (!MiniFramesWanted(panel)) {
            PostToCore(core.value, L"consumed");
            PostToCore(core.value, L"mini-idle");
        } else {
            hr = PresentFrame(premultiplied);
            if (SUCCEEDED(hr)) PostToCore(core.value, L"consumed");
        }
        failed = FAILED(hr);
        if (failed) Log(L"mini-frame-error", Find(panel), hr);
        return S_OK;
    }
};

HRESULT ConnectMiniFrames(InstanceHandle panel, InstanceHandle browser) {
    auto* receiver = new (std::nothrow) MiniReceiver(panel);
    if (!receiver) return E_OUTOFMEMORY;
    // The panel's entry keeps one reference, to free the pictures when the window goes.
    if (auto* node = Find(panel); node && !node->frameReceiver) {
        receiver->AddRef();
        node->frameReceiver = receiver;
    }
    return ListenToPage(browser, receiver);
}

void HideTrackDivider(Node& node) {
    if (wcscmp(node.type, L"Microsoft.UI.Xaml.Shapes.Rectangle") &&
        wcscmp(node.type, L"Microsoft.UI.Xaml.Controls.Border") &&
        wcscmp(node.type, L"Microsoft.UI.Xaml.Shapes.Line")) return;
    if (!InTracklist(node)) {
        const Node* parent = Find(node.parent);
        if (!parent) return;
        bool insideListItem = false;
        for (int depth = 0; parent && depth < 10; ++depth, parent = Find(parent->parent)) {
            if (wcsstr(parent->type, L"ListViewItem")) insideListItem = true;
            if (!wcscmp(parent->type, L"AMP.UI.Controls.ListView")) break;
        }
        if (!insideListItem || !parent || wcscmp(parent->type, L"AMP.UI.Controls.ListView")) return;
    }
    ComRef framework, element;
    if (FAILED(GetInterface(node.id, FrameworkElement, &framework.value))) return;
    using GetHeight = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, double*);
    double height = 0;
    Slot<GetHeight>(framework.value, 17)(framework.value, &height);
    if (!(height > 0 && height <= 2)) Slot<GetHeight>(framework.value, 14)(framework.value, &height);
    if (!(height > 0 && height <= 2)) return;
    HRESULT result = GetInterface(node.id, ElementInterface, &element.value);
    using SetOpacity = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, double);
    if (SUCCEEDED(result)) result = Slot<SetOpacity>(element.value, 10)(element.value, 0);
    node.embedded = SUCCEEDED(result);
    Log(L"track-divider-hidden", &node, result);
}

bool IsTrackLabel(const Node& node) {
    const GUID fontFamilyInterface = {0x18fa5bc1,0x7294,0x527c,{0xbb,0x02,0xb2,0x13,0xe0,0xb3,0xa2,0xa3}};
    ComRef block, family, font;
    if (FAILED(GetInterface(node.id, TextBlockInterface, &block.value))) return false;
    if (FAILED(Slot<GetObject>(block.value, 8)(block.value, &family.value))) return false;
    if (FAILED(family.As(fontFamilyInterface, font))) return false;
    const auto combase = GetModuleHandleW(L"combase.dll");
    using ReadString = PCWSTR (WINAPI*)(HSTRING, UINT32*);
    using DeleteString = HRESULT (WINAPI*)(HSTRING);
    const auto read = reinterpret_cast<ReadString>(GetProcAddress(combase, "WindowsGetStringRawBuffer"));
    const auto remove = reinterpret_cast<DeleteString>(GetProcAddress(combase, "WindowsDeleteString"));
    if (!read || !remove) return false;
    using GetString = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, HSTRING*);
    HSTRING source = nullptr, label = nullptr;
    if (FAILED(Slot<GetString>(font.value, 6)(font.value, &source))) return false;
    const auto fontName = read(source, nullptr);
    const bool iconFont = wcsstr(fontName, L"Symbol") || wcsstr(fontName, L"Icon") ||
        wcsstr(fontName, L"Glyph") || wcsstr(fontName, L"MDL2");
    remove(source);
    if (iconFont || FAILED(Slot<GetString>(block.value, 26)(block.value, &label))) return false;
    const wchar_t* value = read(label, nullptr);
    // Track controls include short labels from Apple's private symbol fonts.
    // Preserve them, including supplementary private-use UTF-16 pairs.
    bool text = wcslen(value) > 2;
    for (const wchar_t* ch = value; *ch; ++ch) {
        if ((*ch >= 0xe000 && *ch <= 0xf8ff) || (*ch >= 0xdb80 && *ch <= 0xdbff)) {
            text = false;
            break;
        }
    }
    remove(label);
    return text;
}

// ---- Apple's player: keep the cover centred, whether or not there are lyrics -----------
struct FullscreenLayout {
    InstanceHandle root = 0, player = 0, lyrics = 0;
};
thread_local FullscreenLayout fullscreenLayout;

HRESULT SpanFullscreenPlayer(const Node& player) {
    UINT index = 0;
    if (!PropertyIndex(player.id, L"Grid.ColumnSpan", &index) &&
        !PropertyIndex(player.id, L"ColumnSpan", &index)) {
        // The default attached value may be omitted on Apple's MainContent.
        InstanceHandle probe = 0;
        const auto loaded = Load(LR"(<Grid xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
            Grid.ColumnSpan="16"/>)", &probe);
        if (FAILED(loaded) || !probe) return FAILED(loaded) ? loaded : E_FAIL;
        if (!PropertyIndex(probe, L"Grid.ColumnSpan", &index) &&
            !PropertyIndex(probe, L"ColumnSpan", &index)) return HRESULT_FROM_WIN32(ERROR_NOT_FOUND);
    }
    BSTR type = SysAllocString(L"Int32"), literal = SysAllocString(L"16");
    InstanceHandle value = 0;
    HRESULT hr = type && literal ? tree->CreateInstance(type, literal, &value) : E_OUTOFMEMORY;
    SysFreeString(type);
    SysFreeString(literal);
    if (SUCCEEDED(hr)) hr = value ? tree->SetProperty(player.id, value, index) : E_FAIL;
    return hr;
}

// True once the cover stands in the middle.
bool StabilizeFullscreenLayout(const Node* artwork) {
    if (!artwork) return false;
    bool fresh = false;
    const Node* player = artwork;
    while (player && wcscmp(player->name, L"MainContent")) player = Find(player->parent);
    const auto* root = player ? Find(player->parent) : nullptr;
    if (!root || wcscmp(root->name, L"MainGrid")) return false;
    if (fullscreenLayout.root != root->id || fullscreenLayout.player != player->id) {
        fullscreenLayout = {root->id, player->id};
        const HRESULT span = SpanFullscreenPlayer(*player);
        fresh = true;
        Log(L"fullscreen-stable-column-span", player, span);
    }
    // Keep the host measured for native timing, including when its children are replaced.
    if (!Find(fullscreenLayout.lyrics)) {
        for (const auto& node : nodes) {
            if (node.parent != root->id || wcscmp(node.name, L"LyricsView")) continue;
            ComRef source;
            if (FAILED(GetInterface(node.id, ElementInterface, &source.value))) break;
            // Native karaoke draws through composition visuals that can outlive an opacity change.
            // Move the complete branch offscreen while leaving its timing and layout active.
            Vector3 offset{};
            using GetOffset = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, Vector3*);
            using PutOffset = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, Vector3);
            HRESULT hidden = Slot<GetOffset>(source.value, 89)(source.value, &offset);
            if (SUCCEEDED(hidden)) {
                offset.x += 2.f * GetSystemMetrics(SM_CXVIRTUALSCREEN);
                hidden = Slot<PutOffset>(source.value, 90)(source.value, offset);
            }
            if (SUCCEEDED(hidden)) {
                Slot<PutFlag>(source.value, 22)(source.value, false);
                fullscreenLayout.lyrics = node.id;
            }
            Log(L"fullscreen-lyric-source-hidden", &node, hidden);
            break;
        }
    }
    if (fresh) return false;        // the new span is measured first
    // Correct any inset Apple applies inside MainContent after it spans the grid.
    double width = 0, height = 0, artWidth = 0, artHeight = 0;
    Point2 center{};
    if (!ReadSize(root->id, width, height) || !ReadSize(artwork->id, artWidth, artHeight) ||
        !ReadOrigin(artwork->id, root->id, center, {static_cast<float>(artWidth * .5), 0})) return false;
    const float delta = static_cast<float>(width * .5) - center.x;
    if (std::abs(delta) < 1.f) return true;
    ComRef element;
    Vector3 offset{};
    using GetOffset = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, Vector3*);
    using PutOffset = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, Vector3);
    if (SUCCEEDED(GetInterface(player->id, ElementInterface, &element.value)) &&
        SUCCEEDED(Slot<GetOffset>(element.value, 89)(element.value, &offset))) {
        offset.x += delta;
        const HRESULT centered = Slot<PutOffset>(element.value, 90)(element.value, offset);
        Log(L"fullscreen-center-correction", player, centered);
    }
    return false;
}

// ---- The floating model of the mini player ----------------------------------------------
struct MiniFloatState {
    InstanceHandle root = 0, browser = 0;
    HWND owner = nullptr, popup = nullptr;
    LONG_PTR ownerStyle = 0;
    HDC dc = nullptr;
    HBITMAP bitmap = nullptr;
    HGDIOBJ oldBitmap = nullptr;
    void* bitmapBytes = nullptr;
    POINT initialPosition{}, press{}, previous{}, dragOrigin{}, lastClick{};
    POINT queuedRotation{};
    ULONGLONG firstFrame = 0, previousFrame = 0, fadeStart = 0;
    ULONGLONG lastClickTime = 0;
    unsigned frames = 0;
    BYTE opacity = 255;
    BYTE fadeFrom = 0;
    bool pending = false, returning = false;
    bool pressed = false, dragging = false, moveWindow = false, clickReady = false;
};
thread_local MiniFloatState miniFloat;

bool MiniFramesWanted(InstanceHandle panel) {
    return miniFloat.root == panel && (miniFloat.pending || miniFloat.popup);
}

POINT FitMiniPosition(HWND window, RECT bounds) {
    MONITORINFO monitor{};
    monitor.cbSize = sizeof(monitor);
    const auto nearest = window ? MonitorFromWindow(window, MONITOR_DEFAULTTONEAREST) :
        MonitorFromRect(&bounds, MONITOR_DEFAULTTONEAREST);
    if (!GetMonitorInfoW(nearest, &monitor)) return {bounds.left, bounds.top};
    return {
        (std::clamp)(bounds.left, monitor.rcWork.left,
            (std::max)(monitor.rcWork.left, monitor.rcWork.right - (bounds.right - bounds.left))),
        (std::clamp)(bounds.top, monitor.rcWork.top,
            (std::max)(monitor.rcWork.top, monitor.rcWork.bottom - (bounds.bottom - bounds.top)))};
}

void ReleaseMiniSurface() {
    if (miniFloat.oldBitmap) SelectObject(miniFloat.dc, miniFloat.oldBitmap);
    if (miniFloat.bitmap) DeleteObject(miniFloat.bitmap);
    if (miniFloat.dc) DeleteDC(miniFloat.dc);
    miniFloat.dc = nullptr;
    miniFloat.bitmap = nullptr;
    miniFloat.oldBitmap = nullptr;
    miniFloat.bitmapBytes = nullptr;
}

void PositionMiniQueue() {
    RECT floating{}, bounds{};
    if (!GetWindowRect(miniFloat.popup, &floating) || !GetWindowRect(miniFloat.owner, &bounds)) return;
    const auto dx = floating.left - miniFloat.initialPosition.x;
    const auto dy = floating.top - miniFloat.initialPosition.y;
    if (!dx && !dy) return;
    OffsetRect(&bounds, dx, dy);
    const POINT position = FitMiniPosition(nullptr, bounds);
    SetWindowPos(miniFloat.owner, nullptr, position.x, position.y, 0, 0,
        SWP_NOSIZE|SWP_NOZORDER|SWP_NOACTIVATE);
}

void ReturnToMiniQueue() {
    const HWND popup = miniFloat.popup;
    if (popup && !miniFloat.returning) PositionMiniQueue();
    miniFloat.popup = nullptr;
    miniFloat.pending = false;
    miniFloat.returning = false;
    miniFloat.fadeStart = 0;
    miniFloat.lastClickTime = 0;
    miniFloat.pressed = miniFloat.dragging = miniFloat.clickReady = false;
    PostArtworkCommand(miniFloat.browser, L"mini-idle");
    ReleaseMiniSurface();
    const HWND owner = miniFloat.owner;
    if (popup && IsWindow(owner)) {
        SetLayeredWindowAttributes(owner, 0, 255, LWA_ALPHA);
        SetWindowLongPtrW(owner, GWL_EXSTYLE, miniFloat.ownerStyle);
        RedrawWindow(owner, nullptr, nullptr, RDW_INVALIDATE|RDW_ALLCHILDREN|RDW_FRAME);
        SetForegroundWindow(owner);
    }
    if (popup) DestroyWindow(popup);
}

void FadeToMiniQueue() {
    if (miniFloat.returning) return;
    KillTimer(miniFloat.popup, 2);
    miniFloat.lastClickTime = 0;
    PositionMiniQueue();
    miniFloat.returning = true;
    miniFloat.fadeFrom = miniFloat.opacity;
    miniFloat.fadeStart = GetTickCount64();
    if (!SetTimer(miniFloat.popup, 1, 16, nullptr)) ReturnToMiniQueue();
}

bool DrawMiniFrame(HWND popup, const BYTE* pixels, POINT destination);

void AnimateMini(HWND window) {
    if (!IsWindow(miniFloat.owner)) {
        ReturnToMiniQueue();
        return;
    }
    if (!miniFloat.fadeStart) return;
    const double t = (std::min)(1., (GetTickCount64()-miniFloat.fadeStart)/220.);
    const auto ease = t*t*t*(10.+t*(-15.+6.*t));
    const double target = miniFloat.returning ? 0. : 255.;
    miniFloat.opacity = static_cast<BYTE>(std::lround(miniFloat.fadeFrom+(target-miniFloat.fadeFrom)*ease));
    SetLayeredWindowAttributes(miniFloat.owner, 0, 255-miniFloat.opacity, LWA_ALPHA);
    RECT bounds{};
    if (!GetWindowRect(window, &bounds) ||
        !DrawMiniFrame(window, nullptr, {bounds.left, bounds.top}) ||
        (t >= 1. && miniFloat.returning)) {
        ReturnToMiniQueue();
        return;
    }
    if (t >= 1.) {
        miniFloat.fadeStart = 0;
        SetTimer(window, 1, 750, nullptr);
    }
}

void FlushMiniRotation(HWND window) {
    KillTimer(window, 3);
    const auto delta = miniFloat.queuedRotation;
    miniFloat.queuedRotation = {};
    if (!delta.x && !delta.y) return;
    wchar_t command[64];
    swprintf(command, ARRAYSIZE(command), L"mini-rotate:%ld:%ld", delta.x, delta.y);
    PostArtworkCommand(miniFloat.browser, command);
}

void DragFloatingModel(HWND window, LPARAM position) {
    POINT cursor{GET_X_LPARAM(position), GET_Y_LPARAM(position)};
    if (!miniFloat.pressed || !ClientToScreen(window, &cursor)) return;
    const auto dx = cursor.x - miniFloat.press.x, dy = cursor.y - miniFloat.press.y;
    if (std::abs(dx) >= GetSystemMetrics(SM_CXDRAG) || std::abs(dy) >= GetSystemMetrics(SM_CYDRAG))
        miniFloat.dragging = true;
    if (!miniFloat.dragging) return;
    if (miniFloat.moveWindow) {
        SetWindowPos(window, nullptr, miniFloat.dragOrigin.x + dx, miniFloat.dragOrigin.y + dy,
            0, 0, SWP_NOSIZE|SWP_NOZORDER|SWP_NOACTIVATE);
        return;
    }
    const auto stepX = cursor.x - miniFloat.previous.x, stepY = cursor.y - miniFloat.previous.y;
    miniFloat.previous = cursor;
    if (!stepX && !stepY) return;
    const bool first = !miniFloat.queuedRotation.x && !miniFloat.queuedRotation.y;
    miniFloat.queuedRotation.x += stepX;
    miniFloat.queuedRotation.y += stepY;
    if (first && !SetTimer(window, 3, 12, nullptr)) FlushMiniRotation(window);
}

void ToggleMiniCase(HWND window) {
    KillTimer(window, 2);
    miniFloat.lastClickTime = 0;
    PostArtworkCommand(miniFloat.browser, L"mini-toggle-case");
}

LRESULT CALLBACK MiniFloatWindow(HWND window, UINT message, WPARAM wparam, LPARAM lparam) {
    switch (message) {
    case WM_SETCURSOR:
        if (miniFloat.pressed ? miniFloat.moveWindow : (GetKeyState(VK_SHIFT) & 0x8000) != 0) {
            SetCursor(LoadCursorW(nullptr, MAKEINTRESOURCEW(32646)));
            return TRUE;
        }
        break;
    case WM_LBUTTONDBLCLK:
    case WM_LBUTTONDOWN: {
        if (miniFloat.returning) return 0;
        RECT bounds{};
        POINT cursor{GET_X_LPARAM(lparam), GET_Y_LPARAM(lparam)};
        if (!ClientToScreen(window, &cursor) || !GetWindowRect(window, &bounds)) return 0;
        miniFloat.moveWindow = (wparam & MK_SHIFT) != 0;
        const bool nearLastClick =
            std::abs(cursor.x-miniFloat.lastClick.x)*2 <= GetSystemMetrics(SM_CXDOUBLECLK) &&
            std::abs(cursor.y-miniFloat.lastClick.y)*2 <= GetSystemMetrics(SM_CYDOUBLECLK);
        if (!miniFloat.moveWindow && miniFloat.lastClickTime &&
            (message == WM_LBUTTONDBLCLK ||
             (nearLastClick && GetTickCount64()-miniFloat.lastClickTime <= GetDoubleClickTime()))) {
            Log(L"mini-model-double-click", Find(miniFloat.root));
            FadeToMiniQueue();
            return 0;
        }
        miniFloat.press = miniFloat.previous = cursor;
        miniFloat.dragOrigin = {bounds.left, bounds.top};
        miniFloat.pressed = true;
        miniFloat.dragging = false;
        miniFloat.clickReady = false;
        SetCapture(window);
        return 0;
    }
    case WM_MOUSEMOVE:
        DragFloatingModel(window, lparam);
        return 0;
    case WM_LBUTTONUP: {
        DragFloatingModel(window, lparam);
        FlushMiniRotation(window);
        miniFloat.clickReady = miniFloat.pressed && !miniFloat.dragging && !miniFloat.moveWindow;
        if (miniFloat.dragging) {
            Log(miniFloat.moveWindow ? L"mini-model-moved" : L"mini-model-rotated", Find(miniFloat.root));
            if (miniFloat.moveWindow) {
                RECT bounds{};
                if (GetWindowRect(window, &bounds)) {
                    const POINT position = FitMiniPosition(nullptr, bounds);
                    SetWindowPos(window, nullptr, position.x, position.y, 0, 0,
                        SWP_NOSIZE|SWP_NOZORDER|SWP_NOACTIVATE);
                }
            }
        }
        if (miniFloat.clickReady) {
            if (miniFloat.lastClickTime) ToggleMiniCase(window);
            miniFloat.lastClick = miniFloat.press;
            miniFloat.lastClickTime = GetTickCount64();
            // Wait for the system double-click window before committing the single click.
            if (!SetTimer(window, 2, GetDoubleClickTime(), nullptr)) ToggleMiniCase(window);
        }
        miniFloat.pressed = miniFloat.dragging = false;
        if (GetCapture() == window) ReleaseCapture();
        return 0;
    }
    case WM_CAPTURECHANGED:
        FlushMiniRotation(window);
        miniFloat.pressed = miniFloat.dragging = false;
        return 0;
    case WM_CLOSE:
        ReturnToMiniQueue();
        return 0;
    case WM_KEYDOWN:
        if (wparam == VK_ESCAPE || wparam == VK_RETURN || wparam == VK_SPACE) {
            ReturnToMiniQueue();
            return 0;
        }
        break;
    case WM_TIMER:
        if (wparam == 1) AnimateMini(window);
        if (wparam == 3) FlushMiniRotation(window);
        if (wparam == 2 && miniFloat.lastClickTime &&
            GetTickCount64()-miniFloat.lastClickTime >= GetDoubleClickTime()) ToggleMiniCase(window);
        return 0;
    case WM_DESTROY:
        if (miniFloat.popup == window) {
            miniFloat.popup = nullptr;
            miniFloat.pending = false;
            miniFloat.returning = false;
            miniFloat.fadeStart = 0;
            PostArtworkCommand(miniFloat.browser, L"mini-idle");
            ReleaseMiniSurface();
        }
        break;
    default: break;
    }
    return DefWindowProcW(window, message, wparam, lparam);
}

bool DrawMiniFrame(HWND popup, const BYTE* pixels, POINT destination) {
    SIZE extent{MiniFrameSize, MiniFrameSize};
    POINT origin{};
    if (pixels) memcpy(miniFloat.bitmapBytes, pixels, MiniFrameSize * MiniFrameSize * 4);
    BLENDFUNCTION blend{AC_SRC_OVER, 0, miniFloat.opacity, AC_SRC_ALPHA};
    return UpdateLayeredWindow(popup, nullptr, &destination, &extent, miniFloat.dc, &origin, 0, &blend, ULW_ALPHA);
}

HRESULT PresentMiniFloat(InstanceHandle panel, const BYTE* pixels) {
    if (!MiniFramesWanted(panel) || !IsWindow(miniFloat.owner)) return S_OK;
    if (miniFloat.popup) {
        RECT bounds{};
        if (GetWindowRect(miniFloat.popup, &bounds) &&
            DrawMiniFrame(miniFloat.popup, pixels, {bounds.left, bounds.top})) {
            const auto now = GetTickCount64();
            if (now-miniFloat.previousFrame > 150) {
                miniFloat.firstFrame = now;
                miniFloat.frames = 0;
            }
            miniFloat.previousFrame = now;
            if (++miniFloat.frames == 31) {
                wchar_t event[64];
                swprintf(event, ARRAYSIZE(event), L"mini-animation-fps-%.1f",
                    30000.0 / (std::max)(1ULL, now - miniFloat.firstFrame));
                Log(event, Find(panel));
                miniFloat.firstFrame = now;
                miniFloat.frames = 1;
            }
        } else {
            ReturnToMiniQueue();
            Log(L"mini-float-paint", Find(panel), E_FAIL);
        }
        return S_OK;
    }
    // Wait for a real, nonempty artwork frame before hiding the queue.
    unsigned covered = 0;
    for (int y = 24; y < MiniFrameSize-24 && covered < 12; y += 8)
        for (int x = 24; x < MiniFrameSize-24; x += 8)
            if (pixels[(y*MiniFrameSize+x)*4+3] > 32) ++covered;
    if (covered < 12) return S_OK;
    static const wchar_t windowClass[] = L"AppleMusicStudioFloatingModel";
    WNDCLASSW wc{};
    wc.style = CS_DBLCLKS;
    wc.lpfnWndProc = MiniFloatWindow;
    wc.hInstance = module;
    wc.hCursor = LoadCursorW(nullptr, MAKEINTRESOURCEW(32649));
    wc.lpszClassName = windowClass;
    if (!RegisterClassW(&wc) && GetLastError() != ERROR_CLASS_ALREADY_EXISTS) return HRESULT_FROM_WIN32(GetLastError());
    const HWND popup = CreateWindowExW(WS_EX_LAYERED|WS_EX_TOOLWINDOW|WS_EX_TOPMOST,
        windowClass,L"Apple Music Floating Model",WS_POPUP,0,0,MiniFrameSize,MiniFrameSize,
        miniFloat.owner,nullptr,module,nullptr);
    if (!popup) return HRESULT_FROM_WIN32(GetLastError());
    RECT original{};
    GetWindowRect(miniFloat.owner,&original);
    const LONG size = MiniFrameSize;
    const LONG x = original.left + (original.right-original.left-size)/2;
    const LONG y = original.top + (original.bottom-original.top-size)/2;
    const POINT destination = FitMiniPosition(miniFloat.owner, {x, y, x+size, y+size});
    BITMAPINFO info{};
    info.bmiHeader.biSize = sizeof(BITMAPINFOHEADER);
    info.bmiHeader.biWidth = size;
    info.bmiHeader.biHeight = -size;
    info.bmiHeader.biPlanes = 1;
    info.bmiHeader.biBitCount = 32;
    miniFloat.dc = CreateCompatibleDC(nullptr);
    if (miniFloat.dc)
        miniFloat.bitmap = CreateDIBSection(miniFloat.dc, &info, DIB_RGB_COLORS, &miniFloat.bitmapBytes, nullptr, 0);
    if (miniFloat.bitmap) miniFloat.oldBitmap = SelectObject(miniFloat.dc, miniFloat.bitmap);
    miniFloat.opacity = 1;
    if (!miniFloat.oldBitmap || !miniFloat.bitmapBytes || !DrawMiniFrame(popup, pixels, destination)) {
        ReleaseMiniSurface();
        DestroyWindow(popup);
        miniFloat.pending = false;
        Log(L"mini-float-paint", Find(panel), E_FAIL);
        return S_OK;
    }
    // Keep the WinUI owner visible to its WebView while making it transparent and click-through.
    const HWND owner = miniFloat.owner;
    miniFloat.ownerStyle = GetWindowLongPtrW(owner, GWL_EXSTYLE);
    SetWindowLongPtrW(owner, GWL_EXSTYLE, miniFloat.ownerStyle|WS_EX_LAYERED|WS_EX_TRANSPARENT);
    if (!SetLayeredWindowAttributes(owner, 0, 254, LWA_ALPHA)) {
        SetWindowLongPtrW(owner, GWL_EXSTYLE, miniFloat.ownerStyle);
        ReleaseMiniSurface();
        DestroyWindow(popup);
        miniFloat.pending = false;
        Log(L"mini-float-owner-transparency", Find(panel), E_FAIL);
        return S_OK;
    }
    miniFloat.popup = popup;
    miniFloat.pending = false;
    miniFloat.initialPosition = destination;
    miniFloat.fadeFrom = miniFloat.opacity;
    miniFloat.fadeStart = GetTickCount64();
    miniFloat.previousFrame = 0;
    miniFloat.frames = 0;
    ShowWindow(popup,SW_SHOWNOACTIVATE);
    if (!SetTimer(popup,1,16,nullptr)) {
        miniFloat.fadeStart = 0;
        miniFloat.opacity = 255;
        DrawMiniFrame(popup, nullptr, destination);
        SetLayeredWindowAttributes(owner, 0, 0, LWA_ALPHA);
    }
    Log(L"mini-floating-model", Find(panel));
    return S_OK;
}

HWND MiniHostWindow(InstanceHandle view) {
    const GUID miniViewId = {0xcd1026b7,0xe1f0,0x572f,{0xad,0xfb,0xcf,0xcc,0x3f,0x86,0x46,0x21}};
    const GUID windowNativeId = {0x45d64a29,0xa63e,0x4cb6,{0xb4,0x98,0x57,0x81,0xd2,0x98,0xcb,0x4f}};
    ComRef control, window, native;
    HWND hwnd = nullptr;
    if (SUCCEEDED(GetInterface(view,miniViewId,&control.value)) &&
        SUCCEEDED(Slot<GetObject>(control.value,8)(control.value,&window.value)) &&
        SUCCEEDED(window.As(windowNativeId,native))) {
        using GetHandle = HRESULT (STDMETHODCALLTYPE*)(IUnknown*,HWND*);
        Slot<GetHandle>(native.value,3)(native.value,&hwnd);
    }
    if (hwnd) return hwnd;
    hwnd = FindWindowW(nullptr,L"Mini Player");
    DWORD pid = 0;
    if (hwnd) GetWindowThreadProcessId(hwnd,&pid);
    return pid == GetCurrentProcessId() ? hwnd : nullptr;
}

HRESULT PrepareMiniRenderer(InstanceHandle root) {
    if (miniFloat.root != root && miniFloat.popup) ReturnToMiniQueue();
    if (miniFloat.root != root) miniFloat = {};
    miniFloat.root = root;
    if (miniFloat.browser && Find(miniFloat.browser)) return S_OK;
    InstanceHandle browser = 0;
    HRESULT hr = Load(LR"(<WebView2 xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
            Width="232" Height="232" IsHitTestVisible="False" Opacity="0" Grid.RowSpan="16" Grid.ColumnSpan="16"
            DefaultBackgroundColor="#00000000" Source="http://127.0.0.1:4189/fullscreen-artwork.html?alpha=fast&amp;mini=1"/>)",
        &browser);
    if (SUCCEEDED(hr)) hr = ConnectMiniFrames(root,browser);
    if (SUCCEEDED(hr)) hr = AppendToPanel(root,browser,true);
    if (SUCCEEDED(hr)) miniFloat.browser = browser;
    return hr;
}

HRESULT OpenMiniFloat(InstanceHandle root, InstanceHandle view) {
    const HWND owner = MiniHostWindow(view);
    if (!IsWindow(owner) || !Find(root)) return E_FAIL;
    if (miniFloat.popup) return S_FALSE;
    const HRESULT hr = PrepareMiniRenderer(root);
    if (SUCCEEDED(hr)) {
        miniFloat.owner = owner;
        miniFloat.pending = true;
        PostArtworkCommand(miniFloat.browser, L"mini-active");
    }
    Log(L"mini-float-start",Find(root),hr);
    return hr;
}

class MiniFloatClick final : public IUnknown {
    LONG refs = 1;
    InstanceHandle root, view;
public:
    MiniFloatClick(InstanceHandle panel, InstanceHandle miniView) : root(panel), view(miniView) {}
    HRESULT STDMETHODCALLTYPE QueryInterface(REFIID iid, void** out) override {
        const GUID routed = {0xdae23d85,0x69ca,0x5bdf,{0x80,0x5b,0x61,0x61,0xa3,0xa2,0x15,0xcc}};
        if (!out) return E_POINTER;
        *out = nullptr;
        if (iid != __uuidof(IUnknown) && iid != routed) return E_NOINTERFACE;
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
    virtual HRESULT STDMETHODCALLTYPE Invoke(IUnknown*, IUnknown*) {
        OpenMiniFloat(root,view);
        return S_OK;
    }
};

void AddMiniFloatButton(Node& node) {
    if (node.embedded || wcscmp(node.type,L"Microsoft.UI.Xaml.Controls.Grid")) return;
    const auto view = Find(node.parent);
    if (!view || wcscmp(view->type,L"AMP.UI.Views.MiniPlayerView")) return;
    node.embedded = true;
    InstanceHandle button = 0;
    HRESULT hr = Load(LR"(<Button xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
        Grid.RowSpan="16" Grid.ColumnSpan="16" Canvas.ZIndex="10" HorizontalAlignment="Right" VerticalAlignment="Top"
        Margin="0,42,10,0" Width="38" Height="28" Padding="0" CornerRadius="0" Foreground="#FF151617" FontSize="13"
        xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml" x:Name="StudioMiniFloat"
        FontFamily="Franklin Gothic Heavy" Background="#FFF7F6F4" BorderBrush="#FF151617" BorderThickness="1"
        Visibility="Collapsed" Opacity="0" Content="3D" AutomationProperties.Name="Show floating 3D artwork">
        <Button.OpacityTransition><ScalarTransition Duration="0:0:0.16"/></Button.OpacityTransition></Button>)",&button);
    if (SUCCEEDED(hr)) {
        PutBrush(button,L"Background",SharedObject(PlasterFace));
        for (const auto* part : {L"Foreground",L"BorderBrush"}) PutBrush(button,part,SharedObject(AshInk));
    }
    const GUID buttonBaseId = {0x65714269,0x2473,0x5327,{0xa6,0x52,0x0e,0xa6,0xbc,0xe7,0xf4,0x03}};
    ComRef control;
    if (SUCCEEDED(hr)) hr = GetInterface(button,buttonBaseId,&control.value);
    if (SUCCEEDED(hr)) {
        auto handler = new (std::nothrow) MiniFloatClick(node.id,view->id);
        if (!handler) return;
        using AddHandler = HRESULT (STDMETHODCALLTYPE*)(IUnknown*,IUnknown*,INT64*);
        INT64 token = 0;
        hr = Slot<AddHandler>(control.value,14)(control.value,handler,&token);
        handler->Release();
    }
    if (SUCCEEDED(hr)) hr = AppendToPanel(node.id,button);
    Log(L"mini-floating-button",&node,hr);
    if (SUCCEEDED(hr)) PrepareMiniRenderer(node.id);
}

class StudioClick final : public IUnknown {
    LONG refs = 1;
    void (*action)(InstanceHandle, unsigned);
    InstanceHandle target;
    unsigned index;
public:
    StudioClick(void (*handler)(InstanceHandle, unsigned), InstanceHandle owner, unsigned value)
        : action(handler), target(owner), index(value) {}
    HRESULT STDMETHODCALLTYPE QueryInterface(REFIID iid, void** out) override {
        const GUID routed = {0xdae23d85,0x69ca,0x5bdf,{0x80,0x5b,0x61,0x61,0xa3,0xa2,0x15,0xcc}};
        const GUID pointer = {0xa48a71e1,0x8bb4,0x5597,{0x9e,0x31,0x90,0x3a,0x3f,0x6a,0x04,0xfb}};
        if (!out) return E_POINTER;
        *out = nullptr;
        if (iid != __uuidof(IUnknown) && iid != routed && iid != pointer && iid != ThemeChangeHandler && iid != PropertyChangeHandler && iid != PlainEventHandler && iid != ModelChangeHandler) return E_NOINTERFACE;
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
    virtual HRESULT STDMETHODCALLTYPE Invoke(IUnknown*, IUnknown*) {
        action(target, index);
        return S_OK;
    }
};

HRESULT ConnectStudioClick(InstanceHandle button, void (*action)(InstanceHandle, unsigned),
    InstanceHandle target, unsigned index) {
    const GUID buttonBase = {0x65714269,0x2473,0x5327,{0xa6,0x52,0x0e,0xa6,0xbc,0xe7,0xf4,0x03}};
    ComRef control;
    HRESULT hr = GetInterface(button, buttonBase, &control.value);
    if (FAILED(hr)) return hr;
    auto* handler = new (std::nothrow) StudioClick(action, target, index);
    if (!handler) return E_OUTOFMEMORY;
    using AddHandler = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, IUnknown*, INT64*);
    INT64 token = 0;
    hr = Slot<AddHandler>(control.value, 14)(control.value, handler, &token);
    handler->Release();
    return hr;
}

// Opens Apple's own Full-Screen Player, the same one as Sidebar Actions > Full-Screen Player.
void OpenFullscreenPlayer(InstanceHandle button, unsigned) {
    const GUID staticsId = {0x4d31e252,0x6ace,0x5007,{0x91,0x25,0x9a,0xd5,0x5e,0x79,0xe5,0xe6}};
    const GUID playerId = {0x98034843,0x19eb,0x5b19,{0x8a,0x3f,0xa1,0xae,0xde,0xdd,0x97,0x27}};
    // Windows does not know this class by name; Apple's own library hands it out.
    const auto combase = GetModuleHandleW(L"combase.dll"), views = GetModuleHandleW(L"AMP.UI.Views.dll");
    if (!combase || !views) { Log(L"fullscreen-button-no-library", Find(button), E_FAIL); return; }
    using Activate = HRESULT (WINAPI*)(HSTRING, IUnknown**);
    using CreateString = HRESULT (WINAPI*)(PCNZWCH, UINT32, HSTRING*);
    using DeleteString = HRESULT (WINAPI*)(HSTRING);
    const auto activate = reinterpret_cast<Activate>(GetProcAddress(views, "DllGetActivationFactory"));
    const auto create = reinterpret_cast<CreateString>(GetProcAddress(combase, "WindowsCreateString"));
    const auto remove = reinterpret_cast<DeleteString>(GetProcAddress(combase, "WindowsDeleteString"));
    if (!activate || !create || !remove) return;
    constexpr wchar_t className[] = L"AMP.UI.Views.FullScreenPlayer";
    HSTRING name = nullptr;
    ComRef factory, statics, instance, player, model;
    HRESULT hr = create(className, ARRAYSIZE(className) - 1, &name);
    if (SUCCEEDED(hr)) hr = activate(name, &factory.value);
    remove(name);
    if (SUCCEEDED(hr)) hr = factory.As(staticsId, statics);
    if (SUCCEEDED(hr)) hr = Slot<GetObject>(statics.value, 6)(statics.value, &instance.value);
    if (SUCCEEDED(hr)) hr = instance.As(playerId, player);
    if (SUCCEEDED(hr)) hr = Slot<GetObject>(player.value, 6)(player.value, &model.value);
    // Without its view model the player has nothing to show.
    if (SUCCEEDED(hr) && !model.value) hr = E_NOT_VALID_STATE;
    using Show = HRESULT (STDMETHODCALLTYPE*)(IUnknown*);
    if (SUCCEEDED(hr)) hr = Slot<Show>(player.value, 8)(player.value);
    Log(L"fullscreen-button-open", Find(button), hr);
}

std::wstring PropertyText(InstanceHandle handle, const wchar_t* name) {
    UINT sourceCount = 0, valueCount = 0;
    PropertyChainSource* sources = nullptr;
    PropertyChainValue* values = nullptr;
    std::wstring text;
    if (FAILED(tree->GetPropertyValuesChain(handle, &sourceCount, &sources, &valueCount, &values))) return text;
    for (UINT i = 0; i < valueCount; ++i) {
        const auto& value = values[i];
        if (text.empty() && value.PropertyName && value.Value && !wcscmp(value.PropertyName, name)) text = value.Value;
        SysFreeString(value.Type);
        SysFreeString(value.DeclaringType);
        SysFreeString(value.ValueType);
        SysFreeString(value.ItemType);
        SysFreeString(value.Value);
        SysFreeString(value.PropertyName);
    }
    for (UINT i = 0; i < sourceCount; ++i) {
        SysFreeString(sources[i].TargetType);
        SysFreeString(sources[i].Name);
        SysFreeString(sources[i].SrcInfo.FileName);
        SysFreeString(sources[i].SrcInfo.Hash);
    }
    CoTaskMemFree(sources);
    CoTaskMemFree(values);
    return text;
}

// A full-screen button to the left of Shuffle.
void AddFullscreenButton(Node& shuffle) {
    if (shuffle.fullscreenHook || wcscmp(shuffle.name, L"ShuffleButton") || !InSidebar(shuffle)) return;
    const Node* row = Find(shuffle.parent);
    bool transport = false;
    for (const Node* p = row; p && !transport; p = Find(p->parent)) transport = !wcscmp(p->name, L"TransportBar");
    if (!transport) return;
    shuffle.fullscreenHook = true;
    const bool stack = !wcscmp(row->type, L"Microsoft.UI.Xaml.Controls.StackPanel");
    const bool grid = !wcscmp(row->type, L"Microsoft.UI.Xaml.Controls.Grid");
    if (!stack && !grid) { Log(L"fullscreen-button-no-place", row, E_NOTIMPL); return; }
    // In a grid both share Shuffle's cell, and Shuffle makes room on its left.
    const std::wstring column = grid ? PropertyText(shuffle.id, L"Grid.Column") : L"0";
    const std::wstring markup = LR"(<Button xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
        xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml" x:Name="StudioFullscreenButton" Grid.Column=")" +
        std::to_wstring(_wtoi(column.c_str())) + LR"("
        Width="44" Height="48" Padding="0" CornerRadius="0" HorizontalAlignment="Left" VerticalAlignment="Center"
        Background="Transparent" Foreground="#FFF2F1EE" BorderThickness="0"
        AutomationProperties.AutomationId="StudioFullscreenButton" AutomationProperties.Name="Enter full screen"
        ToolTipService.ToolTip="Enter full screen">)" + SlabButtonTemplate +
        LR"(<Path Width="16" Height="16" Stretch="Fill" Fill="#FFF2F1EE"
          Data="M 0,0 H 5.8 V 2 H 2 V 5.8 H 0 Z M 10.2,0 H 16 V 5.8 H 14 V 2 H 10.2 Z M 14,10.2 H 16 V 16 H 10.2 V 14 H 14 Z M 0,10.2 H 2 V 14 H 5.8 V 16 H 0 Z"/></Button>)";
    InstanceHandle button = 0;
    HRESULT hr = Load(markup.c_str(), &button);
    if (SUCCEEDED(hr)) hr = ConnectStudioClick(button, OpenFullscreenPlayer, button, 0);
    if (SUCCEEDED(hr)) hr = AppendToPanel(row->id, button, stack);
    if (SUCCEEDED(hr) && grid) hr = SetLiteral(shuffle, L"Margin", L"Microsoft.UI.Xaml.Thickness", L"44,0,0,0");
    Log(L"fullscreen-button", &shuffle, hr);
}

void CALLBACK Apply(HWND, UINT, UINT_PTR id, DWORD);

#include "Colours.h"
#include "Stage.h"
#include "PlasterMenu.h"
#include "PlayerHud.h"
#include "Browsing.h"

// ---- One pass over everything the app has on screen ------------------------------------
// Questions, the mini player and the windows of their own are in the mode of the pages as well.
void StyleOtherPage(Node& node) {
    if (node.xmbStyled) return;
    const bool dialog = !wcscmp(node.type, L"Microsoft.UI.Xaml.Controls.ContentDialog"), mini = !wcscmp(node.type, L"AMP.UI.Views.MiniPlayerView");
    // A song's properties and the like: a window with a page of its own.
    const bool page = !wcscmp(node.type, L"AMP.UI.Controls.PrimaryPage");
    if (!dialog && !mini && !page) return;
    node.xmbStyled = true;
    if (page) {
        WatchPageTheme(node);
        InkWindowButtons(WindowOf(node.id));
        return;
    }
    SetThemeOf(node.id, PagesDark() ? ThemeLight : ThemeDark);
    Log(mini ? L"mini-plaster" : L"dialog-plaster", &node, SetThemeOf(node.id, PagesTheme()));
    if (mini) TintCaption(WindowOf(node.id));
}

// Apple's player shows its own look for a moment before this theme reaches it. From the
// first instant there is only the bare wall, and the player stays unseen until the first
// pass over it is done.
struct PlayerVeil { InstanceHandle page = 0, song = 0; ULONGLONG until = 0, songFrom = 0, songUntil = 0, clearAt = 0; };
thread_local PlayerVeil veil;
void VeilPlayer(const Node& node) {
    if (!wcscmp(node.type, L"AMP.UI.Views.FullScreenPlayerView")) {
        veil = {node.id, 0, GetTickCount64() + 2500, 0, 0, 0};
        SetOpacityOf(node.id, 0.);
        return;
    }
    const auto paint = [](InstanceHandle wall) {
        ComRef panel;
        if (SUCCEEDED(GetInterface(wall, PanelInterface, &panel.value))) Slot<SetObject>(panel.value, 8)(panel.value, SharedObject(StageWall));
    };
    // Children can be reported before the page they belong to.
    const auto isPage = [](const Node& one) { return !wcscmp(one.type, L"AMP.UI.Views.FullScreenPlayerPage"); };
    if (isPage(node)) { for (const auto& child : nodes) if (child.id && child.parent == node.id) paint(child.id); }
    else if (const auto* page = Find(node.parent); page && isPage(*page)) paint(node.id);
}
// Apple hides its cover when the queue runs out and shows it again with the next song. It
// builds or moves the title and the buttons in that moment, so they stay unseen until each
// of them is styled and in its place.
void CoverSwitched(InstanceHandle cover, unsigned) {
    const Node* node = Find(cover);
    const Node* content = node ? Find(node->parent) : nullptr;
    ComRef element;
    if (!content || !stage.shown || wcscmp(content->name, L"MainContent") || FAILED(GetInterface(content->id, ElementInterface, &element.value))) return;
    const auto now = GetTickCount64();
    veil.song = content->id;
    veil.songFrom = now + 40;
    veil.songUntil = now + 700;
    Slot<SetObject>(element.value, SlotOpacityTransition)(element.value, nullptr);
    Slot<PutDouble>(element.value, SlotOpacity)(element.value, 0.);
    if (timer) KillTimer(nullptr, timer);
    timer = SetTimer(nullptr, 0, 10, Apply);
}
bool Collapsed(InstanceHandle id) {
    ComRef element;
    INT visibility = 1;
    using GetVisibility = HRESULT (STDMETHODCALLTYPE*)(IUnknown*, INT*);
    return FAILED(GetInterface(id, ElementInterface, &element.value)) ||
        FAILED(Slot<GetVisibility>(element.value, SlotVisibility - 1)(element.value, &visibility)) || visibility;
}
// Something Apple has hidden keeps its last size, so both count.
bool OnScreen(InstanceHandle id) {
    double width = 0, height = 0;
    return !Collapsed(id) && ReadSize(id, width, height);
}
// Apple moves its column aside while it looks for lyrics. The cover is put back in the middle
// within the same layout pass, so the wrong place is never drawn.
void KeepCentred(InstanceHandle content, unsigned) {
    if (fullscreenLayout.player != content) return;
    const Node* cover = Find(stage.artwork);
    const Node* blank = Find(stage.blank);
    if (cover && OnScreen(cover->parent)) StabilizeFullscreenLayout(cover);
    else if (blank && OnScreen(blank->id)) StabilizeFullscreenLayout(blank);
}
enum : UINT { WatchOpacity = 38, WatchVisibility = 45 };
HRESULT WatchProperty(InstanceHandle id, UINT which, void (*action)(InstanceHandle, unsigned)) {
    const GUID statics = {0xd2921d87,0x3584,0x5e22,{0x8a,0x3a,0xc2,0xc7,0x8d,0xab,0x4f,0x6e}};
    const GUID dependency = {0xe7beaee7,0x160e,0x50f7,{0x87,0x89,0xd6,0x34,0x63,0xf9,0x79,0xfa}};
    ComRef factory, property, object;
    HRESULT hr = RuntimeFactory(L"Microsoft.UI.Xaml.UIElement", statics, factory);
    if (SUCCEEDED(hr)) hr = Slot<GetObject>(factory.value, which)(factory.value, &property.value);
    if (SUCCEEDED(hr)) hr = GetInterface(id, dependency, &object.value);
    if (SUCCEEDED(hr)) {
        auto* handler = new (std::nothrow) StudioClick(action, id, 0);
        INT64 token = 0;
        hr = !handler ? E_OUTOFMEMORY : Slot<HRESULT (STDMETHODCALLTYPE*)(IUnknown*, IUnknown*, IUnknown*, INT64*)>(object.value, 11)(object.value, property.value, handler, &token);
        if (handler) handler->Release();
    }
    return hr;
}
HRESULT WatchLayout(InstanceHandle id, void (*action)(InstanceHandle, unsigned)) {
    ComRef frame;
    HRESULT hr = GetInterface(id, FrameworkElement, &frame.value);
    if (FAILED(hr)) return hr;
    auto* handler = new (std::nothrow) StudioClick(action, id, 0);
    INT64 token = 0;
    hr = !handler ? E_OUTOFMEMORY : Slot<HRESULT (STDMETHODCALLTYPE*)(IUnknown*, IUnknown*, INT64*)>(frame.value, 69)(frame.value, handler, &token);
    if (handler) handler->Release();
    return hr;
}
void WatchCover(Node& cover) {
    if (cover.fullscreenHook) return;
    cover.fullscreenHook = true;
    Log(L"cover-watched", &cover, WatchProperty(cover.id, WatchVisibility, CoverSwitched));
    const Node* content = Find(cover.parent);
    Log(L"layout-watched", content, content ? WatchLayout(content->id, KeepCentred) : E_FAIL);
}
// The mini player with nothing loaded: Apple's blank cover becomes a piece of the broken wall,
// and there is no record to take out.
struct MiniBlank { InstanceHandle cover = 0, picture = 0, toggle = 0; UINT_PTR timer = 0, titleTimer = 0; double way = -1; };
thread_local MiniBlank miniBlank;
// Apple decodes a cover for the size it has at that moment. One that came in the small view
// is read again for the large one. The covers in the queue carry the same name.
void SharpenMiniCover() {
    const GUID imageId = {0x220d3d8d,0x66de,0x53a1,{0xa2,0x15,0xba,0x9c,0x16,0x55,0x65,0xab}};
    const GUID bitmapId = {0x5cc29916,0xa411,0x5bc2,{0xa3,0xc5,0xa0,0x0d,0x99,0xa5,0x9d,0xa8}};
    for (const auto& node : nodes) {
        if (!node.id || wcscmp(node.name, L"StaticArtwork") || !InMini(node)) continue;
        const Node* holder = Find(node.parent);
        for (int depth = 0; holder && depth < 4 && holder->id != miniBlank.picture; ++depth) holder = Find(holder->parent);
        ComRef image, source, bitmap;
        INT width = 0;
        if (!holder || holder->id != miniBlank.picture || FAILED(GetInterface(node.id, imageId, &image.value)) || FAILED(Slot<GetObject>(image.value, 6)(image.value, &source.value)) || !source.value ||
            FAILED(source.As(bitmapId, bitmap)) || FAILED(Slot<HRESULT (STDMETHODCALLTYPE*)(IUnknown*, INT*)>(bitmap.value, 10)(bitmap.value, &width))) continue;
        if (width > 0 && width < 350) Log(L"mini-cover-sharp", &node, Slot<PutInt>(bitmap.value, 11)(bitmap.value, 350));
        return;
    }
}
// In the large view Apple shows the cover only in its blurred backdrop, behind the plaster.
// There the cover itself hangs on the wall, above the title. Apple grows it from 60 points to
// the full 350 on the way, so its place follows from the size it has just now.
void HangMiniCover(InstanceHandle, unsigned) {
    ComRef picture;
    double width = 0, height = 0;
    if (!Find(miniBlank.picture) || !ReadSize(miniBlank.picture, width, height) || width < 1 ||
        FAILED(GetInterface(miniBlank.picture, ElementInterface, &picture.value))) return;
    constexpr double least = 60, full = 350, hung = 184, edge = 16;
    const double way = std::clamp((width - least) / (full - least), 0., 1.);
    if (std::abs(way - miniBlank.way) < .0005) return;
    miniBlank.way = way;
    const float scale = static_cast<float>((least + (hung - least) * way) / width);
    Slot<PutVector>(picture.value, SlotScale)(picture.value, {scale, scale, 1.f});
    Slot<PutVector>(picture.value, SlotTranslation)(picture.value, {static_cast<float>((full - hung) * .5 * way), static_cast<float>(edge * way), 0.f});
}
void ShowMiniCover(InstanceHandle, unsigned) {
    ComRef picture;
    double opacity = 1;
    if (!Find(miniBlank.picture) || !Find(miniBlank.toggle) || Collapsed(miniBlank.toggle) ||
        FAILED(GetInterface(miniBlank.picture, ElementInterface, &picture.value))) return;
    if (SUCCEEDED(Slot<HRESULT (STDMETHODCALLTYPE*)(IUnknown*, double*)>(picture.value, SlotOpacity - 1)(picture.value, &opacity)) && opacity < 1)
        Slot<PutDouble>(picture.value, SlotOpacity)(picture.value, 1.);
    SharpenMiniCover();
}
void FadeMiniTitle(bool show) {
    for (const auto& node : nodes) {
        if (!node.id || wcscmp(node.name, L"TrackTitleAndArtist") || !InMini(node)) continue;
        ComRef element, fade;
        if (FAILED(GetInterface(node.id, ElementInterface, &element.value))) return;
        if (show && ThemeMotionEnabled()) CreateMotionTransition(L"Microsoft.UI.Xaml.ScalarTransition", 140*Milliseconds, fade);
        Slot<SetObject>(element.value, SlotOpacityTransition)(element.value, fade.value);
        Slot<PutDouble>(element.value, SlotOpacity)(element.value, show ? 1. : 0.);
        return;
    }
}
void CALLBACK MiniTitleBack(HWND, UINT, UINT_PTR id, DWORD) {
    KillTimer(nullptr, id);
    miniBlank.titleTimer = 0;
    FadeMiniTitle(true);
}
// On its way the cover crosses the title's, so the title waits until both are in place.
void MiniViewSwitched(InstanceHandle, unsigned) {
    ShowMiniCover(0, 0);
    if (miniBlank.titleTimer) KillTimer(nullptr, miniBlank.titleTimer);
    miniBlank.titleTimer = SetTimer(nullptr, 0, 210, MiniTitleBack);
    if (miniBlank.titleTimer) FadeMiniTitle(false);
}
// A brush made while the blank cover or its window cannot be seen never loads its picture, so
// there is a new one each time it shows.
HRESULT PaintMiniBlank() {
    const Node* node = Find(miniBlank.cover);
    return !node ? E_FAIL : SetXaml(*node, L"Background", (LR"(<ImageBrush xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation" Stretch="UniformToFill" ImageSource=")" +
        PieceFile(L"cover", PagesPlaster()) + L"\"/>").c_str());
}
void CALLBACK MiniSettled(HWND, UINT, UINT_PTR id, DWORD) {
    KillTimer(nullptr, id);
    miniBlank.timer = 0;
    if (!Find(miniBlank.cover)) return;
    // A cover still on its way leaves the blank one for a moment too, but then there is a title.
    bool title = false;
    InstanceHandle button = 0;
    for (const auto& node : nodes) {
        if (!node.id || !InMini(node)) continue;
        if (!wcscmp(node.name, L"TrackTitleAndArtist")) title = title || OnScreen(node.id);
        else if (!wcscmp(node.name, L"StudioMiniFloat")) button = node.id;
    }
    const bool empty = !title && OnScreen(miniBlank.cover);
    ComRef element;
    if (button && SUCCEEDED(GetInterface(button, ElementInterface, &element.value))) {
        Slot<PutDouble>(element.value, SlotOpacity)(element.value, empty ? 0. : 1.);
        Slot<PutInt>(element.value, SlotVisibility)(element.value, empty ? 1 : 0);
    }
    if (empty && miniFloat.popup && !miniFloat.returning) {
        FadeToMiniQueue();
        miniBlank.timer = SetTimer(nullptr, 0, 90, MiniSettled);
        return;
    }
    if (empty && miniFloat.returning) PaintMiniBlank();
    Log(empty ? L"mini-empty" : L"mini-song", Find(miniBlank.cover));
}
void MiniCoverSwitched(InstanceHandle cover, unsigned) {
    const bool shows = !Collapsed(cover);
    Log(shows ? L"mini-blank-shown" : L"mini-blank-gone", Find(cover), shows ? PaintMiniBlank() : S_OK);
    if (miniBlank.timer) KillTimer(nullptr, miniBlank.timer);
    miniBlank.timer = SetTimer(nullptr, 0, 900, MiniSettled);
}
// Apple's white signs for "nothing here" cannot be seen on plaster.
void HideMiniSign(InstanceHandle sign, unsigned) {
    ComRef element;
    if (!Collapsed(sign) && SUCCEEDED(GetInterface(sign, ElementInterface, &element.value))) Slot<PutInt>(element.value, SlotVisibility)(element.value, 1);
}
void StyleMiniBlank(Node& node) {
    if (node.glyphStyled) return;
    if (!wcscmp(node.name, L"PlaceHolderArtwork")) {
        node.glyphStyled = true;
        miniBlank.cover = node.id;
        HRESULT hr = PaintMiniBlank();
        if (SUCCEEDED(hr)) hr = WatchProperty(node.id, WatchVisibility, MiniCoverSwitched);
        Log(L"mini-blank", &node, hr);
        if (miniBlank.timer) KillTimer(nullptr, miniBlank.timer);
        miniBlank.timer = SetTimer(nullptr, 0, 260, MiniSettled);
        return;
    }
    if (!wcscmp(node.name, L"ActualArtwork") || !wcscmp(node.name, L"DefaultViewButton")) {
        node.glyphStyled = true;
        const bool picture = node.name[0] == L'A';
        (picture ? miniBlank.picture : miniBlank.toggle) = node.id;
        HRESULT hr = WatchProperty(node.id, picture ? WatchOpacity : WatchVisibility, picture ? ShowMiniCover : MiniViewSwitched);
        if (picture) {
            miniBlank.way = -1;
            SetLiteral(node, L"CornerRadius", L"Microsoft.UI.Xaml.CornerRadius", L"0");
            if (SUCCEEDED(hr)) hr = WatchLayout(node.id, HangMiniCover);
            HangMiniCover(0, 0);
        }
        Log(L"mini-cover-watched", &node, hr);
        ShowMiniCover(0, 0);
        return;
    }
    if (wcscmp(node.type, L"Microsoft.UI.Xaml.Controls.Image")) return;
    const Node* parent = Find(node.parent);
    const bool logo = !wcscmp(node.name, L"AppleLogoImage");
    if (!logo && (!parent || wcscmp(parent->name, L"PlaceHolderArtwork"))) return;
    node.glyphStyled = true;
    HideMiniSign(node.id, 0);
    if (logo) WatchProperty(node.id, WatchVisibility, HideMiniSign);      // Apple shows it again with every empty queue
}
void LiftVeil(bool song, bool settled, bool empty) {
    const auto reveal = [](InstanceHandle part) {
        ComRef element;
        if (FAILED(GetInterface(part, ElementInterface, &element.value))) return;
        thread_local ComRef fade;
        if (!fade.value && ThemeMotionEnabled()) CreateMotionTransition(L"Microsoft.UI.Xaml.ScalarTransition", 160*Milliseconds, fade);
        Slot<SetObject>(element.value, SlotOpacityTransition)(element.value, fade.value);
        Slot<PutDouble>(element.value, SlotOpacity)(element.value, 1.);
    };
    const auto now = GetTickCount64();
    if (veil.song && (((song || empty) && settled && now >= veil.songFrom) || now >= veil.songUntil)) {
        reveal(veil.song);
        Log(L"song-unveiled", Find(veil.song), settled ? S_OK : S_FALSE);
        veil.song = 0;
    }
    // Without a song nothing more will come. A song that is only on its way gets a moment.
    const ULONGLONG spare = song ? 2100 : empty && settled ? 2360 : 0;
    if (!veil.page || (!(song && settled) && now + spare < veil.until)) return;
    reveal(veil.page);
    Log(L"player-unveiled", Find(veil.page), song && settled ? S_OK : S_FALSE);
    veil.page = 0;
    veil.clearAt = now + (ThemeMotionEnabled() ? 180 : 0);
}

void StyleBrowsingNode(Node& node) {
    ConnectLibraryTiles(node);
    if (IsXmbNode(node)) { PaintJoint(node); return; }
    if (xmb.ready) ++node.shellPasses;
    StyleSlider(node);
    StyleSeekLine(node);
    StyleButton(node);
    ClearButtonFace(node);
    SquareCard(node);
    TrimFilm(node);
    SquareSwitch(node);
    if (InTransport(node)) StyleSongText(node, PaleInk, PaleDustInk);
    StyleGlyph(node);
    StyleTrackText(node);
    InkPictureText(node);
    WatchCard(node);
    FirmSmallLine(node);
    ShadePicture(node);
    HookLibraryDismiss(node);
    StylePageHeading(node);
    AddFullscreenButton(node);
    StyleXmbSurface(node);
    if (node.embedded) return;
    if (StyleNavigationSurface(node) || HideNavigationRule(node) || HideNavigationScrollTrack(node)) {
        node.embedded = true;
        return;
    }
    const bool grid = !wcscmp(node.type, L"Microsoft.UI.Xaml.Controls.Grid");
    if (grid && !wcscmp(node.name, L"TransportBar")) {
        node.embedded = true;
        StyleTransport(node);
        return;
    }
    // The strip with the playing song: bare, on the bar's own slab.
    if (grid || !wcscmp(node.name, L"LCD") || !wcscmp(node.type, L"Microsoft.UI.Xaml.Controls.Border")) {
        const Node* strip = &node;
        for (int depth = 0; strip && depth < 5 && wcscmp(strip->name, L"LCD"); ++depth) strip = Find(strip->parent);
        double width = 0, height = 0;
        if (strip && !wcscmp(strip->name, L"LCD") && ReadSize(node.id, width, height) && width >= 180 && height <= 76) {
            node.embedded = true;
            SetThemeResource(node, L"Background", ClearSurface);
            SetThemeResource(node, L"BorderBrush", ClearSurface);
            SetLiteral(node, L"CornerRadius", L"Microsoft.UI.Xaml.CornerRadius", L"0");
            return;
        }
    }
    if (!wcscmp(node.type, L"AMP.UI.Controls.ListView")) {
        node.embedded = true;
        ComRef list;
        HRESULT result = GetInterface(node.id, AppleListView, &list.value);
        if (SUCCEEDED(result)) result = Slot<PutFlag>(list.value, 9)(list.value, false);
        Log(L"list-no-separators", &node, result);
        return;
    }
    if (InTracklist(node)) {
        if (wcsstr(node.type, L"ListViewItem") || wcsstr(node.type, L"DataGridRow") || wcsstr(node.type, L"TracklistGrid")) {
            node.embedded = true;
            SetThemeResource(node, L"Background", ClearSurface);
            SetLiteral(node, L"BorderThickness", L"Microsoft.UI.Xaml.Thickness", L"0");
            return;
        }
        if (!wcscmp(node.type, L"Microsoft.UI.Xaml.Controls.FontIcon") || !wcscmp(node.type, L"Microsoft.UI.Xaml.Controls.SymbolIcon")) {
            node.embedded = true;
            SetThemeResource(node, L"Foreground", PageInk(node));
            return;
        }
    }
    HideTrackDivider(node);
    if (!node.embedded && grid && !wcscmp(node.name, L"PageRoot") && Find(node.parent) &&
        !wcscmp(Find(node.parent)->type, L"AMP.UI.Views.MainPage")) {
        node.embedded = true;
        Log(L"plaster-page", &node, SetThemeResource(node, L"Background", PlasterWall));
    }
}

void CALLBACK Apply(HWND, UINT, UINT_PTR id, DWORD) {
    KillTimer(nullptr, id);
    timer = 0;
    const auto passStart = std::chrono::steady_clock::now();
    const auto spent = [&] { return std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - passStart).count(); };
    RestyleAppResources();      // reads the mode too: the player's first instant needs its wall at once, dark or light
    UpdateLibraryPage();
    UpdateXmbShell();
    for (auto& node : nodes) {
        if (!node.id || node.xmbStyled) continue;
        if (!wcscmp(node.name, L"PageHeaderBar") || !wcscmp(node.name, L"ContentFrame") ||
            !wcscmp(node.type, L"AMP.UI.Views.ContentPage") || !wcscmp(node.type, L"AMP.UI.Controls.BackDrop"))
            StyleXmbSurface(node);
    }
    if (!pageVeil.parts.empty()) for (auto& node : nodes) if (node.id && !wcscmp(node.name, L"TitleTextBlock") && InSidebar(node)) StylePageHeading(node);
    // The player, the mini player, menus and tips go first and in one go, or Apple's plain look
    // shows until their turn comes. New parts are added as new entries, so each one is looked
    // at for two seconds and then left alone.
    const Node* artwork = nullptr;
    const Node* blank = nullptr;
    const size_t count = nodes.size();
    for (size_t i = 0; i < count; ++i) {
        auto& node = nodes[i];
        if (!node.id || InSidebar(node)) continue;
        if (InFullscreen(node) && !wcscmp(node.name, L"ActualArtwork")) WatchCover(node);
        if (InFullscreen(node) && !wcscmp(node.name, L"AspectRatioGrid")) {
            const Node* parent = Find(node.parent);
            if (parent && !wcscmp(parent->name, L"ActualArtwork")) {
                artwork = &node;
                if (!node.embedded) {
                    node.embedded = true;
                    OpenStage(node);
                }
            }
        } else if (InFullscreen(node) && wcsstr(node.type, L"AspectRatioGrid")) {
            if (const Node* parent = Find(node.parent); parent && !wcscmp(parent->name, L"MainContent")) {
                blank = &node;
                OpenEmptyStage(node);
            }
        }
        if (node.shellPasses >= 20) continue;
        ++node.shellPasses;
        if (InFullscreen(node)) {
            StyleSlider(node);
            StyleSeekLine(node);
            StyleButton(node);
            ClearButtonFace(node);
            StyleGlyph(node);
            StyleExplicitSign(node);
            StylePlayerPart(node);
        } else {
            AddMiniFloatButton(node);
            StylePopup(node);
            SquareSwitch(node);
            StyleSlider(node);      // the volume, in its own small panel
            StyleOtherPage(node);
            if (!InMini(node)) continue;
            StyleMiniBlank(node);
            StyleExplicitSign(node);
            StyleSongText(node, AshInk, DustInk);
            if (const Node* view = Find(node.parent); view && !node.xmbStyled && !wcscmp(node.name, L"ContentGrid") &&
                !wcscmp(view->type, L"AMP.UI.Views.MiniPlayerView")) {
                node.xmbStyled = true;
                Log(L"mini-wall", &node, SetThemeResource(node, L"Background", PlasterWall));
            }
            StyleSeekLine(node);
            StyleButton(node);
            ClearButtonFace(node);
            StyleGlyph(node);
        }
    }
    // The pages follow in batches, so Apple can paint and handle input in between. They are
    // kept in shape behind an open player too: it may be on another screen.
    static thread_local size_t browseCursor = 0;
    static thread_local unsigned roundStart = 0;
    if (!browseCursor) roundStart = treeChanges;
    bool remaining = false;
    const double before = spent();
    for (size_t i = (std::min)(browseCursor, count); i < count; ++i) {
        auto& node = nodes[i];
        if (!node.id || node.shellPasses >= 2 || !InSidebar(node)) continue;
        const double begun = spent();
        if (begun - before >= (artwork ? 4. : pageVeil.parts.empty() ? 7. : 45.)) {      // nobody sees a page that has just loaded
            browseCursor = i;
            remaining = true;
            break;
        }
        StyleBrowsingNode(node);
        if (node.pending) {
            node.pending = false;
            Log(L"sidebar", &node, SetThemeResource(node, L"Background", ClearSurface));
        }
    }
    if (!remaining) {
        browseCursor = 0;
        styledUpTo = roundStart;
    }
    // Apple's player shows either its cover or, with nothing to play, an empty square.
    const bool song = artwork && OnScreen(artwork->parent);
    const bool empty = !song && blank && OnScreen(blank->id);
    const bool settled = StabilizeFullscreenLayout(empty || !artwork ? blank : artwork);
    if (!empty) UpdateFullscreenHud(artwork);
    WatchStage();
    if (song || empty) {
        TellRecord(song);
        ShowRecordButtons(song);
    }
    if (artwork) FeedLyrics();
    LiftVeil(song, settled, empty);
    // A web view inside something that is still fading in is blended over black.
    if (stage.ready && !stage.shown && !veil.page && GetTickCount64() >= veil.clearAt) ShowStage();
    const bool opening = Find(stage.page) && !stage.shown && !stage.missing;
    if (const double elapsed = spent(); elapsed >= 16.) {
        wchar_t event[300];
        swprintf(event, ARRAYSIZE(event), L"theme-pass-ms-%.0f", elapsed);
        Log(event);
    }
    // Elements that arrived in the middle of a round can sit in places it had already passed.
    if (!remaining && treeChanges != roundStart) remaining = true;
    UnveilPage();
    if (remaining && !timer) timer = SetTimer(nullptr, 0, pageVeil.parts.empty() ? 16 : 10, Apply);
    if ((artwork || veil.page || veil.song || opening) && !timer) timer = SetTimer(nullptr, 0, veil.page || veil.song || (opening && stage.ready) ? 16 : artwork ? 100 : 30, Apply);
}

// ---- Keeps the app quick, however long it runs -------------------------------------------
// While a theme is attached, the framework notes where every text, colour and style came from,
// so that Visual Studio could show it. Nothing is ever crossed out, and each new text searches
// the whole list: HOME took 0.9 seconds at first and 2 seconds after eight visits. Nobody reads
// these notes here. In the one build of the framework that is known byte for byte, the two
// functions that write them return at once. Only the running app changes, never a file, and
// any other build is left as it is.
struct NoteTaker { DWORD at; BYTE start[24]; };
constexpr NoteTaker NoteTakers[] = {
    {0x985a68, {0x48,0x89,0x5c,0x24,0x18,0x55,0x56,0x57,0x48,0x83,0xec,0x70,0x48,0x8b,0xf2,0x49,0x8b,0xd9,0x49,0x8b,0xd1,0x41,0x0f,0xb7}},
    {0x9869f0, {0x40,0x55,0x53,0x56,0x57,0x41,0x54,0x41,0x56,0x41,0x57,0x48,0x8d,0x6c,0x24,0xe9,0x48,0x81,0xec,0xa0,0x00,0x00,0x00,0x48}}};
constexpr DWORD KnownFramework = 0x05fcb77a, KnownFrameworkSize = 0x00ea3000;
void StopNoteTaking() {
    auto* image = reinterpret_cast<BYTE*>(GetModuleHandleW(L"Microsoft.UI.Xaml.dll"));
    if (!image) { Log(L"notes-no-framework", nullptr, E_FAIL); return; }
    const auto* header = reinterpret_cast<const IMAGE_NT_HEADERS64*>(image + reinterpret_cast<const IMAGE_DOS_HEADER*>(image)->e_lfanew);
    if (header->FileHeader.TimeDateStamp != KnownFramework || header->OptionalHeader.SizeOfImage != KnownFrameworkSize) {
        Log(L"notes-other-framework", nullptr, S_FALSE);
        return;
    }
    for (const auto& taker : NoteTakers)
        if (memcmp(image + taker.at, taker.start, sizeof(taker.start))) { Log(L"notes-other-code", nullptr, S_FALSE); return; }
    for (const auto& taker : NoteTakers) {
        BYTE* entry = image + taker.at;
        DWORD before = 0, ignored = 0;
        if (!VirtualProtect(entry, 1, PAGE_EXECUTE_READWRITE, &before)) { Log(L"notes-kept", nullptr, HRESULT_FROM_WIN32(GetLastError())); return; }
        InterlockedExchange8(reinterpret_cast<volatile char*>(entry), static_cast<char>(0xc3));      // "return"
        VirtualProtect(entry, 1, before, &ignored);
        FlushInstructionCache(GetCurrentProcess(), entry, 1);
    }
    Log(L"notes-stopped");
}

class Callback final : public IVisualTreeServiceCallback2 {
    LONG refs = 1;
public:
    HRESULT STDMETHODCALLTYPE QueryInterface(REFIID iid, void** out) override {
        if (!out) return E_POINTER;
        *out = nullptr;
        if (iid != __uuidof(IUnknown) && iid != __uuidof(IVisualTreeServiceCallback) &&
            iid != __uuidof(IVisualTreeServiceCallback2)) return E_NOINTERFACE;
        *out = static_cast<IVisualTreeServiceCallback2*>(this);
        AddRef();
        return S_OK;
    }
    ULONG STDMETHODCALLTYPE AddRef() override { return InterlockedIncrement(&refs); }
    ULONG STDMETHODCALLTYPE Release() override { return InterlockedDecrement(&refs); }
    HRESULT STDMETHODCALLTYPE OnElementStateChanged(InstanceHandle, VisualElementState, LPCWSTR) override {
        return S_OK;
    }
    HRESULT STDMETHODCALLTYPE OnVisualTreeChange(ParentChildRelation relation, VisualElement element,
        VisualMutationType mutation) override {
        if (mutation == Remove) {
            if (auto node = Find(element.Handle)) {
                activeNodes.erase(element.Handle);
                if (node->navigationFill) node->navigationFill->Release();
                if (node->frameReceiver) {
                    auto* receiver=static_cast<MiniReceiver*>(node->frameReceiver);
                    receiver->ReleaseFrames();
                    receiver->Release();
                }
                *node = {};
                freeNodes.push_back(node);
            }
            return S_OK;
        }
        Node* node = Find(element.Handle);
        if (!element.Handle) return S_OK;
        // An existing element re-added under a new parent moves its whole subtree.
        if (node && node->parent != relation.Parent) ++zoneGeneration;
        if (!node) {
            if (freeNodes.empty()) {
                nodes.emplace_back();
                node = &nodes.back();
                if (nodes.size() == 8193) Log(L"visual-tree-past-old-limit");
            } else {
                node = freeNodes.back();
                freeNodes.pop_back();
            }
            activeNodes.emplace(element.Handle, node);
        }
        node->shellPasses=0;
        ++treeChanges;
        node->zoneGeneration=0;
        node->id = element.Handle;
        node->parent = relation.Parent;
        node->index = relation.ChildIndex;
        wcsncpy(node->type, element.Type ? element.Type : L"", ARRAYSIZE(node->type) - 1);
        wcsncpy(node->name, element.Name ? element.Name : L"", ARRAYSIZE(node->name) - 1);
        if (!wcscmp(node->name, L"MainSidebar")) {
            node->pending = true;
        }
        VeilPlayer(*node);
        VeilPage(*node);
        if (!timer) timer = SetTimer(nullptr, 0, 32, Apply);
        return S_OK;
    }
} callback;

DWORD WINAPI Advise(void*) {
    const HRESULT result = tree->AdviseVisualTreeChange(&callback);
    Log(L"advise", nullptr, result);
    return 0;
}

class Site final : public IObjectWithSite {
    LONG refs = 1;
    IUnknown* site = nullptr;
public:
    HRESULT STDMETHODCALLTYPE QueryInterface(REFIID iid, void** out) override {
        if (!out) return E_POINTER;
        *out = nullptr;
        if (iid != __uuidof(IUnknown) && iid != __uuidof(IObjectWithSite)) return E_NOINTERFACE;
        *out = static_cast<IObjectWithSite*>(this);
        AddRef();
        return S_OK;
    }
    ULONG STDMETHODCALLTYPE AddRef() override { return InterlockedIncrement(&refs); }
    ULONG STDMETHODCALLTYPE Release() override { return InterlockedDecrement(&refs); }
    HRESULT STDMETHODCALLTYPE SetSite(IUnknown* value) override {
        if (!value || site) return E_UNEXPECTED;
        HRESULT result = value->QueryInterface(__uuidof(IXamlDiagnostics), reinterpret_cast<void**>(&diagnostics));
        if (SUCCEEDED(result))
            result = value->QueryInterface(__uuidof(IVisualTreeService3), reinterpret_cast<void**>(&tree));
        if (FAILED(result)) return result;
        site = value;
        site->AddRef();
        StopNoteTaking();
        HANDLE thread = CreateThread(nullptr, 0, Advise, nullptr, 0, nullptr);
        if (!thread) return HRESULT_FROM_WIN32(GetLastError());
        CloseHandle(thread);
        return S_OK;
    }
    HRESULT STDMETHODCALLTYPE GetSite(REFIID iid, void** out) override {
        return site ? site->QueryInterface(iid, out) : E_FAIL;
    }
} site;

class Factory final : public IClassFactory {
public:
    HRESULT STDMETHODCALLTYPE QueryInterface(REFIID iid, void** out) override {
        if (!out) return E_POINTER;
        *out = nullptr;
        if (iid != __uuidof(IUnknown) && iid != __uuidof(IClassFactory)) return E_NOINTERFACE;
        *out = static_cast<IClassFactory*>(this);
        return S_OK;
    }
    ULONG STDMETHODCALLTYPE AddRef() override { return 2; }
    ULONG STDMETHODCALLTYPE Release() override { return 1; }
    HRESULT STDMETHODCALLTYPE CreateInstance(IUnknown* outer, REFIID iid, void** out) override {
        if (outer) return CLASS_E_NOAGGREGATION;
        return site.QueryInterface(iid, out);
    }
    HRESULT STDMETHODCALLTYPE LockServer(BOOL) override { return S_OK; }
} factory;
}

#ifdef _MSC_VER
#pragma comment(linker, "/EXPORT:DllGetClassObject,PRIVATE")
#pragma comment(linker, "/EXPORT:DllCanUnloadNow,PRIVATE")
#define STUDIO_EXPORT
#else
#define STUDIO_EXPORT __declspec(dllexport)
#endif

extern "C" STUDIO_EXPORT HRESULT WINAPI DllGetClassObject(REFCLSID clsid, REFIID iid, void** out) {
    if (clsid != ThemeClass) return CLASS_E_CLASSNOTAVAILABLE;
    return factory.QueryInterface(iid, out);
}

extern "C" STUDIO_EXPORT HRESULT WINAPI DllCanUnloadNow() { return S_FALSE; }

BOOL WINAPI DllMain(HINSTANCE instance, DWORD reason, LPVOID) {
    if (reason == DLL_PROCESS_ATTACH) module = instance;
    return TRUE;
}





