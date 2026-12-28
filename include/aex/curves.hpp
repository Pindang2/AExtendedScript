#pragma once

#include "aex/custom_value.hpp"
#include <array>
#include <cstddef>
#include <cstdint>
#include <vector>

namespace aex {

struct CurvePoint {
    int x;
    int y;
};

using CurvePoints = std::vector<CurvePoint>;
using CurveChannels = std::array<CurvePoints, 5>;

CurveChannels decode_curves(const std::vector<std::uint8_t>& live);
void replace_curve_points(std::vector<std::uint8_t>& live, std::size_t channel, const CurvePoints& points);

} // namespace aex
