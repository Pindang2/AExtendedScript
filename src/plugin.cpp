#include "aex/host.hpp"
#include "aex/bootstrap.hpp"
#include "aex/external_object.hpp"

#include <charconv>
#include <cstring>
#include <stdexcept>
#ifdef __APPLE__
#include <algorithm>
#include <locale>
#include <sstream>
#include <type_traits>
#endif

#ifdef _WIN32
#define AEX_EXPORT extern "C" __declspec(dllexport)
#else
#define AEX_EXPORT extern "C" __attribute__((visibility("default")))
#endif

namespace {
using aex::es::TaggedData;
thread_local std::string last_error;

void remember_error(const char* message) noexcept {
    try { last_error = message; }
    catch (...) { last_error.clear(); }
}

long return_string(const std::string& value, TaggedData* result) {
    auto* buffer = new char[value.size() + 1];
    std::memcpy(buffer, value.c_str(), value.size() + 1);
    result->data.string = buffer;
    result->type = aex::es::string;
    return aex::es::ok;
}

bool full_argument(const TaggedData* args, long count, long index) {
    if (count <= index || args[index].type == aex::es::undefined) return false;
    if (args[index].type != aex::es::boolean) throw std::invalid_argument("full must be a boolean");
    return args[index].data.intval != 0;
}

bool read_long(const char* text, A_long& value) {
    const char* end = text + std::strlen(text);
    const auto parsed = std::from_chars(text, end, value);
    return parsed.ec == std::errc{} && parsed.ptr == end;
}

bool read_points(const char* text, aex::CurvePoints& points) {
    const auto length = std::strlen(text);
    if (!length || length > 127) return false;
    const char* end = text + length;
    while (text < end && points.size() < 16) {
        aex::CurvePoint point{};
        const auto x = std::from_chars(text, end, point.x);
        if (x.ec != std::errc{} || x.ptr == end || *x.ptr != ',') return false;
        const auto y = std::from_chars(x.ptr + 1, end, point.y);
        if (y.ec != std::errc{}) return false;
        points.push_back(point);
        if (y.ptr == end) return points.size() >= 2;
        if (*y.ptr != ';') return false;
        text = y.ptr + 1;
    }
    return false;
}

template <typename Number, std::size_t N>
bool read_changes(const char* text, std::array<std::optional<Number>, N>& changes) {
    const auto length = std::strlen(text);
    if (!length || length > 159) return false;
    const char* end = text + length;
    bool any = false;
    for (std::size_t i = 0; i < changes.size(); ++i) {
        const char* next = std::strchr(text, ',');
        if ((next == nullptr) != (i + 1 == changes.size())) return false;
        const char* stop = next ? next : end;
        if (text != stop) {
            Number value{};
#ifdef __APPLE__
            if constexpr (std::is_floating_point_v<Number>) {
                // Floating-point from_chars requires macOS 26. The classic
                // locale preserves the locale-independent wire decimal point.
                if (*text == '+' || !std::all_of(text, stop, [](char c) {
                    return (c >= '0' && c <= '9') || c == '.' || c == '-' || c == '+' || c == 'e' || c == 'E';
                })) return false;
                std::istringstream input(std::string(text, stop));
                input.imbue(std::locale::classic());
                input >> std::noskipws >> value;
                if (!input || input.peek() != std::char_traits<char>::eof()) return false;
            } else
#endif
            {
                const auto parsed = std::from_chars(text, stop, value);
                if (parsed.ec != std::errc{} || parsed.ptr != stop) return false;
            }
            changes[i] = value;
            any = true;
        }
        text = next ? next + 1 : end;
    }
    return any;
}

template <typename Operation>
long return_native_result(TaggedData* result, Operation operation) {
    try {
        last_error.clear();
        return return_string(operation(), result);
    } catch (const aex::CustomValueError& error) {
        try { return return_string(std::string("!") + error.code + "|" + error.what(), result); }
        catch (...) { return aex::es::bad_action; }
    } catch (const std::exception& error) {
        remember_error(error.what());
    } catch (...) {
        remember_error("Unknown AEGP operation error");
    }
    try { return return_string("", result); }
    catch (...) { return aex::es::bad_action; }
}

template <typename Edit, std::size_t N, typename Parse>
bool parse_edits(const char* group, const char* input, aex::CustomValueEdits<Edit, N>& edits, Parse parse) {
    A_long index = 0;
    if (std::strcmp(group, "all") != 0) {
        if (!read_long(group, index) || index < 0 || static_cast<std::size_t>(index) >= N) return false;
        return parse(input, edits[index].emplace());
    }
    // The full record uses the existing per-channel grammar. Validate all
    // segments before the host makes a copy or opens an Undo group.
    const auto length = std::strlen(input);
    if (!length || length > N * 160) return false;
    for (std::size_t i = 0; i < N; ++i) {
        const auto* next = std::strchr(input, '/');
        if ((next == nullptr) != (i + 1 == N)) return false;
        const std::string segment(input, next ? next : input + std::strlen(input));
        if (!parse(segment.c_str(), edits[i].emplace())) return false;
        if (next) input = next + 1;
    }
    return true;
}

template <typename Edit, std::size_t N, typename Parse, typename Access>
long effect_value(TaggedData* args, long count, TaggedData* result, Parse parse, Access access,
                  const char* invalid_edit) {
    if (!result || !args || count != 7) return aex::es::bad_arguments;
    for (long i = 0; i < count; ++i)
        if (args[i].type != aex::es::string || !args[i].data.string) return aex::es::bad_arguments;
    A_long comp = 0, layer = 0, effect = 0, action = 0;
    if (!read_long(args[0].data.string, comp) || comp <= 0 ||
        !read_long(args[1].data.string, layer) || layer <= 0 ||
        !read_long(args[2].data.string, effect) || effect < 0 ||
        !read_long(args[3].data.string, action) || action < 0 || action > 6) return aex::es::bad_arguments;
    using Op = aex::CustomValueOperation;
    constexpr Op operations[]{Op::sample, Op::read_key, Op::edit_static, Op::add_key, Op::edit_key,
                              Op::edit_at_time, Op::upsert_key};
    return return_native_result(result, [&] {
        aex::CustomValueRequest request{operations[action], std::nullopt};
        const auto* position = args[4].data.string;
        if (request.operation == Op::read_key || request.operation == Op::edit_key) {
            if (!read_long(position, request.key_index) || request.key_index < 1)
                throw aex::CustomValueError("INVALID_ARGUMENT", "Expected a positive key index");
        } else if (*position) {
            A_long ticks = 0;
            if (!read_long(position, ticks))
                throw aex::CustomValueError("INVALID_ARGUMENT", "Invalid composition time");
            request.time = A_Time{ticks, 100000};
        }
        aex::CustomValueEdits<Edit, N> edits{};
        if (request.operation != Op::sample && request.operation != Op::read_key &&
            !parse_edits(args[5].data.string, args[6].data.string, edits, parse)) {
            throw aex::CustomValueError("INVALID_ARGUMENT", invalid_edit);
        }
        return access(comp, layer, effect, request, edits);
    });
}
} // namespace

