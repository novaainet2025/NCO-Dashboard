/**
import { Group, Scan } from 'lucide-react';

 * Font Face Generator
 *
 * Generates @font-face CSS declarations for local Google Fonts files.
 * Maps font-family, font-weight, and font-style to local woff2 files.
 *
 * Usage:
 * ```typescript
 * const generator = new FontFaceGenerator('/fonts');
 * const fontFiles = await generator.scanFontDirectory();
 * const fontMetadata = generator.parseGoogleFontsMetadata(htmlContent);
 * const css = generator.generateFontFaceCSS(fontFiles, fontMetadata);
 * ```
 */

import fs from 'fs/promises';
import path from 'path';

/**
 * Font style type
 */
export type FontStyle = 'normal' | 'italic';

/**
 * Font weight type (numerical values)
 */
export type FontWeight = 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900;

/**
 * Font metadata from @font-face declaration
 */
export interface FontMetadata {
  fontFamily: string;
  fontWeight: FontWeight;
  fontStyle: FontStyle;
  unicodeRange?: string;
  fontDisplay?: string;
}

/**
 * Font file information
 */
export interface FontFileInfo {
  filename: string;
  filePath: string;
  fileSize: number;
  mimeType: string;
}

/**
 * Mapped font entry (file to metadata)
 */
export interface MappedFontEntry {
  fontFamily: string;
  fontWeight: FontWeight;
  fontStyle: FontStyle;
  filename: string;
  filePath: string;
  unicodeRange?: string;
  fontDisplay?: string;
}

/**
 * Generated @font-face CSS entry
 */
export interface FontFaceCSS {
  selector: string;
  css: string;
}

/**
 * Font Face Generator class
 */
export class FontFaceGenerator {
  private fontDirectoryPath: string;
  private fontFiles: Map<string, FontFileInfo> = new Map();
  private fontMetadataMap: Map<string, FontMetadata[]> = new Map();

  constructor(fontDirectoryPath: string) {
    this.fontDirectoryPath = fontDirectoryPath;
  }

  /**
   * Scan font directory for woff2 files
   */
  async scanFontDirectory(): Promise<FontFileInfo[]> {
    try {
      const files = await fs.readdir(this.fontDirectoryPath);
      const woff2Files = files.filter(file => file.endsWith('.woff2'));

      const fontFiles: FontFileInfo[] = [];

      for (const filename of woff2Files) {
        const filePath = path.join(this.fontDirectoryPath, filename);
        const stat = await fs.stat(filePath);

        const fontFile: FontFileInfo = {
          filename,
          filePath,
          fileSize: stat.size,
          mimeType: 'font/woff2'
        };

        fontFiles.push(fontFile);
        this.fontFiles.set(filename, fontFile);
      }

      return fontFiles;
    } catch (error) {
      throw new Error(`Failed to scan font directory: ${error}`);
    }
  }

  /**
   * Parse @font-face declarations from CSS or HTML content
   * Extracts font family, weight, style, and unicode-range information
   */
  parseGoogleFontsMetadata(content: string): FontMetadata[] {
    const fontFaceRegex = /@font-face\s*\{([^}]+)\}/gs;
    const metadata: FontMetadata[] = [];

    let match;
    while ((match = fontFaceRegex.exec(content)) !== null) {
      const fontFaceBlock = match[1];

      // Extract font-family
      const fontFamilyMatch = fontFaceBlock.match(/font-family:\s*['"]([^'"]+)['"]/i);
      const fontFamily = fontFamilyMatch ? fontFamilyMatch[1] : 'Unknown';

      // Extract font-weight
      const fontWeightMatch = fontFaceBlock.match(/font-weight:\s*(\d+)/i);
      const fontWeight = fontWeightMatch ? (parseInt(fontWeightMatch[1]) as FontWeight) : 400;

      // Extract font-style
      const fontStyleMatch = fontFaceBlock.match(/font-style:\s*(normal|italic)/i);
      const fontStyle = fontStyleMatch ? (fontStyleMatch[1].toLowerCase() as FontStyle) : 'normal';

      // Extract unicode-range
      const unicodeRangeMatch = fontFaceBlock.match(/unicode-range:\s*([^;]+);/i);
      const unicodeRange = unicodeRangeMatch ? unicodeRangeMatch[1].trim() : undefined;

      // Extract font-display
      const fontDisplayMatch = fontFaceBlock.match(/font-display:\s*(\w+)/i);
      const fontDisplay = fontDisplayMatch ? fontDisplayMatch[1] : 'swap';

      metadata.push({
        fontFamily,
        fontWeight,
        fontStyle,
        unicodeRange,
        fontDisplay
      });
    }

