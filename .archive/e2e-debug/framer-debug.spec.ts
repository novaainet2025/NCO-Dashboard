/**
 * Framer Debug Test - Find root cause
 */
import { test, expect } from '@playwright/test';

test.describe('Framer Debug', () => {
  const taskId = 'dl-1766487349509-4y80d7i';
  const previewUrl = `http://localhost:6260/api/downloader/preview?taskId=${taskId}`;

  test('find 404 resources', async ({ page }) => {
    const failedRequests: string[] = [];

    page.on('response', (response) => {
      if (response.status() >= 400) {
        failedRequests.push(`${response.status()} - ${response.url()}`);
      }
    });

    await page.goto(previewUrl);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(3000);

    console.log('\n=== Failed Requests (404 etc) ===');
    failedRequests.forEach((r) => console.log(r));
  });

  test('compare original HTML structure', async ({ browser }) => {
    // Get original site HTML
    const originalPage = await browser.newPage();
    await originalPage.goto('https://cryptix.framer.website/', { waitUntil: 'networkidle' });
    await originalPage.waitForTimeout(2000);

    const originalScripts = await originalPage.evaluate(() => {
      const scripts = document.querySelectorAll('script');
      return Array.from(scripts).map((s) => ({
        type: s.type,
        src: s.src?.substring(0, 100),
        hasContent: s.textContent ? s.textContent.substring(0, 100) : null,
      }));
    });

    console.log('\n=== Original Site Scripts ===');
    originalScripts.forEach((s) => {
      console.log(`Type: ${s.type}, Src: ${s.src || 'inline'}`);
      if (s.hasContent) console.log(`  Content preview: ${s.hasContent}...`);
    });

    // Get original nav links
    const originalNavLinks = await originalPage.evaluate(() => {
      const links = document.querySelectorAll('nav a, header a');
      return Array.from(links).map((a) => ({
        href: a.getAttribute('href'),
        text: a.textContent?.trim(),
      }));
    });

    console.log('\n=== Original Nav Links ===');
    originalNavLinks.forEach((l) => console.log(`  ${l.href} - "${l.text}"`));

    await originalPage.close();

    // Get downloaded site HTML
    const downloadedPage = await browser.newPage();
    await downloadedPage.goto(previewUrl);
    await downloadedPage.waitForLoadState('networkidle');
    await downloadedPage.waitForTimeout(2000);

    const downloadedScripts = await downloadedPage.evaluate(() => {
      const scripts = document.querySelectorAll('script');
      return Array.from(scripts).map((s) => ({
        type: s.type,
        src: s.src?.substring(0, 100),
        hasContent: s.textContent ? s.textContent.substring(0, 100) : null,
      }));
    });

    console.log('\n=== Downloaded Site Scripts ===');
    downloadedScripts.forEach((s) => {
      console.log(`Type: ${s.type}, Src: ${s.src || 'inline'}`);
      if (s.hasContent) console.log(`  Content preview: ${s.hasContent}...`);
    });

    // Get downloaded nav links
    const downloadedNavLinks = await downloadedPage.evaluate(() => {
      const links = document.querySelectorAll('nav a, header a');
      return Array.from(links).map((a) => ({
        href: a.getAttribute('href'),
        text: a.textContent?.trim(),
      }));
    });

    console.log('\n=== Downloaded Nav Links ===');
    downloadedNavLinks.forEach((l) => console.log(`  ${l.href} - "${l.text}"`));

    await downloadedPage.close();
  });

  test('check module loading in detail', async ({ page }) => {
    const moduleLoads: string[] = [];
    const moduleErrors: string[] = [];

    page.on('response', async (response) => {
      const url = response.url();
      if (url.includes('.mjs') || url.includes('.js')) {
        const status = response.status();
        if (status >= 200 && status < 300) {
          moduleLoads.push(`✅ ${url.split('/').pop()}`);
        } else {
          moduleErrors.push(`❌ ${status} - ${url}`);
        }
      }
    });

    page.on('console', (msg) => {
      if (msg.text().includes('import') || msg.text().includes('module')) {
        console.log('Console:', msg.text());
      }
    });

    await page.goto(previewUrl);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(3000);

    console.log('\n=== Module Loads ===');
    moduleLoads.forEach((m) => console.log(m));

    console.log('\n=== Module Errors ===');
    moduleErrors.forEach((m) => console.log(m));

    // Check if main script executed
    const mainScriptCheck = await page.evaluate(() => {
      // Check for any Framer-related objects created during initialization
      const win = window as any;
      return {
        // Check various possible Framer globals
        __FRAMER_CACHE__: !!win.__FRAMER_CACHE__,
        __framer_events: !!win.__framer_events,
        __framer__: !!win.__framer__,
        ReactDOM: !!win.ReactDOM,
        __REACT_DEVTOOLS_GLOBAL_HOOK__: !!win.__REACT_DEVTOOLS_GLOBAL_HOOK__,

        // Check if React root exists
        reactRoot: !!document.getElementById('main')?.['_reactRootContainer'],

        // Check document ready state
        readyState: document.readyState,

        // Check for hydration markers
        dataReactroot: !!document.querySelector('[data-reactroot]'),
        dataFramerHydrate: !!document.querySelector('[data-framer-hydrate-v2]'),
      };
    });

    console.log('\n=== Script Execution Check ===');
    console.log(JSON.stringify(mainScriptCheck, null, 2));
  });

  test('check downloaded HTML for script tags', async ({ page }) => {
    const response = await page.goto(previewUrl);
    const html = await response?.text();

    // Find all script tags in HTML
    const scriptMatches = html?.match(/<script[^>]*>[^<]*<\/script>|<script[^>]*\/>/gi) || [];

    console.log('\n=== Script Tags in Downloaded HTML ===');
    console.log(`Total script tags: ${scriptMatches.length}`);

    scriptMatches.forEach((s, i) => {
      // Truncate long scripts
      const display = s.length > 200 ? s.substring(0, 200) + '...' : s;
      console.log(`\n[${i}] ${display}`);
    });

    // Check for module preload links
    const modulePreloads = html?.match(/<link[^>]*modulepreload[^>]*>/gi) || [];
    console.log(`\n=== Module Preload Links: ${modulePreloads.length} ===`);
    modulePreloads.slice(0, 10).forEach((m) => console.log(m.substring(0, 150)));
  });
});
