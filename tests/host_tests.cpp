#include "aex/host.hpp"
#include "aex/bootstrap.hpp"
#include "aex/external_object.hpp"

#include <AE_EffectCBSuites.h>
#include <cstring>
#include <fstream>
#include <iostream>
#include <stdexcept>
#include <thread>
#ifndef _WIN32
#include <dlfcn.h>
#endif

namespace {
enum class Fault { none, suite, no_item, footage, name, lock, options, time, render, world, pixels,
                   script_api, script_error, script_result, script_lock, availability, utility_suite,
                   timeline_read, timeline_set, timeline_unchanged,
                   arb_wrong_type, arb_value, arb_size, arb_lock };
Fault fault = Fault::none;
int suites_live = 0, options_live = 0, receipts_live = 0, memory_live = 0, locks_live = 0;
int effects_live = 0, streams_live = 0, stream_values_live = 0, arb_locks_live = 0;
int checks = 0, factor_x = 1, factor_y = 1;
AEGP_WorldType depth = AEGP_WorldType_8;
AEGP_DeathHook death = nullptr;
AEGP_IdleHook idle = nullptr;
AEGP_UtilitySuite6 utility{};
bool scripting_available = false;
bool nested_idle = false;
int script_calls = 0;
std::string executed_script;
std::string script_result;
std::string script_error;
using BridgeFunction = long (*)(aex::es::TaggedData*, long, aex::es::TaggedData*);
using FreeString = void (*)(void*);
BridgeFunction dll_status = nullptr;
FreeString dll_free = nullptr;
SPBasicSuite basic{};
AEGP_RegisterSuite5 registration{};
AEGP_ItemSuite9 items{};
AEGP_CompSuite11 comps{};
AEGP_ProjSuite6 projects{};
AEGP_LayerSuite8 layers{};
AEGP_EffectSuite4 effects{};
AEGP_StreamSuite5 streams{};
AEGP_DynamicStreamSuite4 dynamics{};
AEGP_KeyframeSuite4 keys{};
PF_HandleSuite1 handles{};
std::uint8_t arb_bytes[] = {1, 0, 1, 0, 0, 1};
A_Boolean shown_names = FALSE, shown_modes = TRUE;
AEGP_RenderOptionsSuite4 options{};
AEGP_RenderSuite5 renders{};
AEGP_WorldSuite3 worlds{};
AEGP_MemorySuite1 memory{};
std::vector<std::uint8_t> buffer;

void expect(bool condition, const char* message) {
    ++checks;
    if (!condition) throw std::runtime_error(message);
}
template <typename T> T handle(std::uintptr_t id = 1) { return reinterpret_cast<T>(id); }
void balanced() {
    expect(suites_live == 0 && options_live == 0 && receipts_live == 0 && memory_live == 0 && locks_live == 0 &&
           effects_live == 0 && streams_live == 0 && stream_values_live == 0 && arb_locks_live == 0,
           "AE suite, render resource, effect, stream, value or handle lock leaked");
}

std::string dll_status_text() {
    aex::es::TaggedData result{};
    expect(dll_status(nullptr, 0, &result) == aex::es::ok && result.type == aex::es::string,
           "Read startup status through the actual DLL ABI");
    const std::string text = result.data.string;
    dll_free(result.data.string);
    return text;
}

void configure() {
    basic.AcquireSuite = [](const char* name, int32 version, const void** output) -> SPErr {
        if (fault == Fault::suite && std::strcmp(name, kAEGPWorldSuite) == 0) return -1;
        if (fault == Fault::utility_suite && std::strcmp(name, kAEGPUtilitySuite) == 0) return -1;
        const struct { const char* name; int version; const void* suite; } available[] = {
            {kAEGPRegisterSuite, kAEGPRegisterSuiteVersion5, &registration},
            {kAEGPItemSuite, kAEGPItemSuiteVersion9, &items},
            {kAEGPCompSuite, kAEGPCompSuiteVersion11, &comps},
            {kAEGPProjSuite, kAEGPProjSuiteVersion6, &projects},
            {kAEGPLayerSuite, kAEGPLayerSuiteVersion8, &layers},
            {kAEGPEffectSuite, kAEGPEffectSuiteVersion4, &effects},
            {kAEGPStreamSuite, kAEGPStreamSuiteVersion5, &streams},
            {kAEGPDynamicStreamSuite, kAEGPDynamicStreamSuiteVersion4, &dynamics},
            {kAEGPKeyframeSuite, kAEGPKeyframeSuiteVersion4, &keys},
            {kPFHandleSuite, kPFHandleSuiteVersion1, &handles},
            {kAEGPRenderOptionsSuite, kAEGPRenderOptionsSuiteVersion4, &options},
            {kAEGPRenderSuite, kAEGPRenderSuiteVersion5, &renders},
            {kAEGPWorldSuite, kAEGPWorldSuiteVersion3, &worlds},
            {kAEGPMemorySuite, kAEGPMemorySuiteVersion1, &memory},
            {kAEGPUtilitySuite, kAEGPUtilitySuiteVersion6, &utility}
        };
        for (const auto& entry : available) {
            if (std::strcmp(name, entry.name) == 0 && version == entry.version) {
                *output = entry.suite;
                ++suites_live;
                return 0;
            }
        }
        return -1;
    };
    basic.ReleaseSuite = [](const char*, int32) -> SPErr { --suites_live; return 0; };
    registration.AEGP_RegisterDeathHook = [](AEGP_PluginID, AEGP_DeathHook hook, AEGP_DeathRefcon) -> A_Err {
        death = hook; return A_Err_NONE;
    };
    registration.AEGP_RegisterIdleHook = [](AEGP_PluginID, AEGP_IdleHook hook, AEGP_IdleRefcon) -> A_Err {
        idle = hook; return A_Err_NONE;
    };
    utility.AEGP_IsScriptingAvailable = [](A_Boolean* available) -> A_Err {
        *available = scripting_available ? TRUE : FALSE;
        return fault == Fault::availability ? A_Err_GENERIC : A_Err_NONE;
    };
    utility.AEGP_ExecuteScript = [](AEGP_PluginID plugin, const A_char* script, A_Boolean platform_encoding,
                                    AEGP_MemHandle* result, AEGP_MemHandle* error) -> A_Err {
        expect(plugin == 42 && !platform_encoding, "Bootstrap must use the plugin ID and UTF-8 encoding");
        expect(dll_status ? dll_status_text().find("\"state\":\"executing\"") != std::string::npos :
               aex::startup_status().state == "executing", "Bootstrap status must permit reentrant diagnostics");
        ++script_calls;
        executed_script = script;
        if (nested_idle) {
            A_long sleep = 60;
            const int calls_before = script_calls;
            expect(idle(nullptr, nullptr, &sleep) == A_Err_NONE && script_calls == calls_before,
                   "Nested idle callback must not execute the bootstrap twice");
        }
        script_result = fault == Fault::script_result ? "unexpected result" : aex::startup_ready_token;
        *result = handle<AEGP_MemHandle>(2); ++memory_live;
        if (fault == Fault::script_error) {
            script_error = "SyntaxError: mock bootstrap failure";
            *error = handle<AEGP_MemHandle>(3); ++memory_live;
        }
        return fault == Fault::script_api ? A_Err_GENERIC : A_Err_NONE;
    };
    items.AEGP_GetActiveItem = [](AEGP_ItemH* output) -> A_Err {
        *output = fault == Fault::no_item ? nullptr : handle<AEGP_ItemH>(); return A_Err_NONE;
    };
    projects.AEGP_GetNumProjects = [](A_long* output) -> A_Err { *output = 1; return A_Err_NONE; };
    projects.AEGP_GetProjectByIndex = [](A_long index, AEGP_ProjectH* output) -> A_Err {
        expect(index == 0, "Use the single current project");
        *output = handle<AEGP_ProjectH>(); return A_Err_NONE;
    };
    items.AEGP_GetFirstProjItem = [](AEGP_ProjectH, AEGP_ItemH* output) -> A_Err {
        *output = handle<AEGP_ItemH>(2); return A_Err_NONE;
    };
    items.AEGP_GetNextProjItem = [](AEGP_ProjectH, AEGP_ItemH current, AEGP_ItemH* output) -> A_Err {
        *output = current == handle<AEGP_ItemH>(2) ? handle<AEGP_ItemH>() : nullptr;
        return A_Err_NONE;
    };
    items.AEGP_GetItemID = [](AEGP_ItemH item, A_long* output) -> A_Err {
        *output = item == handle<AEGP_ItemH>() ? 42 : 17; return A_Err_NONE;
    };
    items.AEGP_GetItemType = [](AEGP_ItemH, AEGP_ItemType* output) -> A_Err {
        *output = static_cast<AEGP_ItemType>(fault == Fault::footage ? AEGP_ItemType_FOOTAGE : AEGP_ItemType_COMP);
        return A_Err_NONE;
    };
    items.AEGP_GetItemCurrentTime = [](AEGP_ItemH, A_Time* output) -> A_Err {
        *output = {132, 24}; return A_Err_NONE;
    };
    items.AEGP_GetItemName = [](AEGP_PluginID, AEGP_ItemH, AEGP_MemHandle* output) -> A_Err {
        *output = handle<AEGP_MemHandle>(); ++memory_live;
        return fault == Fault::name ? A_Err_GENERIC : A_Err_NONE;
    };
    memory.AEGP_LockMemHandle = [](AEGP_MemHandle h, void** output) -> A_Err {
        if (fault == Fault::lock || (fault == Fault::script_lock && h != handle<AEGP_MemHandle>())) return A_Err_GENERIC;
        static char16_t name[] = u"모의:Comp";
        if (h == handle<AEGP_MemHandle>(2)) *output = script_result.data();
        else if (h == handle<AEGP_MemHandle>(3)) *output = script_error.data();
        else *output = name;
        ++locks_live; return A_Err_NONE;
    };
    memory.AEGP_UnlockMemHandle = [](AEGP_MemHandle) -> A_Err { --locks_live; return A_Err_NONE; };
    memory.AEGP_FreeMemHandle = [](AEGP_MemHandle) -> A_Err { --memory_live; return A_Err_NONE; };
    comps.AEGP_GetCompFromItem = [](AEGP_ItemH, AEGP_CompH* output) -> A_Err {
        *output = handle<AEGP_CompH>(); return A_Err_NONE;
    };
    comps.AEGP_GetMostRecentlyUsedComp = [](AEGP_CompH* output) -> A_Err {
        *output = fault == Fault::no_item ? nullptr : handle<AEGP_CompH>(); return A_Err_NONE;
    };
    comps.AEGP_GetItemFromComp = [](AEGP_CompH, AEGP_ItemH* output) -> A_Err {
        *output = handle<AEGP_ItemH>(); return A_Err_NONE;
    };
    comps.AEGP_GetShowLayerNameOrSourceName = [](AEGP_CompH, A_Boolean* output) -> A_Err {
        *output = shown_names; return fault == Fault::timeline_read ? A_Err_GENERIC : A_Err_NONE;
    };
    comps.AEGP_SetShowLayerNameOrSourceName = [](AEGP_CompH, A_Boolean value) -> A_Err {
        if (fault == Fault::timeline_set) return A_Err_GENERIC;
        if (fault != Fault::timeline_unchanged) shown_names = value;
        return A_Err_NONE;
    };
    comps.AEGP_GetShowBlendModes = [](AEGP_CompH, A_Boolean* output) -> A_Err {
        *output = shown_modes; return A_Err_NONE;
    };
    comps.AEGP_SetShowBlendModes = [](AEGP_CompH, A_Boolean value) -> A_Err {
        shown_modes = value; return A_Err_NONE;
    };
    layers.AEGP_GetLayerFromLayerID = [](AEGP_CompH, AEGP_LayerIDVal id, AEGP_LayerH* output) -> A_Err {
        *output = id == 77 ? handle<AEGP_LayerH>() : nullptr; return A_Err_NONE;
    };
    effects.AEGP_GetLayerNumEffects = [](AEGP_LayerH, A_long* output) -> A_Err { *output = 2; return A_Err_NONE; };
    effects.AEGP_GetLayerEffectByIndex = [](AEGP_PluginID, AEGP_LayerH, AEGP_EffectIndex index,
                                          AEGP_EffectRefH* output) -> A_Err {
        expect(index == 1, "Resolve the specific effect instance by index");
        *output = handle<AEGP_EffectRefH>(); ++effects_live; return A_Err_NONE;
    };
    effects.AEGP_GetInstalledKeyFromLayerEffect = [](AEGP_EffectRefH, AEGP_InstalledEffectKey* output) -> A_Err {
        *output = 1; return A_Err_NONE;
    };
    effects.AEGP_GetEffectMatchName = [](AEGP_InstalledEffectKey, A_char* output) -> A_Err {
        constexpr char name[] = "ADBE CurvesCustom";
        std::memcpy(output, name, sizeof(name)); return A_Err_NONE;
    };
    effects.AEGP_GetEffectParamUnionByIndex = [](AEGP_PluginID, AEGP_EffectRefH, PF_ParamIndex index,
                                               PF_ParamType* type, PF_ParamDefUnion*) -> A_Err {
        expect(index == 2, "Parameter match name suffix is not its native index");
        *type = PF_Param_ARBITRARY_DATA; return A_Err_NONE;
    };
    effects.AEGP_DisposeEffect = [](AEGP_EffectRefH) -> A_Err { --effects_live; return A_Err_NONE; };
    streams.AEGP_GetEffectNumParamStreams = [](AEGP_EffectRefH, A_long* output) -> A_Err {
        *output = 3; return A_Err_NONE;
    };
    streams.AEGP_GetNewEffectStreamByIndex = [](AEGP_PluginID, AEGP_EffectRefH, PF_ParamIndex index,
                                              AEGP_StreamRefH* output) -> A_Err {
        *output = handle<AEGP_StreamRefH>(index); ++streams_live; return A_Err_NONE;
    };
    streams.AEGP_DisposeStream = [](AEGP_StreamRefH) -> A_Err {
        --streams_live; return A_Err_NONE;
    };
    dynamics.AEGP_GetMatchName = [](AEGP_StreamRefH ref, A_char* output) -> A_Err {
        constexpr char expected[] = "ADBE CurvesCustom-0001";
        constexpr char unrelated[] = "ADBE CurvesCustom-0002";
        std::memcpy(output, ref == handle<AEGP_StreamRefH>(2) ? expected : unrelated, sizeof(expected));
        return A_Err_NONE;
    };
    streams.AEGP_GetStreamType = [](AEGP_StreamRefH, AEGP_StreamType* output) -> A_Err {
        *output = fault == Fault::arb_wrong_type ? AEGP_StreamType_OneD : AEGP_StreamType_ARB;
        return A_Err_NONE;
    };
    keys.AEGP_GetStreamNumKFs = [](AEGP_StreamRefH, A_long* output) -> A_Err { *output = 2; return A_Err_NONE; };
    streams.AEGP_GetNewStreamValue = [](AEGP_PluginID, AEGP_StreamRefH ref, AEGP_LTimeMode mode,
                                       const A_Time* time, A_Boolean pre_expr, AEGP_StreamValue2* output) -> A_Err {
        expect(mode == AEGP_LTimeMode_CompTime && pre_expr && time->scale != 0, "Sample comp time before expressions");
        output->streamH = ref;
        output->val.arbH = handle<AEGP_ArbBlockVal>();
        ++stream_values_live;
        return fault == Fault::arb_value ? A_Err_GENERIC : A_Err_NONE;
    };
    streams.AEGP_DisposeStreamValue = [](AEGP_StreamValue2*) -> A_Err {
        if (arb_locks_live != 0 || streams_live != 1) return A_Err_GENERIC;
        --stream_values_live; return A_Err_NONE;
    };
    handles.host_get_handle_size = [](PF_Handle) -> A_HandleSize {
        return fault == Fault::arb_size ? 65537 : sizeof(arb_bytes);
    };
    handles.host_lock_handle = [](PF_Handle) -> void* {
        if (fault == Fault::arb_lock) return nullptr;
        ++arb_locks_live; return arb_bytes;
    };
    handles.host_unlock_handle = [](PF_Handle) { --arb_locks_live; };
    comps.AEGP_GetCompDisplayStartTime = [](AEGP_CompH, A_Time* output) -> A_Err {
        *output = {0, 24}; return A_Err_NONE;
    };
    comps.AEGP_GetCompFramerate = [](AEGP_CompH, A_FpLong* output) -> A_Err { *output = 24; return A_Err_NONE; };
    comps.AEGP_GetCompDisplayDropFrame = [](AEGP_CompH, A_Boolean* output) -> A_Err { *output = FALSE; return A_Err_NONE; };
    comps.AEGP_GetCompDownsampleFactor = [](AEGP_CompH, AEGP_DownsampleFactor* output) -> A_Err {
        *output = {4, 4}; return A_Err_NONE;
    };
    options.AEGP_NewFromItem = [](AEGP_PluginID, AEGP_ItemH, AEGP_RenderOptionsH* output) -> A_Err {
        *output = handle<AEGP_RenderOptionsH>(); ++options_live;
        return fault == Fault::options ? A_Err_GENERIC : A_Err_NONE;
    };
    options.AEGP_Dispose = [](AEGP_RenderOptionsH) -> A_Err { --options_live; return A_Err_NONE; };
    options.AEGP_SetTime = [](AEGP_RenderOptionsH, A_Time time) -> A_Err {
        expect(time.value == 132 && time.scale == 24, "Render must use the CTI, not display start time");
        return fault == Fault::time ? A_Err_GENERIC : A_Err_NONE;
    };
    options.AEGP_SetDownsampleFactor = [](AEGP_RenderOptionsH, A_short x, A_short y) -> A_Err {
        factor_x = x; factor_y = y; return A_Err_NONE;
    };
    options.AEGP_SetMatteMode = [](AEGP_RenderOptionsH, AEGP_MatteMode mode) -> A_Err {
        expect(mode == AEGP_MatteMode_STRAIGHT, "Request straight alpha"); return A_Err_NONE;
    };
    options.AEGP_SetChannelOrder = [](AEGP_RenderOptionsH, AEGP_ChannelOrder order) -> A_Err {
        expect(order == AEGP_ChannelOrder_ARGB, "Request ARGB pixel layout"); return A_Err_NONE;
    };
    options.AEGP_SetRegionOfInterest = [](AEGP_RenderOptionsH, const A_LRect* roi) -> A_Err {
        expect(roi->left == 0 && roi->top == 0 && roi->right == 0 && roi->bottom == 0, "Request complete frame");
        return A_Err_NONE;
    };
    options.AEGP_SetRenderGuideLayers = [](AEGP_RenderOptionsH, A_Boolean enabled) -> A_Err {
        expect(enabled != FALSE, "Composition guide layers must render"); return A_Err_NONE;
    };
    renders.AEGP_RenderAndCheckoutFrame = [](AEGP_RenderOptionsH, AEGP_RenderSuiteCheckForCancel,
                                             AEGP_CancelRefcon, AEGP_FrameReceiptH* output) -> A_Err {
        *output = handle<AEGP_FrameReceiptH>(); ++receipts_live;
        return fault == Fault::render ? A_Err_GENERIC : A_Err_NONE;
    };
    renders.AEGP_CheckinFrame = [](AEGP_FrameReceiptH) -> A_Err { --receipts_live; return A_Err_NONE; };
    renders.AEGP_GetReceiptWorld = [](AEGP_FrameReceiptH, AEGP_WorldH* output) -> A_Err {
        *output = handle<AEGP_WorldH>(); return fault == Fault::world ? A_Err_GENERIC : A_Err_NONE;
    };
    worlds.AEGP_GetSize = [](AEGP_WorldH, A_long* width, A_long* height) -> A_Err {
        *width = 8 / factor_x; *height = 4 / factor_y; return A_Err_NONE;
    };
    worlds.AEGP_GetType = [](AEGP_WorldH, AEGP_WorldType* output) -> A_Err { *output = depth; return A_Err_NONE; };
    worlds.AEGP_GetRowBytes = [](AEGP_WorldH, A_u_long* output) -> A_Err {
        const int pixel_size = depth == AEGP_WorldType_8 ? 4 : depth == AEGP_WorldType_16 ? 8 : 16;
        *output = (8 / factor_x) * pixel_size + 16;
        buffer.assign(*output * (4 / factor_y), 0xcc);
        for (int y = 0; y < 4 / factor_y; ++y) {
            for (int x = 0; x < 8 / factor_x; ++x) {
                auto* dest = buffer.data() + y * *output + x * pixel_size;
                if (depth == AEGP_WorldType_8) {
                    const PF_Pixel8 p{128, 64, 128, 255}; std::memcpy(dest, &p, sizeof(p));
                } else if (depth == AEGP_WorldType_16) {
                    const PF_Pixel16 p{16384, 8192, 16384, 32768}; std::memcpy(dest, &p, sizeof(p));
                } else {
                    const PF_PixelFloat p{0.5f, 0.25f, 0.5f, 1.0f}; std::memcpy(dest, &p, sizeof(p));
                }
            }
        }
        return A_Err_NONE;
    };
    worlds.AEGP_GetBaseAddr8 = [](AEGP_WorldH, PF_Pixel8** output) -> A_Err {
        *output = reinterpret_cast<PF_Pixel8*>(buffer.data()); return fault == Fault::pixels ? A_Err_GENERIC : A_Err_NONE;
    };
    worlds.AEGP_GetBaseAddr16 = [](AEGP_WorldH, PF_Pixel16** output) -> A_Err {
        *output = reinterpret_cast<PF_Pixel16*>(buffer.data()); return A_Err_NONE;
    };
    worlds.AEGP_GetBaseAddr32 = [](AEGP_WorldH, PF_PixelFloat** output) -> A_Err {
        *output = reinterpret_cast<PF_PixelFloat*>(buffer.data()); return A_Err_NONE;
    };
}
} // namespace

