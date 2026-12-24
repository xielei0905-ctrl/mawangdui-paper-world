# Secure, Resilient Windows PowerShell Offline Static Server for 《漆上狸猫》
# Fixes: path-traversal guard, per-request try/catch, multi-port fallback, smart cache headers.
param([int]$Port = 8765)

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$rootFull = [System.IO.Path]::GetFullPath($root).TrimEnd('\') + '\'

$mimeTypes = @{
  ".html" = "text/html; charset=utf-8"
  ".js"   = "application/javascript; charset=utf-8"
  ".mjs"  = "application/javascript; charset=utf-8"
  ".css"  = "text/css; charset=utf-8"
  ".jpg"  = "image/jpeg"
  ".jpeg" = "image/jpeg"
  ".png"  = "image/png"
  ".webp" = "image/webp"
  ".svg"  = "image/svg+xml"
  ".json" = "application/json; charset=utf-8"
  ".ico"  = "image/x-icon"
}

$listener = $null
$boundPort = $null
foreach ($candidate in @($Port, 8766, 8767, 8788, 8799, 8865, 9080)) {
  $l = New-Object System.Net.HttpListener
  $l.Prefixes.Add("http://127.0.0.1:$candidate/")
  try {
    $l.Start()
    $listener = $l
    $boundPort = $candidate
    break
  } catch {
    $l.Close()
  }
}

if ($null -eq $listener) {
  Write-Host "无法绑定本地端口（8765~9080 均被占用），请关闭占用程序后重试。" -ForegroundColor Red
  exit 1
}

$prefix = "http://127.0.0.1:$boundPort/"
Write-Host "====================================================" -ForegroundColor Yellow
Write-Host "  漆上狸猫 · 马王堆 3D 纸艺微缩世界（离线版）" -ForegroundColor Yellow
Write-Host "  正在运行: $prefix" -ForegroundColor Green
Write-Host "  保持本窗口开启即可游玩，关闭窗口即停止服务。" -ForegroundColor Gray
Write-Host "====================================================" -ForegroundColor Yellow

Start-Process $prefix

try {
  while ($listener.IsListening) {
    $ctx = $null
    try {
      $ctx = $listener.GetContext()
      $req = $ctx.Request
      $res = $ctx.Response

      $rawPath = $req.Url.AbsolutePath
      $relPath = [System.Uri]::UnescapeDataString($rawPath.TrimStart('/'))
      if ([string]::IsNullOrWhiteSpace($relPath)) { $relPath = "index.html" }

      # Path-traversal guard: resolve full canonical path and enforce strict root prefix
      $combined = Join-Path $root ($relPath -replace '/', '\')
      $fullPath = [System.IO.Path]::GetFullPath($combined)
      if (-not $fullPath.StartsWith($rootFull, [System.StringComparison]::OrdinalIgnoreCase)) {
        $res.StatusCode = 403
        $res.OutputStream.Close()
        continue
      }

      if (Test-Path $fullPath -PathType Leaf) {
        $ext = [System.IO.Path]::GetExtension($fullPath).ToLowerInvariant()
        $res.ContentType = if ($mimeTypes.ContainsKey($ext)) { $mimeTypes[$ext] } else { "application/octet-stream" }
        # Cache immutable textures & Three.js library; keep HTML/src fresh
        if ($relPath.StartsWith("assets/") -or $relPath.StartsWith("lib/three/")) {
          $res.Headers.Add("Cache-Control", "public, max-age=86400")
        } else {
          $res.Headers.Add("Cache-Control", "no-cache")
        }
        $bytes = [System.IO.File]::ReadAllBytes($fullPath)
        $res.ContentLength64 = $bytes.Length
        $res.OutputStream.Write($bytes, 0, $bytes.Length)
      } else {
        $res.StatusCode = 404
      }
      $res.OutputStream.Close()
    } catch {
      # Isolate per-request errors (e.g. browser aborted connection) so server stays alive!
      if ($null -ne $ctx) {
        try { $ctx.Response.Abort() } catch {}
      }
    }
  }
} finally {
  if ($null -ne $listener) { $listener.Stop(); $listener.Close() }
}
