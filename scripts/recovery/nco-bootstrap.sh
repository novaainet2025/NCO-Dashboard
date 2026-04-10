#!/bin/bash
# ============================================================================
# NCO Environment Bootstrap Script
# One-click installation of all NCO dependencies for fresh WSL
# Usage: ./scripts/recovery/nco-bootstrap.sh [--skip-ai-cli|--minimal]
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
NCO_DASHBOARD="/mnt/d/NCO-Dashboard"
NCO_BACKEND="/opt/neural-cli-orchestrator"
BACKUP_LATEST="/mnt/d/NCO-Backups/latest"

# Node version to install
NODE_VERSION="20"  # LTS

print_header() {
    echo -e "${MAGENTA}"
    echo "╔════════════════════════════════════════════════════════════════╗"
    echo "║             NCO Environment Bootstrap v2.0                     ║"
    echo "║          One-Click WSL Environment Setup                       ║"
    echo "╚════════════════════════════════════════════════════════════════╝"
    echo -e "${NC}"
}

print_step() { echo -e "\n${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"; echo -e "${BLUE}[STEP]${NC} $1"; }
print_status() { echo -e "${BLUE}  →${NC} $1"; }
print_success() { echo -e "${GREEN}  ✓${NC} $1"; }
print_error() { echo -e "${RED}  ✗${NC} $1"; }
print_warning() { echo -e "${YELLOW}  !${NC} $1"; }

# Check if running as root (we need it for some installations)
check_sudo() {
    if [ "$EUID" -ne 0 ]; then
        print_warning "Some commands require sudo. You may be prompted for password."
    fi
}

# ============================================================================
# System Prerequisites
# ============================================================================
install_system_packages() {
    print_step "Installing system prerequisites"

    print_status "Updating package lists..."
    sudo apt-get update -qq

    print_status "Installing essential packages..."
    sudo apt-get install -y -qq \
        curl \
        wget \
        git \
        build-essential \
        sqlite3 \
        jq \
        rsync \
        lsof \
        procps \
        unzip \
        ca-certificates \
        gnupg

    print_success "System packages installed"
}

# ============================================================================
# Node.js (via nvm)
# ============================================================================
install_nodejs() {
    print_step "Installing Node.js v$NODE_VERSION (via nvm)"

    # Install nvm if not present
    if [ ! -d "$HOME/.nvm" ]; then
        print_status "Installing nvm..."
        curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.7/install.sh | bash

        # Load nvm immediately
        export NVM_DIR="$HOME/.nvm"
        [ -s "$NVM_DIR/nvm.sh" ] && \. "$NVM_DIR/nvm.sh"
    else
        export NVM_DIR="$HOME/.nvm"
        [ -s "$NVM_DIR/nvm.sh" ] && \. "$NVM_DIR/nvm.sh"
        print_status "nvm already installed"
    fi

    # Install Node.js
    print_status "Installing Node.js v$NODE_VERSION..."
    nvm install $NODE_VERSION
    nvm use $NODE_VERSION
    nvm alias default $NODE_VERSION

    print_success "Node.js $(node --version) installed"
    print_success "npm $(npm --version) installed"
}

# ============================================================================
# Redis
# ============================================================================
install_redis() {
    print_step "Installing Redis"

    if command -v redis-server &> /dev/null; then
        print_status "Redis already installed"
    else
        print_status "Installing Redis server..."
        sudo apt-get install -y -qq redis-server
    fi

    # Configure Redis for AOF persistence
    print_status "Configuring Redis with AOF persistence..."
    sudo tee /etc/redis/redis.conf.d/nco.conf > /dev/null << 'EOF'
appendonly yes
appendfilename "appendonly.aof"
appendfsync everysec
EOF

    # Start Redis
    print_status "Starting Redis service..."
    sudo service redis-server start || redis-server --daemonize yes --appendonly yes

    if redis-cli ping &>/dev/null; then
        print_success "Redis running and healthy"
    else
        print_error "Redis failed to start"
    fi
}

# ============================================================================
# PM2 (Process Manager)
# ============================================================================
install_pm2() {
    print_step "Installing PM2"

    if command -v pm2 &> /dev/null; then
        print_status "PM2 already installed"
    else
        print_status "Installing PM2 globally..."
        npm install -g pm2
    fi

    print_success "PM2 $(pm2 --version) installed"
}

