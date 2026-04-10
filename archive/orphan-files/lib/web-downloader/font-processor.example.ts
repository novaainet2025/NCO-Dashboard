/**
 * Font Processor - Usage Examples and Tests
 *
 * This file demonstrates how to use the FontProcessor and CssAssetProcessor
 * for extracting, downloading, and updating @font-face declarations.
 */

import { FontProcessor, processFonts, extractFontFaces } from './font-processor';
import { CssAssetProcessor, processCssAssets } from './css-asset-processor';

/**
 * Example 1: Basic font processing from CSS string
 */
export async function example1_BasicFontProcessing() {
  const cssContent = `
    @font-face {
      font-family: 'Inter';
      src: url('https://fonts.gstatic.com/s/inter/v13/UcC73FwrK3iLTeHuS_fQMQ.woff2') format('woff2'),
           url('https://fonts.gstatic.com/s/inter/v13/UcC73FwrK3iLTeHuS_fQMA.woff') format('woff');
      font-weight: 400;
      font-style: normal;
    }

    @font-face {
      font-family: 'Inter';
      src: url('https://fonts.gstatic.com/s/inter/v13/UcC73FwrK3iLTeHuS_fQMQ.woff2') format('woff2');
      font-weight: 700;
      font-style: normal;
    }

    body {
      font-family: 'Inter', sans-serif;
    }
  `;

  const result = await processFonts({
    cssContent,
    baseUrl: 'https://example.com/styles/',
    saveDir: './downloads/fonts',
    maxConcurrency: 5,
    timeout: 30000,
    verifyDownloads: true,
  });

  console.log('Processing Result:', {
    success: result.success,
    processedFonts: result.processedFonts.length,
    failures: result.statistics.failedFonts,
    totalSize: `${(result.statistics.totalSize / 1024 / 1024).toFixed(2)} MB`,
  });

  if (result.processedFonts.length > 0) {
    console.log('Processed Fonts:');
    result.processedFonts.forEach((font) => {
      console.log(`  - ${font.fontFamily} (${font.format}): ${font.size} bytes`);
    });
  }

  // Updated CSS with local paths
  console.log('Updated CSS preview:');
  console.log(result.updatedCss.substring(0, 200) + '...');

  return result;
}

/**
 * Example 2: Extract fonts without downloading
 */
export function example2_ExtractFontsOnly() {
  const cssContent = `
    @font-face {
      font-family: 'Roboto';
      src: url('https://fonts.gstatic.com/s/roboto/v32/KFOmCnqEu92Fr1Mu4mxK.woff2') format('woff2');
      font-weight: 400;
    }

    @font-face {
      font-family: 'Roboto Mono';
      src: url('https://fonts.gstatic.com/s/robotomono/v13/L0x5DF4xlVMF-BfR8bXUIQ.woff2') format('woff2'),
           url('https://fonts.gstatic.com/s/robotomono/v13/L0x5DF4xlVMF-BfR8bXUIg.woff') format('woff');
      font-weight: 400;
    }
  `;

  const fonts = extractFontFaces(cssContent);

  console.log('Extracted Fonts:');
  fonts.forEach((font) => {
    console.log(`Font: ${font.fontFamily}`);
    console.log(`  Weight: ${font.weight || 'normal'}`);
    console.log(`  Style: ${font.style || 'normal'}`);
    console.log(`  Sources: ${font.sources.length}`);
    font.sources.forEach((src) => {
      console.log(`    - ${src.format}: ${src.url.substring(0, 50)}...`);
    });
  });

  return fonts;
}

/**
 * Example 3: Process CSS with all assets (fonts, images, imports)
 */
