/**
 * Style Sync Engine - Visual Edit to Code Reflection
 *
 * Converts visual style changes (from the Property Panel) into source code
 * modifications. Supports three output modes:
 * - Tailwind: CSS values → Tailwind utility classes in className
 * - Inline: CSS values → React style objects
 * - CSS Module: CSS values → CSS class modifications (future)
 *
 * Data flow:
 * PropertyPanel value change
 *   → StyleSyncEngine.applyStyleChange()
 *   → Read source file from WebContainer
 *   → CSS value → Tailwind class conversion
 *   → Generate search-replace block
 *   → Write back via WebContainer fs.writeFile
 *   → Vite HMR triggers preview update
 *
 * Part of Phase 1: Visual Editing (Sub-Phase 1.2 Style Sync Engine)
 */

import type { SourceLocation } from './source-mapper';
import { vibeLogger } from '../logger';
import { cssToTailwind, camelToKebab, updateTailwindClass } from './css-to-tailwind';
import type { SearchReplaceBlock } from './search-replace-parser';
import { parseCSSModule, findCSSModuleRule, applyCSSModuleChange } from './vibe-css-module-sync';
import { vibePerfMonitor, PerfOps } from './vibe-perf-monitor';
import { changeClassName } from './vibe-ast-engine';

// ============================================================================
// Types
// ============================================================================

export type StyleSyncMode = 'tailwind' | 'inline' | 'css-module';

export interface StyleChange {
  selector: string;
  property: string;     // CSS property (camelCase or kebab-case): "marginTop" or "margin-top"
  value: string;        // CSS value: "16px"
  sourceLocation: SourceLocation;
}

export interface CodeChange {
  file: string;
  line: number;
  searchBlock: string;
  replaceBlock: string;
  type: StyleSyncMode;
  description: string;
}

export interface StyleSyncResult {
  success: boolean;
  codeChange?: CodeChange;
  error?: string;
}

// ============================================================================
// JSX Line Parser Utilities
// ============================================================================

/**
 * Extract className value from a JSX line.
 * Handles: className="..." className={'...'} className={`...`}
 */
function extractClassName(line: string): { value: string; quoteType: string; start: number; end: number } | null {
  // Pattern: className="..." or className={'...'} or className={`...`}
  const patterns = [
    /className="([^"]*)"/,
    /className=\{'([^']*)'\}/,
    /className=\{`([^`]*)`\}/,
    /class="([^"]*)"/,  // for Vue/Svelte
  ];

  for (const pattern of patterns) {
    const match = line.match(pattern);
    if (match) {
      const fullMatch = match[0];
      const start = line.indexOf(fullMatch);
      return {
        value: match[1],
        quoteType: fullMatch.includes('{`') ? 'template' : fullMatch.includes("{'") ? 'singleBrace' : 'double',
        start,
        end: start + fullMatch.length,
      };
    }
  }
  return null;
}

/**
 * Extract inline style from a JSX line.
 * Handles: style={{ ... }}
 */
function extractInlineStyle(line: string): { value: string; start: number; end: number } | null {
  const match = line.match(/style=\{\{([^}]*)\}\}/);
  if (match) {
    const fullMatch = match[0];
    const start = line.indexOf(fullMatch);
    return {
      value: match[1],
      start,
      end: start + fullMatch.length,
    };
  }
  return null;
}

/**
 * Find the JSX element's opening tag lines given a source location.
 * Returns the full opening tag content (may span multiple lines).
 */
