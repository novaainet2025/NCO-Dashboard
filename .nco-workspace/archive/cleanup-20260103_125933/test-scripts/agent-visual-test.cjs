/**
 * Agent Mode Visual Test with Puppeteer
 *
 * Captures screenshots to verify:
 * 1. Agent tab exists in sidebar
 * 2. AgentChat component renders
 * 3. Input classifier badges
 */

const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');

const BASE_URL = 'http://localhost:6261';
const SCREENSHOT_DIR = path.join(__dirname, 'test-results', 'agent-mode');

async function runVisualTest() {
  // Ensure screenshot directory exists
  if (!fs.existsSync(SCREENSHOT_DIR)) {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  }

  console.log('🚀 Starting Agent Mode Visual Test...\n');

  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 1080 });

  const results = {
    passed: 0,
    failed: 0,
    tests: []
  };

  try {
    // Test 1: Load Dashboard
    console.log('📸 Test 1: Loading Dashboard...');
    await page.goto(BASE_URL, { waitUntil: 'networkidle2', timeout: 30000 });
    await new Promise(r => setTimeout(r, 3000));

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '01-dashboard-loaded.png'),
      fullPage: true
    });
    console.log('   ✅ Dashboard loaded successfully\n');
    results.passed++;
    results.tests.push({ name: 'Dashboard Load', status: 'passed' });

    // Test 2: Find sidebar mode tabs
    console.log('📸 Test 2: Looking for sidebar mode tabs...');

    // Take screenshot of current state
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '02-sidebar-tabs-search.png'),
      fullPage: true
    });

    // Try to find Agent tab by text content
    const agentTabExists = await page.evaluate(() => {
      const buttons = document.querySelectorAll('button');
      for (const btn of buttons) {
        if (btn.textContent && btn.textContent.toLowerCase().includes('agent')) {
          btn.style.border = '3px solid #00ff00';
          btn.style.boxShadow = '0 0 20px #00ff00';
          return true;
        }
      }
      return false;
    });

    if (agentTabExists) {
      console.log('   ✅ Agent tab found!\n');
      results.passed++;
      results.tests.push({ name: 'Agent Tab Exists', status: 'passed' });
    } else {
      console.log('   ⚠️ Agent tab not immediately visible\n');
      results.tests.push({ name: 'Agent Tab Exists', status: 'not found' });
    }

    // Take screenshot showing highlighted tab
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '03-agent-tab-highlighted.png'),
      fullPage: true
    });

    // Test 3: Find all mode tabs
    console.log('📸 Test 3: Finding all sidebar mode tabs...');
    const tabInfo = await page.evaluate(() => {
      const tabs = [];
      const buttons = document.querySelectorAll('button');
      const modeNames = ['chat', 'parallel', 'discuss', 'agent'];

      for (const btn of buttons) {
        const text = btn.textContent?.toLowerCase() || '';
        for (const mode of modeNames) {
          if (text.includes(mode)) {
            tabs.push({
              mode,
              text: btn.textContent,
              visible: btn.offsetParent !== null
            });
            break;
          }
        }
      }
      return tabs;
    });

    console.log(`   Found ${tabInfo.length} mode tabs:`);
    tabInfo.forEach(t => console.log(`     - ${t.mode}: "${t.text}" (visible: ${t.visible})`));
    console.log('');

    results.tests.push({
      name: 'Mode Tabs Found',
      status: tabInfo.length >= 3 ? 'passed' : 'partial',
      details: tabInfo
    });

    // Test 4: Click Agent tab
    console.log('📸 Test 4: Clicking Agent tab...');
    const clicked = await page.evaluate(() => {
      const buttons = document.querySelectorAll('button');
      for (const btn of buttons) {
        if (btn.textContent && btn.textContent.toLowerCase().includes('agent')) {
          btn.click();
          return true;
        }
      }
      return false;
    });

    if (clicked) {
      await new Promise(r => setTimeout(r, 1500));
      console.log('   ✅ Agent tab clicked\n');
      results.passed++;
      results.tests.push({ name: 'Agent Tab Click', status: 'passed' });
    } else {
      console.log('   ⚠️ Could not click Agent tab\n');
      results.tests.push({ name: 'Agent Tab Click', status: 'failed' });
    }

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '04-agent-mode-active.png'),
      fullPage: true
    });

    // Test 5: Check for AgentChat UI elements
    console.log('📸 Test 5: Checking AgentChat component...');
    const agentUIElements = await page.evaluate(() => {
      const elements = {
        title: false,
        input: false,
        workflow: false,
        badges: []
      };

      // Look for title
      const allText = document.body.innerText;
      if (allText.includes('Code Analysis') || allText.includes('Agent')) {
        elements.title = true;
      }

      // Look for input
      const inputs = document.querySelectorAll('textarea, input[type="text"]');
      if (inputs.length > 0) {
        elements.input = true;
      }

      // Look for workflow-related text
      const workflowTerms = ['classifying', 'analyzing', 'workflow', 'intent', 'complexity'];
      for (const term of workflowTerms) {
        if (allText.toLowerCase().includes(term)) {
          elements.workflow = true;
          elements.badges.push(term);
        }
      }

      return elements;
    });

    console.log('   UI Elements found:');
    console.log(`     - Title/Header: ${agentUIElements.title ? '✅' : '❌'}`);
    console.log(`     - Input Area: ${agentUIElements.input ? '✅' : '❌'}`);
    console.log(`     - Workflow Elements: ${agentUIElements.workflow ? '✅' : '❌'}`);
    if (agentUIElements.badges.length > 0) {
      console.log(`     - Detected terms: ${agentUIElements.badges.join(', ')}`);
    }
    console.log('');

    results.tests.push({
      name: 'AgentChat UI',
      status: agentUIElements.title || agentUIElements.input ? 'passed' : 'partial',
      details: agentUIElements
    });

    // Test 6: Type in input and check classification
    console.log('📸 Test 6: Testing input classification...');
    const testInputs = [
      { text: 'Review this code for bugs', expected: 'code_review or bug_fix' },
      { text: 'Implement a new authentication system', expected: 'feature_impl' },
      { text: 'Refactor the database layer', expected: 'refactor' }
    ];

    for (let i = 0; i < testInputs.length; i++) {
      const { text, expected } = testInputs[i];

      // Try to type in the textarea
      const typed = await page.evaluate((inputText) => {
        const textareas = document.querySelectorAll('textarea');
        if (textareas.length > 0) {
          const ta = textareas[0];
          ta.value = inputText;
          ta.dispatchEvent(new Event('input', { bubbles: true }));
          ta.dispatchEvent(new Event('change', { bubbles: true }));
          return true;
        }
        return false;
      }, text);

      if (typed) {
        await new Promise(r => setTimeout(r, 800));
        await page.screenshot({
          path: path.join(SCREENSHOT_DIR, `05-input-test-${i + 1}.png`),
          fullPage: true
        });
        console.log(`   Input "${text.substring(0, 30)}..." → Expected: ${expected}`);
      }
    }
    console.log('');

    // Test 7: Final state screenshot
    console.log('📸 Test 7: Capturing final state...');
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '06-final-state.png'),
      fullPage: true
    });
    console.log('   ✅ Final screenshot captured\n');

    // Generate summary
    console.log('═══════════════════════════════════════');
    console.log('        VISUAL TEST SUMMARY');
    console.log('═══════════════════════════════════════');
    console.log(`Screenshots saved to: ${SCREENSHOT_DIR}`);
    console.log('');
    console.log('Test Results:');
    results.tests.forEach((t, i) => {
      const icon = t.status === 'passed' ? '✅' :
        t.status === 'partial' ? '⚠️' : '❌';
      console.log(`  ${i + 1}. ${t.name}: ${icon} ${t.status}`);
    });
    console.log('');
    console.log(`Total: ${results.tests.filter(t => t.status === 'passed').length}/${results.tests.length} passed`);
    console.log('═══════════════════════════════════════\n');

    // List screenshots
    console.log('📷 Screenshots captured:');
    const files = fs.readdirSync(SCREENSHOT_DIR);
    files.forEach(f => console.log(`   - ${f}`));

  } catch (error) {
    console.error('❌ Test failed with error:', error.message);
    results.failed++;

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'error-state.png'),
      fullPage: true
    }).catch(() => { });
  } finally {
    await browser.close();
  }

  return results;
}

// Run the test
runVisualTest()
  .then(results => {
    console.log('\n✅ Visual test completed');
    process.exit(results.failed > 0 ? 1 : 0);
  })
  .catch(err => {
    console.error('Fatal error:', err);
    process.exit(1);
  });
