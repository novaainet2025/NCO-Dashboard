#!/bin/bash
# ============================================================================
# NCO Full System Restore Script
# Restores all NCO data from backup
# Usage: ./scripts/recovery/nco-restore.sh [--db-only|--redis-only|--workspace-only|--from-archive <file>]
# ============================================================================

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
MAGENTA='\033[0;35m'
NC='\033[0m'

# Paths
BACKUP_BASE="/mnt/d/NCO-Backups"
BACKUP_LATEST="$BACKUP_BASE/latest"
BACKUP_ARCHIVE="$BACKUP_BASE/archive"
NCO_DASHBOARD="/mnt/d/NCO-Dashboard"
NCO_BACKEND="/opt/neural-cli-orchestrator"
DB_FILE="$NCO_DASHBOARD/db/nco.db"
WORKSPACE_DIR="$NCO_DASHBOARD/.nco-workspace"

print_header() {
    echo -e "${MAGENTA}"
    echo "╔════════════════════════════════════════════════════════════════╗"
    echo "║               NCO Full System Restore                          ║"
    echo "║                  $(date '+%Y-%m-%d %H:%M:%S')                          ║"
    echo "╚════════════════════════════════════════════════════════════════╝"
    echo -e "${NC}"
}

print_status() { echo -e "${BLUE}[RESTORE]${NC} $1"; }
print_success() { echo -e "${GREEN}[✓]${NC} $1"; }
print_error() { echo -e "${RED}[✗]${NC} $1"; }
print_warning() { echo -e "${YELLOW}[!]${NC} $1"; }

