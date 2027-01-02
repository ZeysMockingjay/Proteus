# Clicks through the setup like a person and takes pictures of each page, then checks what it did:
#   ./setup-pictures.ps1 -Setup <path of the -setup.exe>
# Fails if the normal wizard shows instead of our window, if the icon on the desktop is missing, if the logo stands
# still, or if it can't be removed again.
param([Parameter(Mandatory)] [string] $Setup)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms, System.Drawing, UIAutomationClient, UIAutomationTypes
Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public static class Mouse { [DllImport("user32.dll")] public static extern void mouse_event(uint how, uint x, uint y, uint data, UIntPtr more); [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr window, uint message, IntPtr w, IntPtr l); }'
New-Item -ItemType Directory -Force pictures | Out-Null
$folder = "$env:LOCALAPPDATA\Programs\Proteus"
$failed = @()

if (Test-Path "$folder\unins000.exe") {
    Start-Process -Wait "$folder\unins000.exe" -ArgumentList '/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART'
    for ($i = 0; $i -lt 60 -and (Test-Path "$folder\Proteus.exe"); $i++) { Start-Sleep -Milliseconds 500 }
    Start-Sleep 2
}
function Get-Wizard($class = 'TWizardForm') {
    # The window belongs to a second process, which the first one starts
    $root = [System.Windows.Automation.AutomationElement]::RootElement
    $kind = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ClassNameProperty, $class)
    $root.FindFirst('Children', $kind)
}
function Wait-Wizard($class) {
    for ($i = 0; $i -lt 60; $i++) { if ($w = Get-Wizard $class) { return $w }; Start-Sleep -Milliseconds 500 }
    throw "no window of the kind $class"
}
function Get-Picture($wizard, $name) {
    $r = $wizard.Current.BoundingRectangle
    $picture = New-Object System.Drawing.Bitmap([int]$r.Width, [int]$r.Height)
    $pen = [System.Drawing.Graphics]::FromImage($picture)
    $pen.CopyFromScreen([int]$r.X, [int]$r.Y, 0, 0, $picture.Size)
    $pen.Dispose()
    if ($name) { $picture.Save("$PWD\pictures\$name.png") }
    $picture
}
function Get-Brightness($p) {
    $sum = 0; $n = 0
    for ($x = 5; $x -lt $p.Width; $x += 9) { for ($y = 40; $y -lt $p.Height; $y += 9) { $sum += $p.GetPixel($x, $y).GetBrightness(); $n++ } }
    $sum / $n
}
function Test-Button($wizard, $name) {
    # (a part that goes away while it is asked is an error)
    try { [bool] ($wizard.FindAll('Descendants', [System.Windows.Automation.Condition]::TrueCondition) | Where-Object { $_.Current.Name -eq $name -and -not $_.Current.IsOffscreen }) } catch { $false }
}
function Push-Button($wizard, $names) {
    $buttons = $wizard.FindAll('Descendants', (New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::IsEnabledProperty, $true)))
    foreach ($b in $buttons) {
        if ($b.Current.ClassName -like '*Button*' -and $names -contains ($b.Current.Name -replace '[&>< ]', '')) {
            # With the mouse. Pressed through UI Automation, it only comes back when everything after it is done.
            $r = $b.Current.BoundingRectangle
            if ($b.Current.IsOffscreen -or $r.Width -lt 1) { continue }
            $name = $b.Current.Name
            [System.Windows.Forms.Cursor]::Position = New-Object System.Drawing.Point([int]($r.X + $r.Width / 2), [int]($r.Y + $r.Height / 2))
            Start-Sleep -Milliseconds 300
            [Mouse]::mouse_event(2, 0, 0, 0, [UIntPtr]::Zero)
            Start-Sleep -Milliseconds 60
            [Mouse]::mouse_event(4, 0, 0, 0, [UIntPtr]::Zero)
            for ($k = 0; $k -lt 40; $k++) {
                Start-Sleep -Milliseconds 100
                try { if ($b.Current.IsOffscreen -or $b.Current.Name -ne $name) { return $true } } catch { return $true }
            }
            Write-Output "::warning::The mouse did nothing at `"$name`"" | Out-Host
            [Mouse]::PostMessage([IntPtr] $b.Current.NativeWindowHandle, 0xF5, [IntPtr]::Zero, [IntPtr]::Zero) | Out-Null
            return $true
        }
    }
    $false
}

# "Install for everyone" starts the setup once more, and that one no longer has this word
$word = 'Install for everyone on this computer'
Start-Process $Setup -ArgumentList '/CURRENTUSER', '/LOG=setup0.log'
$wizard = Wait-Wizard 'TWizardForm'
Start-Sleep 2
if (-not (Push-Button $wizard @($word -replace ' ', ''))) { throw "no button `"$word`"" }
$isThere = $false
for ($i = 0; $i -lt 40 -and -not $isThere; $i++) {
    Start-Sleep -Milliseconds 500
    $wizard = Get-Wizard
    $isThere = $wizard -and (Test-Button $wizard 'Install') -and -not (Test-Button $wizard $word)
}
if ($isThere) { Start-Sleep 1; (Get-Picture $wizard 'setup-0-everyone').Dispose(); $null = Push-Button $wizard @('Close') }
else { $failed += 'the setup for everyone did not start' }
for ($i = 0; $i -lt 20 -and (Get-Wizard); $i++) { Start-Sleep -Milliseconds 500 }
Get-Process | Where-Object { $_.Name -like 'Proteus-*-setup*' } | Stop-Process -Force
Select-String -Path setup0.log -Pattern 'For everyone|did not work' | ForEach-Object { $_.Line }

Start-Process $Setup -ArgumentList '/CURRENTUSER', '/LOG=setup.log'
$wizard = Wait-Wizard 'TWizardForm'
Start-Sleep 2
$first = Get-Picture $wizard 'setup-1-start'
$bright = Get-Brightness $first
Write-Output ("brightness of the first page: {0:n2}, {1} x {2}" -f $bright, $first.Width, $first.Height)
if ($bright -gt 0.2) { $failed += 'the setup is not dark' }
# One press of our button, and it installs. The normal wizard would have needed three.
if (-not (Push-Button $wizard @('Install'))) { throw 'no button "Install"' }
Start-Sleep -Milliseconds 350
# The logo lies in the upper half. Pictures of it, as fast as they come.
$seen = @{}; $count = 0; $empty = 0
$since = Get-Date
while (((Get-Date) - $since).TotalSeconds -lt 90) {
    $p = Get-Picture $wizard $(if ($count -in 2, 10, 20) { "setup-3-installing$count" })
    $sum = 0.0; $most = 0.0
    for ($x = [int]($p.Width * 0.42); $x -lt $p.Width * 0.58; $x += 3) { for ($y = [int]($p.Height * 0.15); $y -lt $p.Height * 0.46; $y += 3) { $v = $p.GetPixel($x, $y).GetBrightness(); $sum += $v; if ($v -gt $most) { $most = $v } } }
    $p.Dispose()
    if (Test-Button $wizard 'Open Proteus') { break }
    $count++
    if ($most -lt 0.5) { $empty++ } else { $seen[[math]::Round($sum, 1)] = 1 }
}
Write-Output "pictures while installing: $count, with different light: $($seen.Count), without the logo: $empty"
if ($count -gt 4 -and $seen.Count -lt 3) { $failed += 'the light of the logo stands still' }
(Get-Picture $wizard 'setup-4-end').Dispose()
$null = Push-Button $wizard @('OpenProteus')
Start-Sleep 6
# Installed again while Proteus is open: it has to say so, close it, and go on
Start-Process $Setup -ArgumentList '/CURRENTUSER', '/LOG=setup2.log'
$wizard = Wait-Wizard 'TWizardForm'
Start-Sleep 2
(Get-Picture $wizard 'setup-5-update').Dispose()
if (-not (Push-Button $wizard @('Update'))) { throw 'no button "Update"' }
$isAsked = $false; $isDone = $false
for ($i = 0; $i -lt 120 -and -not $isDone; $i++) {
    Start-Sleep -Milliseconds 500
    if (-not $isAsked -and (Test-Button $wizard 'Close Proteus and go on')) {
        $isAsked = $true
        Start-Sleep -Milliseconds 600
        (Get-Picture $wizard 'setup-6-open').Dispose()
        $null = Push-Button $wizard @('CloseProteusandgoon')
    }
    elseif (Test-Button $wizard 'Open Proteus') { $isDone = Push-Button $wizard @('Close') }
}
if (-not $isAsked) { $failed += 'it did not say that Proteus is open' }
if (-not $isDone) { $failed += 'the update did not end'; (Get-Picture $wizard 'setup-6-stuck').Dispose() }
Get-Process Proteus -ErrorAction Ignore | Stop-Process -Force
if (-not (Test-Path "$([Environment]::GetFolderPath('Desktop'))\Proteus.lnk")) { $failed += 'no icon on the desktop' }
Select-String -Path setup.log, setup2.log -Pattern 'The look|xception' | ForEach-Object { $_.Line }
# And away again
Start-Process "$folder\unins000.exe"
$wizard = Wait-Wizard 'TSetupForm'
Start-Sleep 2
(Get-Picture $wizard 'setup-7-remove').Dispose()
if (-not (Push-Button $wizard @('Remove'))) { throw 'no button "Remove"' }
for ($i = 0; $i -lt 60 -and (Test-Path "$folder\Proteus.exe"); $i++) {
    if ($i -eq 1 -and ($w = Get-Wizard 'TUninstallProgressForm')) { (Get-Picture $w 'setup-8-removing').Dispose() }
    Start-Sleep -Milliseconds 250
}
Start-Sleep 2
if (Test-Path "$folder\Proteus.exe") { $failed += 'it was not removed' }
if (Test-Path "$folder\setup") { $failed += 'the pictures of the setup are still there' }
Copy-Item setup.log, setup2.log pictures
if ($failed) { throw ($failed -join ', ') }
Write-Output 'our window, its logo moves, the icon is on the desktop, and it can be removed'
