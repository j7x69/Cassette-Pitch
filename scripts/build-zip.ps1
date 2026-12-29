# build-zip.ps1 — Packages extension/ cleanly (manifest.json at archive root)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

$repoRoot = Split-Path -Parent $PSScriptRoot
$extDir = Join-Path $repoRoot 'extension'
$zipPath = Join-Path $repoRoot 'PreservesPitchYT-Extension.zip'

if (-not (Test-Path (Join-Path $extDir 'manifest.json'))) {
    throw "manifest.json not found in $extDir"
}

if (Test-Path $zipPath) {
    Remove-Item -Force $zipPath
}

$archive = [System.IO.Compression.ZipFile]::Open($zipPath, [System.IO.Compression.ZipArchiveMode]::Create)
try {
    $files = Get-ChildItem -Path $extDir -Recurse -File | Where-Object {
        $_.Extension -notin @('.ps1', '.md', '.tmp', '.bak') -and
        $_.Name -notin @('.DS_Store', 'Thumbs.db')
    } | Sort-Object FullName

    foreach ($file in $files) {
        $rel = $file.FullName.Substring($extDir.Length + 1).Replace('\', '/')
        [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
            $archive,
            $file.FullName,
            $rel,
            [System.IO.Compression.CompressionLevel]::Optimal
        ) | Out-Null
        Write-Host "Added: $rel"
    }
}
finally {
    $archive.Dispose()
}

$sizeKB = [Math]::Round((Get-Item $zipPath).Length / 1KB, 2)
Write-Host "Built clean package: $zipPath ($sizeKB KB)"
