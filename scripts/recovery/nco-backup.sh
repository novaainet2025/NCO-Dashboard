#!/bin/bash
# ============================================================================
# NCO Full System Backup Script
# Creates timestamped backups of all NCO data to Windows directory
# Usage: ./scripts/recovery/nco-backup.sh [--full|--quick|--db-only]
# ============================================================================

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m'

# Paths - Windows side (survives WSL reinstall)
BACKUP_BASE="/mnt/d/NCO-Backups"
BACKUP_LATEST="$BACKUP_BASE/latest"
BACKUP_ARCHIVE="$BACKUP_BASE/archive"

# Source paths
NCO_DASHBOARD="/mnt/d/NCO-Dashboard"
NCO_BACKEND="/opt/neural-cli-orchestrator"
DB_FILE="$NCO_DASHBOARD/db/nco.db"
WORKSPACE_DIR="$NCO_DASHBOARD/.nco-workspace"
REDIS_DIR="/var/lib/redis"

# Timestamp
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
DATE_ONLY=$(date +%Y%m%d)

print_header() {
    echo -e "${CYAN}"
    echo "╔════════════════════════════════════════════════════════════════╗"
    echo "║                  NCO Full System Backup                        ║"
    echo "║                    $(date '+%Y-%m-%d %H:%M:%S')                          ║"
    echo "╚════════════════════════════════════════════════════════════════╝"
    echo -e "${NC}"
}

print_status() { echo -e "${BLUE}[BACKUP]${NC} $1"; }
print_success() { echo -e "${GREEN}[✓]${NC} $1"; }
print_error() { echo -e "${RED}[✗]${NC} $1"; }
print_warning() { echo -e "${YELLOW}[!]${NC} $1"; }

# Create backup directory structure
init_backup_dirs() {
    print_status "Initializing backup directories..."
    mkdir -p "$BACKUP_BASE"
    mkdir -p "$BACKUP_LATEST"
    mkdir -p "$BACKUP_ARCHIVE"
    mkdir -p "$BACKUP_LATEST/db"
    mkdir -p "$BACKUP_LATEST/redis"
    mkdir -p "$BACKUP_LATEST/workspace"
    mkdir -p "$BACKUP_LATEST/backend"
    mkdir -p "$BACKUP_LATEST/system"
    print_success "Backup directories ready: $BACKUP_BASE"
}

# Backup SQLite Database
backup_database() {
    print_status "Backing up SQLite database..."

    if [ -f "$DB_FILE" ]; then
        # Create atomic backup using SQLite backup command
        sqlite3 "$DB_FILE" ".backup '$BACKUP_LATEST/db/nco.db'"

        # Also create compressed archive
        cp "$BACKUP_LATEST/db/nco.db" "$BACKUP_LATEST/db/nco_${TIMESTAMP}.db"
        gzip -f "$BACKUP_LATEST/db/nco_${TIMESTAMP}.db"

        # Export schema for reference
        sqlite3 "$DB_FILE" ".schema" > "$BACKUP_LATEST/db/schema.sql"

        # Export table counts
        echo "=== Database Statistics ===" > "$BACKUP_LATEST/db/stats.txt"
        echo "Backup Time: $(date)" >> "$BACKUP_LATEST/db/stats.txt"
        echo "" >> "$BACKUP_LATEST/db/stats.txt"
        for table in Task Issue ChatSession ChatMessage RateLimitHistory AIProvider AIUsageStat Workspace SystemSetting; do
            count=$(sqlite3 "$DB_FILE" "SELECT COUNT(*) FROM $table" 2>/dev/null || echo "0")
            echo "$table: $count rows" >> "$BACKUP_LATEST/db/stats.txt"
        done

        local db_size=$(du -h "$DB_FILE" | cut -f1)
        print_success "Database backed up ($db_size)"
    else
        print_warning "Database file not found: $DB_FILE"
    fi
}

