# Hue/Saturation

| Key | Value |
| --- | --- |
| Namespace | `appx.effectManager.hueSaturation` |
| Effect / property | `ADBE HUE SATURATION` / `ADBE HUE SATURATION-0003` |
| Static setter | `setValues(property, group, values)` |
| Add key | `addKey(property, time, group, values)` |
| Edit key | `setKeyValues(property, index, group, values)` |
| Readback | `get(property[, time])` or `getKey(property, index)`. Read `master` or `ranges[group]`. |

Groups are `master`, `reds`, `yellows`, `greens`, `cyans`, `blues`, and `magentas`. Pass only changing fields. Use integer `hue` from −180° to 180° and integer `saturation` or `lightness` from −100 to 100. A range's `window` takes four integer angles in 0°–359° in cyclic `[outerStart, innerStart, innerEnd, outerEnd]` order spanning less than a full turn, as in `[315,345,15,45]`. Set Colorize through its standard JSX property. If enabled, it controls the visible result. [Targeting and keyframes](keys.md)

Pass the live Channel Range property and a free composition time to `addVerifiedRedsKey(property, seconds, saturation)`. It returns the stored key after checking its time, count, and value. [add-verified-reds-key.jsx](../scripts/add-verified-reds-key.jsx)
