#requires -Version 7.2
<#
.SYNOPSIS
Verify the December archive offline. -Index also writes a local search index.
#>
param([switch]$Index)
$ErrorActionPreference='Stop'
$root=Split-Path $PSScriptRoot
$dir=Join-Path $root 'review/kaplan-streetview/2026-12'
$folder=Join-Path $dir 'images'
$records=[IO.Directory]::GetFiles($folder,'*.json')
$hashes=[Collections.Generic.HashSet[string]]::new()
$angles=[Collections.Generic.HashSet[string]]::new()
$pano=[Collections.Generic.HashSet[string]]::new()
$months=[Collections.Generic.Dictionary[string,int]]::new()
$rows=[Collections.Generic.List[object]]::new()
$size=0L
$missing=0
$skipped=0
foreach ($json in $records) {
    $id=[IO.Path]::GetFileNameWithoutExtension($json)
    $raw=[IO.File]::ReadAllText($json)
    $a=ConvertFrom-Json -InputObject $raw
    if ($a.status -eq 'unavailable') { $skipped++; continue }
    $f=[IO.Path]::ChangeExtension($json,'jpg')
    $b=[IO.File]::ReadAllBytes($f)
    $hash=[Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($b))
    if ($id -cnotmatch '^k\d{5}-h\d{3}$' -or $id -cne $a.id -or $a.status -ne 'saved' -or
        $a.image -cne "$id.jpg" -or $a.metadata.pano_id -cne $a.request.pano -or
        $a.request.id -cne $id -or [int]$id.Substring(8) -ne $a.request.heading -or
        $a.sha256 -ne $hash -or $raw -match 'key=|apiKey' -or
        $b[0] -ne 255 -or $b[1] -ne 216 -or $b[-2] -ne 255 -or $b[-1] -ne 217) {
        throw "Pair mismatch at $id"
    }
    if (!$angles.Add("$($a.request.pano)/$($a.request.heading)")) { throw "Duplicate camera at $id" }
    $null=$hashes.Add($hash)
    $null=$pano.Add($a.request.pano)
    $size+=$b.Length
    $date=[string]$a.metadata.date
    if (!$date) { $missing++ } else { $months[$date]++ }
    $rows.Add([pscustomobject]@{id=$id;road=[string]$a.point.road;date=$date;heading=$a.request.heading})
    if ($rows.Count%1000 -eq 0) { Write-Host "Verified $($rows.Count) pairs" }
}
$s=Get-Content -Raw -LiteralPath "$dir/status.json" | ConvertFrom-Json
if ($s.finished -and ($s.saved -ne $rows.Count -or [IO.Directory]::GetFiles($folder,'*.jpg').Count -ne $rows.Count)) {
    throw 'Image count disagrees with the completed checkpoint. Check the directory before proceeding.'
}
$report=[ordered]@{
    verified=$rows.Count;uniqueImages=$hashes.Count;uniqueViews=$angles.Count;distinctPanos=$pano.Count
    noDate=$missing;unavailable=$skipped;imageBytes=$size;captureMonths=$months
}
if ($Index) {
    . "$PSScriptRoot/KaplanStreetView-Queue.ps1"
    $content=ConvertTo-Json -InputObject @($rows | Sort-Object road,id) -Compress -EscapeHandling EscapeHtml
    Write-KaplanFile "$dir/catalog.js" ("window.catalog=" + $content + ";")
    Write-KaplanFile "$dir/verification.json" ($report | ConvertTo-Json -Depth 4)
}
[pscustomobject]$report
