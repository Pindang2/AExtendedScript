# Levels

| Key | Value |
| --- | --- |
| Namespace | `appx.effectManager.levels` |
| Effect / property | `ADBE Easy Levels2` / `ADBE Easy Levels2-0002` |
| Static setter | `setValues(property, group, values)` |
| Add key | `addKey(property, time, group, values)` |
| Edit key | `setKeyValues(property, index, group, values)` |
| Readback | `get(property[, time])` or `getKey(property, index)`. Read `channels[group]`. |

Groups are `rgb`, `red`, `green`, `blue`, and `alpha`. Pass only changing fields. `inputBlack`, `inputWhite`, `outputBlack`, and `outputWhite` are finite from −10000 to 10000. Black is 0 and reference white is 1. `gamma` is 0–5. Use a tolerance for floating-point readback. [Targeting and keyframes](keys.md)

Call `editLevelsGammaAtKey(layer, effectIndex, keyIndex, gamma)` using the intended one-based effect index and an existing key. It checks key count, index, time, and Gamma. Include the namespace guard. [edit-levels-gamma-at-key.jsx](../scripts/edit-levels-gamma-at-key.jsx) · [require-aex.jsx](../scripts/require-aex.jsx)
