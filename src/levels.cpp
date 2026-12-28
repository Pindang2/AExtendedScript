#include "aex/levels.hpp"
#include "aex/custom_value.hpp"

#include <algorithm>
#include <charconv>
#include <cmath>
#include <cstring>
#include <limits>

namespace aex {
namespace {

constexpr std::uint8_t header[]{0xa7, 0x10, 0x0f, 0, 1, 0, 0, 0};
constexpr std::size_t channel_count = 5;
constexpr std::size_t field_count = 5;
constexpr std::size_t gamma = 2;
constexpr double level_limit = 10000.0;
constexpr double gamma_limit = 5.0;
static_assert(sizeof(float) == 4 && std::numeric_limits<float>::is_iec559);

void validate_layout(const std::vector<std::uint8_t>& live) {
    if (live.size() != sizeof(header) + channel_count * field_count * sizeof(float) ||
        !std::equal(std::begin(header), std::end(header), live.begin())) {
        throw CustomValueError("UNSUPPORTED_LAYOUT", "Expected the verified 108-byte Levels settings layout");
    }
}

float read_float(const std::uint8_t* data) {
    const auto bits = static_cast<std::uint32_t>(data[0]) |
        (static_cast<std::uint32_t>(data[1]) << 8) |
        (static_cast<std::uint32_t>(data[2]) << 16) |
        (static_cast<std::uint32_t>(data[3]) << 24);
    float value;
    std::memcpy(&value, &bits, sizeof(value));
    if (!std::isfinite(value))
        throw CustomValueError("UNSUPPORTED_LAYOUT", "Levels contains a non-finite setting");
    return value;
}

void write_float(std::uint8_t* data, float value) {
    std::uint32_t bits;
    std::memcpy(&bits, &value, sizeof(bits));
    for (std::size_t i = 0; i < sizeof(bits); ++i)
        data[i] = static_cast<std::uint8_t>(bits >> (8 * i));
}

} // namespace

std::string levels_fields(const std::vector<std::uint8_t>& live) {
    validate_layout(live);
    std::string result;
    std::size_t offset = sizeof(header);
    for (std::size_t ch = 0; ch < channel_count; ++ch) {
        result += '|';
        for (std::size_t field = 0; field < field_count; ++field, offset += sizeof(float)) {
            if (field != 0) result += ',';
            char text[32];
            const auto value = read_float(live.data() + offset);
            const auto converted = std::to_chars(text, text + sizeof(text), static_cast<double>(value),
                                                 std::chars_format::general);
            if (converted.ec != std::errc{}) throw std::runtime_error("Could not serialize a Levels setting");
            result.append(text, converted.ptr);
        }
    }
    return result;
}

void replace_levels(std::vector<std::uint8_t>& live, std::size_t channel, const LevelChanges& changes) {
    validate_layout(live);
    if (channel >= channel_count ||
        std::none_of(changes.begin(), changes.end(), [](const auto& value) { return value.has_value(); })) {
        throw CustomValueError("INVALID_ARGUMENT", "Expected a Levels channel and at least one changed setting");
    }
    for (std::size_t offset = sizeof(header); offset < live.size(); offset += sizeof(float))
        read_float(live.data() + offset);
    // Validate the entire patch before changing any source bytes.
    for (std::size_t field = 0; field < field_count; ++field) {
        if (!changes[field]) continue;
        const double value = *changes[field];
        const bool in_range = field == gamma ? value >= 0 && value <= gamma_limit :
                                                 value >= -level_limit && value <= level_limit;
        if (!in_range) throw CustomValueError("INVALID_ARGUMENT", "Levels setting is outside the supported range");
    }
    for (std::size_t field = 0; field < field_count; ++field) {
        if (!changes[field]) continue;
        auto* data = live.data() + sizeof(header) + (channel * field_count + field) * sizeof(float);
        const auto updated = static_cast<float>(*changes[field]);
        if (updated != read_float(data)) write_float(data, updated);
    }
}

} // namespace aex
