#!/bin/bash
# LangChain NCO Service Startup Script

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${GREEN}=== LangChain NCO Service ===${NC}"

# Check Python
if ! command -v python3 &> /dev/null; then
    echo -e "${RED}Error: Python 3 is required${NC}"
    exit 1
fi

# Check if virtual environment exists
if [ ! -d "venv" ]; then
    echo -e "${YELLOW}Creating virtual environment...${NC}"
    python3 -m venv venv
fi

# Activate virtual environment
source venv/bin/activate

# Install/update dependencies
echo -e "${YELLOW}Installing dependencies...${NC}"
pip install -q -r requirements.txt

# Check for .env file
if [ ! -f ".env" ]; then
    if [ -f ".env.example" ]; then
        echo -e "${YELLOW}Warning: .env not found, copying from .env.example${NC}"
        cp .env.example .env
        echo -e "${YELLOW}Please edit .env with your API keys${NC}"
    fi
fi

# Create chroma directory if needed
mkdir -p chroma_db

# Start the service
echo -e "${GREEN}Starting LangChain NCO Service on port 6270...${NC}"
python -m uvicorn src.main:app --host 0.0.0.0 --port 6270 --reload
