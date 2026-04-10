/**
 * Full Sidebar Chat Verification Test
 */
const { chromium } = require('playwright');
const path = require('path');

const BASE_URL = 'http://localhost:6260';

async function runTest() {
  console.log('Starting Full Sidebar Chat Verification...\n');

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 }
  });
  const page = await context.newPage();

  // Collect console logs
  page.on('console', msg => {
    const text = msg.text();
    if (text.includes('Sidebar') || text.includes('Toggle')) {
      console.log('   CONSOLE:', text);
    }
  });

  try {
    // 1. Go to dashboard
    console.log('1. Navigating to dashboard...');
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);

    await page.screenshot({
      path: path.join('temp-ing', 'sidebar-final-01-dashboard.png'),
      fullPage: false
    });
    console.log('   Screenshot: sidebar-final-01-dashboard.png');

    // 2. Click the chat button
    console.log('\n2. Clicking Chat button (채팅)...');
    const sidebar = page.locator('aside.nco-sidebar');
    const chatButton = sidebar.locator('button:has-text("채팅")').or(sidebar.locator('button:has-text("Chat")'));

    await chatButton.first().click();
    await page.waitForTimeout(2000);

    const afterClickUrl = page.url();
    console.log(`   URL after click: ${afterClickUrl}`);

    await page.screenshot({
      path: path.join('temp-ing', 'sidebar-final-02-after-click.png'),
      fullPage: false
    });
    console.log('   Screenshot: sidebar-final-02-after-click.png');

    // 3. Check if chat sidebar panel is visible
    console.log('\n3. Checking for chat sidebar panel...');

    // Look for UnifiedChatSidebar panel on the right side
    const chatSidebarPanel = page.locator('.fixed.right-0').first();
    const panelVisible = await chatSidebarPanel.isVisible().catch(() => false);
    console.log(`   Chat sidebar panel visible: ${panelVisible}`);

    // Check for specific content in the sidebar
    const unifiedChatText = await page.locator('text="NCO Agent"').or(page.locator('text="Unified Chat"')).count();
    console.log(`   Unified Chat text found: ${unifiedChatText > 0}`);

    // 4. Test typing a message
    if (panelVisible) {
      console.log('\n4. Testing message input in sidebar...');

      const textarea = page.locator('textarea').last();
      if (await textarea.count() > 0) {
        await textarea.fill('안녕하세요');
        await page.waitForTimeout(500);

        await page.screenshot({
          path: path.join('temp-ing', 'sidebar-final-03-typed.png'),
          fullPage: false
        });
        console.log('   Screenshot: sidebar-final-03-typed.png');
      }
    }

    // 5. Click chat button again to close
    console.log('\n5. Clicking Chat button again to close sidebar...');
    await chatButton.first().click();
    await page.waitForTimeout(1500);

    const afterCloseUrl = page.url();
    console.log(`   URL after close: ${afterCloseUrl}`);

    await page.screenshot({
      path: path.join('temp-ing', 'sidebar-final-04-closed.png'),
      fullPage: false
    });
    console.log('   Screenshot: sidebar-final-04-closed.png');

    // Summary
    console.log('\n=== VERIFICATION SUMMARY ===');
    console.log(`URL stayed on dashboard: ${!afterClickUrl.includes('/chat')}`);
    console.log(`Chat sidebar opened: ${panelVisible}`);
    console.log(`URL stayed same after close: ${afterCloseUrl === BASE_URL + '/'}`);

  } catch (error) {
    console.error('Error:', error);
    await page.screenshot({
      path: path.join('temp-ing', 'sidebar-final-error.png'),
      fullPage: true
    });
  } finally {
    await browser.close();
  }

  console.log('\nVerification completed.');
}

runTest().catch(console.error);
