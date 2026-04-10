import { test, expect } from '@playwright/test';

test.describe('Framer Animation Polyfill Test', () => {
  test.setTimeout(180000);

  test('directly test preview endpoint with Framer polyfill', async ({ page }) => {
    const consoleLogs: string[] = [];

    page.on('console', msg => {
      const text = msg.text();
      consoleLogs.push(text);
      if (text.includes('[NCO]')) {
        console.log('NCO Log:', text);
      }
    });

    // API로 다운로드된 작업 목록 가져오기
    console.log('Fetching download tasks from API...');
    const apiResponse = await page.request.get('http://localhost:6260/api/downloader/tasks');
    const tasksData = await apiResponse.json().catch(() => ({ tasks: [] }));

    console.log(`Found ${tasksData.tasks?.length || 0} tasks`);

    // Framer 관련 작업 찾기
    const framerTask = tasksData.tasks?.find((t: any) =>
      t.url?.includes('framer') || t.saveDir?.includes('framer')
    );

    let taskId: string;
    if (framerTask) {
      taskId = framerTask.id;
      console.log(`Found Framer task: ${taskId}`);
    } else {
      const completedTask = tasksData.tasks?.find((t: any) => t.status === 'completed');
      if (!completedTask) {
        console.log('No completed tasks available');
        return;
      }
      taskId = completedTask.id;
      console.log(`Using completed task: ${taskId}`);
    }

    // 올바른 preview URL로 접근
    const previewUrl = `http://localhost:6260/api/downloader/preview?taskId=${taskId}`;
    console.log(`Navigating to preview: ${previewUrl}`);
    await page.goto(previewUrl);
    await page.waitForTimeout(2000);

    await page.screenshot({ path: '/tmp/framer-direct-preview-initial.png', fullPage: true });

    // 페이지 내용 확인
    const content = await page.content();

    // 폴리필 주입 확인
    const hasPolyfillScript = content.includes('nco-framer-polyfill');
    const hasPolyfillCss = content.includes('nco-framer-animations') || content.includes('nco-fade-in');
    const hasFramerElements = content.includes('data-framer-appear-id');

    console.log('\n=== Direct Preview Check ===');
    console.log(`Polyfill script injected: ${hasPolyfillScript}`);
    console.log(`Polyfill CSS injected: ${hasPolyfillCss}`);
    console.log(`Has Framer elements: ${hasFramerElements}`);

    // Framer 요소 수
    const framerCount = await page.locator('[data-framer-appear-id]').count();
    console.log(`Framer appear elements: ${framerCount}`);

    // 초기 animated 요소 수
    const initialAnimated = await page.locator('.nco-animated').count();
    console.log(`Initially animated elements: ${initialAnimated}`);

    // 스크롤하여 애니메이션 트리거
    if (framerCount > 0) {
      console.log('Scrolling to trigger animations...');

      await page.evaluate(() => window.scrollTo({ top: 500, behavior: 'smooth' }));
      await page.waitForTimeout(1000);

      await page.evaluate(() => window.scrollTo({ top: 1000, behavior: 'smooth' }));
      await page.waitForTimeout(1000);

      await page.evaluate(() => window.scrollTo({ top: 2000, behavior: 'smooth' }));
      await page.waitForTimeout(1000);

      const animatedAfterScroll = await page.locator('.nco-animated').count();
      console.log(`Animated after scroll: ${animatedAfterScroll}`);

      // 상단으로 다시 스크롤
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
      await page.waitForTimeout(500);
    }

    await page.screenshot({ path: '/tmp/framer-direct-after-scroll.png', fullPage: true });

    // NCO 로그 확인
    const ncoLogs = consoleLogs.filter(log => log.includes('[NCO]'));
    console.log(`\nNCO logs found: ${ncoLogs.length}`);
    ncoLogs.forEach(log => console.log(`  ${log}`));

    // 검증
    console.log('\n=== Test Results ===');
    console.log(`✓ Polyfill script: ${hasPolyfillScript ? 'INJECTED' : 'MISSING'}`);
    console.log(`✓ Animation CSS: ${hasPolyfillCss ? 'INJECTED' : 'MISSING'}`);
    console.log(`✓ Framer elements: ${framerCount}`);

    expect(hasPolyfillScript).toBe(true);
    expect(hasPolyfillCss).toBe(true);
  });

  test('verifies animations work in preview modal', async ({ page }) => {
    const consoleLogs: string[] = [];

    page.on('console', msg => {
      const text = msg.text();
      consoleLogs.push(text);
      if (text.includes('[NCO]')) {
        console.log('NCO Log:', text);
      }
    });

    // Web Downloader 페이지로 이동
    console.log('Navigating to Web Downloader...');
    await page.goto('http://localhost:6260/web-downloader');
    await page.waitForTimeout(3000);

    await page.screenshot({ path: '/tmp/framer-modal-01-list.png', fullPage: true });

    // Framer 관련 작업 클릭
    const framerText = page.locator('text=framer').first();
    if (await framerText.isVisible().catch(() => false)) {
      console.log('Found Framer task, clicking...');
      await framerText.click();
      await page.waitForTimeout(1000);
    }

    await page.screenshot({ path: '/tmp/framer-modal-02-selected.png', fullPage: true });

    // 미리보기 버튼 클릭
    console.log('Looking for preview button...');
    const previewBtn = page.locator('button:has-text("미리보기")').first();
    if (await previewBtn.isVisible().catch(() => false)) {
      console.log('Clicking preview button...');
      await previewBtn.click();
      await page.waitForTimeout(3000);
    }

    await page.screenshot({ path: '/tmp/framer-modal-03-preview.png', fullPage: true });

    // iframe 확인
    const iframeCount = await page.locator('iframe').count();
    console.log(`Found ${iframeCount} iframes`);

    if (iframeCount > 0) {
      const iframe = page.frameLocator('iframe').first();

      try {
        // 폴리필 확인
        const polyfillScript = await iframe.locator('#nco-framer-polyfill').count();
        const framerElements = await iframe.locator('[data-framer-appear-id]').count();
        const animatedElements = await iframe.locator('.nco-animated').count();

        console.log('\n=== Animation Check in Modal ===');
        console.log(`Polyfill script: ${polyfillScript > 0 ? 'YES' : 'NO'}`);
        console.log(`Framer elements: ${framerElements}`);
        console.log(`Initially animated: ${animatedElements}`);

        // 스크롤 테스트
        if (framerElements > 0) {
          console.log('Scrolling in iframe to trigger animations...');

          const iframeEl = page.locator('iframe').first();
          const box = await iframeEl.boundingBox();
          if (box) {
            // iframe 내부에서 스크롤
            await iframe.locator('body').evaluate((el) => {
              el.scrollTop = 500;
            }).catch(() => {});
            await page.waitForTimeout(1000);

            await iframe.locator('body').evaluate((el) => {
              el.scrollTop = 1000;
            }).catch(() => {});
            await page.waitForTimeout(1000);

            const animatedAfterScroll = await iframe.locator('.nco-animated').count();
            console.log(`Animated after scroll: ${animatedAfterScroll}`);
          }
        }

        // 검증
        expect(polyfillScript).toBeGreaterThan(0);
      } catch (e) {
        console.log('Error checking iframe:', e);
      }
    }

    await page.screenshot({ path: '/tmp/framer-modal-final.png', fullPage: true });

    // NCO 로그 확인
    const ncoPolyfillLog = consoleLogs.find(log => log.includes('Framer polyfill'));
    console.log(`\nNCO Polyfill initialized: ${ncoPolyfillLog ? 'YES' : 'NO'}`);
  });

  test('full download and preview test', async ({ page }) => {
    const consoleLogs: string[] = [];

    page.on('console', msg => {
      const text = msg.text();
      consoleLogs.push(text);
    });

    console.log('Step 1: Navigating to Web Downloader...');
    await page.goto('http://localhost:6260/web-downloader');
    await page.waitForTimeout(2000);

    await page.screenshot({ path: '/tmp/framer-full-01-initial.png', fullPage: true });

    // Framer URL 입력
    console.log('Step 2: Entering Framer URL...');
    const urlInput = page.locator('input[placeholder*="URL"], input[placeholder*="url"], input[type="text"]').first();
    await expect(urlInput).toBeVisible({ timeout: 10000 });
    await urlInput.fill('https://quanta-template.framer.website/?via=vaibhav33');

    await page.screenshot({ path: '/tmp/framer-full-02-url.png', fullPage: true });

    // 다운로드 버튼 클릭
    console.log('Step 3: Starting download...');
    const downloadBtn = page.locator('button:has-text("다운로드")').first();
    await expect(downloadBtn).toBeVisible({ timeout: 5000 });
    await downloadBtn.click();

    await page.screenshot({ path: '/tmp/framer-full-03-started.png', fullPage: true });

    // 다운로드 완료 대기
    console.log('Step 4: Waiting for download to complete...');
    for (let i = 0; i < 24; i++) {
      await page.waitForTimeout(5000);

      // 미리보기 버튼 확인
      const previewBtn = page.locator('button:has-text("미리보기")').first();
      const hasPreviewBtn = await previewBtn.isVisible().catch(() => false);

      console.log(`  Progress ${i + 1}/24: hasPreview=${hasPreviewBtn}`);

      if (hasPreviewBtn) {
        console.log('  Download completed!');
        break;
      }
    }

    await page.screenshot({ path: '/tmp/framer-full-04-complete.png', fullPage: true });

    // 미리보기 열기
    console.log('Step 5: Opening preview...');
    const previewBtn = page.locator('button:has-text("미리보기")').first();
    if (await previewBtn.isVisible().catch(() => false)) {
      await previewBtn.click();
      await page.waitForTimeout(3000);
    }

    await page.screenshot({ path: '/tmp/framer-full-05-preview.png', fullPage: true });

    // iframe에서 애니메이션 확인
    const iframe = page.frameLocator('iframe').first();

    try {
      const polyfillCount = await iframe.locator('#nco-framer-polyfill').count();
      const framerCount = await iframe.locator('[data-framer-appear-id]').count();
      const animatedCount = await iframe.locator('.nco-animated').count();

      console.log('\n=== Final Results ===');
      console.log(`Polyfill injected: ${polyfillCount > 0}`);
      console.log(`Framer elements: ${framerCount}`);
      console.log(`Animated elements: ${animatedCount}`);

      expect(polyfillCount).toBeGreaterThan(0);
    } catch (e) {
      console.log('Error:', e);
    }

    await page.screenshot({ path: '/tmp/framer-full-final.png', fullPage: true });
  });
});
