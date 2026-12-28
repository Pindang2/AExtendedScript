#pragma once

#include <string>

namespace aex {
inline constexpr char startup_ready_token[] = "AExtendedScript:ready:0.9.1";

std::string make_startup_script(const std::string& wrapper_source, const std::string& binary_path);
std::string load_embedded_startup_script();
} // namespace aex
