#!/usr/bin/env node
/**
 * Test optimization on a single file
 */

import fs from 'fs';

// Icon name mapping (PascalCase to kebab-case)
function toKebabCase(str) {
  return str.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
}

// Generate optimized imports
function generateOptimizedImports(icons) {
  return icons.map(icon => {
    // Handle type imports (LucideIcon, etc)
    if (icon.startsWith('type ') || icon === 'LucideIcon') {
      return `import { ${icon} } from 'lucide-react';`;
    }

    const kebab = toKebabCase(icon);
    return `import ${icon} from 'lucide-react/dist/esm/icons/${kebab}';`;
  }).join('\n');
}

// Process file
function processFile(filePath) {
  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split('\n');

  let newLines = [];
  let inLucideImport = false;
  let importBuffer = '';
  let startLine = -1;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Check if line contains lucide-react import
    const hasLucideImport = line.includes("from 'lucide-react'") || line.includes('from "lucide-react"');

    // Start of lucide import
    if (hasLucideImport && line.includes('import')) {
      if (line.includes('{') && line.includes('}')) {
        // Single-line import
        const match = line.match(/import\s+{([^}]+)}\s+from\s+['"]lucide-react['"]/);
        if (match) {
          const icons = match[1]
            .split(',')
            .map(icon => icon.trim())
            .filter(Boolean);

          const optimized = generateOptimizedImports(icons);
          newLines.push(optimized);
          console.log(`✅ Optimized single-line import with ${icons.length} icons`);
          continue;
        }
      } else if (line.includes('import') && line.includes('{')) {
        // Multi-line import start
        inLucideImport = true;
        importBuffer = line;
        startLine = i;
        continue;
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
        // End of import
        const match = importBuffer.match(/import\s+{([^}]+)}\s+from\s+['"]lucide-react['"]/s);
        if (match) {
          const icons = match[1]
            .split(',')
            .map(icon => icon.trim())
            .filter(Boolean);

          const optimized = generateOptimizedImports(icons);
          newLines.push(optimized);
          console.log(`✅ Optimized multi-line import with ${icons.length} icons (lines ${startLine + 1}-${i + 1})`);
        }

        inLucideImport = false;
        importBuffer = '';
        startLine = -1;
        continue;
      } else if (line.includes('}')) {
        // End of a non-lucide import, just add it back
        for (const buffLine of importBuffer.split('\n')) {
          newLines.push(buffLine);
        }
        newLines.push(line);
        inLucideImport = false;
        importBuffer = '';
        startLine = -1;
        continue;
      }
      continue;
    }

    newLines.push(line);
  }

  return newLines.join('\n');
}

const testFile = process.argv[2] || 'src/components/layout/Header.tsx';
console.log(`🔍 Testing on: ${testFile}\n`);

const result = processFile(testFile);
console.log('\n📄 First 50 lines of result:\n');
console.log(result.split('\n').slice(0, 50).join('\n'));