export async function example3_CompleteCssAssetProcessing() {
  const cssContent = `
    @import url('https://fonts.googleapis.com/css2?family=Poppins:wght@400;600;700');

    @font-face {
      font-family: 'CustomFont';
      src: url('https://example.com/fonts/custom.woff2') format('woff2'),
           url('https://example.com/fonts/custom.woff') format('woff');
    }

    body {
      font-family: 'Poppins', sans-serif;
      background-image: url('https://example.com/images/bg.png');
    }

    .header {
      background: url('https://example.com/images/header.jpg') center/cover;
    }

    .logo {
      background-image: url('data:image/svg+xml,...');
    }
  `;

  const result = await processCssAssets({
    cssPath: 'styles.css',
    cssContent,
    baseUrl: 'https://example.com/css/',
    saveDir: './downloads/assets',
    processImages: true,
    processImports: true,
    processFonts: true,
    maxConcurrency: 5,
    verifyAssets: true,
  });

  console.log('CSS Asset Processing Result:');
  console.log('  Success:', result.success);
  console.log('  Total Assets:', result.statistics.totalAssets);
  console.log('  Processed:', result.statistics.processedAssets);
  console.log('  Failed:', result.statistics.failedAssets);
  console.log('  Total Size:', `${(result.statistics.totalSize / 1024).toFixed(2)} KB`);

  if (result.errors.length > 0) {
    console.log('\nErrors:');
    result.errors.forEach((err) => {
      console.log(`  - ${err.asset}: ${err.error}`);
    });
  }

  return result;
}

/**
 * Example 4: Process fonts with error handling
 */
export async function example4_FontProcessingWithErrorHandling() {
  const cssContent = `
    @font-face {
      font-family: 'ValidFont';
      src: url('https://fonts.gstatic.com/s/inter/v13/UcC73FwrK3iLTeHuS_fQMQ.woff2') format('woff2');
    }

    @font-face {
      font-family: 'InvalidFont';
      src: url('https://invalid-domain-12345.com/font.woff2') format('woff2');
    }

    @font-face {
      font-family: 'LocalFont';
      src: url('/local/fonts/myfont.ttf') format('truetype');
    }
  `;

  try {
    const result = await processFonts({
      cssContent,
      baseUrl: 'https://example.com/',
      saveDir: './downloads/fonts-error-test',
      maxConcurrency: 3,
      timeout: 10000,
      skipDataUrls: true,
      verifyDownloads: true,
    });

    console.log('Font Processing with Error Handling:');
    console.log('  Overall Success:', result.success);
    console.log('  Processed Fonts:', result.statistics.processedFonts);
    console.log('  Failed Fonts:', result.statistics.failedFonts);

    if (result.errors.length > 0) {
      console.log('\nProcessing Errors:');
      result.errors.forEach((err) => {
        console.log(`  URL: ${err.url}`);
        console.log(`  Error: ${err.error}\n`);
      });
    }

    return result;
  } catch (error) {
    console.error('Fatal Error:', error);
  }
}

/**
 * Example 5: Batch processing multiple CSS files
 */
export async function example5_BatchProcessing() {
  const cssFiles = [
    {
      url: 'https://cdn.example.com/global.css',
      content: `
        @font-face {
          font-family: 'GlobalFont';
          src: url('https://fonts.example.com/global.woff2') format('woff2');
        }
      `,
    },
    {
      url: 'https://cdn.example.com/theme.css',
      content: `
        @font-face {
          font-family: 'ThemeFont';
          src: url('https://fonts.example.com/theme.woff2') format('woff2');
        }
      `,
    },
  ];

  const baseDir = './downloads/batch-fonts';
  const results: Array<{
    file: string;
    success: boolean;
    fontsProcessed: number;
    errors: number;
  }> = [];

  for (const file of cssFiles) {
    console.log(`\nProcessing: ${file.url}`);

    const result = await processFonts({
      cssContent: file.content,
      baseUrl: file.url,
      saveDir: baseDir,
      maxConcurrency: 3,
    });

    results.push({
      file: file.url,
      success: result.success,
      fontsProcessed: result.statistics.processedFonts,
      errors: result.statistics.failedFonts,
    });

    console.log(
      `  Processed ${result.statistics.processedFonts} fonts` +
        (result.statistics.failedFonts > 0 ? ` (${result.statistics.failedFonts} failed)` : '')
    );
  }

  console.log('\nBatch Summary:');
  results.forEach((r) => {
    console.log(`  ${r.file}: ${r.fontsProcessed} fonts processed`);
  });

  return results;
}

/**
 * Example 6: Using FontProcessor class directly for advanced control
 */
