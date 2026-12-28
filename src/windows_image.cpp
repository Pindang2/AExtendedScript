#include "aex/core.hpp"

#define WIN32_LEAN_AND_MEAN
#define NOMINMAX
#include <windows.h>
#include <wincodec.h>
#include <wrl/client.h>

#include <algorithm>
#include <atomic>
#include <limits>
#include <sstream>
#include <stdexcept>

namespace aex {
namespace {
using Microsoft::WRL::ComPtr;

void check(HRESULT result, const char* operation) {
    if (FAILED(result)) {
        std::ostringstream message;
        message << operation << " failed (0x" << std::hex << static_cast<unsigned long>(result) << ')';
        throw std::runtime_error(message.str());
    }
}

class ComScope {
public:
    ComScope() : result_(CoInitializeEx(nullptr, COINIT_APARTMENTTHREADED)) {
        if (result_ != RPC_E_CHANGED_MODE) check(result_, "Initialize image encoder");
    }
    ~ComScope() { if (SUCCEEDED(result_)) CoUninitialize(); }
private:
    HRESULT result_;
};

class TemporaryFile {
public:
    explicit TemporaryFile(const std::filesystem::path& destination) {
        static std::atomic<unsigned long> serial{0};
        for (int attempt = 0; attempt < 100; ++attempt) {
            path = destination.parent_path() / (L".aex-" + std::to_wstring(GetCurrentProcessId()) +
                L"-" + std::to_wstring(++serial) + L".tmp");
            handle = CreateFileW(path.c_str(), GENERIC_WRITE, 0, nullptr, CREATE_NEW,
                                 FILE_ATTRIBUTE_NORMAL, nullptr);
            if (handle != INVALID_HANDLE_VALUE) return;
            if (GetLastError() != ERROR_FILE_EXISTS) break;
        }
        throw std::runtime_error("Cannot create PNG file (Windows error " +
                                 std::to_string(GetLastError()) + ")");
    }
    ~TemporaryFile() {
        if (handle != INVALID_HANDLE_VALUE) CloseHandle(handle);
        if (!path.empty()) DeleteFileW(path.c_str());
    }
    std::filesystem::path path;
    HANDLE handle = INVALID_HANDLE_VALUE;
};
} // namespace

std::vector<std::uint8_t> encode_png(const Image& image) {
    const auto pixels = static_cast<std::uint64_t>(image.width) * image.height;
    if (!image.width || !image.height || pixels > std::numeric_limits<UINT>::max() / 4 ||
        image.rgba.size() != pixels * 4)
        throw std::runtime_error("Invalid RGBA8 image or frame exceeds WIC buffer limit");

    ComScope com;
    ComPtr<IWICImagingFactory> factory;
    check(CoCreateInstance(CLSID_WICImagingFactory, nullptr, CLSCTX_INPROC_SERVER,
                           IID_PPV_ARGS(factory.GetAddressOf())), "Create PNG encoder factory");
    ComPtr<IStream> stream;
    check(CreateStreamOnHGlobal(nullptr, TRUE, stream.GetAddressOf()), "Create PNG memory stream");
    ComPtr<IWICBitmapEncoder> encoder;
    check(factory->CreateEncoder(GUID_ContainerFormatPng, nullptr, encoder.GetAddressOf()), "Create PNG encoder");
    check(encoder->Initialize(stream.Get(), WICBitmapEncoderNoCache), "Initialize PNG encoder");
    ComPtr<IWICBitmapFrameEncode> frame;
    ComPtr<IPropertyBag2> properties;
    check(encoder->CreateNewFrame(frame.GetAddressOf(), properties.GetAddressOf()), "Create PNG frame");
    check(frame->Initialize(properties.Get()), "Initialize PNG frame");
    check(frame->SetSize(image.width, image.height), "Set PNG dimensions");
    WICPixelFormatGUID format = GUID_WICPixelFormat32bppBGRA;
    check(frame->SetPixelFormat(&format), "Set PNG pixel format");
    if (!IsEqualGUID(format, GUID_WICPixelFormat32bppBGRA))
        throw std::runtime_error("PNG encoder did not accept 8bpc RGBA");
    auto bgra = image.rgba;
    for (std::size_t i = 0; i < bgra.size(); i += 4) std::swap(bgra[i], bgra[i + 2]);
    check(frame->WritePixels(image.height, image.width * 4, static_cast<UINT>(bgra.size()), bgra.data()),
          "Encode PNG pixels");
    check(frame->Commit(), "Commit PNG frame");
    check(encoder->Commit(), "Commit PNG encoder");
    STATSTG stat{};
    check(stream->Stat(&stat, STATFLAG_NONAME), "Read PNG size");
    if (stat.cbSize.QuadPart > std::numeric_limits<ULONG>::max())
        throw std::runtime_error("Encoded PNG exceeds stream size limit");
    std::vector<std::uint8_t> png(static_cast<std::size_t>(stat.cbSize.QuadPart));
    LARGE_INTEGER zero{};
    check(stream->Seek(zero, STREAM_SEEK_SET, nullptr), "Rewind PNG stream");
    ULONG count = 0;
    check(stream->Read(png.data(), static_cast<ULONG>(png.size()), &count), "Read PNG stream");
    if (count != png.size()) throw std::runtime_error("Incomplete PNG memory stream");
    return png;
}

void write_file_atomically(const std::filesystem::path& path, const std::vector<std::uint8_t>& bytes) {
    TemporaryFile file(path);
    std::size_t offset = 0;
    while (offset < bytes.size()) {
        const auto chunk = static_cast<DWORD>(std::min<std::size_t>(bytes.size() - offset, 1u << 30));
        DWORD written = 0;
        if (!WriteFile(file.handle, bytes.data() + offset, chunk, &written, nullptr) || !written)
            throw std::runtime_error("Cannot write PNG file (Windows error " +
                                     std::to_string(GetLastError()) + ")");
        offset += written;
    }
    if (!CloseHandle(file.handle)) {
        file.handle = INVALID_HANDLE_VALUE;
        throw std::runtime_error("Cannot close PNG file");
    }
    file.handle = INVALID_HANDLE_VALUE;
    if (!MoveFileExW(file.path.c_str(), path.c_str(), MOVEFILE_REPLACE_EXISTING))
        throw std::runtime_error("Cannot replace PNG file (Windows error " +
                                 std::to_string(GetLastError()) + ")");
    file.path.clear();
}
} // namespace aex
