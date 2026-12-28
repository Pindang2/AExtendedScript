param(
    [ValidateSet('Debug','Release')][string]$Configuration = 'Release',
    [string]$AfterEffectsSDK,
    [switch]$SkipTests
)
$ErrorActionPreference = 'Stop'
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$vswhere = Join-Path ${env:ProgramFiles(x86)} 'Microsoft Visual Studio\Installer\vswhere.exe'
if (!(Test-Path -LiteralPath $vswhere)) { throw 'Install Visual Studio with Desktop development with C++.' }
$installation = (& $vswhere -latest -products '*' -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -format json | ConvertFrom-Json) | Select-Object -First 1
if (!$installation) { throw 'No Visual Studio C++ toolchain found.' }
$msbuild = Join-Path $installation.installationPath 'MSBuild\Current\Bin\MSBuild.exe'
$major = ([version]$installation.installationVersion).Major
$toolset = if ($major -ge 18) { 'v145' } elseif ($major -ge 17) { 'v143' } else { 'v142' }
$arguments = @((Join-Path $root 'AExtendedScript.sln'), '/m:1', '/nr:false', '/nologo', '/verbosity:minimal',
    "/p:Configuration=$Configuration", '/p:Platform=x64', "/p:PlatformToolset=$toolset")
if ($AfterEffectsSDK) { $arguments += "/p:AfterEffectsSDK=$([IO.Path]::GetFullPath($AfterEffectsSDK))" }
& $msbuild @arguments
if ($LASTEXITCODE -ne 0) { throw 'Build failed.' }
if (!$SkipTests) {
    Push-Location -LiteralPath $root
    try {
        & (Join-Path $root "dist\$Configuration\CoreTests.exe")
        if ($LASTEXITCODE -ne 0) { throw 'Core tests failed.' }
        & (Join-Path $root "dist\$Configuration\HostTests.exe") (Join-Path $root "dist\$Configuration\AExtendedScript.aex")
        if ($LASTEXITCODE -ne 0) { throw 'Mock AEGP tests failed.' }
    } finally { Pop-Location }
    & python (Join-Path $root 'tests\verify_png.py') (Join-Path $root 'out\test-output\rgba.png')
    if ($LASTEXITCODE -ne 0) { throw 'PNG verification failed.' }
    & node (Join-Path $root 'tests\wrapper_tests.js')
    if ($LASTEXITCODE -ne 0) { throw 'JSX wrapper tests failed.' }
    & node (Join-Path $root 'tests\bootstrap_tests.js')
    if ($LASTEXITCODE -ne 0) { throw 'Embedded bootstrap tests failed.' }
    & node (Join-Path $root 'tests\app_command_tests.js')
    if ($LASTEXITCODE -ne 0) { throw 'App command tests failed.' }
    & python (Join-Path $root 'tests\native_bridge_tests.py') (Join-Path $root "dist\$Configuration\AExtendedScript.aex")
    if ($LASTEXITCODE -ne 0) { throw 'Native bridge tests failed.' }
}
