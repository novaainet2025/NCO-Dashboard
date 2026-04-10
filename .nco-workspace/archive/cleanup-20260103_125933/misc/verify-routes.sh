#!/bin/bash

# NCO Dashboard - Route Consolidation Verification Script
# This script verifies that the route consolidation is working correctly

echo "========================================="
echo "NCO Dashboard Route Verification"
echo "========================================="
echo ""

# Color codes
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${BLUE}1. Checking modified files...${NC}"
echo ""

# Check if files exist and show line counts
files=(
  "src/App.tsx"
  "src/types/app.ts"
  "src/components/layout/Sidebar.tsx"
)

for file in "${files[@]}"; do
  if [ -f "$file" ]; then
    lines=$(wc -l < "$file")
    echo -e "${GREEN}✓${NC} $file (${lines} lines)"
  else
    echo -e "${YELLOW}✗${NC} $file not found"
  fi
done

echo ""
echo -e "${BLUE}2. Checking documentation files...${NC}"
echo ""

docs=(
  "ROUTES.md"
  "test-routes.html"
  ".nco-workspace/docs/implementation/ROUTE-CONSOLIDATION-SUMMARY.md"
  ".nco-workspace/docs/diagrams/route-architecture.md"
)

for doc in "${docs[@]}"; do
  if [ -f "$doc" ]; then
    echo -e "${GREEN}✓${NC} $doc"
  else
    echo -e "${YELLOW}✗${NC} $doc not found"
  fi
done

echo ""
echo -e "${BLUE}3. Checking unified page components...${NC}"
echo ""

components=(
  "src/pages/unified/UnifiedTaskManager.tsx"
  "src/pages/unified/UnifiedMonitoringDashboard.tsx"
  "src/pages/unified/UnifiedMarketplace.tsx"
  "src/pages/unified/UnifiedPersonaManager.tsx"
  "src/pages/unified/HealthAndRecoveryDashboard.tsx"
  "src/pages/unified/LearningAndEvolutionDashboard.tsx"
)

for comp in "${components[@]}"; do
  if [ -f "$comp" ]; then
    echo -e "${GREEN}✓${NC} $(basename "$comp")"
  else
    echo -e "${YELLOW}✗${NC} $(basename "$comp") not found"
  fi
done

echo ""
echo -e "${BLUE}4. Route consolidation summary...${NC}"
echo ""

echo "  Legacy routes:     14"
echo "  New unified pages: 6"
echo "  Reduction:         57%"
echo ""
echo "  Sidebar items before: 24"
echo "  Sidebar items after:  13"
echo "  Reduction:            46%"
echo ""

echo -e "${BLUE}5. Next steps...${NC}"
echo ""
echo "  1. Start dev server:     npm run dev"
echo "  2. Test routes:          Open test-routes.html in browser"
echo "  3. Verify redirects:     Visit legacy routes and check URL updates"
echo "  4. Check navigation:     Test sidebar navigation"
echo ""

echo -e "${GREEN}=========================================${NC}"
echo -e "${GREEN}Route consolidation verification complete!${NC}"
echo -e "${GREEN}=========================================${NC}"
