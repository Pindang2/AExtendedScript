[CmdletBinding(SupportsShouldProcess=$true)]
param(
    [Parameter(Mandatory=$true)][string]$SupportFilesPath,
    [ValidateSet('Debug','Release')][string]$Configuration = 'Release'
)
$ErrorActionPreference = 'Stop'
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$support = [IO.Path]::GetFullPath($SupportFilesPath)
if (!(Test-Path -LiteralPath (Join-Path $support 'AfterFX.exe') -PathType Leaf)) {
    throw 'SupportFilesPath must be the After Effects Support Files directory containing AfterFX.exe.'
}
$sourceBinary = Join-Path $root "dist\$Configuration\AExtendedScript.aex"
if (!(Test-Path -LiteralPath $sourceBinary -PathType Leaf)) { throw 'Build AExtendedScript first with tools/build.ps1.' }
$plugins = Join-Path $support 'Plug-ins'
$flatBinary = Join-Path $plugins 'AExtendedScript.aex'
$nestedBinary = Join-Path $plugins 'AExtendedScript\AExtendedScript.aex'
if ((Test-Path -LiteralPath $flatBinary) -and (Test-Path -LiteralPath $nestedBinary)) {
    throw 'Two installed AExtendedScript.aex copies were found. Keep one installation before running this installer.'
}
$destinationBinary = if (Test-Path -LiteralPath $flatBinary) { $flatBinary } else { $nestedBinary }
$files = @(@{ Source = $sourceBinary; Destination = $destinationBinary })
$backupRoot = Join-Path $root ('out\install-backups\' + (Get-Date -Format 'yyyyMMdd-HHmmss-fff'))
foreach ($file in $files) {
    $target = $file.Destination
    $exists = Test-Path -LiteralPath $target -PathType Leaf
    if ($exists -and (Get-FileHash -LiteralPath $file.Source).Hash -eq (Get-FileHash -LiteralPath $target).Hash) {
        Write-Output "Already current: $target"
        continue
    }
    if ($PSCmdlet.ShouldProcess($target, 'Install AExtendedScript file')) {
        if ($exists) {
            [IO.Directory]::CreateDirectory($backupRoot) | Out-Null
            $backupName = [IO.Path]::GetFileName($target)
            Copy-Item -LiteralPath $target -Destination (Join-Path $backupRoot $backupName)
        }
        [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($target)) | Out-Null
        try { Copy-Item -LiteralPath $file.Source -Destination $target -Force }
        catch {
            throw "Cannot install $target. For Program Files, run this installer in an administrator PowerShell. If a changed .aex is in use, close After Effects first. $($_.Exception.Message)"
        }
        Write-Output "Installed: $target"
    }
}
if ($WhatIfPreference) {
    Write-Output 'Installation preview complete; no files were changed.'
} else {
    Write-Output 'Single-file plugin installed. Restart After Effects to register appx from the embedded JSX.'
}
$legacyStartup = Join-Path $support 'Scripts\Startup\AExtendedScript.jsx'
if (Test-Path -LiteralPath $legacyStartup) {
    Write-Warning "Legacy startup wrapper found at $legacyStartup. Remove the old AExtendedScript startup wrapper when upgrading; version 0.2.0 embeds it in the .aex."
}
