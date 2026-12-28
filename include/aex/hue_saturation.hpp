#pragma once

#include <array>
#include <cstddef>
#include <cstdint>
#include <optional>
#include <string>
#include <vector>

namespace aex {

// Hue, saturation, lightness, then the four optional window boundaries.
using HueSaturationChanges = std::array<std::optional<std::int32_t>, 7>;

std::string hue_saturation_fields(const std::vector<std::uint8_t>& live);
void replace_hue_saturation(std::vector<std::uint8_t>& live, std::size_t range,
                            const HueSaturationChanges& changes);

} // namespace aex
