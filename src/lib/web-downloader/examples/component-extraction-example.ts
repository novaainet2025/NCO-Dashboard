/**
import { Component, Filter, Import, Search } from 'lucide-react';

 * Component Extraction Example
 *
 * Demonstrates how to use the component extractor and registry
 * to automatically extract and manage reusable components from websites
 */

import { chromium, Browser, Page } from 'playwright';
import { extractComponents } from '../component-extractor';
import { ComponentRegistry, initializeRegistry } from '../component-registry';
import type { ExtractionOptions } from '../component-extractor';
import type { RegistryFilter } from '../component-registry';

import { systemLogger } from '../../logger';
/**
 * Example 1: Basic extraction from HTML string
 */
export async function basicExtractionExample() {
  systemLogger.info('\n=== Example 1: Basic Extraction ===\n');

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <title>Sample Website</title>
      </head>
      <body>
        <nav class="navbar">
          <div class="logo">
            <img src="/logo.png" alt="Company Logo">
          </div>
          <ul class="nav-links">
            <li><a href="/">Home</a></li>
            <li><a href="/about">About</a></li>
            <li><a href="/contact">Contact</a></li>
          </ul>
        </nav>

        <section class="hero-section">
          <h1>Welcome to Our Website</h1>
          <p>Discover amazing features and services</p>
          <button class="cta-button">Get Started</button>
        </section>

        <section class="features">
          <div class="feature-card">
            <img src="/icon1.svg" alt="Feature 1">
            <h3>Fast Performance</h3>
            <p>Lightning-fast load times</p>
          </div>
          <div class="feature-card">
            <img src="/icon2.svg" alt="Feature 2">
            <h3>Secure</h3>
            <p>Bank-level security</p>
          </div>
          <div class="feature-card">
            <img src="/icon3.svg" alt="Feature 3">
            <h3>Scalable</h3>
            <p>Grows with your needs</p>
          </div>
        </section>

        <footer class="site-footer">
          <p>&copy; 2024 Company Name. All rights reserved.</p>
          <div class="social-links">
            <a href="#" aria-label="Facebook">Facebook</a>
            <a href="#" aria-label="Twitter">Twitter</a>
          </div>
        </footer>
      </body>
    </html>
  `;

  // Extract components with default options
  const result = await extractComponents(html);

  systemLogger.info(`Total components found: ${result.statistics.totalComponents}`);
  systemLogger.info(`Components by category:`, result.statistics.byCategory);
  systemLogger.info(`Patterns detected: ${result.patterns.length}`);
  systemLogger.info(`Average complexity: ${result.statistics.averageComplexity}`);

  // Display each component
  result.components.forEach((comp, index) => {
    systemLogger.info(`\n[${index + 1}] ${comp.name}`);
    systemLogger.info(`  Category: ${comp.category}`);
    systemLogger.info(`  Complexity: ${comp.metadata.complexity}/10`);
    systemLogger.info(`  Tags: ${comp.tags.join(', ')}`);
    systemLogger.info(`  Props: ${comp.props.variables.length} variables`);
    systemLogger.info(
      `  Accessibility: ${comp.metadata.accessibility.hasAltTexts ? '✓' : '✗'} Alt texts, ${
        comp.metadata.accessibility.hasAriaLabels ? '✓' : '✗'
      } ARIA labels`
    );
  });

  return result;
}

/**
 * Example 2: Advanced extraction with options
 */
export async function advancedExtractionExample() {
  systemLogger.info('\n=== Example 2: Advanced Extraction ===\n');

  const html = `
    <!DOCTYPE html>
    <html>
      <body>
        <nav>Navigation</nav>
        <section class="hero">Hero</section>
        <div class="cards">
          <div class="card">Card 1</div>
          <div class="card">Card 2</div>
          <div class="card">Card 3</div>
        </div>
        <footer>Footer</footer>
      </body>
    </html>
  `;

  // Extract with custom options
  const options: ExtractionOptions = {
    minComplexity: 2,
    maxComplexity: 8,
    includeCategories: ['hero', 'card', 'navigation'],
    detectPatterns: true,
    minPatternCount: 2,
  };

  const result = await extractComponents(html, options);

  systemLogger.info(`Filtered components: ${result.components.length}`);
  systemLogger.info(
    `Categories:`,
    result.components.map((c) => c.category)
  );

  // Show pattern detection results
  if (result.patterns.length > 0) {
    systemLogger.info(`\nDetected patterns:`);
    result.patterns.forEach((pattern, i) => {
      systemLogger.info(
        `  [${i + 1}] ${pattern.type}: ${pattern.itemCount} items, variance: ${pattern.variance.toFixed(2)}`
      );
    });
  }

  return result;
}

/**
 * Example 3: Using the component registry
 */
export async function registryExample() {
  systemLogger.info('\n=== Example 3: Component Registry ===\n');

  // Initialize registry
  const registry = await initializeRegistry('.nco-workspace/components');

  const html = `
    <!DOCTYPE html>
    <html>
      <body>
        <div class="pricing-card">
          <h3>Pro Plan</h3>
          <p class="price">$29/month</p>
          <ul class="features">
            <li>Unlimited projects</li>
            <li>24/7 support</li>
            <li>Advanced analytics</li>
          </ul>
          <button>Subscribe</button>
        </div>
      </body>
    </html>
  `;

  // Extract components
  const result = await extractComponents(html);

  // Register components
  for (const component of result.components) {
    const entry = await registry.register(component, {
      sourceUrl: 'https://example.com/pricing',
    });

    systemLogger.info(`Registered: ${entry.component.name}`);
    systemLogger.info(`  Quality score: ${entry.quality.score}/100`);
    systemLogger.info(`  Version: ${entry.version}`);
  }

  // Search registry
  systemLogger.info('\nSearching registry...');
  const pricingComponents = registry.search({
    searchQuery: 'pricing',
    minQuality: 50,
  });

  systemLogger.info(`Found ${pricingComponents.length} pricing components`);

  // Get statistics
  const stats = registry.getStatistics();
  systemLogger.info('\nRegistry statistics:');
  systemLogger.info(`  Total components: ${stats.total}`);
  systemLogger.info(`  Average quality: ${stats.averageQuality.toFixed(1)}/100`);
  systemLogger.info(`  By category:`, stats.byCategory);

  return registry;
}

/**
 * Example 4: Full extraction workflow with Playwright
 */
export async function fullWorkflowExample(url: string = 'https://example.com') {
  systemLogger.info('\n=== Example 4: Full Workflow ===\n');

  let browser: Browser | null = null;
  let page: Page | null = null;

  try {
    // Launch browser
    systemLogger.info('Launching browser...');
    browser = await chromium.launch({ headless: true });
    page = await browser.newPage();

    // Navigate to URL
    systemLogger.info(`Navigating to ${url}...`);
    await page.goto(url, { waitUntil: 'networkidle' });

    // Get page HTML
    const html = await page.content();

    // Extract components
    systemLogger.info('Extracting components...');
    const result = await extractComponents(html, {
      detectPatterns: true,
      minPatternCount: 2,
    });

    systemLogger.info(`Found ${result.components.length} components`);

    // Initialize registry
    const registry = await initializeRegistry('.nco-workspace/components');

    // Register components with thumbnails
    systemLogger.info('Registering components with thumbnails...');
    const entries = await registry.registerBatch(result, {
      sourceUrl: url,
      page, // Pass page for thumbnail generation
    });

    systemLogger.info(`Registered ${entries.length} components`);

    // Show top quality components
    systemLogger.info('\nTop 5 quality components:');
    const topQuality = registry.getTopQuality(5);
    topQuality.forEach((entry, i) => {
      systemLogger.info(`  ${i + 1}. ${entry.component.name} - ${entry.quality.score}/100`);
      if (entry.quality.issues.length > 0) {
        systemLogger.info(`     Issues: ${entry.quality.issues.join(', ')}`);
      }
    });

    // Export registry
    systemLogger.info('\nExporting registry...');
    const exportPath = '.nco-workspace/components/export.json';
    await registry.export(undefined, exportPath);
    systemLogger.info(`Exported to ${exportPath}`);

    return { result, registry, entries };
  } finally {
    if (page) await page.close();
    if (browser) await browser.close();
  }
}

/**
 * Example 5: Search and filter components
 */
export async function searchExample() {
  systemLogger.info('\n=== Example 5: Search & Filter ===\n');

  const registry = await initializeRegistry('.nco-workspace/components');

  // Search by category
  systemLogger.info('Navigation components:');
  const navs = registry.getByCategory('navigation');
  systemLogger.info(`  Found: ${navs.length}`);

  // Search by tag
  systemLogger.info('\nInteractive components:');
  const interactive = registry.getByTag('interactive');
  systemLogger.info(`  Found: ${interactive.length}`);

  // Complex search
  systemLogger.info('\nHigh-quality, low-complexity components:');
  const filtered = registry.search({
    minQuality: 80,
    maxComplexity: 5,
    hasThumbna: true,
  });
  systemLogger.info(`  Found: ${filtered.length}`);

  filtered.forEach((entry) => {
    systemLogger.info(`  - ${entry.component.name} (${entry.component.category})`);
    systemLogger.info(`    Quality: ${entry.quality.score}/100`);
    systemLogger.info(`    Complexity: ${entry.component.metadata.complexity}/10`);
  });

  return filtered;
}

/**
 * Example 6: Component usage tracking
 */
export async function usageTrackingExample() {
  systemLogger.info('\n=== Example 6: Usage Tracking ===\n');

  const registry = await initializeRegistry('.nco-workspace/components');

  // Get a component
  const components = registry.getAll();
  if (components.length === 0) {
    systemLogger.info('No components in registry');
    return;
  }

  const component = components[0];

  // Record usage
  await registry.recordUsage(component.component.id, 'my-project-1');
  await registry.recordUsage(component.component.id, 'my-project-2');
  await registry.recordUsage(component.component.id, 'my-project-1'); // Duplicate

  // Get updated entry
  const updated = registry.get(component.component.id);
  systemLogger.info(`Component: ${updated?.component.name}`);
  systemLogger.info(`  Usage count: ${updated?.usage.count}`);
  systemLogger.info(`  Used in projects: ${updated?.usage.projects.join(', ')}`);
  systemLogger.info(
    `  Last used: ${updated?.usage.lastUsed ? new Date(updated.usage.lastUsed).toLocaleString() : 'Never'}`
  );

  // Get most used components
  systemLogger.info('\nMost used components:');
  const mostUsed = registry.getMostUsed(5);
  mostUsed.forEach((entry, i) => {
    systemLogger.info(`  ${i + 1}. ${entry.component.name} - ${entry.usage.count} uses`);
  });
}

/**
 * Example 7: Export/Import workflow
 */
export async function exportImportExample() {
  systemLogger.info('\n=== Example 7: Export/Import ===\n');

  // Source registry
  const sourceRegistry = await initializeRegistry('.nco-workspace/components');

  // Export all high-quality components
  systemLogger.info('Exporting high-quality components...');
  const exportData = await sourceRegistry.export(
    {
      minQuality: 70,
    },
    '.nco-workspace/components/high-quality-export.json'
  );

  systemLogger.info(`Exported ${exportData.components.length} components`);

  // Create new registry
  const targetRegistry = new ComponentRegistry('.nco-workspace/components-backup');
  await targetRegistry.initialize();

  // Import
  systemLogger.info('\nImporting to new registry...');
  const imported = await targetRegistry.import(exportData);
  systemLogger.info(`Imported ${imported} components`);

  // Verify
  const stats = targetRegistry.getStatistics();
  systemLogger.info(`\nTarget registry now has ${stats.total} components`);

  return { exportData, imported };
}

/**
 * Run all examples
 */
export async function runAllExamples() {
  systemLogger.info('='.repeat(60));
  systemLogger.info('Component Extraction & Registry Examples');
  systemLogger.info('='.repeat(60));

  try {
    await basicExtractionExample();
    await advancedExtractionExample();
    await registryExample();
    // await fullWorkflowExample(); // Requires internet connection
    await searchExample();
    await usageTrackingExample();
    await exportImportExample();

    systemLogger.info('\n' + '='.repeat(60));
    systemLogger.info('All examples completed!');
    systemLogger.info('='.repeat(60));
  } catch (error) {
    systemLogger.error('Error running examples:', error);
    throw error;
  }
}

// Run if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  runAllExamples().catch(e => systemLogger.error('Example run failed', e));
}