export async function example6_DirectClassUsage() {
  const cssContent = `
    @font-face {
      font-family: 'Advanced';
      src: url('https://fonts.example.com/regular.woff2') format('woff2'),
           url('https://fonts.example.com/regular.woff') format('woff');
      font-weight: 400;
      font-style: normal;
    }

    @font-face {
      font-family: 'Advanced';
      src: url('https://fonts.example.com/bold.woff2') format('woff2'),
           url('https://fonts.example.com/bold.woff') format('woff');
      font-weight: 700;
      font-style: normal;
    }
  `;

  const processor = new FontProcessor({
    cssContent,
    baseUrl: 'https://example.com/css/',
    saveDir: './downloads/advanced',
    maxConcurrency: 5,
    timeout: 30000,
    headers: {
      Referer: 'https://example.com',
      'User-Agent': 'Mozilla/5.0 (Custom Downloader)',
    },
    skipDataUrls: true,
    verifyDownloads: true,
  });

  const result = await processor.process();

  // Get detailed font info
  console.log('Advanced Font Processing:');
  result.processedFonts.forEach((font) => {
    console.log(`\nFont: ${font.fontFamily}`);
    console.log(`  Format: ${font.format}`);
    console.log(`  Size: ${font.size} bytes`);
    console.log(`  Hash: ${font.hash}`);
    console.log(`  Local Path: ${font.localPath}`);
    console.log(`  Original URL: ${font.originalUrl}`);
  });

  return result;
}

/**
 * Example 7: Process fonts and save updated CSS
 */
export async function example7_SaveUpdatedCss() {
  const cssContent = `
    @font-face {
      font-family: 'UpdatedFont';
      src: url('https://fonts.gstatic.com/s/inter/v13/UcC73FwrK3iLTeHuS_fQMQ.woff2') format('woff2');
    }

    body { font-family: 'UpdatedFont', sans-serif; }
  `;

  const result = await processFonts({
    cssContent,
    baseUrl: 'https://fonts.googleapis.com/',
    saveDir: './downloads/save-test',
  });

  // Save updated CSS
  if (result.success) {
    // You would save this to a file:
    // await writeFile('./downloads/save-test/styles.css', result.updatedCss);

    console.log('Original CSS excerpt:');
    console.log(cssContent.split('\n').slice(1, 5).join('\n'));

    console.log('\nUpdated CSS excerpt:');
    console.log(result.updatedCss.split('\n').slice(1, 5).join('\n'));
  }

  return result;
}

/**
 * Example 8: Font format support demonstration
 */
export function example8_SupportedFormats() {
  const cssContent = `
    @font-face {
      font-family: 'AllFormats';
      src:
        url('https://example.com/font.woff2') format('woff2'),
        url('https://example.com/font.woff') format('woff'),
        url('https://example.com/font.ttf') format('truetype'),
        url('https://example.com/font.otf') format('opentype'),
        url('https://example.com/font.eot') format('embedded-opentype');
    }
  `;

  console.log('Supported Font Formats:');
  console.log('  woff2  - Web Open Font Format 2 (modern browsers)');
  console.log('  woff   - Web Open Font Format (legacy browsers)');
  console.log('  ttf    - TrueType Font (system fonts)');
  console.log('  otf    - OpenType Font (professional fonts)');
  console.log('  eot    - Embedded OpenType (IE legacy)');

  const fonts = extractFontFaces(cssContent);
  console.log('\nExtracted formats from example:');
  fonts[0].sources.forEach((src) => {
    console.log(`  - ${src.format}: ${src.url.substring(0, 40)}...`);
  });
}

// Export all examples for demonstration
export const fontProcessorExamples = {
  basicProcessing: example1_BasicFontProcessing,
  extractOnly: example2_ExtractFontsOnly,
  completeAssetProcessing: example3_CompleteCssAssetProcessing,
  errorHandling: example4_FontProcessingWithErrorHandling,
  batchProcessing: example5_BatchProcessing,
  directClassUsage: example6_DirectClassUsage,
  saveUpdatedCss: example7_SaveUpdatedCss,
  supportedFormats: example8_SupportedFormats,
};
