/**
 * Agent Mode Visual Test v3 - SmartRouter Page with ChatSidebarV2
 */

const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');

const BASE_URL = 'http://localhost:6260';
const SCREENSHOT_DIR = path.join(__dirname, 'test-results', 'agent-mode-v3');

async function runVisualTest() {
  if (!fs.existsSync(SCREENSHOT_DIR)) {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  }

  console.log('🚀 Agent Mode Visual Test v3 - SmartRouter\n');

  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 1080 });

  try {
    // Step 1: Go directly to SmartRouter page
    console.log('📸 Step 1: Loading SmartRouter page...');
    await page.goto(`${BASE_URL}/smart-router`, { waitUntil: 'networkidle2', timeout: 30000 });
    await new Promise(r => setTimeout(r, 3000));
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '01-smart-router-page.png'), fullPage: true });
    console.log('   ✅ SmartRouter page loaded\n');

    // Step 2: Check for AI Agent button and ChatSidebarV2
    console.log('📸 Step 2: Looking for AI Agent sidebar...');
    const hasChatSidebar = await page.evaluate(() => {
      const bodyText = document.body.innerText;
      const hasAgentButton = bodyText.toLowerCase().includes('ai agent');
      const hasCodeAgent = bodyText.toLowerCase().includes('code agent');

      // Look for sidebar elements
      const buttons = document.querySelectorAll('button');
      let foundAgentButton = null;
      for (const btn of buttons) {
        const text = (btn.textContent || '').toLowerCase();
        if (text.includes('ai agent') || text.includes('code agent')) {
          foundAgentButton = btn;
          btn.style.border = '3px solid #00ff00';
          break;
        }
      }

      return {
        hasAgentButton,
        hasCodeAgent,
        foundButton: !!foundAgentButton
      };
    });

    console.log('   AI Agent button:', hasChatSidebar.hasAgentButton ? '✅' : '❌');
    console.log('   Code Agent text:', hasChatSidebar.hasCodeAgent ? '✅' : '❌');
    console.log('');

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '02-agent-button-check.png'), fullPage: true });

    // Step 3: Look for sidebar mode tabs (Chat, Parallel, Discuss, Agent)
    console.log('📸 Step 3: Looking for sidebar mode tabs...');
    const sidebarTabs = await page.evaluate(() => {
      const tabNames = ['chat', 'parallel', 'discuss', 'agent'];
      const found = [];
      const buttons = document.querySelectorAll('button');

      for (const btn of buttons) {
        const text = (btn.textContent || '').toLowerCase().trim();
        for (const tab of tabNames) {
          if (text === tab || text.includes(tab)) {
            found.push({ name: tab, text: btn.textContent?.trim() });
            btn.style.border = '3px solid #ff0000';
            btn.style.background = 'rgba(255,0,0,0.2)';
          }
        }
      }

      return found;
    });

    console.log(`   Found ${sidebarTabs.length} mode tabs:`);
    sidebarTabs.forEach(t => console.log(`     - ${t.name}: "${t.text}"`));
    console.log('');

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '03-mode-tabs.png'), fullPage: true });

    // Step 4: Click Agent tab if found
    console.log('📸 Step 4: Clicking Agent tab...');
    const clickedAgent = await page.evaluate(() => {
      const buttons = document.querySelectorAll('button');
      for (const btn of buttons) {
        const text = (btn.textContent || '').toLowerCase().trim();
        if (text === 'agent' || (text.includes('agent') && !text.includes('ai agent'))) {
          btn.click();
          return { clicked: true, text: btn.textContent };
        }
      }
      return { clicked: false };
    });

    if (clickedAgent.clicked) {
      await new Promise(r => setTimeout(r, 1500));
      console.log(`   ✅ Clicked: "${clickedAgent.text}"\n`);
    } else {
      console.log('   ⚠️ Agent tab not found\n');
    }

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '04-agent-tab-clicked.png'), fullPage: true });

    // Step 5: Check for AgentChat UI elements
    console.log('📸 Step 5: Checking AgentChat component...');
    const agentUI = await page.evaluate(() => {
      const bodyText = document.body.innerText.toLowerCase();
      return {
        hasCodeAnalysis: bodyText.includes('code analysis'),
        hasClassifying: bodyText.includes('classif'),
        hasIntent: bodyText.includes('intent'),
        hasComplexity: bodyText.includes('complexity'),
        hasWorkflow: bodyText.includes('workflow'),
        hasApproval: bodyText.includes('approv'),
        textareaCount: document.querySelectorAll('textarea').length,
      };
    });

    console.log('   AgentChat UI Elements:');
    Object.entries(agentUI).forEach(([k, v]) => {
      const icon = v ? '✅' : '❌';
      console.log(`     ${icon} ${k}: ${v}`);
    });
    console.log('');

    // Step 6: Test input if textarea found
    if (agentUI.textareaCount > 0) {
      console.log('📸 Step 6: Testing input classification...');

      const testInputs = [
        'Review this code for bugs and security issues',
        'Implement a new user authentication feature',
        'Refactor the database connection pooling'
      ];

      for (let i = 0; i < testInputs.length; i++) {
        await page.evaluate((text) => {
          const textareas = document.querySelectorAll('textarea');
          if (textareas.length > 0) {
            const ta = textareas[textareas.length - 1]; // Get the last textarea (likely in sidebar)
            ta.value = text;
            ta.dispatchEvent(new Event('input', { bubbles: true }));
            ta.dispatchEvent(new Event('change', { bubbles: true }));
          }
        }, testInputs[i]);

        await new Promise(r => setTimeout(r, 600));
        await page.screenshot({
          path: path.join(SCREENSHOT_DIR, `05-input-test-${i + 1}.png`),
          fullPage: true
        });
        console.log(`   Input ${i + 1}: "${testInputs[i].substring(0, 40)}..."`);
      }
      console.log('');
    }

    // Step 7: Final screenshot
    console.log('📸 Step 7: Final state...');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '06-final-state.png'), fullPage: true });

    // Summary
    console.log('\n═══════════════════════════════════════════════');
    console.log('           VISUAL TEST SUMMARY');
    console.log('═══════════════════════════════════════════════');
    console.log(`Screenshots: ${SCREENSHOT_DIR}`);
    console.log('');
    console.log('Results:');
    console.log(`  - AI Agent sidebar: ${hasChatSidebar.hasAgentButton || hasChatSidebar.hasCodeAgent ? '✅' : '❌'}`);
    console.log(`  - Mode tabs found: ${sidebarTabs.length}/4`);
    console.log(`  - Agent tab clicked: ${clickedAgent.clicked ? '✅' : '❌'}`);
    console.log(`  - AgentChat UI: ${agentUI.hasCodeAnalysis || agentUI.hasIntent ? '✅' : '⚠️'}`);
    console.log(`  - Input textarea: ${agentUI.textareaCount > 0 ? '✅' : '❌'}`);
    console.log('═══════════════════════════════════════════════\n');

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
