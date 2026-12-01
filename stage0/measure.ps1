# BreezeCast Stage 0: measure the test page's CPU, memory and GPU use.
#   .\measure.ps1 -Launch                         opens the test page in its own Edge profile
#   .\measure.ps1 -Label "3 cams 720p + encoder"   measures for 30 s and appends to results.csv
#   -NoGpu skips GPU counters: sampling them slows the Intel GPU and skews the result.
param([switch]$Launch, [switch]$NoGpu, [string]$Query = "", [string]$Label = "unnamed", [int]$Seconds = 30)

$profileDir = Join-Path $env:TEMP "breezecast-stage0-clean"

if ($Launch) {
    $page = "file:///" + ((Resolve-Path (Join-Path $PSScriptRoot "spike.html")).Path -replace '\\', '/')
    $edge = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
    # InPrivate + no extensions/sync: otherwise Edge signs in and syncs the user's extensions into the test profile.
    Start-Process $edge -ArgumentList "--user-data-dir=`"$profileDir`"", "--inprivate", "--disable-extensions", "--disable-sync",
        "--disable-features=msImplicitSignin,msEdgeSync", "--no-first-run", "--remote-debugging-port=9333", "--start-maximized", "`"$page$Query`""
    return
}

# The test Edge = the browser process started with our profile, plus all its child processes.
function Get-TestPids {
    $all = Get-CimInstance Win32_Process -Filter "Name='msedge.exe'"
    $ids = @($all | Where-Object { $_.CommandLine -like "*breezecast-stage0*" -and $_.CommandLine -notlike "*--type=*" } | ForEach-Object ProcessId)
    do {
        $more = @($all | Where-Object { $ids -contains $_.ParentProcessId -and $ids -notcontains $_.ProcessId } | ForEach-Object ProcessId)
        $ids += $more
    } while ($more.Count)
    $ids
}
function Get-CpuSeconds($ids) {
    $h = @{}
    Get-Process -Id $ids -ErrorAction SilentlyContinue | ForEach-Object { $h[$_.Id] = $_.TotalProcessorTime.TotalSeconds }
    $h
}

$ids = Get-TestPids
if (-not $ids) { Write-Error "Test Edge is not running. Start it with: .\measure.ps1 -Launch"; exit 1 }
$cores = (Get-CimInstance Win32_ComputerSystem).NumberOfLogicalProcessors

$start = Get-CpuSeconds $ids
$t0 = Get-Date
Write-Host "Measuring '$Label' for $Seconds s... leave the test running."
$counters = @('\Processor(_Total)\% Processor Time')
if (-not $NoGpu) { $counters += '\GPU Engine(*engtype_3D)\Utilization Percentage', '\GPU Engine(*engtype_VideoEncode)\Utilization Percentage', '\GPU Engine(*engtype_VideoDecode)\Utilization Percentage' }
$samples = Get-Counter -Counter $counters -SampleInterval 1 -MaxSamples $Seconds -ErrorAction SilentlyContinue
$elapsed = ((Get-Date) - $t0).TotalSeconds
$end = Get-CpuSeconds (Get-TestPids)

$used = 0
foreach ($id in $end.Keys) { $used += $end[$id] - ($(if ($start.ContainsKey($id)) { $start[$id] } else { 0 })) }

function Avg($pattern) {
    $per = foreach ($s in $samples) { ($s.CounterSamples | Where-Object Path -like $pattern | Measure-Object CookedValue -Sum).Sum }
    [math]::Round(($per | Measure-Object -Average).Average, 1)
}
$mem = (Get-Process -Id (Get-TestPids) -ErrorAction SilentlyContinue | Measure-Object PrivateMemorySize64 -Sum).Sum

$row = [pscustomobject]@{
    Time          = Get-Date -Format "yyyy-MM-dd HH:mm"
    Label         = $Label
    EdgeCpuPct    = [math]::Round($used / ($elapsed * $cores) * 100, 1)
    MachineCpuPct = Avg "*processor(_total)*"
    MemoryMB      = [math]::Round($mem / 1MB)
    Gpu3DPct      = Avg "*engtype_3d*"
    GpuEncodePct  = Avg "*engtype_videoencode*"
    GpuDecodePct  = Avg "*engtype_videodecode*"
}
$row | Format-List
try { $row | Export-Csv (Join-Path $PSScriptRoot "results.csv") -Append -NoTypeInformation } catch { Write-Warning "results.csv is locked (open in another app?) - result not saved" }
Write-Host "On Intel graphics, hardware H.264 encoding shows under GpuDecodePct (the same video engine does both)."
