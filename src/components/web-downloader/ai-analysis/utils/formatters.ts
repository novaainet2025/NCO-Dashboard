/**
 * Code Formatting Utilities
 * Simple client-side code formatters for HTML, CSS, and JavaScript
 */

/**
 * Format HTML code with proper indentation
 */
export function formatHtmlCode(html: string): string {
  if (!html || typeof html !== 'string') return html || '';

  const formatted = html
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/>\s+</g, '>\n<')
    .replace(
      /(<\/(?:div|p|section|article|header|footer|nav|aside|main|ul|ol|li|table|tr|form|h[1-6])>)/gi,
      '$1\n'
    )
    .replace(/(<(?:div|section|article|header|footer|nav|aside|main|ul|ol|table|form|h[1-6])[^>]*>)/gi, '\n$1');

  const lines = formatted.split('\n').filter((line) => line.trim());
  let indent = 0;
  const indentStr = '  ';
  const result: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.match(/^<\/[^>]+>/) && !trimmed.match(/^<[^/][^>]*>[^<]*<\/[^>]+>$/)) {
      indent = Math.max(0, indent - 1);
    }
    result.push(indentStr.repeat(indent) + trimmed);
    if (
      trimmed.match(/^<[^/!][^>]*[^/]>$/) &&
      !trimmed.match(/^<(br|hr|img|input|link|meta|area|base|col)[^>]*>$/i) &&
      !trimmed.match(/<\/[^>]+>$/)
    ) {
      indent++;
    }
  }
  return result.join('\n');
}

/**
 * Format CSS code with proper indentation
 */
export function formatCssCode(css: string): string {
  if (!css || typeof css !== 'string') return css || '';

  return css
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\{/g, ' {\n  ')
    .replace(/\}/g, '\n}\n')
    .replace(/;(?!\s*\n)/g, ';\n  ')
    .replace(/\n\s*\n/g, '\n')
    .replace(/{\s*\n\s*\n/g, '{\n  ')
    .replace(/;\s*\n\s*}/g, ';\n}')
    .trim();
}

/**
 * Format JavaScript code with proper indentation
 */
export function formatJsCode(js: string): string {
  if (!js || typeof js !== 'string') return js || '';

  const formatted = js
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/;(?!\s*\n)/g, ';\n')
    .replace(/\{(?!\s*\n)/g, '{\n')
    .replace(/\}(?!\s*[,;\)])/g, '}\n');

  const lines = formatted.split('\n');
  let indent = 0;
  const indentStr = '  ';
  const result: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (trimmed.startsWith('}') || trimmed.startsWith(']') || trimmed.startsWith(')')) {
      indent = Math.max(0, indent - 1);
    }
    result.push(indentStr.repeat(indent) + trimmed);
    const opens = (trimmed.match(/[{[(]/g) || []).length;
    const closes = (trimmed.match(/[}\])]/g) || []).length;
    indent = Math.max(0, indent + opens - closes);
  }
  return result.join('\n');
}

/**
 * Map language names to Monaco language IDs
 */
export function getMonacoLanguage(lang: string): 'html' | 'css' | 'javascript' | 'typescript' | 'json' | 'markdown' {
  const langMap: Record<string, 'html' | 'css' | 'javascript' | 'typescript' | 'json' | 'markdown'> = {
    html: 'html',
    css: 'css',
    javascript: 'javascript',
    js: 'javascript',
    typescript: 'typescript',
    ts: 'typescript',
    json: 'json',
    markdown: 'markdown',
    md: 'markdown',
  };
  return langMap[lang.toLowerCase()] || 'html';
}
