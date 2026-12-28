# Property Manager

[Languages](../README.md) · [API reference](API.md) · [Support matrix](SUPPORT.md)

`appx.propertyManager` uses ExtendScript for regular property operations and AEGP to verify native effect parameter types and access supported Custom Values. The reference host is Windows x64 desktop After Effects `26.5x89`, with English UI `en_US` and ExtendScript `main`.

| Operation | Call and result |
| --- | --- |
| Describe | `describe(propertyOrGroup)` returns type and Match Names, native metadata when available, and `capabilities`. `paramTypeStatus` is `verified`, `unknown`, or `notApplicable`. |
| Read | `getValue(property)` samples the owner's CTI before expressions. `getValueAtTime(property, seconds[, {preExpression}])` defaults to `true`. `getValueAtKey(property, index)` reads a stored key. |
| Write | `setValue(property, value)` requires no keys or enabled expression. `setValueAtKey(property, index, value)` updates a stored key. `setValueAtTime(property, seconds, value, {keyMode})` accepts `insert`, `update` or `upsert`. |
| Expressions | `getExpression(property)` and `setExpression(property, text[, {enabled}])` return `{text, enabled, error}`. The default enables nonempty text. Empty text clears the expression. |
| Dropdown items | `getMenuItems(property)` returns a copy of labels. `setMenuItems(property, items[, {selection}])` returns a replacement Property. |
| Records | `encode(property[, options])` samples one value. `decode(record)` validates and returns a new record without accessing AE. `apply(property, record[, destination])` validates the record against the explicitly supplied destination. |

Key indices and Dropdown indices start at 1. Times are composition-local seconds. For insertion choose `0 <= seconds < comp.duration`. Value and key writes require an unlocked layer, no active expression, and an idle Render Queue.

### Value types and Dropdowns

Ordinary supported values are finite scalars, 2D/3D vectors including spatial properties, RGBA arrays, and Layer/Mask references. A layer reference can also be a live layer in the same composition. Use `0` to clear a reference. Checkbox accepts Boolean or `0/1` and returns the AE numeric value when read. The native type distinguishes Slider, Angle, Checkbox and Popup even when JSX reports each as `OneD`.

| Host fixture | Verified PF type | Verified operations |
| --- | --- | --- |
| Slider, Angle, Checkbox, Color | `FLOAT_SLIDER`, `ANGLE`, `CHECKBOX`, `COLOR` | Values, keys, expressions and records |
| Point, 3D Point | `POINT`, `POINT_3D` | Values, keys, expressions and records |
| Dropdown | `POPUP` | Values, keys, expressions, ordered label reads and replacements, typed selection records |
| Layer Control | `LAYER` | Static reference reads and writes |
| Stroke mask selector | `PATH` | Static mask reference reads and writes |
| Opacity, Position | Layer properties | JSX values, keys, expressions where supported, and records |
| Other SDK types | Fixture-dependent | `describe` reports the available metadata. Successful classification alone does not establish write support. |

Use value or key methods to change a Dropdown selection. Menu label replacement requires an unanimated Dropdown with no enabled expression. Items must be unique and nonempty. Use `"(-"` for a separator, which occupies an index and cannot be selected. Without `selection`, the previous numeric selection is kept if it remains valid. Reacquire effect references after replacement and use the returned Property. Menu labels must round-trip in AE's code page.

### Typed records

Version 1 records include `schemaVersion`, Match Names, normalized type metadata, `backend`, `codec`, `unit`, `sample`, and `value`. Choose `{sample: "current"}`, `{sample: "static"}`, or `{sample: "key", index: 1}`. The default is current, pre-expression. Static samples require no keys or enabled expression. `apply` writes statically by default. Pass `{keyIndex: 1}` to edit an existing key or `{time: seconds, keyMode: "insert"}` to place one at a time. `update` and `upsert` are also supported. Sample time and index identify the source data.

For effects, application checks native type, codec and unit. A Popup additionally requires the same ordered list of labels. For a layer property, its Property and parent Match Names must also match. Records do not include expressions, layer/mask references, or whole key sequences.

