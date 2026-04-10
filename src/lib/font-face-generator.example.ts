/**
import { Framer, Scan } from 'lucide-react';

 * Font Face Generator - Usage Examples
 *
 * This file demonstrates various ways to use the FontFaceGenerator
 * to generate @font-face CSS declarations for local Google Fonts.
 */

import {
  FontFaceGenerator,
  generateFontCSS,
  generateFontMetadata,
  writeFontCSSFile
} from './font-face-generator';
import fs from 'fs/promises';
import path from 'path';

import { logger } from './logger';
/**
 * Example 1: Basic usage - scan fonts and generate CSS
 */
export async function example1_BasicUsage() {
  const fontDir = '/path/to/fonts';
  const htmlFile = '/path/to/index.html';

  const generator = new FontFaceGenerator(fontDir);

  // Scan font directory
  const fontFiles = await generator.scanFontDirectory();
  logger.info(`Found ${fontFiles.length} font files:`, fontFiles);

  // Read HTML content
  const htmlContent = await fs.readFile(htmlFile, 'utf-8');

  // Parse font metadata from HTML
  const metadata = generator.parseGoogleFontsMetadata(htmlContent);
  logger.info('Parsed font metadata:', metadata);

  // Parse source mappings
  const mappings = generator.parseSourceMappings(htmlContent);
  logger.info('Source mappings:', Object.fromEntries(mappings));

  // Match metadata to files
  const mapped = generator.matchMetadataToFiles(metadata, mappings);
  logger.info('Mapped entries:', mapped);

  // Generate CSS
  const css = generator.generateFontFaceCSS(mapped);
  logger.info('Generated CSS:\n', css);
}

/**
 * Example 2: Complete workflow with file output
 */
export async function example2_CompleteWorkflow() {
  const fontDir = '/path/to/fonts';
  const htmlFile = '/path/to/index.html';
  const outputDir = '/path/to/output';

  const htmlContent = await fs.readFile(htmlFile, 'utf-8');

  // Generate everything at once
  const css = await generateFontCSS(fontDir, htmlContent);
  const metadata = await generateFontMetadata(fontDir, htmlContent);

  // Write CSS file
  const cssPath = path.join(outputDir, 'fonts.css');
  await fs.writeFile(cssPath, css, 'utf-8');
  logger.info(`CSS written to: ${cssPath}`);

  // Write metadata JSON
  const metadataPath = path.join(outputDir, 'fonts-metadata.json');
  await fs.writeFile(metadataPath, JSON.stringify(metadata, null, 2), 'utf-8');
  logger.info(`Metadata written to: ${metadataPath}`);
}

/**
 * Example 3: Custom font family variables
 */
export async function example3_FontVariables() {
  const fontDir = '/path/to/fonts';
  const htmlFile = '/path/to/index.html';

  const generator = new FontFaceGenerator(fontDir);
  const htmlContent = await fs.readFile(htmlFile, 'utf-8');

  const metadata = generator.parseGoogleFontsMetadata(htmlContent);
  const mappings = generator.parseSourceMappings(htmlContent);
  const mapped = generator.matchMetadataToFiles(metadata, mappings);

  // Generate CSS with variables
  const css = generator.generateCompleteStylesheet(mapped, true);

  logger.info('Generated CSS with font variables:\n', css);
}

/**
 * Example 4: Font loading script generation
 */
export async function example4_FontLoadingScript() {
  const fontDir = '/path/to/fonts';
  const htmlFile = '/path/to/index.html';

  const generator = new FontFaceGenerator(fontDir);
  const htmlContent = await fs.readFile(htmlFile, 'utf-8');

  const metadata = generator.parseGoogleFontsMetadata(htmlContent);
  const mappings = generator.parseSourceMappings(htmlContent);
  const mapped = generator.matchMetadataToFiles(metadata, mappings);

  // Generate TypeScript loading script
  const script = generator.generateFontLoadingScript(mapped);
  logger.info('Generated font loading script:\n', script);

  // Write to file
  const outputPath = '/path/to/load-fonts.ts';
  await fs.writeFile(outputPath, script, 'utf-8');
}

/**
 * Example 5: Batch processing - multiple font directories
 */
interface BatchResult {
  directory: string;
  fontCount?: number;
  families?: string[];
  error?: string;
  success: boolean;
}

export async function example5_BatchProcessing() {
  const fontDirs = [
    '/downloads/dl-1/fonts',
    '/downloads/dl-2/fonts',
    '/downloads/dl-3/fonts'
  ];

  const results: BatchResult[] = [];

  for (const fontDir of fontDirs) {
    try {
      const generator = new FontFaceGenerator(fontDir);
      const fontFiles = await generator.scanFontDirectory();

      if (fontFiles.length > 0) {
        // Assume index.html is in parent directory
        const htmlFile = path.join(path.dirname(fontDir), 'index.html');
        const htmlContent = await fs.readFile(htmlFile, 'utf-8');

        const result = await generator.generateComplete(htmlContent);

        results.push({
          directory: fontDir,
          fontCount: fontFiles.length,
          families: result.fontFamilies,
          success: true
        });
      }
    } catch (error) {
      results.push({
        directory: fontDir,
        error: error instanceof Error ? error.message : 'Unknown error',
        success: false
      });
    }
  }

  logger.info('Batch processing results:', JSON.stringify(results, null, 2));
}

/**
 * Example 6: Real-world scenario - Process downloaded Framer website
 */
