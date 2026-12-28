#include "aex/bootstrap.hpp"
#include "aex/core.hpp"
#include "aex/resources.h"

#ifdef _WIN32
#define WIN32_LEAN_AND_MEAN
#define NOMINMAX
#include <windows.h>
#else
#include <dlfcn.h>
#include <fstream>
#include <iterator>
#endif

#include <stdexcept>

namespace aex {
namespace {
int module_anchor;

std::string script_string(const std::string& value) {
    auto quoted = json_string(value);
    // JSON permits these characters, but ES3 string literals do not.
    for (const auto& separator : {std::string("\xe2\x80\xa8"), std::string("\xe2\x80\xa9")}) {
        std::size_t position = 0;
        while ((position = quoted.find(separator, position)) != std::string::npos) {
            quoted.replace(position, 3, separator.back() == '\xa8' ? "\\u2028" : "\\u2029");
            position += 6;
        }
    }
    return quoted;
}

#ifdef _WIN32
std::string read_script(HMODULE module, int id) {
    const auto resource = FindResourceW(module, MAKEINTRESOURCEW(id), RT_RCDATA);
    if (!resource) throw std::runtime_error("Embedded JSX resource is missing: " + std::to_string(id));
    const auto size = SizeofResource(module, resource);
    const auto loaded = LoadResource(module, resource);
    const auto* source = loaded ? static_cast<const char*>(LockResource(loaded)) : nullptr;
    if (!source || !size) throw std::runtime_error("Cannot read embedded JSX resource: " + std::to_string(id));
    return std::string(source, size);
}
#else
std::string read_script(const std::filesystem::path& path) {
    std::ifstream input(path, std::ios::binary);
    if (!input) throw std::runtime_error("Missing packaged JSX: " + path.filename().string());
    std::string source((std::istreambuf_iterator<char>(input)), std::istreambuf_iterator<char>());
    if (source.empty() || input.bad() || source.find('\0') != std::string::npos)
        throw std::runtime_error("Invalid packaged JSX: " + path.filename().string());
    return source;
}
#endif
} // namespace

std::string make_startup_script(const std::string& wrapper_source, const std::string& binary_path) {
    if (wrapper_source.empty() || binary_path.empty()) throw std::runtime_error("Missing embedded bootstrap data");
    return "(function () {\nvar __aexEmbeddedBinaryPath = " + script_string(binary_path) +
        ";\nvar previousAppx = $.global.appx;\ntry {\n" + wrapper_source +
        "\nif (!$.global.appx || typeof $.global.appx.getCurrentCompView !== 'function' || "
        "typeof $.global.appx.storeCurrentCompView !== 'function' || !$.global.appx.appCommand || "
        "typeof $.global.appx.appCommand.search !== 'function' || typeof $.global.appx.appCommand.run !== 'function') { "
        "throw new Error('AExtendedScript namespace registration failed'); }\n"
        "if (!$.global.appx.comp || typeof $.global.appx.comp.getMostRecentlyUsed !== 'function' || "
        "typeof $.global.appx.comp.setShowBlendModes !== 'function') { "
        "throw new Error('AExtendedScript composition API registration failed'); }\n"
        "if (!$.global.appx.effectManager || typeof $.global.appx.effectManager.inspect !== 'function' || "
        "!$.global.appx.effectManager.curves || typeof $.global.appx.effectManager.curves.setKeyPoints !== 'function' || "
        "!$.global.appx.effectManager.levels || typeof $.global.appx.effectManager.levels.setKeyValues !== 'function' || "
        "!$.global.appx.effectManager.hueSaturation || "
        "typeof $.global.appx.effectManager.hueSaturation.setKeyValues !== 'function') { "
        "throw new Error('AExtendedScript Custom Value API registration failed'); }\n"
        "if (!$.global.appx.propertyManager || typeof $.global.appx.propertyManager.describe !== 'function' || "
        "typeof $.global.appx.propertyManager.getValue !== 'function' || "
        "typeof $.global.appx.propertyManager.encode !== 'function' || "
        "typeof $.global.appx.propertyManager.decode !== 'function' || "
        "typeof $.global.appx.propertyManager.setValueAtTime !== 'function' || "
        "typeof $.global.appx.propertyManager.setExpression !== 'function' || "
        "typeof $.global.appx.propertyManager.apply !== 'function' || "
        "typeof $.global.appx.propertyManager.probeGradient !== 'function' || "
        "typeof $.global.appx.propertyManager.applyGradientPreset !== 'function' || "
        "typeof $.global.appx.propertyManager.setMenuItems !== 'function') { "
        "throw new Error('AExtendedScript Property API registration failed'); }\n"
        "$.global.appx.init(__aexEmbeddedBinaryPath);\nreturn " + script_string(startup_ready_token) +
        ";\n} catch (error) { $.global.appx = previousAppx; throw error; }\n}());\n";
}

std::string load_embedded_startup_script() {
#ifdef _WIN32
    HMODULE module = nullptr;
    if (!GetModuleHandleExW(GET_MODULE_HANDLE_EX_FLAG_FROM_ADDRESS | GET_MODULE_HANDLE_EX_FLAG_UNCHANGED_REFCOUNT,
                           reinterpret_cast<LPCWSTR>(&module_anchor), &module))
        throw std::runtime_error("Cannot locate the loaded AExtendedScript module");
    const auto source = read_script(module, AEX_APP_COMMAND_RESOURCE_ID) + "\n" +
        read_script(module, AEX_WRAPPER_RESOURCE_ID);
    std::wstring path(32768, L'\0');
    const auto count = GetModuleFileNameW(module, path.data(), static_cast<DWORD>(path.size()));
    if (!count || count >= path.size()) throw std::runtime_error("Cannot resolve the loaded plugin path");
    path.resize(count);
    return make_startup_script(source, std::filesystem::path(path).u8string());
#else
    Dl_info image{};
    if (!dladdr(&module_anchor, &image) || !image.dli_fname)
        throw std::runtime_error("Cannot locate the loaded AExtendedScript module");
    const auto executable = std::filesystem::canonical(std::filesystem::u8path(image.dli_fname));
    const auto contents = executable.parent_path().parent_path();
    const auto bundle = contents.parent_path();
    if (executable.parent_path().filename() != "MacOS" || contents.filename() != "Contents" ||
        bundle.extension() != ".plugin")
        throw std::runtime_error("AExtendedScript was not loaded from a macOS plug-in bundle");
    const auto resources = contents / "Resources";
    const auto commands = read_script(resources / "AppCommand.jsx");
    const auto wrapper = read_script(resources / "AExtendedScript.jsx");
    return make_startup_script(commands + "\n" + wrapper, bundle.u8string());
#endif
}
} // namespace aex
