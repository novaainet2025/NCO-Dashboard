const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1400, height: 900 });

  console.log('=== CHAT SIDEBAR VISUAL TEST v2 ===\n');

  // Navigate to dashboard
  console.log('1. Navigating to dashboard...');
  await page.goto('http://localhost:6260/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await new Promise(r => setTimeout(r, 3000));
  await page.screenshot({ path: '/tmp/chat-v2-1-dashboard.png' });

  // Open chat sidebar using aria-label
  console.log('2. Opening chat sidebar...');
  const chatOpened = await page.evaluate(() => {
    // Method 1: aria-label
    const chatBtn = document.querySelector('button[aria-label="Toggle AI Chat"]');
    if (chatBtn) {
      chatBtn.click();
      return 'aria-label';
    }
    // Method 2: title
    const btns = document.querySelectorAll('button[title*="Chat"]');
    if (btns.length > 0) {
      btns[0].click();
      return 'title';
    }
    // Method 3: MessageSquare icon
    const allBtns = document.querySelectorAll('header button');
    for (const btn of allBtns) {
      if (btn.innerHTML.includes('MessageSquare') || btn.innerHTML.includes('M21 15')) {
        btn.click();
        return 'icon-match';
      }
    }
    return 'not-found';
  });
  console.log('   Method:', chatOpened);
  await new Promise(r => setTimeout(r, 2000));
  await page.screenshot({ path: '/tmp/chat-v2-2-sidebar-open.png' });

  // Verify sidebar opened
  const sidebarCheck = await page.evaluate(() => {
    const sidebar = document.querySelector('.nco-sidebar-right');
    const hasChat = document.body.innerText.includes('NCO Chat');
    const hasAIMode = document.body.innerText.includes('AI 모드');
    return { sidebar: !!sidebar, hasChat, hasAIMode };
  });
  console.log('   Sidebar check:', sidebarCheck);

  if (!sidebarCheck.hasChat) {
    console.log('   ERROR: Chat sidebar not visible!');
    await browser.close();
    process.exit(1);
  }

  // ============ SINGLE MODE TEST ============
  console.log('\n3. Testing SINGLE mode...');

  // Click Single tab
  await page.evaluate(() => {
    document.querySelectorAll('button').forEach(btn => {
      if (btn.textContent.trim() === 'Single') btn.click();
    });
  });
  await new Promise(r => setTimeout(r, 500));

  // Select gemini
  await page.evaluate(() => {
    document.querySelectorAll('button').forEach(btn => {
      if (btn.textContent.includes('gemini') && btn.className.includes('rounded-full')) {
        btn.click();
      }
    });
  });
  await new Promise(r => setTimeout(r, 300));

  // Type message
  const textarea = await page.$('textarea');
  if (textarea) {
    await textarea.click();
    await textarea.type('체크포인트 기능이 제대로 작동하는지 확인해주세요', { delay: 10 });

    // Click send
    const sent = await page.evaluate(() => {
      const btns = document.querySelectorAll('button');
      for (const btn of btns) {
        if (btn.className.includes('bg-primary') && btn.querySelector('svg')) {
          btn.click();
          return true;
        }
      }
      return false;
    });
    console.log('   Message sent:', sent);
  }

  console.log('   Waiting for response (20s)...');
  await new Promise(r => setTimeout(r, 20000));
  await page.screenshot({ path: '/tmp/chat-v2-3-single.png' });

  const singleResult = await page.evaluate(() => {
    const msgs = document.querySelectorAll('[class*="rounded-lg"][class*="bg-muted"]');
    let responseText = '';
    msgs.forEach(m => {
      if (m.textContent.length > responseText.length) responseText = m.textContent;
    });
    return { count: msgs.length, hasResponse: msgs.length > 0, preview: responseText.substring(0, 100) };
  });
  console.log('   Result:', singleResult);

  // ============ PARALLEL MODE TEST ============
  console.log('\n4. Testing PARALLEL mode...');

  // Click Parallel
  await page.evaluate(() => {
    document.querySelectorAll('button').forEach(btn => {
      if (btn.textContent.includes('Parallel')) btn.click();
    });
  });
  await new Promise(r => setTimeout(r, 500));

  // Select gemini and codex
  await page.evaluate(() => {
    const chips = document.querySelectorAll('button[class*="rounded-full"]');
    let count = 0;
    chips.forEach(chip => {
      if (count < 2 && (chip.textContent.includes('gemini') || chip.textContent.includes('codex'))) {
        const isSelected = chip.className.includes('bg-primary');
        if (!isSelected) {
          chip.click();
          count++;
        }
      }
    });
  });
  await new Promise(r => setTimeout(r, 300));

  // Type and send
  const textarea2 = await page.$('textarea');
  if (textarea2) {
    await textarea2.click();
    await page.keyboard.down('Control');
    await page.keyboard.press('a');
    await page.keyboard.up('Control');
    await textarea2.type('체크포인트의 장점은 무엇인가요', { delay: 10 });

    await page.evaluate(() => {
      document.querySelectorAll('button').forEach(btn => {
        if (btn.className.includes('bg-primary') && btn.querySelector('svg')) {
          btn.click();
        }
      });
    });
    console.log('   Sent to 2 AIs');
  }

  console.log('   Waiting for responses (25s)...');
  await new Promise(r => setTimeout(r, 25000));
  await page.screenshot({ path: '/tmp/chat-v2-4-parallel.png' });

  const parallelResult = await page.evaluate(() => {
    const msgs = document.querySelectorAll('[class*="rounded-lg"][class*="bg-muted"]');
    const ais = new Set();
    msgs.forEach(m => {
      const aiLabel = m.querySelector('[class*="text-primary"]');
      if (aiLabel) ais.add(aiLabel.textContent);
    });
    return { messageCount: msgs.length, uniqueAIs: ais.size };
  });
  console.log('   Result:', parallelResult);

  // ============ BROADCAST MODE TEST ============
  console.log('\n5. Testing BROADCAST mode...');

  // Clear chat
  await page.evaluate(() => {
    document.querySelectorAll('button').forEach(btn => {
      if (btn.innerHTML.includes('Trash') || btn.textContent.includes('Clear')) {
        btn.click();
      }
    });
  });
  await new Promise(r => setTimeout(r, 500));

  // Click Broadcast
  await page.evaluate(() => {
    document.querySelectorAll('button').forEach(btn => {
      if (btn.textContent.includes('Broadcast')) btn.click();
    });
  });
  await new Promise(r => setTimeout(r, 500));

  // Type and send
  const textarea3 = await page.$('textarea');
  if (textarea3) {
    await textarea3.click();
    await page.keyboard.down('Control');
    await page.keyboard.press('a');
    await page.keyboard.up('Control');
    await textarea3.type('체크포인트 복구에 대해 의견을 알려주세요', { delay: 10 });

    await page.evaluate(() => {
      document.querySelectorAll('button').forEach(btn => {
        if (btn.className.includes('bg-primary') && btn.querySelector('svg')) {
          btn.click();
        }
      });
    });
    console.log('   Broadcast sent');
  }

  console.log('   Waiting for responses (35s)...');
  await new Promise(r => setTimeout(r, 35000));
  await page.screenshot({ path: '/tmp/chat-v2-5-broadcast.png' });

  const broadcastResult = await page.evaluate(() => {
    const content = document.body.innerText;
    return {
      hasBroadcast: content.includes('BROADCAST'),
      hasSupervisor: content.includes('Supervisor'),
      messageCount: document.querySelectorAll('[class*="rounded-lg"]').length
    };
  });
  console.log('   Result:', broadcastResult);

  // ============ DISCUSS MODE TEST ============
  console.log('\n6. Testing DISCUSS mode...');

  // Clear
  await page.evaluate(() => {
    document.querySelectorAll('button').forEach(btn => {
      if (btn.innerHTML.includes('Trash') || btn.textContent.includes('Clear')) {
        btn.click();
      }
    });
  });
  await new Promise(r => setTimeout(r, 500));

  // Click Discuss
  await page.evaluate(() => {
    document.querySelectorAll('button').forEach(btn => {
      if (btn.textContent.includes('Discuss')) btn.click();
    });
  });
  await new Promise(r => setTimeout(r, 500));

  // Select 2 AIs
  await page.evaluate(() => {
    let count = 0;
    document.querySelectorAll('button[class*="rounded-full"]').forEach(chip => {
      if (count < 2 && (chip.textContent.includes('gemini') || chip.textContent.includes('codex'))) {
        chip.click();
        count++;
      }
    });
  });
  await new Promise(r => setTimeout(r, 300));

  // Type topic
  const textarea4 = await page.$('textarea');
  if (textarea4) {
    await textarea4.click();
    await page.keyboard.down('Control');
    await page.keyboard.press('a');
    await page.keyboard.up('Control');
    await textarea4.type('체크포인트 자동 저장 주기에 대해 토론해주세요', { delay: 10 });

    await page.evaluate(() => {
      document.querySelectorAll('button').forEach(btn => {
        if (btn.className.includes('bg-primary') && btn.querySelector('svg')) {
          btn.click();
        }
      });
    });
    console.log('   Discussion started');
  }

  console.log('   Waiting for discussion (30s)...');
  await new Promise(r => setTimeout(r, 30000));
  await page.screenshot({ path: '/tmp/chat-v2-6-discuss.png' });

  const discussResult = await page.evaluate(() => {
    const content = document.body.innerText;
    return {
      hasDiscussion: content.includes('Discussion') || content.includes('discussion'),
      hasTurns: content.includes('Turn'),
      messageCount: document.querySelectorAll('[class*="rounded-lg"]').length
    };
  });
  console.log('   Result:', discussResult);

  // ============ FINAL SUMMARY ============
  console.log('\n=== FINAL SUMMARY ===');
  console.log('Single Mode:', singleResult.hasResponse ? '✓ PASS' : '✗ FAIL');
  console.log('Parallel Mode:', parallelResult.messageCount >= 2 ? '✓ PASS' : '✗ FAIL');
  console.log('Broadcast Mode:', broadcastResult.hasBroadcast ? '✓ PASS' : '✗ FAIL');
  console.log('Discuss Mode:', discussResult.hasDiscussion ? '✓ PASS' : '✗ FAIL');
  console.log('\nScreenshots: /tmp/chat-v2-*.png');

  await browser.close();
})().catch(e => {
  console.error('Test failed:', e.message);
  process.exit(1);
});
