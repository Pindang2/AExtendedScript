# Runtime and startup

| Key | Contract |
| --- | --- |
| `appx` | The plug-in's Idle Hook registers it in `main` when scripting is available. |
| `appx.version` | Library version. Record it with `app.version`, `app.isoLanguage`, and `$.engineName`. |
| `appx.init([binaryPath])` | Optional reconnect from an already registered namespace. |
| `getStartupStatus()` | Available through `ExternalObject` opened on the exact installed `.aex`. Healthy state is `ready`. Release the object with `unload()`. |

If `appx` is missing, check the installation, duplicate copies, AE restart, initialization timing, and execution engine. Route integrations through the supported AE host JSX entry point. Verify availability of native `JSON` if a script depends on it.

Copy the namespace guard into the caller's `.jsx` and call `requireAex()` before accessing the required methods. [require-aex.jsx](../scripts/require-aex.jsx)