# ============================================================================
# Python (for some AI CLIs)
# ============================================================================
install_python() {
    print_step "Installing Python"

    if command -v python3 &> /dev/null; then
        print_status "Python3 already installed"
    else
        print_status "Installing Python3..."
        sudo apt-get install -y -qq python3 python3-pip python3-venv
    fi

    print_success "Python $(python3 --version | cut -d' ' -f2) installed"
}

# ============================================================================
# AI CLI Tools
# ============================================================================
install_ai_clis() {
    print_step "Installing AI CLI Tools"

    # Claude Code (npm)
    print_status "Installing Claude Code CLI..."
    if command -v claude &> /dev/null; then
        print_status "Claude Code already installed"
    else
        npm install -g @anthropic-ai/claude-code 2>/dev/null || {
            print_warning "Claude Code installation may require manual setup"
        }
    fi

    # Gemini CLI
    print_status "Installing Gemini CLI..."
    if command -v gemini &> /dev/null; then
        print_status "Gemini CLI already installed"
    else
        npm install -g @anthropic-ai/gemini-cli 2>/dev/null || \
        pip3 install google-generativeai 2>/dev/null || {
            print_warning "Gemini CLI installation may require manual setup"
        }
    fi

    # Codex CLI (OpenAI)
    print_status "Installing Codex CLI..."
    if command -v codex &> /dev/null; then
        print_status "Codex CLI already installed"
    else
        npm install -g @openai/codex 2>/dev/null || \
        pip3 install openai 2>/dev/null || {
            print_warning "Codex CLI installation may require manual setup"
        }
    fi

    # GitHub Copilot CLI
    print_status "Installing GitHub Copilot CLI..."
    if gh extension list 2>/dev/null | grep -q copilot; then
        print_status "Copilot CLI already installed"
    else
        # Install gh CLI first if not present
        if ! command -v gh &> /dev/null; then
            print_status "Installing GitHub CLI first..."
            curl -fsSL https://cli.github.com/packages/githubcli-archive-keyring.gpg | sudo dd of=/usr/share/keyrings/githubcli-archive-keyring.gpg
            echo "deb [arch=$(dpkg --print-architecture) signed-by=/usr/share/keyrings/githubcli-archive-keyring.gpg] https://cli.github.com/packages stable main" | sudo tee /etc/apt/sources.list.d/github-cli.list > /dev/null
            sudo apt-get update -qq
            sudo apt-get install -y -qq gh
        fi
        gh extension install github/gh-copilot 2>/dev/null || {
            print_warning "Copilot CLI installation may require gh auth login first"
        }
    fi

    # Cursor Agent CLI
    print_status "Installing Cursor Agent CLI..."
    if command -v cursor &> /dev/null || command -v cursor-agent &> /dev/null; then
        print_status "Cursor Agent already installed"
    else
        # Try npm installation first (if available as npm package)
        if npm install -g cursor-agent 2>/dev/null; then
            print_success "Cursor Agent installed via npm"
        else
            # Alternative: Download from cursor.sh (AppImage for Linux)
            print_status "Downloading Cursor from cursor.sh..."
            local cursor_dir="$HOME/.local/bin"
            mkdir -p "$cursor_dir"

            # Download Cursor AppImage
            if curl -fsSL "https://downloader.cursor.sh/linux/appImage/x64" -o "$cursor_dir/cursor.AppImage" 2>/dev/null; then
                chmod +x "$cursor_dir/cursor.AppImage"

                # Create symlink for 'cursor' command
                ln -sf "$cursor_dir/cursor.AppImage" "$cursor_dir/cursor"

                # Add to PATH if not already
                if ! echo "$PATH" | grep -q "$cursor_dir"; then
                    echo "export PATH=\"\$PATH:$cursor_dir\"" >> ~/.bashrc
                fi

                print_success "Cursor installed to $cursor_dir"
            else
                print_warning "Cursor Agent requires manual installation"
                print_warning "  Option 1: npm install -g cursor-agent"
                print_warning "  Option 2: Download from https://cursor.sh"
                print_warning "  Option 3: sudo snap install cursor --classic"
            fi
        fi
    fi

    print_success "AI CLI installation complete"
    print_warning "Note: Ollama runs on Windows, no WSL installation needed"
    print_warning "Windows Ollama path: /mnt/c/Users/*/AppData/Local/Programs/Ollama/ollama.exe"
}

