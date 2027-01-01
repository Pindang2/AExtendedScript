#include "aex/core.hpp"
#include "aex/curves.hpp"
#include "aex/hue_saturation.hpp"

#define WIN32_LEAN_AND_MEAN
#define NOMINMAX
#include <windows.h>

#include <cmath>
#include <fstream>
#include <iostream>
#include <limits>
#include <stdexcept>

namespace {
int checks = 0;
void expect(bool condition, const char* message) {
    ++checks;
    if (!condition) throw std::runtime_error(message);
}
template <typename F>
void expect_error(F action, const char* message) {
    bool raised = false;
    try { action(); } catch (const std::exception&) { raised = true; }
    expect(raised, message);
}

aex::Image fixture() {
    return {3, 2, {255, 0, 0, 255, 0, 255, 0, 128, 0, 0, 255, 0,
                   3, 17, 201, 64, 255, 255, 255, 255, 0, 0, 0, 0}};
}

void test_curves() {
    using namespace aex;
    std::vector<std::uint8_t> original(1644);
    original[0] = original[2] = 1;
    for (std::size_t channel = 0; channel < 5; ++channel) {
        for (int x = 0; x < 256; ++x) original[4 + channel * 256 + x] = static_cast<std::uint8_t>(x);
        const auto record = 1284 + channel * 72;
        original[record + 4] = original[record + 6] = 255;
        original[record + 64] = 2;
        original[record + 24] = 143;
        original[record + 68] = 207;
    }
    auto edited = original;
    const CurvePoints points{{0, 0}, {64, 30}, {128, 175}, {192, 218}, {255, 255}};
    replace_curve_points(edited, 2, points);
    const auto decoded = decode_curves(edited);
    expect(decoded[2].size() == 5 && decoded[2][2].x == 128 && decoded[2][2].y == 175,
           "Curves points round-trip");
    expect(edited[4 + 2 * 256 + 64] == 30 && edited[4 + 2 * 256 + 128] == 175 &&
           edited[4 + 2 * 256 + 192] == 218, "Curves LUT passes through the knots");
    std::size_t unexpected = 0;
    for (std::size_t i = 0; i < edited.size(); ++i) {
        const bool writable = (i >= 516 && i < 772) || (i >= 1428 && i < 1448) || (i >= 1492 && i < 1496);
        if (!writable && edited[i] != original[i]) ++unexpected;
    }
    expect(unexpected == 0, "Curves editing preserves all other channels, inactive points and flags");
    const auto first_edit = edited;
    replace_curve_points(edited, 2, points);
    expect(edited == first_edit, "Applying the current Curves points leaves every byte intact");
    expect_error([&] { replace_curve_points(edited, 2, {{0, 0}, {0, 255}}); }, "Reject duplicate Curves X coordinates");
    expect(edited == first_edit, "A failed Curves edit preserves its input");
    edited[2] = 0;
    expect_error([&] { decode_curves(edited); }, "Reject a Curves Pencil payload");
    edited[2] = 1;
    edited[4 + 2 * 256 + 128] = 45;
    expect_error([&] { replace_curve_points(edited, 2, points); }, "Reject a Curves LUT with an unrepresented change");
}

void test_hue_saturation() {
    using namespace aex;
    std::vector<std::uint8_t> original(180);
    expect_error([&] { replace_hue_saturation(original, 0, {-35}); }, "Reject a size-only match before writing");
    for (int color = 0; color < 6; ++color) {
        for (int edge = 0; edge < 4; ++edge) {
            const auto angle = (315 + 60 * color + 30 * edge) % 360;
            const auto offset = 12 + color * 28 + edge * 4;
            original[offset] = static_cast<std::uint8_t>(angle);
            original[offset + 1] = static_cast<std::uint8_t>(angle >> 8);
        }
    }
    auto invalid = original;
    invalid[12 + 5 * 28 + 1] = 0xff;
    expect_error([&] { replace_hue_saturation(invalid, 0, {10}); }, "Reject an invalid last color window");
    expect(invalid[0] == 0, "Detect a layout mismatch before changing the master");
    auto live = original;
    replace_hue_saturation(live, 0, {-35, -100, 50});
    expect(hue_saturation_fields(live).find("|-35,-100,50|") == 0, "Signed Master values round-trip");
    expect(std::equal(live.begin() + 12, live.end(), original.begin() + 12), "Master leaves six ranges untouched");
    const auto master = live;
    replace_hue_saturation(live, 1, {15, {}, -20, 320, 350, 10, 40});
    expect(hue_saturation_fields(live).find("|320,350,10,40,15,0,-20|") != std::string::npos,
           "Reds window and signed adjustments round-trip across zero");
    expect(std::equal(live.begin(), live.begin() + 12, master.begin()) &&
           std::equal(live.begin() + 40, live.end(), master.begin() + 40), "Reds edit only changes its record");
    const auto edited = live;
    replace_hue_saturation(live, 1, {15, {}, {}, 320, 350, 10, 40});
    expect(live == edited, "Identical Hue/Saturation edit preserves all bytes");
    expect_error([&] { replace_hue_saturation(live, 1, {90, {}, {}, 0, 200, 10, 30}); }, "Reject a window spanning a full turn");
    expect_error([&] { replace_hue_saturation(live, 0, {0, {}, {}, 320, 350, 10, 40}); }, "Reject a Master window");
    expect_error([&] { replace_hue_saturation(live, 6, {181}); }, "Reject unsupported hue rotation input");
    expect(live == edited, "Failed Hue/Saturation edit does not touch the payload");
    live.pop_back();
    expect_error([&] { hue_saturation_fields(live); }, "Reject unsupported Hue/Saturation payload size");
}
} // namespace

