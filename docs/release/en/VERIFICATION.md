# 0.9.1 verification

[Languages](../README.md)

Before packaging, F0–F5 were tested on Windows 11 26H2 x64 build 26300.9974, After Effects 26.5x89, English UI en_US and ExtendScript main. This Release x64 binary uses the CC 2022 SDK and Visual Studio 2026 MSVC v145.

| File | SHA-256 |
| --- | --- |
| `AExtendedScript.aex` | `9A22C380B2A38BE63B023CF7090DD6383299940DF66995397D754B30E041D615` |

## 0.9.1 package verification

The single `AExtendedScript.aex` extracted from the Windows ZIP registered `appx 0.9.1` on the first Idle Hook attempt, without a Startup JSX. The capture, command and timeline regressions passed 14, 27 and 6 checks respectively, including 16 independent PNG comparisons. The six packaged examples passed twice.

The Gradient Undo fixture passed 10 steps and 10 RGBA frame comparisons in AE. It verified the default group, a caller-owned group containing Fill, Stroke and opacity edits, and the standalone `Apply Animation Preset` Undo entry. The build passed 161 core and 968 mock AEGP checks, as well as embedded JSX, ABI, startup and PNG checks.

## 0.9.0 baseline from the extracted Windows ZIP

The F2 fixture passed 15 checks of ordinary properties, the eight Expression Controls, Dropdown items and mask references. F3 passed 37 host steps and 42 render comparisons of the registered Curves, Levels and Hue/Saturation records.

F4 read live key metadata and saved Stop values for five gradient targets. F5 passed 31 host steps and 34 RGBA comparisons for Shape Fill and Stroke. It checked target isolation, static writes, key insertion and editing, Undo/Redo and byte-identical saved Stop XML after reopening.

On 2026-11-30 the single `AExtendedScript.aex` registered `appx 0.9.0` in `main` with no AExtendedScript Startup JSX. The Idle Hook reported `ready` on its second attempt.

| Area | Result on AE 26.5x89, en_US |
| --- | --- |
| Capture | 14 host checks and 16 PNG comparisons, including 8/16/32bpc, full and downsampled renders, straight alpha, a 4K scene, non-ASCII paths and replacement. |
| Commands and timeline | 27 command and 6 composition checks. |
| Property Manager | 15 checks of ordinary properties, all eight Expression Controls, Dropdown items and mask references. Layer Control was verified for static references. |
| Custom Values | 37 host steps and 42 RGBA comparisons for Curves, Levels and Hue/Saturation, including Undo/Redo and save/reopen. |
| Shape Gradient Fill and Stroke | 31 host steps and 34 RGBA comparisons. Checked selected Colors isolation, saved Stop values, edit history and reopen. |
| Packaged guides | `AExtendedScript-VerifyExamples.jsx` passed 6/6 twice. Each run created a new composition and 96×48 RGBA PNG. The blue background and red swatch pixels were verified independently. |

The build passed 161 core and 968 mock AEGP checks, embedded startup, ABI, command catalog and PNG checks. The archives include SHA-256 manifests and the standalone English skill. The support matrix records the verified host and operation scope.

[Support matrix](SUPPORT.md) · [Property Manager](PROPERTY-MANAGER.md) · [Install and verify](README.md)
