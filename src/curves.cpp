#include "aex/curves.hpp"

#include <algorithm>
#include <cmath>

namespace aex {
namespace {
constexpr std::size_t lut_size = 256;
constexpr std::size_t point_limit = 16;
constexpr std::size_t records_start = 4 + 5 * lut_size;
constexpr std::size_t record_size = 72;
constexpr std::size_t count_offset = 64;
constexpr std::array<std::uint8_t, 4> points_header{1, 0, 1, 0};
using Lut = std::array<std::uint8_t, lut_size>;

std::uint32_t read_le(const std::vector<std::uint8_t>& bytes, std::size_t offset, std::size_t width) {
    std::uint32_t value = 0;
    for (std::size_t i = 0; i < width; ++i) value |= std::uint32_t(bytes[offset + i]) << (8 * i);
    return value;
}

void write_le(std::vector<std::uint8_t>& bytes, std::size_t offset, std::uint32_t value, std::size_t width) {
    for (std::size_t i = 0; i < width; ++i) bytes[offset + i] = static_cast<std::uint8_t>(value >> (8 * i));
}

bool valid_points(const CurvePoints& points) {
    if (points.size() < 2 || points.size() > point_limit) return false;
    int previous = -1;
    for (const auto& point : points) {
        if (point.x <= previous || point.x > 255 || point.y < 0 || point.y > 255) return false;
        previous = point.x;
    }
    return true;
}

Lut natural_spline(const CurvePoints& points) {
    // Solve for the second derivatives at the interior knots. The two endpoints are natural (zero).
    std::array<double, point_limit> second{};
    std::array<double, point_limit> upper{};
    std::array<double, point_limit> slope{};
    for (std::size_t i = 1; i + 1 < points.size(); ++i) {
        const double left = points[i].x - points[i - 1].x;
        const double right = points[i + 1].x - points[i].x;
        const double diagonal = 2 * (left + right) - left * upper[i - 1];
        upper[i] = right / diagonal;
        slope[i] = (6 * ((points[i + 1].y - points[i].y) / right -
            (points[i].y - points[i - 1].y) / left) - left * slope[i - 1]) / diagonal;
    }
    for (std::size_t i = points.size() - 2; i > 0; --i) second[i] = slope[i] - upper[i] * second[i + 1];

    Lut table{};
    std::size_t segment = 0;
    for (int x = 0; x < static_cast<int>(table.size()); ++x) {
        while (segment + 2 < points.size() && x > points[segment + 1].x) ++segment;
        const auto& a = points[segment];
        const auto& b = points[segment + 1];
        const double width = b.x - a.x;
        const double t = std::clamp((x - a.x) / width, 0.0, 1.0);
        const double u = 1 - t;
        const double y = u * a.y + t * b.y +
            ((u * u * u - u) * second[segment] + (t * t * t - t) * second[segment + 1]) * width * width / 6;
        table[x] = static_cast<std::uint8_t>(std::clamp(std::floor(y + 0.5), 0.0, 255.0));
    }
    return table;
}
} // namespace

CurveChannels decode_curves(const std::vector<std::uint8_t>& live) {
    if (live.size() != records_start + 5 * record_size ||
        !std::equal(points_header.begin(), points_header.end(), live.begin())) {
        throw CustomValueError("UNSUPPORTED_LAYOUT", "Expected the verified 1644-byte Curves point-mode layout");
    }
    CurveChannels channels;
    for (std::size_t i = 0; i < channels.size(); ++i) {
        const auto start = records_start + i * record_size;
        const auto count = read_le(live, start + count_offset, 4);
        if (count < 2 || count > point_limit)
            throw CustomValueError("UNSUPPORTED_LAYOUT", "Curves contains an invalid control-point count");
        auto& points = channels[i];
        for (std::size_t p = 0; p < count; ++p) {
            points.push_back({static_cast<int>(read_le(live, start + p * 4, 2)),
                              static_cast<int>(read_le(live, start + p * 4 + 2, 2))});
        }
        if (!valid_points(points)) throw CustomValueError("UNSUPPORTED_LAYOUT", "Curves contains unsupported control points");
    }
    return channels;
}

void replace_curve_points(std::vector<std::uint8_t>& live, std::size_t channel, const CurvePoints& points) {
    const auto original = decode_curves(live);
    if (channel >= original.size() || !valid_points(points))
        throw CustomValueError("INVALID_ARGUMENT", "Expected 2 to 16 Curves points with strictly increasing X and 8-bit integer coordinates");

    const auto lut_start = live.begin() + 4 + channel * lut_size;
    const auto reference = natural_spline(original[channel]);
    if (!std::equal(reference.begin(), reference.end(), lut_start))
        throw CustomValueError("UNSUPPORTED_LAYOUT", "The target channel LUT is inconsistent with the point-mode spline");
    const auto replacement = natural_spline(points);
    std::copy(replacement.begin(), replacement.end(), lut_start);
    const auto start = records_start + channel * record_size;
    for (std::size_t p = 0; p < points.size(); ++p) {
        write_le(live, start + p * 4, points[p].x, 2);
        write_le(live, start + p * 4 + 2, points[p].y, 2);
    }
    write_le(live, start + count_offset, static_cast<std::uint32_t>(points.size()), 4);
    // Retain inactive slots and the trailing channel word verbatim.
}

} // namespace aex