# ============================================================================
# NCO Backend Setup
# ============================================================================
setup_nco_backend() {
    print_step "Setting up NCO Backend"

    # Create directory
    print_status "Creating NCO backend directory..."
    sudo mkdir -p "$NCO_BACKEND"
    sudo chown -R $USER:$USER "$NCO_BACKEND"

    # Restore from backup if available
    if [ -d "$BACKUP_LATEST/backend/src" ]; then
        print_status "Restoring backend from backup..."
        cp -r "$BACKUP_LATEST/backend/"* "$NCO_BACKEND/"
    else
        print_status "Creating fresh backend setup..."

        # Create package.json
        cat > "$NCO_BACKEND/package.json" << 'EOF'
{
  "name": "neural-cli-orchestrator",
  "version": "2.0.0",
  "type": "commonjs",
  "scripts": {
    "start": "pm2 start ecosystem.config.cjs",
    "stop": "pm2 stop ecosystem.config.cjs",
    "restart": "pm2 restart ecosystem.config.cjs"
  },
  "dependencies": {
    "bullmq": "^5.0.0",
    "express": "^4.18.2",
    "ws": "^8.14.2",
    "ioredis": "^5.3.2",
    "better-sqlite3": "^9.2.2",
    "cors": "^2.8.5"
  }
}
EOF

        # Create ecosystem config
        cat > "$NCO_BACKEND/ecosystem.config.cjs" << 'EOF'
module.exports = {
  apps: [
    {
      name: 'nco-api-gateway',
      script: 'src/gateway.cjs',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '1G'
    }
  ]
};
EOF

        # Create source directory
        mkdir -p "$NCO_BACKEND/src"
        mkdir -p "$NCO_BACKEND/config"
        mkdir -p "$NCO_BACKEND/logs"
    fi

    # Install dependencies
    print_status "Installing backend dependencies..."
    cd "$NCO_BACKEND"
    npm install --silent

    print_success "NCO Backend setup complete"
}

# ============================================================================
# NCO Dashboard Dependencies
# ============================================================================
setup_dashboard() {
    print_step "Setting up NCO Dashboard dependencies"

    if [ -d "$NCO_DASHBOARD" ]; then
        print_status "Installing dashboard dependencies..."
        cd "$NCO_DASHBOARD"
        npm install --silent

        print_success "Dashboard dependencies installed"
    else
        print_error "Dashboard directory not found: $NCO_DASHBOARD"
    fi
}

# ============================================================================
# Shell Configuration
# ============================================================================
setup_shell_config() {
    print_step "Configuring shell environment"

    # Add NCO aliases and PATH to bashrc
    local bashrc_additions='
# ============================================================================
# NCO Environment Configuration (Auto-generated)
# ============================================================================

# nvm
export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && \. "$NVM_DIR/nvm.sh"
[ -s "$NVM_DIR/bash_completion" ] && \. "$NVM_DIR/bash_completion"

# NCO aliases
alias nco-start="/mnt/d/NCO-Dashboard/scripts/start-nco.sh"
alias nco-stop="/mnt/d/NCO-Dashboard/scripts/stop-nco.sh"
alias nco-backup="/mnt/d/NCO-Dashboard/scripts/recovery/nco-backup.sh"
alias nco-restore="/mnt/d/NCO-Dashboard/scripts/recovery/nco-restore.sh"
alias nco-status="curl -s http://localhost:6200/health | jq"
alias nco-logs="pm2 logs"
alias nco-db="sqlite3 /mnt/d/NCO-Dashboard/db/nco.db"

# NCO Dashboard shortcut
alias nco-dash="cd /mnt/d/NCO-Dashboard && npm run dev"

# Ollama Windows path (for reference)
export OLLAMA_PATH="/mnt/c/Users/lovecat/AppData/Local/Programs/Ollama/ollama.exe"
'

    # Append to bashrc if not already present
    if ! grep -q "NCO Environment Configuration" ~/.bashrc 2>/dev/null; then
        echo "$bashrc_additions" >> ~/.bashrc
        print_success "Shell configuration added to ~/.bashrc"
    else
        print_status "Shell configuration already present"
    fi
}

# ============================================================================
# Setup Cron for Auto-Backup
# ============================================================================
setup_auto_backup() {
    print_step "Setting up automatic backups"

    # Create auto-backup cron entry (daily at 3 AM)
    local cron_entry="0 3 * * * /mnt/d/NCO-Dashboard/scripts/recovery/nco-auto-backup.sh >> /mnt/d/NCO-Backups/cron.log 2>&1"

    # Check if cron entry already exists
    if crontab -l 2>/dev/null | grep -q "nco-auto-backup"; then
        print_status "Auto-backup cron already configured"
    else
        (crontab -l 2>/dev/null; echo "$cron_entry") | crontab -
        print_success "Daily auto-backup scheduled (3:00 AM)"
    fi
}

