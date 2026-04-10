import fs from 'fs';
import path from 'path';
import { glob } from 'glob';

const srcDir = path.join(process.cwd(), 'src');
const files = glob.sync('**/*.{ts,tsx}', { cwd: srcDir, absolute: true });

for (const file of files) {
  let content = fs.readFileSync(file, 'utf8');
  let modified = false;

  // Pattern 1: import { \n import { ... } from 'lucide-react';
  // This happened because my previous script inserted lucide-react import into existing multi-line imports.
  const nestedImportRegex = /import\s*{\s*import\s*{([^}]+)}\s*from\s*['"]lucide-react['"];/g;
  if (nestedImportRegex.test(content)) {
    content = content.replace(nestedImportRegex, (match, icons) => {
      return `import { ${icons.trim()} } from 'lucide-react';\nimport {`;
    });
    modified = true;
  }

  // Pattern 2: Move lucide-react imports out of other imports
  // If we see '} from 'lucide-react';' in the middle of another import block
  // Actually, let's just find any 'import { ... } from 'lucide-react';' that is INSIDE another import { ... } block
  
  // A better way is to find all lucide-react imports and move them to the top of the file
  const lucideImportRegex = /import\s*{[^}]+}\s*from\s*['"]lucide-react['"];?\n?/g;
  const lucideMatches = [...content.matchAll(lucideImportRegex)];
  
  if (lucideMatches.length > 0) {
    // Extract icons from all lucide imports
    const icons = new Set();
    for (const match of lucideMatches) {
      const iconList = match[0].match(/{([^}]+)}/)[1];
      iconList.split(',').forEach(i => icons.add(i.trim()));
    }
    
    // Remove all lucide imports
    content = content.replace(lucideImportRegex, '');
    
    // Clean up empty lines or double imports left behind
    content = content.replace(/import\s*{\s*}\s*from\s*['"][^'"]+['"];?\n?/g, '');
    
    // Construct single clean import
    const cleanImport = `import { ${Array.from(icons).sort().join(', ')} } from 'lucide-react';\n`;
    
    // Prepend to top of file (after any comments)
    const lines = content.split('\n');
    let firstImportIndex = lines.findIndex(l => l.trim().startsWith('import'));
    if (firstImportIndex === -1) firstImportIndex = 0;
    
    lines.splice(firstImportIndex, 0, cleanImport);
    content = lines.join('\n');
    modified = true;
  }

  // Pattern 3: Fix specific corruption in SystemTopologyDiagram and similar
  const corruptionRegex = /import\s+[\/\s]*Play\s+from\s+['"]lucide-react\/dist\/esm\/icons\/\/\/[\s\w\/]+play['"];?/g;
  if (corruptionRegex.test(content)) {
    content = content.replace(corruptionRegex, "import { Play } from 'lucide-react';");
    modified = true;
  }
  
  // Pattern 4: Handle "import Bot from 'lucide-react/dist/esm/icons/bot';" if any remain
  const singleImportRegex = /import\s+(\w+)\s+from\s+['"]lucide-react\/dist\/esm\/icons\/[^'"]+['"];?\n?/g;
  if (singleImportRegex.test(content)) {
    const icons = new Set();
    const matches = [...content.matchAll(singleImportRegex)];
    for (const m of matches) {
      icons.add(m[1]);
    }
    content = content.replace(singleImportRegex, '');
    const cleanImport = `import { ${Array.from(icons).sort().join(', ')} } from 'lucide-react';\n`;
    const lines = content.split('\n');
    lines.unshift(cleanImport);
    content = lines.join('\n');
    modified = true;
  }

  // Final check for double braces or other common syntax errors at top
  content = content.replace(/import\s*{\s*import\s*{/g, 'import {');

  if (modified) {
    fs.writeFileSync(file, content, 'utf8');
    console.log(`Cleaned: ${file}`);
  }
}
