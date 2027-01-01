#include "aex/host.hpp"
#include "aex/bootstrap.hpp"

#include <AE_EffectCBSuites.h>
#include <winver.h>
#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstddef>
#include <cstring>
#include <stdexcept>
#include <utility>

#pragma comment(lib, "Version.lib")

namespace aex {
namespace {
std::atomic<SPBasicSuite*> host_basic{nullptr};
std::atomic<DWORD> host_thread{0};
AEGP_PluginID host_plugin = 0;
bool capturing = false; // Only accessed on the registered AE thread.
std::string startup_source;
StartupStatus startup{"waiting", 0, ""};
int startup_failures = 0;
constexpr int max_startup_failures = 3;

void check(A_Err error, const char* operation) {
    if (error != A_Err_NONE)
        throw std::runtime_error(std::string(operation) + " failed (AE error " + std::to_string(error) + ")");
}

template <typename T>
class Suite {
public:
    Suite(SPBasicSuite* basic, const char* name, long version)
        : basic_(basic), name_(name), version_(version) {
        const void* pointer = nullptr;
        const auto error = basic_->AcquireSuite(name, version, &pointer);
        if (error || !pointer) throw std::runtime_error(std::string("Unavailable AE suite: ") + name);
        suite_ = static_cast<const T*>(pointer);
    }
    ~Suite() { basic_->ReleaseSuite(name_, version_); }
    Suite(const Suite&) = delete;
    Suite& operator=(const Suite&) = delete;
    const T* operator->() const { return suite_; }
    const T* get() const { return suite_; }
private:
    SPBasicSuite* basic_;
    const char* name_;
    long version_;
    const T* suite_ = nullptr;
};

struct RenderOptions {
    const AEGP_RenderOptionsSuite4* suite;
    AEGP_RenderOptionsH handle = nullptr;
    ~RenderOptions() { if (handle) suite->AEGP_Dispose(handle); }
};

struct Receipt {
    const AEGP_RenderSuite5* suite;
    AEGP_FrameReceiptH handle = nullptr;
    ~Receipt() { if (handle) suite->AEGP_CheckinFrame(handle); }
};

struct Memory {
    const AEGP_MemorySuite1* suite;
    AEGP_MemHandle handle = nullptr;
    bool locked = false;
    ~Memory() {
        if (locked) suite->AEGP_UnlockMemHandle(handle);
        if (handle) suite->AEGP_FreeMemHandle(handle);
    }
};

struct Effect {
    const AEGP_EffectSuite4* suite;
    AEGP_EffectRefH handle = nullptr;
    ~Effect() { if (handle) suite->AEGP_DisposeEffect(handle); }
};

struct Stream {
    const AEGP_StreamSuite5* suite;
    AEGP_StreamRefH handle = nullptr;
    ~Stream() { if (handle) suite->AEGP_DisposeStream(handle); }
};

struct StreamValue {
    const AEGP_StreamSuite5* suite;
    AEGP_StreamValue2 value{};
    bool acquired = false;
    bool arbitrary = true;
    ~StreamValue() {
        if (acquired || value.streamH || (arbitrary && value.val.arbH)) suite->AEGP_DisposeStreamValue(&value);
    }
};

struct ArbLock {
    const PF_HandleSuite1* suite;
    PF_Handle handle;
    std::uint8_t* data = nullptr;
    ~ArbLock() { if (data) suite->host_unlock_handle(handle); }
};

struct UndoGroup {
    const AEGP_UtilitySuite6* suite;
    bool open = false;
    ~UndoGroup() { if (open) suite->AEGP_EndUndoGroup(); }
    void start(const char* label) {
        check(suite->AEGP_StartUndoGroup(label), "Start Curves undo group");
        open = true;
    }
    void finish() {
        open = false;
        check(suite->AEGP_EndUndoGroup(), "End Curves undo group");
    }
};

struct NewKeys {
    const AEGP_KeyframeSuite4* suite;
    AEGP_AddKeyframesInfoH handle = nullptr;
    ~NewKeys() { if (handle) suite->AEGP_EndAddKeyframes(FALSE, handle); }
    void commit() {
        check(suite->AEGP_EndAddKeyframes(TRUE, std::exchange(handle, nullptr)), "Commit new Curves keyframe");
    }
};

struct CaptureScope {
    CaptureScope() {
        if (capturing) throw std::runtime_error("A frame capture is already in progress");
        capturing = true;
    }
    ~CaptureScope() { capturing = false; }
};

std::string read_utf8(Memory& memory) {
    if (!memory.handle) return "";
    void* data = nullptr;
    check(memory.suite->AEGP_LockMemHandle(memory.handle, &data), "Read bootstrap result");
    memory.locked = true;
    if (!data) throw std::runtime_error("Missing bootstrap result data");
    return static_cast<const char*>(data);
}

void record_startup_failure(const char* message) noexcept {
    ++startup_failures;
    try {
        startup.state = startup_failures >= max_startup_failures ? "failed" : "waiting";
        startup.err = message;
    } catch (...) {
        startup_failures = max_startup_failures;
    }
    OutputDebugStringA("AExtendedScript bootstrap: ");
    OutputDebugStringA(message);
    OutputDebugStringA("\n");
}

A_Err startup_idle_hook(AEGP_GlobalRefcon, AEGP_IdleRefcon, A_long*) noexcept {
    if (!host_ready() || startup.state != "waiting" || startup_failures >= max_startup_failures)
        return A_Err_NONE;
    try {
        // Do not hold any synchronization lock across ExecuteScript: the
        // embedded script calls back into this same DLL via ExternalObject.
        auto* basic = host_basic.load();
        Suite<AEGP_UtilitySuite6> utility(basic, kAEGPUtilitySuite, kAEGPUtilitySuiteVersion6);
        A_Boolean available = FALSE;
        check(utility->AEGP_IsScriptingAvailable(&available), "Check scripting availability");
        if (!available) return A_Err_NONE;
        Suite<AEGP_MemorySuite1> memory(basic, kAEGPMemorySuite, kAEGPMemorySuiteVersion1);
        Memory result{memory.get()}, error{memory.get()};
        startup.state = "executing"; // Prevent a nested idle callback from registering twice.
        ++startup.attempts;
        const auto script_error = utility->AEGP_ExecuteScript(host_plugin, startup_source.c_str(), FALSE,
                                                             &result.handle, &error.handle);
        const auto detail = read_utf8(error);
        if (!detail.empty()) throw std::runtime_error(detail);
        check(script_error, "Register appx");
        if (read_utf8(result) != startup_ready_token)
            throw std::runtime_error("Embedded bootstrap did not confirm appx registration");
        startup.state = "ready";
        startup.err.clear();
        startup_source.clear();
    } catch (const std::exception& error) {
        record_startup_failure(error.what());
    } catch (...) {
        record_startup_failure("Unknown appx initialization error");
    }
    // Initialization failures must not propagate through the AE callback.
    return A_Err_NONE;
}

A_Err death_hook(AEGP_GlobalRefcon, AEGP_DeathRefcon) {
    shutdown_host();
    return A_Err_NONE;
}

double seconds(const A_Time& time) {
    if (!time.scale) throw std::runtime_error("Invalid composition time scale");
    return static_cast<double>(time.value) / time.scale;
}

SPBasicSuite* require_host(const char* action) {
    auto* basic = host_basic.load();
    if (!basic)
        throw std::runtime_error("AEGP is not initialized. Load the installed AExtendedScript.aex and restart After Effects");
    if (!host_ready()) throw std::runtime_error(std::string(action) + " must run on the After Effects main thread");
    return basic;
}

AEGP_ItemH find_project_item(SPBasicSuite* basic, const AEGP_ItemSuite9& items, A_long wanted_id) {
    Suite<AEGP_ProjSuite6> projects(basic, kAEGPProjSuite, kAEGPProjSuiteVersion6);
    A_long count = 0;
    check(projects->AEGP_GetNumProjects(&count), "Count AE projects");
    if (count != 1) throw std::runtime_error("Composition lookup requires one open AE project");

    AEGP_ProjectH project = nullptr;
    check(projects->AEGP_GetProjectByIndex(0, &project), "Get the open project");
    if (!project) throw std::runtime_error("AE returned no open project");

    AEGP_ItemH item = nullptr;
    check(items.AEGP_GetFirstProjItem(project, &item), "Get first project item");
    while (item) {
        A_long id = 0;
        check(items.AEGP_GetItemID(item, &id), "Get project item ID");
        if (id == wanted_id) return item;
        check(items.AEGP_GetNextProjItem(project, item, &item), "Get next project item");
    }
    throw std::runtime_error("Composition is no longer in the open project");
}

AEGP_CompH project_comp(SPBasicSuite* basic, const AEGP_ItemSuite9& items, const AEGP_CompSuite11& comps,
                       A_long comp_id, AEGP_ItemH& item) {
    item = find_project_item(basic, items, comp_id);
    AEGP_ItemType type = AEGP_ItemType_NONE;
    check(items.AEGP_GetItemType(item, &type), "Get project item type");
    if (type != AEGP_ItemType_COMP) throw std::runtime_error("Expected a composition item");
    AEGP_CompH comp = nullptr;
    check(comps.AEGP_GetCompFromItem(item, &comp), "Get project composition");
    if (!comp) throw std::runtime_error("AE returned no composition for the project item");
    return comp;
}

bool supported_custom_value(const std::string& effect, const std::string& property) {
    return (effect == "ADBE CurvesCustom" && property == "ADBE CurvesCustom-0001") ||
           (effect == "ADBE Easy Levels2" && property == "ADBE Easy Levels2-0002") ||
           (effect == "ADBE HUE SATURATION" && property == "ADBE HUE SATURATION-0003");
}
class EffectParameterStream {
public:
    EffectParameterStream(A_long comp_id, AEGP_LayerIDVal layer_id, AEGP_EffectIndex effect_index,
                          const std::string& effect_match_name, const std::string& param_match_name,
                          bool metadata_only = false) {
        const auto comp = project_comp(basic, *items.get(), *comps.get(), comp_id, item);
        check(layers->AEGP_GetLayerFromLayerID(comp, layer_id, &layer), "Find layer by ID");
        if (!layer) throw std::runtime_error("Custom Value layer was removed");

        A_long effect_count = 0;
        check(effects->AEGP_GetLayerNumEffects(layer, &effect_count), "Count layer effects");
        if (effect_index < 0 || effect_index >= effect_count) throw std::runtime_error("Effect index is out of range");
        check(effects->AEGP_GetLayerEffectByIndex(host_plugin, layer, effect_index, &effect.handle), "Find layer effect");
        if (!effect.handle) throw std::runtime_error("AE returned no effect");

        AEGP_InstalledEffectKey installed_key{};
        check(effects->AEGP_GetInstalledKeyFromLayerEffect(effect.handle, &installed_key), "Get installed effect key");
        A_char effect_name[AEGP_MAX_EFFECT_MATCH_NAME_SIZE + 1]{};
        check(effects->AEGP_GetEffectMatchName(installed_key, effect_name), "Get effect match name");
        if (effect_match_name != effect_name &&
            (!metadata_only || effect_match_name != instance_match_name(effect_index)))
            throw std::runtime_error("Effect moved or does not match");

        A_long param_count = 0;
        check(streams->AEGP_GetEffectNumParamStreams(effect.handle, &param_count), "Count effect parameter streams");
        for (A_long i = 1; i < param_count; ++i) {
            Stream candidate{streams.get()};
            check(streams->AEGP_GetNewEffectStreamByIndex(host_plugin, effect.handle, i, &candidate.handle),
                  "Get effect parameter stream");
            if (!candidate.handle) continue;
            A_char name[AEGP_MAX_STREAM_MATCH_NAME_SIZE + 1]{};
            check(dynamics->AEGP_GetMatchName(candidate.handle, name), "Get parameter match name");
            if (param_match_name != name) continue;

            if (stream.handle) throw std::runtime_error("Effect parameter match name is ambiguous");
            stream.handle = std::exchange(candidate.handle, nullptr);
            param_index = i;
            if (!metadata_only) break;
        }
        if (!stream.handle) throw std::runtime_error("Could not find the exact effect parameter match name");

        check(streams->AEGP_GetStreamType(stream.handle, &stream_type), "Get effect parameter stream type");
        if (!metadata_only && stream_type != AEGP_StreamType_ARB)
            throw std::runtime_error("Custom Value stream is not ARB");
        PF_ParamDefUnion unused_definition{};
        check(effects->AEGP_GetEffectParamUnionByIndex(host_plugin, effect.handle, param_index, &param_type,
                                                      &unused_definition), "Get effect parameter definition type");
        if (!metadata_only && param_type != PF_Param_ARBITRARY_DATA)
            throw std::runtime_error("Custom Value parameter is not arbitrary data");
    }

