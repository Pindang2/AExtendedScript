# Property Manager

Use `appx.propertyManager` on live AE properties. Check `describe(property)` before choosing a native codec. `OneD` alone cannot distinguish Slider, Angle, Checkbox and Dropdown. Treat `paramTypeStatus: "unknown"` as an unverified effect type.

| Need | Method |
| --- | --- |
| Inspect type and supported operations | `describe(propertyOrGroup)` returns Match Names, `capabilities`, and any verified PF and stream metadata. |
| Read a value | `getValue(property)` reads pre-expression at the CTI. `getValueAtTime(property, seconds, {preExpression: false})` evaluates expressions where supported. `getValueAtKey(property, index)` reads a stored key. |
| Write a value | `setValue(property, value)` requires no keys and no active expression. `setValueAtKey(property, index, value)` edits a stored key. `setValueAtTime(property, seconds, value, {keyMode})` accepts `insert`, `update`, or `upsert`. |
| Manage an expression | `getExpression(property)`, `setExpression(property, text[, {enabled}])` return `{text, enabled, error}`. |
| Edit a Dropdown | Use ordinary value and key operations for selection. Use `getMenuItems(property)` and `setMenuItems(property, items[, {selection}])` for labels. |
| Capture and apply a typed sample | `encode(property, {sample: "current"})`, `decode(record)`, `apply(target, record, destination)`. |

Indices start at 1. Use composition-local seconds. Disable active expressions before value/key writes. For a menu list replacement, use the returned property as AE can invalidate the previous reference. A separator uses `"(-"`, occupies an index, and cannot be selected. Replacement requires no keys and no enabled expression. Do not substitute a label for its numeric index in value calls.

`encode` also accepts `{sample: "static"}` or `{sample: "key", index: 1}`. `decode` validates a copy without accessing AE. Supply the live destination explicitly. Omit destination for a static write, use `{keyIndex: 1}` for an existing key, or use `{time: seconds, keyMode: "insert"}`. Popup application requires matching ordered labels. Records store one sample. Layer/mask references, expressions and entire key sequences use their own APIs.

Curves point mode, Levels and Hue/Saturation records contain a complete sample. For partial writes, choose the effect-specific API. Check `KEY_ALREADY_EXISTS`, `KEY_NOT_FOUND`, `TYPE_MISMATCH`, and `WRITE_NOT_CONFIRMED` before retrying. [Slider record example](../scripts/insert-slider-key.jsx) · [Custom Value targeting](keys.md)
