/**
import { Image } from 'lucide-react';

 * Next.js Migration Engine - Usage Examples
 *
 * This file demonstrates how to use the Next.js Migration Engine
 * for various conversion scenarios.
 */

import {
  NextJSMigrationEngine,
  MetadataExtractor,
  NextImageOptimizer,
  FontAnalyzer,
  CSSModuleConverter,
  EventHandlerExtractor,
  HybridMigrationManager,
  type HybridMigrationConfig,
} from './nextjs-migration-engine';

import { systemLogger } from '../logger';
// ============================================
// Example 1: Basic Site Migration
// ============================================

export async function basicMigrationExample() {
  const engine = new NextJSMigrationEngine();

  const result = await engine.migrate({
    sourceDir: 'downloads/my-website',
    outputDir: 'output/my-website-nextjs',
    typescript: true,
    appRouter: true,
    cssStrategy: 'modules',
    enableAIFix: true,
  });

  systemLogger.info('Migration Result:');
  systemLogger.info(`- Success: ${result.success}`);
  systemLogger.info(`- Pages: ${result.pages}`);
  systemLogger.info(`- Components: ${result.components}`);
  systemLogger.info(`- Confidence: ${result.confidence}%`);
  systemLogger.info(`- Errors: ${result.errors.length}`);
  systemLogger.info(`- Warnings: ${result.warnings.length}`);

  return result;
}

// ============================================
// Example 2: Metadata Extraction
// ============================================

