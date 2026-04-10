/**
 * Verify /chat default route now uses UnifiedChatInterface with unified mode
 */
const { chromium } = require('playwright');
const path = require('path');

const BASE_URL = 'http://localhost:6260';

async function verifyDefaultChat() {
  console.log('Verifying /chat default route...\n');

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 }
  });
  const page = await context.newPage();

  try {
    // Navigate to /chat WITHOUT mode parameter
    console.log('1. Navigating to /chat (no mode parameter)...');
    await page.goto(`${BASE_URL}/chat`, {
      waitUntil: 'networkidle',
      timeout: 30000
    });

    // Wait for page to fully render
    await page.waitForTimeout(3000);

    // Check URL - should now have ?mode=unified
    const currentUrl = page.url();
    console.log(`   Current URL: ${currentUrl}`);

    const hasUnifiedParam = currentUrl.includes('mode=unified');
    console.log(`   Has mode=unified param: ${hasUnifiedParam ? 'YES ✓' : 'NO'}`);

    // Screenshot before any checks
    await page.screenshot({
      path: path.join('temp-ing', 'verify-default-01-initial.png'),
      fullPage: false
    });
    console.log('   Screenshot: verify-default-01-initial.png');

    // Check for "Unified Chat Interface" header
    const headerText = await page.locator('h1').first().textContent().catch(() => 'not found');
    console.log(`\n2. Header text: "${headerText}"`);

    const hasUnifiedHeader = headerText?.includes('Unified Chat Interface');
    console.log(`   Is Unified Chat Interface: ${hasUnifiedHeader ? 'YES ✓' : 'NO'}`);

    // Check for mode selector
    const modeSelectorExists = await page.locator('button:has-text("Individual")').count() > 0;
    console.log(`\n3. Mode selector exists: ${modeSelectorExists ? 'YES ✓' : 'NO'}`);

    // Check for unified mode button
    const unifiedButtonExists = await page.locator('button:has-text("Unified")').count() > 0;
    console.log(`   Unified mode button exists: ${unifiedButtonExists ? 'YES ✓' : 'NO'}`);

    // Check which mode is currently selected (highlighted)
    const modeButtons = page.locator('[class*="grid"] button');
    const buttonCount = await modeButtons.count();
    console.log(`   Total mode buttons: ${buttonCount}`);

    // Look for active/selected state (usually has primary color or different bg)
    for (let i = 0; i < buttonCount; i++) {
      const btn = modeButtons.nth(i);
      const text = await btn.textContent();
      const classes = await btn.getAttribute('class');
      const isActive = classes?.includes('primary') || classes?.includes('bg-gradient');
      if (isActive) {
        console.log(`   Active mode: ${text?.split('\n')[0]}`);
      }
    }

    // Screenshot with mode selector visible
    await page.screenshot({
      path: path.join('temp-ing', 'verify-default-02-mode-selector.png'),
      fullPage: false
    });
    console.log('\n   Screenshot: verify-default-02-mode-selector.png');

    // Check for textarea input
    const textareaExists = await page.locator('textarea').count() > 0;
    console.log(`\n4. Text input area exists: ${textareaExists ? 'YES ✓' : 'NO'}`);

    // Final summary
    console.log('\n=== VERIFICATION SUMMARY ===');
    console.log(`Default /chat route:
  - Uses UnifiedChatInterface: ${hasUnifiedHeader ? '✓ YES' : '✗ NO (uses NCO Agent instead)'}
  - Has mode selector: ${modeSelectorExists ? '✓ YES' : '✗ NO'}
  - Has unified mode button: ${unifiedButtonExists ? '✓ YES' : '✗ NO'}
  - URL includes mode=unified: ${hasUnifiedParam ? '✓ YES' : '✗ NO'}
`);

    if (hasUnifiedHeader && modeSelectorExists && unifiedButtonExists) {
      console.log('✓ SUCCESS: New chat feature is properly applied to /chat!');
    } else {
      console.log('✗ ISSUE: Chat page may not be using the new interface.');
      console.log('  Possible causes:');
      console.log('  - Server may need restart to pick up App.tsx changes');
      console.log('  - Browser cache may be serving old version');
    }

  } catch (error) {
    console.error('Error during verification:', error);
    await page.screenshot({
      path: path.join('temp-ing', 'verify-default-error.png'),
      fullPage: true
    });
  } finally {
    await browser.close();
  }
}

verifyDefaultChat().catch(console.error);
