# Pre-grants microphone permission for a website (default: https://gemini.google.com:443) in Grid 3's
# WebView2 profile so new users do not see the "wants to use your microphone" popup when pressing Record.
# Run once while Grid 3 is closed (WebView2 overwrites Preferences when Grid 3 exits).
#
# Usage:
#   pwsh -NoProfile -File tools\allow-site-mic.ps1
#   pwsh -NoProfile -File tools\allow-site-mic.ps1 -User philip -Origin https://gemini.google.com:443
param(
    [string]$Origin = 'https://gemini.google.com:443',
    [string]$User = ''
)
$ErrorActionPreference = 'Stop'

if (Get-Process -Name 'Grid 3' -ErrorAction SilentlyContinue) {
    throw 'Grid 3 is currently running. Close Grid 3 first so WebView2 does not overwrite Preferences on exit, then run this script again.'
}

$cacheRoot = Join-Path $env:APPDATA 'Smartbox\Grid 3\WebView2Cache'
if (-not (Test-Path -LiteralPath $cacheRoot)) {
    throw "Grid 3 WebView2Cache not found at $cacheRoot. Open Grid 3 once to create the user profile."
}

$users = if ($User) { @(Get-Item -LiteralPath (Join-Path $cacheRoot $User)) } else { @(Get-ChildItem -LiteralPath $cacheRoot -Directory) }
if (-not $users.Count) { throw "No user profiles found under $cacheRoot" }

$key = "$Origin,*"
$winFileTime = ([DateTime]::UtcNow.ToFileTimeUtc() / 10).ToString('0') # Chromium microsecond timestamp
$updated = 0

foreach ($u in $users) {
    $prefPath = Join-Path $u.FullName 'EBWebView\Default\Preferences'
    if (-not (Test-Path -LiteralPath $prefPath)) {
        Write-Warning "Skipping $($u.Name): no Preferences file at $prefPath"
        continue
    }
    $json = Get-Content -Raw -LiteralPath $prefPath | ConvertFrom-Json -AsHashtable
    if (-not $json.ContainsKey('profile') -or $json['profile'] -isnot [hashtable]) { $json['profile'] = @{} }
    if (-not $json['profile'].ContainsKey('content_settings') -or $json['profile']['content_settings'] -isnot [hashtable]) { $json['profile']['content_settings'] = @{} }
    if (-not $json['profile']['content_settings'].ContainsKey('exceptions') -or $json['profile']['content_settings']['exceptions'] -isnot [hashtable]) { $json['profile']['content_settings']['exceptions'] = @{} }
    if (-not $json['profile']['content_settings']['exceptions'].ContainsKey('media_stream_mic') -or $json['profile']['content_settings']['exceptions']['media_stream_mic'] -isnot [hashtable]) {
        $json['profile']['content_settings']['exceptions']['media_stream_mic'] = @{}
    }
    $json['profile']['content_settings']['exceptions']['media_stream_mic'][$key] = @{
        last_modified = $winFileTime
        setting       = 1   # 1 = Allow
    }
    $json | ConvertTo-Json -Depth 50 -Compress | Set-Content -Encoding utf8NoBOM -LiteralPath $prefPath
    Write-Output "Allowed microphone for $Origin in Grid 3 user '$($u.Name)'."
    $updated++
}

if (-not $updated) { throw 'No WebView2 Preferences files were updated.' }
