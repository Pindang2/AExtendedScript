# Licenses and technical sources

[Languages](../README.md)

AExtendedScript's own code and bundled documentation use the MIT license. The full terms are in `LICENSE.txt` in the Windows ZIP and `LICENSE` in the source ZIP. [MIT license](https://opensource.org/license/mit)

| Source | Use in this project |
| --- | --- |
| Adobe After Effects C++ SDK | The build uses installed Adobe headers. Adobe publishes the SDK and examples on its developer site. [Adobe SDK](https://developer.adobe.com/after-effects/) |
| Adobe ExtendScript Toolkit | The bridge declares the types it needs from the public ExternalObject ABI specification. [Adobe ExtendScript resources](https://github.com/Adobe-CEP/CEP-Resources/tree/master/ExtendScript-Toolkit) |
| Microsoft C++ runtime | The Windows build links dynamically against the MSVC v14 runtime. Obtain the x64 Redistributable from Microsoft. [Microsoft runtime guidance](https://learn.microsoft.com/en-us/cpp/windows/latest-supported-vc-redist/) |
| py-aep | The public AEP format description informed the research. The native codecs were checked separately against live values in AE. [Pinned format documentation](https://github.com/forticheprod/py-aep/blob/c22246b3b4bcc8bed39954089680566d7d655eeb/docs/file_format.md#L4742-L5214) · [py-aep license](https://github.com/forticheprod/py-aep/blob/c22246b3b4bcc8bed39954089680566d7d655eeb/LICENSE) |

The public source ZIP includes this project's code, build scripts, tests that generate synthetic scenes, and user documentation. The earlier Curves research archive, internal plans, AEP projects, development logs, and external tools are local verification materials.
