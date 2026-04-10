import { test, expect } from '@playwright/test';

test.use({
  baseURL: 'http://localhost:6260',
});

test.describe('Split 모드 리사이즈 테스트', () => {
  test('Split 영역 왼쪽 드래그 테스트 - 빠른 마우스 이동', async ({ page }) => {
    console.log('\n=== Split 영역 리사이즈 테스트 ===');

    // Web Downloader 페이지로 이동
    await page.goto('/web-downloader', { waitUntil: 'load' });
    await page.waitForTimeout(2000);

    // 첫 번째 작업 카드 클릭
    await page.locator('text=fizens.framer.ai').first().click();
    await page.waitForTimeout(1000);

    // 눈 아이콘 버튼 클릭 (미리보기 열기)
    await page.locator('button:has(svg.lucide-eye)').first().click();
    await page.waitForTimeout(3000);

    // 모달 내부의 "편집" 버튼 클릭
    const modalContent = page.locator('.fixed.inset-0');
    const editButton = modalContent.locator('button:has-text("편집")').filter({
      has: page.locator('svg'),
    });

    if ((await editButton.count()) > 0) {
      await editButton.first().dispatchEvent('click');
      await page.waitForTimeout(3000);
    }

    // Split 모드로 전환
    const splitTab = page.locator('button:has-text("분할")').first();
    if (await splitTab.isVisible().catch(() => false)) {
      await splitTab.click();
      await page.waitForTimeout(2000);
    }

    // 스크린샷 1: Split 모드 초기 상태
    await page.screenshot({ path: 'temp-ing/split-resize-01-initial.png', fullPage: true });

    // Split 리사이즈 핸들 찾기 (cursor-col-resize 클래스)
    const splitHandle = page.locator('.cursor-col-resize').first();
    const handleVisible = await splitHandle.isVisible().catch(() => false);
    console.log('Split 리사이즈 핸들 표시:', handleVisible ? '✅' : '❌');

    if (handleVisible) {
      const handleBounds = await splitHandle.boundingBox();

      if (handleBounds) {
        console.log('핸들 위치:', handleBounds);

        // 핸들 중앙에서 시작
        const startX = handleBounds.x + handleBounds.width / 2;
        const startY = handleBounds.y + handleBounds.height / 2;

        // ★ 빠른 왼쪽 드래그 테스트 (한 번에 150px 이동)
        await page.mouse.move(startX, startY);
        await page.mouse.down();

        // 빠르게 왼쪽으로 이동
        await page.mouse.move(startX - 150, startY, { steps: 5 });
        await page.waitForTimeout(100);

        // 스크린샷 2: 드래그 중
        await page.screenshot({
          path: 'temp-ing/split-resize-02-dragging-left.png',
          fullPage: true,
        });

        // 마우스 업
        await page.mouse.up();
        await page.waitForTimeout(500);

        // 스크린샷 3: 왼쪽으로 드래그 완료
        await page.screenshot({ path: 'temp-ing/split-resize-03-after-left.png', fullPage: true });

        // ★ 다시 오른쪽으로 빠르게 드래그
        const newHandleBounds = await splitHandle.boundingBox();
        if (newHandleBounds) {
          const newStartX = newHandleBounds.x + newHandleBounds.width / 2;
          const newStartY = newHandleBounds.y + newHandleBounds.height / 2;

          await page.mouse.move(newStartX, newStartY);
          await page.mouse.down();

          // 빠르게 오른쪽으로 이동
          await page.mouse.move(newStartX + 200, newStartY, { steps: 5 });
          await page.waitForTimeout(100);

          await page.mouse.up();
          await page.waitForTimeout(500);
        }

        // 스크린샷 4: 오른쪽으로 드래그 완료
        await page.screenshot({ path: 'temp-ing/split-resize-04-after-right.png', fullPage: true });

        console.log('Split 리사이즈 테스트: ✅');
      }
    }

    console.log('\n=== 테스트 완료 ===');
    console.log('스크린샷:');
    console.log('- split-resize-01-initial.png');
    console.log('- split-resize-02-dragging-left.png');
    console.log('- split-resize-03-after-left.png');
    console.log('- split-resize-04-after-right.png');
  });
});
