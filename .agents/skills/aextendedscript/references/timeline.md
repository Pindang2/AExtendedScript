# Composition and timeline

| Call | Result |
| --- | --- |
| `appx.comp.getMostRecentlyUsed()` | Last-used `CompItem` or `null`. |
| `appx.comp.getShowLayerNames(comp)` | `true` for Layer Name, `false` for Source Name. |
| `appx.comp.setShowLayerNames(comp, show)` | Actual layer name mode after the change. |
| `appx.comp.getShowBlendModes(comp)` | Mode column visibility. |
| `appx.comp.setShowBlendModes(comp, show)` | Actual Mode column visibility after the change. |

Pass a current-project `CompItem` and Boolean `show`. Display methods can open the target timeline. Display changes created no Undo entry on the reference host. Record original Booleans for temporary changes. On `COMP_NOT_FOUND`, resolve the composition again.

The example sets both columns on the most recent composition, if any, and reads back the values. [timeline.jsx](../scripts/timeline.jsx)
