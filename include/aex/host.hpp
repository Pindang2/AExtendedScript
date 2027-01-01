#pragma once

#include "aex/core.hpp"
#include "aex/curves.hpp"
#include "aex/hue_saturation.hpp"
#include "aex/levels.hpp"
#include <optional>
#ifndef WIN32_LEAN_AND_MEAN
#define WIN32_LEAN_AND_MEAN
#endif
#ifndef NOMINMAX
#define NOMINMAX
#endif
#include <windows.h>
#pragma warning(push)
#pragma warning(disable: 4103) // SDK headers intentionally change packing.
#include <AEConfig.h>
#include <AE_GeneralPlug.h>
#pragma warning(pop)

namespace aex {
struct StartupStatus {
    std::string state;
    int attempts = 0;
    std::string err;
    std::string json() const;
};

void initialize_host(SPBasicSuite* basic, AEGP_PluginID plugin_id, std::string startup_script);
void shutdown_host() noexcept;
bool host_ready() noexcept;
StartupStatus startup_status();
Capture capture_current_comp(bool full);

enum class TimelineDisplay { layer_names, blend_modes };
A_long most_recent_comp_id();
AEGP_LayerIDVal layer_id_at_index(A_long comp_id, A_long one_based_index);
bool timeline_display(A_long item_id, TimelineDisplay setting, std::optional<bool> shown = std::nullopt);

std::string inspect_effect_parameter(A_long comp_id, AEGP_LayerIDVal layer_id, AEGP_EffectIndex effect_index,
                                     const std::string& effect_match_name, const std::string& param_match_name);

struct GradientPathSegment {
    A_long index; // One-based index for indexed parents, ignored for named parents.
    std::string match_name;
};
std::string probe_gradient(A_long comp_id, AEGP_LayerIDVal layer_id,
                           const std::vector<GradientPathSegment>& path, std::optional<A_Time> time);

struct CustomValueSample {
    A_Time time{};
    A_long param_index = 0;
    A_long key_count = 0;
    PF_ParamType param_type{};
    std::vector<std::uint8_t> bytes;
    std::string wire_result() const;
};

CustomValueSample inspect_custom_value(A_long comp_id, AEGP_LayerIDVal layer_id, AEGP_EffectIndex effect_index,
                                      const std::string& effect_match_name, const std::string& param_match_name,
                                      std::optional<A_Time> time);

enum class CustomValueOperation { sample, read_key, edit_static, add_key, edit_key, edit_at_time, upsert_key };
struct CustomValueRequest {
    CustomValueOperation operation;
    std::optional<A_Time> time;
    A_long key_index = 0; // One-based at the JSX boundary.
};
template <typename Edit, std::size_t N>
using CustomValueEdits = std::array<std::optional<Edit>, N>;

std::string access_curves(A_long comp_id, AEGP_LayerIDVal layer_id, AEGP_EffectIndex effect_index,
                          const CustomValueRequest& request, const CustomValueEdits<CurvePoints, 5>& edits);
std::string access_levels(A_long comp_id, AEGP_LayerIDVal layer_id, AEGP_EffectIndex effect_index,
                          const CustomValueRequest& request, const CustomValueEdits<LevelChanges, 5>& edits);
std::string access_hue_saturation(A_long comp_id, AEGP_LayerIDVal layer_id, AEGP_EffectIndex effect_index,
                                  const CustomValueRequest& request,
                                  const CustomValueEdits<HueSaturationChanges, 7>& edits);
} // namespace aex