int main() {
    try {
        using namespace aex;
        test_curves();
        test_hue_saturation();
        const std::uint8_t padded[] = {255, 255, 0, 0, 128, 0, 255, 0, 99, 99, 99, 99,
                                        0, 0, 0, 255, 64, 3, 17, 201, 99, 99, 99, 99};
        const auto rgba = to_rgba8({padded, 2, 2, 12, PixelDepth::u8});
        expect(rgba.rgba == std::vector<std::uint8_t>({255, 0, 0, 255, 0, 255, 0, 128,
                                                       0, 0, 255, 0, 3, 17, 201, 64}),
               "8bpc ARGB, padding or straight alpha conversion");
        const std::uint16_t deep[] = {16384, 32768, 8192, 0, 65535, 65535, 0, 32768};
        expect(to_rgba8({deep, 2, 1, sizeof(deep), PixelDepth::ae_u16}).rgba ==
               std::vector<std::uint8_t>({255, 64, 0, 128, 255, 0, 255, 255}),
               "AE 16bpc normalization must use 32768");
        const float floats[] = {0.5f, 2.0f, -0.5f, 0.25f,
            std::numeric_limits<float>::quiet_NaN(), std::numeric_limits<float>::infinity(),
            -std::numeric_limits<float>::infinity(), 1.0f};
        expect(to_rgba8({floats, 2, 1, sizeof(floats), PixelDepth::f32}).rgba ==
               std::vector<std::uint8_t>({255, 0, 64, 128, 255, 0, 255, 0}),
               "Float clipping and nonfinite channels");
        expect_error([&] { to_rgba8({padded, 2, 2, 7, PixelDepth::u8}); }, "Reject short stride");
        expect_error([&] { to_rgba8({nullptr, 2, 2, 8, PixelDepth::u8}); }, "Reject null pixels");
        expect_error([&] { to_rgba8({padded, 2, 2, SIZE_MAX, PixelDepth::u8}); }, "Reject stride overflow");
        expect_error([&] { to_rgba8({padded, 2, 2, 12, static_cast<PixelDepth>(99)}); }, "Reject unknown depth");
        expect(base64({}).empty(), "Empty Base64");
        expect(base64({'f'}) == "Zg==", "Base64 1 byte");
        expect(base64({'f', 'o'}) == "Zm8=", "Base64 2 bytes");
        expect(base64({'f', 'o', 'o'}) == "Zm9v", "Base64 3 bytes");
        expect(base64({0xfb, 0xff, 0xff}) == "+///", "Base64 binary data");
        expect(json_string("\"\\\n\r\t\x01") == "\"\\\"\\\\\\n\\r\\t\\u0001\"", "Escape JSON characters");
        expect(sanitize_filename("A\\/:*?\"<>|;Z. ") == "A----------Z", "Forbidden filename characters");
        expect(sanitize_filename("con") == "_con", "Windows reserved name");
        expect(sanitize_filename("LPT1.txt") == "_LPT1.txt", "Reserved name with extension");
        expect(sanitize_filename("... ") == "Comp", "Empty sanitized name");
        expect(sanitize_filename(u8"한글 컴프") == u8"한글 컴프", "Preserve Unicode names");
        expect(format_timecode(132, 24, false) == "00-00-05-12", "Timecode at integer FPS");
        expect(format_timecode(-1, 24, false) == "-00-00-00-01", "Negative start time");
        expect(format_timecode(1800, 30000.0 / 1001.0, true) == "00-01-00-02", "29.97 drop frame at minute");
        expect(format_timecode(17982, 30000.0 / 1001.0, true) == "00-10-00-00", "29.97 drop frame at ten minutes");
        expect(format_timecode(107892, 30000.0 / 1001.0, true) == "01-00-00-00", "29.97 drop frame at hour");
        expect(format_timecode(3600, 60000.0 / 1001.0, true) == "00-01-00-04", "59.94 drop frame");
        expect_error([] { format_timecode(0, 0, false); }, "Reject invalid FPS");

        const auto root = std::filesystem::current_path() / "out" / "test-output";
        std::filesystem::create_directories(root);
        const auto unicode_dir = root / std::filesystem::u8path(u8"한글 폴더");
        std::filesystem::create_directories(unicode_dir);
        auto output = resolve_output_path(unicode_dir.u8string(), "Main:Comp", "00:00:05:12");
        expect(output.filename() == "Main-Comp_00-00-05-12.png", "Automatic safe filename");
        expect(output.is_absolute(), "Saved path must be absolute");
        expect(resolve_output_path((root / "test.PNG").u8string(), "unused", "unused").filename() == "test.PNG",
               "Preserve explicit filename");
        expect_error([&] { resolve_output_path((root / "missing").u8string(), "x", "y"); }, "Missing directory");
        expect_error([&] { resolve_output_path((root / "missing" / "test.png").u8string(), "x", "y"); }, "Missing parent");
        expect_error([&] { resolve_output_path((root / "test.jpg").u8string(), "x", "y"); }, "Reject non-PNG file");
        expect_error([&] { resolve_output_path("", "x", "y"); }, "Reject empty path");
        const auto dotted_dir = root / "existing.png";
        std::filesystem::create_directories(dotted_dir);
        expect(resolve_output_path(dotted_dir.u8string(), "comp", "00").parent_path() == dotted_dir,
               "Existing directories may contain a .png extension");

        bool requested_full = false;
        CaptureProvider provider = [&](bool full) {
            requested_full = full;
            return Capture{fixture(), u8"한글:Comp", "00-00-05-12"};
        };
        const auto png = encode_png(fixture());
        expect(png.size() > 33 && png[0] == 137 && png[1] == 'P', "PNG signature");
        expect(png[24] == 8 && png[25] == 6, "PNG must be 8bpc truecolor RGBA");
        const auto stored = store_current_comp_view(provider, unicode_dir.u8string(), true);
        expect(stored.success && stored.err.empty() && requested_full, "Store full mode and result schema");
        expect(std::filesystem::exists(std::filesystem::u8path(stored.path)), "Store to Unicode folder");
        write_file_atomically(root / "rgba.png", png);
        expect(get_current_comp_view(provider, false) == base64(png) && !requested_full, "Pure Base64 and preview flag");
        const auto failed = store_current_comp_view([](bool) -> Capture {
            throw std::runtime_error("No active composition");
        }, root.u8string(), false);
        expect(!failed.success && failed.path.empty() && failed.err == "No active composition", "Capture failure contract");
        const auto missing = store_current_comp_view(provider, (root / "does-not-exist").u8string(), false);
        expect(!missing.success && missing.path.empty() && missing.err == "Directory does not exist", "Path failure contract");
        expect_error([] { encode_png({1, 1, {0}}); }, "Reject mismatched image storage");

        const auto protected_file = root / "protected.png";
        write_file_atomically(protected_file, {'o', 'l', 'd'});
        expect(SetFileAttributesW(protected_file.c_str(), FILE_ATTRIBUTE_READONLY) != 0, "Mark test destination read-only");
        bool refused = false;
        try { write_file_atomically(protected_file, png); } catch (...) { refused = true; }
        SetFileAttributesW(protected_file.c_str(), FILE_ATTRIBUTE_NORMAL);
        expect(refused && std::filesystem::file_size(protected_file) == 3, "Failed replacement must preserve original file");
        for (int i = 0; i < 100; ++i) {
            expect(get_current_comp_view(provider, false).find("iVBORw0KGgo") == 0, "Repeated core encoding");
        }
        std::cout << "Core: " << checks << " checks passed\n";
        return 0;
    } catch (const std::exception& error) {
        std::cerr << "Core test failed: " << error.what() << '\n';
        return 1;
    }
}
