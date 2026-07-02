param(
  [string]$HostName = "127.0.0.1",
  [int]$Port = 4174
)

$ErrorActionPreference = "Stop"

function Get-CodexNodePath {
  $candidates = @(
    "C:\Users\gaojie\AppData\Local\OpenAI\Codex\bin\node.exe",
    "C:\Users\gaojie\AppData\Local\OpenAI\Codex\bin\5b9024f90663758b\node.exe",
    "C:\Users\gaojie\AppData\Local\OpenAI\Codex\runtimes\cua_node\1b23c930bdf84ed6\bin\node.exe"
  )

  foreach ($path in $candidates) {
    if (Test-Path -LiteralPath $path) {
      return $path
    }
  }

  throw "Codex bundled node.exe not found."
}

$workspaceRoot = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot ".."))
$viteCli = Join-Path $workspaceRoot "node_modules\vite\bin\vite.js"
if (-not (Test-Path -LiteralPath $viteCli)) {
  throw "Vite CLI not found: $viteCli"
}

$runtimeDir = Join-Path $workspaceRoot ".preview-runtime"
if (-not (Test-Path -LiteralPath $runtimeDir)) {
  New-Item -ItemType Directory -Path $runtimeDir | Out-Null
}

$pidFile = Join-Path $runtimeDir "vite-dev.pid"
$outLog = Join-Path $runtimeDir "vite-dev.out.log"
$errLog = Join-Path $runtimeDir "vite-dev.err.log"

if (Test-Path -LiteralPath $pidFile) {
  $existingPid = Get-Content -LiteralPath $pidFile -ErrorAction SilentlyContinue
  if ($existingPid) {
    $existingProcess = Get-Process -Id ([int]$existingPid) -ErrorAction SilentlyContinue
    if ($existingProcess) {
      Write-Output "Dev preview already running: http://$HostName`:$Port/"
      exit 0
    }
  }
}

$nodePath = Get-CodexNodePath
$arguments = @(
  $viteCli,
  "--host", $HostName,
  "--port", "$Port",
  "--strictPort"
)

$startInfo = New-Object System.Diagnostics.ProcessStartInfo
$startInfo.FileName = $nodePath
$startInfo.WorkingDirectory = $workspaceRoot
$startInfo.UseShellExecute = $false
$startInfo.CreateNoWindow = $true
$startInfo.RedirectStandardOutput = $true
$startInfo.RedirectStandardError = $true
$startInfo.Arguments = ($arguments | ForEach-Object {
  if ($_ -match '\s') {
    '"' + $_.Replace('"', '\"') + '"'
  } else {
    $_
  }
}) -join ' '

$process = New-Object System.Diagnostics.Process
$process.StartInfo = $startInfo
[System.IO.File]::WriteAllText($outLog, "")
[System.IO.File]::WriteAllText($errLog, "")
$process.add_OutputDataReceived({
  param($sender, $eventArgs)
  if ($eventArgs.Data) {
    [System.IO.File]::AppendAllText($outLog, $eventArgs.Data + [Environment]::NewLine)
  }
})
$process.add_ErrorDataReceived({
  param($sender, $eventArgs)
  if ($eventArgs.Data) {
    [System.IO.File]::AppendAllText($errLog, $eventArgs.Data + [Environment]::NewLine)
  }
})
[void]$process.Start()
$process.BeginOutputReadLine()
$process.BeginErrorReadLine()

Set-Content -LiteralPath $pidFile -Value $process.Id -Encoding ascii

Write-Output "Dev preview started: http://$HostName`:$Port/"
