/**
 * Dashboard Agent Mode Test - Verify Agent tab on Dashboard page
 */

const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');

const BASE_URL = 'http://localhost:6260';
const SCREENSHOT_DIR = path.join(__dirname, 'test-results', 'dashboard-agent');

async function runTest() {
  if (!fs.existsSync(SCREENSHOT_DIR)) {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  }

  console.log('🚀 Dashboard Agent Mode Test\n');

  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 1080 });

  // Collect errors
  const errors = [];
  page.on('console', msg => {
    if (msg.type() === 'error') {
      errors.push(msg.text());
    }
  });

  try {
    // Step 1: Load Dashboard page
    console.log('📸 Step 1: Loading Dashboard page...');
    await page.goto(`${BASE_URL}/dashboard`, { waitUntil: 'networkidle2', timeout: 30000 });
    await new Promise(r => setTimeout(r, 3000));
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '01-dashboard.png'), fullPage: true });
    console.log('   ✅ Dashboard loaded\n');

    // Step 1.5: Click Chat button in header to open sidebar
    console.log('📸 Step 1.5: Opening Chat Sidebar...');
    const chatOpened = await page.evaluate(() => {
      // Look for chat toggle button with exact aria-label
      const chatBtn = document.querySelector('button[aria-label="Toggle AI Chat"]');
      if (chatBtn) {
        chatBtn.click();
        return { clicked: true, label: 'Toggle AI Chat' };
      }

      // Fallback: look for button with title containing "Chat"
      const buttons = document.querySelectorAll('button');
      for (const btn of buttons) {
        const title = btn.getAttribute('title') || '';
        if (title.toLowerCase().includes('chat')) {
          btn.click();
          return { clicked: true, label: title };
        }
      }

      return { clicked: false };
    });

    if (chatOpened.clicked) {
      await new Promise(r => setTimeout(r, 2000));
      console.log(`   ✅ Clicked: "${chatOpened.label}"\n`);
    } else {
      console.log('   ⚠️ Chat button not found, trying keyboard shortcut...\n');
    }

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '01b-chat-opened.png'), fullPage: true });

    // Step 2: Check for sidebar mode tabs
    console.log('📸 Step 2: Looking for sidebar mode tabs...');
    const tabsInfo = await page.evaluate(() => {
      const tabNames = ['chat', 'parallel', 'discuss', 'agent'];
      const found = [];
      const buttons = document.querySelectorAll('button');

      for (const btn of buttons) {
        const text = (btn.textContent || '').toLowerCase().trim();
        for (const tab of tabNames) {
          if (text === tab || text.includes(tab)) {
            found.push({ name: tab, text: btn.textContent?.trim() });
            btn.style.border = '3px solid #00ff00';
          }
        }
      }
      return found;
    });

    console.log(`   Found ${tabsInfo.length} mode tabs:`);
    tabsInfo.forEach(t => console.log(`     - ${t.name}: "${t.text}"`));
    console.log('');

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '02-tabs-found.png'), fullPage: true });

    // Step 3: Click Agent tab
    console.log('📸 Step 3: Clicking Agent tab...');
    const clicked = await page.evaluate(() => {
      const buttons = document.querySelectorAll('button');
      for (const btn of buttons) {
        const text = (btn.textContent || '').toLowerCase().trim();
        if (text === 'agent') {
          btn.click();
          return { clicked: true, text: btn.textContent };
        }
      }
      return { clicked: false };
    });

    if (clicked.clicked) {
      await new Promise(r => setTimeout(r, 1500));
      console.log(`   ✅ Clicked: "${clicked.text}"\n`);
    } else {
      console.log('   ⚠️ Agent tab not found\n');
    }

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '03-agent-clicked.png'), fullPage: true });

    // Step 4: Check Agent Mode UI
    console.log('📸 Step 4: Checking Agent Mode UI...');
    const agentUI = await page.evaluate(() => {
      const bodyText = document.body.innerText.toLowerCase();
      return {
        hasAgentMode: bodyText.includes('agent mode'),
        hasAIsReady: bodyText.includes('ais ready'),
        hasAnalysis: bodyText.includes('분석'),
        textareaCount: document.querySelectorAll('textarea').length,
      };
    });

    console.log('   Agent Mode UI:');
    Object.entries(agentUI).forEach(([k, v]) => {
      console.log(`     ${v ? '✅' : '❌'} ${k}: ${v}`);
    });
    console.log('');

    // Summary
    console.log('═══════════════════════════════════════');
    console.log('           TEST SUMMARY');
    console.log('═══════════════════════════════════════');
    console.log(`Mode tabs found: ${tabsInfo.length}`);
    console.log(`Agent tab clicked: ${clicked.clicked ? '✅' : '❌'}`);
    console.log(`Agent Mode visible: ${agentUI.hasAgentMode ? '✅' : '❌'}`);
    console.log(`Console errors: ${errors.length}`);
    if (errors.length > 0) {
      console.log('\nErrors:');
      errors.slice(0, 3).forEach(e => console.log(`  - ${e.substring(0, 100)}`));
    }
    console.log('═══════════════════════════════════════\n');

    // List screenshots
    const files = fs.readdirSync(SCREENSHOT_DIR).filter(f => f.endsWith('.png'));
    console.log('📷 Screenshots:');
    files.forEach(f => console.log(`   - ${f}`));

  } catch (error) {
    console.error('❌ Error:', error.message);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'error.png'), fullPage: true }).catch(() => {});
  } finally {
    await browser.close();
  }
}

runTest().then(() => {
  console.log('\n✅ Test completed');
}).catch(err => {
  console.error('Fatal:', err);
  process.exit(1);
});
