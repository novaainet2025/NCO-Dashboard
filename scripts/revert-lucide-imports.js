import fs from 'fs';
import path from 'path';
import { glob } from 'glob';

const srcDir = path.join(process.cwd(), 'src');
const files = glob.sync('**/*.{ts,tsx}', { cwd: srcDir, absolute: true });

console.log(`Processing ${files.length} files...`);

for (const file of files) {
  let content = fs.readFileSync(file, 'utf8');
  let modified = false;

  // Regex to match the optimized imports
  // Group 1: Icon name (alias)
  // Group 2: kebab-case path
  const importRegex = /import\s+(\w+)\s+from\s+['"]lucide-react\/dist\/esm\/icons\/([^'"]+)['"];?\n?/g;
  
  const lucideImports = [];
  const matches = [...content.matchAll(importRegex)];
  
  if (matches.length > 0) {
    for (const match of matches) {
      const [fullMatch, alias, kebabPath] = match;
      
      // Convert kebab-case back to PascalCase for the barrel import if alias is different
      // Actually, we just need the alias and we can put it in the curly braces.
      // If the alias matches the PascalCase name, it's fine.
      // If it doesn't (e.g. TerminalIcon), we need "Terminal as TerminalIcon".
      
      const pascalName = kebabPath.split('-').map(part => part.charAt(0).toUpperCase() + part.slice(1)).join('');
      // Special case: lucide-react names sometimes have numbers like "Grid3X3"
      // The original script used: .replace(/([a-zA-Z])(\d)/g, '$1-$2') which turned Grid3X3 to grid-3-x-3
      // So grid-3-x-3 -> Grid3X3
      
      let finalImport;
      if (alias.toLowerCase() === pascalName.toLowerCase()) {
        finalImport = pascalName;
      } else {
        // Find the actual PascalName from the alias if possible, or just use alias
        // Most cases alias == PascalName or alias == OriginalName + "Icon"
        finalImport = `${pascalName} as ${alias}`;
      }
      
      lucideImports.push(finalImport);
    }
    
    // Remove all old imports
    content = content.replace(importRegex, '');
    
    // Add new single barrel import
    const newImport = `import { ${lucideImports.join(', ')} } from 'lucide-react';\n`;
    
    // Insert at the top or where the first lucide import was
    // For simplicity, let's just prepend or put after the last import
    const lines = content.split('\n');
    let lastImportIndex = -1;
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].startsWith('import')) {
        lastImportIndex = i;
      }
    }
    
    if (lastImportIndex !== -1) {
      lines.splice(lastImportIndex + 1, 0, newImport.trim());
    } else {
      lines.unshift(newImport.trim());
    }
    
    content = lines.join('\n');
    modified = true;
  }

  // Also fix the specific corruption in SystemTopologyDiagram and others
  // This is a catch-all for the "from 'lucide-react/dist/esm/icons///" pattern
  const corruptionRegex = /from\s+['"]lucide-react\/dist\/esm\/icons\/\/\/[^'"]+['"];?/g;
  if (corruptionRegex.test(content)) {
    content = content.replace(corruptionRegex, "from 'lucide-react';");
    modified = true;
  }

  if (modified) {
    fs.writeFileSync(file, content, 'utf8');
    console.log(`Fixed: ${file}`);
  }
}

console.log('Done!');
