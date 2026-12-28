# Custom Value targeting and keyframes

Find the intended effect in `layer.property("ADBE Effect Parade")` using its one-based index and exact Match Name. Pass the actual property from that instance. Retrieve it again after adding, removing, or reordering effects or replacing the project.

| Intent | Method |
| --- | --- |
| Pre-expression evaluated value | `get(property[, time])`. Omitted time uses CTI. |
| Stored key | `getKey(property, index)`. Index starts at 1. |
| Static edit | Use an unanimated property without an enabled expression and the effect's static setter. |
| New key | `addKey(property, time, channelOrGroup, pointsOrValues)`. Use the returned `keyIndex` for readback. |
| Existing key edit | Use the effect's key setter by stored index. Time and interpolation are preserved. |

Times are composition-local seconds. Explicit time is rounded to 10 µs with a maximum magnitude of 21474.83647 seconds. Add keys within `[0, comp.duration)`. An existing key within 5 µs produces `KEY_ALREADY_EXISTS`. Read that key if the user intended an edit. A new key inherits the preceding stored key or the earliest key if inserted before it. With no keys, it inherits the static value.

Results include `layout, time, timeValue, timeScale, keyCount, keyIndex` and decoded values. Evaluated and static results have `keyIndex: null`. A changed value creates one Undo step and preserves untargeted data. On `WRITE_NOT_CONFIRMED`, read current values and counts before retrying or undoing because the write may already have taken effect.
