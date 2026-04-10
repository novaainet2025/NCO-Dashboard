/**
 * NCO Web Downloader - Common CSS Parser
 *
 * Provides shared utilities for parsing CSS stylesheets.
 */

import type { CSSRuleInfo, ParsedStylesheet } from './types';

/**
 * Parses a string of CSS properties into a key-value object.
 * @param block The CSS property block (e.g., "color: red; font-size: 16px;").
 * @returns A record of property-value pairs.
 */
export function parseProperties(block: string): Record<string, string> {
  const props: Record<string, string> = {};
  const lines = block.split(';');

  for (const line of lines) {
    const colonIdx = line.indexOf(':');
    if (colonIdx > 0) {
      const prop = line.slice(0, colonIdx).trim();
      const value = line.slice(colonIdx + 1).trim();
      if (prop && value) {
        props[prop] = value;
      }
    }
  }

  return props;
}

/**
 * Parses a block of CSS text into an array of rule info objects.
 * @param css The CSS text to parse.
 * @returns An array of CSSRuleInfo objects.
 */
export function parseRuleBlock(css: string): CSSRuleInfo[] {
  const rules: CSSRuleInfo[] = [];
  const ruleRegex = /([^{}]+)\{([^{}]+)\}/g;
  let match;

  while ((match = ruleRegex.exec(css)) !== null) {
    const selectors = match[1]
      .trim()
      .split(',')
      .map((s) => s.trim());
    const properties = parseProperties(match[2]);

    for (const selector of selectors) {
      if (selector && Object.keys(properties).length > 0) {
        rules.push({ selector, properties });
      }
    }
  }

  return rules;
}

/**
 * Parses a full CSS stylesheet into a structured object, separating different rule types.
 * @param css The full CSS stylesheet content.
 * @returns A ParsedStylesheet object.
 */
export function parseCSS(css: string): ParsedStylesheet {
  const rules: CSSRuleInfo[] = [];
  const keyframes: Record<string, any[]> = {};
  const mediaQueries: any[] = [];
  const fontFaces: any[] = [];
  const imports: string[] = [];

  // Remove comments
  const cleanCSS = css.replace(/\/\*[\s\S]*?\*\//g, '');

  // Extract @import
  const importRegex = /@import\s+(?:url\(['"]?([^'")]+)['"]?\)|['"]([^'"]+)['"])\s*;/g;
  let importMatch;
  while ((importMatch = importRegex.exec(cleanCSS)) !== null) {
    imports.push(importMatch[1] || importMatch[2]);
  }

  // Extract @font-face
  const fontFaceRegex = /@font-face\s*\{([^}]+)\}/g;
  let fontMatch;
  while ((fontMatch = fontFaceRegex.exec(cleanCSS)) !== null) {
    const props = parseProperties(fontMatch[1]);
    fontFaces.push({
      family: props['font-family']?.replace(/['"]/g, ''),
      src: props['src']?.split(',').map((s: string) => s.trim()),
      weight: props['font-weight'],
      style: props['font-style'],
    });
  }

  // Extract @keyframes
  const keyframesRegex = /@keyframes\s+([\w-]+)\s*\{([\s\S]*?)\}(?=\s*(?:@|[a-zA-Z.\#\[\*:]|$))/g;
  let kfMatch;
  while ((kfMatch = keyframesRegex.exec(cleanCSS)) !== null) {
    const name = kfMatch[1];
    const content = kfMatch[2];
    
    const frames: any[] = [];
    const frameRegex = /([\d.]+%|from|to)\s*\{([^}]+)\}/g;
    let frameMatch;

    while ((frameMatch = frameRegex.exec(content)) !== null) {
      const offset =
        frameMatch[1] === 'from' ? 0 : frameMatch[1] === 'to' ? 100 : parseFloat(frameMatch[1]);
      const properties = parseProperties(frameMatch[2]);
      frames.push({ offset, properties });
    }
    keyframes[name] = frames;
  }

  // Extract @media queries
  const mediaRegex = /@media\s*([^{]+)\{([\s\S]*?)\}(?=\s*(?:@|[a-zA-Z.\#\[\*:]|$))/g;
  let mediaMatch;
  while ((mediaMatch = mediaRegex.exec(cleanCSS)) !== null) {
    const query = mediaMatch[1].trim();
    const content = mediaMatch[2];
    const minWidthMatch = /min-width:\s*([\d.]+)(px|em|rem)?/i.exec(query);
    const maxWidthMatch = /max-width:\s*([\d.]+)(px|em|rem)?/i.exec(query);

    mediaQueries.push({
      query,
      minWidth: minWidthMatch ? parseFloat(minWidthMatch[1]) : undefined,
      maxWidth: maxWidthMatch ? parseFloat(maxWidthMatch[1]) : undefined,
      rules: parseRuleBlock(content),
    });
  }

  // Extract regular rules (not inside @)
  const mainCSS = cleanCSS
    .replace(/@import[^;]+;/g, '')
    .replace(/@font-face\s*\{[^}]+\}/g, '')
    .replace(/@keyframes\s+[\w-]+\s*\{[\s\S]*?\}(?=\s*(?:@|[a-zA-Z.\#\[\*:]|$))/g, '')
    .replace(/@media\s*[^{]+\{[\s\S]*?\}(?=\s*(?:@|[a-zA-Z.\#\[\*:]|$))/g, '');

  rules.push(...parseRuleBlock(mainCSS));

  return { rules, keyframes, mediaQueries, fontFaces, imports };
}
