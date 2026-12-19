#requires -Version 7.2
<#
.SYNOPSIS
Kaplan Street View archive for the owner's licensed December 2026 run.
.DESCRIPTION
Use -Run to start or resume, -Pause to stop after the in-flight group,
-Watch for counts, or -Status for one snapshot. -Limit includes all prior
image attempts in this archive. Never reset or copy the ledger to start over.
Keep this folder on the same machine. The cap assumes no other billable activity.
#>
[CmdletBinding(DefaultParameterSetName='Status')]
param(
    [Parameter(ParameterSetName='Run',Mandatory)][switch]$Run,
    [Parameter(ParameterSetName='Pause',Mandatory)][switch]$Pause,
    [Parameter(ParameterSetName='Watch',Mandatory)][switch]$Watch,
    [Parameter(ParameterSetName='Status')][switch]$Status,
    [Parameter(ParameterSetName='Run')][switch]$MetadataOnly,
    [ValidateRange(1,9984)][int]$Limit=9984,
    [ValidateRange(1,32)][int]$BatchSize=16,
    [ValidateRange(100,60000)][int]$BatchDelayMs=250,
    [ValidateRange(1,100)][int]$CoolEvery=16,
    [ValidateRange(1,3600)][int]$CoolSeconds=3,
    [ValidateRange(0,6)][int]$MaxRetries=3
)
$ErrorActionPreference='Stop'
$root = Split-Path $PSScriptRoot
$month='2026-12'
$cap=9984
$dir = Join-Path $root "review/kaplan-streetview/$month"
. "$PSScriptRoot/KaplanStreetView-Queue.ps1"
if (!$Run) {
    if (!(Test-Path "$dir/status.json")) { 'No run yet.'; return }
    if ($Pause) { Write-KaplanFile "$dir/pause" 'pause'; 'Pause requested. Resume with -Run.'; return }
    do {
        $snapshot = Get-Content -Raw -LiteralPath "$dir/status.json" | ConvertFrom-Json
        if (!$Watch) { $snapshot; break }
        if ($last -ne $snapshot.updatedUtc) { $snapshot.message; $last = $snapshot.updatedUtc }
        if ($snapshot.finished) { break }
        Start-Sleep -Seconds 2
    } while ($true)
    return
}
$null = [IO.Directory]::CreateDirectory($dir)
try { $lock = [IO.File]::Open("$dir/run.lock",'OpenOrCreate','ReadWrite','None') }
catch { throw 'Another archive process is running or the directory is locked.' }
try {
    foreach ($sub in 'points','images') { $null=[IO.Directory]::CreateDirectory("$dir/$sub") }
    if (Test-Path "$dir/pause") { Remove-Item -LiteralPath "$dir/pause" }
    $mapPath = Join-Path $root 'world/generated/placement.json'
    $mapHash = (Get-FileHash -LiteralPath $mapPath).Hash
    if (!(Test-Path "$dir/plan.json")) {
        if (Test-Path "$dir/status.json") { throw 'Missing original plan. Restore the archive.' }
        $map = Get-Content -Raw -LiteralPath $mapPath | ConvertFrom-Json
        $points = @(Get-KaplanPoints $map.roads)
        if (!$points.Count) { throw 'No road positions found.' }
        $plan = @{version=1;hash=$mapHash;points=$points;month=$month;cap=$cap}
        Write-KaplanFile "$dir/plan.json" ($plan | ConvertTo-Json -Depth 6 -Compress)
    }
    $plan = Get-Content -Raw -LiteralPath "$dir/plan.json" | ConvertFrom-Json
    if ($plan.hash -ne $mapHash -or $plan.cap -ne $cap -or $plan.month -ne $month) {
        throw 'Archive plan or map changed. Keep the existing ledger and restore the saved plan.'
    }
    $prior = if (Test-Path "$dir/status.json") { Get-Content -Raw "$dir/status.json" | ConvertFrom-Json }
    $reserved = 0
    if (Test-Path "$dir/attempts.txt") {
        foreach ($line in [IO.File]::ReadAllLines("$dir/attempts.txt")) {
            if ($line -notmatch '^\d+$' -or [int]$line -le $reserved -or [int]$line -gt $cap) { throw 'Check the attempt ledger.' }
            $reserved = [int]$line
        }
    }
    if ($reserved -lt [int]$prior.reserved -or ($reserved -eq 0 -and [IO.Directory]::GetFiles("$dir/images",'*.jpg').Count)) {
        throw 'Attempt ledger missing or incomplete. Check usage before resuming.'
    }
    $state = [ordered]@{
        phase='Planning';month=$month;points=$plan.points.Count;checked=0;panoramas=0;missing=0
        saved=[int]$prior.saved;reserved=$reserved;remaining=$cap-$reserved;cap=$cap;limit=$Limit
        retries=[int]$prior.retries;unavailable=0;finished=$false;updatedUtc='';message=''
    }
    $handler=[Net.Http.HttpClientHandler]::new()
    $handler.AllowAutoRedirect=$false
    $handler.UseCookies=$false
    $client=[Net.Http.HttpClient]::new($handler)
    $client.Timeout=[TimeSpan]::FromSeconds(25)
    $client.MaxResponseContentBufferSize=4MB
    . "$PSScriptRoot/Set-KaplanStreetViewKey.ps1"
    $apiKey=[Uri]::EscapeDataString([Kaplan.StreetViewKey]::Load())
    if (!$apiKey) { throw 'Run Set-KaplanStreetViewKey.ps1 first.' }
    Write-KaplanProgress 'Loading checkpoints'
    $pans=[Collections.Generic.Dictionary[string,object]]::new([StringComparer]::Ordinal)
    function Add-KaplanPoint($Entry) {
        $state.checked++
        if (!$Entry.metadata) { $state.missing++; return }
        $id = $Entry.metadata.pano_id
        if ($Entry.distanceM -gt 12) { $state.missing++; return }
        if (!$pans.ContainsKey($id) -or $pans[$id].distanceM -gt $Entry.distanceM) { $pans[$id]=$Entry }
        $state.panoramas=$pans.Count
    }
    $todo = [Collections.Generic.List[object]]::new()
    for ($i=0; $i -lt $plan.points.Count; $i++) {
        $point = $plan.points[$i]
        $file = "$dir/points/$i.json"
        if ([IO.File]::Exists($file)) {
            Add-KaplanPoint (ConvertFrom-Json -InputObject ([IO.File]::ReadAllText($file)))
        } else {
            $todo.Add(@{i=$i;point=$point;file=$file;tries=0;query="/metadata?location=$($point.location)"})
        }
    }
    Write-KaplanProgress 'Metadata'
    Invoke-KaplanQueue $todo 'Metadata' {
        param($item,$answer)
        $p=$item.point
        $entry=[ordered]@{index=$item.i;point=$p;metadata=$answer.meta;reason=$answer.reason}
        if ($answer.meta) {
            $dx=($answer.meta.location.lng-$p.lng)*96482.85
            $dy=($answer.meta.location.lat-$p.lat)*110852.73
            $entry.distanceM=[Math]::Round([Math]::Sqrt($dx*$dx+$dy*$dy),2)
        }
        Write-KaplanFile $item.file ($entry | ConvertTo-Json -Depth 8 -Compress)
        Add-KaplanPoint $entry
    }
    if ($MetadataOnly) { $state.finished=$true; Write-KaplanProgress 'Metadata complete'; return }
    if (!$pans.Count) { throw 'No nearby panoramas found.' }
    . "$PSScriptRoot/KaplanStreetView-Images.ps1"
} catch {
    $why=$_.Exception.Message
    if ($why -notmatch '^(Stopped on |Pause requested|Billing month changed|No nearby panoramas|Run Set-Kaplan)' -or $why.Contains('key=')) {
        $why = "Local error at $($_.InvocationInfo.ScriptLineNumber) ($($_.Exception.GetType().Name))"
    }
    if ($state) { $state.finished=$true; Write-KaplanProgress $why }
    if ($why -ne 'Pause requested') { throw $why }
} finally {
    $apiKey=$null
    if ($client) { $client.Dispose() }
    $lock.Dispose()
}