# Backup Redis Data
backup_redis() {
    print_status "Backing up Redis data..."

    # Trigger Redis BGSAVE
    if redis-cli ping &>/dev/null; then
        redis-cli BGSAVE &>/dev/null
        sleep 2  # Wait for save to complete

        # Copy RDB file
        local rdb_file=$(redis-cli CONFIG GET dir | tail -1)/dump.rdb
        if [ -f "$rdb_file" ]; then
            cp "$rdb_file" "$BACKUP_LATEST/redis/dump.rdb"
        fi

        # Copy AOF file if exists
        local aof_file=$(redis-cli CONFIG GET dir | tail -1)/appendonly.aof
        if [ -f "$aof_file" ]; then
            cp "$aof_file" "$BACKUP_LATEST/redis/appendonly.aof"
        fi

        # Also check NCO Dashboard directory for AOF
        if [ -f "$NCO_DASHBOARD/appendonly.aof" ]; then
            cp "$NCO_DASHBOARD/appendonly.aof" "$BACKUP_LATEST/redis/appendonly.aof"
        fi

        # Export current queue states
        echo "=== Redis Queue Status ===" > "$BACKUP_LATEST/redis/queue-status.txt"
        echo "Backup Time: $(date)" >> "$BACKUP_LATEST/redis/queue-status.txt"
        for ai in gemini codex ollama claude copilot cursor; do
            waiting=$(redis-cli LLEN "bull:nco-$ai:wait" 2>/dev/null || echo "0")
            active=$(redis-cli LLEN "bull:nco-$ai:active" 2>/dev/null || echo "0")
            completed=$(redis-cli ZCARD "bull:nco-$ai:completed" 2>/dev/null || echo "0")
            echo "$ai: waiting=$waiting, active=$active, completed=$completed" >> "$BACKUP_LATEST/redis/queue-status.txt"
        done

        print_success "Redis data backed up"
    else
        print_warning "Redis not running, skipping Redis backup"
    fi
}

# Backup Workspace Configuration
backup_workspace() {
    print_status "Backing up workspace configuration..."

    if [ -d "$WORKSPACE_DIR" ]; then
        # Copy entire workspace
        rsync -av --delete "$WORKSPACE_DIR/" "$BACKUP_LATEST/workspace/" 2>/dev/null

        # Create compressed archive
        tar -czf "$BACKUP_LATEST/workspace_${TIMESTAMP}.tar.gz" -C "$NCO_DASHBOARD" .nco-workspace

        local ws_size=$(du -sh "$WORKSPACE_DIR" | cut -f1)
        print_success "Workspace backed up ($ws_size)"
    else
        print_warning "Workspace directory not found: $WORKSPACE_DIR"
    fi
}

# Backup NCO Backend Configuration
backup_backend() {
    print_status "Backing up NCO backend configuration..."

    if [ -d "$NCO_BACKEND" ]; then
        # Copy config files
        if [ -d "$NCO_BACKEND/config" ]; then
            cp -r "$NCO_BACKEND/config" "$BACKUP_LATEST/backend/"
        fi

        # Copy ecosystem config
        if [ -f "$NCO_BACKEND/ecosystem.config.cjs" ]; then
            cp "$NCO_BACKEND/ecosystem.config.cjs" "$BACKUP_LATEST/backend/"
        fi

        # Copy package.json
        if [ -f "$NCO_BACKEND/package.json" ]; then
            cp "$NCO_BACKEND/package.json" "$BACKUP_LATEST/backend/"
        fi

        # Copy source files
        if [ -d "$NCO_BACKEND/src" ]; then
            cp -r "$NCO_BACKEND/src" "$BACKUP_LATEST/backend/"
        fi

        print_success "Backend configuration backed up"
    else
        print_warning "Backend directory not found: $NCO_BACKEND"
    fi
}

# Backup System Configuration
backup_system() {
    print_status "Backing up system configuration..."

    # Backup user shell config
    cp ~/.bashrc "$BACKUP_LATEST/system/bashrc" 2>/dev/null || true
    cp ~/.profile "$BACKUP_LATEST/system/profile" 2>/dev/null || true
    cp ~/.zshrc "$BACKUP_LATEST/system/zshrc" 2>/dev/null || true

    # Backup npm global config
    npm config list -l > "$BACKUP_LATEST/system/npm-config.txt" 2>/dev/null || true
    npm list -g --depth=0 > "$BACKUP_LATEST/system/npm-global-packages.txt" 2>/dev/null || true

    # Backup pip packages list
    pip3 list > "$BACKUP_LATEST/system/pip-packages.txt" 2>/dev/null || true

    # Backup Node version
    node --version > "$BACKUP_LATEST/system/node-version.txt" 2>/dev/null || true

    # Backup AI CLI versions
    echo "=== AI CLI Versions ===" > "$BACKUP_LATEST/system/ai-cli-versions.txt"
    claude --version >> "$BACKUP_LATEST/system/ai-cli-versions.txt" 2>/dev/null || echo "claude: not installed" >> "$BACKUP_LATEST/system/ai-cli-versions.txt"
    gemini --version >> "$BACKUP_LATEST/system/ai-cli-versions.txt" 2>/dev/null || echo "gemini: not installed" >> "$BACKUP_LATEST/system/ai-cli-versions.txt"
    codex --version >> "$BACKUP_LATEST/system/ai-cli-versions.txt" 2>/dev/null || echo "codex: not installed" >> "$BACKUP_LATEST/system/ai-cli-versions.txt"
    gh copilot --version >> "$BACKUP_LATEST/system/ai-cli-versions.txt" 2>/dev/null || echo "copilot: not installed" >> "$BACKUP_LATEST/system/ai-cli-versions.txt"

    # Backup crontab
    crontab -l > "$BACKUP_LATEST/system/crontab" 2>/dev/null || true

    print_success "System configuration backed up"
}

