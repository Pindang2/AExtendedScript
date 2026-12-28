#include "aex/core.hpp"

#include <algorithm>
#include <cmath>
#include <cstring>
#include <iomanip>
#include <limits>
#include <sstream>
#include <stdexcept>

namespace aex {
namespace {
std::uint8_t quantize(double value) {
    if (std::isnan(value) || value <= 0.0) return 0;
    if (value >= 1.0) return 255;
    return static_cast<std::uint8_t>(std::floor(value * 255.0 + 0.5));
}

template <typename T>
T read(const std::uint8_t* source) {
    T value;
    std::memcpy(&value, source, sizeof(value));
    return value;
}
} // namespace

Image to_rgba8(const PixelView& source) {
    if (!source.data || !source.width || !source.height)
        throw std::runtime_error("Invalid frame buffer");
    std::size_t channel_size = 0;
    switch (source.depth) {
        case PixelDepth::u8: channel_size = 1; break;
        case PixelDepth::ae_u16: channel_size = 2; break;
        case PixelDepth::f32: channel_size = 4; break;
        default: throw std::runtime_error("Unsupported pixel depth");
    }
    const auto width = static_cast<std::size_t>(source.width);
    const auto height = static_cast<std::size_t>(source.height);
    if (width > std::numeric_limits<std::size_t>::max() / (4 * channel_size) ||
        source.row_bytes < width * 4 * channel_size ||
        height > std::numeric_limits<std::size_t>::max() / source.row_bytes ||
        height > std::numeric_limits<std::size_t>::max() / (width * 4))
        throw std::runtime_error("Invalid frame stride or dimensions");

    Image output{source.width, source.height, std::vector<std::uint8_t>(width * height * 4)};
    const auto* input = static_cast<const std::uint8_t*>(source.data);
    constexpr std::size_t argb_to_rgba[] = {1, 2, 3, 0};
    for (std::size_t y = 0; y < height; ++y) {
        const auto* row = input + y * source.row_bytes;
        auto* dest = output.rgba.data() + y * width * 4;
        for (std::size_t x = 0; x < width; ++x) {
            const auto* pixel = row + x * 4 * channel_size;
            for (std::size_t c = 0; c < 4; ++c) {
                const auto* channel = pixel + argb_to_rgba[c] * channel_size;
                switch (source.depth) {
                    case PixelDepth::u8: dest[x * 4 + c] = *channel; break;
                    case PixelDepth::ae_u16:
                        dest[x * 4 + c] = quantize(read<std::uint16_t>(channel) / 32768.0);
                        break;
                    case PixelDepth::f32:
                        dest[x * 4 + c] = quantize(read<float>(channel));
                        break;
                }
            }
        }
    }
    return output;
}

std::string base64(const std::vector<std::uint8_t>& bytes) {
    static constexpr char alphabet[] =
        "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    if (bytes.size() > (std::numeric_limits<std::size_t>::max() / 4) * 3 - 2)
        throw std::length_error("Frame too large for Base64");
    std::string result;
    result.reserve(((bytes.size() + 2) / 3) * 4);
    for (std::size_t i = 0; i < bytes.size(); i += 3) {
        const auto left = bytes.size() - i;
        const std::uint32_t value = (static_cast<std::uint32_t>(bytes[i]) << 16) |
            (left > 1 ? static_cast<std::uint32_t>(bytes[i + 1]) << 8 : 0) |
            (left > 2 ? bytes[i + 2] : 0);
        result += alphabet[(value >> 18) & 63];
        result += alphabet[(value >> 12) & 63];
        result += left > 1 ? alphabet[(value >> 6) & 63] : '=';
        result += left > 2 ? alphabet[value & 63] : '=';
    }
    return result;
}

std::string json_string(const std::string& value) {
    static constexpr char hex[] = "0123456789abcdef";
    std::string output = "\"";
    for (unsigned char c : value) {
        switch (c) {
            case '"': output += "\\\""; break;
            case '\\': output += "\\\\"; break;
            case '\n': output += "\\n"; break;
            case '\r': output += "\\r"; break;
            case '\t': output += "\\t"; break;
            default:
                if (c < 32) {
                    output += "\\u00";
                    output += hex[c >> 4];
                    output += hex[c & 15];
                } else {
                    output += static_cast<char>(c);
                }
        }
    }
    return output + '"';
}

std::string StoreResult::json() const {
    return std::string("{\"success\":") + (success ? "true" : "false") +
        ",\"path\":" + json_string(path) + ",\"err\":" + json_string(err) + "}";
}

std::string sanitize_filename(const std::string& name) {
    // Operate on UTF-16 on Windows so trimming never splits a UTF-8 sequence.
    auto safe = std::filesystem::u8path(name).u16string();
    const std::u16string forbidden = u"\\/:*?\"<>|;";
    for (auto& c : safe) {
        if (c < 32 || forbidden.find(c) != std::u16string::npos) c = u'-';
    }
    if (safe.size() > 120) safe.resize(120);
    if (!safe.empty() && safe.back() >= 0xd800 && safe.back() <= 0xdbff) safe.pop_back();
    while (!safe.empty() && (safe.back() == u'.' || safe.back() == u' ')) safe.pop_back();
    if (safe.empty()) safe = u"Comp";
    auto stem = safe.substr(0, safe.find(u'.'));
    for (auto& c : stem) if (c >= u'a' && c <= u'z') c -= u'a' - u'A';
    const bool reserved = stem == u"CON" || stem == u"PRN" || stem == u"AUX" || stem == u"NUL" ||
        (stem.size() == 4 && (stem.substr(0, 3) == u"COM" || stem.substr(0, 3) == u"LPT") &&
         ((stem[3] >= u'1' && stem[3] <= u'9') || stem[3] == u'\u00b9' ||
          stem[3] == u'\u00b2' || stem[3] == u'\u00b3'));
    if (reserved) safe.insert(safe.begin(), u'_');
    return std::filesystem::path(safe).u8string();
}

std::string format_timecode(std::int64_t frame, double fps, bool drop_frame) {
    if (!std::isfinite(fps) || fps < 1 || fps > 1000 || frame == INT64_MIN)
        throw std::runtime_error("Invalid composition timebase");
    const auto nominal = static_cast<std::int64_t>(std::llround(fps));
    const bool negative = frame < 0;
    if (negative) frame = -frame;
    if (drop_frame && (nominal == 30 || nominal == 60) &&
        std::abs(fps - nominal * 1000.0 / 1001.0) < 0.01) {
        const auto dropped = nominal / 15;
        const auto per_minute = nominal * 60 - dropped;
        const auto per_ten_minutes = nominal * 600 - dropped * 9;
        const auto blocks = frame / per_ten_minutes;
        const auto remainder = frame % per_ten_minutes;
        frame += dropped * 9 * blocks;
        if (remainder >= dropped) frame += dropped * ((remainder - dropped) / per_minute);
    }
    std::ostringstream text;
    if (negative) text << '-';
    text << std::setfill('0') << std::setw(2) << frame / (nominal * 3600) << '-'
         << std::setw(2) << (frame / (nominal * 60)) % 60 << '-'
         << std::setw(2) << (frame / nominal) % 60 << '-'
         << std::setw(2) << frame % nominal;
    return text.str();
}

std::filesystem::path resolve_output_path(const std::string& requested,
                                          const std::string& comp_name,
                                          const std::string& timecode) {
    if (requested.empty() || requested.find('\0') != std::string::npos)
        throw std::runtime_error("Path must be a non-empty string");
    auto path = std::filesystem::u8path(requested);
    std::error_code error;
    const bool directory = std::filesystem::is_directory(path, error);
    if (directory || path.extension().empty() || requested.back() == '/' || requested.back() == '\\') {
        if (!directory) throw std::runtime_error("Directory does not exist");
        path /= std::filesystem::u8path(sanitize_filename(comp_name) + "_" +
                                       sanitize_filename(timecode) + ".png");
    } else {
        auto extension = path.extension().u8string();
        std::transform(extension.begin(), extension.end(), extension.begin(), [](unsigned char c) {
            return c >= 'A' && c <= 'Z' ? static_cast<char>(c + ('a' - 'A')) : static_cast<char>(c);
        });
        if (extension != ".png") throw std::runtime_error("File extension must be .png");
    }
    path = std::filesystem::absolute(path).lexically_normal();
    if (!std::filesystem::is_directory(path.parent_path()))
        throw std::runtime_error("Directory does not exist");
    return path;
}

std::string get_current_comp_view(const CaptureProvider& capture, bool full) {
    return base64(encode_png(capture(full).image));
}

StoreResult store_current_comp_view(const CaptureProvider& capture, const std::string& path, bool full) {
    try {
        const auto frame = capture(full);
        const auto destination = resolve_output_path(path, frame.comp_name, frame.timecode);
        write_file_atomically(destination, encode_png(frame.image));
        return {true, destination.u8string(), ""};
    } catch (const std::exception& error) {
        return {false, "", error.what()};
    } catch (...) {
        return {false, "", "Unknown capture error"};
    }
}
} // namespace aex
