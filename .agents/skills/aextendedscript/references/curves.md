# Curves

| Key | Value |
| --- | --- |
| Namespace | `appx.effectManager.curves` |
| Effect / property | `ADBE CurvesCustom` / `ADBE CurvesCustom-0001` |
| Static setter | `setPoints(property, channel, points)` |
| Add key | `addKey(property, time, channel, points)` |
| Edit key | `setKeyPoints(property, index, channel, points)` |
| Readback | `get(property[, time])` or `getKey(property, index)`. Read `channels[channel]`. |

Channels are `rgb`, `red`, `green`, `blue`, and `alpha`. Point mode replaces the full list of 2–16 `[x,y]` points with integers from 0 through 255 and strictly increasing X. Use the Inspector for raw diagnostics on an interpolated LUT without points or a Pencil layout. [Targeting and keyframes](keys.md) · [Inspector](inspector.md)

The quick start sets RGB points to `[[0, 0], [128, 96], [255, 255]]`, adds two keys, and edits the second. [quick-start.jsx](../scripts/quick-start.jsx)
