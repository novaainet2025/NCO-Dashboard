import { test, expect } from '@playwright/test';

test.use({
  baseURL: 'http://localhost:6260',
});

test.describe('PreviewEditor 리사이즈 드래그 테스트', () => {
  test('왼쪽으로 드래그해도 이벤트가 풀리지 않아야 함', async ({ page }) => {
    console.log('\n=== 리사이즈 드래그 테스트 시작 ===');

    await page.goto('/web-downloader', { waitUntil: 'load' });
    await page.waitForTimeout(3000);

    // fizens 카드 클릭
    const fizensCard = page.locator('text=fizens.framer.ai').first();
    await fizensCard.waitFor({ state: 'visible', timeout: 10000 });
    await fizensCard.click();
    await page.waitForTimeout(1500);
    console.log('작업 선택됨');

    // 눈 아이콘 버튼 클릭 (미리보기 모달 열기)
    const eyeButton = page.locator('button:has(svg.lucide-eye)').first();
    await eyeButton.waitFor({ state: 'visible', timeout: 5000 });
    await eyeButton.click();
    await page.waitForTimeout(3000);
    console.log('미리보기 모달 열림');

    // 편집 버튼 클릭 - 하단 바의 "편집" 버튼 (bg-purple-600)
    const editButton = page.locator('button.bg-purple-600:has-text("편집")').first();
    await editButton.waitFor({ state: 'visible', timeout: 5000 });
    console.log('편집 버튼 발견');

    // JavaScript로 직접 클릭
    await page.evaluate(() => {
      const btn = document.querySelector('button.bg-purple-600') as HTMLButtonElement;
      if (btn && btn.textContent?.includes('편집')) {
        btn.click();
      }
    });
    await page.waitForTimeout(5000);
    console.log('편집 버튼 클릭됨');

    // PreviewEditor가 열렸는지 확인 - 헤더의 "현재" 버튼 확인
    await page.screenshot({ path: 'temp-ing/resize-test-editor.png', fullPage: true });

    // 헤더가 있는지 확인
    const hasHeader = (await page.locator('header').count()) > 0;
    console.log('헤더 존재:', hasHeader);

    // Split 모드 버튼 찾기 - title="분할"
    const splitButton = page.locator('button[title="분할"]').first();
    await splitButton.waitFor({ state: 'visible', timeout: 10000 }).catch(() => {
      console.log('분할 버튼 타임아웃');
    });

    if (await splitButton.isVisible().catch(() => false)) {
      await splitButton.click({ force: true });
      await page.waitForTimeout(2000);
      console.log('Split 모드 전환 완료');
    } else {
      console.log('분할 버튼을 찾을 수 없음');
      // 현재 버튼들 출력
      const allButtons = await page.locator('button').allTextContents();
      console.log('버튼들:', allButtons.slice(0, 10));
    }

    // 스크린샷: Split 모드
    await page.screenshot({ path: 'temp-ing/resize-test-split.png', fullPage: true });

    // 리사이저 핸들 찾기
    const resizer = page
      .locator('div.w-2.cursor-col-resize, div.cursor-col-resize.bg-gray-700')
      .first();
    const resizerBox = await resizer.boundingBox().catch(() => null);
    console.log('리사이저 위치:', resizerBox);

    if (resizerBox) {
      const startX = resizerBox.x + resizerBox.width / 2;
      const startY = resizerBox.y + resizerBox.height / 2;
      console.log(`드래그 시작 위치: (${startX}, ${startY})`);

      // ★ 왼쪽으로 드래그
      console.log('왼쪽으로 150px 드래그...');
      await page.mouse.move(startX, startY);
      await page.mouse.down();

      for (let x = startX; x >= startX - 150; x -= 15) {
        await page.mouse.move(x, startY);
        await page.waitForTimeout(30);
      }

      await page.mouse.up();
      await page.waitForTimeout(500);

      await page.screenshot({ path: 'temp-ing/resize-test-left-drag.png', fullPage: true });

      const newResizerBox = await resizer.boundingBox();
      console.log('드래그 후 위치:', newResizerBox);

      if (newResizerBox) {
        const moved = resizerBox.x - newResizerBox.x;
        console.log(`이동량: ${moved}px`);
        expect(moved).toBeGreaterThan(100);
        console.log('✓ 왼쪽 드래그 성공!');

        // 오른쪽 드래그
        const newX = newResizerBox.x + newResizerBox.width / 2;
        await page.mouse.move(newX, startY);
        await page.mouse.down();

        for (let x = newX; x <= newX + 200; x += 20) {
          await page.mouse.move(x, startY);
          await page.waitForTimeout(30);
        }

        await page.mouse.up();
        await page.waitForTimeout(500);

        await page.screenshot({ path: 'temp-ing/resize-test-right-drag.png', fullPage: true });

        const finalBox = await resizer.boundingBox();
        if (finalBox) {
          const rightMoved = finalBox.x - newResizerBox.x;
          console.log(`오른쪽 이동량: ${rightMoved}px`);
          expect(rightMoved).toBeGreaterThan(150);
          console.log('✓ 오른쪽 드래그 성공!');
        }
      }
    } else {
      console.log('리사이저를 찾을 수 없음');
      // 현재 UI 상태 확인
      const buttons = await page.locator('button').count();
      console.log('총 버튼 수:', buttons);
    }

    console.log('\n=== 테스트 완료 ===');
  });
});
