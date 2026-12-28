# AExtendedScript

[한국어](../ko/README.md)

A Windows x64 AEGP plug-in that extends After Effects JSX through the global `appx` namespace. It captures a composition's current frame, dispatches verified menu commands, works with recent compositions and timeline columns, and reads or edits supported Custom Values.

## Release 0.9.1

The Windows x64, MIT source and standalone English agent skill bundles are generated under `dist/public/0.9.1/`. [Installation](../release/en/README.md) · [Support matrix](../release/en/SUPPORT.md) · [API reference](../release/en/API.md) · [Usage examples](../release/en/EXAMPLES.md) · [Release verification](../release/en/VERIFICATION.md) · [Documentation languages](../release/README.md)

For ExtendScript integration, see the developer guide. For agent-assisted authoring, use the English AExtendedScript skill and the LLM agent guide. The Windows ZIP includes the skill and the runnable `AExtendedScript-VerifyExamples.jsx`. [Developer guide](../release/en/DEVELOPER.md) · [Agent skill](../../.agents/skills/aextendedscript/SKILL.md) · [LLM agent guide](../release/en/LLM-AGENTS.md)

| Introduced | Capability |
| --- | --- |
| 0.2.0 | Single-file install and automatic `appx` registration. [Capture API](../capture-api.md) |
| 0.3.0 | `appx.appCommand` searches and dispatches 22 commands verified on AE `26.5x89` with English UI. [Command API](../app-command-api.md) |
| 0.4.0 | `appx.comp` finds the most recently used composition and reads or toggles layer names and the Mode column. [Composition API](../comp-api.md) |
| 0.5.0 | `appx.effectManager.inspect(property[, time])` reads live Curves, Levels, and Hue/Saturation Custom Values. [Inspector](../custom-value-inspector.md) |
| 0.6.0 | `appx.effectManager.curves` edits point-mode static values and keys. [Curves API](../curves-api.md) |
| 0.7.0 | `appx.effectManager.levels` edits static values and keys across five channels. [Levels API](../levels-api.md) |
| 0.8.0 | `appx.effectManager.hueSaturation` edits static values and keys for Master and six color ranges. [Hue/Saturation API](../hue-saturation-api.md) |
| 0.9.0 | `appx.propertyManager` handles supported values, keys, expressions, Dropdown menus, typed samples, gradient diagnostics and Shape Gradient FFX writes. [Property Manager](../release/en/PROPERTY-MANAGER.md) |
| 0.9.1 | Shape Gradient FFX writes can use the caller's Undo group with `undoGroup: false`. [Gradient options](../release/en/PROPERTY-MANAGER.md#shape-gradient-colors) |

The first release's scope and acceptance checks are recorded in the project plan. [Development plan](../implementation-plan.md) · [Local copy of the Notion specification](../notion/AExtendScript.md)

## Usage

Start AE, activate a composition, and run the following ExtendScript.

```javascript
var preview = appx.getCurrentCompView();
var full = appx.getCurrentCompView(true);
var result = appx.storeCurrentCompView("D:/captures/", true);
if (!result.success) { alert(result.err); }
```

- `getCurrentCompView(full)` returns a Base64 string without a prefix for an RGBA8 PNG. It throws on failure.
- `storeCurrentCompView(path, full)` returns `{success, path, err}`.
- Omit `full` or pass `false` to render at the composition's downsample factor. Pass `true` for 1:1 resolution.
- Capture uses the CTI and straight alpha, and handles ARGB row stride and AE 8bpc, 16bpc (white at 32768), and float32 buffers.
- The path handling supports Korean names, sanitized automatic filenames, composition display start time, and 29.97/59.94 drop-frame timecode.

With the Composition viewer active, search for and run a catalog command.

```javascript
var commands = appx.appCommand;
var matches = commands.search("shape layer");
var result = commands.run("layer.newShape"); // result.status === "dispatched"
```

## Build

