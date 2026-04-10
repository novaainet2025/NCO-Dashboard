#!/bin/bash
# Auto cleanup temp-ing folder - removes files older than 2 days
# Run via cron: 0 */6 * * * /mnt/d/NCO-Dashboard/scripts/cleanup-temp-images.sh

TEMP_DIR="/mnt/d/NCO-Dashboard/temp-ing"
DAYS_OLD=2

if [ -d "$TEMP_DIR" ]; then
  COUNT=$(find "$TEMP_DIR" -name "*.png" -mtime +$DAYS_OLD | wc -l)
  find "$TEMP_DIR" -name "*.png" -mtime +$DAYS_OLD -delete
  echo "[$(date)] Cleaned $COUNT files older than $DAYS_OLD days from $TEMP_DIR"
fi
