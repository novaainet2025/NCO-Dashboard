#!/bin/bash

# Theme Color Migration Script
# Converts hardcoded colors to CSS variables

echo "=== NCO Dashboard Theme Color Migration ==="
echo "Date: $(date)"
echo ""

# Check for dry-run mode
DRY_RUN=${1:-"--dry-run"}

if [ "$DRY_RUN" == "--apply" ]; then
  echo "⚠️  RUNNING IN APPLY MODE - Files will be modified!"
  echo "Press Ctrl+C within 5 seconds to cancel..."
  sleep 5
else
  echo "Running in DRY-RUN mode. Use --apply to make changes."
fi

echo ""

# Color mappings
# Format: old_color|new_color
declare -a BACKGROUND_MAPPINGS=(
  "bg-gray-900|bg-background"
  "bg-gray-800|bg-card"
  "bg-gray-700|bg-muted"
  "bg-slate-900|bg-background"
  "bg-slate-800|bg-card"
)

declare -a TEXT_MAPPINGS=(
  "text-gray-100|text-foreground"
  "text-gray-200|text-foreground"
  "text-gray-50|text-foreground"
)

declare -a BORDER_MAPPINGS=(
  "border-gray-700|border-border"
  "border-gray-600|border-border"
  "border-gray-800|border-border"
)

# Function to apply sed replacements
apply_replacement() {
  local pattern=$1
  local replacement=$2
  local file=$3

  if [ "$DRY_RUN" == "--apply" ]; then
    sed -i "s/$pattern/$replacement/g" "$file"
    echo "  Applied: $pattern → $replacement"
  else
    local count=$(grep -c "$pattern" "$file" 2>/dev/null || echo 0)
    if [ "$count" -gt 0 ]; then
      echo "  Would replace: $pattern → $replacement ($count occurrences)"
    fi
  fi
}

# Process each .tsx file
echo "Processing files..."
echo ""

for file in $(find src -name "*.tsx" 2>/dev/null); do
  # Skip files that don't have hardcoded colors
  if ! grep -q "bg-gray-\|text-gray-\|border-gray-\|bg-slate-" "$file" 2>/dev/null; then
    continue
  fi

  echo "📄 $file"

  # Apply background mappings
  for mapping in "${BACKGROUND_MAPPINGS[@]}"; do
    old=$(echo "$mapping" | cut -d'|' -f1)
    new=$(echo "$mapping" | cut -d'|' -f2)
    apply_replacement "$old" "$new" "$file"
  done

  # Apply text mappings
  for mapping in "${TEXT_MAPPINGS[@]}"; do
    old=$(echo "$mapping" | cut -d'|' -f1)
    new=$(echo "$mapping" | cut -d'|' -f2)
    apply_replacement "$old" "$new" "$file"
  done

  # Apply border mappings
  for mapping in "${BORDER_MAPPINGS[@]}"; do
    old=$(echo "$mapping" | cut -d'|' -f1)
    new=$(echo "$mapping" | cut -d'|' -f2)
    apply_replacement "$old" "$new" "$file"
  done

  echo ""
done

echo "=== Migration Complete ==="

if [ "$DRY_RUN" != "--apply" ]; then
  echo ""
  echo "This was a DRY RUN. To apply changes, run:"
  echo "  ./scripts/ui-migration/migrate-theme-colors.sh --apply"
fi