function findJSXOpenTag(
  lines: string[],
  startLine: number,
  _depth = 0
): { tagLines: string[]; startLine: number; endLine: number } | null {
  // Guard against infinite recursion
  if (_depth > 2) return null;

  // Start from the source location line (0-indexed)
  const lineIdx = startLine - 1;
  if (lineIdx < 0 || lineIdx >= lines.length) return null;

  const line = lines[lineIdx];

  // Check if this line contains a JSX opening tag
  if (!line.match(/<[A-Za-z]/)) {
    // Look nearby (±3 lines)
    for (let offset = -3; offset <= 3; offset++) {
      const idx = lineIdx + offset;
      if (idx >= 0 && idx < lines.length && lines[idx].match(/<[A-Za-z]/)) {
        return findJSXOpenTag(lines, idx + 1, _depth + 1);
      }
    }
    return null;
  }

  // Collect lines until the tag closes (> or />)
  const tagLines: string[] = [line];
  let endLine = lineIdx;

  if (!line.match(/\/?>[\s]*$/)) {
    // Tag spans multiple lines
    for (let i = lineIdx + 1; i < Math.min(lineIdx + 20, lines.length); i++) {
      tagLines.push(lines[i]);
      endLine = i;
      if (lines[i].match(/\/?>[\s]*$/)) break;
    }
  }

  return { tagLines, startLine: lineIdx, endLine };
}

// ============================================================================
// Style Sync Engine
// ============================================================================

/**
 * Generate a code change for a Tailwind className modification.
 */
function generateTailwindChange(
  fileContent: string,
  change: StyleChange
): CodeChange | null {
  const lines = fileContent.split('\n');
  const tag = findJSXOpenTag(lines, change.sourceLocation.line);
  if (!tag) return null;

  const kebabProp = change.property.includes('-') ? change.property : camelToKebab(change.property);
  const tailwindClass = cssToTailwind(kebabProp, change.value);
  if (!tailwindClass) return null;

  // Find the line with className
  const fullTag = tag.tagLines.join('\n');
  const classInfo = extractClassName(fullTag);

  const searchBlock = fullTag;
  let replaceBlock: string;

  if (classInfo) {
    // Update existing className
    const updatedClasses = updateTailwindClass(classInfo.value, tailwindClass);
    replaceBlock = fullTag.replace(
      /className="[^"]*"|className=\{'[^']*'\}|className=\{`[^`]*`\}|class="[^"]*"/,
      `className="${updatedClasses}"`
    );
  } else {
    // Add className to the tag
    // Insert after the tag name
    const tagNameMatch = fullTag.match(/^(\s*<[A-Za-z][A-Za-z0-9.]*)/);
    if (!tagNameMatch) return null;
    replaceBlock = fullTag.replace(
      tagNameMatch[1],
      `${tagNameMatch[1]} className="${tailwindClass}"`
    );
  }

  if (searchBlock === replaceBlock) return null;

  return {
    file: change.sourceLocation.file,
    line: change.sourceLocation.line,
    searchBlock,
    replaceBlock,
    type: 'tailwind',
    description: `${kebabProp}: ${change.value} → ${tailwindClass}`,
  };
}

/**
 * Generate a code change for an inline style modification.
 */
function generateInlineChange(
  fileContent: string,
  change: StyleChange
): CodeChange | null {
  const lines = fileContent.split('\n');
  const tag = findJSXOpenTag(lines, change.sourceLocation.line);
  if (!tag) return null;

  // Convert CSS property to camelCase for React style objects
  const camelProp = change.property.includes('-')
    ? change.property.replace(/-([a-z])/g, (_, c) => c.toUpperCase())
    : change.property;

  const fullTag = tag.tagLines.join('\n');
  const styleInfo = extractInlineStyle(fullTag);

  const searchBlock = fullTag;
  let replaceBlock: string;

  if (styleInfo) {
    // Update existing style prop
    const styleContent = styleInfo.value.trim();
    const props = styleContent.split(',').map(s => s.trim()).filter(Boolean);

    // Find and replace existing property
    let found = false;
    const updatedProps = props.map(prop => {
      const match = prop.match(/^(\w+)\s*:/);
      if (match && match[1] === camelProp) {
        found = true;
        return `${camelProp}: '${change.value}'`;
      }
      return prop;
    });

    if (!found) {
      updatedProps.push(`${camelProp}: '${change.value}'`);
    }

    const newStyleStr = updatedProps.join(', ');
    replaceBlock = fullTag.replace(
      /style=\{\{[^}]*\}\}/,
      `style={{ ${newStyleStr} }}`
    );
  } else {
    // Add style prop
    const tagNameMatch = fullTag.match(/^(\s*<[A-Za-z][A-Za-z0-9.]*)/);
    if (!tagNameMatch) return null;
    replaceBlock = fullTag.replace(
      tagNameMatch[1],
      `${tagNameMatch[1]} style={{ ${camelProp}: '${change.value}' }}`
    );
  }

  if (searchBlock === replaceBlock) return null;

  return {
    file: change.sourceLocation.file,
    line: change.sourceLocation.line,
    searchBlock,
    replaceBlock,
    type: 'inline',
    description: `style.${camelProp} = '${change.value}'`,
  };
}