    return metadata;
  }

  /**
   * Extract source URLs from CSS content to map to local files
   * Returns mapping of unicode-range/identifier to woff2 filename
   */
  parseSourceMappings(content: string): Map<string, string> {
    const mappings = new Map<string, string>();
    const fontFaceRegex = /@font-face\s*\{([^}]+)\}/gs;
    const sourceFileRegex = /fonts\/([a-zA-Z0-9._-]+\.woff2)/gi;

    let match;
    while ((match = fontFaceRegex.exec(content)) !== null) {
      const fontFaceBlock = match[1];

      // Extract font-family and unicode-range
      const fontFamilyMatch = fontFaceBlock.match(/font-family:\s*['"]([^'"]+)['"]/i);
      const unicodeRangeMatch = fontFaceBlock.match(/unicode-range:\s*([^;]+);/i);
      const sourceMatch = fontFaceBlock.match(sourceFileRegex);

      if (fontFamilyMatch && sourceMatch) {
        const fontFamily = fontFamilyMatch[1];
        const woff2File = path.basename(sourceMatch[0]);
        const unicodeRange = unicodeRangeMatch ? unicodeRangeMatch[1].trim() : 'default';
        const key = `${fontFamily}::${unicodeRange}`;

        mappings.set(key, woff2File);
      }
    }

    return mappings;
  }

  /**
   * Build a map of font metadata by font-family
   */
  buildFontMetadataMap(metadata: FontMetadata[]): Map<string, FontMetadata[]> {
    const map = new Map<string, FontMetadata[]>();

    for (const font of metadata) {
      if (!map.has(font.fontFamily)) {
        map.set(font.fontFamily, []);
      }
      map.get(font.fontFamily)!.push(font);
    }

    this.fontMetadataMap = map;
    return map;
  }

  /**
   * Match font metadata to actual font files based on naming patterns
   * Returns array of mapped entries
   */
  matchMetadataToFiles(
    metadata: FontMetadata[],
    sourceMappings: Map<string, string>
  ): MappedFontEntry[] {
    const mappedEntries: MappedFontEntry[] = [];

    for (const fontMeta of metadata) {
      // Try to find corresponding woff2 file
      let filename: string | null = null;

      // Strategy 1: Look for exact mapping from source
      for (const [key, file] of sourceMappings.entries()) {
        if (key.startsWith(fontMeta.fontFamily)) {
          filename = file;
          break;
        }
      }

      // Strategy 2: If not found, try to match from available files
      if (!filename) {
        // Try to match by checking which files exist
        for (const [fname] of this.fontFiles.entries()) {
          // If we have multiple files, pick the first available
          // In real scenarios, you'd use the source mapping from HTML
          filename = fname;
          break;
        }
      }

      if (filename) {
        const fontFile = this.fontFiles.get(filename);
        if (fontFile) {
          mappedEntries.push({
            fontFamily: fontMeta.fontFamily,
            fontWeight: fontMeta.fontWeight,
            fontStyle: fontMeta.fontStyle,
            filename: fontFile.filename,
            filePath: fontFile.filePath,
            unicodeRange: fontMeta.unicodeRange,
            fontDisplay: fontMeta.fontDisplay || 'swap'
          });
        }
      }
    }

    return mappedEntries;
  }

  /**
   * Generate @font-face CSS for a single font entry
   */
  generateFontFaceCSSForEntry(entry: MappedFontEntry): string {
    const rules: string[] = [];

    // Font family (quoted if contains spaces)
    const fontFamilyValue = entry.fontFamily.includes(' ')
      ? `'${entry.fontFamily}'`
      : `'${entry.fontFamily}'`;
    rules.push(`  font-family: ${fontFamilyValue};`);

    // Font style
    rules.push(`  font-style: ${entry.fontStyle};`);

    // Font weight
    rules.push(`  font-weight: ${entry.fontWeight};`);

    // Font display
    if (entry.fontDisplay) {
      rules.push(`  font-display: ${entry.fontDisplay};`);
    }

    // Source URL (relative path)
    const relativePath = path.relative(
      path.dirname(this.fontDirectoryPath),
      entry.filePath
    );
    rules.push(`  src: url('${relativePath}') format('woff2');`);

    // Unicode range (if available)
    if (entry.unicodeRange) {
      rules.push(`  unicode-range: ${entry.unicodeRange};`);
    }

    return `@font-face {\n${rules.join('\n')}\n}`;
  }

  /**
   * Generate complete @font-face CSS declarations
   */
  generateFontFaceCSS(
    mappedEntries: MappedFontEntry[],
    groupByFamily: boolean = true
  ): string {
    const cssBlocks: string[] = [];

    if (groupByFamily) {
      // Group by font family and add comments
      const byFamily = new Map<string, MappedFontEntry[]>();

      for (const entry of mappedEntries) {
        if (!byFamily.has(entry.fontFamily)) {
          byFamily.set(entry.fontFamily, []);
        }
        byFamily.get(entry.fontFamily)!.push(entry);
      }

      // Generate CSS with family grouping
      for (const [fontFamily, entries] of byFamily.entries()) {
        cssBlocks.push(`/* ${fontFamily} */`);

        for (const entry of entries) {
          cssBlocks.push(this.generateFontFaceCSSForEntry(entry));
        }

        cssBlocks.push(''); // Empty line between families
      }
    } else {
      // Generate CSS without grouping
      for (const entry of mappedEntries) {
        cssBlocks.push(this.generateFontFaceCSSForEntry(entry));
      }
    }

    return cssBlocks.join('\n');
  }

  /**
   * Generate CSS variables for font families (optional utility)
   */
  generateFontFamilyVariables(fontFamilies: Set<string>): string {
    const variables: string[] = [':root {'];

    for (const family of fontFamilies) {
      const varName = this.fontFamilyToVarName(family);
      variables.push(`  --font-${varName}: '${family}', sans-serif;`);
    }

    variables.push('}');
    return variables.join('\n');
  }

  /**
   * Convert font family name to CSS variable name
   */
  private fontFamilyToVarName(fontFamily: string): string {
    return fontFamily
      .toLowerCase()
      .replace(/\s+/g, '-')
      .replace(/[^a-z0-9-]/g, '');
  }

  /**
   * Generate comprehensive font loading script
   * Returns TypeScript/JavaScript code for dynamic font loading
   */
  generateFontLoadingScript(mappedEntries: MappedFontEntry[]): string {
    const fontFamilies = new Set(mappedEntries.map(e => e.fontFamily));

    return `/**
 * Auto-generated font loading script
 * Loads local @font-face declarations
 */

export const loadLocalFonts = (): void => {
  const fontFaces = \`${this.generateFontFaceCSS(mappedEntries, true)}\`;

  const styleElement = document.createElement('style');
  styleElement.setAttribute('data-font-source', 'local-google-fonts');
  styleElement.textContent = fontFaces;

  document.head.appendChild(styleElement);
};

export const fontFamilies = [
  ${Array.from(fontFamilies).map(f => `  '${f}'`).join(',\n')}
];

export const preloadFonts = (): void => {
  const preloadLinks = fontFamilies.map((family, index) => {
    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'font';
    link.type = 'font/woff2';
    link.href = \`/fonts/\${family.toLowerCase().replace(/\\s+/g, '-')}.woff2\`;
    link.crossOrigin = 'anonymous';
    return link;
  });

  preloadLinks.forEach(link => document.head.appendChild(link));
};
`;
  }

  /**
   * Generate complete stylesheet file content
   */
  generateCompleteStylesheet(
    mappedEntries: MappedFontEntry[],
    includeVariables: boolean = true
  ): string {
    const parts: string[] = [];

    // Header comment
    parts.push(`/**
 * Auto-generated Font Face Stylesheet
 * Generated from local Google Fonts files
 *
 * This stylesheet contains @font-face declarations for the following fonts:
${Array.from(new Set(mappedEntries.map(e => e.fontFamily)))
  .map(f => ` * - ${f}`)
  .join('\n')}
 */

`);

    // Font face declarations
    parts.push(this.generateFontFaceCSS(mappedEntries, true));

    // CSS variables (optional)
    if (includeVariables) {
      parts.push('\n\n/* Font Family CSS Variables */\n');
      const fontFamilies = new Set(mappedEntries.map(e => e.fontFamily));
      parts.push(this.generateFontFamilyVariables(fontFamilies));
    }

    return parts.join('\n');
  }

  /**
   * Generate metadata JSON for font assets
   * Useful for build tools and asset management
   */
  generateFontMetadataJSON(mappedEntries: MappedFontEntry[]): string {
    const metadata = {
      generated: new Date().toISOString(),
      fonts: mappedEntries.map(entry => ({
        fontFamily: entry.fontFamily,
        fontWeight: entry.fontWeight,
        fontStyle: entry.fontStyle,
        filename: entry.filename,
        fileSize: this.fontFiles.get(entry.filename)?.fileSize || 0,
        unicodeRange: entry.unicodeRange,
        fontDisplay: entry.fontDisplay
      })),
      stats: {
        totalFonts: mappedEntries.length,
        uniqueFamilies: new Set(mappedEntries.map(e => e.fontFamily)).size,
        totalFileSize: Array.from(this.fontFiles.values()).reduce((sum, f) => sum + f.fileSize, 0)
      }
    };

    return JSON.stringify(metadata, null, 2);
  }

  /**
   * Complete workflow: scan, parse, generate all at once
   */
  async generateComplete(htmlContent: string): Promise<{
    css: string;
    metadata: string;
    fontFamilies: string[];
  }> {
    // Scan font directory
    const fontFiles = await this.scanFontDirectory();

    if (fontFiles.length === 0) {
      throw new Error('No woff2 font files found in directory');
    }

    // Parse metadata from HTML/CSS
    const metadata = this.parseGoogleFontsMetadata(htmlContent);
    const sourceMappings = this.parseSourceMappings(htmlContent);

    // Match metadata to files
    const mappedEntries = this.matchMetadataToFiles(metadata, sourceMappings);

    if (mappedEntries.length === 0) {
      throw new Error('Could not match any font metadata to files');
    }

    // Generate CSS
    const css = this.generateCompleteStylesheet(mappedEntries);

    // Generate metadata
    const fontMetadata = this.generateFontMetadataJSON(mappedEntries);

    // Get unique font families
    const fontFamilies = Array.from(new Set(mappedEntries.map(e => e.fontFamily)));

    return {
      css,
      metadata: fontMetadata,
      fontFamilies
    };
  }
}

/**
 * Utility function: Generate fonts CSS from directory and HTML content
 */
export async function generateFontCSS(
  fontDirectoryPath: string,
  htmlContent: string
): Promise<string> {
  const generator = new FontFaceGenerator(fontDirectoryPath);
  const result = await generator.generateComplete(htmlContent);
  return result.css;
}

/**
 * Utility function: Generate font metadata
 */
export async function generateFontMetadata(
  fontDirectoryPath: string,
  htmlContent: string
): Promise<Record<string, any>> {
  const generator = new FontFaceGenerator(fontDirectoryPath);
  const result = await generator.generateComplete(htmlContent);
  return JSON.parse(result.metadata);
}

/**
 * Utility function: Write fonts CSS to file
 */
export async function writeFontCSSFile(
  fontDirectoryPath: string,
  htmlContent: string,
  outputPath: string
): Promise<void> {
  const css = await generateFontCSS(fontDirectoryPath, htmlContent);
  await fs.writeFile(outputPath, css, 'utf-8');
}
