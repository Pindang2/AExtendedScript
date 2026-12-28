# Gradient preset writes

`appx.propertyManager.applyGradientPreset(colors, value, options)` supports Shape Gradient Fill and Stroke in 0.9.1. The development build also supports **Layer Styles → Gradient Overlay → Colors** through the same method. Pass a live Colors property in the active Composition viewer. The verified host was After Effects `26.5x89` with the `en_US` interface on Windows x64. [0.9.1 API](release/en/PROPERTY-MANAGER.md)

| Target | Live key metadata | Read saved Stop values | Static FFX write | Insert and edit keys via FFX |
| --- | --- | --- | --- | --- |
| Shape Gradient Fill | Yes | Yes | Yes | Yes |
| Shape Gradient Stroke | Yes | Yes | Yes | Yes |
| Layer Style Gradient Overlay | Yes | Yes | Development build | Development build |
| Layer Style Inner Glow and Outer Glow | Yes | Yes | Unavailable | Unavailable |

Live Stop values are unavailable through the current JSX and AEGP interfaces. Read the saved AEP with `tools/gradient_snapshot.py` when you need the actual Stop arrays. [F4 readback and file format](gradient-probe.md)

## Apply a gradient

```jsx
var colors = gradientPaint.property("ADBE Vector Grad Colors");
var value = {
    colorStops: [
        { position: 0, midpoint: 0.5, color: [0.1, 0.2, 0.9] },
        { position: 1, midpoint: 0.5, color: [0.9, 0.2, 0.1] }
    ],
    alphaStops: [
        { position: 0, midpoint: 0.5, opacity: 1 },
        { position: 1, midpoint: 0.5, opacity: 0.4 }
    ]
};
var result = appx.propertyManager.applyGradientPreset(colors, value, {
    allowPreset: true,
    mode: "static"
});
```

For Gradient Overlay, add and enable the Layer Style, then resolve its Colors by match name. Use this property in place of `colors` in the same call.

```jsx
var overlay = layer.property("ADBE Layer Styles").property("gradientFill/enabled");
var colors = overlay.property("gradientFill/gradient");
```

A disabled Gradient Overlay returns `PRECONDITION_FAILED`. The preset carries only the Colors stream at the three named path segments above.

Supply 2–64 entries in each independent array, in ascending position order with equal positions allowed by the input format. All supplied values must be finite numbers in `[0, 1]`. Color and alpha Stop counts can differ. AE stores the numbers at its own precision. Host verification covered 2–12 color Stops and 2–13 alpha Stops in the combinations recorded below.

- `static` requires zero keys. Omit `time`.
- `insert` requires a frame-aligned composition time in seconds with no existing key there. The first insert enables animation. An existing key raises `KEY_ALREADY_EXISTS`.
- `update` requires a frame-aligned composition time with an existing key and preserves its time, interpolation, temporal ease and label. A missing key raises `KEY_NOT_FOUND`.

Enable AE's scripting preference for file writes so the plug-in can create and remove the temporary FFX. The preset contains only the requested Colors path. The wrapper temporarily selects one layer and one property, applies the preset, and restores the layer, property and key selections and the current-time indicator. A locked layer, an inactive target composition, or an active Render Queue prevents writing. If AE reports `WRITE_NOT_CONFIRMED` after applying the preset, check the current state and use Undo if needed.

The result includes `backend: "ffx"`, `operation`, `keyCount`, `keyIndex` and `time`. A static operation has `keyIndex: 0` and `time: null`. `valueVerification: "snapshotRequired"` indicates that the call confirmed the live key structure. The actual color and alpha values can be verified after saving the project.

## Use the caller's Undo group

AExtendedScript 0.9.1 accepts the optional Boolean `options.undoGroup` for all three modes. Omit it or pass `true` to get one AExtendedScript Undo group per call. Pass `false` to skip the library's group when the caller manages Undo.

```jsx
app.beginUndoGroup("Update Shape Gradients");
try {
    var pm = appx.propertyManager;
    pm.applyGradientPreset(fillColors, fillStops, {
        allowPreset: true, mode: "static", undoGroup: false
    });
    pm.applyGradientPreset(strokeColors, strokeStops, {
        allowPreset: true, mode: "update", time: 1, undoGroup: false
    });
} finally {
    app.endUndoGroup();
}
```

In AE `26.5x89`, the caller's group combined a static Fill write, Stroke key insertion and update, and a regular opacity edit into one Undo/Redo step. A standalone static write with `undoGroup: false` still produced AE's **Apply Animation Preset** Undo entry. The 0.9.1 Windows ZIP binary passed the complete ten-step fixture. [Host test](../tests/phase_gradient_undo.jsx) · [Verification](../out/release-0.9.1/undo-and-example-pixels.txt)

## Reproduce the Gradient Overlay verification

1. Copy `out/phase-f4/static.aep` to `out/layer-style-gradient/donor-static.aep`. This fixture has an enabled Gradient Overlay with a static custom gradient.
2. Run [the Gradient Overlay JSX](../tests/phase_layer_style_gradient.jsx) with the development build in a disposable project. Use `NEXT` in [the AE log](../out/layer-style-gradient/host.txt) to advance. Perform the indicated **Edit** menu action before running the corresponding Undo or Redo step.
3. Run `python -B tests/verify_layer_style_gradient.py out/layer-style-gradient` with Pillow.

The fixture verifies a static write, two inserted keys and an update that retains the edited key's time, HOLD interpolation and label. The update uses `undoGroup: false` inside the caller's Undo group. It checks the original time and selection, the target Overlay's Angle and Opacity, another layer's rendered pixels, and unrelated gradient streams in the saved project. The static and keyed projects retained exact rendered pixels and saved Stop XML after reopening. [Verification](../out/layer-style-gradient/verification.txt)

## Reproduce the Shape Gradient verification

1. Install the development candidate and run [the F5 JSX](../tests/phase_f5_gradient.jsx) in an empty project. It creates a linear Fill and a radial Stroke with nested same-named groups, a disabled same-group duplicate, an enabled sibling gradient, and a second layer with another gradient.
2. Follow `NEXT` in [the AE test log](../out/phase-f5/gradient-host.txt). Run the JSX again for each step. For steps ending in Undo or Redo, first execute the matching **Edit** menu entry once, then run the JSX. The test captures history without moving the CTI between Undo and Redo.
3. Run `python -B tests/verify_phase_f5.py out/phase-f5` with Pillow. The verifier compares rendered RGBA pixels and gradient Stops read from AEP files.

AE passed 31 steps. Across 34 candidate renders, the specified target changed in RGB and alpha and the enabled sibling's pixels matched the baseline in every frame. The test compared both decoys' stored XML and confirmed that the disabled duplicate gained no gradient record. All eight writes had matching Undo/Redo frames. The Fill held its HOLD interpolation and the Stroke held its custom Bézier influences of 62 and 71. Both kept their key label and key selection. The static target (12 color, 3 alpha Stops), the 0-second key (3 color, 4 alpha Stops), and the edited 1-second key (12 color, 13 alpha Stops) retained exact XML and pixels after reopening.

[Independent verification](../out/phase-f5/verification.txt) · [Static fixture](../out/phase-f5/f5-static.aep) · [Keyed fixture](../out/phase-f5/f5-keyed.aep) · [Reopened keyed fixture](../out/phase-f5/f5-keyed-reopened.aep) · [Candidate SHA-256 and install restoration](../out/phase-f5/install-verification.txt)
