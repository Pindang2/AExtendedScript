---
name: aextendedscript
description: Write, review, or diagnose After Effects JSX that uses AExtendedScript appx. Use its API dictionary and ES3 examples for Property Manager records, Dropdown menus, Shape Gradients, Custom Values, capture, commands, and timeline display.
---

# AExtendedScript

Write ES3 JSX for AE's default ExtendScript engine, `main`. A single `AExtendedScript.aex` registers global `appx` once scripting is ready. The 0.9.1 reference host is Windows x64 desktop AE `26.5x89` with English UI `en_US`. Use `propertyManager` when a tool needs typed records, a uniform API or Dropdown items. Use standard JSX for ordinary operations where it already fits.

## API dictionary

Open the entry for the operation you need. Each entry provides signatures, prerequisites, examples, and the AE state to check.

| Operation | Reference |
| --- | --- |
| Guard `appx` and diagnose startup | [Runtime](references/runtime.md) |
| Get Base64 or save a PNG at a particular time | [Frame capture](references/capture.md) |
| Find and run a verified menu command | [Commands and aliases](references/commands.md) |
| Find the recent composition or set timeline columns | [Composition and timeline](references/timeline.md) |
| Verify the native type or work with values, keys, expressions, menus and typed records | [Property Manager](references/property-manager.md) |
| Diagnose Gradient Colors, read a saved AEP, or write a Shape gradient with FFX | [Gradients](references/gradients.md) |
| Read live Custom Value bytes or diagnose a layout | [Inspector](references/inspector.md) |
| Edit control points | [Curves](references/curves.md) |
| Edit input/output levels or Gamma | [Levels](references/levels.md) |
| Edit Master, a color range, or a cyclic boundary | [Hue/Saturation](references/hue-saturation.md) |
| Choose between editing a static value, creating a key, and editing a key | [Custom Value targeting and keyframes](references/keys.md) |

## Use the examples

- Run the [quick start](scripts/quick-start.jsx) in a blank AE project. It sets up all three effects, edits static values and keys, and captures a PNG.
- Function files under `scripts/` are copyable helpers. Their dictionary entries specify inputs and helper dependencies. Run the command and timeline scripts in a project that meets their documented prerequisites.
- To exercise the six guide helpers in a generated scene, run the Windows ZIP's `AExtendedScript-VerifyExamples.jsx` via **File → Scripts → Run Script File**.

Resolve the user's actual composition, layer, instance, time, and channel. Guard the API before editing. Confirm menu outcomes in AE and read Custom Values back after a write. Check renders, Undo/Redo, or persistence when relevant. Report which checks used a parser, a mock, or the real host.