Curves point mode, Levels and Hue/Saturation are supported through the registered AEGP adapters. Records contain the complete logical value for one sample, and `apply` writes it in one operation. Use the effect-specific API for a single channel or a range. Unsupported values, such as Curves Pencil data or unknown ARB layouts, return explicit errors. [Registered effects](SUPPORT.md) · [Effect-specific API](API.md)

Pass a Slider Control's live Slider property to insert a key and check its returned time and value.

```jsx
function insertSliderKey(slider, seconds, value) {
    var pm = typeof appx === "object" && appx && appx.propertyManager;
    if (!pm || typeof pm.apply !== "function") {
        throw new Error("This operation requires AExtendedScript 0.9.0 or later.");
    }
    var info = pm.describe(slider);
    if (info.paramTypeName !== "PF_Param_FLOAT_SLIDER" ||
        slider.matchName !== "ADBE Slider Control-0001") {
        throw new Error("Choose the Slider property of a Slider Control.");
    }
    var record = pm.encode(slider, {sample: "current"});
    record.value = value;
    pm.apply(slider, record, {time: seconds, keyMode: "insert"});
    var key = slider.nearestKeyIndex(seconds);
    return {time: slider.keyTime(key), value: pm.getValueAtKey(slider, key)};
}
```

### Shape Gradient Colors

`probeGradient(colors[, time])` provides stream diagnostics and the saved key count and times for Shape Gradient Fill and Stroke, Gradient Overlay, and the Gradient modes of Inner and Outer Glow. It exposes up to the first 32 key times as exact fractions. JSX reports `NO_VALUE` and AEGP reports `NO_DATA` for these Colors streams. The actual color and alpha Stop arrays are available by reading a saved AEP. For example, run `python -B tools/gradient_snapshot.py project.aep` from the extracted ZIP with Python 3.10 or later. [AEP reader](../../../tools/gradient_snapshot.py)

`applyGradientPreset(colors, stops, {allowPreset: true, mode[, time][, undoGroup]})` writes the existing `ADBE Vector Grad Colors` property of Shape Gradient Fill or Stroke only. Activate the target Composition viewer and allow AE scripts to write files. The method generates one temporary FFX and restores the layer/property/key selection and CTI.

- `stops.colorStops` contains `{position, midpoint, color: [r, g, b]}` entries. `stops.alphaStops` contains `{position, midpoint, opacity}` entries. Supply 2–64 stops in each array in position order. All fields use finite numbers in `[0, 1]`. The two stop counts may differ.
- Use `"static"` with zero keys and omit `time`. For `"insert"` and `"update"`, supply a frame-aligned time in seconds. `insert` requires an empty time and `update` requires an existing key. Editing a key restores its interpolation, temporal ease and label.
- The result contains `{backend: "ffx", operation, valueVerification: "snapshotRequired", keyCount, keyIndex, time}`. A static result has index `0` and time `null`. Confirm the actual stops from a saved AEP. Check rendered pixels when appearance matters.

Omit `undoGroup` or pass `true` for one AExtendedScript Undo group per call. Pass `false` to use the caller's group. AE can still record a standalone preset application in its own Undo history. The example helper takes the Boolean as its fifth argument.

```jsx
function writeShapeGradient(colors, stops, mode, seconds, undoGroup) {
    var pm = typeof appx === "object" && appx && appx.propertyManager;
    if (!pm || typeof pm.applyGradientPreset !== "function") {
        throw new Error("Shape gradient writing requires AExtendedScript 0.9.0 or later.");
    }
    if (undoGroup === false && appx.version === "0.9.0") {
        throw new Error("Skipping the library Undo group requires AExtendedScript 0.9.1 or later.");
    }
    var options = {allowPreset: true, mode: mode};
    if (typeof seconds !== "undefined") { options.time = seconds; }
    if (typeof undoGroup !== "undefined") { options.undoGroup = undoGroup; }
    return pm.applyGradientPreset(colors, stops, options);
}
```

Treat `WRITE_NOT_CONFIRMED` as a prompt to re-read AE or Undo. Handle `TYPE_UNVERIFIED`, `TYPE_MISMATCH`, `INVALID_RECORD`, `UNSUPPORTED_LAYOUT`, `KEY_ALREADY_EXISTS`, and `KEY_NOT_FOUND` according to the requested operation and current state. [Verification](VERIFICATION.md)
