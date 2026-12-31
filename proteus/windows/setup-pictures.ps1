# Clicks through the setup like a person and takes pictures of each page, then checks what it did:
#   ./setup-pictures.ps1 -Setup <path of the -setup.exe>
# Fails if the setup is light, if the icon on the desktop is missing, or if the logo stands still.
param([Parameter(Mandatory)] [string] $Setup)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms, System.Drawing, UIAutomationClient, UIAutomationTypes
New-Item -ItemType Directory -Force pictures | Out-Null
$folder = "$env:LOCALAPPDATA\Programs\Proteus"
$failed = @()

if (Test-Path "$folder\unins000.exe") {
    Start-Process -Wait "$folder\unins000.exe" -ArgumentList '/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART'
    for ($i = 0; $i -lt 60 -and (Test-Path "$folder\Proteus.exe"); $i++) { Start-Sleep -Milliseconds 500 }
    Start-Sleep 2
}
function Get-Wizard {
    # The window belongs to a second process, which the first one starts
    $root = [System.Windows.Automation.AutomationElement]::RootElement
    $kind = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ClassNameProperty, 'TWizardForm')
    $root.FindFirst('Children', $kind)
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
function Push-Button($wizard, $names) {
    $buttons = $wizard.FindAll('Descendants', (New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::IsEnabledProperty, $true)))
    foreach ($b in $buttons) {
        if ($b.Current.ClassName -like '*Button*' -and $names -contains ($b.Current.Name -replace '[&>< ]', '')) {
            $pattern = $null
            if ($b.TryGetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern, [ref] $pattern)) { $pattern.Invoke(); return $true }
        }
    }
    $false
}

Start-Process $Setup -ArgumentList '/CURRENTUSER', '/LOG=setup.log'
for ($i = 0; $i -lt 60 -and -not ($wizard = Get-Wizard); $i++) { Start-Sleep -Milliseconds 500 }
if (-not $wizard) { throw 'no window of the setup' }
Start-Sleep 1
$first = Get-Picture $wizard 'setup-1-start'
$bright = Get-Brightness $first
Write-Output ("brightness of the first page: {0:n2}" -f $bright)
if ($bright -gt 0.3) { $failed += 'the setup is not dark' }
for ($page = 0; $page -lt 5; $page++) {
    if ((Test-Path "$folder\Proteus.exe") -or -not (Push-Button $wizard @('Next', 'Install'))) { break }
    Start-Sleep -Milliseconds 350
    (Get-Picture $wizard "setup-2-page$page").Dispose()
}
# The logo lies in the lower half. Pictures of it, as fast as they come.
$seen = @{}; $count = 0; $empty = 0
$since = Get-Date
while (((Get-Date) - $since).TotalSeconds -lt 90) {
    $p = Get-Picture $wizard $(if ($count -in 2, 10, 20) { "setup-3-installing$count" })
    $sum = 0.0; $most = 0.0
    for ($x = [int]($p.Width * 0.42); $x -lt $p.Width * 0.58; $x += 3) { for ($y = [int]($p.Height * 0.45); $y -lt $p.Height * 0.8; $y += 3) { $v = $p.GetPixel($x, $y).GetBrightness(); $sum += $v; if ($v -gt $most) { $most = $v } } }
    $p.Dispose()
    $isDone = $wizard.FindAll('Descendants', [System.Windows.Automation.Condition]::TrueCondition) | Where-Object { $_.Current.Name -match '^&?Finish$' -and -not $_.Current.IsOffscreen }
    if ($isDone) { break }
    $count++
    if ($most -lt 0.5) { $empty++ } else { $seen[[math]::Round($sum, 1)] = 1 }
}
Write-Output "pictures while installing: $count, with different light: $($seen.Count), without the logo: $empty"
if ($count -gt 4 -and $seen.Count -lt 3) { $failed += 'the light of the logo stands still' }
(Get-Picture $wizard 'setup-4-end').Dispose()
$null = Push-Button $wizard @('Finish')
Start-Sleep 6
Get-Process Proteus -ErrorAction Ignore | Stop-Process -Force
if (-not (Test-Path "$([Environment]::GetFolderPath('Desktop'))\Proteus.lnk")) { $failed += 'no icon on the desktop' }
Select-String -Path setup.log -Pattern 'The logo|xception' | ForEach-Object { $_.Line }
if ($failed) { throw ($failed -join ', ') }
Write-Output 'the setup is dark, its logo moves, and the icon is on the desktop'
