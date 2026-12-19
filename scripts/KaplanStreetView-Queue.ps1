# Shared by the Kaplan Street View job and its offline tests. Never print HTTP requests.
function Write-KaplanFile($Path, $Value) {
    $tmp = "$Path.partial"
    if ($Value -is [byte[]]) { [IO.File]::WriteAllBytes($tmp, $Value) }
    else { [IO.File]::WriteAllText($tmp, [string]$Value) }
    [IO.File]::Move($tmp, $Path, $true)
}

function Write-KaplanProgress([string]$Phase) {
    $state.phase = $Phase
    $state.updatedUtc = [DateTimeOffset]::UtcNow.ToString('o')
    $state.remaining = $cap - $state.reserved
    $message = "$Phase | points $($state.checked)/$($state.points) | panoramas $($state.panoramas) | saved $($state.saved) | image attempts $($state.reserved)/$cap | retries $($state.retries)"
    $state.message = $message
    Write-KaplanFile "$dir/status.json" ($state | ConvertTo-Json)
    Write-KaplanFile "$dir/progress.js" ("window.job=" + ($state | ConvertTo-Json -Compress) + ";")
    Write-Host $message
}

function Get-KaplanPoints($Roads) {
    # Equidistant positions along each polyline, including short blocks. North is +Y.
    $culture = [Globalization.CultureInfo]::InvariantCulture
    foreach ($road in $Roads) {
        $p = $road.points
        $length = 0.0
        $segments = for ($i=1; $i -lt $p.Count; $i++) {
            $a = $p[$i-1]
            $dx = $p[$i][0] - $a[0]
            $dy = $p[$i][1] - $a[1]
            $dist = [Math]::Sqrt($dx*$dx + $dy*$dy)
            if ($dist -le 0) { continue }
            [pscustomobject]@{ x=$a[0]; y=$a[1]; dx=$dx; dy=$dy; start=$length; length=$dist }
            $length += $dist
        }
        if ($length -le 0) { continue }
        $count = [Math]::Max(1, [int][Math]::Round($length / 13.5))
        $k = 0
        for ($i=0; $i -lt $count; $i++) {
            $at = ($i + 0.5) * $length / $count
            while ($k+1 -lt $segments.Count -and $segments[$k+1].start -le $at) { $k++ }
            $s = @($segments)[$k]
            $fraction = ($at-$s.start)/$s.length
            $x = $s.x + $s.dx*$fraction
            $y = $s.y + $s.dy*$fraction
            $lat = 30.003188 + $y/110852.73
            $lng = -92.286015 + $x/96482.85
            $heading = [int][Math]::Round([Math]::Atan2($s.dx,$s.dy)*180/[Math]::PI+450)%360
            [pscustomobject]@{
                roadId=$road.id; road=$road.name; offsetM=[Math]::Round($at,2)
                location=$lat.ToString('F7',$culture)+','+$lng.ToString('F7',$culture)
                heading=$heading; lat=$lat; lng=$lng
            }
        }
    }
}

function Start-KaplanRequest($Query) {
    $uri = 'https://maps.googleapis.com/maps/api/streetview' + $Query + '&key=' + $apiKey
    $client.GetAsync($uri)
}

function Receive-KaplanRequest($Task, $IsImage) {
    $response = $null
    try {
        $response = $Task.GetAwaiter().GetResult()
        $code = [int]$response.StatusCode
        if ($code -eq 429 -or $code -eq 408 -or $code -ge 500) {
            $delay = $response.Headers.RetryAfter
            $wait = 0
            if ($delay.Delta) { $wait = $delay.Delta.TotalSeconds }
            elseif ($delay.Date) { $wait = ($delay.Date - [DateTimeOffset]::UtcNow).TotalSeconds }
            return @{type='retry'; reason="HTTP $code"; wait=[Math]::Ceiling($wait)}
        }
        if ($IsImage -and $code -eq 404) { return @{type='skip'; reason='no image'} }
        if ($code -ne 200) { return @{type='stop'; reason="HTTP $code"} }
        if ($IsImage) {
            $b = $response.Content.ReadAsByteArrayAsync().GetAwaiter().GetResult()
            if ($response.Content.Headers.ContentType.MediaType -ne 'image/jpeg' -or
                $b.Length -lt 1000 -or $b[0] -ne 255 -or $b[1] -ne 216 -or
                $b[-2] -ne 255 -or $b[-1] -ne 217) {
                return @{type='retry';reason='invalid JPEG'}
            }
            return @{type='ok';bytes=$b}
        }
        $raw = $response.Content.ReadAsStringAsync().GetAwaiter().GetResult()
        if ($apiKey -and $raw.Contains($apiKey)) { return @{type='stop';reason='unexpected response'} }
        $m = ConvertFrom-Json -InputObject $raw -AsHashtable
        if ($m.status -eq 'OK' -and $m.pano_id -cmatch '^[A-Za-z0-9_-]+$' -and
            $null -ne $m.location.lat -and $null -ne $m.location.lng) { return @{type='ok';meta=$m} }
        if ($m.status -in 'ZERO_RESULTS','NOT_FOUND') { return @{type='skip';reason=$m.status} }
        if ($m.status -eq 'UNKNOWN_ERROR') { return @{type='retry';reason='UNKNOWN_ERROR'} }
        if ($m.status -in 'REQUEST_DENIED','OVER_QUERY_LIMIT','INVALID_REQUEST','OVER_DAILY_LIMIT') {
            return @{type='stop';reason=$m.status}
        }
        return @{type='stop';reason='unexpected metadata'}
    } catch { return @{type='retry';reason='transport or decoding failure'} }
    finally { if ($response) { $response.Dispose() } }
}

