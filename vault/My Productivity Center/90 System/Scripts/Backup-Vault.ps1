<#
  Backup-Vault.ps1 — daily local backup of BOTH apps (no cloud, no extra software).

  Backs up
    1. The WHOLE Obsidian vault (every note, attachment, template, dashboard and the .obsidian settings).
    2. Super Productivity's automatic backup files (full, restorable JSON snapshots of all tasks,
       projects, tags and time logs) from SP's data folder.
  Keeps the last -KeepDays days of ZIPs and deletes older ones.

  One-time setup (PowerShell):
    cd "<your vault folder>\90 System\Scripts"
    powershell -ExecutionPolicy Bypass -File .\Backup-Vault.ps1                 # run a backup now
    powershell -ExecutionPolicy Bypass -File .\Backup-Vault.ps1 -Install        # schedule it daily at 6:00 PM
    powershell -ExecutionPolicy Bypass -File .\Backup-Vault.ps1 -Install -At 21:30   # ...or another time

  Restore: see the field guide, chapter "Backups & restore".
#>
param(
  [string]$Vault = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path,
  [string]$BackupRoot = '',
  [int]$KeepDays = 30,
  [switch]$Install,
  [string]$At = '18:00'
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
if (-not $BackupRoot) { $BackupRoot = Join-Path (Split-Path $Vault -Parent) 'Vault Backups' }

if ($Install) {
  $script = $MyInvocation.MyCommand.Path
  $action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$script`""
  $trigger = New-ScheduledTaskTrigger -Daily -At $At
  $settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -DontStopIfGoingOnBatteries -AllowStartIfOnBatteries
  Register-ScheduledTask -TaskName 'SP-Obsidian Daily Backup' -Action $action -Trigger $trigger -Settings $settings `
    -Description 'Backs up the Obsidian vault and Super Productivity data' -Force | Out-Null
  Write-Host "Scheduled task 'SP-Obsidian Daily Backup' created: every day at $At (runs late if the PC was off)."
  Write-Host 'Check it in Task Scheduler > Task Scheduler Library. Running one backup now...'
}

New-Item -ItemType Directory -Force -Path $BackupRoot | Out-Null
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$log = Join-Path $BackupRoot 'backup-log.txt'
function Log($m) { $line = (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + '  ' + $m; Write-Host $line; Add-Content -LiteralPath $log -Value $line }

# 1. Vault -----------------------------------------------------------------
try {
  $zip = Join-Path $BackupRoot "vault-$stamp.zip"
  # Copy to a temp folder first so files that are open in Obsidian never block the ZIP.
  $tmp = Join-Path ([System.IO.Path]::GetTempPath()) "spo-vault-$stamp"
  robocopy $Vault $tmp /E /R:1 /W:1 /NFL /NDL /NJH /NJS /NP | Out-Null
  [System.IO.Compression.ZipFile]::CreateFromDirectory($tmp, $zip, [System.IO.Compression.CompressionLevel]::Optimal, $false)
  Remove-Item -LiteralPath $tmp -Recurse -Force
  Log ("Vault backed up -> {0} ({1:N1} MB)" -f $zip, ((Get-Item -LiteralPath $zip).Length / 1MB))
} catch { Log "ERROR backing up vault: $($_.Exception.Message)" }

# 2. Super Productivity ----------------------------------------------------
$candidates = @()
if ($env:APPDATA) { $candidates += (Join-Path $env:APPDATA 'superProductivity\backups') }
if ($env:LOCALAPPDATA) {
  $candidates += Get-ChildItem -Path (Join-Path $env:LOCALAPPDATA 'Packages') -Directory -ErrorAction SilentlyContinue |
    Where-Object { $_.Name -like '*uperProductivity*' -or $_.Name -like '*JohannesMillan*' } |
    ForEach-Object { Join-Path $_.FullName 'LocalCache\Roaming\superProductivity\backups' }
}
$spDir = $candidates | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
if ($spDir) {
  try {
    $spZip = Join-Path $BackupRoot "superproductivity-$stamp.zip"
    [System.IO.Compression.ZipFile]::CreateFromDirectory($spDir, $spZip, [System.IO.Compression.CompressionLevel]::Optimal, $false)
    $newest = Get-ChildItem -LiteralPath $spDir -File | Sort-Object LastWriteTime -Descending | Select-Object -First 1
    Log ("Super Productivity backups -> {0} (newest SP snapshot: {1})" -f $spZip, $(if ($newest) { $newest.Name } else { 'none yet' }))
  } catch { Log "ERROR backing up Super Productivity: $($_.Exception.Message)" }
} else {
  Log 'WARNING: Super Productivity backup folder not found. In SP: Settings > Sync & Backup > enable "Automatic Backups".'
}

# 3. Retention -------------------------------------------------------------
$cut = (Get-Date).AddDays(-$KeepDays)
Get-ChildItem -LiteralPath $BackupRoot -File -Filter '*.zip' |
  Where-Object { $_.LastWriteTime -lt $cut -and ($_.Name -like 'vault-*' -or $_.Name -like 'superproductivity-*') } |
  ForEach-Object { Remove-Item -LiteralPath $_.FullName; Log "Pruned old backup $($_.Name)" }
Log 'Backup finished.'
