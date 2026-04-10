import { test, expect } from '@playwright/test';

test('Capture Console Errors from UML Diagram Page', async ({ page }) => {
  console.log('=== CONSOLE ERROR CAPTURE ===\n');

  const allLogs = {
    errors: [],
    warnings: [],
    logs: [],
    uncaughtExceptions: []
  };

  // Capture all console messages
  page.on('console', msg => {
    const entry = {
      type: msg.type(),
      text: msg.text(),
      location: msg.location(),
      timestamp: new Date().toISOString()
    };

    if (msg.type() === 'error') {
      allLogs.errors.push(entry);
    } else if (msg.type() === 'warning') {
      allLogs.warnings.push(entry);
    } else if (msg.type() === 'log') {
      allLogs.logs.push(entry);
    }
  });

  // Capture uncaught exceptions
  page.on('pageerror', error => {
    allLogs.uncaughtExceptions.push({
      message: error.message,
      stack: error.stack,
      timestamp: new Date().toISOString()
    });
  });

  // Navigate to page
  console.log('Loading UML Diagram page...');
  await page.goto('http://127.0.0.1:6260/uml-diagram', { waitUntil: 'networkidle' });

  // Wait for initial load
  await page.waitForTimeout(2000);

  // Get all console content via evaluate
  const consoleContent = await page.evaluate(() => {
    return {
      href: window.location.href,
      documentTitle: document.title,
      readyState: document.readyState
    };
  });

  console.log('Page Info:', consoleContent);

  // Try clicking Generate button
  console.log('\nAttempting to click Generate button...');
  const generateBtn = await page.locator('button:has-text("Generate")').first();
  const btnExists = await generateBtn.isVisible().catch(() => false);

  if (btnExists) {
    try {
      await generateBtn.click({ force: true });
      console.log('✓ Button clicked');
      await page.waitForTimeout(3000);
    } catch (e) {
      console.log('✗ Button click failed:', e.message);
    }
  }

  // Final log capture
  await page.waitForTimeout(1000);

  console.log('\n=== ERRORS ===');
  if (allLogs.errors.length === 0) {
    console.log('✓ No console errors detected');
  } else {
    console.log(`Found ${allLogs.errors.length} error(s):`);
    allLogs.errors.forEach((err, i) => {
      console.log(`\nError ${i + 1}:`);
      console.log(`  Message: ${err.text}`);
      console.log(`  Location: ${err.location.url}:${err.location.lineNumber}`);
    });
  }

  console.log('\n=== WARNINGS ===');
  if (allLogs.warnings.length === 0) {
    console.log('✓ No console warnings');
  } else {
    console.log(`Found ${allLogs.warnings.length} warning(s):`);
    allLogs.warnings.slice(0, 5).forEach((warn, i) => {
      console.log(`  ${i + 1}. ${warn.text}`);
    });
  }

  console.log('\n=== UNCAUGHT EXCEPTIONS ===');
  if (allLogs.uncaughtExceptions.length === 0) {
    console.log('✓ No uncaught exceptions');
  } else {
    console.log(`Found ${allLogs.uncaughtExceptions.length} exception(s):`);
    allLogs.uncaughtExceptions.forEach((exc, i) => {
      console.log(`\nException ${i + 1}:`);
      console.log(`  ${exc.message}`);
    });
  }

  // Check network errors
  console.log('\n=== NETWORK STATUS CHECK ===');
  const networkStatus = await page.evaluate(async () => {
    try {
      const healthResponse = await fetch('http://127.0.0.1:6200/health');
      return {
        backend: healthResponse.ok ? 'healthy' : 'unhealthy',
        status: healthResponse.status
      };
    } catch (e) {
      return { backend: 'unreachable', error: e.message };
    }
  });

  console.log('Backend Status:', networkStatus);

  // Detailed page state
  console.log('\n=== PAGE STATE ===');
  const pageState = await page.evaluate(() => {
    const mainElement = document.querySelector('main');
    const generateButton = document.querySelector('button[type="button"]');

    return {
      mainVisible: mainElement ? getComputedStyle(mainElement).display !== 'none' : false,
      mainHTML: mainElement?.textContent?.substring(0, 100),
      buttonCount: document.querySelectorAll('button').length,
      hasInput: document.querySelector('input') ? true : false
    };
  });

  console.log('Page State:', pageState);

  // Screenshot of page
  await page.screenshot({ path: '/tmp/uml-with-console.png', fullPage: true });
  console.log('\n✓ Screenshot saved to /tmp/uml-with-console.png');

  expect(allLogs.errors.length === 0).toBe(true);
});
