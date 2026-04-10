#!/bin/bash
# NCO CLI Installation Script
# Installs the NCO wrapper as /usr/local/bin/nco

set -e

# Color codes
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m'

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
NCO_CLI_SCRIPT="$SCRIPT_DIR/nco-cli.sh"
INSTALL_PATH="/usr/local/bin/nco"

# Default IPC-Redis location
DEFAULT_IPC_REDIS_ROOT="/mnt/d/ipc-redis"

echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${CYAN}NCO CLI Installation${NC}"
echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""

# Check if running as root
if [ "$EUID" -ne 0 ]; then
    echo -e "${RED}❌ Error: This script must be run as root or with sudo${NC}"
    echo -e "${YELLOW}   Usage: sudo bash $0${NC}"
    exit 1
fi

# Check if NCO CLI script exists
if [ ! -f "$NCO_CLI_SCRIPT" ]; then
    echo -e "${RED}❌ Error: NCO CLI script not found at $NCO_CLI_SCRIPT${NC}"
    exit 1
fi

echo -e "${BLUE}📋 Installation Steps:${NC}"
echo ""

# Step 1: Verify IPC-Redis location
echo -e "${CYAN}[1/4] Verifying IPC-Redis installation...${NC}"

IPC_REDIS_ROOT="${IPC_REDIS_ROOT:-$DEFAULT_IPC_REDIS_ROOT}"

if [ ! -d "$IPC_REDIS_ROOT" ]; then
    echo -e "${YELLOW}⚠️  Warning: IPC-Redis not found at $IPC_REDIS_ROOT${NC}"
    echo ""
    read -p "Enter IPC-Redis installation path: " CUSTOM_PATH

    if [ -z "$CUSTOM_PATH" ]; then
        echo -e "${RED}❌ Installation cancelled${NC}"
        exit 1
    fi

    if [ ! -d "$CUSTOM_PATH" ]; then
        echo -e "${RED}❌ Error: Directory not found: $CUSTOM_PATH${NC}"
        exit 1
    fi

    IPC_REDIS_ROOT="$CUSTOM_PATH"
fi

echo -e "   ${GREEN}✅ IPC-Redis found at: $IPC_REDIS_ROOT${NC}"
echo ""

# Step 2: Create wrapper with correct IPC_REDIS_ROOT
echo -e "${CYAN}[2/4] Creating NCO CLI wrapper...${NC}"

# Read the script and update IPC_REDIS_ROOT
TEMP_SCRIPT=$(mktemp)
sed "s|IPC_REDIS_ROOT=\"\${IPC_REDIS_ROOT:-/mnt/d/ipc-redis}\"|IPC_REDIS_ROOT=\"\${IPC_REDIS_ROOT:-$IPC_REDIS_ROOT}\"|" \
    "$NCO_CLI_SCRIPT" > "$TEMP_SCRIPT"

echo -e "   ${GREEN}✅ Wrapper created${NC}"
echo ""

# Step 3: Install to /usr/local/bin
echo -e "${CYAN}[3/4] Installing to $INSTALL_PATH...${NC}"

# Backup existing nco command if it exists
if [ -f "$INSTALL_PATH" ]; then
    BACKUP_PATH="${INSTALL_PATH}.backup.$(date +%Y%m%d_%H%M%S)"
    echo -e "   ${YELLOW}⚠️  Existing 'nco' command found, backing up to $BACKUP_PATH${NC}"
    cp "$INSTALL_PATH" "$BACKUP_PATH"
fi

# Copy wrapper to /usr/local/bin
cp "$TEMP_SCRIPT" "$INSTALL_PATH"
chmod +x "$INSTALL_PATH"
rm "$TEMP_SCRIPT"

echo -e "   ${GREEN}✅ Installed to $INSTALL_PATH${NC}"
echo ""

# Step 4: Verify installation
echo -e "${CYAN}[4/4] Verifying installation...${NC}"

if ! command -v nco &> /dev/null; then
    echo -e "${RED}❌ Error: 'nco' command not found in PATH${NC}"
    echo -e "${YELLOW}   Make sure /usr/local/bin is in your PATH${NC}"
    exit 1
fi

NCO_VERSION=$(nco help 2>&1 | head -2 | tail -1 || echo "unknown")

echo -e "   ${GREEN}✅ Installation verified${NC}"
echo ""

# Success message
echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${GREEN}✅ NCO CLI installed successfully!${NC}"
echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""
echo -e "${BLUE}📚 Quick Start:${NC}"
echo ""
echo -e "   ${CYAN}# View help${NC}"
echo -e "   nco help"
echo ""
echo -e "   ${CYAN}# Check system status${NC}"
echo -e "   nco status"
echo ""
echo -e "   ${CYAN}# Start an AI daemon${NC}"
echo -e "   nco start gemini"
echo ""
echo -e "   ${CYAN}# Send a task${NC}"
echo -e "   nco send gemini \"Analyze the code structure\""
echo ""
echo -e "   ${CYAN}# View logs${NC}"
echo -e "   nco logs gemini"
echo ""
echo -e "${BLUE}📖 Configuration:${NC}"
echo ""
echo -e "   IPC-Redis Root: ${GREEN}$IPC_REDIS_ROOT${NC}"
echo -e "   Install Path:   ${GREEN}$INSTALL_PATH${NC}"
echo ""
echo -e "${YELLOW}💡 Tip: Run 'nco health' to verify your NCO installation${NC}"
echo ""
echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
