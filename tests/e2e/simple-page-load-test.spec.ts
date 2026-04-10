import { test, expect } from '@playwright/test';

test('Simple page load test', async ({ page }) => {
  console.log('\n=== SIMPLE PAGE LOAD TEST ===\n');

  // Navigate
  console.log('1️⃣  Loading page...');
  const response = await page.goto('http://127.0.0.1:6260/uml-diagram', {
    waitUntil: 'load',
    timeout: 30000,
  });

  console.log(`   Status: ${response?.status()}`);

  // Wait for page to render
  console.log('2️⃣  Waiting for React render...');
  await page.waitForTimeout(3000);

  // Get page HTML
  const html = await page.content();
  console.log(`   HTML size: ${html.length} bytes`);
  console.log(`   Contains "UML": ${html.includes('UML')}`);
  console.log(`   Contains "React": ${html.includes('React')}`);

  // Get body text
  const bodyText = await page.evaluate(() => document.body.innerText);
  console.log(`\n3️⃣  Page Text Content:`);
  console.log(`   Length: ${bodyText.length} characters`);

  if (bodyText.length > 100) {
    console.log(`   First 200 chars: ${bodyText.substring(0, 200)}`);
  } else {
    console.log(`   Full text:\n${bodyText}`);
  }

  // Check for elements
  console.log(`\n4️⃣  Element Check:`);
  const headings = await page.locator('h1, h2, h3').count();
  console.log(`   Headings: ${headings}`);

  const buttons = await page.locator('button').count();
  console.log(`   Buttons: ${buttons}`);

  const inputs = await page.locator('input').count();
  console.log(`   Input fields: ${inputs}`);

  // Take screenshot
  await page.screenshot({ path: '/tmp/simple-test-screenshot.png' });
  console.log(`\n5️⃣  Screenshot: /tmp/simple-test-screenshot.png`);

  // Basic assertions
  expect(response?.status()).toBe(200);
  expect(html.length).toBeGreaterThan(1000);
});
