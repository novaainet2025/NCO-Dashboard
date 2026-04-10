#!/bin/bash
# NCO Dashboard Production Deployment Script
# Agent Group 46-50 - Phase 5 Production Configuration

set -e  # Exit on error

echo "🚀 NCO Dashboard Production Deployment"
echo "======================================="
echo ""

# Color codes for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# 1. Pre-deployment checks
echo "📋 Pre-deployment checks..."
echo ""

# Check if we're in the right directory
if [ ! -f "package.json" ]; then
    echo -e "${RED}❌ ERROR: package.json not found. Run this script from the project root.${NC}"
    exit 1
fi

# Check for production environment file
if [ ! -f ".env.production" ]; then
    echo -e "${YELLOW}⚠️  WARNING: .env.production file not found${NC}"
    echo "   Creating from .env.local template..."
    if [ -f ".env.local" ]; then
        cp .env.local .env.production
        echo -e "${YELLOW}   Please update .env.production with production URLs before deploying!${NC}"
    else
        echo -e "${RED}❌ ERROR: No environment file found${NC}"
        exit 1
    fi
fi

echo -e "${GREEN}✓ Environment configuration found${NC}"

# Check Node.js version
NODE_VERSION=$(node --version | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo -e "${RED}❌ ERROR: Node.js 18+ required (found v$NODE_VERSION)${NC}"
    exit 1
fi
echo -e "${GREEN}✓ Node.js version: $(node --version)${NC}"

# Check npm
if ! command -v npm &> /dev/null; then
    echo -e "${RED}❌ ERROR: npm not found${NC}"
    exit 1
fi
echo -e "${GREEN}✓ npm version: $(npm --version)${NC}"

echo ""

# 2. Clean previous build
echo "🧹 Cleaning previous build..."
if [ -d "dist" ]; then
    rm -rf dist
    echo -e "${GREEN}✓ Removed old dist directory${NC}"
fi
echo ""

# 3. Install dependencies
echo "📦 Installing dependencies..."
npm ci --production=false
echo -e "${GREEN}✓ Dependencies installed${NC}"
echo ""

# 4. Run linting (optional, comment out if too strict)
echo "🔍 Running linter..."
if npm run lint; then
    echo -e "${GREEN}✓ Linting passed${NC}"
else
    echo -e "${YELLOW}⚠️  Linting warnings detected (continuing anyway)${NC}"
fi
echo ""

# 5. Build production bundle
echo "🏗️  Building production bundle..."
echo "   This may take 30-60 seconds..."
npm run build

# Verify build output
if [ ! -f "dist/index.html" ]; then
    echo -e "${RED}❌ ERROR: Build failed - dist/index.html not found${NC}"
    exit 1
fi

if [ ! -f "dist/service-worker.js" ]; then
    echo -e "${RED}❌ ERROR: Service worker not built${NC}"
    exit 1
fi

echo -e "${GREEN}✓ Build successful${NC}"
echo ""

# 6. Build verification
echo "🔎 Verifying build..."
TOTAL_SIZE=$(du -sh dist | cut -f1)
FILE_COUNT=$(find dist -type f | wc -l)
JS_COUNT=$(find dist -name "*.js" | wc -l)
CSS_COUNT=$(find dist -name "*.css" | wc -l)

echo "   Total size: $TOTAL_SIZE"
echo "   Total files: $FILE_COUNT"
echo "   JavaScript files: $JS_COUNT"
echo "   CSS files: $CSS_COUNT"
echo -e "${GREEN}✓ Build verified${NC}"
echo ""

# 7. Bundle analysis (optional)
echo "📊 Analyzing bundle..."
if npm run analyze:bundle 2>/dev/null; then
    echo -e "${GREEN}✓ Bundle analysis complete${NC}"
else
    echo -e "${YELLOW}⚠️  Bundle analysis skipped (optional)${NC}"
fi
echo ""

# 8. Security check
echo "🔒 Security check..."
if [ -f "dist/.env.local" ] || [ -f "dist/.env.production" ]; then
    echo -e "${RED}❌ ERROR: Environment files found in dist/ (security risk)${NC}"
    exit 1
fi
echo -e "${GREEN}✓ No sensitive files in build${NC}"
echo ""

# 9. Success summary
echo ""
echo "========================================="
echo -e "${GREEN}✅ Production build successful!${NC}"
echo "========================================="
echo ""
echo "📦 Build Summary:"
echo "   Location: ./dist/"
echo "   Size: $TOTAL_SIZE"
echo "   Files: $FILE_COUNT"
echo "   Service Worker: ✓"
echo ""
echo "🚀 Deployment Options:"
echo ""
echo "   1. Static Hosting (nginx/Apache):"
echo "      scp -r dist/* user@server:/var/www/nco-dashboard/"
echo ""
echo "   2. Docker:"
echo "      docker build -t nco-dashboard:latest ."
echo "      docker run -d -p 6260:80 nco-dashboard:latest"
echo ""
echo "   3. Preview locally:"
echo "      npm run preview"
echo ""
echo "⚠️  Important:"
echo "   - Ensure NCO engine is running (ports 6200/6201)"
echo "   - Update .env.production with production URLs"
echo "   - Configure web server proxy for /api/ and /nco-ws"
echo "   - Enable HTTPS/WSS for production"
echo ""
echo "📚 Documentation:"
echo "   See: .nco-workspace/reports/phase5-production-config-report-20251201.md"
echo ""