AEX_EXPORT A_Err EntryPointFunc(SPBasicSuite* basic, A_long, A_long,
                               AEGP_PluginID plugin_id, AEGP_GlobalRefcon* refcon) {
    try {
        if (refcon) *refcon = nullptr;
        aex::initialize_host(basic, plugin_id, aex::load_embedded_startup_script());
        return A_Err_NONE;
    } catch (...) {
        aex::shutdown_host();
        return A_Err_GENERIC;
    }
}

AEX_EXPORT char* ESInitialize(const TaggedData**, long) {
    static char signatures[] = "getCurrentCompView,storeCurrentCompView,getLastError,isReady,getStartupStatus,"
                               "getMostRecentlyUsedCompId,compTimelineDisplay,inspectCustomValue,accessCurves,accessLevels,"
                               "accessHueSaturation,inspectEffectParameter,probeGradient";
    return signatures;
}

// AEGP owns the host context. An ExternalObject unloading must not clear it.
AEX_EXPORT void ESTerminate() {}
AEX_EXPORT long ESGetVersion() { return 0x000901; }
AEX_EXPORT void ESFreeMem(void* memory) { delete[] static_cast<char*>(memory); }

AEX_EXPORT long isReady(TaggedData*, long count, TaggedData* result) {
    if (count || !result) return aex::es::bad_arguments;
    result->type = aex::es::boolean;
    result->data.intval = aex::host_ready() ? 1 : 0;
    return aex::es::ok;
}

