# Gradient Colors

| Operation | Contract |
| --- | --- |
| `probeGradient(colors[, seconds])` | Reads live key counts, up to 32 exact key times, and SDK diagnostics for Shape Gradient Fill/Stroke, Gradient Overlay, and Inner/Outer Glow in gradient mode. |
| Saved Stop values | Read the AEP with `tools/gradient_snapshot.py` from the release ZIP. The live Colors stream reports JSX `NO_VALUE` and AEGP `NO_DATA`. |
| `applyGradientPreset(colors, stops, options)` | Use the live Shape Fill or Stroke Colors property with `allowPreset: true`. Layer Style writes are outside this scope. |

Pass `colorStops: [{position, midpoint, color: [r, g, b]}, ...]` and `alphaStops: [{position, midpoint, opacity}, ...]`. Supply 2–64 independently ordered stops in each array. Every scalar is in `[0, 1]`. Use `mode: "static"` on an unanimated property with no `time`. Use `"insert"` at an empty frame or `"update"` at a stored key's frame, with composition-local time in seconds.

Activate the owning Composition viewer and ensure AE permits file writes. The API uses an isolated temporary FFX and restores selection and CTI. It opens one Undo group by default. From 0.9.1, pass `undoGroup: false` to skip the library's group when the caller owns Undo. The helper accepts this Boolean as its fifth argument. AE can still record a standalone preset application in its own history.

The call returns live key structure and `valueVerification: "snapshotRequired"`. To verify actual Stop values, save an AEP and use the reader. Use rendered before/after frames when appearance matters. [Shape gradient write helper](../scripts/write-shape-gradient.jsx)
