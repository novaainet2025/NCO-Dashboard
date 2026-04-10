#!/bin/bash

# I18N Import Addition Script
# Adds useTranslation import to pages that don't have it

echo "=== NCO Dashboard I18N Import Addition ==="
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

# Find pages without i18n
PAGES=$(grep -rL "useTranslation\|useI18n" src/pages/*.tsx 2>/dev/null)

for file in $PAGES; do
  echo "📄 $file"

  if [ "$DRY_RUN" == "--apply" ]; then
    # Check if already has i18n import
    if grep -q "from '@/lib/i18n'" "$file"; then
      echo "  Already has i18n import, adding hook usage..."
    else
      # Add import at the top (after existing imports)
      # Find the last import line and add after it
      last_import_line=$(grep -n "^import" "$file" | tail -1 | cut -d: -f1)

      if [ -n "$last_import_line" ]; then
        sed -i "${last_import_line}a\\import { useTranslation } from '@/lib/i18n';" "$file"
        echo "  Added: import { useTranslation } from '@/lib/i18n';"
      fi
    fi
  else
    echo "  Would add: import { useTranslation } from '@/lib/i18n';"
  fi

  echo ""
done

echo "=== Import Addition Complete ==="

if [ "$DRY_RUN" != "--apply" ]; then
  echo ""
  echo "This was a DRY RUN. To apply changes, run:"
  echo "  ./scripts/ui-migration/add-i18n-import.sh --apply"
  echo ""
  echo "NOTE: After adding imports, you still need to:"
  echo "  1. Add 'const { t } = useTranslation();' in each component"
  echo "  2. Replace hardcoded strings with t('key') calls"
fi
