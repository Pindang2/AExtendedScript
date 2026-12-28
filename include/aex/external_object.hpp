#pragma once

#include <cstddef>

// Windows x64 ExtendScript ExternalObject ABI, described by Adobe's
// ExtendScript Toolkit SoSharedLibDefs.h. This declares only the used types.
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

static_assert(sizeof(long) == 4, "ExternalObject bridge targets the Windows ABI");
static_assert(sizeof(TaggedData) == 16 && offsetof(TaggedData, type) == 8,
              "Unexpected ExtendScript ABI packing");
constexpr long undefined = 0;
constexpr long boolean = 2;
constexpr long string = 4;
constexpr long ok = 0;
constexpr long bad_arguments = 20;
constexpr long bad_action = 32;
} // namespace aex::es
