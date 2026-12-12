# Verba launcher: starts verba-server on port 8477, then opens the app in the
# default browser. Safe to re-run: a running server is detected and reused.

$ErrorActionPreference = "Continue"
# Everything is relative to the repository root: this script lives in tools\,
# so go up one level from the script folder.
Set-Location (Split-Path (Split-Path -Parent $PSCommandPath) -Parent)

$ServerExe = "target\x86_64-pc-windows-gnu\release\verba-server.exe"
$ServerUrl = "http://127.0.0.1:8477"

# Raw TCP probe: instant, and immune to the proxy auto-detection hangs that
# Invoke-WebRequest can suffer on Windows PowerShell 5.1.
function Test-Up($name, $port) {
    $client = New-Object Net.Sockets.TcpClient
    try {
        return $client.ConnectAsync($name, $port).Wait(400)
    } catch {
        return $false
    } finally {
        $client.Dispose()
    }
}

# --- 1. verba-server -----------------------------------------------------------
if (-not (Test-Up "127.0.0.1" 8477)) {
    if (-not (Test-Path $ServerExe)) {
        Write-Warning "$ServerExe not found - run: cargo build --release"
        pause
        exit 1
    }
    Start-Process -WindowStyle Hidden -FilePath $ServerExe `
        -RedirectStandardOutput "server.console.log" `
        -RedirectStandardError "server.err.log"
    $tries = 0
    while (-not (Test-Up "127.0.0.1" 8477) -and $tries -lt 60) {
        Start-Sleep -Milliseconds 500
        $tries++
    }
    if (Test-Up "127.0.0.1" 8477) {
        Write-Host "[ok] verba-server on port 8477"
    } else {
        Write-Warning "verba-server did not start. See server.err.log"
        pause
        exit 1
    }
} else {
    Write-Host "[skip] verba-server already on port 8477"
}

# --- 2. Open the app ------------------------------------------------------------
Start-Process $ServerUrl
Write-Host "Verba is running at $ServerUrl (closing this window is fine)."
