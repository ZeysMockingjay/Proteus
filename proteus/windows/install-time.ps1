# Measures how long the installer takes, in turns with the one of the last release:
#   ./install-time.ps1 -New <path of the new -setup.exe> [-Rounds 5]
# "first" is on a computer without Proteus, "update" over the version that is there. The first round of
# each doesn't count: Windows looks through a new file before it starts it.
param([Parameter(Mandatory)] [string] $New, [int] $Rounds = 5)
$ErrorActionPreference = 'Stop'
$old = Join-Path $env:TEMP 'proteus-last'
Remove-Item -Recurse -Force $old -ErrorAction Ignore
gh release download --repo ZeysMockingjay/Proteus --pattern '*-setup.exe' --dir $old
$files = [ordered]@{ old = (Get-ChildItem "$old/*-setup.exe").FullName; new = $New }
$folder = "$env:LOCALAPPDATA\Programs\Proteus"
$quiet = '/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART'

function Remove-Proteus {
    if (Test-Path "$folder\unins000.exe") { Start-Process -Wait "$folder\unins000.exe" -ArgumentList $quiet }
    # The uninstaller goes on in a copy of itself
    for ($i = 0; $i -lt 60 -and (Test-Path "$folder\Proteus.exe"); $i++) { Start-Sleep -Milliseconds 500 }
    Start-Sleep 2
}
function Measure-Install($file) {
    $time = Measure-Command { $script:p = Start-Process -PassThru -Wait $file -ArgumentList ($quiet + '/CURRENTUSER') }
    if ($p.ExitCode -ne 0 -or -not (Test-Path "$folder\Proteus.exe")) { throw "$file did not install: $($p.ExitCode)" }
    $time.TotalSeconds
}
$times = @{}
for ($round = 0; $round -le $Rounds; $round++) {
    foreach ($name in $files.Keys) {
        Remove-Proteus
        $first = Measure-Install $files[$name]
        $update = Measure-Install $files[$name]
        if ($round) { $times["$name first"] += , $first; $times["$name update"] += , $update }
    }
}
function Get-Median($list) { $s = @($list | Sort-Object); $s[[math]::Floor($s.Count / 2)] }
$out = @('| installer | size | first (median, slowest) | update (median, slowest) |', '|---|---|---|---|')
foreach ($name in $files.Keys) {
    $cells = foreach ($kind in 'first', 'update') { $t = $times["$name $kind"]; '{0:n1} s, {1:n1} s' -f (Get-Median $t), ($t | Measure-Object -Maximum).Maximum }
    $out += '| {0} | {1:n1} MB | {2} | {3} |' -f (Split-Path -Leaf $files[$name]), ((Get-Item $files[$name]).Length / 1MB), $cells[0], $cells[1]
}
$out
if ($env:GITHUB_STEP_SUMMARY) { $out >> $env:GITHUB_STEP_SUMMARY }
