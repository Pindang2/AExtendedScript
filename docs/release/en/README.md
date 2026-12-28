# AExtendedScript 0.9.1

[Languages](../README.md)

A Windows x64 plug-in for After Effects. Use `appx` from ExtendScript to capture the current frame, dispatch verified menu commands, work with composition timelines, and edit Curves, Levels, and Hue/Saturation values and keys.
Use Property Manager for typed values, keys, expressions, Dropdown menus and verified Custom Value records. Shape Gradient Fill and Stroke can be written through an explicit preset call. [Property Manager and Shape Gradients](PROPERTY-MANAGER.md)
In 0.9.1, Shape Gradient preset writes can use the caller's Undo group. Pass `undoGroup: false` when an agent or script already manages Undo.

## Installation

1. Quit After Effects.
2. Extract the ZIP and copy `AExtendedScript.aex` to the path below. For a different AE installation, locate `Plug-ins` under the `Support Files` directory containing `AfterFX.exe`.

   ```text
   C:\Program Files\Adobe\Adobe After Effects 2026\Support Files\Plug-ins\AExtendedScript\AExtendedScript.aex
   ```

3. Restart After Effects. The embedded JSX registers `appx` automatically in the default AE ExtendScript engine, `main`.

If the existing copy is at `Plug-ins\AExtendedScript.aex`, replace it there. Keep a single installed copy. If you installed `Scripts\Startup\AExtendedScript.jsx` with 0.1.x, move it out of the Startup folder before upgrading.

The reference host is After Effects 2026 `26.5x89` with English UI `en_US` on Windows x64. The plug-in uses the Microsoft Visual C++ v14 x64 Redistributable. [Microsoft downloads](https://learn.microsoft.com/en-us/cpp/windows/latest-supported-vc-redist/) · [Support matrix](SUPPORT.md)

## Verify installation

Save the code below to a UTF-8 `.jsx` file and run it using **File → Scripts → Run Script File**. A working installation displays `0.9.1`.

```jsx
alert(typeof appx === "object" ? appx.version : "appx unavailable");
```

| Symptom | What to check |
| --- | --- |
| `appx unavailable` | Plug-in location, duplicate copies, AE restart, the x64 C++ runtime, and the default `main` engine |
| `No active composition` on capture | Open and activate the Composition viewer |
| `UNSUPPORTED_BUILD` or `UNSUPPORTED_LANGUAGE` | Compare the AE build and UI language to the support matrix |
| `PRECONDITION_FAILED` | Command focus and selection, target locks, keyframes and expressions, and Render Queue state |

To inspect startup directly, open the exact installed path with `var lib = new ExternalObject("lib:C:/path/AExtendedScript.aex");`, then run `alert(lib.getStartupStatus()); lib.unload();`. A working installation reports `ready`. Record the path and AE build for reproducible diagnostics.

## Run the documentation examples

Extract the ZIP and choose `AExtendedScript-VerifyExamples.jsx` via **File → Scripts → Run Script File**. The verifier creates a test composition and adds the effects, runs six guide examples, and displays PASS or FAIL for each example and the PNG path.

The project retains a composition named `AEX Example Verification …` so you can inspect its keys. Each run writes a new PNG in the Windows temporary directory. Run the optional JSX directly from the extracted ZIP.

## Agent skill

The Windows ZIP includes the English `skills/aextendedscript/` skill directory. Its `SKILL.md` indexes the `references/` API dictionary and the `scripts/` examples. Use the entry for your operation to find the required inputs, live AE state to check, and any JSX helper to include. [LLM agent guide](LLM-AGENTS.md)

## Verify files

Compare `Get-FileHash .\AExtendedScript.aex -Algorithm SHA256` to the entry in `SHA256SUMS.txt`. This build is distributed without an Authenticode signature. To uninstall it, quit AE and move the installed `AExtendedScript.aex` out of Plug-ins.

[Examples](EXAMPLES.md) · [API reference](API.md) · [Developer guide](DEVELOPER.md) · [Command catalog](COMMANDS.md) · [AE verification](VERIFICATION.md) · [Licenses](THIRD-PARTY.md)
