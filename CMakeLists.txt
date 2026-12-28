cmake_minimum_required(VERSION 3.24)

# Xcode may otherwise target a newer macOS than the one running AE.
set(CMAKE_OSX_ARCHITECTURES arm64 CACHE STRING "macOS architectures")
set(CMAKE_OSX_DEPLOYMENT_TARGET 15.0 CACHE STRING "Minimum macOS deployment target")
project(AExtendedScript VERSION 0.9.1 LANGUAGES CXX)
if(NOT CMAKE_SYSTEM_NAME STREQUAL "Darwin" OR NOT CMAKE_OSX_ARCHITECTURES STREQUAL "arm64")
    message(FATAL_ERROR "This target is for macOS arm64; use build/AExtendedScript.vcxproj on Windows.")
endif()

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)
set(AE_SDK_EXAMPLES "" CACHE PATH "Path to Adobe After Effects SDK Examples")
if(NOT EXISTS "${AE_SDK_EXAMPLES}/Headers/AE_GeneralPlug.h" OR
   NOT EXISTS "${AE_SDK_EXAMPLES}/Resources/AE_General.r")
    message(FATAL_ERROR "Set AE_SDK_EXAMPLES to an external Adobe AE SDK Examples directory.")
endif()
find_package(ZLIB REQUIRED)
find_program(XCRUN xcrun REQUIRED)
find_program(CODESIGN codesign REQUIRED)
find_package(Threads REQUIRED)

add_library(aex_core STATIC src/core.cpp src/curves.cpp src/levels.cpp src/hue_saturation.cpp src/macos_image.cpp)
set_target_properties(aex_core PROPERTIES POSITION_INDEPENDENT_CODE ON CXX_VISIBILITY_PRESET hidden
                      VISIBILITY_INLINES_HIDDEN ON)
target_include_directories(aex_core PUBLIC include)
target_link_libraries(aex_core PRIVATE ZLIB::ZLIB)

add_library(aex_host STATIC src/ae_host.cpp src/bootstrap.cpp)
set_target_properties(aex_host PROPERTIES POSITION_INDEPENDENT_CODE ON CXX_VISIBILITY_PRESET hidden
                      VISIBILITY_INLINES_HIDDEN ON)
target_include_directories(aex_host SYSTEM PUBLIC "${AE_SDK_EXAMPLES}/Headers" "${AE_SDK_EXAMPLES}/Headers/SP")
target_link_libraries(aex_host PUBLIC aex_core PRIVATE Threads::Threads)

set(pipl_source "${CMAKE_CURRENT_SOURCE_DIR}/resources/AExtendedScript_PiPL.r")
set(pipl_binary "${CMAKE_CURRENT_BINARY_DIR}/AExtendedScript.rsrc")
add_custom_command(OUTPUT "${pipl_binary}"
    COMMAND "${XCRUN}" --sdk macosx Rez -arch arm64 -useDF
            -d __MACH__ -i "${AE_SDK_EXAMPLES}/Headers" -i "${AE_SDK_EXAMPLES}/Resources"
            -o "${pipl_binary}" "${pipl_source}"
    DEPENDS "${pipl_source}" "${AE_SDK_EXAMPLES}/Headers/AEConfig.h"
            "${AE_SDK_EXAMPLES}/Resources/AE_General.r"
    VERBATIM)
set(bundle_resources "${pipl_binary}" "${CMAKE_CURRENT_SOURCE_DIR}/scripts/AppCommand.jsx"
                     "${CMAKE_CURRENT_SOURCE_DIR}/scripts/AExtendedScript.jsx")
set(pkginfo "${CMAKE_CURRENT_BINARY_DIR}/PkgInfo")
file(GENERATE OUTPUT "${pkginfo}" CONTENT "AEgxFXTC")
add_custom_target(aex_pipl DEPENDS "${pipl_binary}")

add_library(AExtendedScript MODULE src/plugin.cpp)
add_dependencies(AExtendedScript aex_pipl)
set_target_properties(AExtendedScript PROPERTIES BUNDLE TRUE BUNDLE_EXTENSION plugin
                      CXX_VISIBILITY_PRESET hidden VISIBILITY_INLINES_HIDDEN ON
                      MACOSX_BUNDLE_INFO_PLIST "${CMAKE_CURRENT_SOURCE_DIR}/resources/macos/Info.plist")
target_link_libraries(AExtendedScript PRIVATE aex_host)
set_property(TARGET AExtendedScript APPEND PROPERTY LINK_DEPENDS
             "${CMAKE_CURRENT_SOURCE_DIR}/resources/macos/Info.plist" "${pkginfo}" ${bundle_resources})
add_custom_command(TARGET AExtendedScript POST_BUILD
    COMMAND "${CMAKE_COMMAND}" -E make_directory "$<TARGET_BUNDLE_DIR:AExtendedScript>/Contents/Resources"
    COMMAND "${CMAKE_COMMAND}" -E copy_if_different ${bundle_resources}
            "$<TARGET_BUNDLE_DIR:AExtendedScript>/Contents/Resources"
    COMMAND "${CMAKE_COMMAND}" -E copy_if_different "${pkginfo}" "$<TARGET_BUNDLE_DIR:AExtendedScript>/Contents/PkgInfo"
    COMMAND "${CODESIGN}" --force --sign - "$<TARGET_BUNDLE_DIR:AExtendedScript>"
    COMMAND "${CODESIGN}" --verify --strict "$<TARGET_BUNDLE_DIR:AExtendedScript>"
    VERBATIM)

include(CTest)
if(BUILD_TESTING)
    add_library(AexAbiProbe MODULE EXCLUDE_FROM_ALL tests/macos_external_object_probe.cpp)
    set_target_properties(AexAbiProbe PROPERTIES BUNDLE TRUE BUNDLE_EXTENSION bundle
                          CXX_VISIBILITY_PRESET hidden
                          MACOSX_BUNDLE_GUI_IDENTIFIER com.aextendedscript.abi-probe)
    add_custom_command(TARGET AexAbiProbe POST_BUILD
        COMMAND "${CODESIGN}" --force --sign - "$<TARGET_BUNDLE_DIR:AexAbiProbe>"
        COMMAND "${CMAKE_COMMAND}" -E copy_directory "$<TARGET_BUNDLE_DIR:AexAbiProbe>"
                "$<TARGET_BUNDLE_DIR:AexAbiProbe>/../AexAbiProbe.plugin"
        COMMAND "${CODESIGN}" --verify --strict "$<TARGET_BUNDLE_DIR:AexAbiProbe>/../AexAbiProbe.plugin"
        VERBATIM)
    add_executable(aex_core_tests tests/core_tests.cpp)
    target_link_libraries(aex_core_tests PRIVATE aex_core)
    add_executable(aex_host_tests tests/host_tests.cpp)
    target_link_libraries(aex_host_tests PRIVATE aex_host)
    add_test(NAME core COMMAND aex_core_tests)
    add_test(NAME mock_host COMMAND aex_host_tests "$<TARGET_BUNDLE_DIR:AExtendedScript>")
    set_tests_properties(core mock_host PROPERTIES WORKING_DIRECTORY "${CMAKE_CURRENT_SOURCE_DIR}")
endif()
