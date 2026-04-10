
import { createRequire } from 'module';
import * as path from 'path';
import * as fs from 'fs';

const require = createRequire(import.meta.url);
const Database = require('better-sqlite3');

const dbDir = path.join(process.cwd(), 'db');
const dbPath = path.join(dbDir, 'nco.db');

if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const db = new Database(dbPath);

console.log('Initializing Issue table...');

db.exec(`
  CREATE TABLE IF NOT EXISTS Issue (
    id TEXT PRIMARY KEY,
    title TEXT,
    description TEXT,
    category TEXT,
    severity TEXT,
    status TEXT,
    reporter TEXT,
    resolution TEXT,
    resolvedAt TEXT,
    resolvedBy TEXT,
    createdAt TEXT,
    updatedAt TEXT
  );
  CREATE INDEX IF NOT EXISTS idx_issue_createdAt ON Issue(createdAt);
  CREATE INDEX IF NOT EXISTS idx_issue_status ON Issue(status);
  CREATE INDEX IF NOT EXISTS idx_issue_category ON Issue(category);
`);

console.log('Issue table initialized successfully.');
db.close();
