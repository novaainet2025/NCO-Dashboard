/**
 * Agent Mode Visual Test v2 - Navigate to Collaboration page
 */

const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');

const BASE_URL = 'http://localhost:6261';
const SCREENSHOT_DIR = path.join(__dirname, 'test-results', 'agent-mode-v2');

async function runVisualTest() {
  if (!fs.existsSync(SCREENSHOT_DIR)) {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  }

  console.log('🚀 Agent Mode Visual Test v2\n');

  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 1080 });

  try {
    // Step 1: Load Dashboard
    console.log('📸 Step 1: Loading Dashboard...');
    await page.goto(BASE_URL, { waitUntil: 'networkidle2', timeout: 30000 });
    await new Promise(r => setTimeout(r, 2000));
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '01-dashboard.png'), fullPage: true });
    console.log('   ✅ Dashboard loaded\n');

    // Step 2: Navigate to Collaboration page (where ChatSidebarV2 is used)
    console.log('📸 Step 2: Navigating to Collaboration page...');
    const navToCollab = await page.evaluate(() => {
      // Look for Collaboration in the sidebar
      const links = document.querySelectorAll('a, button, [role="menuitem"]');
      for (const link of links) {
        const text = link.textContent?.toLowerCase() || '';
        if (text.includes('collaboration') || text.includes('collab')) {
          link.click();
          return 'collaboration';
        }
      }
      // Try direct navigation
      return null;
    });

    if (!navToCollab) {
      console.log('   Trying direct URL navigation...');
      await page.goto(`${BASE_URL}/collaboration`, { waitUntil: 'networkidle2', timeout: 30000 });
    }
    await new Promise(r => setTimeout(r, 2000));
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '02-collaboration-page.png'), fullPage: true });
    console.log('   ✅ Collaboration page loaded\n');

    // Step 3: Look for chat sidebar tabs
    console.log('📸 Step 3: Looking for Chat Sidebar tabs...');
    const tabsInfo = await page.evaluate(() => {
      const info = { found: [], html: '' };
      // Look for tab buttons
      const buttons = document.querySelectorAll('button');
      const tabNames = ['chat', 'parallel', 'discuss', 'agent'];

      for (const btn of buttons) {
        const text = (btn.textContent || '').toLowerCase().trim();
        for (const tab of tabNames) {
          if (text.includes(tab)) {
            info.found.push({ name: tab, text: btn.textContent?.trim() });
            btn.style.border = '3px solid #00ff00';
            break;
          }
        }
      }

      // Also check for any element with "agent" text
      const allElements = document.body.innerText.toLowerCase();
      info.hasAgentText = allElements.includes('agent');

      return info;
    });

    console.log(`   Found ${tabsInfo.found.length} tabs:`, tabsInfo.found.map(t => t.name).join(', '));
    console.log(`   Has "agent" text on page: ${tabsInfo.hasAgentText}\n`);

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '03-tabs-highlighted.png'), fullPage: true });

    // Step 4: Try to find and click Agent tab
    console.log('📸 Step 4: Clicking Agent tab...');
    const clickedAgent = await page.evaluate(() => {
      const buttons = document.querySelectorAll('button');
      for (const btn of buttons) {
        const text = (btn.textContent || '').toLowerCase();
        if (text.includes('agent')) {
          btn.click();
          return true;
        }
      }
      return false;
    });

    await new Promise(r => setTimeout(r, 1500));

    if (clickedAgent) {
      console.log('   ✅ Agent tab clicked!\n');
    } else {
      console.log('   ⚠️ Agent tab not found, checking other areas...\n');
    }

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '04-agent-tab-clicked.png'), fullPage: true });

    // Step 5: Check AgentChat UI
    console.log('📸 Step 5: Checking AgentChat component...');
    const agentUI = await page.evaluate(() => {
      const bodyText = document.body.innerText.toLowerCase();
      return {
        hasCodeAnalysis: bodyText.includes('code analysis'),
        hasAgent: bodyText.includes('agent'),
        hasWorkflow: bodyText.includes('workflow'),
        hasIntent: bodyText.includes('intent'),
        hasComplexity: bodyText.includes('complexity'),
        hasClassify: bodyText.includes('classif'),
        textareaCount: document.querySelectorAll('textarea').length,
        inputCount: document.querySelectorAll('input[type="text"]').length,
      };
    });

    console.log('   AgentChat UI Elements:');
    Object.entries(agentUI).forEach(([k, v]) => {
      const icon = v ? '✅' : '❌';
      console.log(`     ${icon} ${k}: ${v}`);
    });
    console.log('');

    // Step 6: Try Smart Router page (another location with chat)
    console.log('📸 Step 6: Checking Smart Router page...');
    await page.goto(`${BASE_URL}/smart-router`, { waitUntil: 'networkidle2', timeout: 30000 });
    await new Promise(r => setTimeout(r, 2000));
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '05-smart-router.png'), fullPage: true });

    const smartRouterTabs = await page.evaluate(() => {
      const buttons = document.querySelectorAll('button');
      const found = [];
      for (const btn of buttons) {
        const text = (btn.textContent || '').toLowerCase();
        if (text.includes('agent') || text.includes('chat') || text.includes('parallel') || text.includes('discuss')) {
          found.push(btn.textContent?.trim());
          if (text.includes('agent')) {
            btn.style.border = '3px solid red';
          }
        }
      }
      return found;
    });
    console.log(`   Found tabs: ${smartRouterTabs.join(', ')}\n`);

    // Click Agent if found
    const clickedAgentSR = await page.evaluate(() => {
      const buttons = document.querySelectorAll('button');
      for (const btn of buttons) {
        if ((btn.textContent || '').toLowerCase().includes('agent')) {
          btn.click();
          return true;
        }
      }
      return false;
    });

    if (clickedAgentSR) {
      await new Promise(r => setTimeout(r, 1500));
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, '06-smart-router-agent.png'), fullPage: true });
      console.log('   ✅ Agent tab clicked on Smart Router page\n');
    }

    // Step 7: Final verification
    console.log('📸 Step 7: Final verification...');
    const finalCheck = await page.evaluate(() => {
      const text = document.body.innerText;
      return {
        hasAgent: text.toLowerCase().includes('agent'),
        hasCodeAnalysis: text.toLowerCase().includes('code analysis'),
        currentURL: window.location.href
      };
    });

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '07-final-state.png'), fullPage: true });

    // Summary
    console.log('\n═══════════════════════════════════════');
    console.log('        TEST SUMMARY');
    console.log('═══════════════════════════════════════');
    console.log(`Screenshots: ${SCREENSHOT_DIR}`);
    console.log(`Final URL: ${finalCheck.currentURL}`);
    console.log(`Agent visible: ${finalCheck.hasAgent}`);
    console.log(`Code Analysis visible: ${finalCheck.hasCodeAnalysis}`);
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

runVisualTest().then(() => {
  console.log('\n✅ Test completed');
}).catch(err => {
  console.error('Fatal:', err);
  process.exit(1);
});
