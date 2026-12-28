#include "aex/core.hpp"

#include <zlib.h>
#include <sys/stat.h>
#include <unistd.h>

#include <algorithm>
#include <cerrno>
#include <cstdio>
#include <cstdlib>
#include <limits>
#include <stdexcept>
#include <system_error>
#include <utility>

namespace aex {
namespace {
using Bytes = std::vector<std::uint8_t>;

void append_u32(Bytes& bytes, std::uint32_t value) {
    for (int shift = 24; shift >= 0; shift -= 8)
        bytes.push_back(static_cast<std::uint8_t>(value >> shift));
}

void append_chunk(Bytes& bytes, const char (&type)[5], const Bytes& content) {
    if (content.size() > 0x7fffffffu) throw std::runtime_error("PNG chunk exceeds size limit");
    append_u32(bytes, static_cast<std::uint32_t>(content.size()));
    const auto offset = bytes.size();
    bytes.insert(bytes.end(), type, type + 4);
    bytes.insert(bytes.end(), content.begin(), content.end());
    append_u32(bytes, static_cast<std::uint32_t>(crc32_z(0, bytes.data() + offset, bytes.size() - offset)));
}

[[noreturn]] void io_error(const char* operation) {
    throw std::system_error(errno, std::generic_category(), operation);
}

class TemporaryFile {
public:
    explicit TemporaryFile(const std::filesystem::path& destination)
        : name((destination.parent_path() / ".aex-XXXXXXXX").string()) {
        fd = mkstemp(name.data());
        if (fd < 0) io_error("Cannot create PNG temporary file");
    }
    TemporaryFile(const TemporaryFile&) = delete;
    TemporaryFile& operator=(const TemporaryFile&) = delete;
    ~TemporaryFile() {
        if (fd >= 0) close(fd);
        if (!name.empty()) unlink(name.c_str());
    }
    std::string name;
    int fd = -1;
};
} // namespace

std::vector<std::uint8_t> encode_png(const Image& image) {
    const auto pixels = static_cast<std::uint64_t>(image.width) * image.height;
    // Keep the Windows encoder's input limit and the PNG width/height limit.
    if (!pixels || pixels > std::numeric_limits<std::uint32_t>::max() / 4 ||
        image.rgba.size() != pixels * 4)
        throw std::runtime_error("Invalid RGBA8 image or frame exceeds PNG buffer limit");

    // Filtering/copying the straight RGBA bytes directly avoids conversions by
    // system image APIs that can round or discard RGB beneath transparent pixels.
    const std::size_t row = static_cast<std::size_t>(image.width) * 4;
    Bytes scanlines((row + 1) * image.height);
    for (std::size_t y = 0; y < image.height; ++y)
        std::copy_n(image.rgba.data() + y * row, row, scanlines.data() + y * (row + 1) + 1);
    uLongf compressed_size = compressBound(scanlines.size());
    Bytes compressed(compressed_size);
    if (compress2(compressed.data(), &compressed_size, scanlines.data(), scanlines.size(), Z_DEFAULT_COMPRESSION) != Z_OK)
        throw std::runtime_error("Cannot compress PNG pixels");
    compressed.resize(compressed_size);

    Bytes png{137, 80, 78, 71, 13, 10, 26, 10};
    Bytes header;
    append_u32(header, image.width);
    append_u32(header, image.height);
    header.insert(header.end(), {8, 6, 0, 0, 0}); // RGBA8, deflate, no interlace.
    append_chunk(png, "IHDR", header);
    append_chunk(png, "IDAT", compressed);
    append_chunk(png, "IEND", {});
    return png;
}

void write_file_atomically(const std::filesystem::path& path, const std::vector<std::uint8_t>& bytes) {
    TemporaryFile file(path);
    std::size_t offset = 0;
    while (offset < bytes.size()) {
        const auto written = write(file.fd, bytes.data() + offset,
                                   std::min<std::size_t>(bytes.size() - offset, 1u << 30));
        if (written < 0 && errno == EINTR) continue;
        if (written < 0) io_error("Cannot write PNG file");
        if (!written) throw std::runtime_error("Incomplete PNG write");
        offset += static_cast<std::size_t>(written);
    }
    if (close(std::exchange(file.fd, -1)) != 0) io_error("Cannot close PNG file");

    struct stat target {};
    if (lstat(path.c_str(), &target) == 0) {
        // POSIX rename can replace a read-only file when the parent is writable.
        // Honor the same read-only protection as the Windows implementation.
        if (!S_ISREG(target.st_mode) || !(target.st_mode & (S_IWUSR | S_IWGRP | S_IWOTH)))
            throw std::runtime_error("Cannot replace read-only or non-regular PNG path");
    } else if (errno != ENOENT) {
        io_error("Cannot inspect PNG destination");
    }
    if (rename(file.name.c_str(), path.c_str()) != 0) io_error("Cannot replace PNG file");
    file.name.clear();
}
} // namespace aex
