# Runs a Verba command with the GNU toolchain and the w64devkit binutils on
# PATH. The MSVC Rust target is unusable on this machine, so builds use
# stable-x86_64-pc-windows-gnu (pinned in rust-toolchain.toml) and GNU tools.
#
# w64devkit provides gcc (needed by zstd-sys) and dlltool/as (needed by the
# windows-sys/getrandom raw-dylib path). See README for setup.
#
#   powershell -ExecutionPolicy Bypass -File scripts\env.ps1 cargo test

param([Parameter(ValueFromRemainingArguments = $true)][string[]]$Command)

$w64 = "C:\Users\Noble\w64devkit\bin"
if (Test-Path $w64) {
    $env:Path = "$w64;$env:Path"
} else {
    Write-Warning "w64devkit not found at $w64; C compilation may fail. See README."
}

if (-not $Command -or $Command.Count -eq 0) {
    Write-Host "Environment ready. Example:"
    Write-Host "  powershell -File scripts\env.ps1 cargo test"
    return
}

& $Command[0] $Command[1..($Command.Count - 1)]
