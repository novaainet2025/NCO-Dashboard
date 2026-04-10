#!/usr/bin/env node
/**
 * Issue Log Migration Script
 * JSON → SQLite 마이그레이션
 */

const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

const JSON_PATH = '/mnt/d/NCO-Dashboard/.nco-workspace/issue-log.json';
const DB_PATH = '/mnt/d/NCO-Dashboard/db/nco.db';

// Severity mapping
const severityMap = {
  'P1': 'critical',
  'P2': 'high',
  'P3': 'medium',
  'P4': 'low',
  'critical': 'critical',
  'high': 'high',
  'medium': 'medium',
  'low': 'low'
};

function migrate() {
  console.log('=== Issue Log Migration ===\n');

  // Read JSON
  const jsonData = JSON.parse(fs.readFileSync(JSON_PATH, 'utf-8'));
  const issues = jsonData.issues || [];
  console.log(`Found ${issues.length} issues in JSON`);

  // Open SQLite
  const db = new Database(DB_PATH);

  // Get existing IDs
  const existingIds = new Set(
    db.prepare('SELECT id FROM Issue').all().map(r => r.id)
  );
  console.log(`Found ${existingIds.size} existing issues in SQLite`);

  // Prepare insert statement
  const insert = db.prepare(`
    INSERT OR IGNORE INTO Issue (
      id, title, description, category, severity, status, reporter,
      source, errorMessage, affectedComponents, tags, resolution,
      resolvedAt, resolvedBy, autoFixAttempts, createdAt, updatedAt
    ) VALUES (
      @id, @title, @description, @category, @severity, @status, @reporter,
      @source, @errorMessage, @affectedComponents, @tags, @resolution,
      @resolvedAt, @resolvedBy, @autoFixAttempts, @createdAt, @updatedAt
    )
  `);

  let migrated = 0;
  let skipped = 0;

  const now = new Date().toISOString();

  for (const issue of issues) {
    if (existingIds.has(issue.id)) {
      skipped++;
      continue;
    }

    try {
      insert.run({
        id: issue.id,
        title: issue.title || 'Untitled',
        description: issue.description || null,
        category: issue.category || 'general',
        severity: severityMap[issue.severity] || 'medium',
        status: issue.status || 'Open',
        reporter: issue.reporter || 'System',
        source: issue.source || null,
        errorMessage: issue.error_message || null,
        affectedComponents: Array.isArray(issue.tags) ? issue.tags.join(',') : (issue.tags || null),
        tags: Array.isArray(issue.tags) ? issue.tags.join(',') : (issue.tags || null),
        resolution: issue.resolution || null,
        resolvedAt: issue.status === 'Resolved' ? (issue.timestamp || now) : null,
        resolvedBy: issue.resolved_by || null,
        autoFixAttempts: 0,
        createdAt: issue.timestamp || now,
        updatedAt: now
      });
      migrated++;
    } catch (err) {
      console.error(`Error migrating issue ${issue.id}:`, err.message);
    }
  }

  db.close();

  console.log(`\n=== Migration Complete ===`);
  console.log(`Migrated: ${migrated}`);
  console.log(`Skipped (existing): ${skipped}`);
  console.log(`Total in SQLite: ${existingIds.size + migrated}`);
}

migrate();
