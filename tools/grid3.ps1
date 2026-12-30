# Runs Grid 3 on a test machine without computer use: status, open, import, picture, close.
# Not for the user's own device. Presses go through tools\grid3-click.ps1 (installed once, as administrator).
# Trap: Open on the Users screen opens the profile that is already selected. -User checks it in Grid 3's log.
# Exit 0 = done, 1 = stopped, with the reason. It never ends the process by force: Grid 3 may be saving or syncing.
# Usage: pwsh -NoProfile -File tools\grid3.ps1 open -User <profile>
#        pwsh -NoProfile -File tools\grid3.ps1 import -GridSet grids\Muse.gridset
#        pwsh -NoProfile -File tools\grid3.ps1 picture -Out C:\temp\grid3.png
param(
    [Parameter(Mandatory, Position = 0)][ValidateSet('status', 'open', 'import', 'picture', 'close')][string]$Action,
    [string]$User,
    [string]$GridSet,
    [string]$Out = (Join-Path ([IO.Path]::GetTempPath()) 'grid3.png'),
    [string]$ProcessName = 'Grid 3'   # another name only to test 'picture' and 'close' on a test window
)
$ErrorActionPreference = 'Stop'
$gridExe = 'C:\Program Files (x86)\Smartbox\Grid 3\Grid 3.exe'
$log = 'C:\Users\Public\Documents\Sensory Software\Diagnostic Logs\Grid 3.log'
$usersTitle = 'Grid 3 - Users'
Add-Type -AssemblyName System.Drawing
Add-Type @'
using System; using System.Runtime.InteropServices;
public static class Grid3Window {
    [StructLayout(LayoutKind.Sequential)] public struct Rect { public int Left, Top, Right, Bottom; }
    [DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr context);
    [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr window, out Rect rect);
    [DllImport("user32.dll")] public static extern uint GetDpiForWindow(IntPtr window);
    [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr window);
    [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr window, IntPtr hdc, uint flags);
}
'@
[void][Grid3Window]::SetProcessDpiAwarenessContext([IntPtr]-4)   # physical pixels, as grid3-click uses

function Stop-Here([string]$why) { Write-Output "STOPPED: $why"; exit 1 }
function Get-Grid { Get-Process -Name $ProcessName -ErrorAction SilentlyContinue | Where-Object MainWindowHandle -ne 0 | Select-Object -First 1 }
function Wait-For([int]$seconds, [scriptblock]$test) {
    $until = (Get-Date).AddSeconds($seconds)
    do { if (& $test) { return $true }; Start-Sleep -Milliseconds 500 } while ((Get-Date) -lt $until)
    $false
}
function Get-Rect($grid) {
    $r = [Grid3Window+Rect]::new()
    if (-not [Grid3Window]::GetWindowRect($grid.MainWindowHandle, [ref]$r)) { Stop-Here 'Windows gave no window position.' }
    $r
}
$locked = [bool](Get-Process LogonUI -ErrorAction SilentlyContinue)
$grid = Get-Grid

switch ($Action) {
    'status' {
        Write-Output "locked: $locked"
        Write-Output "window: $(if ($grid) { $grid.MainWindowTitle } else { 'not running' })"
    }
    'open' {
        if ($locked) { Stop-Here 'The screen is locked. A person unlocks it.' }
        if (-not $grid) {
            # explorer.exe starts it as a double-click does, outside this shell.
            explorer.exe $gridExe
            if (-not (Wait-For 60 { (Get-Grid).MainWindowTitle })) { Stop-Here 'Grid 3 showed no window in 60 s.' }
        }
        $grid = Get-Grid
        if ($grid.MainWindowTitle -ne $usersTitle) { Write-Output "Already past the Users screen: $($grid.MainWindowTitle)"; break }
        Start-Sleep -Seconds 2
        # Open sits 67 x 32 px (at 96 dpi) in from the bottom right corner of the Users window (seen 2026-12-30).
        $r = Get-Rect $grid
        $scale = [Grid3Window]::GetDpiForWindow($grid.MainWindowHandle) / 96
        $before = (Get-Item -LiteralPath $log).Length
        & pwsh -NoProfile -File (Join-Path $PSScriptRoot 'grid3-click.ps1') -X ([int]($r.Right - 67 * $scale)) -Y ([int]($r.Bottom - 32 * $scale))
        if ($LASTEXITCODE) { Stop-Here 'The press on Open did not go through.' }
        if (-not (Wait-For 30 { $t = (Get-Grid).MainWindowTitle; $t -and $t -ne $usersTitle })) { Stop-Here 'Still on the Users screen after the press.' }
        Write-Output "Open: $((Get-Grid).MainWindowTitle)"
        if ($User) {
            $seen = Wait-For 30 {
                $s = [IO.File]::Open($log, 'Open', 'Read', 'ReadWrite'); [void]$s.Seek($before, 'Begin')
                $reader = [IO.StreamReader]::new($s); $new = $reader.ReadToEnd(); $reader.Dispose()
                $new -match ('\\Users\\' + [regex]::Escape($User) + '\\')
            }
            if (-not $seen) { Stop-Here "Grid 3's log does not name the profile '$User'. Check which profile is open before you import." }
            Write-Output "Profile: $User"
        }
    }
    'import' {
        if (-not $GridSet) { Stop-Here 'Give -GridSet.' }
        if (-not $grid -or $grid.MainWindowTitle -eq $usersTitle) { Stop-Here 'Open a profile first: tools\grid3.ps1 open' }
        & pwsh -NoProfile -File (Join-Path $PSScriptRoot 'import-gridset.ps1') -GridSet $GridSet -NoBuild
        if ($LASTEXITCODE) { Stop-Here 'The import script failed.' }
    }
    'picture' {
        if (-not $grid) { Stop-Here "$ProcessName is not running." }
        if ([Grid3Window]::IsIconic($grid.MainWindowHandle)) { Stop-Here 'The window is minimised.' }
        $r = Get-Rect $grid
        $bmp = [Drawing.Bitmap]::new($r.Right - $r.Left, $r.Bottom - $r.Top)
        $g = [Drawing.Graphics]::FromImage($bmp)
        $hdc = $g.GetHdc()
        # PrintWindow draws this window only, so no other window gets into the picture. 2 = PW_RENDERFULLCONTENT.
        $drawn = [Grid3Window]::PrintWindow($grid.MainWindowHandle, $hdc, 2)
        $g.ReleaseHdc($hdc); $g.Dispose()
        $colors = [Collections.Generic.HashSet[int]]::new()
        for ($x = 20; $x -lt $bmp.Width - 20; $x += 23) { for ($y = 20; $y -lt $bmp.Height - 20; $y += 23) { [void]$colors.Add($bmp.GetPixel($x, $y).ToArgb()) } }
        if (-not $drawn -or $colors.Count -lt 2) { $bmp.Dispose(); Stop-Here 'Windows drew an empty picture.' }
        $bmp.Save($Out); $bmp.Dispose()
        Write-Output "Picture: $Out"
        Write-Output "Pixel 0,0 is screen point $($r.Left),$($r.Top). Add it to a picture point to get -X -Y for grid3-click.ps1."
    }
    'close' {
        if (-not $grid) { Write-Output "$ProcessName is not running."; break }
        [void]$grid.CloseMainWindow()
        if (-not (Wait-For 30 { -not (Get-Process -Id $grid.Id -ErrorAction SilentlyContinue) })) { Stop-Here "$ProcessName is still open after 30 s. Look for a question on its screen." }
        Write-Output "$ProcessName is closed."
    }
}