    SPBasicSuite* basic = require_host("Effect parameter lookup");
    Suite<AEGP_ItemSuite9> items{basic, kAEGPItemSuite, kAEGPItemSuiteVersion9};
    Suite<AEGP_CompSuite11> comps{basic, kAEGPCompSuite, kAEGPCompSuiteVersion11};
    Suite<AEGP_LayerSuite8> layers{basic, kAEGPLayerSuite, kAEGPLayerSuiteVersion8};
    Suite<AEGP_EffectSuite4> effects{basic, kAEGPEffectSuite, kAEGPEffectSuiteVersion4};
    Suite<AEGP_StreamSuite5> streams{basic, kAEGPStreamSuite, kAEGPStreamSuiteVersion5};
    Suite<AEGP_DynamicStreamSuite4> dynamics{basic, kAEGPDynamicStreamSuite, kAEGPDynamicStreamSuiteVersion4};
    Effect effect{effects.get()};
    Stream stream{streams.get()};
    AEGP_ItemH item = nullptr;
    AEGP_LayerH layer = nullptr;
    A_long param_index = 0;
    PF_ParamType param_type{};
    AEGP_StreamType stream_type = AEGP_StreamType_NO_DATA;

private:
    std::string instance_match_name(AEGP_EffectIndex effect_index) const {
        // Pseudo effects can have an instance match name distinct from the installed name.
        Stream layer_stream{streams.get()}, parade{streams.get()}, instance{streams.get()};
        check(dynamics->AEGP_GetNewStreamRefForLayer(host_plugin, layer, &layer_stream.handle), "Get layer stream");
        if (!layer_stream.handle) return {};
        check(dynamics->AEGP_GetNewStreamRefByMatchname(host_plugin, layer_stream.handle, "ADBE Effect Parade",
                                                      &parade.handle), "Get layer effect parade");
        if (!parade.handle) return {};
        check(dynamics->AEGP_GetNewStreamRefByIndex(host_plugin, parade.handle, effect_index, &instance.handle),
              "Get effect instance stream");
        if (!instance.handle) return {};
        A_char name[AEGP_MAX_STREAM_MATCH_NAME_SIZE + 1]{};
        check(dynamics->AEGP_GetMatchName(instance.handle, name), "Get effect instance match name");
        return name;
    }
};

class CustomStream : public EffectParameterStream {
public:
    using EffectParameterStream::EffectParameterStream;

