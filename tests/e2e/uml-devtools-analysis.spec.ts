import { test, expect } from '@playwright/test';

test('UML Diagram DevTools Analysis', async ({ page }) => {
  console.log('=== UML DIAGRAM PAGE ANALYSIS ===\n');

  // Setup listeners
  const performanceMetrics = [];
  const resourceTimings = [];

  page.on('response', async response => {
    const timing = response.request().timing();
    if (timing) {
      resourceTimings.push({
        url: response.url().split('/').pop(),
        status: response.status(),
        duration: timing.responseEnd - timing.responseStart,
        size: (await response.text()).length
      });
    }
  });

  // Navigate
  const startTime = Date.now();
  await page.goto('http://127.0.0.1:6260/uml-diagram', { waitUntil: 'networkidle' });
  const loadTime = Date.now() - startTime;

  await page.waitForTimeout(1500);

  console.log(`⏱️  Page Load Time: ${loadTime}ms`);

  // DOM Analysis
  const domAnalysis = await page.evaluate(() => {
    const html = document.documentElement;
    return {
      totalElements: document.querySelectorAll('*').length,
      divs: document.querySelectorAll('div').length,
      sections: document.querySelectorAll('section').length,
      buttons: document.querySelectorAll('button').length,
      inputs: document.querySelectorAll('input').length,
      svgs: document.querySelectorAll('svg').length,
      forms: document.querySelectorAll('form').length,
      iframes: document.querySelectorAll('iframe').length,
      height: html.scrollHeight,
      width: html.scrollWidth
    };
  });

  console.log('\n📊 DOM Structure:');
  Object.entries(domAnalysis).forEach(([key, value]) => {
    console.log(`  ${key}: ${value}`);
  });

  // Component Analysis
  const components = await page.evaluate(() => {
    const result = {};

    // Look for React/Vue/etc data attributes
    const dataAttrs = new Set();
    document.querySelectorAll('*').forEach(el => {
      Object.keys(el.dataset).forEach(key => dataAttrs.add(key));
    });

    // Find main sections
    const mainContent = document.querySelector('main') || document.querySelector('[role="main"]');
    const sidebar = document.querySelector('[role="navigation"]') || document.querySelector('nav');
    const header = document.querySelector('header') || document.querySelector('[role="banner"]');

    return {
      hasMainContent: !!mainContent,
      hasSidebar: !!sidebar,
      hasHeader: !!header,
      dataAttributes: Array.from(dataAttrs),
      classes: Array.from(document.querySelector('body').classList)
    };
  });

  console.log('\n🏗️  Component Structure:');
  console.log(`  Main Content: ${components.hasMainContent}`);
  console.log(`  Sidebar: ${components.hasSidebar}`);
  console.log(`  Header: ${components.hasHeader}`);
  console.log(`  Data Attributes: ${components.dataAttributes.length}`);
  console.log(`  Body Classes: ${components.classes.join(', ')}`);

  // Performance Analysis
  const perfData = await page.evaluate(() => {
    const paint = performance.getEntriesByType('paint');
    const navigation = performance.getEntriesByType('navigation')[0] as any;

    return {
      paintEntries: paint.map(p => ({
        name: p.name,
        startTime: p.startTime
      })),
      navigationTiming: {
        domInteractive: navigation?.domInteractive,
        domContentLoaded: navigation?.domContentLoaded,
        loadEventEnd: navigation?.loadEventEnd,
        domainLookup: navigation?.domainLookupEnd - navigation?.domainLookupStart,
        connect: navigation?.connectEnd - navigation?.connectStart,
        request: navigation?.responseStart - navigation?.requestStart,
        response: navigation?.responseEnd - navigation?.responseStart
      }
    };
  });

  console.log('\n⚡ Performance Metrics:');
  console.log('  Paint Events:', perfData.paintEntries.map(p => `${p.name}(${p.startTime.toFixed(0)}ms)`).join(', '));
  console.log('  Navigation:');
  Object.entries(perfData.navigationTiming).forEach(([key, value]) => {
    console.log(`    ${key}: ${typeof value === 'number' ? value.toFixed(1) : value}ms`);
  });

  // Accessibility Check
  const a11y = await page.evaluate(() => {
    const issues = {
      missingAlt: document.querySelectorAll('img:not([alt])').length,
      missingLabels: document.querySelectorAll('input:not([aria-label]):not([id])').length,
      missingHeadings: !document.querySelector('h1'),
      lowContrast: 0
    };

    return issues;
  });

  console.log('\n♿ Accessibility:');
  console.log(`  Missing Alt Text: ${a11y.missingAlt}`);
  console.log(`  Missing Labels: ${a11y.missingLabels}`);
  console.log(`  Missing H1: ${a11y.missingHeadings}`);

  // Interaction Test
  console.log('\n🔌 Testing Interactions:');

  // Check if Generate button exists
  const generateBtn = await page.locator('button:has-text("Generate")').first();
  const btnExists = await generateBtn.isVisible().catch(() => false);
  console.log(`  Generate Button Exists: ${btnExists}`);

  if (btnExists) {
    // Try to click it
    try {
      await generateBtn.click({ force: true });
      await page.waitForTimeout(2000);
      console.log(`  ✓ Generate Button Clickable`);

      // Check for diagram output
      const diagramArea = await page.locator('[class*="Generated"]').isVisible().catch(() => false);
      console.log(`  Diagram Area Visible: ${diagramArea}`);
    } catch (e) {
      console.log(`  ✗ Generate Button Click Failed: ${e.message}`);
    }
  }

  // Console Output Check
  const consoleOutput = [];
  page.on('console', msg => {
    consoleOutput.push({
      type: msg.type(),
      text: msg.text().substring(0, 100)
    });
  });

  // Memory Check
  const memory = await page.evaluate(() => {
    if ((performance as any).memory) {
      const m = (performance as any).memory;
      return {
        used: (m.usedJSHeapSize / 1048576).toFixed(2),
        total: (m.totalJSHeapSize / 1048576).toFixed(2),
        limit: (m.jsHeapSizeLimit / 1048576).toFixed(2)
      };
    }
    return null;
  });

  console.log('\n💾 Memory Usage:');
  if (memory) {
    console.log(`  Used: ${memory.used}MB`);
    console.log(`  Total: ${memory.total}MB`);
    console.log(`  Limit: ${memory.limit}MB`);
  } else {
    console.log('  Memory API not available');
  }

  // Network Summary
  console.log(`\n🌐 Network Summary (${resourceTimings.length} resources):`);
  const slowRequests = resourceTimings
    .filter(r => r.duration > 100)
    .sort((a, b) => b.duration - a.duration)
    .slice(0, 5);

  if (slowRequests.length > 0) {
    console.log('  Slow Requests (>100ms):');
    slowRequests.forEach(r => {
      console.log(`    ${r.url}: ${r.duration}ms`);
    });
  } else {
    console.log('  All requests completed quickly (<100ms)');
  }

  // Final Summary
  console.log('\n=== SUMMARY ===');
  console.log(`✓ Page loaded in ${loadTime}ms`);
  console.log(`✓ Total elements: ${domAnalysis.totalElements}`);
  console.log(`✓ SVG elements: ${domAnalysis.svgs}`);
  console.log(`✓ Buttons: ${domAnalysis.buttons}`);
  console.log(`✓ Console errors: ${consoleOutput.filter(c => c.type === 'error').length}`);

  expect(btnExists).toBe(true);
});
