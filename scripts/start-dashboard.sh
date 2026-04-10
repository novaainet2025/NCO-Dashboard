#!/bin/bash
# Dashboard starter script with proper PATH setup

# Load nvm
export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && \. "$NVM_DIR/nvm.sh"

# Fallback PATH setup
export PATH="$HOME/.nvm/versions/node/$(ls -1 $HOME/.nvm/versions/node 2>/dev/null | tail -1)/bin:$PATH"
export PATH="/usr/local/bin:/usr/bin:$PATH"

cd /mnt/d/NCO-Dashboard

# Check if npm is available
if ! command -v npm &>/dev/null; then
    echo "ERROR: npm not found in PATH"
    echo "PATH: $PATH"
    exit 1
fi

echo "Starting Dashboard with npm from: $(which npm)"
npm run dev
