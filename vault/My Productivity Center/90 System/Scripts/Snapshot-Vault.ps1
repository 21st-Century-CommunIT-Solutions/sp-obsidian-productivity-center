<#
  Snapshot-Vault.ps1 - record the current state of the vault in its local git history.
  Used by the daily scheduled task and by the fallback switch scripts. Never deletes or changes notes.

    powershell -ExecutionPolicy Bypass -File ".\Snapshot-Vault.ps1" [-Message "text"] [-Tag name]
#>
param(
  [string]$Vault = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path,
  [string]$Message = "Snapshot",
  [string]$Tag = ""
)
$ErrorActionPreference = "Continue"
if (-not (Get-Command git -ErrorAction SilentlyContinue)) { Write-Host "git is not installed." -ForegroundColor Red; exit 1 }
if (-not (Test-Path -LiteralPath (Join-Path $Vault ".git"))) { Write-Host "The vault is not under git yet. Run Init-VaultGit.ps1 first." -ForegroundColor Red; exit 1 }
& git -C $Vault add -A 2>&1 | Out-Null
$pending = & git -C $Vault status --porcelain 2>$null
if ($pending) {
  $msg = $Message + " " + (Get-Date -Format "yyyy-MM-dd HH:mm")
  & git -C $Vault commit -q -m $msg 2>&1 | Out-Null
  Write-Host ("Snapshot saved: " + $msg + " (" + @($pending).Count + " changed files)") -ForegroundColor Green
} else { Write-Host "No changes since the last snapshot." }
if ($Tag) { & git -C $Vault tag -f $Tag 2>&1 | Out-Null; Write-Host ("Marked this point as '" + $Tag + "'.") }
exit 0