function Invoke-KaplanQueue($Items, [string]$Phase, [scriptblock]$Save) {
    $images = $Phase -eq 'Images'
    $queue = [Collections.Generic.LinkedList[object]]::new()
    foreach ($item in $Items) { $null = $queue.AddLast($item) }
    $batchNumber = 0
    while ($queue.Count) {
        if (Test-Path -LiteralPath "$dir/pause") { throw 'Pause requested' }
        $n = [Math]::Min($BatchSize,$queue.Count)
        if ($images) {
            if ($state.reserved -ge $Limit) { return }
            $n = [Math]::Min($n,($Limit-$state.reserved))
            $pacific = [TimeZoneInfo]::ConvertTimeBySystemTimeZoneId([DateTimeOffset]::UtcNow,'Pacific Standard Time')
            if ($pacific.ToString('yyyy-MM') -ne $month) { throw 'Billing month changed' }
            # Write through before sending. Even a crash, failure or retry spends a reservation.
            $next = $state.reserved + $n
            $ledger = [IO.File]::Open("$dir/attempts.txt",[IO.FileMode]::Append,[IO.FileAccess]::Write,[IO.FileShare]::Read)
            try {
                $line = [Text.Encoding]::ASCII.GetBytes("$next" + [Environment]::NewLine)
                $ledger.Write($line,0,$line.Length)
                $ledger.Flush($true)
            } finally { $ledger.Dispose() }
            $state.reserved = $next
        }
        $batch = for ($i=0; $i -lt $n; $i++) {
            $job = $queue.First.Value
            $queue.RemoveFirst()
            try { $task = Start-KaplanRequest $job.query } catch { $task = $null }
            @{job=$job;task=$task}
        }
        $delay = 0
        $stop = $null
        foreach ($pending in $batch) {
            $job = $pending.job
            $reply = Receive-KaplanRequest $pending.task $images
            if ($reply.type -eq 'stop') { $stop = $reply.reason; continue }
            if ($reply.type -eq 'retry') {
                if ($job.tries -ge $MaxRetries) { $stop = "Retry limit ($($reply.reason))"; continue }
                $job.tries++
                $state.retries++
                $delay = [Math]::Max([double]$delay,[Math]::Max([double]$reply.wait,[Math]::Pow(2,$job.tries)))
                # Retry before new views so the spending cap cannot crowd out a failed batch.
                $null = $queue.AddFirst($job)
                continue
            }
            & $Save $job $reply
        }
        $batchNumber++
        Write-KaplanProgress $Phase
        if ($stop) { throw "Stopped on $stop" }
        if ($queue.Count -and (-not $images -or $state.reserved -lt $Limit)) {
            if (($batchNumber % $CoolEvery) -eq 0) { $delay=[Math]::Max([double]$delay,[double]$CoolSeconds) }
            if ($delay -gt 0) {
                Write-KaplanProgress "Cooling off for $delay seconds"
                for ($i=0; $i -lt $delay; $i++) {
                    if (Test-Path -LiteralPath "$dir/pause") { throw 'Pause requested' }
                    Start-Sleep -Seconds 1
                }
            }
            Start-Sleep -Milliseconds $BatchDelayMs
        }
    }
}