// ============================================================================
// CSS Module Change Generator
// ============================================================================

function generateCSSModuleChange(
  fileContent: string,
  change: StyleChange
): CodeChange | null {
  // For CSS Module mode, we look for the associated .module.css import
  // and generate changes for that file. If the current file IS a .module.css,
  // we modify it directly.
  const isCSSFile = change.sourceLocation.file.match(/\.module\.(css|scss)$/);

  if (isCSSFile) {
    // Direct CSS Module file editing
    const mappings = parseCSSModule(fileContent, change.sourceLocation.file);
    // Try to find a rule near the source location
    const targetMapping = mappings.find(m =>
      m.rule.startLine <= change.sourceLocation.line &&
      m.rule.endLine >= change.sourceLocation.line
    );
    if (!targetMapping) return null;

    const result = applyCSSModuleChange(fileContent, targetMapping, change.property, change.value);
    if (!result.success) return null;

    // Build a search-replace block from the original rule to the new one
    const lines = fileContent.split('\n');
    const newLines = result.newCSSContent.split('\n');
    const searchBlock = lines.slice(targetMapping.rule.startLine - 1, targetMapping.rule.endLine).join('\n');
    const replaceBlock = newLines.slice(targetMapping.rule.startLine - 1, targetMapping.rule.endLine + (newLines.length - lines.length)).join('\n');

    return {
      file: change.sourceLocation.file,
      line: targetMapping.rule.startLine,
      searchBlock,
      replaceBlock,
      type: 'css-module',
      description: `CSS Module: .${targetMapping.originalClass} { ${change.property}: ${change.value} }`,
    };
  }

  // For JSX/TSX files, find CSS Module import and the associated class
  // This requires the caller to provide the CSS file content separately
  // Return null to indicate the caller should handle CSS Module file lookup
  return null;
}

// ============================================================================
// Public API
// ============================================================================

/**
 * Generate a code change for a style modification.
 * Takes a visual style change and returns a search-replace block
 * that can be applied to the source file.
 */
export function generateStyleCodeChange(
  fileContent: string,
  change: StyleChange,
  mode: StyleSyncMode = 'tailwind'
): StyleSyncResult {
  const stop = vibePerfMonitor.start(PerfOps.STYLE_SYNC, { mode, property: change.property });
  try {
    let codeChange: CodeChange | null = null;

    switch (mode) {
      case 'tailwind':
        codeChange = generateTailwindChange(fileContent, change);
        // Fallback to inline if Tailwind conversion fails
        if (!codeChange) {
          codeChange = generateInlineChange(fileContent, change);
        }
        break;

      case 'inline':
        codeChange = generateInlineChange(fileContent, change);
        break;

      case 'css-module':
        codeChange = generateCSSModuleChange(fileContent, change);
        break;
    }

    if (!codeChange) {
      stop();
      return { success: false, error: `Could not generate code change for ${change.property}: ${change.value}` };
    }

    stop();
    return { success: true, codeChange };
  } catch (err) {
    stop();
    return { success: false, error: `Style sync error: ${err instanceof Error ? err.message : String(err)}` };
  }
}

/**
 * Convert a CodeChange to a SearchReplaceBlock for use with
 * the existing search-replace-parser infrastructure.
 */