# Create archive of current backup
create_archive() {
    print_status "Creating backup archive..."

    local archive_name="nco_backup_${TIMESTAMP}.tar.gz"
    tar -czf "$BACKUP_ARCHIVE/$archive_name" -C "$BACKUP_LATEST" .

    local archive_size=$(du -h "$BACKUP_ARCHIVE/$archive_name" | cut -f1)
    print_success "Archive created: $archive_name ($archive_size)"

    # Keep only last 7 daily backups
    print_status "Cleaning old archives (keeping last 7)..."
    ls -t "$BACKUP_ARCHIVE"/nco_backup_*.tar.gz 2>/dev/null | tail -n +8 | xargs rm -f 2>/dev/null || true
}

# Generate backup manifest
generate_manifest() {
    local manifest="$BACKUP_LATEST/MANIFEST.json"

    cat > "$manifest" << EOF
{
  "backupTime": "$(date -Iseconds)",
  "timestamp": "$TIMESTAMP",
  "version": "2.0",
  "contents": {
    "database": $([ -f "$BACKUP_LATEST/db/nco.db" ] && echo "true" || echo "false"),
    "redis": $([ -f "$BACKUP_LATEST/redis/dump.rdb" ] || [ -f "$BACKUP_LATEST/redis/appendonly.aof" ] && echo "true" || echo "false"),
    "workspace": $([ -d "$BACKUP_LATEST/workspace" ] && echo "true" || echo "false"),
    "backend": $([ -d "$BACKUP_LATEST/backend" ] && echo "true" || echo "false"),
    "system": $([ -d "$BACKUP_LATEST/system" ] && echo "true" || echo "false")
  },
  "sizes": {
    "database": "$(du -sh "$BACKUP_LATEST/db" 2>/dev/null | cut -f1 || echo "0")",
    "redis": "$(du -sh "$BACKUP_LATEST/redis" 2>/dev/null | cut -f1 || echo "0")",
    "workspace": "$(du -sh "$BACKUP_LATEST/workspace" 2>/dev/null | cut -f1 || echo "0")",
    "backend": "$(du -sh "$BACKUP_LATEST/backend" 2>/dev/null | cut -f1 || echo "0")",
    "system": "$(du -sh "$BACKUP_LATEST/system" 2>/dev/null | cut -f1 || echo "0")"
  },
  "restoreCommand": "./scripts/recovery/nco-restore.sh"
}
EOF

    print_success "Manifest generated"
}

# Show backup summary
show_summary() {
    echo ""
    echo -e "${GREEN}═══════════════════════════════════════════════════════════════${NC}"
    echo -e "${GREEN}                    Backup Complete!                           ${NC}"
    echo -e "${GREEN}═══════════════════════════════════════════════════════════════${NC}"
    echo ""
    echo -e "  ${CYAN}Backup Location:${NC} $BACKUP_LATEST"
    echo ""
    echo -e "  ${CYAN}Contents:${NC}"
    echo -e "    • Database:   $(du -sh "$BACKUP_LATEST/db" 2>/dev/null | cut -f1 || echo "N/A")"
    echo -e "    • Redis:      $(du -sh "$BACKUP_LATEST/redis" 2>/dev/null | cut -f1 || echo "N/A")"
    echo -e "    • Workspace:  $(du -sh "$BACKUP_LATEST/workspace" 2>/dev/null | cut -f1 || echo "N/A")"
    echo -e "    • Backend:    $(du -sh "$BACKUP_LATEST/backend" 2>/dev/null | cut -f1 || echo "N/A")"
    echo -e "    • System:     $(du -sh "$BACKUP_LATEST/system" 2>/dev/null | cut -f1 || echo "N/A")"
    echo ""
    echo -e "  ${CYAN}Total Size:${NC} $(du -sh "$BACKUP_LATEST" | cut -f1)"
    echo ""
    echo -e "  ${CYAN}Archive:${NC} $BACKUP_ARCHIVE/nco_backup_${TIMESTAMP}.tar.gz"
    echo ""
    echo -e "  ${YELLOW}To restore:${NC} ./scripts/recovery/nco-restore.sh"
    echo ""
}

# Main
main() {
    print_header

    case "${1:-full}" in
        --quick)
            init_backup_dirs
            backup_database
            generate_manifest
            ;;
        --db-only)
            init_backup_dirs
            backup_database
            ;;
        --full|*)
            init_backup_dirs
            backup_database
            backup_redis
            backup_workspace
            backup_backend
            backup_system
            create_archive
            generate_manifest
            show_summary
            ;;
    esac
}

main "$@"
