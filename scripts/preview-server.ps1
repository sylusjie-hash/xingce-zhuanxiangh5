param(
  [string]$Root = "dist",
  [string]$HostName = "127.0.0.1",
  [int]$Port = 4173
)

$ErrorActionPreference = "Stop"

$rootPath = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot "..\$Root"))
if (-not (Test-Path -LiteralPath $rootPath)) {
  throw "Preview root not found: $rootPath"
}

$contentTypes = @{
  ".css"   = "text/css; charset=utf-8"
  ".gif"   = "image/gif"
  ".html"  = "text/html; charset=utf-8"
  ".ico"   = "image/x-icon"
  ".jpg"   = "image/jpeg"
  ".jpeg"  = "image/jpeg"
  ".js"    = "text/javascript; charset=utf-8"
  ".json"  = "application/json; charset=utf-8"
  ".mjs"   = "text/javascript; charset=utf-8"
  ".png"   = "image/png"
  ".svg"   = "image/svg+xml"
  ".txt"   = "text/plain; charset=utf-8"
  ".woff"  = "font/woff"
  ".woff2" = "font/woff2"
}

function Get-ResolvedPath([string]$requestPath) {
  $clean = [System.Uri]::UnescapeDataString($requestPath.Split("?")[0].TrimStart("/"))
  if ([string]::IsNullOrWhiteSpace($clean)) {
    $clean = "index.html"
  }

  $candidate = [System.IO.Path]::GetFullPath((Join-Path $rootPath $clean))
  if (-not $candidate.StartsWith($rootPath, [System.StringComparison]::OrdinalIgnoreCase)) {
    return $null
  }

  if (Test-Path -LiteralPath $candidate -PathType Container) {
    $candidate = Join-Path $candidate "index.html"
  }

  if (-not (Test-Path -LiteralPath $candidate -PathType Leaf)) {
    $candidate = Join-Path $rootPath "index.html"
  }

  return $candidate
}

function Write-Response(
  [System.Net.Sockets.NetworkStream]$stream,
  [int]$statusCode,
  [string]$statusText,
  [byte[]]$body,
  [string]$contentType,
  [bool]$sendBody = $true
) {
  $headers = @(
    "HTTP/1.1 $statusCode $statusText",
    "Content-Type: $contentType",
    "Content-Length: $($body.Length)",
    "Connection: close",
    ""
    ""
  ) -join "`r`n"

  $headerBytes = [System.Text.Encoding]::ASCII.GetBytes($headers)
  $stream.Write($headerBytes, 0, $headerBytes.Length)
  if ($sendBody -and $body.Length -gt 0) {
    $stream.Write($body, 0, $body.Length)
  }
  $stream.Flush()
}

$listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Parse($HostName), $Port)
$listener.Start()

try {
  while ($true) {
    $client = $listener.AcceptTcpClient()
    try {
      $stream = $client.GetStream()
      $reader = [System.IO.StreamReader]::new($stream, [System.Text.Encoding]::ASCII, $false, 1024, $true)
      $requestLine = $reader.ReadLine()
      if ([string]::IsNullOrWhiteSpace($requestLine)) {
        $client.Close()
        continue
      }

      while ($true) {
        $line = $reader.ReadLine()
        if ($null -eq $line -or $line -eq "") {
          break
        }
      }

      $parts = $requestLine.Split(" ")
      $method = if ($parts.Length -ge 1) { $parts[0].ToUpperInvariant() } else { "GET" }
      $path = if ($parts.Length -ge 2) { $parts[1] } else { "/" }

      if ($method -ne "GET" -and $method -ne "HEAD") {
        $body = [System.Text.Encoding]::UTF8.GetBytes("Method not allowed")
        Write-Response -stream $stream -statusCode 405 -statusText "Method Not Allowed" -body $body -contentType "text/plain; charset=utf-8" -sendBody ($method -ne "HEAD")
        continue
      }

      $filePath = Get-ResolvedPath $path
      if (-not $filePath) {
        $body = [System.Text.Encoding]::UTF8.GetBytes("Forbidden")
        Write-Response -stream $stream -statusCode 403 -statusText "Forbidden" -body $body -contentType "text/plain; charset=utf-8" -sendBody ($method -ne "HEAD")
        continue
      }

      $extension = [System.IO.Path]::GetExtension($filePath).ToLowerInvariant()
      $contentType = $contentTypes[$extension]
      if (-not $contentType) {
        $contentType = "application/octet-stream"
      }

      $body = [System.IO.File]::ReadAllBytes($filePath)
      Write-Response -stream $stream -statusCode 200 -statusText "OK" -body $body -contentType $contentType -sendBody ($method -ne "HEAD")
    } catch {
      try {
        $body = [System.Text.Encoding]::UTF8.GetBytes($_.Exception.Message)
        Write-Response -stream $stream -statusCode 500 -statusText "Internal Server Error" -body $body -contentType "text/plain; charset=utf-8"
      } catch {
      }
    } finally {
      if ($reader) {
        $reader.Dispose()
      }
      if ($stream) {
        $stream.Dispose()
      }
      $client.Close()
    }
  }
} finally {
  $listener.Stop()
}
