#!/usr/bin/env node
/**
 * Optimize specific files
 */

import fs from 'fs';

// Icon name mapping (PascalCase to kebab-case)
function toKebabCase(str) {
  return str
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1-$2')     // XCircle -> X-Circle
    .replace(/([a-z\d])([A-Z])/g, '$1-$2')         // fooBar, foo2Bar -> foo-Bar, foo2-Bar
    .replace(/([A-Z])([A-Z][a-z])/g, '$1-$2')      // XYZFoo -> XYZ-Foo
    .replace(/([a-zA-Z])(\d)/g, '$1-$2')           // foo2, Bar3 -> foo-2, Bar-3
    .replace(/(\d)([a-zA-Z])/g, '$1-$2')           // 2Bar, 3foo -> 2-Bar, 3-foo
    .toLowerCase();
}

const files = [
  'src/components/layout/ResizablePanelLayout.tsx',
  'src/components/realtime/RealtimeChatPanel.tsx',
  'src/components/workflow/WorkflowPipelinePanel.tsx'
];

for (const file of files) {
  const content = fs.readFileSync(file, 'utf8');
  const lines = content.split('\n');

  let newLines = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Check for lucide-react barrel import
    const match = line.match(/import\s+{([^}]+)}\s+from\s+['"]lucide-react['"]/);
    if (match) {
      const icons = match[1]
        .split(',')
        .map(icon => icon.trim())
        .filter(Boolean);

      const optimized = icons.map(icon => {
        const aliasMatch = icon.match(/^(\w+)\s+as\s+(\w+)$/);
        if (aliasMatch) {
          const [, originalName, alias] = aliasMatch;
          const kebab = toKebabCase(originalName);
          return `import ${alias} from 'lucide-react/dist/esm/icons/${kebab}';`;
        }

        const kebab = toKebabCase(icon);
        return `import ${icon} from 'lucide-react/dist/esm/icons/${kebab}';`;
      }).join('\n');

      newLines.push(optimized);
      console.log(`✅ Optimized: ${file} (${icons.length} icons)`);
    } else {
      newLines.push(line);
    }
  }

  fs.writeFileSync(file, newLines.join('\n'), 'utf8');
}
