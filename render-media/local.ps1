# Local only. Use a random shared token in the ignored Wrangler development file.
$ErrorActionPreference = 'Stop'
Push-Location (Split-Path $PSScriptRoot -Parent)
try {
    if (!(Test-Path .dev.vars)) { Copy-Item .dev.vars.example .dev.vars }
    $lines = Get-Content .dev.vars
    $origin = $lines | Where-Object { $_ -match '^MEDIA_ORIGIN=' }
    if (!$origin) {
        Add-Content .dev.vars "`nMEDIA_ORIGIN=http://127.0.0.1:8788"
    } elseif ($origin -ne 'MEDIA_ORIGIN=http://127.0.0.1:8788') {
        throw 'Check MEDIA_ORIGIN in .dev.vars before running locally.'
    }
    $token = $lines | Where-Object { $_ -match '^MEDIA_TOKEN=' }
    if (!$token) {
        $token = 'MEDIA_TOKEN=' + (python -c 'import secrets;print(secrets.token_hex(32))')
        Add-Content .dev.vars $token
    }
    $env:MEDIA_TOKEN = $token.Substring(12)
    $env:HOST = '127.0.0.1'
    $env:PORT = '8788'
    $env:PYTHONDONTWRITEBYTECODE = '1'
    if (Test-Path .deploy/lib/yt_dlp) { $env:PYTHONPATH = (Resolve-Path .deploy/lib).Path }
    foreach ($dir in '.deploy/node_modules/@ffmpeg-installer/win32-x64','.deploy/node_modules/@ffprobe-installer/win32-x64') {
        if (Test-Path $dir) { $env:Path += ';' + (Resolve-Path $dir).Path }
    }
    foreach ($tool in 'ffmpeg','ffprobe','node','python') { Get-Command $tool | Out-Null }
    Write-Host 'Media backend on http://127.0.0.1:8788/health'
    python render-media/server.py
} finally {
    Pop-Location
}
