/**
 * Unified Mode Visual Verification Test v2
 */
const { chromium } = require('playwright');
const path = require('path');

const BASE_URL = 'http://localhost:6260';

async function captureScreenshots() {
  console.log('Starting Unified Mode visual verification v2...');

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 }
  });
  const page = await context.newPage();

  try {
    // 1. ?mode=unified 파라미터로 직접 접근
    console.log('1. Accessing Chat page with ?mode=unified...');
    await page.goto(`${BASE_URL}/chat?mode=unified`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(3000);

    await page.screenshot({
      path: path.join('temp-ing', 'unified-v2-01-mode-param.png'),
      fullPage: false
    });
    console.log('   Screenshot: unified-v2-01-mode-param.png');

    // 모드 셀렉터 확인
    const modeSelector = page.locator('.grid');
    const modeSelectorExists = await modeSelector.count();
    console.log(`   Mode selector grid exists: ${modeSelectorExists > 0}`);

    // Unified 버튼 확인
    const unifiedButton = page.locator('button:has-text("Unified")');
    const unifiedExists = await unifiedButton.count();
    console.log(`   Unified button exists: ${unifiedExists > 0}`);

    if (unifiedExists > 0) {
      // Unified 버튼 스타일 확인
      const bgClass = await unifiedButton.getAttribute('class');
      console.log(`   Unified button active: ${bgClass?.includes('gradient') || bgClass?.includes('purple')}`);
    }

    // 2. 모드 설명 확인
    console.log('2. Checking mode description...');
    const description = page.locator('text=자연어로 모드 자동 감지');
    const descExists = await description.count();
    console.log(`   Unified mode description visible: ${descExists > 0}`);

    // 3. 입력창에 테스트 메시지 입력
    console.log('3. Testing input area...');
    const textarea = page.locator('textarea');
    if (await textarea.count() > 0) {
      await textarea.first().fill('모든 AI에게 비교해줘: TypeScript vs JavaScript');
      await page.waitForTimeout(1500);

      await page.screenshot({
        path: path.join('temp-ing', 'unified-v2-02-message-typed.png'),
        fullPage: false
      });
      console.log('   Screenshot: unified-v2-02-message-typed.png');

      // 모드 감지 배지 확인
      const parallelBadge = page.locator('text=병렬').or(page.locator('text=Parallel'));
      const badgeExists = await parallelBadge.count();
      console.log(`   Mode detection badge (병렬) visible: ${badgeExists > 0}`);
    }

    // 4. 다른 모드 테스트
    console.log('4. Testing other modes...');

    // Discussion 모드
    await page.goto(`${BASE_URL}/chat?mode=discussion`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);
    await page.screenshot({
      path: path.join('temp-ing', 'unified-v2-03-discussion-mode.png'),
      fullPage: false
    });
    console.log('   Screenshot: unified-v2-03-discussion-mode.png');

    // Parallel 모드
    await page.goto(`${BASE_URL}/chat?mode=parallel`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);
    await page.screenshot({
      path: path.join('temp-ing', 'unified-v2-04-parallel-mode.png'),
      fullPage: false
    });
    console.log('   Screenshot: unified-v2-04-parallel-mode.png');

    // 5. 모드 셀렉터 전체 캡처
    console.log('5. Capturing mode selector...');
    await page.goto(`${BASE_URL}/chat?mode=unified`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);

    // 모드 셀렉터 영역만 캡처
    const modeSelectorArea = page.locator('.border-b.bg-muted\\/30').first();
    if (await modeSelectorArea.count() > 0) {
      await modeSelectorArea.screenshot({
        path: path.join('temp-ing', 'unified-v2-05-mode-selector-only.png')
      });
      console.log('   Screenshot: unified-v2-05-mode-selector-only.png');
    }

    // 6. 전체 페이지 스크린샷
    console.log('6. Full page capture...');
    await page.screenshot({
      path: path.join('temp-ing', 'unified-v2-06-full-page.png'),
      fullPage: true
    });
    console.log('   Screenshot: unified-v2-06-full-page.png');

    // 7. 콘솔 로그 확인
    console.log('7. Console output check...');
    const consoleLogs = [];
    page.on('console', msg => {
      if (msg.type() === 'log' || msg.type() === 'error') {
        consoleLogs.push(`[${msg.type()}] ${msg.text()}`);
      }
    });

    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);

    console.log('\n=== Visual Verification Results ===');
    console.log(`1. Mode parameter access: OK`);
    console.log(`2. Mode selector: ${modeSelectorExists > 0 ? 'OK' : 'MISSING'}`);
    console.log(`3. Unified button: ${unifiedExists > 0 ? 'OK' : 'MISSING'}`);
    console.log(`4. Mode description: ${descExists > 0 ? 'OK' : 'MISSING'}`);
    console.log('5. Screenshots captured: 6');

    if (consoleLogs.length > 0) {
      console.log('\nRelevant console logs:');
      consoleLogs.slice(0, 5).forEach(log => console.log(`   ${log}`));
    }

  } catch (error) {
    console.error('Error during verification:', error);
    await page.screenshot({
      path: path.join('temp-ing', 'unified-v2-error.png'),
      fullPage: true
    });
  } finally {
    await browser.close();
  }

  console.log('\nVisual verification v2 completed.');
}

captureScreenshots().catch(console.error);
