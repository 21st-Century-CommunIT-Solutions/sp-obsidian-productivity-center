<#
  Init-VaultGit.ps1 - put the vault under local git version history (one time).

  - Creates a local git repository in the vault (hidden .git folder). Nothing is uploaded anywhere;
    NEVER push this repository to GitHub or any other remote: it contains client data and plugin settings.
  - Leaves out caches, the trash, raw imports, crash dumps and ZIP files (.gitignore).
  - Saves a first snapshot of everything.
  - Schedules a daily snapshot ("SP-Obsidian Vault Snapshot", 23:45 every day; runs late if the PC was off).
  Does not change, move or delete any note.

    powershell -ExecutionPolicy Bypass -File "<your vault folder>\90 System\Scripts\Init-VaultGit.ps1"
#>
param(
  [string]$Vault = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path,
  [string]$At = "23:45"
)
$ErrorActionPreference = "Continue"
if (-not (Get-Command git -ErrorAction SilentlyContinue)) { Write-Host "git is not installed (https://git-scm.com/download/win)." -ForegroundColor Red; exit 1 }
if (Test-Path -LiteralPath (Join-Path $Vault ".git")) { Write-Host "The vault is already under git. Nothing changed." -ForegroundColor Yellow; exit 0 }

$ignore = Join-Path $Vault ".gitignore"
if (-not (Test-Path -LiteralPath $ignore)) {
  @(
    "# Obsidian vault - local history only. Never push this repository anywhere.",
    ".trash/",
    ".smart-env/",
    ".copilot/",
    ".obsidian/workspace.json",
    ".obsidian/workspace-mobile.json",
    ".obsidian/cache",
    "90 System/Imports/",
    "90 System/Reports/claude-crash-*/",
    "*.zip",
    "*.dmp"
  ) | Set-Content -LiteralPath $ignore -Encoding ascii
  Write-Host "Created .gitignore"
}

$safe = $Vault -replace '\\', '/'
& git config --global --add safe.directory $safe 2>&1 | Out-Null
& git -C $Vault init -q 2>&1 | Out-Null
& git -C $Vault config user.name "SP-Obsidian Vault" 2>&1 | Out-Null
& git -C $Vault config user.email "vault@localhost" 2>&1 | Out-Null
& git -C $Vault config core.longpaths true 2>&1 | Out-Null
& git -C $Vault config core.autocrlf false 2>&1 | Out-Null
& git -C $Vault config core.quotepath false 2>&1 | Out-Null
Write-Host "Saving the first snapshot (can take a minute)..." -ForegroundColor Cyan
& (Join-Path $PSScriptRoot "Snapshot-Vault.ps1") -Vault $Vault -Message "Initial snapshot"
$n = (& git -C $Vault ls-files 2>$null | Measure-Object).Count
Write-Host ("Files in version history: " + $n)

try {
  $snap = Join-Path $PSScriptRoot "Snapshot-Vault.ps1"
  $action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument ("-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"" + $snap + "`" -Message `"Daily snapshot`"")
  $trigger = New-ScheduledTaskTrigger -Daily -At $At
  $settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
  Register-ScheduledTask -TaskName "SP-Obsidian Vault Snapshot" -Action $action -Trigger $trigger -Settings $settings -Description "Daily git snapshot of the vault" -Force | Out-Null
  Write-Host ("Daily snapshot scheduled at " + $At + " (Task Scheduler: 'SP-Obsidian Vault Snapshot').") -ForegroundColor Green
} catch { Write-Host ("Could not schedule the daily snapshot: " + $_.Exception.Message) -ForegroundColor Yellow }
Write-Host "Done. The vault now has version history." -ForegroundColor Green