AEX_EXPORT long getLastError(TaggedData*, long count, TaggedData* result) {
    if (count || !result) return aex::es::bad_arguments;
    try { return return_string(last_error, result); }
    catch (...) { return aex::es::bad_action; }
}

AEX_EXPORT long getStartupStatus(TaggedData*, long count, TaggedData* result) {
    if (count || !result) return aex::es::bad_arguments;
    try { return return_string(aex::startup_status().json(), result); }
    catch (...) { return aex::es::bad_action; }
}

AEX_EXPORT long getMostRecentlyUsedCompId(TaggedData*, long count, TaggedData* result) {
    if (count || !result) return aex::es::bad_arguments;
    return return_native_result(result, [] { return std::to_string(aex::most_recent_comp_id()); });
}

AEX_EXPORT long compTimelineDisplay(TaggedData* args, long count, TaggedData* result) {
    if (!result || !args || (count != 2 && count != 3) ||
        args[0].type != aex::es::string || !args[0].data.string ||
        args[1].type != aex::es::string || !args[1].data.string ||
        (count == 3 && args[2].type != aex::es::boolean)) return aex::es::bad_arguments;
    A_long id = 0;
    if (!read_long(args[0].data.string, id) || id <= 0) return aex::es::bad_arguments;

    const char* field = args[1].data.string;
    aex::TimelineDisplay setting;
    if (std::strcmp(field, "layerNames") == 0) setting = aex::TimelineDisplay::layer_names;
    else if (std::strcmp(field, "blendModes") == 0) setting = aex::TimelineDisplay::blend_modes;
    else return aex::es::bad_arguments;

    const auto shown = count == 3 ? std::optional<bool>(args[2].data.intval != 0) : std::nullopt;
    return return_native_result(result, [&] { return aex::timeline_display(id, setting, shown) ? "true" : "false"; });
}

AEX_EXPORT long inspectEffectParameter(TaggedData* args, long count, TaggedData* result) {
    if (!result || !args || count != 5) return aex::es::bad_arguments;
    for (long i = 0; i < count; ++i)
        if (args[i].type != aex::es::string || !args[i].data.string) return aex::es::bad_arguments;

    A_long comp = 0, layer = 0, effect = 0;
    const auto* effect_name = args[3].data.string;
    const auto* param_name = args[4].data.string;
    if (!read_long(args[0].data.string, comp) || comp <= 0 ||
        !read_long(args[1].data.string, layer) || layer <= 0 ||
        !read_long(args[2].data.string, effect) || effect < 0 ||
        !*effect_name || std::strlen(effect_name) > AEGP_MAX_EFFECT_MATCH_NAME_SIZE ||
        !*param_name || std::strlen(param_name) > AEGP_MAX_STREAM_MATCH_NAME_SIZE)
        return aex::es::bad_arguments;
    return return_native_result(result, [&] {
        return aex::inspect_effect_parameter(comp, layer, effect, effect_name, param_name);
    });
}

AEX_EXPORT long inspectCustomValue(TaggedData* args, long count, TaggedData* result) {
    if (!result || !args || count != 6) return aex::es::bad_arguments;
    for (long i = 0; i < count; ++i)
        if (args[i].type != aex::es::string || !args[i].data.string) return aex::es::bad_arguments;
    A_long comp = 0, layer = 0, effect = 0;
    if (!read_long(args[0].data.string, comp) || comp <= 0 ||
        !read_long(args[1].data.string, layer) || layer <= 0 ||
        !read_long(args[2].data.string, effect) || effect < 0) return aex::es::bad_arguments;
    std::optional<A_Time> time;
    if (*args[5].data.string) {
        A_long ticks = 0;
        if (!read_long(args[5].data.string, ticks)) return aex::es::bad_arguments;
        time = A_Time{ticks, 100000};
    }
    return return_native_result(result, [&] {
        return aex::inspect_custom_value(comp, layer, effect, args[3].data.string, args[4].data.string, time).wire_result();
    });
}

