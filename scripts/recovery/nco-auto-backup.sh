#!/bin/bash
# ============================================================================
# NCO Automatic Backup Script (for cron)
# Designed to run silently and create incremental backups
# Usage: ./scripts/recovery/nco-auto-backup.sh [--quiet]
#
# Cron entry (daily at 3 AM):
# 0 3 * * * /mnt/d/NCO-Dashboard/scripts/recovery/nco-auto-backup.sh --quiet >> /mnt/d/NCO-Backups/cron.log 2>&1
# ============================================================================

set -e

# Paths
BACKUP_BASE="/mnt/d/NCO-Backups"
BACKUP_LATEST="$BACKUP_BASE/latest"
BACKUP_ARCHIVE="$BACKUP_BASE/archive"
BACKUP_DAILY="$BACKUP_BASE/daily"
NCO_DASHBOARD="/mnt/d/NCO-Dashboard"
NCO_BACKEND="/opt/neural-cli-orchestrator"
DB_FILE="$NCO_DASHBOARD/db/nco.db"
LOG_FILE="$BACKUP_BASE/auto-backup.log"

# Config
MAX_DAILY_BACKUPS=7     # Keep 7 daily backups
MAX_ARCHIVE_BACKUPS=30  # Keep 30 archived backups
QUIET_MODE=false

# Parse args
[[ "$1" == "--quiet" ]] && QUIET_MODE=true

log() {
    local timestamp=$(date '+%Y-%m-%d %H:%M:%S')
    if $QUIET_MODE; then
        echo "[$timestamp] $1" >> "$LOG_FILE"
    else
        echo "[$timestamp] $1" | tee -a "$LOG_FILE"
    fi
}

log_error() {
    local timestamp=$(date '+%Y-%m-%d %H:%M:%S')
    echo "[$timestamp] ERROR: $1" >> "$LOG_FILE"
    echo "[$timestamp] ERROR: $1" >&2
}

# Initialize directories
init_dirs() {
    mkdir -p "$BACKUP_BASE"
    mkdir -p "$BACKUP_LATEST"/{db,redis,workspace,backend,system}
    mkdir -p "$BACKUP_ARCHIVE"
    mkdir -p "$BACKUP_DAILY"
}

# Backup database with incremental check
backup_database() {
    if [ ! -f "$DB_FILE" ]; then
        log "Database file not found, skipping"
        return
    fi

    local current_hash=$(md5sum "$DB_FILE" | cut -d' ' -f1)
    local backup_hash=""

    if [ -f "$BACKUP_LATEST/db/nco.db" ]; then
        backup_hash=$(md5sum "$BACKUP_LATEST/db/nco.db" | cut -d' ' -f1)
    fi

    if [ "$current_hash" != "$backup_hash" ]; then
        sqlite3 "$DB_FILE" ".backup '$BACKUP_LATEST/db/nco.db'"
        log "Database backed up (changed)"
    else
        log "Database unchanged, skipping"
    fi
}

# Backup Redis
backup_redis() {
    if ! redis-cli ping &>/dev/null; then
        log "Redis not running, skipping"
        return
    fi

    redis-cli BGSAVE &>/dev/null
    sleep 2

    # Copy AOF if exists
    if [ -f "$NCO_DASHBOARD/appendonly.aof" ]; then
        cp "$NCO_DASHBOARD/appendonly.aof" "$BACKUP_LATEST/redis/appendonly.aof"
        log "Redis AOF backed up"
    fi
}

# Backup workspace (incremental rsync)
backup_workspace() {
    if [ ! -d "$NCO_DASHBOARD/.nco-workspace" ]; then
        log "Workspace directory not found, skipping"
        return
    fi

    rsync -a --delete "$NCO_DASHBOARD/.nco-workspace/" "$BACKUP_LATEST/workspace/"
    log "Workspace synced"
}