export function metadataExtractionExample() {
  const extractor = new MetadataExtractor();

  const sampleHTML = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <title>My Awesome Website</title>
      <meta name="description" content="A sample website demonstrating migration">
      <meta name="keywords" content="nextjs, migration, automation">
      <meta property="og:title" content="My Awesome Website">
      <meta property="og:description" content="Check out this amazing site">
      <meta property="og:image" content="/og-image.jpg">
      <meta property="og:url" content="https://example.com">
      <meta name="twitter:card" content="summary_large_image">
      <meta name="twitter:title" content="My Awesome Website">
    </head>
    <body>
      <h1>Hello World</h1>
    </body>
    </html>
  `;

  // Extract metadata
  const metadata = extractor.extract(sampleHTML);

  systemLogger.info('Extracted Metadata:');
  systemLogger.info('Title:', metadata.title);
  systemLogger.info('Description:', metadata.description);
  systemLogger.info('Keywords:', metadata.keywords);
  systemLogger.info('Open Graph:', metadata.openGraph);
  systemLogger.info('Twitter:', metadata.twitter);

  // Generate Next.js code
  const nextjsMetadata = extractor.generateNextJSMetadata(metadata);

  systemLogger.info('\nGenerated Next.js Metadata:');
  systemLogger.info(nextjsMetadata);

  return { metadata, code: nextjsMetadata };
}

// ============================================
// Example 3: Image Optimization
// ============================================

export function imageOptimizationExample() {
  const optimizer = new NextImageOptimizer();

  const sampleHTML = `
    <div class="hero">
      <img src="/images/hero-banner.jpg" alt="Hero Banner" width="1920" height="1080" loading="eager">
    </div>
    <div class="gallery">
      <img src="/images/photo1.jpg" alt="Photo 1" width="800" height="600">
      <img src="/images/photo2.jpg" alt="Photo 2" width="800" height="600">
      <img src="/images/photo3.jpg" alt="Photo 3" width="800" height="600" loading="lazy">
    </div>
    <footer>
      <img src="/images/logo.svg" alt="Company Logo" width="200" height="50">
    </footer>
  `;

  // Extract all images
  const images = optimizer.extractImages(sampleHTML);

  systemLogger.info('Extracted Images:');
  images.forEach((img, idx) => {
    systemLogger.info(`Image ${idx + 1}:`);
    systemLogger.info(`  - src: ${img.src}`);
    systemLogger.info(`  - alt: ${img.alt}`);
    systemLogger.info(`  - dimensions: ${img.width}x${img.height}`);
    systemLogger.info(`  - priority: ${img.priority}`);
  });

  return images;
}

// ============================================
// Example 4: Font Analysis
// ============================================

export function fontAnalysisExample() {
  const analyzer = new FontAnalyzer();

  const sampleHTML = `
    <head>
      <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;700&display=swap" rel="stylesheet">
      <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@300;500;700&display=swap" rel="stylesheet">
    </head>
  `;

  const sampleCSS = `
    @font-face {
      font-family: 'CustomFont';
      src: url('/fonts/custom.woff2') format('woff2');
      font-weight: 400;
      font-style: normal;
    }
  `;

  // Analyze fonts
  const fonts = analyzer.analyzeFonts(sampleHTML, sampleCSS);

  systemLogger.info('Detected Fonts:');
  fonts.forEach((font) => {
    systemLogger.info(`- ${font.family}`);
    systemLogger.info(`  Weights: ${font.weights.join(', ')}`);
    systemLogger.info(`  Subsets: ${font.subsets.join(', ')}`);
    systemLogger.info(`  Variable: ${font.variable}`);
  });

  // Generate next/font imports
  const imports = analyzer.generateNextFontImports(fonts);

  systemLogger.info('\nGenerated Imports:');
  systemLogger.info(imports);

  return { fonts, imports };
}

// ============================================
// Example 5: CSS Module Conversion
// ============================================

export function cssModuleExample() {
  const converter = new CSSModuleConverter();

  const sampleCSS = `
    .container {
      max-width: 1200px;
      margin: 0 auto;
      padding: 20px;
    }

    .header {
      background: linear-gradient(to right, #667eea, #764ba2);
      color: white;
      padding: 1rem;
    }

    .nav-item {
      display: inline-block;
      margin: 0 1rem;
    }

    .nav-item:hover {
      opacity: 0.8;
    }

    @keyframes fadeIn {
      from { opacity: 0; }
      to { opacity: 1; }
    }

    .animated {
      animation: fadeIn 1s ease-in;
    }
  `;

  const componentName = 'Header';

  // Convert to CSS Module
  const result = converter.convertToModule(sampleCSS, componentName);

  systemLogger.info('CSS Module Conversion:');
  systemLogger.info('Import statement:', result.imports);
  systemLogger.info('\nClass mappings:');
  Object.entries(result.classMap).forEach(([original, scoped]) => {
    systemLogger.info(`  ${original} → ${scoped}`);
  });
  systemLogger.info('\nConverted CSS:');
  systemLogger.info(result.css);

  // Convert JSX
  const sampleJSX = `
    <div className="container">
      <header className="header">
        <nav>
          <a className="nav-item">Home</a>
          <a className="nav-item">About</a>
          <a className="nav-item">Contact</a>
        </nav>
      </header>
      <main className="animated">
        Content here
      </main>
    </div>
  `;

  const convertedJSX = converter.replaceClassNamesInJSX(sampleJSX, result.classMap);

  systemLogger.info('\nOriginal JSX:');
  systemLogger.info(sampleJSX);
  systemLogger.info('\nConverted JSX:');
  systemLogger.info(convertedJSX);

  return { css: result.css, jsx: convertedJSX, imports: result.imports };
}

// ============================================
// Example 6: Event Handler Extraction
// ============================================

export function eventHandlerExample() {
  const extractor = new EventHandlerExtractor();

  const sampleHTML = `
    <div class="app">
      <button onclick="alert('Button clicked!')">Click Me</button>
      <input type="text" oninput="console.log(this.value)">
      <div onmouseover="this.style.background='yellow'" onmouseout="this.style.background='white'">
        Hover over me
      </div>
      <form onsubmit="return validateForm()">
        <input type="email" required>
        <button type="submit">Submit</button>
      </form>
    </div>
  `;

  // Extract handlers
  const handlers = extractor.extract(sampleHTML);

  systemLogger.info('Extracted Event Handlers:');
  handlers.forEach((handler, idx) => {
    systemLogger.info(`\nHandler ${idx + 1}:`);
    systemLogger.info(`  Name: ${handler.name}`);
    systemLogger.info(`  Element: ${handler.element}`);
    systemLogger.info(`  Code: ${handler.code}`);
  });

  // Generate React functions
  const functions = extractor.generateHandlerFunctions(handlers);

  systemLogger.info('\nGenerated React Functions:');
  systemLogger.info(functions);

  return { handlers, functions };
}

// ============================================
// Example 7: Hybrid Migration
// ============================================

export async function hybridMigrationExample() {
  const engine = new NextJSMigrationEngine();

  const config: HybridMigrationConfig = {
    sourceDir: 'downloads/large-site',
    outputDir: 'output/large-site-hybrid',
    hybridMode: true,
    incrementalPages: ['index', 'about', 'contact'],
    preserveOriginalRoutes: true,
    typescript: true,
    appRouter: true,
  };

  const result = await engine.migrate(config);

  systemLogger.info('Hybrid Migration Result:');
  systemLogger.info('Migrated pages:', result.pages);
  systemLogger.info('Generated files:', result.generatedFiles.length);

  // Show file structure
  systemLogger.info('\nGenerated structure:');
  result.generatedFiles.forEach((file) => {
    systemLogger.info(`  ${file.type}: ${file.path}`);
  });

  return result;
}

// ============================================
// Example 8: Complete Pipeline
// ============================================

export async function completePipelineExample() {
  systemLogger.info('Starting complete migration pipeline...\n');

  // Step 1: Extract metadata
  systemLogger.info('Step 1: Extracting metadata...');
  const metadataResult = metadataExtractionExample();
  systemLogger.info('✓ Metadata extracted\n');

  // Step 2: Analyze images
  systemLogger.info('Step 2: Analyzing images...');
  const images = imageOptimizationExample();
  systemLogger.info(`✓ Found ${images.length} images\n`);

  // Step 3: Analyze fonts
  systemLogger.info('Step 3: Analyzing fonts...');
  const fontResult = fontAnalysisExample();
  systemLogger.info(`✓ Found ${fontResult.fonts.length} fonts\n`);

  // Step 4: Convert CSS
  systemLogger.info('Step 4: Converting CSS to modules...');
  const cssResult = cssModuleExample();
  systemLogger.info('✓ CSS modules generated\n');

  // Step 5: Extract event handlers
  systemLogger.info('Step 5: Extracting event handlers...');
  const handlerResult = eventHandlerExample();
  systemLogger.info(`✓ Found ${handlerResult.handlers.length} handlers\n`);

  // Step 6: Run full migration
  systemLogger.info('Step 6: Running full migration...');
  const migrationResult = await basicMigrationExample();
  systemLogger.info('✓ Migration complete\n');

  systemLogger.info('Pipeline finished!');
  systemLogger.info(`Total confidence: ${migrationResult.confidence}%`);

  return {
    metadata: metadataResult,
    images,
    fonts: fontResult,
    css: cssResult,
    handlers: handlerResult,
    migration: migrationResult,
  };
}

// ============================================
// Example 9: Error Handling
// ============================================

export async function errorHandlingExample() {
  const engine = new NextJSMigrationEngine();

  try {
    const result = await engine.migrate({
      sourceDir: 'downloads/problematic-site',
      outputDir: 'output/problematic-site-nextjs',
      enableAIFix: true,
      maxAIRetries: 3,
    });

    if (!result.success) {
      systemLogger.error('Migration failed:');
      result.errors.forEach((err) => systemLogger.error(`  - ${err}`));
      return;
    }

    if (result.confidence < 70) {
      systemLogger.warn('Low confidence migration:');
      systemLogger.warn(`  Confidence: ${result.confidence}%`);
      systemLogger.warn('  AI interventions:', result.aiInterventions);
      systemLogger.warn('  Warnings:', result.warnings.length);
    }

    systemLogger.info('Migration completed with warnings');
    result.warnings.forEach((warn) => systemLogger.warn(`  - ${warn}`));
  } catch (error) {
    systemLogger.error('Migration error:', error);
  }
}

// ============================================
// Example 10: Custom Configuration
// ============================================

export async function customConfigExample() {
  const engine = new NextJSMigrationEngine();

  const config: HybridMigrationConfig = {
    sourceDir: 'downloads/custom-site',
    outputDir: 'output/custom-site-nextjs',

    // TypeScript & App Router
    typescript: true,
    appRouter: true,

    // CSS Strategy
    cssStrategy: 'modules', // or 'preserve' or 'tailwind'

    // JavaScript Strategy
    jsStrategy: 'legacy-island', // preserve original JS

    // AI Configuration
    enableAIFix: true,
    aiProviders: ['gemini', 'claude-code', 'codex', 'aider', 'opencode'], // Example subset for migration
    maxAIRetries: 3,

    // Validation
    visualValidation: true,
    preserveAnimations: true,

    // Hybrid Mode
    hybridMode: false, // full migration

    // API
    apiBaseUrl: 'http://localhost:6260',
  };

  const result = await engine.migrate(config);

  systemLogger.info('Custom migration result:');
  systemLogger.info(
    JSON.stringify(
      {
        success: result.success,
        pages: result.pages,
        components: result.components,
        confidence: result.confidence,
        aiInterventions: result.aiInterventions,
      },
      null,
      2
    )
  );

  return result;
}

// ============================================
// Run Examples
// ============================================

if (import.meta.url === `file://${process.argv[1]}`) {
  systemLogger.info('Running Next.js Migration Engine Examples...\n');

  // Run all examples
  (async () => {
    try {
      await completePipelineExample();
    } catch (error) {
      systemLogger.error('Example failed:', error);
    }
  })();
}
