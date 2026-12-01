param([switch]$NoBrowser)

$ErrorActionPreference = 'Stop'
$dataRoot = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$siteUrl = 'http://localhost:8766/site-territorio-paulo-freire/dist/?v=20261023'
$pythonExe = 'C:/Users/catarina.gomes/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe'
if (-not (Test-Path -LiteralPath $pythonExe)) { throw 'Python do ambiente Codex não encontrado.' }

function Test-AtlasLocal {
    try {
        $response = Invoke-WebRequest -Uri $siteUrl -UseBasicParsing -TimeoutSec 2
        return $response.StatusCode -eq 200 -and $response.Content.Contains('Atlas territorial')
    } catch { return $false }
}

if (-not (Test-AtlasLocal)) {
    $quotedRoot = '"' + $dataRoot + '"'
    $server = Start-Process -FilePath $pythonExe -ArgumentList @('-m', 'http.server', '8766', '--directory', $quotedRoot) -WindowStyle Hidden -PassThru
    $ready = $false
    for ($attempt = 0; $attempt -lt 40; $attempt++) {
        if (Test-AtlasLocal) { $ready = $true; break }
        if ($server.HasExited) { break }
        Start-Sleep -Milliseconds 250
    }
    if (-not $ready) { throw 'Não foi possível iniciar o site local na porta 8766.' }
}

Write-Host "Site HTML corrigido: $siteUrl"
if (-not $NoBrowser) { Start-Process $siteUrl }
