# appx 0.9.1 API

[Languages](../README.md)

The embedded script registers `appx` in the default ExtendScript engine, `main`. Read `appx.version` for the API version string. [Installation](README.md#installation) · [Supported host and effect identifiers](SUPPORT.md) · [ES3 examples](EXAMPLES.md) · [Developer guide](DEVELOPER.md) · [LLM agent guide](LLM-AGENTS.md)
[Property Manager and Shape Gradients](PROPERTY-MANAGER.md)

## Frame capture

| Call | Result |
| --- | --- |
| `appx.getCurrentCompView([full])` | Raw Base64 string for an RGBA8 PNG. Throws an `Error` on failure. |
| `appx.storeCurrentCompView(path[, full])` | `{success, path, err}`. On success, `path` is absolute. On failure, `path` is empty and `err` contains the message. |

`full` is a Boolean. Omit it or pass `false` to use the composition's downsample factor. Pass `true` for 1:1 resolution. Capture renders the whole frame at the active composition's current-time indicator (CTI) using straight alpha. An existing directory or a path without an extension produces `{CompName}_{HH-MM-SS-FF}.png`, using the composition's display start time. For an explicit filename, use the `.png` extension. The parent directory must exist. A successful write replaces any file at the output path.

## Command catalog

`appx.appCommand.search(query)` searches English display names and aliases. It returns an array of `{alias, name, id, backend, build, language, platform, prerequisite, evidence, available, blockedBy}` entries. An empty string returns the whole catalog. All search terms must match the same entry. `available` reports the result of the current preflight checks.

`appx.appCommand.run(alias)` checks the exact alias, host, viewer and command-specific selection again. The result `{alias, id, backend, status: "dispatched"}` confirms dispatch to AE. Observe the relevant AE state, such as a change in layer count or keyframe interpolation, to verify the command's effect. Errors include `alias` when available. [Aliases and prerequisites](COMMANDS.md)

## Composition and timeline

| Call | Result |
| --- | --- |
| `appx.comp.getMostRecentlyUsed()` | Most recently used `CompItem`, or `null` |
| `appx.comp.getShowLayerNames(comp)` | `true` for Layer Name, `false` for Source Name |
| `appx.comp.setShowLayerNames(comp, show)` | Display mode read back after the change |
| `appx.comp.getShowBlendModes(comp)` | Whether the Mode column is visible |
| `appx.comp.setShowBlendModes(comp, show)` | Column visibility read back after the change |

Display methods take a `CompItem` from the current project and may open its Timeline panel. `show` is a Boolean. On the tested host, switching a display setting created no Undo entry.

## Custom Value

`appx.effectManager.inspect(property[, time])` returns the target Match Name, `propertyValueType`, `streamType`, `paramType`, composition/layer/effect/parameter identifiers, `keyCount`, sample time, `build`, `language`, `representation`, `layout`, `byteLength`, `prefixHex`, and `base64`. `layout` is a string for recognized value layouts and `null` otherwise. `base64` is a copy of the live bytes from AE. [Effect and property Match Names](SUPPORT.md)

| Operation | `effectManager.curves` | `effectManager.levels` and `effectManager.hueSaturation` |
| --- | --- | --- |
| Read evaluated value | `get(property[, time])` | `get(property[, time])` |
| Read stored key | `getKey(property, index)` | `getKey(property, index)` |
| Edit static value | `setPoints(property, channel, points)` | `setValues(property, group, values)` |
| Add key | `addKey(property, time, channel, points)` | `addKey(property, time, group, values)` |
| Edit key | `setKeyPoints(property, index, channel, points)` | `setKeyValues(property, index, group, values)` |

Time is in composition-local seconds. Reads use the CTI when time is omitted. Explicit times are rounded to 10 µs and have a maximum magnitude of 21474.83647 seconds. Create keys in the interval from zero up to the composition duration, excluding the end. A new key within 5 µs of an existing key is rejected. A new key starts from the preceding stored key, the earliest key when inserting ahead of it, or the static value when there are no keys. Key indices start at 1.

Results from the effect-specific methods contain `layout`, `time` in seconds, the exact fraction `timeValue` and `timeScale`, `keyCount`, and `keyIndex`. Evaluated reads and static edits return `null` for `keyIndex`. Curves and Levels return decoded values in `channels`. Hue/Saturation uses `master` and `ranges`.

- **Curves** takes channel keys `rgb`, `red`, `green`, `blue`, and `alpha`. Supply 2–16 `[x, y]` points with integer coordinates from 0 through 255 and strictly increasing X coordinates. An evaluated interpolation LUT without point data produces `UNSUPPORTED_LAYOUT`. The Inspector can still read the raw bytes.
- **Levels** uses the same channel keys. `inputBlack`, `inputWhite`, `outputBlack`, and `outputWhite` use 0 for black and 1 for reference white, and accept finite values from −10000 through 10000. `gamma` accepts values from 0 through 5.
- **Hue/Saturation** takes group keys `master`, `reds`, `yellows`, `greens`, `cyans`, `blues`, and `magentas`. `hue` is an integer from −180° through 180°. `saturation` and `lightness` are integers from −100 through 100. A color range's `window` is `[outerStart, innerStart, innerEnd, outerEnd]` with integer angles from 0° through 359° in cyclic order spanning less than a full turn. For example, `[315,345,15,45]` crosses 0°. With Colorize enabled, the rendered result uses Colorize.

A Custom Value write that changes the value creates one AE Undo step. Writing the same data to a static value or existing key creates no Undo entry. The API preserves the original bytes for other fields, channels, and keys.

## Error handling

Command, composition, and effect APIs throw an `Error` with `code` and `message`. Common codes include `INVALID_ARGUMENT`, `UNKNOWN_COMMAND`, `COMP_NOT_FOUND`, `UNSUPPORTED_BUILD`, `UNSUPPORTED_LANGUAGE`, `UNSUPPORTED_EFFECT_BUILD`, `UNSUPPORTED_PROPERTY`, `UNSUPPORTED_LAYOUT`, `PRECONDITION_FAILED`, `KEY_ALREADY_EXISTS`, and `KEY_NOT_FOUND`. Check locks, render state, focus, selection, and whether the value is static when diagnosing `PRECONDITION_FAILED`. `WRITE_NOT_CONFIRMED` means the readback differed after AE was asked to write. Read the current state before deciding whether to retry or undo.
