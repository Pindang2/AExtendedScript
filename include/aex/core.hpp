#pragma once

#include <cstddef>
#include <cstdint>
#include <filesystem>
#include <functional>
#include <string>
#include <vector>

namespace aex {

enum class PixelDepth { u8, ae_u16, f32 };

// AE pixels are ARGB. AE's 16-bit white is 32768, not 65535.
// The source must contain straight (unassociated) alpha.
struct PixelView {
    const void* data = nullptr;
    std::uint32_t width = 0;
    std::uint32_t height = 0;
    std::size_t row_bytes = 0;
    PixelDepth depth = PixelDepth::u8;
};

struct Image {
    std::uint32_t width = 0;
    std::uint32_t height = 0;
    std::vector<std::uint8_t> rgba;
};

struct Capture {
    Image image;
    std::string comp_name;
    std::string timecode;
};

struct StoreResult {
    bool success = false;
    std::string path;
    std::string err;
    std::string json() const;
};

using CaptureProvider = std::function<Capture(bool full)>;

Image to_rgba8(const PixelView& source);
std::vector<std::uint8_t> encode_png(const Image& image);
std::string base64(const std::vector<std::uint8_t>& bytes);
std::string json_string(const std::string& value);
std::string sanitize_filename(const std::string& name);
std::string format_timecode(std::int64_t frame, double fps, bool drop_frame);
std::filesystem::path resolve_output_path(const std::string& requested,
                                          const std::string& comp_name,
                                          const std::string& timecode);
void write_file_atomically(const std::filesystem::path& path,
                          const std::vector<std::uint8_t>& bytes);
std::string get_current_comp_view(const CaptureProvider& capture, bool full);
StoreResult store_current_comp_view(const CaptureProvider& capture,
                                   const std::string& path, bool full);

} // namespace aex
