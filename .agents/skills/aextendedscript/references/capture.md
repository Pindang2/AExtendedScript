# Frame capture

| Call | Result |
| --- | --- |
| `appx.getCurrentCompView([full])` | Base64 for an RGBA8 PNG without a prefix. Throws on failure. |
| `appx.storeCurrentCompView(path[, full])` | `{success, path, err}`. Success carries an absolute path. Failure carries an empty path and error text. |

Capture is synchronous at the active composition's CTI with straight alpha. Pass `true` for 1:1, or omit `full` or pass `false` to use the composition's downsample factor. AE determines cache reuse. Capture excludes zoom and overlays and clamps float values to 0–1 before 8-bit quantization.

Use an existing parent directory for an explicit `.png` path. An existing folder or a path without an extension uses `{CompName}_{HH-MM-SS-FF}.png`, with the composition display start time. A successful save replaces the file at the destination. Honor the user's overwrite intent.

Call `capturePng(comp, seconds, outputPath)` with a live `CompItem`, time in `[0, comp.duration)`, and new PNG path. It activates the viewer and restores CTI in `finally`. Include the namespace guard. Verify the returned path, file, and when needed, pixels. [capture-png.jsx](../scripts/capture-png.jsx) · [require-aex.jsx](../scripts/require-aex.jsx)