    A_long key_count() const {
        A_long count = 0;
        check(keys->AEGP_GetStreamNumKFs(stream.handle, &count), "Count Custom Value keys");
        if (count < 0) throw std::runtime_error("AE returned an invalid Custom Value key count");
        return count;
    }

    A_Time comp_time() const {
        A_Time time{};
        check(items->AEGP_GetItemCurrentTime(item, &time), "Get composition CTI");
        return time;
    }

    A_Time key_time(A_long index) const {
        A_Time time{};
        check(keys->AEGP_GetKeyframeTime(stream.handle, index, AEGP_LTimeMode_CompTime, &time), "Get Custom Value keyframe time");
        return time;
    }

    void read(StreamValue& value, const A_Time& time, A_long key_index = -1) const {
        if (!time.scale) throw std::runtime_error("Custom Value time has no scale");
        const auto error = key_index < 0
            ? streams->AEGP_GetNewStreamValue(host_plugin, stream.handle, AEGP_LTimeMode_CompTime, &time, TRUE, &value.value)
            : keys->AEGP_GetNewKeyframeValue(host_plugin, stream.handle, key_index, &value.value);
        value.acquired = error == A_Err_NONE;
        check(error, key_index < 0 ? "Sample Custom Value with AEGP_GetNewStreamValue" : "Read stored Custom Value keyframe");
    }

    std::vector<std::uint8_t> bytes(const StreamValue& value) const {
        const auto handle = arb_handle(value);
        const auto size = handles->host_get_handle_size(handle);
        if (!size || size > 65536) throw std::runtime_error("Custom Value handle size is outside the supported range");
        ArbLock lock{handles.get(), handle, static_cast<std::uint8_t*>(handles->host_lock_handle(handle))};
        if (!lock.data) throw std::runtime_error("Cannot lock the Custom Value handle");
        return {lock.data, lock.data + size};
    }

    void write_copy(const StreamValue& value, const std::vector<std::uint8_t>& bytes) const {
        const auto handle = arb_handle(value);
        if (handles->host_get_handle_size(handle) != bytes.size())
            throw CustomValueError("UNSUPPORTED_LAYOUT", "Custom Value handle size changed");
        ArbLock lock{handles.get(), handle, static_cast<std::uint8_t*>(handles->host_lock_handle(handle))};
        if (!lock.data) throw std::runtime_error("Cannot lock the Custom Value copy");
        std::memcpy(lock.data, bytes.data(), bytes.size());
    }

