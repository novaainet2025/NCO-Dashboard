/**
 * Element Instrumentation (onlook pattern)
 *
 * Injects `data-vibe-source` attributes into JSX elements during development.
 * This enables click-to-source navigation in the visual editor.
 */

// ============================================================================
// Types
// ============================================================================

export interface InstrumentationConfig {
  /** File path relative to project root */
  filePath: string;
  /** Whether to inject source attributes */
  enabled: boolean;
  /** Additional attributes to inject */
  extraAttributes?: Record<string, string>;
}

export interface InstrumentedElement {
  /** Original line number */
  line: number;
  /** Original column */
  column: number;
  /** Element tag name */
  tagName: string;
  /** Generated attribute value */
  sourceAttribute: string;
  /** Component name if detected */
  componentName?: string;
}

// ============================================================================
// Source Attribute Generator
// ============================================================================

/**
 * Generate data-vibe-source attribute value
 * Format: "file:line:column"
 */
export function generateSourceAttribute(
  filePath: string,
  line: number,
  column: number
): string {
  return `${filePath}:${line}:${column}`;
}

/**
 * Inject data-vibe-source attributes into JSX code
 * Parses JSX opening tags and adds source location attributes.
 */
export function instrumentJSX(
  code: string,
  config: InstrumentationConfig
): { code: string; elements: InstrumentedElement[] } {
  if (!config.enabled) {
    return { code, elements: [] };
  }

  const elements: InstrumentedElement[] = [];
  const lines = code.split('\n');
  const result: string[] = [];

  // Match JSX opening tags: <TagName or <tag-name
  // Avoid self-closing imports, fragments, etc.
  const jsxOpeningTag = /^(\s*)(<)([A-Za-z][A-Za-z0-9.-]*)([\s>])/;
  const skipTags = new Set(['Fragment', 'React.Fragment', 'Suspense', 'React.Suspense']);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const match = line.match(jsxOpeningTag);

    if (match && !skipTags.has(match[3])) {
      const indent = match[1];
      const tagName = match[3];
      const rest = match[4];
      const lineNum = i + 1;
      const colNum = (indent?.length || 0) + 1;

      const sourceAttr = generateSourceAttribute(config.filePath, lineNum, colNum);
      const extraAttrs = config.extraAttributes
        ? Object.entries(config.extraAttributes)
            .map(([k, v]) => `${k}="${v}"`)
            .join(' ')
        : '';

      const attrs = [`data-vibe-source="${sourceAttr}"`, extraAttrs].filter(Boolean).join(' ');

      // Check if tag already has data-vibe-source
      if (line.includes('data-vibe-source')) {
        result.push(line);
      } else {
        // Insert attribute after tag name
        const newLine = `${indent}<${tagName} ${attrs}${rest}`;
        result.push(newLine + line.slice(match[0].length));
      }

      elements.push({
        line: lineNum,
        column: colNum,
        tagName,
        sourceAttribute: sourceAttr,
      });
    } else {
      result.push(line);
    }
  }

  return { code: result.join('\n'), elements };
}

/**
 * Strip all data-vibe-source attributes from code
 * (for production builds or export)
 */
export function stripInstrumentation(code: string): string {
  return code.replace(/\s*data-vibe-source="[^"]*"/g, '');
}

/**
 * Count instrumented elements in code
 */
export function countInstrumentedElements(code: string): number {
  const matches = code.match(/data-vibe-source="/g);
  return matches ? matches.length : 0;
}

/**
 * Extract all source locations from instrumented code
 */
export function extractSourceLocations(code: string): Array<{
  file: string;
  line: number;
  column: number;
}> {
  const regex = /data-vibe-source="([^"]+)"/g;
  const locations: Array<{ file: string; line: number; column: number }> = [];
  let match;

  while ((match = regex.exec(code)) !== null) {
    const parts = match[1];
    const lastColon = parts.lastIndexOf(':');
    const column = parseInt(parts.substring(lastColon + 1), 10);
    const rest = parts.substring(0, lastColon);
    const secondLastColon = rest.lastIndexOf(':');
    const line = parseInt(rest.substring(secondLastColon + 1), 10);
    const file = rest.substring(0, secondLastColon);

    if (file && !isNaN(line) && !isNaN(column)) {
      locations.push({ file, line, column });
    }
  }

  return locations;
}
