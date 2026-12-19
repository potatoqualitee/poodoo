#requires -Version 7.2
# Run in a fresh pwsh process. The fixture has neither an API key nor a live transport.
$ErrorActionPreference='Stop'
$testDir=Join-Path ([IO.Path]::GetTempPath()) ('kaplan-archive-'+[guid]::NewGuid().ToString())
$null=New-Item -ItemType Directory -Path "$testDir/scripts","$testDir/world/generated"
@'
{"roads":[{"points":[[0,0],[0,26],[27,26]],"id":"s1","name":"Synthetic one"},{"points":[[0,10],[14,10]],"id":"s2","name":"Synthetic two"}]}
'@ | Set-Content "$testDir/world/generated/placement.json"
foreach ($file in 'KaplanStreetView-Images.ps1','KaplanStreetView-Queue.ps1','Save-KaplanStreetView.ps1','Test-KaplanStreetViewArchive.ps1') {
    $source=Get-Content -Raw -LiteralPath (Join-Path $PSScriptRoot "../scripts/$file")
    $source=$source.Replace('[Kaplan.StreetViewKey]::Load()',"'DUMMY_TOKEN'").Replace('$client.GetAsync($uri)',"throw 'Live HTTP is disabled'")
    # Keep the production date guard intact outside this isolated fixture.
    $source.Replace('if ($pacific.ToString(''yyyy-MM'') -ne $month)','if ($false)') | Set-Content -LiteralPath "$testDir/scripts/$file"
}
'# No credential store in the fixture.' | Set-Content "$testDir/scripts/Set-KaplanStreetViewKey.ps1"
@'
function Start-KaplanRequest($Query){
 $response=[Net.Http.HttpResponseMessage]::new()
 if($Query.StartsWith('/metadata')){
    $lat,$lng=$Query.Split('=')[1].Split(',')
    $j=@{location=@{lat=[double]$lat;lng=[double]$lng};status='OK';date='2024-06';pano_id=('fake'+$lat+$lng).Replace('.','')} | ConvertTo-Json
    $response.Content=[Net.Http.StringContent]::new($j)
 }else{
    $bytes=[byte[]]::new(1200)
    $bytes[0]=255;$bytes[1]=216;$bytes[-2]=255;$bytes[-1]=217
    $response.Content=[Net.Http.ByteArrayContent]::new($bytes)
    $response.Content.Headers.ContentType=[Net.Http.Headers.MediaTypeHeaderValue]::new('image/jpeg')
 }
 if($global:kaplanMockFailure){$global:kaplanMockFailure=$false;$response.StatusCode=503}
 if($global:kaplanMockDenied){$response.StatusCode=403}
 return [Threading.Tasks.Task]::FromResult($response)
}
'@ | Add-Content "$testDir/scripts/KaplanStreetView-Queue.ps1"
$global:kaplanMockFailure=$true
& "$testDir/scripts/Save-KaplanStreetView.ps1" -Run -MetadataOnly -BatchSize 3
$t=$testDir
$ps="$t/scripts/Save-KaplanStreetView.ps1"
$global:kaplanMockFailure=$true
& $ps -Run -Limit 5 -BatchSize 2
$s=& $ps -Status
if ($s.reserved -ne 5 -or $s.saved -ne 4 -or $s.retries -ne 2){throw 'bad counts'}
& $ps -Run -Limit 5
if ((& $ps -Status).saved -ne 4){throw 'resume'}
$global:kaplanMockDenied=$true
try {& $ps -Run -Limit 6;throw 'denial ignored'}catch{ if($_.Exception.Message -notmatch '403'){throw} }
$global:kaplanMockDenied=$false
& $ps -Run -Limit 10 -BatchSize 3
$s=& $ps -Status
if ($s.reserved -ne 10 -or $s.saved -ne 8){throw 'cap failed'}
if (Get-ChildItem "$t/review" -Recurse -Filter *.json | Select-String 'DUMMY_TOKEN'){throw 'secret output'}
"PASS synthetic download, retry, hash-checked resume, auth stop, budget, token exclusion"
$dir="$t/review/kaplan-streetview/2026-12"
$handle=[IO.File]::Open("$dir/run.lock",'OpenOrCreate','ReadWrite','None')
try {
    try { & $ps -Run; throw 'lock failed' } catch { if($_.Exception.Message -notlike 'Another archive*'){throw} }
} finally { $handle.Dispose() }
& $ps -Pause
if(!(Test-Path "$dir/pause")){throw 'pause marker missing'}
& $ps -Run -Limit 10
if ((Test-Path "$dir/pause") -or (& $ps -Status).reserved -ne 10) {throw 'bad resume'}
'PASS lock and pause marker'
$report=& "$t/scripts/Test-KaplanStreetViewArchive.ps1" -Index
if ($report.verified -ne 8 -or $report.uniqueViews -ne 8 -or $report.uniqueImages -ne 1) {throw 'archive verification failed'}
'PASS archive verification, duplicate byte count and index'
