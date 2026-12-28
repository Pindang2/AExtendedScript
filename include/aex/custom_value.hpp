#pragma once

#include <stdexcept>

namespace aex {

class CustomValueError : public std::runtime_error {
public:
    CustomValueError(const char* code, const char* message) : std::runtime_error(message), code(code) {}
    const char* const code;
};

} // namespace aex
