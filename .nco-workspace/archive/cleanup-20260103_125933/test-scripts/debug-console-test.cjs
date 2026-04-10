/**
 * Debug Console Test - Capture browser console errors
 */

const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');

const BASE_URL = 'http://localhost:6260';
const SCREENSHOT_DIR = path.join(__dirname, 'test-results', 'debug');

async function runDebugTest() {
  if (!fs.existsSync(SCREENSHOT_DIR)) {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  }

  console.log('🔍 Debug Console Test\n');

  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 1080 });

  // Collect console messages
  const consoleMessages = [];
  const pageErrors = [];

  page.on('console', msg => {
    const type = msg.type();
    const text = msg.text();
    consoleMessages.push({ type, text });
    if (type === 'error') {
      console.log(`  ❌ Console Error: ${text}`);
    }
  });

  page.on('pageerror', error => {
    pageErrors.push(error.message);
    console.log(`  🔴 Page Error: ${error.message}`);
  });

  page.on('requestfailed', request => {
    console.log(`  ⚠️ Request Failed: ${request.url()}`);
  });

  try {
    // Step 1: Load SmartRouter page
    console.log('📸 Loading SmartRouter page...');
    const response = await page.goto(`${BASE_URL}/smart-router`, {
      waitUntil: 'networkidle2',
      timeout: 30000
    });

    console.log(`  Response status: ${response.status()}`);
    await new Promise(r => setTimeout(r, 3000));
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '01-initial.png'), fullPage: true });

    // Step 2: Check for error boundary
    const hasError = await page.evaluate(() => {
      const bodyText = document.body.innerText;
      return {
        hasErrorBoundary: bodyText.includes('Something went wrong'),
        hasReactError: bodyText.includes('React error') || bodyText.includes('Uncaught'),
        pageTitle: document.title,
        bodySnippet: bodyText.substring(0, 500)
      };
    });

    console.log('\n📋 Page State:');
    console.log(`  Has Error Boundary: ${hasError.hasErrorBoundary}`);
    console.log(`  Page Title: ${hasError.pageTitle}`);
    console.log(`  Body Preview: ${hasError.bodySnippet.substring(0, 200)}...`);

    // Step 3: Summary
    console.log('\n═══════════════════════════════════════');
    console.log('           DEBUG SUMMARY');
    console.log('═══════════════════════════════════════');
    console.log(`Total Console Messages: ${consoleMessages.length}`);
    console.log(`Console Errors: ${consoleMessages.filter(m => m.type === 'error').length}`);
    console.log(`Page Errors: ${pageErrors.length}`);

    if (pageErrors.length > 0) {
      console.log('\n🔴 Page Errors:');
      pageErrors.forEach((e, i) => console.log(`  ${i + 1}. ${e}`));
    }

    if (consoleMessages.filter(m => m.type === 'error').length > 0) {
      console.log('\n❌ Console Errors:');
      consoleMessages
        .filter(m => m.type === 'error')
        .forEach((m, i) => console.log(`  ${i + 1}. ${m.text.substring(0, 200)}`));
    }

    // Save full console log
    fs.writeFileSync(
      path.join(SCREENSHOT_DIR, 'console-log.json'),
      JSON.stringify({ consoleMessages, pageErrors }, null, 2)
    );
    console.log(`\nFull logs saved to: ${path.join(SCREENSHOT_DIR, 'console-log.json')}`);

  } catch (error) {
    console.error('❌ Error:', error.message);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'error.png'), fullPage: true }).catch(() => {});
  } finally {
    await browser.close();
  }
}

runDebugTest().then(() => {
  console.log('\n✅ Debug test completed');
}).catch(err => {
  console.error('Fatal:', err);
  process.exit(1);
});