export async function example6_FramerWebsite() {
  const downloadDir = '/mnt/d/NCO-Dashboard/downloads/dl-1766455206142-etd49d5';
  const fontDir = path.join(downloadDir, 'fonts');
  const htmlFile = path.join(downloadDir, 'index.html');
  const outputDir = path.join(downloadDir, '_generated');

  // Create output directory if needed
  try {
    await fs.mkdir(outputDir, { recursive: true });
  } catch {
    // Directory might already exist
  }

  const generator = new FontFaceGenerator(fontDir);

  try {
    // Read HTML file
    const htmlContent = await fs.readFile(htmlFile, 'utf-8');

    // Generate everything
    const result = await generator.generateComplete(htmlContent);

    // Write CSS file
    const cssPath = path.join(outputDir, 'fonts.css');
    await fs.writeFile(cssPath, result.css, 'utf-8');
    logger.info(`CSS generated: ${cssPath}`);

    // Write metadata
    const metadataPath = path.join(outputDir, 'fonts-metadata.json');
    await fs.writeFile(metadataPath, result.metadata, 'utf-8');
    logger.info(`Metadata generated: ${metadataPath}`);

    // Write loading script
    const fontFiles = await generator.scanFontDirectory();
    const metadata = generator.parseGoogleFontsMetadata(htmlContent);
    const mappings = generator.parseSourceMappings(htmlContent);
    const mapped = generator.matchMetadataToFiles(metadata, mappings);
    const script = generator.generateFontLoadingScript(mapped);

    const scriptPath = path.join(outputDir, 'load-fonts.ts');
    await fs.writeFile(scriptPath, script, 'utf-8');
    logger.info(`Loading script generated: ${scriptPath}`);

    logger.info('\nSummary:');
    logger.info(`- Found ${fontFiles.length} font files`);
    logger.info(`- Generated CSS for ${result.fontFamilies.length} font families`);
    logger.info(`- Font families: ${result.fontFamilies.join(', ')}`);
  } catch (error) {
    logger.error('Error generating fonts:', error);
    throw error;
  }
}

/**
 * Example 7: Memory-efficient streaming (for large font sets)
 */
export async function example7_StreamingGeneration() {
  const fontDir = '/path/to/fonts';
  const htmlFile = '/path/to/index.html';

  const generator = new FontFaceGenerator(fontDir);
  const htmlContent = await fs.readFile(htmlFile, 'utf-8');

  const metadata = generator.parseGoogleFontsMetadata(htmlContent);
  const mappings = generator.parseSourceMappings(htmlContent);
  const mapped = generator.matchMetadataToFiles(metadata, mappings);

  // Generate CSS in chunks
  const batchSize = 10;
  const cssChunks: string[] = [];

  for (let i = 0; i < mapped.length; i += batchSize) {
    const batch = mapped.slice(i, i + batchSize);
    const css = generator.generateFontFaceCSS(batch, false);
    cssChunks.push(css);

    logger.info(`Processed batch ${Math.ceil(i / batchSize) + 1}`);
  }

  const completeCss = cssChunks.join('\n');
  logger.info('Generated CSS for all fonts');

  return completeCss;
}

/**
 * Example 8: Integration with React component
 */
export async function example8_ReactIntegration() {
  const fontDir = '/path/to/fonts';
  const htmlFile = '/path/to/index.html';

  const generator = new FontFaceGenerator(fontDir);
  const htmlContent = await fs.readFile(htmlFile, 'utf-8');

  const metadata = generator.parseGoogleFontsMetadata(htmlContent);
  const mappings = generator.parseSourceMappings(htmlContent);
  const mapped = generator.matchMetadataToFiles(metadata, mappings);
  const fontFamilies = Array.from(new Set(mapped.map(m => m.fontFamily)));

  // Generate React component
  const reactComponent = `import React, { useEffect } from 'react';

/**
 * Auto-generated FontProvider component
 * Loads local Google Fonts
 */
export const FontProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  useEffect(() => {
    // Inject font face CSS
    const style = document.createElement('style');
    style.textContent = \`
${mapped
  .map(m => generator.generateFontFaceCSSForEntry(m))
  .join('\n\n')}
    \`;
    document.head.appendChild(style);
  }, []);

  return <>{children}</>;
};

// Available font families
export const FONT_FAMILIES = {
${fontFamilies.map(f => `  ${f.toUpperCase().replace(/\\s+/g, '_')}: '${f}'`).join(',\n')}
};

// CSS variable names
export const FONT_VARIABLES = {
${fontFamilies.map(f => {
  const varName = f.toLowerCase().replace(/\\s+/g, '-').replace(/[^a-z0-9-]/g, '');
  return `  ${f.toUpperCase().replace(/\\s+/g, '_')}: '--font-${varName}'`;
}).join(',\n')}
};
`;

  logger.info('Generated React component:\n', reactComponent);

  return reactComponent;
}

/**
 * Helper: Log font statistics
 */
export function logFontStats(
  fontFiles: Array<{ filename: string; fileSize: number }>,
  metadata: any[]
) {
  const totalSize = fontFiles.reduce((sum, f) => sum + f.fileSize, 0);
  const avgSize = Math.round(totalSize / fontFiles.length);

  logger.info('Font Statistics:');
  logger.info(`- Total files: ${fontFiles.length}`);
  logger.info(`- Total size: ${(totalSize / 1024).toFixed(2)} KB`);
  logger.info(`- Average file size: ${(avgSize / 1024).toFixed(2)} KB`);
  logger.info(`- Unique font families: ${new Set(metadata.map(m => m.fontFamily)).size}`);
}

// Export all examples
export const examples = {
  basic: example1_BasicUsage,
  complete: example2_CompleteWorkflow,
  variables: example3_FontVariables,
  loading: example4_FontLoadingScript,
  batch: example5_BatchProcessing,
  framer: example6_FramerWebsite,
  streaming: example7_StreamingGeneration,
  react: example8_ReactIntegration
};
