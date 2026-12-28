# LLM agent guide for AExtendedScript

[Languages](../README.md)

Use this reference when writing or reviewing After Effects ExtendScript `.jsx` with AExtendedScript **0.9.1**. The release was verified on desktop AE `26.5x89` for Windows x64, English UI `en_US`, and the default ExtendScript engine, `main`. Check the host and the relevant API's preflight result. [Support matrix](SUPPORT.md) · [API reference](API.md)
[Property Manager and Shape Gradients](PROPERTY-MANAGER.md)

## Authoring workflow

1. Resolve the requested operation, composition, layer, effect instance, time, channel, and value as applicable. For file output, identify the path and the user's intent for any existing file.
2. Check `app.version`, `app.isoLanguage`, and `$.engineName`. Guard `appx` and the required methods at the JSX entry point. If `appx` is missing, check installation, startup timing, and the engine. [Verify installation](README.md#verify-installation)
3. Use standard JSX for ordinary numeric, text, and layer properties. Use the table below for capture, verified menu commands, timeline display, and supported Custom Values.
4. Author ES3 code with `var`, `function`, ordinary loops, `try/catch/finally`, and the AE `File` and `Folder` objects. Verify that `JSON` exists in the target runtime if your script needs it, or supply a compatible path. [Adobe's ExtendScript migration guide](https://developer.adobe.com/uxp/migration-center/uxp-for-extendscript-devs/)
5. Resolve targets in the current project. When the same effect appears more than once, identify the intended instance from the user's selection or explicit reference. Retrieve the live `Property` again after changing the effect list or replacing the project.
6. Verify both the returned result and relevant AE state. Report which edits were confirmed and which step failed. [Integration checks](DEVELOPER.md#error-handling-and-integration-checks)

## API routing

| Intent | Call or result |
| --- | --- |
| Get a PNG as Base64 | `appx.getCurrentCompView([full])` returns a string without a prefix, or throws. |
| Save a PNG | `appx.storeCurrentCompView(path[, full])` returns `{success, path, err}`. Check `success`. The parent directory must exist and a successful write replaces the file at that path. |
| Find or run a menu command | Use `appx.appCommand.search(query)` with an English name or alias and `appx.appCommand.run(alias)` with the exact case-sensitive alias. [Command catalog](COMMANDS.md) |
| Find the recent composition | `appx.comp.getMostRecentlyUsed()` returns a `CompItem` or `null`. |
| Read or change timeline columns | Use `getShowLayerNames(comp)`, `setShowLayerNames(comp, show)`, `getShowBlendModes(comp)`, or `setShowBlendModes(comp, show)` under `appx.comp`. |
| Inspect a live Custom Value | `appx.effectManager.inspect(property[, time])` returns `base64` as a diagnostic copy of live bytes. If `layout` is `null`, check whether the effect-specific API can decode the value. |

`full` is a Boolean. `false` uses the composition's downsample factor and `true` requests 1:1. Capture always uses the active composition's CTI. To capture a specified composition and time, activate its viewer, set its CTI, and restore the old time in `finally`. Menu commands require focus in the Composition viewer and the applicable selection.

## Custom Value edits

Resolve the effect instance in `layer.property("ADBE Effect Parade")` using its index and Match Name. Pass the live property object inside that effect.

| API under `appx.effectManager` | Effect Match Name | Property Match Name | Target and values |
| --- | --- | --- | --- |
| `curves` | `ADBE CurvesCustom` | `ADBE CurvesCustom-0001` | `rgb/red/green/blue/alpha`. 2–16 integer `[x,y]` points from 0 through 255 with strictly increasing X coordinates. |
| `levels` | `ADBE Easy Levels2` | `ADBE Easy Levels2-0002` | Same channel keys. `inputBlack/inputWhite/outputBlack/outputWhite` use 0 for black and 1 for reference white. `gamma` is 0–5. |
| `hueSaturation` | `ADBE HUE SATURATION` | `ADBE HUE SATURATION-0003` | `master/reds/yellows/greens/cyans/blues/magentas`. Integer `hue` from −180° through 180° and integer `saturation/lightness` from −100 through 100. A color range's `window` takes four integer angles from 0° through 359°. |

- Read evaluated values with `get(property[, time])` and stored keys with `getKey(property, index)`. Key indices are one-based. If an interpolated Curves value lacks a point layout, use `getKey` for a stored key or the Inspector for the sample's raw bytes.
- Edit static values with `setPoints(property, channel, points)` for Curves or `setValues(property, group, values)` for Levels and Hue/Saturation. The target must have no keys or enabled expression.
- Create a key with `addKey(property, time, channelOrGroup, pointsOrValues)`. Pass composition-local **seconds** from 0 up to the duration, excluding the end. Time is rounded to 10 µs. An existing key within 5 µs produces `KEY_ALREADY_EXISTS`. Use the returned `keyIndex` for follow-up calls.
- Edit an existing key with `setKeyPoints(property, index, channel, points)` for Curves or `setKeyValues(property, index, group, values)` for the other effects. Look up the actual stored index for an edit at a known time. Key time, interpolation, and the other keys are preserved.
- Curves accepts the full point list for one channel. For Levels and Hue/Saturation, pass only the fields you intend to change. Keep Hue/Saturation's cyclic boundary order, such as `[315,345,15,45]`. With Colorize enabled, the regular H/S/L settings are stored and Colorize controls the rendered result.

Read decoded Curves and Levels values under `channels` and Hue/Saturation values under `master` or `ranges`. `keyCount` counts all keys. `keyIndex` is numeric for stored keys and `null` for evaluated or static results. Use the effect-specific API for writes. [Data contract](API.md#custom-value)

## Example with keyframe readback

Pass the live Hue/Saturation Channel Range property and an unoccupied composition time to create a Reds saturation key and read it back.

```jsx
function addVerifiedRedsKey(property, seconds, saturation) {
    if (typeof appx !== "object" || !appx || !appx.effectManager ||
        !appx.effectManager.hueSaturation ||
        typeof appx.effectManager.hueSaturation.addKey !== "function") {
        throw new Error("Hue/Saturation key editing requires AExtendedScript 0.8.0.");
    }
    var hue = appx.effectManager.hueSaturation;
    var added = hue.addKey(property, seconds, "reds", {saturation: saturation});
    var stored = hue.getKey(property, added.keyIndex);
    if (stored.keyCount !== added.keyCount || stored.time !== added.time ||
        stored.ranges.reds.saturation !== saturation) {
        throw new Error("The stored Reds key differs from the requested key.");
    }
    return stored;
}
```

## Failure and verification reporting

| Observation | Action |
| --- | --- |
| `UNSUPPORTED_BUILD`, `UNSUPPORTED_LANGUAGE`, `UNSUPPORTED_EFFECT_BUILD` | Report the actual host or effect version and the supported scope. Identify a relevant standard JSX API when one covers the task. |
| `UNKNOWN_COMMAND`, `PRECONDITION_FAILED` | Check the alias and the applicable target, viewer, selection, Render Queue, lock, or key prerequisites. |
| `KEY_ALREADY_EXISTS`, `KEY_NOT_FOUND` | Read the current key count and actual stored times. Choose creation or editing based on the intended operation. |
| `UNSUPPORTED_LAYOUT` | Record the effect and property Match Names, sample time, `layout`, byte count, and header prefix. |
| `WRITE_NOT_CONFIRMED` | Read the current target and key count before retrying or undoing. The write may already have taken effect. |

`available` is preflight evidence. `status: "dispatched"` is dispatch evidence. Verify the intended result in AE, for example by checking the layer count or reading a stored key. If the task depends on a visible effect, compare the render or pixels in a test composition. Report which checks used a parser, a mock, or real AE. If real AE is unavailable, state what still needs a host check. [Release verification](VERIFICATION.md) · [Examples](EXAMPLES.md)
