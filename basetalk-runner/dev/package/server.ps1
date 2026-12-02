# BASETALK RUNNER local server (no install needed). Close this window to stop the game.
$root = [IO.Path]::GetFullPath((Split-Path -Parent $MyInvocation.MyCommand.Path))
$types = @{ '.html'='text/html; charset=utf-8'; '.js'='text/javascript; charset=utf-8'; '.css'='text/css; charset=utf-8';
  '.json'='application/json; charset=utf-8'; '.lrc'='text/plain; charset=utf-8'; '.mp3'='audio/mpeg';
  '.png'='image/png'; '.jpg'='image/jpeg'; '.svg'='image/svg+xml'; '.woff2'='font/woff2' }
$l = $null
foreach ($p in 8765..8799) {
  try { $l = New-Object System.Net.HttpListener; $l.Prefixes.Add("http://localhost:$p/"); $l.Start(); $port = $p; break }
  catch { $l = $null }
}
if (-not $l) { Write-Host 'No free port (8765-8799).'; Read-Host 'Press Enter'; exit 1 }
Write-Host "BASETALK RUNNER is running: http://localhost:$port/game/"
Write-Host 'Do not close this window while playing.'
Start-Process "http://localhost:$port/game/index.html"
while ($l.IsListening) {
  $c = $l.GetContext(); $res = $c.Response
  try {
    $rel = [Uri]::UnescapeDataString($c.Request.Url.AbsolutePath).TrimStart('/')
    $full = [IO.Path]::GetFullPath((Join-Path $root $rel))
    if (Test-Path $full -PathType Container) { $full = Join-Path $full 'index.html' }
    # only files inside the game folder are served
    if ($full.StartsWith($root, [StringComparison]::OrdinalIgnoreCase) -and (Test-Path $full -PathType Leaf)) {
      $ext = [IO.Path]::GetExtension($full).ToLower()
      $res.ContentType = $(if ($types[$ext]) { $types[$ext] } else { 'application/octet-stream' })
      $res.Headers.Add('Cache-Control', 'no-cache')
      $b = [IO.File]::ReadAllBytes($full); $res.ContentLength64 = $b.Length; $res.OutputStream.Write($b, 0, $b.Length)
    } else { $res.StatusCode = 404 }
  } catch { try { $res.StatusCode = 500 } catch {} }
  finally { try { $res.Close() } catch {} }
}