# Check backup exists
check_backup() {
    print_status "Checking backup availability..."

    if [ -f "$BACKUP_LATEST/MANIFEST.json" ]; then
        echo ""
        echo -e "  ${CYAN}Backup Found:${NC}"
        local backup_time=$(jq -r '.backupTime' "$BACKUP_LATEST/MANIFEST.json")
        echo -e "    Time: $backup_time"
        echo -e "    Database: $(jq -r '.contents.database' "$BACKUP_LATEST/MANIFEST.json")"
        echo -e "    Redis: $(jq -r '.contents.redis' "$BACKUP_LATEST/MANIFEST.json")"
        echo -e "    Workspace: $(jq -r '.contents.workspace' "$BACKUP_LATEST/MANIFEST.json")"
        echo ""
        return 0
    else
        print_error "No backup found at $BACKUP_LATEST"
        print_status "Available archives:"
        ls -la "$BACKUP_ARCHIVE"/*.tar.gz 2>/dev/null || echo "  No archives found"
        return 1
    fi
}

# Stop NCO services before restore
stop_services() {
    print_status "Stopping NCO services for safe restore..."

    # Stop PM2 processes
    if command -v pm2 &> /dev/null; then
        pm2 stop all 2>/dev/null || true
    fi

    # Stop dashboard if running
    pkill -f "vite" 2>/dev/null || true

    print_success "Services stopped"
}

# Restore SQLite Database
restore_database() {
    print_status "Restoring SQLite database..."

    local backup_db="$BACKUP_LATEST/db/nco.db"

    if [ ! -f "$backup_db" ]; then
        print_warning "No database backup found"
        return 1
    fi

    # Create backup of current database
    if [ -f "$DB_FILE" ]; then
        local timestamp=$(date +%Y%m%d_%H%M%S)
        cp "$DB_FILE" "$DB_FILE.pre_restore_$timestamp"
        print_status "Current database backed up to: nco.db.pre_restore_$timestamp"
    fi

    # Ensure directory exists
    mkdir -p "$(dirname "$DB_FILE")"

    # Restore database
    cp "$backup_db" "$DB_FILE"

    # Verify integrity
    if sqlite3 "$DB_FILE" "PRAGMA integrity_check;" | grep -q "ok"; then
        print_success "Database restored and verified"

        # Show stats
        echo -e "  ${CYAN}Restored tables:${NC}"
        for table in Task Issue ChatSession ChatMessage; do
            count=$(sqlite3 "$DB_FILE" "SELECT COUNT(*) FROM $table" 2>/dev/null || echo "0")
            echo -e "    $table: $count rows"
        done
    else
        print_error "Database integrity check failed!"
        return 1
    fi
}

# Restore Redis Data
restore_redis() {
    print_status "Restoring Redis data..."

    local backup_aof="$BACKUP_LATEST/redis/appendonly.aof"
    local backup_rdb="$BACKUP_LATEST/redis/dump.rdb"

    if [ ! -f "$backup_aof" ] && [ ! -f "$backup_rdb" ]; then
        print_warning "No Redis backup found"
        return 1
    fi

    # Stop Redis
    redis-cli SHUTDOWN NOSAVE 2>/dev/null || true
    sleep 1

    # Restore AOF file
    if [ -f "$backup_aof" ]; then
        # Copy to NCO Dashboard directory (where Redis was configured to save)
        cp "$backup_aof" "$NCO_DASHBOARD/appendonly.aof"
        print_status "AOF file restored"
    fi

    # Restore RDB file
    if [ -f "$backup_rdb" ]; then
        sudo cp "$backup_rdb" /var/lib/redis/dump.rdb 2>/dev/null || true
        print_status "RDB file restored"
    fi

    # Start Redis with AOF
    redis-server --daemonize yes --appendonly yes --dir "$NCO_DASHBOARD" 2>/dev/null || \
    sudo service redis-server start

    sleep 2

    if redis-cli ping &>/dev/null; then
        print_success "Redis restored and running"

        # Show queue status
        echo -e "  ${CYAN}Queue status:${NC}"
        for ai in gemini codex ollama claude copilot cursor; do
            waiting=$(redis-cli LLEN "bull:nco-$ai:wait" 2>/dev/null || echo "0")
            echo -e "    $ai: $waiting waiting"
        done
    else
        print_error "Redis failed to start after restore"
        return 1
    fi
}

# Restore Workspace Configuration
restore_workspace() {
    print_status "Restoring workspace configuration..."

    local backup_workspace="$BACKUP_LATEST/workspace"

    if [ ! -d "$backup_workspace" ]; then
        print_warning "No workspace backup found"
        return 1
    fi

    # Backup current workspace
    if [ -d "$WORKSPACE_DIR" ]; then
        local timestamp=$(date +%Y%m%d_%H%M%S)
        mv "$WORKSPACE_DIR" "${WORKSPACE_DIR}.pre_restore_$timestamp"
        print_status "Current workspace backed up"
    fi

    # Restore workspace
    mkdir -p "$WORKSPACE_DIR"
    rsync -av "$backup_workspace/" "$WORKSPACE_DIR/"

    print_success "Workspace restored"

    # Show what was restored
    echo -e "  ${CYAN}Restored:${NC}"
    ls -1 "$WORKSPACE_DIR" | head -10 | while read item; do
        echo -e "    • $item"
    done
}

# Restore NCO Backend
restore_backend() {
    print_status "Restoring NCO backend configuration..."

    local backup_backend="$BACKUP_LATEST/backend"

    if [ ! -d "$backup_backend" ]; then
        print_warning "No backend backup found"
        return 1
    fi

    # Ensure directory exists
    sudo mkdir -p "$NCO_BACKEND"
    sudo chown -R $USER:$USER "$NCO_BACKEND"

    # Restore files
    cp -r "$backup_backend/"* "$NCO_BACKEND/" 2>/dev/null || true

    # Reinstall dependencies
    if [ -f "$NCO_BACKEND/package.json" ]; then
        print_status "Reinstalling backend dependencies..."
        cd "$NCO_BACKEND"
        npm install --silent
    fi

    print_success "Backend configuration restored"
}

# Restore System Configuration
restore_system_config() {
    print_status "Restoring system configuration..."

    local backup_system="$BACKUP_LATEST/system"

    if [ ! -d "$backup_system" ]; then
        print_warning "No system configuration backup found"
        return 1
    fi

    # Restore bashrc additions (append only if not present)
    if [ -f "$backup_system/bashrc" ]; then
        print_status "System shell config available at: $backup_system/bashrc"
        print_warning "Manual review recommended before applying"
    fi

    # Restore crontab
    if [ -f "$backup_system/crontab" ]; then
        print_status "Restoring crontab..."
        crontab "$backup_system/crontab" 2>/dev/null || true
        print_success "Crontab restored"
    fi

    print_success "System configuration restored"
}

# Restore from specific archive
restore_from_archive() {
    local archive_file="$1"

    if [ ! -f "$archive_file" ]; then
        print_error "Archive file not found: $archive_file"
        return 1
    fi

    print_status "Extracting archive: $archive_file"

    # Create temp directory for extraction
    local temp_dir="/tmp/nco_restore_$$"
    mkdir -p "$temp_dir"

    # Extract archive
    tar -xzf "$archive_file" -C "$temp_dir"

    # Move to latest
    rm -rf "$BACKUP_LATEST"
    mv "$temp_dir" "$BACKUP_LATEST"

    print_success "Archive extracted to $BACKUP_LATEST"
}

# Start services after restore
start_services() {
    print_status "Starting NCO services..."

    # Start backend
    if [ -d "$NCO_BACKEND" ] && [ -f "$NCO_BACKEND/ecosystem.config.cjs" ]; then
        cd "$NCO_BACKEND"
        pm2 start ecosystem.config.cjs --silent 2>/dev/null || true
    fi

    # Wait for health check
    sleep 3
    if curl -s http://localhost:6200/health | grep -q "healthy"; then
        print_success "NCO Backend running"
    else
        print_warning "NCO Backend may need manual start"
    fi
}

# Interactive restore menu
interactive_menu() {
    echo ""
    echo -e "${CYAN}Select restore option:${NC}"
    echo "  1) Full restore (database + redis + workspace + backend)"
    echo "  2) Database only"
    echo "  3) Redis only"
    echo "  4) Workspace only"
    echo "  5) Backend only"
    echo "  6) Restore from archive"
    echo "  7) Cancel"
    echo ""
    read -p "Enter choice [1-7]: " choice

    case $choice in
        1)
            stop_services
            restore_database
            restore_redis
            restore_workspace
            restore_backend
            restore_system_config
            start_services
            ;;
        2)
            stop_services
            restore_database
            start_services
            ;;
        3)
            restore_redis
            ;;
        4)
            restore_workspace
            ;;
        5)
            stop_services
            restore_backend
            start_services
            ;;
        6)
            echo ""
            echo "Available archives:"
            ls -1t "$BACKUP_ARCHIVE"/*.tar.gz 2>/dev/null | head -10 | nl
            echo ""
            read -p "Enter archive path or number: " archive_input

            if [[ "$archive_input" =~ ^[0-9]+$ ]]; then
                archive_file=$(ls -1t "$BACKUP_ARCHIVE"/*.tar.gz 2>/dev/null | sed -n "${archive_input}p")
            else
                archive_file="$archive_input"
            fi

            if [ -n "$archive_file" ] && [ -f "$archive_file" ]; then
                restore_from_archive "$archive_file"
                echo ""
                read -p "Continue with full restore? [y/N]: " confirm
                if [[ "$confirm" =~ ^[Yy]$ ]]; then
                    stop_services
                    restore_database
                    restore_redis
                    restore_workspace
                    restore_backend
                    start_services
                fi
            else
                print_error "Invalid archive selection"
            fi
            ;;
        7)
            print_status "Restore cancelled"
            exit 0
            ;;
        *)
            print_error "Invalid choice"
            exit 1
            ;;
    esac
}

# Show restore summary
show_summary() {
    echo ""
    echo -e "${GREEN}═══════════════════════════════════════════════════════════════${NC}"
    echo -e "${GREEN}                   Restore Complete!                           ${NC}"
    echo -e "${GREEN}═══════════════════════════════════════════════════════════════${NC}"
    echo ""
    echo -e "  ${CYAN}Services Status:${NC}"
    echo -e "    • Redis: $(redis-cli ping 2>/dev/null && echo 'Running' || echo 'Not running')"
    echo -e "    • NCO API: $(curl -s http://localhost:6200/health 2>/dev/null | jq -r '.status' 2>/dev/null || echo 'Not running')"
    echo ""
    echo -e "  ${CYAN}Next Steps:${NC}"
    echo -e "    1. Verify data: ${YELLOW}sqlite3 $DB_FILE '.tables'${NC}"
    echo -e "    2. Start dashboard: ${YELLOW}cd $NCO_DASHBOARD && npm run dev${NC}"
    echo -e "    3. Check health: ${YELLOW}curl http://localhost:6200/health${NC}"
    echo ""
}

# Main
main() {
    print_header

    case "${1:-}" in
        --db-only)
            check_backup || exit 1
            stop_services
            restore_database
            start_services
            ;;
        --redis-only)
            check_backup || exit 1
            restore_redis
            ;;
        --workspace-only)
            check_backup || exit 1
            restore_workspace
            ;;
        --from-archive)
            if [ -z "$2" ]; then
                print_error "Please specify archive file"
                echo "Usage: $0 --from-archive <archive_file>"
                exit 1
            fi
            restore_from_archive "$2"
            stop_services
            restore_database
            restore_redis
            restore_workspace
            restore_backend
            start_services
            ;;
        --full)
            check_backup || exit 1
            stop_services
            restore_database
            restore_redis
            restore_workspace
            restore_backend
            restore_system_config
            start_services
            show_summary
            ;;
        --help)
            echo "Usage: $0 [OPTIONS]"
            echo ""
            echo "Options:"
            echo "  --full            Full restore (all components)"
            echo "  --db-only         Restore database only"
            echo "  --redis-only      Restore Redis data only"
            echo "  --workspace-only  Restore workspace config only"
            echo "  --from-archive    Restore from specific archive file"
            echo "  (no option)       Interactive menu"
            exit 0
            ;;
        *)
            check_backup || exit 1
            interactive_menu
            show_summary
            ;;
    esac
}

main "$@"