# Backup backend config
backup_backend() {
    if [ -d "$NCO_BACKEND" ]; then
        rsync -a "$NCO_BACKEND/src/" "$BACKUP_LATEST/backend/src/" 2>/dev/null || true
        cp "$NCO_BACKEND/ecosystem.config.cjs" "$BACKUP_LATEST/backend/" 2>/dev/null || true
        cp "$NCO_BACKEND/package.json" "$BACKUP_LATEST/backend/" 2>/dev/null || true
        log "Backend config backed up"
    fi
}

# Create daily archive
create_daily_archive() {
    local date_str=$(date +%Y%m%d)
    local daily_file="$BACKUP_DAILY/nco_daily_$date_str.tar.gz"

    # Only create if doesn't exist for today
    if [ ! -f "$daily_file" ]; then
        tar -czf "$daily_file" -C "$BACKUP_LATEST" . 2>/dev/null
        log "Daily archive created: $daily_file"
    fi
}

# Generate manifest
generate_manifest() {
    cat > "$BACKUP_LATEST/MANIFEST.json" << EOF
{
  "backupTime": "$(date -Iseconds)",
  "type": "auto",
  "contents": {
    "database": $([ -f "$BACKUP_LATEST/db/nco.db" ] && echo "true" || echo "false"),
    "redis": $([ -f "$BACKUP_LATEST/redis/appendonly.aof" ] && echo "true" || echo "false"),
    "workspace": $([ -d "$BACKUP_LATEST/workspace" ] && echo "true" || echo "false"),
    "backend": $([ -d "$BACKUP_LATEST/backend" ] && echo "true" || echo "false")
  }
}
EOF
}

# Cleanup old backups
cleanup_old_backups() {
    # Clean daily backups (keep last 7)
    local daily_count=$(ls -1 "$BACKUP_DAILY"/nco_daily_*.tar.gz 2>/dev/null | wc -l)
    if [ "$daily_count" -gt "$MAX_DAILY_BACKUPS" ]; then
        ls -t "$BACKUP_DAILY"/nco_daily_*.tar.gz | tail -n +$((MAX_DAILY_BACKUPS + 1)) | xargs rm -f
        log "Cleaned old daily backups (kept $MAX_DAILY_BACKUPS)"
    fi

    # Clean archive backups (keep last 30)
    local archive_count=$(ls -1 "$BACKUP_ARCHIVE"/nco_backup_*.tar.gz 2>/dev/null | wc -l)
    if [ "$archive_count" -gt "$MAX_ARCHIVE_BACKUPS" ]; then
        ls -t "$BACKUP_ARCHIVE"/nco_backup_*.tar.gz | tail -n +$((MAX_ARCHIVE_BACKUPS + 1)) | xargs rm -f
        log "Cleaned old archive backups (kept $MAX_ARCHIVE_BACKUPS)"
    fi
}

# Health check - verify backup integrity
health_check() {
    local status="OK"

    # Check database backup
    if [ -f "$BACKUP_LATEST/db/nco.db" ]; then
        if ! sqlite3 "$BACKUP_LATEST/db/nco.db" "PRAGMA integrity_check;" | grep -q "ok"; then
            status="DB_CORRUPT"
            log_error "Database backup integrity check failed"
        fi
    fi

    # Check backup age (warn if > 48 hours old)
    if [ -f "$BACKUP_LATEST/MANIFEST.json" ]; then
        local backup_time=$(jq -r '.backupTime' "$BACKUP_LATEST/MANIFEST.json" 2>/dev/null)
        if [ -n "$backup_time" ]; then
            local backup_epoch=$(date -d "$backup_time" +%s 2>/dev/null || echo "0")
            local now_epoch=$(date +%s)
            local age_hours=$(( (now_epoch - backup_epoch) / 3600 ))

            if [ "$age_hours" -gt 48 ]; then
                log "Warning: Backup is $age_hours hours old"
            fi
        fi
    fi

    echo "$status"
}

# Main
main() {
    log "=== Auto-backup started ==="

    init_dirs
    backup_database
    backup_redis
    backup_workspace
    backup_backend
    create_daily_archive
    generate_manifest
    cleanup_old_backups

    local health=$(health_check)
    log "Health check: $health"
    log "=== Auto-backup completed ==="
}

main
