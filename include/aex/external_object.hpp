#pragma once

#include <cstddef>

// ExtendScript Toolkit SoSharedLibDefs.h specifies C long and pack(8).
// The C data model differs between Windows x64 and macOS arm64.
namespace aex::es {
#pragma pack(push, 8)
struct TaggedData {
    union {
        long intval;
        double fltval;
        char* string;
        long* object;
    } data;
    long type;
    long filler;
};
#pragma pack(pop)

#ifdef _WIN32
static_assert(sizeof(long) == 4 && offsetof(TaggedData, filler) == 12,
              "Unexpected Windows ExtendScript ABI");
static_assert(sizeof(TaggedData) == 16 && offsetof(TaggedData, type) == 8,
              "Unexpected Windows ExtendScript ABI packing");
#elif defined(__APPLE__) && defined(__arm64__)
static_assert(sizeof(long) == 8 && offsetof(TaggedData, filler) == 16,
              "Unexpected macOS ExtendScript ABI");
static_assert(sizeof(TaggedData) == 24 && offsetof(TaggedData, type) == 8,
              "Unexpected macOS ExtendScript ABI packing");
#else
#error Unsupported ExtendScript bridge platform
#endif
constexpr long undefined = 0;
constexpr long boolean = 2;
constexpr long string = 4;
constexpr long ok = 0;
constexpr long bad_arguments = 20;
constexpr long bad_action = 32;
} // namespace aex::es