# ============================================================================
# Verification
# ============================================================================
verify_installation() {
    print_step "Verifying installation"

    local all_ok=true

    # Check Node.js
    if command -v node &> /dev/null; then
        print_success "Node.js: $(node --version)"
    else
        print_error "Node.js: NOT FOUND"
        all_ok=false
    fi

    # Check npm
    if command -v npm &> /dev/null; then
        print_success "npm: $(npm --version)"
    else
        print_error "npm: NOT FOUND"
        all_ok=false
    fi

    # Check Redis
    if redis-cli ping &>/dev/null; then
        print_success "Redis: Running"
    else
        print_error "Redis: NOT RUNNING"
        all_ok=false
    fi

    # Check PM2
    if command -v pm2 &> /dev/null; then
        print_success "PM2: $(pm2 --version)"
    else
        print_error "PM2: NOT FOUND"
        all_ok=false
    fi

    # Check SQLite
    if command -v sqlite3 &> /dev/null; then
        print_success "SQLite: $(sqlite3 --version | cut -d' ' -f1)"
    else
        print_error "SQLite: NOT FOUND"
        all_ok=false
    fi

    # Check AI CLIs
    echo ""
    print_status "AI CLI Status:"
    [ -x "$(command -v claude)" ] && print_success "  Claude Code: Installed" || print_warning "  Claude Code: Not found"
    [ -x "$(command -v gemini)" ] && print_success "  Gemini: Installed" || print_warning "  Gemini: Not found"
    [ -x "$(command -v codex)" ] && print_success "  Codex: Installed" || print_warning "  Codex: Not found"
    gh extension list 2>/dev/null | grep -q copilot && print_success "  Copilot: Installed" || print_warning "  Copilot: Not found"
    [ -x "$(command -v cursor)" ] || [ -x "$(command -v cursor-agent)" ] && print_success "  Cursor Agent: Installed" || print_warning "  Cursor Agent: Not found"

    echo ""
    if $all_ok; then
        print_success "All core components installed successfully!"
    else
        print_error "Some components failed to install"
    fi
}

# ============================================================================
# Show Summary
# ============================================================================
show_summary() {
    echo ""
    echo -e "${GREEN}════════════════════════════════════════════════════════════════${NC}"
    echo -e "${GREEN}              NCO Bootstrap Complete!                           ${NC}"
    echo -e "${GREEN}════════════════════════════════════════════════════════════════${NC}"
    echo ""
    echo -e "  ${CYAN}Next Steps:${NC}"
    echo -e "    1. ${YELLOW}source ~/.bashrc${NC}  - Reload shell configuration"
    echo -e "    2. ${YELLOW}nco-restore${NC}       - Restore data from backup (if available)"
    echo -e "    3. ${YELLOW}nco-start${NC}         - Start NCO system"
    echo ""
    echo -e "  ${CYAN}Quick Commands:${NC}"
    echo -e "    • nco-start    - Start full NCO stack"
    echo -e "    • nco-stop     - Stop all services"
    echo -e "    • nco-status   - Check health"
    echo -e "    • nco-backup   - Create backup"
    echo -e "    • nco-restore  - Restore from backup"
    echo -e "    • nco-logs     - View PM2 logs"
    echo ""
    echo -e "  ${CYAN}Documentation:${NC}"
    echo -e "    • Full guide: $NCO_DASHBOARD/scripts/recovery/README.md"
    echo ""
}

# ============================================================================
# Main
# ============================================================================
main() {
    print_header
    check_sudo

    local skip_ai=false
    local minimal=false

    while [[ "$#" -gt 0 ]]; do
        case $1 in
            --skip-ai-cli) skip_ai=true ;;
            --minimal) minimal=true ;;
            --help)
                echo "Usage: $0 [--skip-ai-cli|--minimal]"
                echo "  --skip-ai-cli  Skip AI CLI installation"
                echo "  --minimal      Install only core components (Node, Redis, PM2)"
                exit 0
                ;;
        esac
        shift
    done

    # Core installations
    install_system_packages
    install_nodejs
    install_redis
    install_pm2

    if ! $minimal; then
        install_python

        if ! $skip_ai; then
            install_ai_clis
        fi

        setup_nco_backend
        setup_dashboard
        setup_shell_config
        setup_auto_backup
    fi

    verify_installation
    show_summary
}

main "$@"
