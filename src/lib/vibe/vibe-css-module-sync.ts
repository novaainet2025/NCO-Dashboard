/**
 * Vibe CSS Module Sync
 *
 * Parses CSS Module files and applies style changes to the correct rule.
 * Supports *.module.css and *.module.scss scoped class name mapping.
 *
 * Part of Phase 2: Advanced Visual Editing (Sub-Phase 2.4)
 */

import { vibePerfMonitor, PerfOps } from './vibe-perf-monitor';

// ─── Types ────────────────────────────────────────────────────

export interface CSSModuleMapping {
  originalClass: string;
  scopedClass: string;
  file: string;
  rule: {
    startLine: number;
    endLine: number;
    properties: Record<string, string>;
  };
}

export interface CSSModuleChangeResult {
  success: boolean;
  newCSSContent: string;
  error?: string;
}

// ─── Functions ────────────────────────────────────────────────

/**
 * Parse a CSS Module file and extract class->rule mappings.
 * Simple CSS parser that finds .className { ... } blocks.
 */
export function parseCSSModule(content: string, filePath: string): CSSModuleMapping[] {
  const stop = vibePerfMonitor.start(PerfOps.CSS_MODULE_PARSE, { filePath });
  const mappings: CSSModuleMapping[] = [];
  const lines = content.split('\n');

  let currentClass = '';
  let ruleStart = -1;
  let braceDepth = 0;
  let properties: Record<string, string> = {};

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();

    // Match class selector: .className {
    const classMatch = line.match(/^\.([\w-]+)\s*\{/);
    if (classMatch && braceDepth === 0) {
      currentClass = classMatch[1];
      ruleStart = i + 1; // 1-indexed
      braceDepth = 1;
      properties = {};
      // Check if closing brace is on same line
      if (line.includes('}')) {
        braceDepth = 0;
        // Parse inline properties
        const propsStr = line.slice(line.indexOf('{') + 1, line.lastIndexOf('}'));
        parseInlineProperties(propsStr, properties);
        mappings.push({
          originalClass: currentClass,
          scopedClass: '',
          file: filePath,
          rule: { startLine: ruleStart, endLine: i + 1, properties },
        });
        currentClass = '';
      }
      continue;
    }

    if (braceDepth > 0) {
      if (line.includes('{')) braceDepth++;
      if (line.includes('}')) {
        braceDepth--;
        if (braceDepth === 0 && currentClass) {
          mappings.push({
            originalClass: currentClass,
            scopedClass: '',
            file: filePath,
            rule: { startLine: ruleStart, endLine: i + 1, properties },
          });
          currentClass = '';
        }
      } else if (braceDepth === 1) {
        // Parse property
        const propMatch = line.match(/^([\w-]+)\s*:\s*(.+?)\s*;?\s*$/);
        if (propMatch) {
          properties[propMatch[1]] = propMatch[2].replace(/;$/, '');
        }
      }
    }
  }

  stop();
  return mappings;
}

function parseInlineProperties(str: string, target: Record<string, string>) {
  const parts = str.split(';').filter(Boolean);
  for (const part of parts) {
    const [key, ...valueParts] = part.split(':');
    if (key && valueParts.length) {
      target[key.trim()] = valueParts.join(':').trim();
    }
  }
}

/**
 * Given an element's scoped className, find the original CSS Module rule.
 * CSS Modules typically generate: _originalName_hash or originalName_hash_suffix
 */
export function findCSSModuleRule(
  className: string,
  mappings: CSSModuleMapping[]
): CSSModuleMapping | null {
  // Try exact match first
  const exact = mappings.find(m => m.originalClass === className);
  if (exact) return exact;

  // Try pattern matching: scoped names contain the original name
  // Common patterns: _className_hash, className_hash
  for (const mapping of mappings) {
    const pattern = new RegExp(`_?${escapeRegex(mapping.originalClass)}_[a-zA-Z0-9]+`);
    if (pattern.test(className)) {
      return { ...mapping, scopedClass: className };
    }
  }

  // Try substring match: className contains original class name
  for (const mapping of mappings) {
    if (className.includes(mapping.originalClass)) {
      return { ...mapping, scopedClass: className };
    }
  }

  return null;
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Apply a style change to a CSS Module file.
 * Inserts or updates the property in the correct rule block.
 */
export function applyCSSModuleChange(
  cssContent: string,
  mapping: CSSModuleMapping,
  property: string,
  value: string
): CSSModuleChangeResult {
  const stop = vibePerfMonitor.start(PerfOps.CSS_MODULE_APPLY, { property, className: mapping.originalClass });
  const lines = cssContent.split('\n');
  const { startLine, endLine, properties } = mapping.rule;

  // Validate line range
  if (startLine < 1 || endLine > lines.length) {
    stop();
    return { success: false, newCSSContent: cssContent, error: 'Invalid line range' };
  }

  const kebabProperty = property.replace(/([A-Z])/g, '-$1').toLowerCase();

  if (kebabProperty in properties || property in properties) {
    // Update existing property
    for (let i = startLine - 1; i < endLine; i++) {
      const line = lines[i];
      const propPattern = new RegExp(`^(\\s*)(${escapeRegex(kebabProperty)}|${escapeRegex(property)})\\s*:`);
      if (propPattern.test(line)) {
        const indent = line.match(/^\s*/)?.[0] || '  ';
        lines[i] = `${indent}${kebabProperty}: ${value};`;
        stop();
        return { success: true, newCSSContent: lines.join('\n') };
      }
    }
  }

  // Insert new property before closing brace
  const closingBraceIdx = endLine - 1; // 0-indexed
  const indent = '  ';
  lines.splice(closingBraceIdx, 0, `${indent}${kebabProperty}: ${value};`);

  stop();
  return { success: true, newCSSContent: lines.join('\n') };
}