Use Windows x64, Visual Studio 2019 or later with **Desktop development with C++**, and the Windows SDK. Supply the parent directory of `Headers` from the After Effects C++ SDK. Development used the CC 2022 SDK and a local AE 25.6 SDK. The core automated tests use Node.js and Python 3 without additional packages. Some AE image comparison tests use Pillow. [Source build guide](../release/en/SOURCE.md)

```powershell
.\tools\build.ps1
# To use a different SDK:
.\tools\build.ps1 -AfterEffectsSDK 'B:\path\to\AfterEffectsSDK\Examples'
```

The default SDK directory is `..\_SDK\AfterEffectsSDK_CC2022\Examples`. In Visual Studio, use `Release | x64` in `AExtendedScript.sln`. Get Adobe SDK headers separately. The build generates PiPL resources without invoking PiPLtool.

Install the build output `dist/Release/AExtendedScript.aex`. Other build outputs are development and test tools. The Release build uses the MSVC DLL runtime and requires the corresponding Microsoft Visual C++ x64 Redistributable.

## Installation

1. Quit After Effects.
2. Copy `AExtendedScript.aex` to `Support Files/Plug-ins/AExtendedScript/`.
3. Start After Effects. The Idle Hook registers `appx` after scripting becomes available.

If a copy is already installed directly under Plug-ins, replace it at that location. The plug-in uses its loaded path, including the actual directory and filename. Keep one installed copy.

To use the install script, run the following in an elevated PowerShell session.

```powershell
.\tools\install.ps1 -SupportFilesPath 'C:\Program Files\Adobe\Adobe After Effects 2026\Support Files'
```

The installer copies the `.aex` and backs up the previous binary under `out/install-backups/`. Move any `Scripts/Startup/AExtendedScript.jsx` left over from 0.1.x out of the Startup folder.

## Automatic initialization and diagnosis

The plug-in bundles its JSX in an RCDATA resource. `EntryPointFunc` registers the host context and Idle Hook. The Idle Hook checks `AEGP_IsScriptingAvailable` and runs the embedded UTF-8 JSX through `AEGP_ExecuteScript`. The JSX opens the same `.aex` using `ExternalObject` and registers `appx` in `main`. Once ready, it waits for callers to request captures.

Startup makes up to three attempts and retains the error. If `appx` is missing, open the exact installed binary and inspect its diagnostic JSON.

```javascript
var bridge = new ExternalObject("lib:C:/path/to/installed/AExtendedScript.aex");
alert(bridge.getStartupStatus());
// {"state":"ready","attempts":1,"err":""}
bridge.unload();
```

States are `uninitialized`, `waiting`, `executing`, `ready`, and `failed`. Opening a different copy that AE has never loaded can report `uninitialized`. Integrations should invoke the supported `main` engine. Registration scoped to a separate `#targetengine` would require separate initialization. `scripts/AExtendedScript.jsx` and `scripts/AppCommand.jsx` are sources for the embedded resource.

## Paths and errors

- Create the output directory before calling capture. Existing directories and paths without an extension are treated as directories.
- For an explicit filename, use `.png` or `.PNG`. A successful save replaces the file at the destination.
- The automatic filename is `{CompName}_{HH-MM-SS-FF}.png`. Forbidden characters and control characters are replaced.
- On success, `path` is absolute and `err` is empty. On failure, `success` is `false`, `path` is empty, and `err` gives the reason.
- Catch errors from `getCurrentCompView` with `try/catch`. The wrapper handles engines without native `JSON`.

## Verification and limits

The earlier 0.2.0 startup and both capture methods were tested on AE `26.5x89` with the English UI and Windows 11 25H2 x64. The current verification covers the 0.9.1 build. [Release verification](../release/en/VERIFICATION.md) · [Development verification notes](../validation.md) · [Architecture](../architecture.md)

PNG output quantizes render values to 8 bits and clamps floats to `[0,1]`. HDR tone mapping, ICC profiles, and display and OCIO view transforms are outside the capture scope. Appearance in some color-managed projects, such as linear working spaces, requires further testing.

With `full=false`, AE can reuse a compatible render cache at the same downsample factor. A cache miss can require a synchronous render. Capture excludes viewer zoom, grids, exposure, and overlays. The published binary targets Windows x64.
