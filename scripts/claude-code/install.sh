#!/bin/bash
# ============================================================================
# NCO Claude Code Integration Installer
# ============================================================================
# This script sets up Claude Code to use NCO Dashboard as the parent
# configuration source. All NCO settings will be inherited from:
#   /mnt/d/NCO-Dashboard/config/nco-global.json
#
# Usage: bash /mnt/d/NCO-Dashboard/scripts/claude-code/install.sh
# ============================================================================

set -e

NCO_ROOT="/mnt/d/NCO-Dashboard"
CLAUDE_HOME="${HOME}/.claude"
CLAUDE_HOOKS="${CLAUDE_HOME}/hooks"
CLAUDE_SETTINGS="${CLAUDE_HOME}/settings.json"

echo "=============================================="
echo "  NCO Claude Code Integration Installer"
echo "=============================================="
echo ""

# 1. Ensure directories exist
echo "[1/5] Creating directories..."
mkdir -p "$CLAUDE_HOOKS"
echo "  ✓ ${CLAUDE_HOOKS}"

# 2. Backup existing files
echo "[2/5] Backing up existing files..."
BACKUP_DIR="${CLAUDE_HOME}/backups/$(date +%Y%m%d_%H%M%S)"
mkdir -p "$BACKUP_DIR"

if [ -f "${CLAUDE_HOOKS}/nco-statusline.sh" ] && [ ! -L "${CLAUDE_HOOKS}/nco-statusline.sh" ]; then
    cp "${CLAUDE_HOOKS}/nco-statusline.sh" "${BACKUP_DIR}/"
    echo "  ✓ Backed up nco-statusline.sh"
fi

if [ -f "$CLAUDE_SETTINGS" ]; then
    cp "$CLAUDE_SETTINGS" "${BACKUP_DIR}/"
    echo "  ✓ Backed up settings.json"
fi

# 3. Create symlink for statusline script
echo "[3/5] Creating symlinks..."
rm -f "${CLAUDE_HOOKS}/nco-statusline.sh"
ln -sf "${NCO_ROOT}/scripts/claude-code/nco-statusline.sh" "${CLAUDE_HOOKS}/nco-statusline.sh"
echo "  ✓ Symlink: ~/.claude/hooks/nco-statusline.sh -> ${NCO_ROOT}/scripts/claude-code/nco-statusline.sh"

# 4. Update Claude Code settings
echo "[4/5] Updating Claude Code settings..."
if [ -f "$CLAUDE_SETTINGS" ]; then
    # Update existing settings
    TEMP_SETTINGS=$(mktemp)
    jq '.statusLine = {
        "type": "command",
        "command": "bash ~/.claude/hooks/nco-statusline.sh",
        "_parent": "/mnt/d/NCO-Dashboard/config/nco-global.json",
        "_inheritedFrom": "NCO Dashboard"
    }' "$CLAUDE_SETTINGS" > "$TEMP_SETTINGS"
    mv "$TEMP_SETTINGS" "$CLAUDE_SETTINGS"
else
    # Create new settings file
    cat > "$CLAUDE_SETTINGS" << 'EOF'
{
  "statusLine": {
    "type": "command",
    "command": "bash ~/.claude/hooks/nco-statusline.sh",
    "_parent": "/mnt/d/NCO-Dashboard/config/nco-global.json",
    "_inheritedFrom": "NCO Dashboard"
  }
}
EOF
fi
echo "  ✓ Updated ${CLAUDE_SETTINGS}"

# 5. Verify installation
echo "[5/5] Verifying installation..."
echo ""

# Test statusline script
TEST_OUTPUT=$(echo '{"model":{"display_name":"Test"},"workspace":{"project_dir":"/test"},"context_window":{"total_input_tokens":1000,"total_output_tokens":500,"context_window_size":200000},"cost":{"total_cost_usd":0.50}}' | bash "${CLAUDE_HOOKS}/nco-statusline.sh" 2>/dev/null)

if [ -n "$TEST_OUTPUT" ]; then
    echo "  ✓ Status line test passed"
    echo ""
    echo "  Preview: $TEST_OUTPUT"
else
    echo "  ⚠ Status line test failed (NCO may be offline)"
fi

echo ""
echo "=============================================="
echo "  Installation Complete!"
echo "=============================================="
echo ""
echo "  Parent Config: ${NCO_ROOT}/config/nco-global.json"
echo "  Status Script: ${NCO_ROOT}/scripts/claude-code/nco-statusline.sh"
echo "  Symlink:       ${CLAUDE_HOOKS}/nco-statusline.sh"
echo "  Backup:        ${BACKUP_DIR}/"
echo ""
echo "  Restart Claude Code to apply changes."
echo ""
