$ErrorActionPreference = "Stop"

$workspaceRoot = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot ".."))
$pidFile = Join-Path $workspaceRoot ".preview-runtime\vite-dev.pid"

if (-not (Test-Path -LiteralPath $pidFile)) {
  Write-Output "No dev preview PID file found."
  exit 0
}

$pidValue = Get-Content -LiteralPath $pidFile -ErrorAction SilentlyContinue
if (-not $pidValue) {
  Remove-Item -LiteralPath $pidFile -Force -ErrorAction SilentlyContinue
  Write-Output "No running dev preview found."
  exit 0
}

$process = Get-Process -Id ([int]$pidValue) -ErrorAction SilentlyContinue
if ($process) {
  Stop-Process -Id $process.Id -Force
}

Remove-Item -LiteralPath $pidFile -Force -ErrorAction SilentlyContinue
Write-Output "Dev preview stopped."
