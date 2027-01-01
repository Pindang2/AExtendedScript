#include "aex/hue_saturation.hpp"
#include "aex/custom_value.hpp"

#include <algorithm>
#include <cstring>

namespace aex {
namespace {

constexpr std::size_t master_fields = 3;
constexpr std::size_t range_fields = 7;
constexpr std::size_t color_count = 6;
constexpr std::size_t word_size = 4;

void validate_layout(const std::vector<std::uint8_t>& live) {
    if (live.size() != (master_fields + range_fields * color_count) * word_size)
        throw CustomValueError("UNSUPPORTED_LAYOUT", "Expected the verified 180-byte Hue/Saturation layout");
}

std::int32_t read_signed(const std::uint8_t* data) {
    std::uint32_t bits = 0;
    for (std::size_t i = 0; i < word_size; ++i)
        bits |= static_cast<std::uint32_t>(data[i]) << (8 * i);
    std::int32_t value;
    std::memcpy(&value, &bits, sizeof(value));
    return value;
}

void write_signed(std::uint8_t* data, std::int32_t value) {
    const auto bits = static_cast<std::uint32_t>(value);
    for (std::size_t i = 0; i < word_size; ++i)
        data[i] = static_cast<std::uint8_t>(bits >> (8 * i));
}

bool valid_arc(const std::array<std::int32_t, 4>& edges) {
    for (auto angle : edges) if (angle < 0 || angle >= 360) return false;
    int span = 0;
    for (std::size_t i = 1; i < edges.size(); ++i)
        span += (edges[i] - edges[i - 1] + 360) % 360;
    return span > 0 && span < 360;
}

void validate_window(const HueSaturationChanges& changes) {
    const auto start = changes.begin() + master_fields;
    if (std::none_of(start, changes.end(), [](const auto& value) { return value.has_value(); })) return;
    if (!std::all_of(start, changes.end(), [](const auto& value) { return value.has_value(); })) {
        throw CustomValueError("INVALID_ARGUMENT", "Expected four hue window angles from 0 to 359");
    }
    if (!valid_arc({*changes[3], *changes[4], *changes[5], *changes[6]}))
        throw CustomValueError("INVALID_ARGUMENT", "Hue window angles must follow one nonempty arc around the color wheel");
}

} // namespace

std::string hue_saturation_fields(const std::vector<std::uint8_t>& live) {
    validate_layout(live);
    std::string result;
    std::size_t offset = 0;
    for (std::size_t range = 0; range <= color_count; ++range) {
        result += '|';
        const auto count = range == 0 ? master_fields : range_fields;
        for (std::size_t field = 0; field < count; ++field, offset += word_size) {
            if (field != 0) result += ',';
            result += std::to_string(read_signed(live.data() + offset));
        }
    }
    return result;
}

void replace_hue_saturation(std::vector<std::uint8_t>& live, std::size_t range,
                            const HueSaturationChanges& changes) {
    validate_layout(live);
    // This format has no fixed header. Check all six existing color windows before editing.
    for (std::size_t i = 0; i < color_count; ++i) {
        const auto* record = live.data() + (master_fields + i * range_fields) * word_size;
        std::array<std::int32_t, 4> edges{};
        for (std::size_t j = 0; j < edges.size(); ++j) edges[j] = read_signed(record + j * word_size);
        if (!valid_arc(edges)) throw CustomValueError("UNSUPPORTED_LAYOUT", "Invalid live Hue/Saturation color window");
    }
    if (range > color_count ||
        std::none_of(changes.begin(), changes.end(), [](const auto& value) { return value.has_value(); })) {
        throw CustomValueError("INVALID_ARGUMENT", "Expected a Hue/Saturation range and at least one changed setting");
    }
    const bool master = range == 0;
    if (master && std::any_of(changes.begin() + master_fields, changes.end(),
                             [](const auto& value) { return value.has_value(); })) {
        throw CustomValueError("INVALID_ARGUMENT", "Master does not have hue window boundaries");
    }
    validate_window(changes);
    for (std::size_t field = 0; field < master_fields; ++field) {
        const auto limit = field == 0 ? 180 : 100;
        if (changes[field] && (*changes[field] < -limit || *changes[field] > limit))
            throw CustomValueError("INVALID_ARGUMENT", "Hue/Saturation setting is outside the supported range");
    }
    const auto base = master ? 0 : master_fields + (range - 1) * range_fields;
    const auto adjustments = base + (master ? 0 : 4);
    for (std::size_t field = 0; field < master_fields; ++field) {
        if (changes[field]) write_signed(live.data() + (adjustments + field) * word_size, *changes[field]);
    }
    if (changes[master_fields]) {
        for (std::size_t edge = 0; edge < 4; ++edge)
            write_signed(live.data() + (base + edge) * word_size, *changes[master_fields + edge]);
    }
}

} // namespace aex
