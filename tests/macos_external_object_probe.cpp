#include <cstdint>
#include <cstring>

#define PROBE_EXPORT extern "C" __attribute__((visibility("default")))

PROBE_EXPORT char* ESInitialize(void*, long) {
    static char functions[] = "taggedDataStride_bbb";
    return functions;
}

PROBE_EXPORT long ESGetVersion() { return 1; }
PROBE_EXPORT void ESTerminate() {}

// Probe only primitive arguments. The greatest byte offset we read is 35,
// which is within both candidate array sizes for exactly three arguments.
PROBE_EXPORT long taggedDataStride(const unsigned char* argv, long argc, unsigned char* result) {
    if (!argv || argc != 3 || !result) return 20;
    const auto word = [argv](unsigned int offset) {
        std::uint32_t value{};
        std::memcpy(&value, argv + offset, sizeof(value));
        return value;
    };
    if (word(0) != 1 || word(8) != 2) return 32;
    const bool stride16 = word(16) == 0 && word(24) == 2 && word(32) == 1;
    const bool stride24 = word(24) == 0 && word(32) == 2;
    if (stride16 == stride24) return 32;
    const double stride = stride16 ? 16.0 : 24.0;
    const std::uint64_t double_tag = 3; // Fits the common first 16 bytes.
    std::memcpy(result, &stride, sizeof(stride));
    std::memcpy(result + 8, &double_tag, sizeof(double_tag));
    return 0;
}
