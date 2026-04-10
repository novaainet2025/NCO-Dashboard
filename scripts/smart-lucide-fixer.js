import fs from 'fs';
import path from 'path';
import { glob } from 'glob';

// 1. Get all valid Lucide icons
const lucideIconsPath = path.join(process.cwd(), 'node_modules', 'lucide-react', 'dist', 'esm', 'icons');
const validIconFiles = fs.readdirSync(lucideIconsPath).filter(f => f.endsWith('.js'));
const validIconsKebab = validIconFiles.map(f => f.replace('.js', ''));

// Convert kebab-case to PascalCase for matching in code
function toPascalCase(kebab) {
  return kebab.split('-').map(part => {
    if (!part) return '';
    return part.charAt(0).toUpperCase() + part.slice(1);
  }).join('');
}

const validIconsPascal = new Set(validIconsKebab.map(toPascalCase));
// Add common aliases or types
validIconsPascal.add('LucideIcon');

// 2. Process all files
const srcDir = path.join(process.cwd(), 'src');
const files = glob.sync('**/*.{ts,tsx}', { cwd: srcDir, absolute: true });

console.log(`Analyzing ${files.length} files for missing Lucide icons...`);

let totalFixed = 0;

for (const file of files) {
  const content = fs.readFileSync(file, 'utf8');
  
  // Find all used components that look like Lucide icons
  // This matches <IconName ... or {IconName} or icon: IconName
  // We use a broad regex then filter against validIconsPascal
  const usedSymbols = new Set();
  
  // Match <IconName
  const jsxRegex = /<([A-Z][a-zA-Z0-9]+)/g;
  let match;
  while ((match = jsxRegex.exec(content)) !== null) {
    if (validIconsPascal.has(match[1])) usedSymbols.add(match[1]);
  }
  
  // Match {IconName} or [IconName]
  const curlyRegex = /[{}\[\]\s,]([A-Z][a-zA-Z0-9]+)[{}\[\]\s,]/g;
  while ((match = curlyRegex.exec(content)) !== null) {
    if (validIconsPascal.has(match[1])) usedSymbols.add(match[1]);
  }

  // Match icon: IconName
  const propertyRegex = /icon:\s*([A-Z][a-zA-Z0-9]+)/g;
  while ((match = propertyRegex.exec(content)) !== null) {
    if (validIconsPascal.has(match[1])) usedSymbols.add(match[1]);
  }

  if (usedSymbols.size === 0) continue;

  // 3. Update the lucide-react import
  const lucideImportRegex = /import\s*{([^}]+)}\s*from\s*['"]lucide-react['"];?/g;
  const importMatch = lucideImportRegex.exec(content);
  
  if (importMatch) {
    const existingIconsStr = importMatch[1];
    const existingIcons = new Set(existingIconsStr.split(',').map(i => i.trim()).filter(Boolean));
    
    let needsUpdate = false;
    for (const symbol of usedSymbols) {
      // Check if it's already there (including aliases like "Search as SearchIcon")
      const isAlreadyImported = Array.from(existingIcons).some(i => i === symbol || i.endsWith(` as ${symbol}`));
      if (!isAlreadyImported) {
        existingIcons.add(symbol);
        needsUpdate = true;
      }
    }
    
    if (needsUpdate) {
      const newImport = `import { ${Array.from(existingIcons).sort().join(', ')} } from 'lucide-react';`;
      const newContent = content.replace(importMatch[0], newImport);
      fs.writeFileSync(file, newContent, 'utf8');
      totalFixed++;
      console.log(`Updated icons in: ${path.relative(srcDir, file)}`);
    }
  } else {
    // If no lucide-react import exists but icons are used, add it
    // (Only if they aren't defined in the file - simple check)
    const iconsToAdd = [];
    for (const symbol of usedSymbols) {
      if (!content.includes(`const ${symbol}`) && !content.includes(`function ${symbol}`) && !content.includes(`class ${symbol}`)) {
        iconsToAdd.push(symbol);
      }
    }
    
    if (iconsToAdd.length > 0) {
      const newImport = `import { ${iconsToAdd.sort().join(', ')} } from 'lucide-react';\n`;
      // Insert at top after any comments
      const lines = content.split('\n');
      let insertIndex = 0;
      while (insertIndex < lines.length && (lines[insertIndex].trim().startsWith('/*') || lines[insertIndex].trim().startsWith('//') || !lines[insertIndex].trim())) {
        insertIndex++;
      }
      lines.splice(insertIndex, 0, newImport);
      fs.writeFileSync(file, lines.join('\n'), 'utf8');
      totalFixed++;
      console.log(`Added missing import to: ${path.relative(srcDir, file)}`);
    }
  }
}

console.log(`Done! Fixed ${totalFixed} files.`);
