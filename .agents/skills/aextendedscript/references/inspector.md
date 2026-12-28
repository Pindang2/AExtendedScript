# Custom Value Inspector

`appx.effectManager.inspect(property[, time])` reads metadata and a Base64 copy of live bytes. Use a live property identified by [Curves](curves.md), [Levels](levels.md), or [Hue/Saturation](hue-saturation.md). Supply composition-local seconds or omit time to use CTI.

| Inspect | Fields |
| --- | --- |
| Target | Match Name, composition/layer/effect/parameter identifiers, `propertyValueType`, `streamType`, `paramType`. Diagnostic `effectIndex` is zero-based and `paramIndex` is an SDK index. |
| Sample | `keyCount`, sample time, `build`, `language`, `representation`. |
| Live bytes | `layout` is recognized or `null`. `byteLength`, `prefixHex`, `base64` describe the copy. |

On `UNSUPPORTED_LAYOUT`, record the target Match Names, sample time, layout, size, and prefix. An interpolated Curves LUT can lack points. Use `getKey` for stored control points. Use effect-specific APIs for writes.

The quick start inspects Hue/Saturation Channel Range at 1 second after creating keys. [quick-start.jsx](../scripts/quick-start.jsx)