export function codeChangeToSearchReplace(codeChange: CodeChange): SearchReplaceBlock {
  return {
    searchBlock: codeChange.searchBlock,
    replaceBlock: codeChange.replaceBlock,
  };
}

/**
 * Apply a style change end-to-end:
 * 1. Generate code change
 * 2. Convert to search-replace block
 * 3. Return the block for WebContainer file write
 *
 * The caller is responsible for:
 * - Reading the file from WebContainer
 * - Applying the search-replace block
 * - Writing back to WebContainer
 */
export function processStyleChange(
  fileContent: string,
  change: StyleChange,
  mode: StyleSyncMode = 'tailwind'
): { success: boolean; searchReplace?: SearchReplaceBlock; description?: string; error?: string } {
  const result = generateStyleCodeChange(fileContent, change, mode);

  if (!result.success || !result.codeChange) {
    return { success: false, error: result.error };
  }

  return {
    success: true,
    searchReplace: codeChangeToSearchReplace(result.codeChange),
    description: result.codeChange.description,
  };
}

// ============================================================================
// Bidirectional Sync: className AST Updates (Onlook Pattern)
// ============================================================================

/**
 * Sync className changes directly to the AST using vibe-ast-engine's changeClassName.
 * This is the Onlook pattern: property panel changes -> AST manipulation -> file write.
 *
 * @param fileContent - Current source file content
 * @param sourceLocation - Location of the JSX element in the source
 * @param newClassName - The new className string to set
 * @returns Result with the updated source code
 */
export async function syncClassNameToAST(
  fileContent: string,
  sourceLocation: { file: string; line: number; column: number },
  newClassName: string
): Promise<{ success: boolean; newCode?: string; error?: string }> {
  try {
    const result = await changeClassName(
      fileContent,
      { line: sourceLocation.line, column: sourceLocation.column },
      newClassName
    );

    if (!result.success) {
      return { success: false, error: result.error };
    }

    return { success: true, newCode: result.newCode };
  } catch (err) {
    return { success: false, error: `syncClassNameToAST error: ${err instanceof Error ? err.message : String(err)}` };
  }
}

/**
 * Create a debounced className sync function.
 * Immediately applies visual changes to the iframe via postMessage,
 * then queues an AST update to the source file (debounced 500ms).
 *
 * @param iframeRef - Reference to the preview iframe
 * @param writeFile - Function to write file content back (e.g., WebContainer fs.writeFile)
 * @param readFile - Function to read file content (e.g., WebContainer fs.readFile)
 */
export function createBidirectionalClassSync(
  iframeRef: { current: HTMLIFrameElement | null },
  writeFile: (path: string, content: string) => Promise<void>,
  readFile: (path: string) => Promise<string>
): {
  applyClassChange: (
    selector: string,
    sourceLocation: { file: string; line: number; column: number },
    newClassName: string
  ) => void;
  destroy: () => void;
} {
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;

  function applyClassChange(
    selector: string,
    sourceLocation: { file: string; line: number; column: number },
    newClassName: string
  ) {
    // Step 1: Immediate visual feedback via postMessage to iframe
    if (iframeRef.current?.contentWindow) {
      iframeRef.current.contentWindow.postMessage({
        type: 'vibe-update-style',
        selector,
        property: 'className',
        value: newClassName,
      }, '*');
    }

    // Step 2: Debounced AST update to source file (500ms)
    if (debounceTimer) {
      clearTimeout(debounceTimer);
    }

    debounceTimer = setTimeout(async () => {
      try {
        const fileContent = await readFile(sourceLocation.file);
        const result = await syncClassNameToAST(fileContent, sourceLocation, newClassName);
        if (result.success && result.newCode) {
          await writeFile(sourceLocation.file, result.newCode);
        }
      } catch (err) {
        vibeLogger.error('[StyleSyncEngine] Bidirectional class sync failed:', err);
      }
    }, 500);
  }

  function destroy() {
    if (debounceTimer) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
  }

  return { applyClassChange, destroy };
}
