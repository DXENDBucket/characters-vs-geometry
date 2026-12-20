param(
    [string]$SteamCmdPath = (Join-Path $HOME 'Downloads\steamworks_sdk_165\sdk\tools\ContentBuilder\builder\steamcmd.exe'),
    [switch]$Review
)

$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$config = Join-Path $root 'steam\app_build_5595200.vdf'
$content = Join-Path $root 'release\win-unpacked'

if (-not (Test-Path -LiteralPath $SteamCmdPath -PathType Leaf)) {
    throw 'SteamCMD was not found. Pass -SteamCmdPath with the SDK steamcmd.exe path.'
}
$SteamCmdPath = (Resolve-Path -LiteralPath $SteamCmdPath).Path
foreach ($file in @('Charset.exe', 'resources\app.asar', 'steam_api64.dll', 'resources\app.asar.unpacked\node_modules\steamworks.js\dist\win64\steamworksjs.win32-x64-msvc.node')) {
    if (-not (Test-Path -LiteralPath (Join-Path $content $file) -PathType Leaf)) {
        throw "Missing packaged file: $file. Run npm run desktop:pack first."
    }
}

& node (Join-Path $PSScriptRoot 'check-steam-content.mjs')
if ($LASTEXITCODE -ne 0) { throw 'Steam content check failed; upload cancelled.' }

if ($Review) {
    $config = Join-Path $root 'steam\app_review_5595200.vdf'
    & node (Join-Path $PSScriptRoot 'create-review-save.mjs')
    if ($LASTEXITCODE -ne 0) { throw 'Review save validation failed; upload cancelled.' }
    Write-Host 'REVIEW ONLY: assign this build to a password-protected branch, not default.'
}

Write-Host 'Upload App 5595200 / Windows Depot 5595201. No branch will be set live.'
Write-Host 'Enter your Steam login name, not your display name. Enter passwords and Steam Guard only at the SteamCMD prompt.'
$account = Read-Host 'Steam login name (blank cancels)'
if ([string]::IsNullOrWhiteSpace($account)) { exit 0 }
if ($account -notmatch '^[a-zA-Z0-9_]+$') { throw 'Invalid Steam login name.' }

New-Item -ItemType Directory -Path (Join-Path $root 'release\steampipe-output') -Force | Out-Null
Push-Location (Split-Path $SteamCmdPath -Parent)
try {
    & $SteamCmdPath '+login' $account '+run_app_build' $config '+quit'
    $code = $LASTEXITCODE
} finally {
    Pop-Location
}
if ($code -ne 0) { throw "SteamCMD exited with code $code. Check release/steampipe-output logs." }
Write-Host 'Check SteamCMD output for a successful BuildID, then open Steamworks > SteamPipe > Builds.'