AEX_EXPORT long probeGradient(TaggedData* args, long count, TaggedData* result) {
    if (!result || !args || count != 4) return aex::es::bad_arguments;
    for (long i = 0; i < count; ++i)
        if (args[i].type != aex::es::string || !args[i].data.string) return aex::es::bad_arguments;
    A_long comp = 0, layer = 0;
    const auto* encoded = args[2].data.string;
    const auto length = std::strlen(encoded);
    if (!length || length > 4096 || !read_long(args[0].data.string, comp) || comp <= 0 ||
        !read_long(args[1].data.string, layer) || layer <= 0) return aex::es::bad_arguments;
    std::optional<A_Time> time;
    if (*args[3].data.string) {
        A_long ticks = 0;
        if (!read_long(args[3].data.string, ticks)) return aex::es::bad_arguments;
        time = A_Time{ticks, 100000};
    }
    return return_native_result(result, [&] {
        const auto* end = encoded + length;
        std::vector<aex::GradientPathSegment> path;
        auto* start = encoded;
        while (start < end && path.size() < 24) {
            const auto* split = std::strchr(start, '|');
            const auto* stop = split ? split : end;
            const auto* colon = std::strchr(start, ':');
            A_long index = -1;
            if (!colon || colon >= stop || stop - colon - 1 > AEGP_MAX_STREAM_MATCH_NAME_SIZE ||
                colon + 1 == stop) break;
            const auto parsed = std::from_chars(start, colon, index);
            if (parsed.ec != std::errc{} || parsed.ptr != colon || index < 0) break;
            path.push_back({index, std::string(colon + 1, stop)});
            if (!split) return aex::probe_gradient(comp, layer, path, time);
            start = split + 1;
        }
        throw aex::CustomValueError("INVALID_ARGUMENT", "Invalid gradient property path");
    });
}

AEX_EXPORT long accessCurves(TaggedData* args, long count, TaggedData* result) {
    return effect_value<aex::CurvePoints, 5>(args, count, result, read_points, aex::access_curves,
                                           "Invalid Curves channel or point sequence");
}

AEX_EXPORT long accessLevels(TaggedData* args, long count, TaggedData* result) {
    return effect_value<aex::LevelChanges, 5>(args, count, result, read_changes<double, 5>, aex::access_levels,
                                             "Invalid Levels channel or settings");
}

AEX_EXPORT long accessHueSaturation(TaggedData* args, long count, TaggedData* result) {
    return effect_value<aex::HueSaturationChanges, 7>(args, count, result, read_changes<std::int32_t, 7>,
                                                    aex::access_hue_saturation, "Invalid Hue/Saturation range or settings");
}

AEX_EXPORT long getCurrentCompView(TaggedData* args, long count, TaggedData* result) {
    if (!result || count < 0 || count > 1 || (count && !args)) return aex::es::bad_arguments;
    try {
        last_error.clear();
        return return_string(aex::get_current_comp_view(aex::capture_current_comp,
                                                       full_argument(args, count, 0)), result);
    } catch (const std::exception& error) {
        remember_error(error.what());
    } catch (...) {
        remember_error("Unknown capture error");
    }
    try { return return_string("", result); }
    catch (...) { return aex::es::bad_action; }
}

AEX_EXPORT long storeCurrentCompView(TaggedData* args, long count, TaggedData* result) {
    if (!result || !args || count < 1 || count > 2 || args[0].type != aex::es::string ||
        !args[0].data.string) return aex::es::bad_arguments;
    try {
        const auto stored = aex::store_current_comp_view(aex::capture_current_comp,
            args[0].data.string, full_argument(args, count, 1));
        last_error = stored.err;
        return return_string(stored.json(), result);
    } catch (const std::exception& error) {
        remember_error(error.what());
        try { return return_string(aex::StoreResult{false, "", last_error}.json(), result); }
        catch (...) { return aex::es::bad_action; }
    } catch (...) {
        return aex::es::bad_action;
    }
}
