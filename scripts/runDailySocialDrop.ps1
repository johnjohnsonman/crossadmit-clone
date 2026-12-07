$ErrorActionPreference = "Continue"
$repoDir = "c:\Users\p\Desktop\park\crossadmit-clone"
Set-Location $repoDir

$logDir = Join-Path $repoDir "out\social\studio"
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$logFile = Join-Path $logDir "scheduler.log"

$ts = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
Add-Content -Path $logFile -Value "=== [$ts] Starting CrossAdmit Daily Social Drop (IG Reel + YT Short) ==="

try {
  $output = & npx tsx scripts/publishCreativeQueue.ts --publish-next=1 --privacy=public 2>&1
  $output | ForEach-Object { Add-Content -Path $logFile -Value $_ }
  Add-Content -Path $logFile -Value "=== [$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] Social Drop Completed (exit=$LASTEXITCODE) ==="

  Add-Content -Path $logFile -Value "=== [$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] Triggering Daily University YouTube Archive Refresh ==="
  $ytResp = Invoke-RestMethod -Uri "https://www.crossadmit.com/api/cron/youtube" -Method GET -TimeoutSec 60 -ErrorAction SilentlyContinue
  Add-Content -Path $logFile -Value ("YouTube Cron Result: " + ($ytResp | ConvertTo-Json -Compress))
} catch {
  Add-Content -Path $logFile -Value "ERROR: $($_.Exception.Message)"
}
