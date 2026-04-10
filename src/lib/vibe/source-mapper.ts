/**
 * Source Mapper - DOM to Code Location Mapping
 *
 * Reads `data-vibe-source` attributes from DOM elements and provides
 * navigation to the corresponding source code location in Monaco Editor.
 *
 * Part of Phase 1: Visual Editing (Sub-Phase 1.1 Source Mapper)
 */

export interface SourceLocation {
  file: string;       // "src/components/Hero.tsx"
  line: number;       // 42
  column: number;     // 5
  component?: string; // "Hero" (from React fiber or file name)
  elementType: string; // "div", "button", etc.
}

/**
 * Parse data-vibe-source attribute value into SourceLocation
 * Format: "file:line:column"
 */
export function parseSourceAttribute(attr: string, elementType?: string): SourceLocation | null {
  if (!attr) return null;

  // Format: "src/components/Hero.tsx:42:5"
  // Need to handle Windows paths and files with colons carefully
  // Strategy: split from the end since line:column are always last
  const lastColon = attr.lastIndexOf(':');
  if (lastColon === -1) return null;

  const column = parseInt(attr.substring(lastColon + 1), 10);
  const rest = attr.substring(0, lastColon);

  const secondLastColon = rest.lastIndexOf(':');
  if (secondLastColon === -1) return null;

  const line = parseInt(rest.substring(secondLastColon + 1), 10);
  const file = rest.substring(0, secondLastColon);

  if (!file || isNaN(line) || isNaN(column)) return null;

  // Extract component name from file path
  const fileName = file.split('/').pop() || '';
  const component = fileName.replace(/\.[tj]sx?$/, '');

  return {
    file,
    line,
    column,
    component: component || undefined,
    elementType: elementType || 'unknown',
  };
}

/**
 * Extract source location from a DOM element's data-vibe-source attribute.
 * Walks up the DOM tree if the direct element doesn't have the attribute.
 */
export function getSourceLocationFromElement(element: HTMLElement): SourceLocation | null {
  // Try the element itself first
  const attr = element.getAttribute('data-vibe-source');
  if (attr) {
    return parseSourceAttribute(attr, element.tagName.toLowerCase());
  }

  // Walk up to find nearest parent with source location (max 5 levels)
  let current = element.parentElement;
  let depth = 0;
  while (current && depth < 5) {
    const parentAttr = current.getAttribute('data-vibe-source');
    if (parentAttr) {
      return parseSourceAttribute(parentAttr, current.tagName.toLowerCase());
    }
    current = current.parentElement;
    depth++;
  }

  return null;
}

/**
 * Navigate Monaco Editor to a source location.
 * Uses the vibe store's openFile and editor cursor APIs.
 */
export function navigateToSource(
  location: SourceLocation,
  actions: {
    openFile: (path: string) => void;
    setEditorCursor?: (line: number, column: number) => void;
  }
): void {
  if (!location.file) return;

  // Open the file in the editor
  actions.openFile(location.file);

  // Set cursor position after a small delay (file needs to load first)
  if (actions.setEditorCursor) {
    setTimeout(() => {
      actions.setEditorCursor!(location.line, location.column);
    }, 100);
  }
}

/**
 * Build a source location map from all elements in a document.
 * Useful for component tree building and batch operations.
 */
export function buildSourceMap(doc: Document): Map<string, SourceLocation[]> {
  const map = new Map<string, SourceLocation[]>();

  const elements = doc.querySelectorAll('[data-vibe-source]');
  elements.forEach((el) => {
    const attr = el.getAttribute('data-vibe-source');
    if (!attr) return;

    const location = parseSourceAttribute(attr, el.tagName.toLowerCase());
    if (!location) return;

    const existing = map.get(location.file) || [];
    existing.push(location);
    map.set(location.file, existing);
  });

  return map;
}
