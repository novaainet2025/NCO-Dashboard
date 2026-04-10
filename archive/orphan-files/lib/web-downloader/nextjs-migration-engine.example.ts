/**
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

  console.log('Migration Result:');
  console.log(`- Success: ${result.success}`);
  console.log(`- Pages: ${result.pages}`);
  console.log(`- Components: ${result.components}`);
  console.log(`- Confidence: ${result.confidence}%`);
  console.log(`- Errors: ${result.errors.length}`);
  console.log(`- Warnings: ${result.warnings.length}`);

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

  console.log('Extracted Metadata:');
  console.log('Title:', metadata.title);
  console.log('Description:', metadata.description);
  console.log('Keywords:', metadata.keywords);
  console.log('Open Graph:', metadata.openGraph);
  console.log('Twitter:', metadata.twitter);

  // Generate Next.js code
  const nextjsMetadata = extractor.generateNextJSMetadata(metadata);

  console.log('\nGenerated Next.js Metadata:');
  console.log(nextjsMetadata);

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

  console.log('Extracted Images:');
  images.forEach((img, idx) => {
    console.log(`Image ${idx + 1}:`);
    console.log(`  - src: ${img.src}`);
    console.log(`  - alt: ${img.alt}`);
    console.log(`  - dimensions: ${img.width}x${img.height}`);
    console.log(`  - priority: ${img.priority}`);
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

  console.log('Detected Fonts:');
  fonts.forEach((font) => {
    console.log(`- ${font.family}`);
    console.log(`  Weights: ${font.weights.join(', ')}`);
    console.log(`  Subsets: ${font.subsets.join(', ')}`);
    console.log(`  Variable: ${font.variable}`);
  });

  // Generate next/font imports
  const imports = analyzer.generateNextFontImports(fonts);

  console.log('\nGenerated Imports:');
  console.log(imports);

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

  console.log('CSS Module Conversion:');
  console.log('Import statement:', result.imports);
  console.log('\nClass mappings:');
  Object.entries(result.classMap).forEach(([original, scoped]) => {
    console.log(`  ${original} → ${scoped}`);
  });
  console.log('\nConverted CSS:');
  console.log(result.css);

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

  console.log('\nOriginal JSX:');
  console.log(sampleJSX);
  console.log('\nConverted JSX:');
  console.log(convertedJSX);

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

  console.log('Extracted Event Handlers:');
  handlers.forEach((handler, idx) => {
    console.log(`\nHandler ${idx + 1}:`);
    console.log(`  Name: ${handler.name}`);
    console.log(`  Element: ${handler.element}`);
    console.log(`  Code: ${handler.code}`);
  });

  // Generate React functions
  const functions = extractor.generateHandlerFunctions(handlers);

  console.log('\nGenerated React Functions:');
  console.log(functions);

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

  console.log('Hybrid Migration Result:');
  console.log('Migrated pages:', result.pages);
  console.log('Generated files:', result.generatedFiles.length);

  // Show file structure
  console.log('\nGenerated structure:');
  result.generatedFiles.forEach((file) => {
    console.log(`  ${file.type}: ${file.path}`);
  });

  return result;
}

// ============================================
// Example 8: Complete Pipeline
// ============================================

export async function completePipelineExample() {
  console.log('Starting complete migration pipeline...\n');

  // Step 1: Extract metadata
  console.log('Step 1: Extracting metadata...');
  const metadataResult = metadataExtractionExample();
  console.log('✓ Metadata extracted\n');

  // Step 2: Analyze images
  console.log('Step 2: Analyzing images...');
  const images = imageOptimizationExample();
  console.log(`✓ Found ${images.length} images\n`);

  // Step 3: Analyze fonts
  console.log('Step 3: Analyzing fonts...');
  const fontResult = fontAnalysisExample();
  console.log(`✓ Found ${fontResult.fonts.length} fonts\n`);

  // Step 4: Convert CSS
  console.log('Step 4: Converting CSS to modules...');
  const cssResult = cssModuleExample();
  console.log('✓ CSS modules generated\n');

  // Step 5: Extract event handlers
  console.log('Step 5: Extracting event handlers...');
  const handlerResult = eventHandlerExample();
  console.log(`✓ Found ${handlerResult.handlers.length} handlers\n`);

  // Step 6: Run full migration
  console.log('Step 6: Running full migration...');
  const migrationResult = await basicMigrationExample();
  console.log('✓ Migration complete\n');

  console.log('Pipeline finished!');
  console.log(`Total confidence: ${migrationResult.confidence}%`);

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
      console.error('Migration failed:');
      result.errors.forEach((err) => console.error(`  - ${err}`));
      return;
    }

    if (result.confidence < 70) {
      console.warn('Low confidence migration:');
      console.warn(`  Confidence: ${result.confidence}%`);
      console.warn('  AI interventions:', result.aiInterventions);
      console.warn('  Warnings:', result.warnings.length);
    }

    console.log('Migration completed with warnings');
    result.warnings.forEach((warn) => console.warn(`  - ${warn}`));
  } catch (error) {
    console.error('Migration error:', error);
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
    aiProviders: ['gemini', 'claude-code', 'codex', 'aider'], // Example subset for migration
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

  console.log('Custom migration result:');
  console.log(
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
  console.log('Running Next.js Migration Engine Examples...\n');

  // Run all examples
  (async () => {
    try {
      await completePipelineExample();
    } catch (error) {
      console.error('Example failed:', error);
    }
  })();
}