    Suite<AEGP_KeyframeSuite4> keys{basic, kAEGPKeyframeSuite, kAEGPKeyframeSuiteVersion4};
    Suite<PF_HandleSuite1> handles{basic, kPFHandleSuite, kPFHandleSuiteVersion1};

private:
    static PF_Handle arb_handle(const StreamValue& value) {
        const auto handle = reinterpret_cast<PF_Handle>(value.value.val.arbH);
        if (!handle) throw std::runtime_error("AE returned an empty Custom Value handle");
        return handle;
    }
};

bool supported_effect_module(const wchar_t* name) {
    const auto module = GetModuleHandleW(name);
    if (!module) return false;
    std::wstring filename(32768, L'\0');
    const auto length = GetModuleFileNameW(module, filename.data(), static_cast<DWORD>(filename.size()));
    if (!length || length == filename.size()) return false;
    DWORD unused = 0;
    const auto size = GetFileVersionInfoSizeW(filename.c_str(), &unused);
    if (!size) return false;
    std::vector<std::uint8_t> info(size);
    if (!GetFileVersionInfoW(filename.c_str(), 0, size, info.data())) return false;
    void* block = nullptr;
    UINT block_size = 0;
    if (!VerQueryValueW(info.data(), L"\\", &block, &block_size) || block_size < sizeof(VS_FIXEDFILEINFO))
        return false;
    const auto* version = static_cast<const VS_FIXEDFILEINFO*>(block);
    if (!version || version->dwSignature != VS_FFI_SIGNATURE) return false;
    // CC 2019 is experimental. Each codec still checks the live block before writing.
    return HIWORD(version->dwFileVersionMS) == 16 ||
        (version->dwFileVersionMS == MAKELONG(5, 26) && version->dwFileVersionLS == MAKELONG(89, 0));
}

A_long key_at_time(const CustomStream& target, const A_Time& time, A_long count) {
    const auto requested = seconds(time);
    // Match existing keys within half the JSX bridge's 10 microsecond tick.
    for (A_long index = 0; index < count; ++index)
        if (std::abs(seconds(target.key_time(index)) - requested) <= 0.000005) return index;
    return -1;
}

std::string curve_fields(const std::vector<std::uint8_t>& bytes) {
    const auto channels = decode_curves(bytes);
    std::string result;
    for (const auto& channel : channels) {
        result += '|';
        for (std::size_t i = 0; i < channel.size(); ++i) {
            if (i != 0) result += ';';
            result += std::to_string(channel[i].x) + ',' + std::to_string(channel[i].y);
        }
    }
    return result;
}

void require_custom_write(const CustomStream& target, const wchar_t* module) {
    if (!supported_effect_module(module))
        throw CustomValueError("UNSUPPORTED_EFFECT_BUILD", "Writing requires a loaded effect from CC 2019 (16.x) or 26.5.0.89");
    AEGP_LayerFlags flags{};
    check(target.layers->AEGP_GetLayerFlags(target.layer, &flags), "Get layer flags for Custom Value");
    if (flags & AEGP_LayerFlag_LOCKED)
        throw CustomValueError("PRECONDITION_FAILED", "Unlock the layer before editing");
    A_Boolean enabled = FALSE;
    check(target.streams->AEGP_GetExpressionState(host_plugin, target.stream.handle, &enabled), "Check Custom Value expression");
    if (enabled) throw CustomValueError("PRECONDITION_FAILED", "Disable the expression before editing");
}

template <typename Format, typename Replace>
std::string access_custom_value(const CustomStream& target, const wchar_t* module, const char* name,
                          const CustomValueRequest& request, Format format, Replace replace) {
    const auto count = target.key_count();
    auto operation = request.operation;
    auto key_index = request.key_index;
    if (operation == CustomValueOperation::edit_at_time || operation == CustomValueOperation::upsert_key) {
        if (!request.time) throw CustomValueError("INVALID_ARGUMENT", "Expected a composition key time");
        const auto existing = key_at_time(target, *request.time, count);
        if (existing >= 0) {
            operation = CustomValueOperation::edit_key;
            key_index = existing + 1;
        } else if (operation == CustomValueOperation::edit_at_time) {
            throw CustomValueError("KEY_NOT_FOUND", "No Custom Value key exists at the requested time");
        } else {
            operation = CustomValueOperation::add_key;
        }
    }
    const bool at_key = operation == CustomValueOperation::read_key || operation == CustomValueOperation::edit_key;
    const bool writing = operation == CustomValueOperation::edit_static || operation == CustomValueOperation::edit_key ||
        operation == CustomValueOperation::add_key;
    if (at_key && (key_index < 1 || key_index > count))
        throw CustomValueError("KEY_NOT_FOUND", "Custom Value keyframe index does not exist");
    A_long index = at_key ? key_index - 1 : -1;
    A_Time time = at_key ? target.key_time(index) : request.time ? *request.time : target.comp_time();
    A_long seed_index = index;

    if (writing) require_custom_write(target, module);
    if (operation == CustomValueOperation::edit_static) {
        if (count != 0) throw CustomValueError("PRECONDITION_FAILED", "Static edits require a stream without keyframes");
        A_Boolean varying = FALSE;
        check(target.streams->AEGP_IsStreamTimevarying(target.stream.handle, &varying), "Check Custom Value time variance");
        if (varying) throw CustomValueError("PRECONDITION_FAILED", "Static edits require a time-invariant stream");
    }
    if (operation == CustomValueOperation::add_key) {
        A_Time duration{};
        check(target.items->AEGP_GetItemDuration(target.item, &duration), "Get composition duration for new key");
        if (!request.time || time.value < 0 || seconds(time) >= seconds(duration))
            throw CustomValueError("INVALID_ARGUMENT", "New Custom Value key time must be inside the composition");
        // AE can return a map-only interpolation between point-mode keys.
        // Seed with the preceding stored key (the first key when inserting before it).
        if (count > 0) seed_index = 0;
        const auto requested = seconds(time);
        for (A_long i = 0; i < count; ++i) {
            const auto observed = seconds(target.key_time(i));
            if (std::abs(observed - requested) <= 0.000005)
                throw CustomValueError("KEY_ALREADY_EXISTS", "A key already exists at the requested time");
            if (observed > requested) break;
            seed_index = i;
        }
    }

    const auto wire = [&](const std::vector<std::uint8_t>& bytes, A_long key_count) {
        return std::to_string(key_count) + "|" + std::to_string(index + 1) + "|" +
            std::to_string(time.value) + "|" + std::to_string(time.scale) + format(bytes);
    };
    StreamValue value{target.streams.get()};
    target.read(value, seed_index < 0 ? time : target.key_time(seed_index), seed_index);
    const auto original = target.bytes(value);
    if (!writing) return wire(original, count);

    auto replacement = original;
    replace(replacement);
    if (operation != CustomValueOperation::add_key && replacement == original)
        return wire(original, count);
    target.write_copy(value, replacement);

    Suite<AEGP_UtilitySuite6> utility(target.basic, kAEGPUtilitySuite, kAEGPUtilitySuiteVersion6);
    UndoGroup undo{utility.get()};
    const auto label = operation == CustomValueOperation::add_key
        ? std::string("AExtendedScript Add ") + name + " Key"
        : std::string("AExtendedScript Edit ") + name;
    undo.start(label.c_str());
    if (operation == CustomValueOperation::edit_static) {
        check(target.streams->AEGP_SetStreamValue(host_plugin, target.stream.handle, &value.value), "Set static Custom Value");
    } else if (operation == CustomValueOperation::edit_key) {
        check(target.keys->AEGP_SetKeyframeValue(target.stream.handle, index, &value.value), "Set Custom Value key value");
    } else {
        NewKeys staged{target.keys.get()};
        check(target.keys->AEGP_StartAddKeyframes(target.stream.handle, &staged.handle), "Stage a new Custom Value keyframe");
        if (!staged.handle) throw std::runtime_error("AE returned no keyframe transaction");
        A_long staged_index = 0;
        check(target.keys->AEGP_AddKeyframes(staged.handle, AEGP_LTimeMode_CompTime, &time, &staged_index),
              "Set the new Custom Value keyframe time");
        check(target.keys->AEGP_SetAddKeyframe(staged.handle, staged_index, &value.value), "Set the new Custom Value keyframe value");
        staged.commit();
    }
    undo.finish();

    const auto count_after = target.key_count();
    if (operation == CustomValueOperation::add_key) {
        index = key_at_time(target, time, count_after);
        if (count_after != count + 1 || index < 0)
            throw CustomValueError("WRITE_NOT_CONFIRMED", "AE did not report a new Custom Value key at the requested time");
        time = target.key_time(index);
    } else if (count_after != count) {
        throw CustomValueError("WRITE_NOT_CONFIRMED", "The Custom Value key count changed unexpectedly");
    } else if (operation == CustomValueOperation::edit_key && seconds(target.key_time(index)) != seconds(time)) {
        throw CustomValueError("WRITE_NOT_CONFIRMED", "The existing Custom Value key time changed unexpectedly");
    }
    StreamValue observed{target.streams.get()};
    target.read(observed, time, index);
    const auto actual = target.bytes(observed);
    if (actual != replacement)
        throw CustomValueError("WRITE_NOT_CONFIRMED", "AE did not return the expected Custom Value bytes after applying the edit");
    return wire(actual, count_after);
}

} // namespace

void initialize_host(SPBasicSuite* basic, AEGP_PluginID plugin_id, std::string startup_script) {
    if (!basic) throw std::runtime_error("Missing AE host suites");
    if (startup_script.empty()) throw std::runtime_error("Missing embedded startup script");
    Suite<AEGP_RegisterSuite5> registration(basic, kAEGPRegisterSuite, kAEGPRegisterSuiteVersion5);
    startup_source = std::move(startup_script);
    startup = {"waiting", 0, ""};
    startup_failures = 0;
    check(registration->AEGP_RegisterDeathHook(plugin_id, death_hook, nullptr), "Register shutdown hook");
    check(registration->AEGP_RegisterIdleHook(plugin_id, startup_idle_hook, nullptr), "Register appx initialization hook");
    host_plugin = plugin_id;
    host_thread.store(GetCurrentThreadId());
    host_basic.store(basic);
}

void shutdown_host() noexcept {
    host_basic.store(nullptr);
    host_thread.store(0);
    startup_source.clear();
}

bool host_ready() noexcept {
    return host_basic.load() != nullptr && host_thread.load() == GetCurrentThreadId();
}

std::string StartupStatus::json() const {
    return "{\"state\":" + json_string(state) + ",\"attempts\":" + std::to_string(attempts) +
        ",\"err\":" + json_string(err) + "}";
}

StartupStatus startup_status() {
    if (!host_basic.load()) return {"uninitialized", 0, ""};
    if (!host_ready()) return {"wrong-thread", 0, "Startup status is available on the AE main thread"};
    return startup;
}

A_long most_recent_comp_id() {
    auto* basic = require_host("Recent composition lookup");
    Suite<AEGP_CompSuite11> comps(basic, kAEGPCompSuite, kAEGPCompSuiteVersion11);
    AEGP_CompH comp = nullptr;
    check(comps->AEGP_GetMostRecentlyUsedComp(&comp), "Get most recently used composition");
    if (!comp) return 0;

    Suite<AEGP_ItemSuite9> items(basic, kAEGPItemSuite, kAEGPItemSuiteVersion9);
    AEGP_ItemH item = nullptr;
    check(comps->AEGP_GetItemFromComp(comp, &item), "Get recent composition item");
    if (!item) throw std::runtime_error("AE returned no item for the recent composition");

    A_long id = 0;
    check(items->AEGP_GetItemID(item, &id), "Get recent composition ID");
    if (id <= 0) throw std::runtime_error("AE returned an invalid recent composition ID");
    return id;
}

AEGP_LayerIDVal layer_id_at_index(A_long comp_id, A_long one_based_index) {
    auto* basic = require_host("Layer ID lookup");
    Suite<AEGP_ItemSuite9> items(basic, kAEGPItemSuite, kAEGPItemSuiteVersion9);
    Suite<AEGP_CompSuite11> comps(basic, kAEGPCompSuite, kAEGPCompSuiteVersion11);
    Suite<AEGP_LayerSuite8> layers(basic, kAEGPLayerSuite, kAEGPLayerSuiteVersion8);
    AEGP_ItemH item = nullptr;
    const auto comp = project_comp(basic, *items.get(), *comps.get(), comp_id, item);
    A_long count = 0;
    check(layers->AEGP_GetCompNumLayers(comp, &count), "Count composition layers");
    if (one_based_index < 1 || one_based_index > count) throw std::runtime_error("Layer index is out of range");
    AEGP_LayerH layer = nullptr;
    check(layers->AEGP_GetCompLayerByIndex(comp, one_based_index - 1, &layer), "Get layer by index");
    if (!layer) throw std::runtime_error("Layer is no longer in the composition");
    AEGP_LayerIDVal id = AEGP_LayerIDVal_NONE;
    check(layers->AEGP_GetLayerID(layer, &id), "Get layer ID");
    if (id <= 0) throw std::runtime_error("AE returned an invalid layer ID");
    return id;
}

bool timeline_display(A_long item_id, TimelineDisplay setting, std::optional<bool> shown) {
    auto* basic = require_host("Timeline display");
    Suite<AEGP_ItemSuite9> items(basic, kAEGPItemSuite, kAEGPItemSuiteVersion9);
    Suite<AEGP_CompSuite11> comps(basic, kAEGPCompSuite, kAEGPCompSuiteVersion11);
    AEGP_ItemH item = nullptr;
    const auto comp = project_comp(basic, *items.get(), *comps.get(), item_id, item);

    const bool layer_names = setting == TimelineDisplay::layer_names;
    const auto get = layer_names ? comps->AEGP_GetShowLayerNameOrSourceName : comps->AEGP_GetShowBlendModes;
    if (shown.has_value()) {
        const auto set = layer_names ? comps->AEGP_SetShowLayerNameOrSourceName : comps->AEGP_SetShowBlendModes;
        check(set(comp, *shown ? TRUE : FALSE), "Set timeline display");
    }
    A_Boolean observed = FALSE;
    check(get(comp, &observed), "Read timeline display");
    const bool actual = observed != FALSE;
    if (shown.has_value() && *shown != actual) throw std::runtime_error("AE did not apply the timeline display setting");
    return actual;
}

std::string CustomValueSample::wire_result() const {
    constexpr char hex[] = "0123456789abcdef";
    std::string prefix;
    const auto signature_length = std::min<std::size_t>(bytes.size(), 12);
    for (std::size_t i = 0; i < signature_length; ++i) {
        prefix += hex[bytes[i] >> 4];
        prefix += hex[bytes[i] & 0x0f];
    }
    return std::to_string(time.value) + "|" + std::to_string(time.scale) + "|" +
        std::to_string(param_index) + "|" + std::to_string(key_count) + "|" + std::to_string(param_type) +
        "|" + std::to_string(bytes.size()) + "|" + prefix + "|" + base64(bytes);
}

std::string inspect_effect_parameter(A_long comp_id, AEGP_LayerIDVal layer_id, AEGP_EffectIndex effect_index,
                                     const std::string& effect_match_name, const std::string& param_match_name) {
    const EffectParameterStream target(comp_id, layer_id, effect_index, effect_match_name, param_match_name, true);
    return std::to_string(target.param_index) + "|" + std::to_string(target.param_type) + "|" +
           std::to_string(target.stream_type);
}

std::string probe_gradient(A_long comp_id, AEGP_LayerIDVal layer_id,
                           const std::vector<GradientPathSegment>& path, std::optional<A_Time> time) {
    if (path.size() < 3) throw CustomValueError("INVALID_ARGUMENT", "Expected a gradient property path");
    const auto& parent = path[path.size() - 2].match_name;
    const auto& leaf = path.back().match_name;
    const auto& root = path.front().match_name;
    const bool shape = root == "ADBE Root Vectors Group" && leaf == "ADBE Vector Grad Colors" &&
        (parent == "ADBE Vector Graphic - G-Fill" || parent == "ADBE Vector Graphic - G-Stroke");
    const bool style = root == "ADBE Layer Styles" && path.size() == 3 &&
        ((leaf == "gradientFill/gradient" && parent == "gradientFill/enabled") ||
         (leaf == "innerGlow/gradient" && parent == "innerGlow/enabled") ||
         (leaf == "outerGlow/gradient" && parent == "outerGlow/enabled"));
    if (!shape && !style) throw CustomValueError("UNSUPPORTED_PROPERTY", "Unregistered gradient property path");

    auto* basic = require_host("Gradient probe");
    Suite<AEGP_ItemSuite9> items(basic, kAEGPItemSuite, kAEGPItemSuiteVersion9);
    Suite<AEGP_CompSuite11> comps(basic, kAEGPCompSuite, kAEGPCompSuiteVersion11);
    Suite<AEGP_LayerSuite8> layers(basic, kAEGPLayerSuite, kAEGPLayerSuiteVersion8);
    Suite<AEGP_StreamSuite5> streams(basic, kAEGPStreamSuite, kAEGPStreamSuiteVersion5);
    Suite<AEGP_DynamicStreamSuite4> dynamics(basic, kAEGPDynamicStreamSuite, kAEGPDynamicStreamSuiteVersion4);
    Suite<AEGP_KeyframeSuite4> keys(basic, kAEGPKeyframeSuite, kAEGPKeyframeSuiteVersion4);
    AEGP_ItemH item = nullptr;
    const auto comp = project_comp(basic, *items.get(), *comps.get(), comp_id, item);
    AEGP_LayerH layer = nullptr;
    check(layers->AEGP_GetLayerFromLayerID(comp, layer_id, &layer), "Locate gradient layer by ID");
    if (!layer) throw CustomValueError("PROPERTY_NOT_FOUND", "Gradient layer is no longer in the composition");

    Stream target{streams.get()};
    check(dynamics->AEGP_GetNewStreamRefForLayer(host_plugin, layer, &target.handle), "Get gradient layer stream");
    if (!target.handle) throw CustomValueError("PROPERTY_NOT_FOUND", "AE returned no gradient layer stream");
    for (const auto& segment : path) {
        AEGP_StreamGroupingType grouping{};
        check(dynamics->AEGP_GetStreamGroupingType(target.handle, &grouping), "Read gradient path group type");
        Stream child{streams.get()};
        A_Err status = A_Err_GENERIC;
        if (grouping == AEGP_StreamGroupingType_NAMED_GROUP) {
            status = dynamics->AEGP_GetNewStreamRefByMatchname(host_plugin, target.handle,
                        segment.match_name.c_str(), &child.handle);
        } else if (grouping == AEGP_StreamGroupingType_INDEXED_GROUP && segment.index > 0) {
            status = dynamics->AEGP_GetNewStreamRefByIndex(host_plugin, target.handle, segment.index - 1, &child.handle);
        }
        if (status != A_Err_NONE || !child.handle) {
            const auto message = "Dynamic Stream could not find " + segment.match_name +
                " (AE error " + std::to_string(status) + ")";
            throw CustomValueError("PROPERTY_NOT_FOUND", message.c_str());
        }
        A_char match_name[AEGP_MAX_STREAM_MATCH_NAME_SIZE + 1]{};
        check(dynamics->AEGP_GetMatchName(child.handle, match_name), "Verify gradient stream match name");
        if (segment.match_name != match_name) {
            const auto message = "Dynamic Stream path index did not match " + segment.match_name;
            throw CustomValueError("PROPERTY_NOT_FOUND", message.c_str());
        }
        std::swap(target.handle, child.handle);
    }
    AEGP_StreamType type{};
    check(streams->AEGP_GetStreamType(target.handle, &type), "Get gradient stream type");
    AEGP_StreamFlags stream_flags{};
    AEGP_DynStreamFlags dynamic_flags{};
    A_Boolean varying = FALSE;
    A_long count = AEGP_NumKF_NO_DATA;
    const auto flag_error = streams->AEGP_GetStreamProperties(target.handle, &stream_flags, nullptr, nullptr);
    const auto dynamic_error = dynamics->AEGP_GetDynamicStreamFlags(target.handle, &dynamic_flags);
    const auto varying_error = streams->AEGP_IsStreamTimevarying(target.handle, &varying);
    const auto count_error = keys->AEGP_GetStreamNumKFs(target.handle, &count);
    A_Time at = time.value_or(A_Time{});
    if (!time) check(items->AEGP_GetItemCurrentTime(item, &at), "Get gradient probe time");
    std::string value_status = "-"; // SDK has no retrievable value for NO_DATA.
    if (type != AEGP_StreamType_NO_DATA) {
        StreamValue sample{streams.get(), {}, false, false};
        const auto error = streams->AEGP_GetNewStreamValue(host_plugin, target.handle, AEGP_LTimeMode_CompTime,
                                                           &at, TRUE, &sample.value);
        sample.acquired = error == A_Err_NONE;
        value_status = std::to_string(error);
    }
    std::string result = std::to_string(type) + "|" + std::to_string(flag_error) + "|" + std::to_string(stream_flags) +
        "|" + std::to_string(dynamic_error) + "|" + std::to_string(dynamic_flags) + "|" +
        std::to_string(varying_error) + "|" + std::to_string(varying != FALSE) + "|" + std::to_string(count_error) +
        "|" + std::to_string(count) + "|" + value_status + "|" + std::to_string(at.value) + "|" + std::to_string(at.scale);
    for (A_long i = 0; count_error == A_Err_NONE && i < std::min<A_long>(count, 32); ++i) {
        A_Time key_time{};
        const auto time_error = keys->AEGP_GetKeyframeTime(target.handle, i, AEGP_LTimeMode_CompTime, &key_time);
        std::string key_status = "-";
        if (type != AEGP_StreamType_NO_DATA) {
            StreamValue value{streams.get(), {}, false, false};
            const auto error = keys->AEGP_GetNewKeyframeValue(host_plugin, target.handle, i, &value.value);
            value.acquired = error == A_Err_NONE;
            key_status = std::to_string(error);
        }
        result += "|" + std::to_string(time_error) + "," + std::to_string(key_time.value) + "," +
                  std::to_string(key_time.scale) + "," + key_status;
    }
    return result;
}

CustomValueSample inspect_custom_value(A_long comp_id, AEGP_LayerIDVal layer_id, AEGP_EffectIndex effect_index,
                                       const std::string& effect_match_name, const std::string& param_match_name,
                                       std::optional<A_Time> time) {
    if (!supported_custom_value(effect_match_name, param_match_name))
        throw std::runtime_error("Custom Value is outside the Inspector's supported effects");
    CustomStream target(comp_id, layer_id, effect_index, effect_match_name, param_match_name);
    const auto sample_time = time ? *time : target.comp_time();
    StreamValue value{target.streams.get()};
    target.read(value, sample_time);
    return {sample_time, target.param_index, target.key_count(), target.param_type, target.bytes(value)};
}

std::string access_curves(A_long comp_id, AEGP_LayerIDVal layer_id, AEGP_EffectIndex effect_index,
                          const CustomValueRequest& request, const CustomValueEdits<CurvePoints, 5>& edits) {
    const CustomStream target(comp_id, layer_id, effect_index, "ADBE CurvesCustom", "ADBE CurvesCustom-0001");
    return access_custom_value(target, L"Curves.aex", "Curves", request, curve_fields, [&](auto& bytes) {
        for (std::size_t channel = 0; channel < edits.size(); ++channel)
            if (edits[channel]) replace_curve_points(bytes, channel, *edits[channel]);
    });
}

std::string access_levels(A_long comp_id, AEGP_LayerIDVal layer_id, AEGP_EffectIndex effect_index,
                          const CustomValueRequest& request, const CustomValueEdits<LevelChanges, 5>& edits) {
    const CustomStream target(comp_id, layer_id, effect_index, "ADBE Easy Levels2", "ADBE Easy Levels2-0002");
    return access_custom_value(target, L"Levels2.aex", "Levels", request, levels_fields, [&](auto& bytes) {
        for (std::size_t channel = 0; channel < edits.size(); ++channel)
            if (edits[channel]) replace_levels(bytes, channel, *edits[channel]);
    });
}

std::string access_hue_saturation(A_long comp_id, AEGP_LayerIDVal layer_id, AEGP_EffectIndex effect_index,
                                  const CustomValueRequest& request,
                                  const CustomValueEdits<HueSaturationChanges, 7>& edits) {
    const CustomStream target(comp_id, layer_id, effect_index, "ADBE HUE SATURATION", "ADBE HUE SATURATION-0003");
    return access_custom_value(target, L"Hue_Sat.aex", "Hue/Saturation", request, hue_saturation_fields, [&](auto& bytes) {
        for (std::size_t range = 0; range < edits.size(); ++range)
            if (edits[range]) replace_hue_saturation(bytes, range, *edits[range]);
    });
}

Capture capture_current_comp(bool full) {
    auto* basic = require_host("Frame capture");
    CaptureScope scope;
    Suite<AEGP_ItemSuite9> items(basic, kAEGPItemSuite, kAEGPItemSuiteVersion9);
    Suite<AEGP_CompSuite11> comps(basic, kAEGPCompSuite, kAEGPCompSuiteVersion11);
    Suite<AEGP_RenderOptionsSuite4> options_suite(basic, kAEGPRenderOptionsSuite, kAEGPRenderOptionsSuiteVersion4);
    Suite<AEGP_RenderSuite5> renders(basic, kAEGPRenderSuite, kAEGPRenderSuiteVersion5);
    Suite<AEGP_WorldSuite3> worlds(basic, kAEGPWorldSuite, kAEGPWorldSuiteVersion3);
    Suite<AEGP_MemorySuite1> memory(basic, kAEGPMemorySuite, kAEGPMemorySuiteVersion1);

    AEGP_ItemH item = nullptr;
    check(items->AEGP_GetActiveItem(&item), "Get active item");
    if (!item) throw std::runtime_error("No active composition");
    AEGP_ItemType item_type = AEGP_ItemType_NONE;
    check(items->AEGP_GetItemType(item, &item_type), "Get active item type");
    if (item_type != AEGP_ItemType_COMP) throw std::runtime_error("No active composition");
    AEGP_CompH comp = nullptr;
    check(comps->AEGP_GetCompFromItem(item, &comp), "Get active composition");
    if (!comp) throw std::runtime_error("No active composition");

    A_Time time{}, start{};
    A_FpLong fps = 0;
    A_Boolean drop = FALSE;
    check(items->AEGP_GetItemCurrentTime(item, &time), "Get CTI time");
    check(comps->AEGP_GetCompDisplayStartTime(comp, &start), "Get composition start time");
    check(comps->AEGP_GetCompFramerate(comp, &fps), "Get composition frame rate");
    check(comps->AEGP_GetCompDisplayDropFrame(comp, &drop), "Get drop-frame setting");
    if (!std::isfinite(fps) || fps < 1 || fps > 1000)
        throw std::runtime_error("Invalid composition frame rate");

    Capture result;
    {
        Memory name{memory.get()};
        check(items->AEGP_GetItemName(host_plugin, item, &name.handle), "Get composition name");
        void* name_data = nullptr;
        check(memory->AEGP_LockMemHandle(name.handle, &name_data), "Read composition name");
        name.locked = true;
        if (!name_data) throw std::runtime_error("Missing composition name");
        static_assert(sizeof(A_UTF16Char) == sizeof(char16_t));
        result.comp_name = std::filesystem::path(static_cast<const char16_t*>(name_data)).u8string();
    }
    const auto frame = static_cast<std::int64_t>(std::floor((seconds(time) + seconds(start)) * fps + 1e-6));
    result.timecode = format_timecode(frame, fps, drop != FALSE);

    AEGP_DownsampleFactor downsample{1, 1};
    if (!full) check(comps->AEGP_GetCompDownsampleFactor(comp, &downsample), "Get preview resolution");
    if (downsample.xS < 1 || downsample.yS < 1) throw std::runtime_error("Invalid preview resolution");

    RenderOptions options{options_suite.get()};
    check(options_suite->AEGP_NewFromItem(host_plugin, item, &options.handle), "Create render options");
    check(options_suite->AEGP_SetTime(options.handle, time), "Set render time");
    check(options_suite->AEGP_SetDownsampleFactor(options.handle, downsample.xS, downsample.yS), "Set render resolution");
    check(options_suite->AEGP_SetMatteMode(options.handle, AEGP_MatteMode_STRAIGHT), "Set straight alpha");
    check(options_suite->AEGP_SetChannelOrder(options.handle, AEGP_ChannelOrder_ARGB), "Set ARGB channels");
    const A_LRect all{};
    check(options_suite->AEGP_SetRegionOfInterest(options.handle, &all), "Set full-frame region");
    check(options_suite->AEGP_SetRenderGuideLayers(options.handle, TRUE), "Enable composition guide layers");
    // Keep NewFromItem's native depth so AE can reuse compatible cached renders.
    Receipt receipt{renders.get()};
    check(renders->AEGP_RenderAndCheckoutFrame(options.handle, nullptr, nullptr, &receipt.handle), "Render composition frame");
    if (!receipt.handle) throw std::runtime_error("AE returned no rendered frame");
    AEGP_WorldH world = nullptr;
    check(renders->AEGP_GetReceiptWorld(receipt.handle, &world), "Get rendered pixels");
    if (!world) throw std::runtime_error("AE returned no pixel world");

    A_long width = 0, height = 0;
    A_u_long row_bytes = 0;
    AEGP_WorldType depth = AEGP_WorldType_NONE;
    check(worlds->AEGP_GetSize(world, &width, &height), "Get frame dimensions");
    check(worlds->AEGP_GetRowBytes(world, &row_bytes), "Get frame row stride");
    check(worlds->AEGP_GetType(world, &depth), "Get frame depth");
    if (width <= 0 || height <= 0) throw std::runtime_error("Invalid rendered dimensions");
    PixelView pixels{nullptr, static_cast<std::uint32_t>(width), static_cast<std::uint32_t>(height), row_bytes};
    if (depth == AEGP_WorldType_8) {
        static_assert(sizeof(PF_Pixel8) == 4 && offsetof(PF_Pixel8, red) == 1);
        PF_Pixel8* data = nullptr;
        check(worlds->AEGP_GetBaseAddr8(world, &data), "Read 8bpc frame");
        pixels.data = data;
        pixels.depth = PixelDepth::u8;
    } else if (depth == AEGP_WorldType_16) {
        static_assert(sizeof(PF_Pixel16) == 8 && offsetof(PF_Pixel16, red) == 2);
        PF_Pixel16* data = nullptr;
        check(worlds->AEGP_GetBaseAddr16(world, &data), "Read 16bpc frame");
        pixels.data = data;
        pixels.depth = PixelDepth::ae_u16;
    } else if (depth == AEGP_WorldType_32) {
        static_assert(sizeof(PF_PixelFloat) == 16 && offsetof(PF_PixelFloat, red) == 4);
        PF_PixelFloat* data = nullptr;
        check(worlds->AEGP_GetBaseAddr32(world, &data), "Read 32bpc frame");
        pixels.data = data;
        pixels.depth = PixelDepth::f32;
    } else {
        throw std::runtime_error("Unsupported AE pixel format");
    }
    result.image = to_rgba8(pixels); // Copy before the receipt is checked in.
    return result;
}
} // namespace aex
