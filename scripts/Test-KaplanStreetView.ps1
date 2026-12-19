#requires -Version 7.0
<#
.SYNOPSIS
Checks four Street View metadata locations on North Cushing between East 4th and East 5th.
.DESCRIPTION
Run Set-KaplanStreetViewKey.ps1 first. No images are requested or saved.
Nearby points may resolve to the same panorama. Dates can be absent.
#>
param()

$ErrorActionPreference = 'Stop'
. "$PSScriptRoot/Set-KaplanStreetViewKey.ps1"

function Get-KaplanMetadata {
    param([System.Net.Http.HttpClient]$Client, [string]$Point, [string]$Key)

    # Keep request URLs out of PowerShell web cmdlet diagnostics and error output.
    $endpoint = 'https://maps.googleapis.com/maps/api/streetview/metadata'
    try {
        $uri = "${endpoint}?location=$Point&key=$([Uri]::EscapeDataString($Key))"
        $response = $Client.GetAsync($uri).GetAwaiter().GetResult()
        try {
            if ($response.IsSuccessStatusCode) {
                $json = $response.Content.ReadAsStringAsync().GetAwaiter().GetResult()
                return ConvertFrom-Json -InputObject $json
            }
            $code = [int]$response.StatusCode
        } finally {
            $response.Dispose()
        }
    } catch {
        throw "Metadata request failed at $Point. Check the network and try again."
    }
    throw "Google returned HTTP $code at $Point. Check billing, API enablement and key restrictions."
}

# Projected from the four east-side building centers onto the northbound road.
$points = '30.000921,-92.284365', '30.001084,-92.284301',
          '30.001292,-92.284219', '30.001514,-92.284132'
$seen = [System.Collections.Generic.HashSet[string]]::new()
$handler = [System.Net.Http.HttpClientHandler]::new()
$handler.AllowAutoRedirect = $false
$client = [System.Net.Http.HttpClient]::new($handler)
$client.Timeout = [TimeSpan]::FromSeconds(15)
try {
    $key = [Kaplan.StreetViewKey]::Load()
    if (-not $key) { throw 'No saved key. Run Set-KaplanStreetViewKey.ps1 first.' }
    foreach ($point in $points) {
        $result = Get-KaplanMetadata -Client $client -Point $point -Key $key
        switch ($result.status) {
            'OK' {
                if (-not $result.pano_id) { throw "Missing panorama ID at $point." }
                $duplicate = -not $seen.Add($result.pano_id)
                $date = if ($result.date) { $result.date } else { 'unknown date' }
                $note = if ($duplicate) { ' (same panorama)' } else { '' }
                Write-Output "$point  OK  $date$note"
            }
            'ZERO_RESULTS' { Write-Output "$point  ZERO_RESULTS" }
            'NOT_FOUND' { Write-Output "$point  NOT_FOUND" }
            'REQUEST_DENIED' { throw 'REQUEST_DENIED. Check API enablement, billing and key restrictions.' }
            'OVER_QUERY_LIMIT' { throw 'OVER_QUERY_LIMIT. Check your Google Cloud quota.' }
            default { throw "Unexpected metadata response at $point. Stopping." }
        }
    }
    Write-Output "Distinct panoramas: $($seen.Count)"
} finally {
    $key = $null
    $client.Dispose()
}
