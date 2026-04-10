
import { chromium } from 'playwright';

async function debugUI() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  console.log('[Step 1] Navigating to Web Downloader...');
  await page.goto('http://localhost:6260/web-downloader', { waitUntil: 'networkidle' });
  await page.waitForTimeout(5000);
  
  await page.screenshot({ path: 'debug_initial.png' });

  // 태스크 찾기 (Next.js 프리뷰 버튼)
  const previewBtn = page.locator('button:has-text("Next.js 프리뷰")').first();
  if (await previewBtn.isVisible()) {
    console.log('[Step 2] Entering Clone Preview...');
    await previewBtn.click();
    await page.waitForTimeout(5000);
    await page.screenshot({ path: 'debug_preview.png' });

    // 1. 파일 목록 확인
    console.log('[Step 3] Checking File List...');
    const fileItems = page.locator('button span.truncate');
    const count = await fileItems.count();
    console.log(`Found ${count} file items.`);
    
    for (let i = 0; i < Math.min(count, 10); i++) {
      const text = await fileItems.nth(i).innerText();
      console.log(`File ${i}: "${text}"`);
    }

    // 2. 빌드 버튼 클릭
    console.log('[Step 4] Clicking Build Button...');
    const buildBtn = page.locator('button:has-text("Build & Preview")');
    if (await buildBtn.isVisible()) {
      await buildBtn.click();
      console.log('Build button clicked.');
      
      // 로그 대기
      await page.waitForTimeout(5000);
      
      // 터미널 로그 확인 (VibeTerminal)
      const terminalLogs = await page.locator('.font-mono.text-sm div').allInnerTexts();
      console.log('[Step 5] Build Logs:');
      console.log(terminalLogs.join('\n'));
    } else {
      console.error('Build button not found!');
    }

  } else {
    console.error('Next.js Preview button not found. Is the task migrated?');
    // 태스크 상태 확인
    const tasks = await page.locator('.bg-card').allInnerTexts();
    console.log('Visible tasks:', tasks.slice(0, 1));
  }

  await browser.close();
}

debugUI();