int main(int argc, char** argv) {
    try {
        configure();
#ifdef _WIN32
        const auto startup_script = aex::load_embedded_startup_script();
#else
        if (argc != 2) throw std::runtime_error("Pass the built AExtendedScript.plugin bundle");
        const auto built_bundle = std::filesystem::canonical(std::filesystem::u8path(argv[1]));
        const auto read_resource = [&built_bundle](const char* name) {
            std::ifstream input(built_bundle / "Contents" / "Resources" / name, std::ios::binary);
            if (!input) throw std::runtime_error(std::string("Missing fixture resource: ") + name);
            return std::string(std::istreambuf_iterator<char>(input), std::istreambuf_iterator<char>());
        };
        const auto startup_script = aex::make_startup_script(
            read_resource("AppCommand.jsx") + "\n" + read_resource("AExtendedScript.jsx"), built_bundle.u8string());
#endif
        expect(startup_script.find("__aexEmbeddedBinaryPath") != std::string::npos &&
               startup_script.find("var aexCreateAppCommand") != std::string::npos &&
               startup_script.find("0.9.1") != std::string::npos, "Load both actual wrapper resources");
        const auto generated = std::filesystem::current_path() / "out" / "test-output";
        std::filesystem::create_directories(generated);
        std::ofstream(generated / "embedded-bootstrap.jsx", std::ios::binary) << startup_script;
        aex::initialize_host(&basic, 42, startup_script);
        expect(aex::host_ready(), "Initialized host readiness");
        expect(idle && script_calls == 0 && aex::startup_status().state == "waiting",
               "Plugin entry must defer scripting to idle");
        A_long sleep = 60;
        expect(idle(nullptr, nullptr, &sleep) == A_Err_NONE && script_calls == 0,
               "Wait for the scripting engine without executing JS");
        balanced();
        scripting_available = true;
        nested_idle = true;
        expect(idle(nullptr, nullptr, &sleep) == A_Err_NONE && script_calls == 1 && executed_script == startup_script &&
               aex::startup_status().state == "ready" && aex::startup_status().attempts == 1,
               "Execute embedded bootstrap once when scripting is ready");
        nested_idle = false;
        for (int i = 0; i < 100; ++i) idle(nullptr, nullptr, &sleep);
        expect(script_calls == 1, "Successful initialization must not rerun on later idle calls");
        balanced();
        for (auto failure : {Fault::script_api, Fault::script_error, Fault::script_result,
                             Fault::script_lock, Fault::availability, Fault::utility_suite}) {
            aex::shutdown_host();
            aex::initialize_host(&basic, 42, startup_script);
            fault = failure;
            const int before = script_calls;
            for (int i = 0; i < 4; ++i) {
                expect(idle(nullptr, nullptr, &sleep) == A_Err_NONE, "SDK/script errors must not escape idle");
                balanced();
            }
            const bool pre_execution = failure == Fault::availability || failure == Fault::utility_suite;
            expect(aex::startup_status().state == "failed" && !aex::startup_status().err.empty() &&
                   script_calls - before == (pre_execution ? 0 : 3), "Bound startup failures and retain diagnostics");
            if (failure == Fault::script_error)
                expect(aex::startup_status().err == "SyntaxError: mock bootstrap failure", "Preserve AE script error detail");
        }
        fault = Fault::none;
        aex::shutdown_host();
        aex::initialize_host(&basic, 42, startup_script);
        fault = Fault::script_error;
        idle(nullptr, nullptr, &sleep);
        expect(aex::startup_status().state == "waiting", "Retry a transient script failure");
        fault = Fault::none;
        idle(nullptr, nullptr, &sleep);
        expect(aex::startup_status().state == "ready" && aex::startup_status().attempts == 2 &&
               aex::startup_status().err.empty(), "Recover before the retry limit");
        balanced();
        for (auto test_depth : {AEGP_WorldType_8, AEGP_WorldType_16, AEGP_WorldType_32}) {
            depth = test_depth;
            for (bool full : {false, true}) {
                const auto capture = aex::capture_current_comp(full);
                expect(capture.image.width == (full ? 8u : 2u) && capture.image.height == (full ? 4u : 1u),
                       "Preview/full rendering dimensions");
                expect(capture.comp_name == u8"모의:Comp" && capture.timecode == "00-00-05-12", "Capture metadata");
                for (std::size_t i = 0; i < capture.image.rgba.size(); i += 4) {
                    expect(capture.image.rgba[i] == 64 && capture.image.rgba[i + 1] == 128 &&
                           capture.image.rgba[i + 2] == 255 && capture.image.rgba[i + 3] == 128,
                           "Native-depth pixel conversion and padding");
                }
                balanced();
            }
        }
        depth = AEGP_WorldType_8;
        for (auto failure : {Fault::suite, Fault::no_item, Fault::footage, Fault::name, Fault::lock,
                             Fault::options, Fault::time, Fault::render, Fault::world, Fault::pixels}) {
            fault = failure;
            bool caught = false;
            try { aex::capture_current_comp(false); } catch (const std::exception&) { caught = true; }
            expect(caught, "Injected SDK error must propagate");
            balanced();
        }
        fault = Fault::none;
        using Display = aex::TimelineDisplay;
        expect(aex::most_recent_comp_id() == 42, "Resolve the recent composition via item ID");
        fault = Fault::no_item;
        expect(aex::most_recent_comp_id() == 0, "Handle absence of a recent composition");
        fault = Fault::none;
        expect(!aex::timeline_display(42, Display::layer_names), "Read source-name display");
        expect(aex::timeline_display(42, Display::layer_names, true), "Confirm layer-name display");
        expect(!aex::timeline_display(42, Display::blend_modes, false), "Confirm hidden blend-mode display");
        balanced();
        for (auto failure : {Fault::footage, Fault::timeline_read, Fault::timeline_set, Fault::timeline_unchanged}) {
            fault = failure;
            bool caught = false;
            try { aex::timeline_display(42, Display::layer_names, false); }
            catch (const std::exception&) { caught = true; }
            expect(caught, "Reject invalid comp, AE error or unconfirmed change");
            if (failure == Fault::timeline_read) shown_names = TRUE;
            balanced();
        }
        fault = Fault::none;
        bool missing_id = false;
        try { aex::timeline_display(99, Display::layer_names); }
        catch (const std::exception&) { missing_id = true; }
        expect(missing_id, "Reject a missing composition ID");
        balanced();
        const auto sample = aex::inspect_custom_value(42, 77, 1, "ADBE CurvesCustom", "ADBE CurvesCustom-0001", A_Time{1, 2});
        expect(sample.wire_result() == "1|2|2|2|11|6|010001000001|AQABAAAB", "Report and encode an owned copy of the ARB");
        balanced();
        fault = Fault::arb_value;
        expect(aex::inspect_effect_parameter(42, 77, 1, "ADBE CurvesCustom", "ADBE CurvesCustom-0001") == "2|11|7",
               "Metadata uses the SDK index and does not acquire a live value");
        balanced();
        for (auto failure : {Fault::arb_wrong_type, Fault::arb_value, Fault::arb_size, Fault::arb_lock}) {
            fault = failure;
            bool caught = false;
            try { aex::inspect_custom_value(42, 77, 1, "ADBE CurvesCustom", "ADBE CurvesCustom-0001", std::nullopt); }
            catch (const std::exception&) { caught = true; }
            expect(caught, "Reject failed or invalid ARB acquisition");
            balanced();
        }
        fault = Fault::none;
        dynamics.AEGP_GetNewStreamRefForLayer = [](AEGP_PluginID, AEGP_LayerH, AEGP_StreamRefH* output) -> A_Err {
            *output = handle<AEGP_StreamRefH>(21); ++streams_live; return A_Err_NONE;
        };
        dynamics.AEGP_GetStreamGroupingType = [](AEGP_StreamRefH ref, AEGP_StreamGroupingType* out) -> A_Err {
            *out = ref == handle<AEGP_StreamRefH>(22) ? AEGP_StreamGroupingType_INDEXED_GROUP
                                                     : AEGP_StreamGroupingType_NAMED_GROUP;
            return A_Err_NONE;
        };
        dynamics.AEGP_GetNewStreamRefByMatchname = [](AEGP_PluginID, AEGP_StreamRefH parent, const char* name,
                                                    AEGP_StreamRefH* out) -> A_Err {
            if (parent == handle<AEGP_StreamRefH>(21) && std::strcmp(name, "ADBE Root Vectors Group") == 0)
                *out = handle<AEGP_StreamRefH>(22);
            else if (parent == handle<AEGP_StreamRefH>(23) && std::strcmp(name, "ADBE Vector Grad Colors") == 0)
                *out = handle<AEGP_StreamRefH>(24);
            else return A_Err_GENERIC;
            ++streams_live; return A_Err_NONE;
        };
        dynamics.AEGP_GetNewStreamRefByIndex = [](AEGP_PluginID, AEGP_StreamRefH parent, A_long index,
                                                 AEGP_StreamRefH* out) -> A_Err {
            if (parent != handle<AEGP_StreamRefH>(22) || (index != 1 && index != 2)) return A_Err_GENERIC;
            *out = handle<AEGP_StreamRefH>(index == 1 ? 23 : 25);
            ++streams_live; return A_Err_NONE;
        };
        dynamics.AEGP_GetMatchName = [](AEGP_StreamRefH ref, A_char* out) -> A_Err {
            const char* name = "ADBE Vector Graphic - G-Stroke";
            if (ref == handle<AEGP_StreamRefH>(22)) name = "ADBE Root Vectors Group";
            if (ref == handle<AEGP_StreamRefH>(23)) name = "ADBE Vector Graphic - G-Fill";
            if (ref == handle<AEGP_StreamRefH>(24)) name = "ADBE Vector Grad Colors";
            std::memcpy(out, name, std::strlen(name) + 1);
            return A_Err_NONE;
        };
        dynamics.AEGP_GetDynamicStreamFlags = [](AEGP_StreamRefH, AEGP_DynStreamFlags* out) -> A_Err {
            *out = 1; return A_Err_NONE;
        };
        streams.AEGP_GetStreamType = [](AEGP_StreamRefH, AEGP_StreamType* out) -> A_Err {
            *out = AEGP_StreamType_NO_DATA; return A_Err_NONE;
        };
        streams.AEGP_GetStreamProperties = [](AEGP_StreamRefH, AEGP_StreamFlags* out, A_FpLong*, A_FpLong*) -> A_Err {
            *out = AEGP_StreamFlag_IS_SPATIAL; return A_Err_NONE;
        };
        streams.AEGP_IsStreamTimevarying = [](AEGP_StreamRefH, A_Boolean* out) -> A_Err {
            *out = TRUE; return A_Err_NONE;
        };
        keys.AEGP_GetKeyframeTime = [](AEGP_StreamRefH, AEGP_KeyframeIndex index, AEGP_LTimeMode, A_Time* out) -> A_Err {
            *out = {index * 24, 24}; return A_Err_NONE;
        };
        streams.AEGP_GetNewStreamValue = [](AEGP_PluginID, AEGP_StreamRefH, AEGP_LTimeMode,
                                           const A_Time*, A_Boolean, AEGP_StreamValue2*) -> A_Err {
            throw std::runtime_error("Gradient NO_DATA must not request a stream value");
        };
        keys.AEGP_GetNewKeyframeValue = [](AEGP_PluginID, AEGP_StreamRefH, AEGP_KeyframeIndex,
                                         AEGP_StreamValue2*) -> A_Err {
            throw std::runtime_error("Gradient NO_DATA must not request a stored value");
        };
        std::vector<aex::GradientPathSegment> gradient{{0, "ADBE Root Vectors Group"},
            {2, "ADBE Vector Graphic - G-Fill"}, {0, "ADBE Vector Grad Colors"}};
        expect(aex::probe_gradient(42, 77, gradient, A_Time{1, 2}) ==
            "0|0|4|0|1|0|1|0|2|-|1|2|0,0,24,-|0,24,24,-",
            "A NO_DATA Gradient can expose key timing without exposing a value");
        balanced();
        gradient[1].index = 3;
        bool wrong_gradient = false;
        try { aex::probe_gradient(42, 77, gradient, A_Time{1, 2}); }
        catch (const aex::CustomValueError& error) { wrong_gradient = std::strcmp(error.code, "PROPERTY_NOT_FOUND") == 0; }
        expect(wrong_gradient, "Reject duplicate path indices when the expected stream Match Name differs");
        balanced();
        bool thread_blocked = false;
        std::thread worker([&] {
            try { aex::capture_current_comp(false); }
            catch (const std::exception& error) {
                thread_blocked = std::strstr(error.what(), "main thread") != nullptr &&
                    aex::startup_status().state == "wrong-thread";
            }
        });
        worker.join();
        expect(thread_blocked, "Reject SDK calls from worker threads");
        balanced();
        for (int i = 0; i < 100; ++i) { aex::capture_current_comp(false); balanced(); }
        expect(death && death(nullptr, nullptr) == A_Err_NONE && !aex::host_ready(), "AE shutdown lifecycle");
        const int before_shutdown_idle = script_calls;
        idle(nullptr, nullptr, &sleep);
        expect(script_calls == before_shutdown_idle && aex::startup_status().state == "uninitialized",
               "Do not execute scripts after AE shutdown");
        if (argc > 1) {
            // A renamed copy in a directory containing no JSX proves that
            // EntryPointFunc uses the DLL resource and the DLL's own path.
            const auto isolated = std::filesystem::current_path() / "out" / std::filesystem::u8path(u8"single-file-한글");
            std::filesystem::create_directories(isolated);
#ifdef _WIN32
            const auto binary = isolated / "renamed plugin.aex";
            std::filesystem::copy_file(std::filesystem::u8path(argv[1]), binary,
                                       std::filesystem::copy_options::overwrite_existing);
            expect(!std::filesystem::exists(isolated / "AExtendedScript.jsx"), "Isolated plugin must have no JSX sidecar");
            const auto module = LoadLibraryW(binary.c_str());
            expect(module != nullptr, "Load isolated plugin DLL");
#else
            const auto bundle = isolated / "renamed plugin.plugin";
            std::filesystem::copy(std::filesystem::u8path(argv[1]), bundle,
                std::filesystem::copy_options::recursive | std::filesystem::copy_options::overwrite_existing);
            expect(!std::filesystem::exists(isolated / "AExtendedScript.jsx"), "Isolated plugin must have no JSX sidecar");
            const auto binary = bundle / "Contents" / "MacOS" / "AExtendedScript";
            const auto module = dlopen(binary.c_str(), RTLD_NOW | RTLD_LOCAL);
            if (!module) throw std::runtime_error(dlerror());
#endif
            using EntryPoint = A_Err (*)(SPBasicSuite*, A_long, A_long, AEGP_PluginID, AEGP_GlobalRefcon*);
#ifdef _WIN32
            const auto entry = reinterpret_cast<EntryPoint>(GetProcAddress(module, "EntryPointFunc"));
            dll_status = reinterpret_cast<BridgeFunction>(GetProcAddress(module, "getStartupStatus"));
            dll_free = reinterpret_cast<FreeString>(GetProcAddress(module, "ESFreeMem"));
#else
            const auto entry = reinterpret_cast<EntryPoint>(dlsym(module, "EntryPointFunc"));
            dll_status = reinterpret_cast<BridgeFunction>(dlsym(module, "getStartupStatus"));
            dll_free = reinterpret_cast<FreeString>(dlsym(module, "ESFreeMem"));
#endif
            expect(entry && dll_status && dll_free, "Actual plugin exports");
            AEGP_GlobalRefcon refcon = nullptr;
            expect(entry(&basic, 1, 9, 42, &refcon) == A_Err_NONE, "Initialize the actual DLL entry point");
            expect(dll_status_text().find("\"state\":\"waiting\"") != std::string::npos,
                   "DLL entry point must defer initialization");
            nested_idle = true;
            const int before_dll_idle = script_calls;
            idle(nullptr, nullptr, &sleep);
            nested_idle = false;
            expect(script_calls == before_dll_idle + 1 &&
                   dll_status_text().find("\"state\":\"ready\"") != std::string::npos,
                   "Actual DLL idle hook registers once");
            expect(executed_script.find(
#ifdef _WIN32
                       "renamed plugin.aex"
#else
                       "renamed plugin.plugin"
#endif
                   ) != std::string::npos &&
                   executed_script.find(u8"single-file-한글") != std::string::npos,
                   "Embedded bootstrap must bind the renamed Unicode DLL path");
            std::ofstream(generated / "dll-bootstrap.jsx", std::ios::binary) << executed_script;
            idle(nullptr, nullptr, &sleep);
            expect(script_calls == before_dll_idle + 1, "Actual DLL must not register repeatedly");
            balanced();
            death(nullptr, nullptr);
            expect(dll_status_text().find("\"state\":\"uninitialized\"") != std::string::npos,
                   "Actual DLL shutdown lifecycle");
            dll_status = nullptr;
            dll_free = nullptr;
            idle = nullptr;
            death = nullptr;
#ifdef _WIN32
            expect(FreeLibrary(module) != 0, "Unload test DLL after shutdown");
#else
            expect(dlclose(module) == 0, "Unload test bundle after shutdown");
#endif
        }
        std::cout << "Mock AEGP: " << checks << " checks passed, including SDK failure cleanup and 100 capture cycles\n";
        return 0;
    } catch (const std::exception& error) {
        std::cerr << "Mock AEGP failed: " << error.what() << '\n';
        return 1;
    }
}
