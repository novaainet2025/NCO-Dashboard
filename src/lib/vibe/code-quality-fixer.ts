import { vibeLogger } from '../logger';
/**
 * Code Quality Fixer v1.0
 *
 * Auto-fixes common AI code generation errors
 * Used by NCO Vibe Coding to ensure generated code works correctly
 */

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

export interface CodeFixResult {
  fixed: boolean;
  content: string;
  fixes: string[];
  errors: string[];
}

// ============================================================================
// MAIN AUTO-FIX FUNCTION
// ============================================================================

/**
 * Auto-fix common code generation errors
 * @param content - The code content to fix
 * @param filePath - The file path (determines what fixes to apply)
 * @returns Fixed code and list of applied fixes
 */
export function autoFixCode(content: string, filePath: string): CodeFixResult {
  const fixes: string[] = [];
  const errors: string[] = [];
  let fixedContent = content;

  // Determine file type
  const isJSX = /\.jsx$/.test(filePath);
  const isTSX = /\.tsx$/.test(filePath);
  const isJS = /\.js$/.test(filePath);
  const isTS = /\.ts$/.test(filePath);
  const isCSS = /\.css$/.test(filePath);
  const isReactFile = isJSX || isTSX || (isJS && content.includes('React'));

  // =========================================================================
  // FIX 0: CSS code mixed into JSX/TSX files (CRITICAL)
  // AI sometimes generates CSS directives (@tailwind, CSS rules) inside JSX files
  // =========================================================================
  if (isReactFile) {
    // Check if content starts with CSS rather than JS/JSX
    const trimmedStart = fixedContent.trim();
    const startsWithCSS = /^(?:@tailwind|@layer|@import|@charset|@font-face|\.[a-z]|body|html|main|header|footer|nav|section|:root|\*\s*\{)/.test(trimmedStart);
    const hasJSXCode = /^(?:import\s|export\s|function\s|const\s|let\s|var\s|class\s)/m.test(fixedContent);

    if (startsWithCSS && hasJSXCode) {
      // Content has CSS at the top followed by JSX - strip the CSS portion
      const lines = fixedContent.split('\n');
      const jsxStartPatterns = /^(?:import\s|export\s|function\s|const\s|let\s|var\s|class\s|\/\/|\/\*|'use |"use )/;
      const jsxStartIndex = lines.findIndex(line => jsxStartPatterns.test(line.trim()));
      if (jsxStartIndex > 0) {
        fixedContent = lines.slice(jsxStartIndex).join('\n').trim();
        fixes.push('Removed CSS block prefix from JSX file (CSS belongs in separate .css file)');
      }
    } else if (startsWithCSS && !hasJSXCode) {
      // Entirely CSS content in a JSX file - strip what we can
      fixedContent = fixedContent
        .replace(/^@tailwind\s+(?:base|components|utilities)\s*;?\s*$/gm, '')
        .replace(/^@import\s+(?:url\()?['"][^'"]+['"]\)?\s*;?\s*$/gm, '');
      fixes.push('Removed CSS directives from JSX file');
    } else {
      // Mixed or inline CSS directives - remove them selectively
      const tailwindDirectivePattern = /^@tailwind\s+(?:base|components|utilities)\s*;?\s*$/gm;
      if (tailwindDirectivePattern.test(fixedContent)) {
        fixedContent = fixedContent.replace(tailwindDirectivePattern, '');
        fixes.push('Removed @tailwind directives from JSX file (belongs in CSS)');
      }

      const cssImportPattern = /^@import\s+(?:url\()?['"][^'"]+['"]\)?\s*;?\s*$/gm;
      if (cssImportPattern.test(fixedContent)) {
        fixedContent = fixedContent.replace(cssImportPattern, '');
        fixes.push('Removed @import CSS directives from JSX file');
      }
    }

    // Clean up excessive blank lines left after removals
    fixedContent = fixedContent.replace(/\n{3,}/g, '\n\n');
  }

  // =========================================================================
  // FIX 1: TypeScript syntax in JSX files
  // =========================================================================
  if (isJSX && !isTSX) {
    // Remove TypeScript interfaces
    const interfaceMatch = fixedContent.match(/interface\s+\w+\s*\{[^}]*\}/g);
    if (interfaceMatch) {
      for (const iface of interfaceMatch) {
        fixedContent = fixedContent.replace(iface, '');
        fixes.push(`Removed TypeScript interface: ${iface.slice(0, 50)}...`);
      }
    }

    // Remove TypeScript type declarations
    const typeMatch = fixedContent.match(/type\s+\w+\s*=\s*[^;]+;/g);
    if (typeMatch) {
      for (const t of typeMatch) {
        fixedContent = fixedContent.replace(t, '');
        fixes.push(`Removed TypeScript type: ${t.slice(0, 50)}...`);
      }
    }

    // Remove type annotations from function parameters
    // e.g., function App({ name }: Props) -> function App({ name })
    const funcWithTypeAnnotation = /function\s+\w+\s*\(\s*\{([^}]*)\}\s*:\s*\w+\s*\)/g;
    if (funcWithTypeAnnotation.test(fixedContent)) {
      fixedContent = fixedContent.replace(funcWithTypeAnnotation, (match, params) => {
        const cleanParams = params.replace(/:\s*\w+/g, '');
        fixes.push('Removed type annotation from function parameters');
        return match.replace(/\{[^}]*\}\s*:\s*\w+/, `{ ${cleanParams.trim()} }`);
      });
    }

    // Remove generic type parameters from hooks
    // e.g., useState<number>(0) -> useState(0)
    const genericHooks = /\b(useState|useRef|useCallback|useMemo|useContext)<[^>]+>/g;
    if (genericHooks.test(fixedContent)) {
      fixedContent = fixedContent.replace(genericHooks, '$1');
      fixes.push('Removed generic type parameters from React hooks');
    }

    // Remove type assertions
    // e.g., (value as string) -> value
    const typeAssertions = /\(\s*(\w+)\s+as\s+\w+\s*\)/g;
    if (typeAssertions.test(fixedContent)) {
      fixedContent = fixedContent.replace(typeAssertions, '$1');
      fixes.push('Removed type assertions');
    }

    // Remove const with type annotation
    // e.g., const name: string = -> const name =
    const constWithType = /const\s+(\w+)\s*:\s*[\w<>\[\]|&\s]+\s*=/g;
    if (constWithType.test(fixedContent)) {
      fixedContent = fixedContent.replace(constWithType, 'const $1 =');
      fixes.push('Removed type annotations from const declarations');
    }

    // Remove React.FC type
    // e.g., const App: React.FC = -> const App =
    const reactFC = /:\s*React\.(FC|FunctionComponent)(<[^>]+>)?/g;
    if (reactFC.test(fixedContent)) {
      fixedContent = fixedContent.replace(reactFC, '');
      fixes.push('Removed React.FC type annotation');
    }
  }

  // =========================================================================
  // FIX 2: Framer Motion imports
  // =========================================================================
  if (isReactFile) {
    // Check if framer-motion is used
    const usesMotion = fixedContent.includes('<motion.') || fixedContent.includes('motion(');
    const usesAnimatePresence = fixedContent.includes('<AnimatePresence') || fixedContent.includes('AnimatePresence>');
    const usesUseAnimation = fixedContent.includes('useAnimation');
    const usesUseMotionValue = fixedContent.includes('useMotionValue');
    const usesUseTransform = fixedContent.includes('useTransform');
    const usesUseScroll = fixedContent.includes('useScroll');
    const usesLayoutGroup = fixedContent.includes('<LayoutGroup');
    const usesReorder = fixedContent.includes('<Reorder');

    const neededImports: string[] = [];
    if (usesMotion) neededImports.push('motion');
    if (usesAnimatePresence) neededImports.push('AnimatePresence');
    if (usesUseAnimation) neededImports.push('useAnimation');
    if (usesUseMotionValue) neededImports.push('useMotionValue');
    if (usesUseTransform) neededImports.push('useTransform');
    if (usesUseScroll) neededImports.push('useScroll');
    if (usesLayoutGroup) neededImports.push('LayoutGroup');
    if (usesReorder) neededImports.push('Reorder');

    if (neededImports.length > 0) {
      const framerImportRegex = /import\s*\{([^}]+)\}\s*from\s*['"]framer-motion['"]/;
      const existingImport = fixedContent.match(framerImportRegex);

      if (existingImport) {
        const existingImports = existingImport[1].split(',').map(s => s.trim()).filter(Boolean);
        const missingImports = neededImports.filter(imp => !existingImports.includes(imp));

        if (missingImports.length > 0) {
          const allImports = [...new Set([...existingImports, ...missingImports])].sort();
          const newImportLine = `import { ${allImports.join(', ')} } from 'framer-motion'`;
          fixedContent = fixedContent.replace(framerImportRegex, newImportLine);
          fixes.push(`Added missing framer-motion imports: ${missingImports.join(', ')}`);
        }
      } else {
        // No import exists - add new import after React import
        const newImportLine = `import { ${neededImports.sort().join(', ')} } from 'framer-motion';`;
        const reactImportRegex = /import\s+(?:\*\s+as\s+)?React(?:\s*,\s*\{[^}]*\})?\s+from\s+['"]react['"];?\n?/;
        const reactImportMatch = fixedContent.match(reactImportRegex);

        if (reactImportMatch) {
          fixedContent = fixedContent.replace(reactImportRegex, `${reactImportMatch[0]}${newImportLine}\n`);
        } else {
          // Add at top of file
          fixedContent = `${newImportLine}\n${fixedContent}`;
        }
        fixes.push(`Added framer-motion import: ${neededImports.join(', ')}`);
      }
    }
  }

  // =========================================================================
  // FIX 3: Quote escaping issues
  // =========================================================================
  // Fix single quotes inside single-quoted strings
  // e.g., vibeLogger.error('Failed to find 'root'') -> vibeLogger.error("Failed to find 'root'")
  const singleQuoteInSingle = /'([^']*)'([^']*)'([^']*)'/g;
  if (singleQuoteInSingle.test(fixedContent)) {
    // This is tricky - we need to be careful not to break valid code
    // Only fix obvious cases like console messages
    const consoleWithBadQuotes = /(console\.\w+\s*\(\s*)'([^'"]*)'([^'"]*)'([^'"]*)'(\s*\))/g;
    if (consoleWithBadQuotes.test(fixedContent)) {
      fixedContent = fixedContent.replace(consoleWithBadQuotes, '$1"$2\'$3\'$4"$5');
      fixes.push('Fixed quote escaping in console statement');
    }
  }

  // =========================================================================
  // FIX 4: Missing React import
  // =========================================================================
  if (isReactFile) {
    const hasReactImport = /import\s+(?:\*\s+as\s+)?React/.test(fixedContent) ||
                          /import\s+\{[^}]*\}\s+from\s+['"]react['"]/.test(fixedContent);
    const usesJSX = /<[A-Z]/.test(fixedContent) || /return\s*\(?\s*</.test(fixedContent);

    // In React 17+, React import is not strictly needed, but it's good practice
    // Only add if using older patterns like React.useState
    if (!hasReactImport && fixedContent.includes('React.')) {
      fixedContent = `import React from 'react';\n${fixedContent}`;
      fixes.push('Added missing React import');
    }
  }

  // =========================================================================
  // FIX 5: Export default for components
  // =========================================================================
  if (isReactFile) {
    const hasExportDefault = /export\s+default/.test(fixedContent);
    const hasNamedExport = /export\s+(?:const|function|class)\s+\w+/.test(fixedContent);

    // Check if there's a component that should be exported
    const componentMatch = fixedContent.match(/(?:function|const)\s+([A-Z][a-zA-Z]*)\s*(?:=|\()/);

    if (!hasExportDefault && !hasNamedExport && componentMatch) {
      const componentName = componentMatch[1];
      // Add export default at the end
      if (!fixedContent.includes(`export default ${componentName}`)) {
        fixedContent = `${fixedContent.trim()}\n\nexport default ${componentName};\n`;
        fixes.push(`Added export default for ${componentName}`);
      }
    }
  }

  // =========================================================================
  // FIX 6: Tailwind CSS @apply in wrong place
  // =========================================================================
  if (isCSS) {
    // Make sure Tailwind directives are at the top
    const hasTailwindBase = fixedContent.includes('@tailwind base');
    const hasTailwindComponents = fixedContent.includes('@tailwind components');
    const hasTailwindUtilities = fixedContent.includes('@tailwind utilities');

    if (!hasTailwindBase && (hasTailwindComponents || hasTailwindUtilities || fixedContent.includes('@apply'))) {
      const tailwindDirectives = `@tailwind base;\n@tailwind components;\n@tailwind utilities;\n\n`;
      if (!fixedContent.startsWith('@tailwind')) {
        fixedContent = tailwindDirectives + fixedContent;
        fixes.push('Added Tailwind CSS directives');
      }
    }
  }

  // =========================================================================
  // FIX 7: Main entry point fixes
  // =========================================================================
  if (filePath.includes('main.') && (isJSX || isTSX || isJS || isTS)) {
    // Fix wrong App import extension
    const wrongAppImport = /import\s+App\s+from\s+['"]\.\/App\.tsx['"]/;
    if (wrongAppImport.test(fixedContent)) {
      fixedContent = fixedContent.replace(wrongAppImport, "import App from './App.jsx'");
      fixes.push('Fixed App import extension (tsx -> jsx)');
    }

    // Ensure proper error handling for root element
    if (!fixedContent.includes('getElementById') || !fixedContent.includes('if')) {
      // Add null check if missing
      if (fixedContent.includes("document.getElementById('root')") && !fixedContent.includes('rootElement')) {
        // This is a more complex fix, let's be careful
        errors.push('Consider adding null check for root element');
      }
    }
  }

  // =========================================================================
  // FIX 8: Common className typos
  // =========================================================================
  const classNameTypos: [RegExp, string, string][] = [
    [/classname=/gi, 'className=', 'Fixed className capitalization'],
    [/class=/g, 'className=', 'Changed class to className'],
    [/classsName=/g, 'className=', 'Fixed className typo'],
  ];

  for (const [pattern, replacement, message] of classNameTypos) {
    if (pattern.test(fixedContent)) {
      fixedContent = fixedContent.replace(pattern, replacement);
      fixes.push(message);
    }
  }

  // =========================================================================
  // FIX 9: Empty lines cleanup
  // =========================================================================
  // Remove excessive empty lines (more than 2 consecutive)
  const excessiveEmptyLines = /\n{4,}/g;
  if (excessiveEmptyLines.test(fixedContent)) {
    fixedContent = fixedContent.replace(excessiveEmptyLines, '\n\n\n');
    fixes.push('Cleaned up excessive empty lines');
  }

  // =========================================================================
  // FIX 10: Trailing whitespace
  // =========================================================================
  const trailingWhitespace = /[ \t]+$/gm;
  if (trailingWhitespace.test(fixedContent)) {
    fixedContent = fixedContent.replace(trailingWhitespace, '');
    fixes.push('Removed trailing whitespace');
  }

  return {
    fixed: fixes.length > 0,
    content: fixedContent.trim() + '\n',
    fixes,
    errors,
  };
}

// ============================================================================
// SPECIALIZED FIXERS
// ============================================================================

/**
 * Fix common React component issues
 */
export function fixReactComponent(content: string): string {
  let fixed = content;

  // Ensure component has return statement
  const hasReturn = /return\s*\(/.test(fixed);
  const hasArrowReturn = /=>\s*\(?\s*</.test(fixed);

  if (!hasReturn && !hasArrowReturn) {
    // Component might be missing return - this needs manual check
    vibeLogger.warn('[CodeFixer] Component may be missing return statement');
  }

  return fixed;
}

/**
 * Fix Tailwind config issues
 */
export function fixTailwindConfig(content: string): string {
  let fixed = content;

  // Ensure export default
  if (!fixed.includes('export default') && !fixed.includes('module.exports')) {
    // Add module.exports wrapper
    if (fixed.includes('content:') && fixed.includes('theme:')) {
      fixed = `module.exports = ${fixed}`;
    }
  }

  // Ensure content array has proper paths
  if (!fixed.includes('./src/**/*.{js,jsx,ts,tsx}') && fixed.includes('content:')) {
    fixed = fixed.replace(
      /content:\s*\[[^\]]*\]/,
      "content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}']"
    );
  }

  return fixed;
}

/**
 * Validate CSS content for syntax correctness
 * Checks bracket balance, @keyframes/@media completeness, and invalid comments
 */
export function validateCSS(content: string): { valid: boolean; errors: string[]; autoFixed?: string } {
  const errors: string[] = [];
  let fixedContent = content;
  let wasFixed = false;

  // 1. Detect // comments (invalid in CSS) and convert to /* */
  const singleLineCommentPattern = /^(\s*)\/\/(.*)$/gm;
  if (singleLineCommentPattern.test(fixedContent)) {
    fixedContent = fixedContent.replace(singleLineCommentPattern, '$1/* $2 */');
    wasFixed = true;
    errors.push('Invalid // comments converted to /* */ comments');
  }

  // 2. Stack-based bracket balance for CSS (handles nested @keyframes, @media)
  let depth = 0;
  let inString = false;
  let stringChar = '';
  let inComment = false;
  const unclosedBlocks: string[] = [];
  const blockStack: string[] = [];

  const lines = fixedContent.split('\n');
  for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
    const line = lines[lineIdx];
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      const next = line[i + 1];

      // String handling
      if ((ch === '"' || ch === "'") && !inComment) {
        if (!inString) {
          inString = true;
          stringChar = ch;
        } else if (ch === stringChar && line[i - 1] !== '\\') {
          inString = false;
        }
        continue;
      }
      if (inString) continue;

      // Comment handling
      if (ch === '/' && next === '*' && !inComment) {
        inComment = true;
        i++;
        continue;
      }
      if (ch === '*' && next === '/' && inComment) {
        inComment = false;
        i++;
        continue;
      }
      if (inComment) continue;

      // Bracket tracking
      if (ch === '{') {
        depth++;
        // Track what opened this block
        const beforeBrace = line.substring(0, i).trim();
        const atRuleMatch = beforeBrace.match(/@(keyframes|media|supports|layer|container)\b/);
        if (atRuleMatch) {
          blockStack.push(`@${atRuleMatch[1]} (line ${lineIdx + 1})`);
        } else {
          blockStack.push(`rule (line ${lineIdx + 1})`);
        }
      } else if (ch === '}') {
        depth--;
        if (blockStack.length > 0) blockStack.pop();
        if (depth < 0) {
          errors.push(`Extra closing brace at line ${lineIdx + 1}`);
          depth = 0;
        }
      }
    }
  }

  if (depth > 0) {
    errors.push(`${depth} unclosed brace(s): ${blockStack.slice(-3).join(', ')}`);
    // Auto-fix: append missing closing braces
    fixedContent = fixedContent.trimEnd() + '\n' + '}\n'.repeat(depth);
    wasFixed = true;
  }

  // 3. Detect truncated @keyframes (common AI generation issue)
  const keyframesPattern = /@keyframes\s+[\w-]+\s*\{/g;
  let kfMatch;
  while ((kfMatch = keyframesPattern.exec(fixedContent)) !== null) {
    const startIdx = kfMatch.index;
    let braceDepth = 0;
    let found = false;
    for (let i = startIdx; i < fixedContent.length; i++) {
      if (fixedContent[i] === '{') braceDepth++;
      else if (fixedContent[i] === '}') {
        braceDepth--;
        if (braceDepth === 0) { found = true; break; }
      }
    }
    if (!found) {
      errors.push(`Truncated @keyframes block starting at: ${kfMatch[0]}`);
    }
  }

  // 4. Detect truncated @media queries
  const mediaPattern = /@media\s*\([^)]*\)\s*\{/g;
  let mediaMatch;
  while ((mediaMatch = mediaPattern.exec(fixedContent)) !== null) {
    const startIdx = mediaMatch.index;
    let braceDepth = 0;
    let found = false;
    for (let i = startIdx; i < fixedContent.length; i++) {
      if (fixedContent[i] === '{') braceDepth++;
      else if (fixedContent[i] === '}') {
        braceDepth--;
        if (braceDepth === 0) { found = true; break; }
      }
    }
    if (!found) {
      errors.push(`Truncated @media query starting at: ${mediaMatch[0]}`);
    }
  }

  return {
    valid: errors.length === 0 || (wasFixed && depth === 0),
    errors,
    autoFixed: wasFixed ? fixedContent : undefined,
  };
}

/**
 * Validate code before execution
 */
export function validateCode(content: string, filePath: string): { valid: boolean; errors: string[]; autoFixed?: string } {
  const errors: string[] = [];
  let autoFixed: string | undefined;

  // CSS-specific validation
  const ext = filePath.split('.').pop()?.toLowerCase();
  if (ext === 'css' || ext === 'scss') {
    const cssResult = validateCSS(content);
    if (!cssResult.valid) {
      errors.push(...cssResult.errors);
    }
    if (cssResult.autoFixed) {
      autoFixed = cssResult.autoFixed;
    }
    return { valid: errors.length === 0, errors, autoFixed };
  }

  // JS/JSX/TS/TSX validation
  // Check for obviously broken syntax
  const braceCount = (content.match(/\{/g) || []).length;
  const closeBraceCount = (content.match(/\}/g) || []).length;
  if (braceCount !== closeBraceCount) {
    errors.push(`Mismatched braces: ${braceCount} opening, ${closeBraceCount} closing`);
  }

  const parenCount = (content.match(/\(/g) || []).length;
  const closeParenCount = (content.match(/\)/g) || []).length;
  if (parenCount !== closeParenCount) {
    errors.push(`Mismatched parentheses: ${parenCount} opening, ${closeParenCount} closing`);
  }

  // Check for incomplete code patterns
  if (content.includes('// TODO') || content.includes('// FIXME')) {
    errors.push('Code contains TODO/FIXME comments - may be incomplete');
  }

  if (content.includes('...') && !content.includes('...props') && !content.includes('...rest')) {
    // Check if ... is used in a suspicious context (not spread operator)
    const suspiciousEllipsis = /\.\.\.\s*$/m.test(content) || /["']\.\.\.['"]/g.test(content);
    if (suspiciousEllipsis) {
      errors.push('Code may contain placeholder ellipsis (...)');
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    autoFixed,
  };
}

// ============================================================================
// EXPORT
// ============================================================================

export default {
  autoFixCode,
  fixReactComponent,
  fixTailwindConfig,
  validateCode,
  validateCSS,
};
