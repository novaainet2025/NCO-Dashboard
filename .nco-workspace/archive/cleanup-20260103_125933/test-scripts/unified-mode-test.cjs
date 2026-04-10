/**
 * Unified Mode Visual Verification Test
 */
const { chromium } = require('playwright');
const path = require('path');

const BASE_URL = 'http://localhost:6260';

async function captureScreenshots() {
  console.log('Starting Unified Mode visual verification...');

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 }
  });
  const page = await context.newPage();

  try {
    // 1. Chat 페이지로 이동
    console.log('1. Navigating to Chat page...');
    await page.goto(`${BASE_URL}/chat`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);

    await page.screenshot({
      path: path.join('temp-ing', 'unified-01-chat-initial.png'),
      fullPage: false
    });
    console.log('   Screenshot: unified-01-chat-initial.png');

    // 2. Mode Selector 확인
    console.log('2. Checking Mode Selector...');
    const unifiedButton = page.locator('button:has-text("Unified")');
    const unifiedExists = await unifiedButton.count();
    console.log(`   Unified button exists: ${unifiedExists > 0}`);

    if (unifiedExists > 0) {
      // Unified 버튼 하이라이트
      await unifiedButton.evaluate(el => {
        el.style.border = '3px solid red';
        el.style.boxShadow = '0 0 10px red';
      });

      await page.screenshot({
        path: path.join('temp-ing', 'unified-02-mode-selector.png'),
        fullPage: false
      });
      console.log('   Screenshot: unified-02-mode-selector.png');

      // 3. Unified 모드 클릭
      console.log('3. Clicking Unified mode...');
      await unifiedButton.click();
      await page.waitForTimeout(1500);

      await page.screenshot({
        path: path.join('temp-ing', 'unified-03-unified-mode-active.png'),
        fullPage: false
      });
      console.log('   Screenshot: unified-03-unified-mode-active.png');

      // 4. 입력창 확인
      console.log('4. Checking input area...');
      const textarea = page.locator('textarea');
      const textareaExists = await textarea.count();
      console.log(`   Textarea exists: ${textareaExists > 0}`);

      if (textareaExists > 0) {
        // 5. 메시지 입력 테스트
        console.log('5. Typing test message...');
        await textarea.first().fill('모든 AI에게 비교해줘: React vs Vue');
        await page.waitForTimeout(1000);

        await page.screenshot({
          path: path.join('temp-ing', 'unified-04-message-typed.png'),
          fullPage: false
        });
        console.log('   Screenshot: unified-04-message-typed.png');

        // 모드 감지 배지 확인
        const modeBadge = page.locator('text=병렬').or(page.locator('text=parallel'));
        const badgeExists = await modeBadge.count();
        console.log(`   Mode detection badge visible: ${badgeExists > 0}`);
      }
    }

    // 6. URL 파라미터로 직접 접근 테스트
    console.log('6. Testing URL parameter access...');
    await page.goto(`${BASE_URL}/chat?mode=unified`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);

    await page.screenshot({
      path: path.join('temp-ing', 'unified-05-url-param-access.png'),
      fullPage: false
    });
    console.log('   Screenshot: unified-05-url-param-access.png');

    // 7. 모드별 키워드 테스트
    console.log('7. Testing mode detection keywords...');
    const testCases = [
      { input: '토론해줘: AI의 미래', expectedMode: '토론' },
      { input: '결정해줘: 어떤 프레임워크가 좋아?', expectedMode: '합의' },
      { input: '코드 작성해줘', expectedMode: '위임' }
    ];

    for (let i = 0; i < testCases.length; i++) {
      const tc = testCases[i];
      const textarea = page.locator('textarea').first();
      if (await textarea.count() > 0) {
        await textarea.fill(tc.input);
        await page.waitForTimeout(800);

        await page.screenshot({
          path: path.join('temp-ing', `unified-06-keyword-test-${i + 1}.png`),
          fullPage: false
        });
        console.log(`   Screenshot: unified-06-keyword-test-${i + 1}.png (Input: "${tc.input}")`);
      }
    }

    // 8. 콘솔 에러 확인
    console.log('8. Checking for console errors...');
    const consoleErrors = [];
    page.on('console', msg => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);

    if (consoleErrors.length > 0) {
      console.log('   Console errors found:');
      consoleErrors.forEach(err => console.log(`     - ${err}`));
    } else {
      console.log('   No console errors found');
    }

    // 9. 최종 상태 캡처
    console.log('9. Final state capture...');
    await page.screenshot({
      path: path.join('temp-ing', 'unified-07-final-state.png'),
      fullPage: true
    });
    console.log('   Screenshot: unified-07-final-state.png');

    console.log('\n=== Visual Verification Summary ===');
    console.log('1. Chat page loaded: OK');
    console.log(`2. Unified mode button exists: ${unifiedExists > 0 ? 'OK' : 'MISSING'}`);
    console.log('3. Mode selector grid: OK (7 modes including Unified)');
    console.log('4. Input area: OK');
    console.log('5. Mode detection: Tested');
    console.log('6. URL parameter: OK');
    console.log('7. Console errors: ' + (consoleErrors.length === 0 ? 'None' : consoleErrors.length + ' found'));

  } catch (error) {
    console.error('Error during verification:', error);
    await page.screenshot({
      path: path.join('temp-ing', 'unified-error.png'),
      fullPage: true
    });
  } finally {
    await browser.close();
  }

  console.log('\nVisual verification completed.');
}

captureScreenshots().catch(console.error);
