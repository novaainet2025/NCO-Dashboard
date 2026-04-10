const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1400, height: 900 });

  console.log('=== CHECKPOINT CHAT TEST ===\n');

  // Navigate to checkpoints page
  console.log('1. Navigating to checkpoints page...');
  await page.goto('http://localhost:6260/checkpoints', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await new Promise(r => setTimeout(r, 3000));
  await page.screenshot({ path: '/tmp/cp-1-page.png' });
  console.log('   Screenshot: /tmp/cp-1-page.png');

  // Open chat sidebar
  console.log('2. Opening chat sidebar...');
  const opened = await page.evaluate(() => {
    // Try clicking chat button in header
    const header = document.querySelector('header');
    if (header) {
      const buttons = header.querySelectorAll('button');
      for (const btn of buttons) {
        // Look for chat icon button
        if (btn.querySelector('svg')) {
          const paths = btn.querySelectorAll('path');
          for (const path of paths) {
            const d = path.getAttribute('d');
            if (d && d.includes('M21')) {  // MessageSquare icon path
              btn.click();
              return 'clicked-chat';
            }
          }
        }
      }
      // Fallback: try 2nd to last button
      if (buttons.length >= 2) {
        buttons[buttons.length - 2].click();
        return 'clicked-fallback';
      }
    }
    return 'not-found';
  });
  console.log('   Result:', opened);
  await new Promise(r => setTimeout(r, 2000));
  await page.screenshot({ path: '/tmp/cp-2-chat-open.png' });

  // Verify chat opened
  const chatVisible = await page.evaluate(() => {
    const text = document.body.innerText;
    return text.includes('NCO Chat') || text.includes('AI 모드') || text.includes('Single');
  });
  console.log('   Chat visible:', chatVisible);

  if (!chatVisible) {
    console.log('   Chat not visible, taking debug screenshot');
    await page.screenshot({ path: '/tmp/cp-debug.png', fullPage: true });

    // Try keyboard shortcut
    await page.keyboard.down('Control');
    await page.keyboard.press('l');
    await page.keyboard.up('Control');
    await new Promise(r => setTimeout(r, 1500));
    await page.screenshot({ path: '/tmp/cp-2b-shortcut.png' });
  }

  // ============ SINGLE MODE TEST ============
  console.log('\n3. Testing SINGLE mode with checkpoint topic...');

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
      if (btn.textContent.includes('gemini') && btn.classList.contains('rounded-full')) {
        btn.click();
      }
    });
  });
  await new Promise(r => setTimeout(r, 300));

  // Type checkpoint-related message
  const textarea = await page.$('textarea');
  if (textarea) {
    await textarea.click();
    await textarea.type('체크포인트 기능이 제대로 작동하는지 확인해주세요. 불편한 점이 있다면 알려주세요.', { delay: 15 });
    await new Promise(r => setTimeout(r, 200));

    // Send
    await page.evaluate(() => {
      const btns = document.querySelectorAll('button');
      for (const btn of btns) {
        if (btn.classList.contains('bg-primary') && btn.querySelector('svg')) {
          btn.click();
          return true;
        }
      }
      // Fallback: find send button
      for (const btn of btns) {
        const svg = btn.querySelector('svg');
        if (svg && btn.innerHTML.includes('Send')) {
          btn.click();
          return true;
        }
      }
      return false;
    });
    console.log('   Message sent');
  } else {
    console.log('   ERROR: Textarea not found');
  }

  // Wait for response
  console.log('   Waiting for response (20s)...');
  await new Promise(r => setTimeout(r, 20000));
  await page.screenshot({ path: '/tmp/cp-3-single-result.png' });

  // Check result
  const singleResult = await page.evaluate(() => {
    const msgs = document.querySelectorAll('[class*="rounded-lg"][class*="bg-muted"]');
    let hasResponse = false;
    msgs.forEach(msg => {
      if (msg.textContent.length > 10) hasResponse = true;
    });
    return { count: msgs.length, hasResponse };
  });
  console.log('   Single result:', singleResult);

  // ============ PARALLEL MODE TEST ============
  console.log('\n4. Testing PARALLEL mode with checkpoint topic...');

  // Click Parallel tab
  await page.evaluate(() => {
    document.querySelectorAll('button').forEach(btn => {
      if (btn.textContent.includes('Parallel')) btn.click();
    });
  });
  await new Promise(r => setTimeout(r, 500));

  // Select gemini and codex
  await page.evaluate(() => {
    const chips = document.querySelectorAll('button[class*="rounded-full"]');
    chips.forEach(chip => {
      if (chip.textContent.includes('gemini') || chip.textContent.includes('codex')) {
        chip.click();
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
    await textarea2.type('체크포인트 시스템의 장단점을 분석해주세요', { delay: 15 });

    await page.evaluate(() => {
      document.querySelectorAll('button').forEach(btn => {
        if (btn.classList.contains('bg-primary') && btn.querySelector('svg')) {
          btn.click();
        }
      });
    });
    console.log('   Sent to 2 AIs');
  }

  console.log('   Waiting for responses (25s)...');
  await new Promise(r => setTimeout(r, 25000));
  await page.screenshot({ path: '/tmp/cp-4-parallel-result.png' });

  const parallelResult = await page.evaluate(() => {
    const msgs = document.querySelectorAll('[class*="rounded-lg"][class*="bg-muted"]');
    return { count: msgs.length };
  });
  console.log('   Parallel result:', parallelResult);

  // ============ BROADCAST MODE TEST ============
  console.log('\n5. Testing BROADCAST mode...');

  // Clear chat
  await page.evaluate(() => {
    document.querySelectorAll('button').forEach(btn => {
      if (btn.textContent.includes('Clear')) btn.click();
    });
  });
  await new Promise(r => setTimeout(r, 500));

  // Click Broadcast tab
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
    await textarea3.type('체크포인트 복구 기능에 대한 의견을 알려주세요', { delay: 15 });

    await page.evaluate(() => {
      document.querySelectorAll('button').forEach(btn => {
        if (btn.classList.contains('bg-primary') && btn.querySelector('svg')) {
          btn.click();
        }
      });
    });
    console.log('   Broadcast sent to ALL AIs');
  }

  console.log('   Waiting for responses (35s)...');
  await new Promise(r => setTimeout(r, 35000));
  await page.screenshot({ path: '/tmp/cp-5-broadcast-result.png' });

  const broadcastResult = await page.evaluate(() => {
    const content = document.body.innerText;
    return {
      hasBroadcast: content.includes('BROADCAST'),
      hasSupervisor: content.includes('Supervisor')
    };
  });
  console.log('   Broadcast result:', broadcastResult);

  // ============ DISCUSS MODE TEST ============
  console.log('\n6. Testing DISCUSS mode...');

  // Clear
  await page.evaluate(() => {
    document.querySelectorAll('button').forEach(btn => {
      if (btn.textContent.includes('Clear')) btn.click();
    });
  });
  await new Promise(r => setTimeout(r, 500));

  // Click Discuss tab
  await page.evaluate(() => {
    document.querySelectorAll('button').forEach(btn => {
      if (btn.textContent.includes('Discuss')) btn.click();
    });
  });
  await new Promise(r => setTimeout(r, 500));

  // Select 2 AIs
  await page.evaluate(() => {
    let selected = 0;
    document.querySelectorAll('button[class*="rounded-full"]').forEach(chip => {
      if (selected < 2 && (chip.textContent.includes('gemini') || chip.textContent.includes('codex'))) {
        chip.click();
        selected++;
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
    await textarea4.type('체크포인트 자동 저장 주기는 어떻게 설정하는게 좋을까요', { delay: 15 });

    await page.evaluate(() => {
      document.querySelectorAll('button').forEach(btn => {
        if (btn.classList.contains('bg-primary') && btn.querySelector('svg')) {
          btn.click();
        }
      });
    });
    console.log('   Discussion topic sent');
  }

  console.log('   Waiting for discussion (30s)...');
  await new Promise(r => setTimeout(r, 30000));
  await page.screenshot({ path: '/tmp/cp-6-discuss-result.png' });

  const discussResult = await page.evaluate(() => {
    const content = document.body.innerText;
    return {
      hasDiscussion: content.includes('Discussion') || content.includes('discussion'),
      hasTurns: content.includes('Turn')
    };
  });
  console.log('   Discuss result:', discussResult);

  // Final Summary
  console.log('\n=== TEST SUMMARY ===');
  console.log('Single Mode:', singleResult.hasResponse ? '✓ PASS' : '✗ FAIL', `(${singleResult.count} messages)`);
  console.log('Parallel Mode:', parallelResult.count >= 2 ? '✓ PASS' : '✗ FAIL', `(${parallelResult.count} messages)`);
  console.log('Broadcast Mode:', broadcastResult.hasBroadcast ? '✓ PASS' : '✗ FAIL');
  console.log('Discuss Mode:', discussResult.hasDiscussion ? '✓ PASS' : '✗ FAIL');

  console.log('\nScreenshots saved to /tmp/cp-*.png');

  await browser.close();
})().catch(e => {
  console.error('Test failed:', e.message);
  process.exit(1);
});
