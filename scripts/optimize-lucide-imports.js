#!/usr/bin/env node
/**
 * Optimize Lucide React imports to reduce bundle size
 * Changes barrel imports to direct ESM imports for better tree-shaking
 */

import fs from 'fs';
import path from 'path';
import { glob } from 'glob';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Icon name mapping (PascalCase to kebab-case)
function toKebabCase(str) {
  // Handle all conversion cases for Lucide icon names
  return str
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1-$2')     // XCircle -> X-Circle
    .replace(/([a-z\d])([A-Z])/g, '$1-$2')         // fooBar, foo2Bar -> foo-Bar, foo2-Bar
    .replace(/([A-Z])([A-Z][a-z])/g, '$1-$2')      // XYZFoo -> XYZ-Foo
    .replace(/([a-zA-Z])(\d)/g, '$1-$2')           // foo2, Bar3 -> foo-2, Bar-3
    .replace(/(\d)([a-zA-Z])/g, '$1-$2')           // 2Bar, 3foo -> 2-Bar, 3-foo
    .toLowerCase();
}

// Parse import statement
function parseImport(line) {
  const match = line.match(/import\s+{([^}]+)}\s+from\s+['"]lucide-react['"]/);
  if (!match) return null;

  const icons = match[1]
    .split(',')
    .map(icon => icon.trim())
    .filter(Boolean);

  return { icons, originalLine: line };
}

// Generate optimized imports
function generateOptimizedImports(icons) {
  return icons.map(icon => {
    // Handle type imports (LucideIcon, etc)
    if (icon.startsWith('type ') || icon === 'LucideIcon') {
      return `import { ${icon} } from 'lucide-react';`;
    }

    // Handle aliased imports (e.g., "Terminal as TerminalIcon")
    const aliasMatch = icon.match(/^(\w+)\s+as\s+(\w+)$/);
    if (aliasMatch) {
      const [, originalName, alias] = aliasMatch;
      const kebab = toKebabCase(originalName);
      return `import ${alias} from 'lucide-react/dist/esm/icons/${kebab}';`;
    }

    const kebab = toKebabCase(icon);
    return `import ${icon} from 'lucide-react/dist/esm/icons/${kebab}';`;
  }).join('\n');
}

// Process file
function processFile(filePath, dryRun = true) {
  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split('\n');

  let modified = false;
  let newLines = [];
  let stats = { file: filePath, iconCount: 0, changed: false };
  let inLucideImport = false;
  let importBuffer = '';
  let startLine = -1;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Check if line contains lucide-react import
    const hasLucideImport = line.includes("from 'lucide-react'") || line.includes('from "lucide-react"');

    // Start of lucide import (single-line)
    if (hasLucideImport && line.includes('import')) {
      if (line.includes('{') && line.includes('}')) {
        // Single-line import
        const match = line.match(/import\s+{([^}]+)}\s+from\s+['"]lucide-react['"]/);
        if (match) {
          const icons = match[1]
            .split(',')
            .map(icon => icon.trim())
            .filter(Boolean);

          stats.iconCount = icons.length;
          stats.changed = true;
          modified = true;

          const optimized = generateOptimizedImports(icons);
          newLines.push(optimized);
          continue;
        }
      }
    }

    // Check if we're starting a multi-line import
    if (!inLucideImport && line.includes('import') && line.includes('{') && !line.includes('}')) {
      // Could be the start of any multi-line import
      importBuffer = line;
      startLine = i;
      // We'll check if it's lucide-react when we find the closing
      inLucideImport = 'maybe';
      continue;
    }

    // Continuation of multi-line import
    if (inLucideImport) {
      importBuffer += '\n' + line;

      if (line.includes('}') && (line.includes("from 'lucide-react'") || line.includes('from "lucide-react"'))) {
        // End of lucide import
        const match = importBuffer.match(/import\s+{([^}]+)}\s+from\s+['"]lucide-react['"]/s);
        if (match) {
          const icons = match[1]
            .split(',')
            .map(icon => icon.trim())
            .filter(Boolean);

          stats.iconCount = icons.length;
          stats.changed = true;
          modified = true;

          const optimized = generateOptimizedImports(icons);
          newLines.push(optimized);
        }

        inLucideImport = false;
        importBuffer = '';
        startLine = -1;
        continue;
      } else if (line.includes('}')) {
        // End of a non-lucide import, just add it back
        const bufferLines = importBuffer.split('\n');
        for (const buffLine of bufferLines) {
          newLines.push(buffLine);
        }
        // Only add the closing line if it's not already in the buffer
        if (!importBuffer.includes(line.trim())) {
          newLines.push(line);
        }
        inLucideImport = false;
        importBuffer = '';
        startLine = -1;
        continue;
      }
      continue;
    }

    newLines.push(line);
  }

  if (modified) {
    const newContent = newLines.join('\n');

    if (!dryRun) {
      fs.writeFileSync(filePath, newContent, 'utf8');
      console.log(`✅ Optimized: ${filePath} (${stats.iconCount} icons)`);
    } else {
      console.log(`📋 Would optimize: ${filePath} (${stats.iconCount} icons)`);
    }
  }

  return stats;
}

// Main
function main() {
  const args = process.argv.slice(2);
  const dryRun = !args.includes('--apply');
  const srcDir = path.join(__dirname, '..', 'src');

  console.log('🔍 Analyzing Lucide React imports...\n');

  // Find all TS/TSX files
  const files = glob.sync('**/*.{ts,tsx}', {
    cwd: srcDir,
    absolute: true,
    ignore: ['**/*.d.ts', '**/node_modules/**']
  });

  const results = [];
  let totalIcons = 0;

  for (const file of files) {
    const stats = processFile(file, dryRun);
    if (stats.changed) {
      results.push(stats);
      totalIcons += stats.iconCount;
    }
  }

  console.log('\n📊 Summary:');
  console.log(`   Files to optimize: ${results.length}`);
  console.log(`   Total icons: ${totalIcons}`);
  console.log(`   Estimated savings: ~${Math.round(totalIcons * 0.5)}KB`);

  if (dryRun) {
    console.log('\n💡 Run with --apply to apply changes');
  } else {
    console.log('\n✅ Optimization complete!');
  }

  // Show top 10 files
  console.log('\n🔝 Top 10 files by icon count:');
  results
    .sort((a, b) => b.iconCount - a.iconCount)
    .slice(0, 10)
    .forEach((stat, i) => {
      const rel = path.relative(srcDir, stat.file);
      console.log(`   ${i + 1}. ${rel} (${stat.iconCount} icons)`);
    });
}

main();
