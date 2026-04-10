#!/usr/bin/env node
/**
 * Fix duplicate import closing braces
 */

import fs from 'fs';
import path from 'path';
import { glob } from 'glob';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function fixFile(filePath) {
  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split('\n');

  let fixed = false;
  let newLines = [];
  let prevLine = '';

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Detect duplicate closing braces from non-lucide imports
    if (line.trim() === prevLine.trim() &&
        line.includes('} from') &&
        !line.includes('lucide-react')) {
      // Skip duplicate
      fixed = true;
      console.log(`  Fixed duplicate at line ${i + 1}: ${line.trim()}`);
      continue;
    }

    newLines.push(line);
    prevLine = line;
  }

  if (fixed) {
    fs.writeFileSync(filePath, newLines.join('\n'), 'utf8');
    return true;
  }

  return false;
}

// Main
const srcDir = path.join(__dirname, '..', 'src');
const files = glob.sync('**/*.{ts,tsx}', {
  cwd: srcDir,
  absolute: true,
  ignore: ['**/*.d.ts', '**/node_modules/**']
});

console.log('🔧 Fixing duplicate import statements...\n');

let fixedCount = 0;
for (const file of files) {
  if (fixFile(file)) {
    const rel = path.relative(srcDir, file);
    console.log(`✅ Fixed: ${rel}`);
    fixedCount++;
  }
}

console.log(`\n📊 Fixed ${fixedCount} files`);
