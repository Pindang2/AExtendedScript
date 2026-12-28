# Command catalog

| Call | Result |
| --- | --- |
| `appx.appCommand.search(query)` | `{alias, name, id, backend, build, language, platform, prerequisite, evidence, available, blockedBy}` entries. All search terms must match the same English name or alias entry. Empty query lists all. |
| `appx.appCommand.run(alias)` | `{alias, id, backend, status: "dispatched"}`. Rechecks the exact case-sensitive alias, host, viewer, and selection. |

Use an active Composition viewer and an idle Render Queue. For commands requiring a layer selection, select one unlocked layer. On `UNKNOWN_COMMAND` or `PRECONDITION_FAILED`, consult the alias and current state. Verify the intended result in AE after dispatch, such as layer count or interpolation.

The runnable example creates one Shape layer in the active composition and reports the layer count change. [new-shape.jsx](../scripts/new-shape.jsx)

## Verified aliases

These display names and IDs apply to the reference build with English UI.

| Alias | AE display name | ID | Additional prerequisites | Observed outcome |
| --- | --- | ---: | --- | --- |
| `comp.addToRenderQueue` | Add to Render Queue | 2161 | — | Added the active composition to the queue |
| `comp.trimToWorkArea` | Trim Comp to Work Area | 2360 | Work area shorter than the composition | A 1–3 s work area reduced a 4 s composition to 2 s |
| `layer.newNull` | Null Object | 2767 | — | Added a Null layer |
| `layer.newShape` | Shape Layer | 3736 | — | Added a Shape layer |
| `layer.newAdjustment` | Adjustment Layer | 2279 | — | Added an Adjustment layer |
| `layer.split` | Split Layer | 2158 | CTI within the layer span | Split the layer at 1.5 s |
| `layer.fitToComp` | Fit to Comp | 2156 | 2D footage or precomposition layer with video | Scaled an 80×60 solid to 400% by 300% in a 320×180 composition |
| `layer.fitToCompWidth` | Fit to Comp Width | 2732 | 2D footage or precomposition layer with video | Set X and Y Scale to 400% |
| `layer.fitToCompHeight` | Fit to Comp Height | 2733 | 2D footage or precomposition layer with video | Set X and Y Scale to 300% |
| `layer.centerAnchor` | Center Anchor Point in Layer Content | 10312 | 2D footage or precomposition layer with video | Moved the 80×60 solid's anchor from (0, 0) to (40, 30) |
| `layer.toggleGuide` | Guide Layer | 3081 | AV layer with video | Enabled the Guide switch |
| `layer.toggleShy` | Shy | 2113 | Selected layer | Enabled the Shy switch |
| `layer.enableTimeRemap` | Enable Time Remapping | 2153 | Layer supports time remapping and has it disabled | Enabled time remapping and created two boundary keys on a precomposition layer |
| `layer.reverseTime` | Time-Reverse Layer | 2135 | Layer supports time remapping and has it disabled | Changed a precomposition layer's Stretch from 100% to −100% |
| `layer.freezeFrame` | Freeze Frame | 3695 | Layer supports time remapping and has it disabled, and CTI is within the layer span | Held the 1.5 s source frame at two composition times |
| `mask.new` | New Mask | 2367 | AV layer that supports masks | Created one mask |
| `mask.removeAll` | Remove All Masks | 2369 | AV layer with an existing mask | Reduced mask count from one to zero |
| `text.createShapes` | Create Shapes from Text | 3781 | Nonempty text layer | Created a Shape layer with glyph outlines and hid the source |
| `keyframe.easyEase` | Easy Ease | 2509 | Selected key supporting Bezier interpolation | Set both temporal influences of an Opacity key to 33.33% |
| `keyframe.easyEaseIn` | Easy Ease In | 2510 | Selected key supporting Bezier interpolation | Set incoming influence to 33.33% |
| `keyframe.easyEaseOut` | Easy Ease Out | 2511 | Selected key supporting Bezier interpolation | Set outgoing influence to 33.33% |
| `keyframe.toggleHold` | Toggle Hold Keyframe | 2226 | Selected key supporting Hold interpolation | Set the first key to Hold and kept Opacity at 25 between keys |
