# Run only through Save-KaplanStreetView.ps1 after coverage is complete.
# Each bearing is a separate photo, identified by road sample and camera direction.
$views = [Collections.Generic.List[object]]::new()
$state.saved = 0
$ordered = @($pans.Values | Sort-Object index)
$existing = [Collections.Generic.List[object]]::new()
$pilot = Join-Path $root 'review/cushing-east-v01/views.json'
if (Test-Path -LiteralPath $pilot) {
    foreach ($old in (Get-Content -Raw -LiteralPath $pilot | ConvertFrom-Json)) {
        $existing.Add($old.request)
    }
}
# Opposite sides first. Distribute the additional diagonals across the map instead
# of spending the remainder in a single neighborhood. The seed fixes resume order.
$rng = [Random]::new(704)
$extra = @($ordered | Sort-Object { $rng.Next() })
foreach ($pass in 0,1,2,3) {
    $source = if ($pass -lt 2) { $ordered } else { $extra }
    foreach ($e in $source) {
        $turn = switch ($pass) {
            0 { 0 }
            1 { 180 }
            2 { if ($e.index % 2) { 55 } else { 235 } }
            3 { if ($e.index % 2) { 235 } else { 55 } }
        }
        $heading = ([int]$e.point.heading+$turn)%360
        $pano = $e.metadata.pano_id
        $already = $false
        foreach ($ref in $existing) {
            if ($ref.pano -ceq $pano -and [Math]::Abs((($heading-$ref.heading+540)%360)-180) -lt 12) {
                $already = $true
                break
            }
        }
        if ($already) { continue }
        $id = 'k{0:D5}-h{1:D3}' -f [int]$e.index,[int]$heading
        $base = "$dir/images/$id"
        if ([IO.File]::Exists("$base.json")) {
            $data = ConvertFrom-Json -InputObject ([IO.File]::ReadAllText("$base.json"))
            if ($data.id -cne $id -or $data.metadata.pano_id -cne $pano) { throw 'Pair mismatch' }
            if ($data.status -eq 'unavailable') { $state.unavailable++; continue }
            if ([IO.File]::Exists("$base.jpg") -and (Get-FileHash -LiteralPath "$base.jpg").Hash -eq $data.sha256) {
                $state.saved++
                continue
            }
            throw 'Incomplete or changed pair'
        }
        $spec = [ordered]@{
            id=$id;location=$e.point.location;pano=$pano;heading=$heading
            fov=100;pitch=0;size='640x480';return_error_code=$true
        }
        $query = "?pano=$pano&size=640x480&heading=$heading&pitch=0&fov=100&return_error_code=true"
        $views.Add(@{tries=0; spec=$spec; entry=$e; query=$query; base=$base})
    }
}
$state.candidates=$views.Count+$state.saved+$state.unavailable
Write-KaplanProgress 'Images'
Invoke-KaplanQueue $views 'Images' {
    param($item,$answer)
    $v=$item.spec
    $record = [ordered]@{
        id=$v.id; request=$v; metadata=$item.entry.metadata; point=$item.entry.point
        distanceM=$item.entry.distanceM; retrievedUTC=[DateTimeOffset]::UtcNow.ToString('o')
        status='unavailable'
    }
    if ($answer.type -eq 'ok') {
        $record.status='saved'
        $record.image=$v.id+'.jpg'
        $record.sha256=[Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($answer.bytes))
        Write-KaplanFile ($item.base+'.jpg') $answer.bytes
    }
    Write-KaplanFile ($item.base+'.json') ($record | ConvertTo-Json -Depth 10)
    if ($record.status -eq 'saved') { $state.saved++ } else { $state.unavailable++ }
}
$state.finished=$true
if ($state.reserved -ge $cap) { Write-KaplanProgress 'Monthly batch cap reached' }
elseif ($state.reserved -ge $Limit) { Write-KaplanProgress 'Requested limit reached' }
else { Write-KaplanProgress 'All planned views processed' }
