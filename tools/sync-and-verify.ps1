# Deterministic sync, build, check, evaluate, and test pipeline for a site across VoiceGrid and grid3-web-grids.
# Usage:
#   pwsh -NoProfile -File tools\sync-and-verify.ps1 -Site gemini
#   pwsh -NoProfile -File tools\sync-and-verify.ps1 -Site gemini -VoiceGridRoot C:\Users\deric\github\voicegrid\.claude\worktrees\gemini-site
#   pwsh -NoProfile -File tools\sync-and-verify.ps1 -Site gemini -SkipVoiceGridTests -Import
param(
    [Parameter(Mandatory)][string]$Site,
    [string]$VoiceGridRoot,
    [switch]$SkipVoiceGridTests,
    [switch]$SkipPlaywright,
    [switch]$Import
)
$ErrorActionPreference = 'Stop'
$repo = Split-Path $PSScriptRoot -Parent
$siteDir = Join-Path $repo "sites\$Site"
$psd1 = Join-Path $siteDir 'site.psd1'
if (-not (Test-Path -LiteralPath $psd1)) { throw "Site config not found: $psd1" }

# 1. Sync page.js from VoiceGrid if -VoiceGridRoot is given (keeps both repos byte-for-byte identical).
if ($VoiceGridRoot) {
    $vgPage = Join-Path $VoiceGridRoot "sites\$Site\page.js"
    if (Test-Path -LiteralPath $vgPage) {
        Copy-Item -LiteralPath $vgPage -Destination (Join-Path $siteDir 'page.js') -Force
        Write-Output "Synced page.js from $vgPage"
    } else {
        Write-Warning "VoiceGrid page.js not found at $vgPage; using existing grid3-web-grids copy."
    }
}

# 2. Build, check, and evaluate the Grid 3 .gridset.
$config = Import-PowerShellDataFile -LiteralPath $psd1
$gridset = Join-Path $repo "grids\$($config.Output)"

Write-Output "`n=== Building $Site ==="
& pwsh -NoProfile -File (Join-Path $PSScriptRoot 'build-site.ps1') -Site $Site
if ($LASTEXITCODE -ne 0) { throw "build-site.ps1 failed for $Site" }

Write-Output "`n=== Checking $($config.Output) ==="
& pwsh -NoProfile -File (Join-Path $PSScriptRoot 'check-gridset.ps1') -GridSet $gridset
if ($LASTEXITCODE -ne 0) { throw "check-gridset.ps1 failed for $gridset" }

Write-Output "`n=== Evaluating $($config.Output) ==="
& pwsh -NoProfile -File (Join-Path $PSScriptRoot 'evaluate-gridset.ps1') -GridSet $gridset
if ($LASTEXITCODE -ne 0) { throw "evaluate-gridset.ps1 failed for $gridset" }

# 3. Run Playwright built-commandid tests (auto-link tests\node_modules from main checkout if in a worktree).
if (-not $SkipPlaywright) {
    $nm = Join-Path $repo 'tests\node_modules'
    if (-not (Test-Path -LiteralPath $nm)) {
        $commonGit = (git -C $repo rev-parse --git-common-dir 2>$null)
        if ($commonGit) {
            $gitDir = if ([IO.Path]::IsPathRooted($commonGit)) { $commonGit } else { Join-Path $repo $commonGit }
            $mainRoot = Split-Path (Resolve-Path $gitDir).Path -Parent
            $mainNm = Join-Path $mainRoot 'tests\node_modules'
            if (Test-Path -LiteralPath $mainNm) {
                New-Item -ItemType Junction -Path $nm -Target $mainNm | Out-Null
            }
        }
    }
    Write-Output "`n=== Playwright tests ($Site) ==="
    Push-Location $repo
    try {
        & node tests\test-site-scripts.mjs $Site
        if ($LASTEXITCODE -ne 0) { throw "Playwright tests failed for $Site" }
    } finally { Pop-Location }
}

# 4. Run VoiceGrid dotnet test + profile validation if -VoiceGridRoot is set.
if ($VoiceGridRoot -and -not $SkipVoiceGridTests) {
    Write-Output "`n=== VoiceGrid tests & profile validation ==="
    Push-Location $VoiceGridRoot
    try {
        & dotnet test --no-restore
        if ($LASTEXITCODE -ne 0) { throw 'VoiceGrid dotnet test failed' }
        & dotnet run --project src\VoiceGrid.Cli --no-restore -- validate profiles\sample
        if ($LASTEXITCODE -ne 0) { throw 'VoiceGrid profile validation failed' }
    } finally { Pop-Location }
}

# 5. Optionally import the verified .gridset into a running Grid 3.
if ($Import) {
    Write-Output "`n=== Importing $($config.Output) into Grid 3 ==="
    & pwsh -NoProfile -File (Join-Path $PSScriptRoot 'import-gridset.ps1') -GridSet $gridset -NoBuild
    if ($LASTEXITCODE -ne 0) { throw "import-gridset.ps1 failed for $gridset" }
}

Write-Output "`nALL CHECKS PASSED for $Site."
