#pragma once

#include <array>
#include <cstddef>
#include <cstdint>
#include <optional>
#include <string>
#include <vector>

namespace aex {

using LevelChanges = std::array<std::optional<double>, 5>;

std::string levels_fields(const std::vector<std::uint8_t>& live);
void replace_levels(std::vector<std::uint8_t>& live, std::size_t channel, const LevelChanges& changes);

} // namespace aex
