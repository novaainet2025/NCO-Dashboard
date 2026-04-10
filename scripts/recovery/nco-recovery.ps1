# ============================================================================
# NCO Recovery PowerShell Script (Windows)
# One-click recovery and backup from Windows
# Usage: .\nco-recovery.ps1 [backup|restore|bootstrap|verify|menu]
# ============================================================================

param(
    [Parameter(Position=0)]
    [ValidateSet("backup", "restore", "bootstrap", "verify", "menu", "")]
    [string]$Action = "menu"
)

$ErrorActionPreference = "Stop"

# Colors
function Write-Color {
    param([string]$Text, [ConsoleColor]$Color = "White")
    Write-Host $Text -ForegroundColor $Color
}

function Show-Header {
    Write-Host ""
    Write-Color "========================================================" Cyan
    Write-Color "           NCO Recovery System (Windows)                " Cyan
    Write-Color "                $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')               " Cyan
    Write-Color "========================================================" Cyan
    Write-Host ""
}

function Test-WSL {
    try {
        $wslStatus = wsl --status 2>&1
        return $true
    } catch {
        return $false
    }
}

function Invoke-WSLScript {
    param([string]$ScriptPath, [string]$Args = "")

    $wslPath = $ScriptPath -replace "D:\\", "/mnt/d/" -replace "\\", "/"

    Write-Color "Running: $ScriptPath" Yellow
    Write-Host ""

    if ($Args) {
        wsl -d Ubuntu -e /bin/bash $wslPath $Args
    } else {
        wsl -d Ubuntu -e /bin/bash $wslPath
    }
}

function Show-Menu {
    Write-Host ""
    Write-Color "Select an action:" Cyan
    Write-Host ""
    Write-Host "  [1] Full Backup      - Backup all NCO data"
    Write-Host "  [2] Quick Backup     - Database only backup"
    Write-Host "  [3] Restore          - Restore from backup"
    Write-Host "  [4] Bootstrap        - Fresh WSL environment setup"
    Write-Host "  [5] Verify           - Check installation status"
    Write-Host "  [6] Open Backup Dir  - Open backup folder"
    Write-Host "  [7] Exit"
    Write-Host ""

    $choice = Read-Host "Enter choice [1-7]"

    switch ($choice) {
        "1" { Invoke-Backup }
        "2" { Invoke-Backup -Quick }
        "3" { Invoke-Restore }
        "4" { Invoke-Bootstrap }
        "5" { Invoke-Verify }
        "6" { Start-Process "D:\NCO-Backups" }
        "7" { exit 0 }
        default {
            Write-Color "Invalid choice" Red
            Show-Menu
        }
    }
}

function Invoke-Backup {
    param([switch]$Quick)

    $scriptPath = "D:\NCO-Dashboard\scripts\recovery\nco-backup.sh"

    if ($Quick) {
        Invoke-WSLScript $scriptPath "--quick"
    } else {
        Invoke-WSLScript $scriptPath
    }

    Write-Host ""
    Write-Color "Backup complete!" Green
    Write-Host "Location: D:\NCO-Backups\latest\"
}

function Invoke-Restore {
    $scriptPath = "D:\NCO-Dashboard\scripts\recovery\nco-restore.sh"
    Invoke-WSLScript $scriptPath
}

function Invoke-Bootstrap {
    Write-Color "WARNING: This will install/reinstall all NCO dependencies!" Yellow
    Write-Host ""
    $confirm = Read-Host "Continue? [y/N]"

    if ($confirm -eq "y" -or $confirm -eq "Y") {
        $scriptPath = "D:\NCO-Dashboard\scripts\recovery\nco-bootstrap.sh"
        Invoke-WSLScript $scriptPath
    } else {
        Write-Color "Cancelled" Yellow
    }
}

function Invoke-Verify {
    $scriptPath = "D:\NCO-Dashboard\scripts\recovery\nco-verify.sh"
    Invoke-WSLScript $scriptPath "--fix"
}

# Main
Show-Header

if (-not (Test-WSL)) {
    Write-Color "ERROR: WSL is not available or not running" Red
    Write-Host "Please ensure WSL is installed and Ubuntu distribution is available."
    exit 1
}

switch ($Action) {
    "backup" { Invoke-Backup }
    "restore" { Invoke-Restore }
    "bootstrap" { Invoke-Bootstrap }
    "verify" { Invoke-Verify }
    "menu" { Show-Menu }
    default { Show-Menu }
}

Write-Host ""
Write-Color "Done!" Green
