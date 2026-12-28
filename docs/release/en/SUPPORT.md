# Support matrix

[Languages](../README.md)

The 0.9.1 reference environment is **After Effects 2026 `26.5x89`**, **English UI `en_US`**, **Windows 11 26H2 x64**, and the default ExtendScript engine, `main`. This release's support scope is the tested environment. Other AE builds, UI languages, macOS, ARM64, the render engine, and separate `#targetengine` contexts are outside that scope. The capture API itself applies no build or UI language check at runtime.

| Feature | Release scope | Requirements and behavior |
| --- | --- | --- |
| Automatic registration | Single `.aex` in AE's default `main` engine | Registers from the Idle Hook after scripting is available. |
| Frame capture | `getCurrentCompView`, `storeCurrentCompView` | Uses the active composition's CTI. Supports 8/16/32bpc input and RGBA8 PNG at the composition's downsample factor or 1:1. Korean paths, straight alpha, and file replacement were tested. |
| Command catalog | `appCommand.search/run`, 22 commands | Search returns availability and reasons for blocked commands. Run checks the active Composition viewer and command-specific selection. [Commands](COMMANDS.md) |
| Composition | Five `comp` methods | Find the most recently used composition and read or switch Layer Name/Source Name and Mode column visibility. Display methods may open the target Timeline panel. |
| Custom Value Inspector | Read Curves, Levels, and Hue/Saturation | Returns a Base64 copy of the live bytes from AE and identifies known live layouts. |
| Curves | Read and edit static values, and add, read, and edit keys | Point mode. RGB, Red, Green, Blue, and Alpha. 2–16 points and a 256-entry LUT. The decoded API rejects Pencil mode and evaluated data without a point layout. |
| Levels | Read and edit static values, and add, read, and edit keys | Input/Output Black and White and Gamma for RGB, Red, Green, Blue, and Alpha. Black is 0, reference white is 1, and Gamma is 0–5. |
| Hue/Saturation | Read and edit static values, and add, read, and edit keys | Master and six ranges with H/S/L and cyclic boundaries for individual ranges. Use the standard AE JSX property for Colorize. |
| Property Manager | JSX values, keys and expressions for supported ordinary properties and Expression Controls. Dropdown selection and menu labels. Layer Control writes are static. | [Details](PROPERTY-MANAGER.md) |
| Typed records | Native PF types with AEGP metadata, plus full single-sample application for Curves point mode, Levels and Hue/Saturation. | [Details](PROPERTY-MANAGER.md) |
| Gradients | Live key metadata and saved AEP Stop reads for five targets. Opt-in FFX static and key writes for Shape Gradient Fill/Stroke only. | [Details](PROPERTY-MANAGER.md) |

| Effect file | Version | Effect Match Name | Property Match Name | Live size |
| --- | --- | --- | --- | ---: |
| `Curves.aex` | `26.5.0.89` | `ADBE CurvesCustom` | `ADBE CurvesCustom-0001` | 1644 B |
| `Levels2.aex` | `26.5.0.89` | `ADBE Easy Levels2` | `ADBE Easy Levels2-0002` | 108 B |
| `Hue_Sat.aex` | `26.5.0.89` | `ADBE HUE SATURATION` | `ADBE HUE SATURATION-0003` | 180 B |

Custom Value writes check the target stream and effect file version in the table. A static target must have no keys or enabled expression. The three color effect pixel comparisons were performed at 8bpc. The capture path was also tested at 16 and 32bpc.

PNG output quantizes AE render values to 8 bits and clamps float values to 0–1. HDR tone mapping, ICC embedding, display or OCIO view transforms, viewer overlays, and viewer zoom are outside the capture scope. Capture is synchronous. AE determines whether a compatible cache can be reused. [API reference](API.md) · [Verification](VERIFICATION.md)

[Property Manager and Shape Gradients](PROPERTY-MANAGER.md)
