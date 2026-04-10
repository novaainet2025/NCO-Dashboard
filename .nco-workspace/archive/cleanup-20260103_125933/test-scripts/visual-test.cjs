const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1400, height: 900 });

  console.log('=== VISUAL TEST: ALL CHAT MODES ===\n');

  // Navigate to dashboard
  console.log('1. Navigating to dashboard...');
  await page.goto('http://localhost:6260/', { waitUntil: 'networkidle2', timeout: 30000 });
  await new Promise(r => setTimeout(r, 2000));
  await page.screenshot({ path: '/tmp/visual-0-dashboard.png' });

  // Find and click chat button in header
  console.log('2. Opening chat sidebar...');
  const chatOpened = await page.evaluate(() => {
    const header = document.querySelector('header');
    if (!header) return 'No header';
    const buttons = Array.from(header.querySelectorAll('button'));
    // Find button with chat/message icon (usually has SVG with specific path)
    for (const btn of buttons) {
      const svg = btn.querySelector('svg');
      if (svg && (btn.title?.toLowerCase().includes('chat') ||
                  btn.innerHTML.includes('M21 15a2') || // MessageSquare path
                  btn.innerHTML.includes('message'))) {
        btn.click();
        return 'chat-button';
      }
    }
    // Fallback: click 2nd to last button (before theme toggle)
    if (buttons.length >= 2) {
      buttons[buttons.length - 2].click();
      return 'fallback-button';
    }
    return 'no-button';
  });
  console.log('   Click result:', chatOpened);
  await new Promise(r => setTimeout(r, 1500));
  await page.screenshot({ path: '/tmp/visual-1-chat-open.png' });

  // Check if sidebar opened
  const hasSidebar = await page.evaluate(() => {
    return document.body.innerHTML.includes('NCO Chat') ||
           document.querySelector('[class*="nco-sidebar"]') !== null ||
           document.querySelector('[class*="fixed"][class*="right-0"]') !== null;
  });
  console.log('   Sidebar visible:', hasSidebar);

  if (!hasSidebar) {
    console.log('   Trying alternative method...');
    // Try keyboard shortcut
    await page.keyboard.down('Control');
    await page.keyboard.press('l');
    await page.keyboard.up('Control');
    await new Promise(r => setTimeout(r, 1000));
    await page.screenshot({ path: '/tmp/visual-1b-after-shortcut.png' });
  }

  // ============ TEST SINGLE MODE ============
  console.log('\n3. Testing SINGLE mode...');

  // Click Single tab
  await page.evaluate(() => {
    const buttons = document.querySelectorAll('button');
    for (const btn of buttons) {
      if (btn.textContent.trim() === 'Single') {
        btn.click();
        return true;
      }
    }
    return false;
  });
  await new Promise(r => setTimeout(r, 500));

  // Select gemini
  await page.evaluate(() => {
    const chips = document.querySelectorAll('button[class*="rounded-full"]');
    for (const chip of chips) {
      if (chip.textContent.includes('gemini')) {
        chip.click();
        return true;
      }
    }
    return false;
  });
  await new Promise(r => setTimeout(r, 300));

  // Type message
  const textarea = await page.$('textarea');
  if (textarea) {
    await textarea.click();
    await textarea.type('Hello from Single mode test', { delay: 20 });
    await new Promise(r => setTimeout(r, 200));

    // Click send button
    await page.evaluate(() => {
      const sendBtn = document.querySelector('button[class*="primary"]:has(svg)');
      if (sendBtn) sendBtn.click();
    });
    console.log('   Message sent');
  }

  // Wait for response
  console.log('   Waiting for response (15s)...');
  await new Promise(r => setTimeout(r, 15000));
  await page.screenshot({ path: '/tmp/visual-2-single-result.png' });

  // Check for response
  const singleResult = await page.evaluate(() => {
    const messages = document.querySelectorAll('[class*="rounded-lg"][class*="bg-muted"]');
    return { count: messages.length, hasResponse: messages.length > 0 };
  });
  console.log('   Single mode result:', singleResult);

  // ============ TEST PARALLEL MODE ============
  console.log('\n4. Testing PARALLEL mode...');

  // Clear messages
  await page.evaluate(() => {
    const clearBtn = document.querySelector('button:has(svg[class*="Trash"]), button[class*="destructive"]');
    if (clearBtn) clearBtn.click();
  });
  await new Promise(r => setTimeout(r, 500));

  // Click Parallel tab
  await page.evaluate(() => {
    const buttons = document.querySelectorAll('button');
    for (const btn of buttons) {
      if (btn.textContent.includes('Parallel')) {
        btn.click();
        return true;
      }
    }
    return false;
  });
  await new Promise(r => setTimeout(r, 500));

  // Select gemini and codex
  await page.evaluate(() => {
    const chips = document.querySelectorAll('button[class*="rounded-full"]');
    for (const chip of chips) {
      const text = chip.textContent;
      if (text.includes('gemini') || text.includes('codex')) {
        const isSelected = chip.classList.contains('bg-primary') || chip.innerHTML.includes('CheckCircle');
        if (!isSelected) chip.click();
      }
    }
  });
  await new Promise(r => setTimeout(r, 300));

  // Type and send
  const textarea2 = await page.$('textarea');
  if (textarea2) {
    await textarea2.click();
    await page.keyboard.down('Control');
    await page.keyboard.press('a');
    await page.keyboard.up('Control');
    await textarea2.type('What is 5 plus 3', { delay: 20 });

    await page.evaluate(() => {
      const sendBtn = document.querySelector('button[class*="primary"]:has(svg)');
      if (sendBtn) sendBtn.click();
    });
    console.log('   Message sent to 2 AIs');
  }

  // Wait for responses
  console.log('   Waiting for responses (20s)...');
  await new Promise(r => setTimeout(r, 20000));
  await page.screenshot({ path: '/tmp/visual-3-parallel-result.png' });

  const parallelResult = await page.evaluate(() => {
    const messages = document.querySelectorAll('[class*="rounded-lg"][class*="bg-muted"]');
    return { count: messages.length };
  });
  console.log('   Parallel mode result:', parallelResult);

  // ============ TEST BROADCAST MODE ============
  console.log('\n5. Testing BROADCAST mode...');

  // Clear
  await page.evaluate(() => {
    const clearBtn = document.querySelector('button:has(svg)');
    // Find clear button by looking for Trash icon
    const buttons = document.querySelectorAll('button');
    for (const btn of buttons) {
      if (btn.innerHTML.includes('Trash') || btn.textContent.includes('Clear')) {
        btn.click();
        return;
      }
    }
  });
  await new Promise(r => setTimeout(r, 500));

  // Click Broadcast tab
  await page.evaluate(() => {
    const buttons = document.querySelectorAll('button');
    for (const btn of buttons) {
      if (btn.textContent.includes('Broadcast')) {
        btn.click();
        return true;
      }
    }
    return false;
  });
  await new Promise(r => setTimeout(r, 500));

  // Type and send
  const textarea3 = await page.$('textarea');
  if (textarea3) {
    await textarea3.click();
    await page.keyboard.down('Control');
    await page.keyboard.press('a');
    await page.keyboard.up('Control');
    await textarea3.type('Name 3 colors', { delay: 20 });

    await page.evaluate(() => {
      const sendBtn = document.querySelector('button[class*="primary"]:has(svg)');
      if (sendBtn) sendBtn.click();
    });
    console.log('   Broadcast sent to ALL AIs');
  }

  // Wait for responses
  console.log('   Waiting for responses (30s)...');
  await new Promise(r => setTimeout(r, 30000));
  await page.screenshot({ path: '/tmp/visual-4-broadcast-result.png' });

  const broadcastResult = await page.evaluate(() => {
    const messages = document.querySelectorAll('[class*="rounded-lg"]');
    const content = document.body.innerText;
    return {
      messageCount: messages.length,
      hasBroadcast: content.includes('BROADCAST'),
      hasSupervisor: content.includes('Supervisor') || content.includes('SUPERVISOR')
    };
  });
  console.log('   Broadcast mode result:', broadcastResult);

  // ============ TEST DISCUSS MODE ============
  console.log('\n6. Testing DISCUSS mode...');

  // Clear
  await page.evaluate(() => {
    const buttons = document.querySelectorAll('button');
    for (const btn of buttons) {
      if (btn.innerHTML.includes('Trash') || btn.textContent.includes('Clear')) {
        btn.click();
        return;
      }
    }
  });
  await new Promise(r => setTimeout(r, 500));

  // Click Discuss tab
  await page.evaluate(() => {
    const buttons = document.querySelectorAll('button');
    for (const btn of buttons) {
      if (btn.textContent.includes('Discuss')) {
        btn.click();
        return true;
      }
    }
    return false;
  });
  await new Promise(r => setTimeout(r, 500));

  // Select 2 AIs
  await page.evaluate(() => {
    const chips = document.querySelectorAll('button[class*="rounded-full"]');
    let selected = 0;
    for (const chip of chips) {
      if (selected >= 2) break;
      const text = chip.textContent;
      if (text.includes('gemini') || text.includes('codex')) {
        chip.click();
        selected++;
      }
    }
  });
  await new Promise(r => setTimeout(r, 300));

  // Type topic and send
  const textarea4 = await page.$('textarea');
  if (textarea4) {
    await textarea4.click();
    await page.keyboard.down('Control');
    await page.keyboard.press('a');
    await page.keyboard.up('Control');
    await textarea4.type('Tabs or spaces for indentation', { delay: 20 });

    await page.evaluate(() => {
      const sendBtn = document.querySelector('button[class*="primary"]:has(svg)');
      if (sendBtn) sendBtn.click();
    });
    console.log('   Discussion topic sent');
  }

  // Wait for discussion
  console.log('   Waiting for discussion (25s)...');
  await new Promise(r => setTimeout(r, 25000));
  await page.screenshot({ path: '/tmp/visual-5-discuss-result.png' });

  const discussResult = await page.evaluate(() => {
    const messages = document.querySelectorAll('[class*="rounded-lg"]');
    const content = document.body.innerText;
    return {
      messageCount: messages.length,
      hasDiscussion: content.includes('Discussion') || content.includes('discussion'),
      hasTurns: content.includes('Turn')
    };
  });
  console.log('   Discuss mode result:', discussResult);

  // Final summary
  console.log('\n=== TEST SUMMARY ===');
  console.log('Single:', singleResult.hasResponse ? '✓ PASS' : '✗ FAIL');
  console.log('Parallel:', parallelResult.count >= 2 ? '✓ PASS' : '✗ FAIL');
  console.log('Broadcast:', broadcastResult.hasBroadcast ? '✓ PASS' : '✗ FAIL');
  console.log('Discuss:', discussResult.hasDiscussion ? '✓ PASS' : '✗ FAIL');
  console.log('\nScreenshots saved to /tmp/visual-*.png');

  await browser.close();
})().catch(e => {
  console.error('Test failed:', e.message);
  process.exit(1);
});
