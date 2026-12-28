# AExtendedScript developer guide

[Languages](../README.md)

This guide covers integrating AExtendedScript 0.9.1 into After Effects `.jsx` scripts, ScriptUI panels, and tools that execute ExtendScript in the AE host. [Installation](README.md#installation) · [API reference](API.md) · [Examples](EXAMPLES.md)
[Property Manager and Shape Gradients](PROPERTY-MANAGER.md)

## Runtime initialization

After `AExtendedScript.aex` loads and AE makes scripting available, the plug-in registers the global `appx` in the default ExtendScript engine, `main`. Check for the methods your tool needs at its entry point. Record the `appx.version` string for diagnostics. Individual APIs enforce their host and call prerequisites. The reference environment is desktop AE `26.5x89`, English UI `en_US`, and Windows 11 26H2 x64. For integrations involving expressions or a separate engine, route calls through a supported AE host JSX entry point. [Support matrix](SUPPORT.md) · [Adobe's script execution guide](https://helpx.adobe.com/after-effects/desktop/automate-in-after-effects/automate-animation/scripts.html)

The functions below can share a single `.jsx` file. Pass live AE objects and paths from the caller. Use ES3 features such as `var`, function declarations, and ordinary loops. If you depend on `JSON`, verify that your target runtime provides it or supply a compatible path. [Adobe's ExtendScript migration guide](https://developer.adobe.com/uxp/migration-center/uxp-for-extendscript-devs/)

```jsx
function requireAex() {
    if (typeof appx !== "object" || !appx) {
        throw new Error("Install AExtendedScript.aex and restart After Effects.");
    }
    return appx;
}
```

`appx.init([binaryPath])` optionally reconnects the bridge from an already registered namespace. A normal installation initializes automatically. Record `app.version`, `app.isoLanguage`, `$.engineName`, and `appx.version` when diagnosing problems. Use `typeof appx` to check whether registration has happened. If registration fails, read `getStartupStatus()` from the exact installed binary. [Installation verification and diagnostics](README.md#verify-installation)

## Choose an API

| Task | API |
| --- | --- |
| Layer position, opacity, or ordinary numeric effect values | Standard ExtendScript `Property` API |
| Current frame of the active composition | `appx.getCurrentCompView([full])` or `appx.storeCurrentCompView(path[, full])` |
| Registered menu commands | `appx.appCommand.search(query)` and `run(alias)` |
| Recent compositions and timeline columns | `appx.comp` |
| Inspect the layout of a live Custom Value | `appx.effectManager.inspect(property[, time])` |
| Edit Curves, Levels, or Hue/Saturation | Effect-specific methods under `appx.effectManager` |

### Capture and file paths

Capture is synchronous. For previews, pass `false` to use the composition's downsample factor. For a full-resolution PNG, pass `true`. Large frames and repeated calls can occupy the AE UI. The output uses straight-alpha RGBA8. `getCurrentCompView` returns the PNG Base64 payload without a prefix. [Capture contract](API.md#frame-capture)

This function activates the requested composition and restores its CTI. Its viewer stays open. Pass a new PNG filename in an existing directory as `outputPath`.

```jsx
function capturePng(comp, seconds, outputPath) {
    var aex = requireAex();
    var project = app.project;
    if (!project || !(comp instanceof CompItem) || !isValid(comp) ||
        project.itemByID(comp.id) !== comp) {
        throw new Error("Choose a composition in the current project.");
    }
    if (typeof seconds !== "number" || !isFinite(seconds) || seconds < 0 || seconds >= comp.duration) {
        throw new Error("Choose a time inside the composition.");
    }
    if (typeof aex.storeCurrentCompView !== "function" || typeof outputPath !== "string" ||
        !/\.png$/i.test(outputPath)) {
        throw new Error("This operation requires the capture API and a PNG file path.");
    }
    var file = new File(outputPath);
    if (!file.parent.exists || file.exists) {
        throw new Error("Choose a new PNG path in an existing folder.");
    }
    var oldTime = comp.time;
    var viewer = comp.openInViewer();
    if (!viewer) { throw new Error("Cannot open the composition viewer."); }
    viewer.setActive();
    try {
        comp.time = seconds;
        var saved = aex.storeCurrentCompView(file.fsName, true);
        if (!saved.success) { throw new Error(saved.err); }
        return saved.path;
    } finally {
        comp.time = oldTime;
    }
}
```

A successful call to the library's save API replaces any file at the destination. The example checks for an existing file before calling it. A save failure returns `{success:false, path:"", err}`. A Base64 capture failure throws.

### Menu commands and timeline columns

Use the exact catalog alias. Set the required Composition viewer focus, Render Queue state, and selection when calling the command. `search` returns `available` and `blockedBy` for the current state. A `status: "dispatched"` result from `run` confirms dispatch to AE. Verify the actual result separately, such as the type and number of layers after creating a Shape layer. Search by English display name or alias. [22 commands and their prerequisites](COMMANDS.md)

`appx.comp.getMostRecentlyUsed()` returns a `CompItem` or `null`. Use it to locate the last composition the user worked with. `getShowLayerNames(comp)` returns `false` for Source Name. `getShowBlendModes(comp)` returns `false` when the Mode column is hidden. A getter can open the target timeline. On the tested host, display changes created no Undo entries. Record the original Boolean values if your tool must restore them after a temporary change. [Composition API](API.md#composition-and-timeline)

### Effect instances and stored keys

AE's `property(index)` starts at 1. When a layer has multiple instances of the same effect, check both the index selected by the caller and the Match Name. The Inspector's `effectIndex` is a zero-based diagnostic field and its `paramIndex` is an SDK index. Resolve the target again after adding, removing, or reordering effects or replacing the project. Pass a live `Property` from the current project. [Effect and property Match Names](SUPPORT.md)

The following function changes RGB Gamma on an existing Levels key. It checks the key's time, key count, and Gamma against the result read back by the library. `effectIndex` is the one-based index in the layer's `ADBE Effect Parade`.

```jsx
function editLevelsGammaAtKey(layer, effectIndex, keyIndex, gamma) {
    var aex = requireAex();
    if (!aex.effectManager || !aex.effectManager.levels ||
        typeof aex.effectManager.levels.setKeyValues !== "function") {
        throw new Error("Levels key editing requires AExtendedScript 0.7.0 or later.");
    }
    var effects = layer.property("ADBE Effect Parade");
    var effect = effects && effects.property(effectIndex);
    if (!effect || effect.matchName !== "ADBE Easy Levels2") {
        throw new Error("Choose the intended Levels effect instance.");
    }
    var property = effect.property("ADBE Easy Levels2-0002");
    var levels = aex.effectManager.levels;
    var original = levels.getKey(property, keyIndex);
    var edited = levels.setKeyValues(property, keyIndex, "rgb", {gamma: gamma});
    if (edited.keyIndex !== keyIndex || edited.keyCount !== original.keyCount ||
        edited.time !== original.time || Math.abs(edited.channels.rgb.gamma - gamma) > 0.000001) {
        throw new Error("The keyframe readback differs from the requested edit.");
    }
    return edited;
}
```

| Intent | Method and behavior |
| --- | --- |
| Read the evaluated value at a time | `get(property[, time])` reads the pre-expression value. Curves may have no point layout between keys. |
| Read a stored key | `getKey(property, index)` takes a one-based index and reads the stored key independently of the CTI. |
| Edit a static value | `setPoints` or `setValues` requires a time-invariant property. |
| Create a key | `addKey` takes composition-local seconds. Use the returned `keyIndex` for follow-up calls. |
| Edit an existing key | `setKeyPoints` or `setKeyValues` preserves the key's time and interpolation. |

Explicit times are rounded to 10 µs. `addKey` throws `KEY_ALREADY_EXISTS` when a key is within 5 µs of the requested time after rounding. Resolve the stored key when the caller intends to update it. The initial value for a new key comes from the static value or the preceding stored key. When inserting before the earliest key, that key provides the initial value. Curves replaces the selected channel's full point list. Levels and Hue/Saturation update only the fields you pass. Preserve cyclic boundary order for Hue/Saturation, as in `[315, 345, 15, 45]` across 0°. [Arguments and result schema](API.md#custom-value)

## Error handling and integration checks

| Result | Caller action |
| --- | --- |
| `UNSUPPORTED_BUILD`, `UNSUPPORTED_LANGUAGE`, `UNSUPPORTED_EFFECT_BUILD` | Record the AE build, UI language, and effect version. Check the support matrix for the affected feature. |
| `COMP_NOT_FOUND`, `PROPERTY_NOT_FOUND` | Resolve the target again from the current project. |
| `PRECONDITION_FAILED` | Check the relevant Render Queue, viewer, selection, lock, expression, and key count requirements. |
| `UNSUPPORTED_LAYOUT` | Inspect `layout`, `byteLength`, and `prefixHex`. For a stored Curves key, try `getKey`. |
| `WRITE_NOT_CONFIRMED` or an exception during a write | Read the current value and key count before choosing a recovery action. A write may already have taken effect. |

A write that changes a Custom Value creates one Undo step. Writing the same value creates no entry. In a multi-call operation, successful edits can remain after a later call fails. Preflight inputs and record which changes were confirmed. In AE, check before and after values, the render when relevant, and representative Undo/Redo and save/reopen cases. The packaged verifier runs six guide examples in a generated scene. [Run the documentation examples](README.md#run-the-documentation-examples) · [Release verification](VERIFICATION.md) · [LLM agent guide](LLM-AGENTS.md)
