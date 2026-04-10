#!/usr/bin/env node

/**
 * Font Face Generator - CLI Utility
 *
 * Command-line tool for generating @font-face CSS declarations.
 *
 * Usage:
 *   npx ts-node font-face-cli.ts --fonts <dir> --html <file> --output <dir>
 *   npx ts-node font-face-cli.ts --fonts ./fonts --html ./index.html --output ./css
 *   npx ts-node font-face-cli.ts --help
 */

import { FontFaceGenerator, writeFontCSSFile } from './font-face-generator';
import fs from 'fs/promises';
import path from 'path';

import { logger } from './logger';
/**
 * CLI arguments interface
 */
interface CLIArgs {
  fonts?: string;
  html?: string;
  output?: string;
  css?: boolean;
  metadata?: boolean;
  script?: boolean;
  variables?: boolean;
  help?: boolean;
  version?: boolean;
  verbose?: boolean;
}

/**
 * Parse command line arguments
 */
function parseArgs(args: string[]): CLIArgs {
  const parsed: CLIArgs = {};

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];

    switch (arg) {
      case '--fonts':
        parsed.fonts = args[++i];
        break;
      case '--html':
        parsed.html = args[++i];
        break;
      case '--output':
        parsed.output = args[++i];
        break;
      case '--css':
        parsed.css = true;
        break;
      case '--metadata':
        parsed.metadata = true;
        break;
      case '--script':
        parsed.script = true;
        break;
      case '--variables':
        parsed.variables = true;
        break;
      case '--verbose':
        parsed.verbose = true;
        break;
      case '--help':
      case '-h':
        parsed.help = true;
        break;
      case '--version':
      case '-v':
        parsed.version = true;
        break;
    }
  }

  return parsed;
}

/**
 * Print help message
 */
function printHelp() {
  logger.info(`
Font Face Generator CLI

Usage:
  font-face-cli --fonts <dir> --html <file> --output <dir> [options]

Options:
  --fonts <dir>        Path to fonts directory (required)
  --html <file>        Path to HTML file with @font-face declarations (required)
  --output <dir>       Output directory for generated files (required)
  --css                Generate CSS file (default: true)
  --metadata           Generate metadata JSON file
  --script             Generate TypeScript loading script
  --variables          Include CSS variables in output
  --verbose            Print detailed logs
  --help, -h           Show this help message
  --version, -v        Show version number

Examples:
  # Generate CSS file
  font-face-cli --fonts ./fonts --html ./index.html --output ./css

  # Generate all outputs
  font-face-cli --fonts ./fonts --html ./index.html --output ./css \\
    --css --metadata --script --variables --verbose

  # Real-world example
  font-face-cli --fonts downloads/fonts --html downloads/index.html \\
    --output dist/fonts --metadata --script

Output Files:
  - fonts.css              @font-face declarations with optional variables
  - fonts-metadata.json    Font metadata and statistics
  - load-fonts.ts          TypeScript module for dynamic font loading
`);
}

/**
 * Print version
 */
function printVersion() {
  logger.info('Font Face Generator v1.0.0');
}

/**
 * Validate required arguments
 */
function validateArgs(args: CLIArgs): { valid: boolean; message?: string } {
  if (!args.fonts) {
    return { valid: false, message: 'Missing required argument: --fonts' };
  }

  if (!args.html) {
    return { valid: false, message: 'Missing required argument: --html' };
  }

  if (!args.output) {
    return { valid: false, message: 'Missing required argument: --output' };
  }

  return { valid: true };
}

/**
 * Log message with optional verbose flag
 */
function log(message: string, verbose: boolean = false) {
  if (!verbose || process.env.DEBUG) {
    logger.info(message);
  }
}

/**
 * Main CLI function
 */
async function main() {
  const args = parseArgs(process.argv.slice(2));

  // Handle help and version
  if (args.help) {
    printHelp();
    process.exit(0);
  }

  if (args.version) {
    printVersion();
    process.exit(0);
  }

  // Validate arguments
  const validation = validateArgs(args);
  if (!validation.valid) {
    logger.error(`Error: ${validation.message}`);
    logger.error('Use --help for usage information');
    process.exit(1);
  }

  const fontDir = args.fonts!;
  const htmlFile = args.html!;
  const outputDir = args.output!;

  try {
    // Create output directory
    await fs.mkdir(outputDir, { recursive: true });
    log(`Created output directory: ${outputDir}`, args.verbose);

    // Initialize generator
    const generator = new FontFaceGenerator(fontDir);
    log(`Scanning fonts directory: ${fontDir}`, args.verbose);

    // Scan fonts
    const fontFiles = await generator.scanFontDirectory();
    if (fontFiles.length === 0) {
      throw new Error(`No woff2 files found in ${fontDir}`);
    }
    log(`Found ${fontFiles.length} font files`, args.verbose);

    // Read HTML file
    log(`Reading HTML file: ${htmlFile}`, args.verbose);
    const htmlContent = await fs.readFile(htmlFile, 'utf-8');

    // Generate complete output
    log('Generating fonts...', args.verbose);
    const result = await generator.generateComplete(htmlContent);

    // Generate CSS (always)
    const cssPath = path.join(outputDir, 'fonts.css');
    let cssContent = result.css;

    // Include variables if requested
    if (args.variables) {
      const fontFamilies = new Set(result.fontFamilies);
      const variables = generator.generateFontFamilyVariables(fontFamilies);
      cssContent = `${cssContent}\n\n/* CSS Variables */\n${variables}`;
    }

    await fs.writeFile(cssPath, cssContent, 'utf-8');
    logger.info(`CSS file generated: ${cssPath}`);

    // Generate metadata if requested
    if (args.metadata) {
      const metadataPath = path.join(outputDir, 'fonts-metadata.json');
      await fs.writeFile(metadataPath, result.metadata, 'utf-8');
      logger.info(`Metadata file generated: ${metadataPath}`);
    }

    // Generate loading script if requested
    if (args.script) {
      const metadata = generator.parseGoogleFontsMetadata(htmlContent);
      const mappings = generator.parseSourceMappings(htmlContent);
      const mapped = generator.matchMetadataToFiles(metadata, mappings);
      const script = generator.generateFontLoadingScript(mapped);

      const scriptPath = path.join(outputDir, 'load-fonts.ts');
      await fs.writeFile(scriptPath, script, 'utf-8');
      logger.info(`Loading script generated: ${scriptPath}`);
    }

    // Print summary
    logger.info('\nGeneration Summary:');
    logger.info(`- Font files: ${fontFiles.length}`);
    logger.info(`- Font families: ${result.fontFamilies.length}`);
    logger.info(`- Families: ${result.fontFamilies.join(', ')}`);

    const metadata = JSON.parse(result.metadata) as any;
    if (metadata.stats) {
      logger.info(`- Total CSS size: ${(cssContent.length / 1024).toFixed(2)} KB`);
      logger.info(`- Total font size: ${(metadata.stats.totalFileSize / 1024 / 1024).toFixed(2)} MB`);
    }

    logger.info(`\nOutput directory: ${path.resolve(outputDir)}`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error(`Error: ${message}`);

    if (args.verbose) {
      logger.error('\nFull error:', error);
    }

    process.exit(1);
  }
}

// Run CLI if this is the main module
if (require.main === module) {
  main().catch(error => {
    logger.error('Fatal error:', error);
    process.exit(1);
  });
}

export { parseArgs, validateArgs, main };
