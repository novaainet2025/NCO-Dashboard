import { test, expect } from '@playwright/test';

test.use({
  baseURL: 'http://localhost:6260',
});

test.setTimeout(90000); // 90초 타임아웃

test.describe('실시간 미리보기 HTML 손상 테스트', () => {
  test('Split 모드에서 코드 편집 시 CSS가 손상되지 않아야 함', async ({ page }) => {
    console.log('\n=== 실시간 미리보기 테스트 시작 ===');

    await page.goto('/web-downloader', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(5000); // 추가 로딩 대기
    console.log('1. 페이지 로드 완료');

    // fizens 카드 선택
    const fizensCard = page.locator('text=fizens.framer.ai').first();
    await fizensCard.waitFor({ state: 'visible', timeout: 15000 }).catch(() => null);

    if (await fizensCard.isVisible().catch(() => false)) {
      await fizensCard.click();
      await page.waitForTimeout(1500);
      console.log('2. fizens 작업 선택');
    } else {
      console.log('fizens 작업 없음, 건너뜀');
      return;
    }

    // 스크린샷 1: 작업 선택됨
    await page.screenshot({ path: 'temp-ing/live-preview-01-selected.png', fullPage: true });

    // 눈 아이콘 버튼 클릭 (미리보기 열기)
    const eyeButton = page.locator('button:has(svg.lucide-eye)').first();
    await eyeButton.waitFor({ state: 'visible', timeout: 10000 });
    await eyeButton.click();
    await page.waitForTimeout(3000);
    console.log('3. 미리보기 열림');

    // 스크린샷 2: 미리보기 모달
    await page.screenshot({ path: 'temp-ing/live-preview-02-modal.png', fullPage: true });

    // 편집 버튼 클릭
    await page.evaluate(() => {
      const btn = document.querySelector('button.bg-purple-600') as HTMLButtonElement;
      if (btn && btn.textContent?.includes('편집')) btn.click();
    });
    await page.waitForTimeout(5000);
    console.log('4. PreviewEditor 열림');

    // 스크린샷 3: 에디터
    await page.screenshot({ path: 'temp-ing/live-preview-03-editor.png', fullPage: true });

    // Split 모드로 전환
    const splitBtn = page.locator('button[title="분할"]').first();
    if (await splitBtn.isVisible().catch(() => false)) {
      await splitBtn.click({ force: true });
      await page.waitForTimeout(2000);
      console.log('5. Split 모드 전환');
    }

    // 스크린샷 4: Split 모드
    await page.screenshot({ path: 'temp-ing/live-preview-04-split.png', fullPage: true });

    // 실시간 미리보기 버튼 활성화 확인
    const livePreviewBtn = page.locator('button:has-text("실시간")').first();
    if (await livePreviewBtn.isVisible().catch(() => false)) {
      const isActive = await livePreviewBtn.evaluate(
        (el) => el.classList.contains('bg-purple-600') || el.classList.contains('text-purple-400')
      );
      console.log('실시간 미리보기 활성화:', isActive);

      // 비활성화되어 있으면 클릭
      if (!isActive) {
        await livePreviewBtn.click();
        await page.waitForTimeout(500);
      }
    }

    // Monaco 에디터에서 코드 편집
    const monacoEditor = page.locator('.monaco-editor').first();
    if (await monacoEditor.isVisible().catch(() => false)) {
      const editorBox = await monacoEditor.boundingBox();
      if (editorBox) {
        // 에디터 클릭
        await page.mouse.click(editorBox.x + 200, editorBox.y + 100);
        await page.waitForTimeout(500);

        // Ctrl+End로 문서 끝으로 이동
        await page.keyboard.press('Control+End');
        await page.waitForTimeout(300);

        // 주석 추가
        await page.keyboard.type('<!-- NCO LIVE PREVIEW TEST -->');
        await page.waitForTimeout(1000);
        console.log('6. 코드에 테스트 마커 추가');

        // 실시간 미리보기 업데이트 대기
        await page.waitForTimeout(2000);
      }
    }

    // 스크린샷 5: 코드 편집 후
    await page.screenshot({ path: 'temp-ing/live-preview-05-after-edit.png', fullPage: true });

    // iframe 내용 확인 (CSS가 텍스트로 표시되는지 확인)
    const iframe = page.locator('iframe').first();
    const iframeBounds = await iframe.boundingBox().catch(() => null);

    if (iframeBounds) {
      // iframe 왼쪽 상단 영역 스크린샷
      await page.screenshot({
        path: 'temp-ing/live-preview-06-iframe-check.png',
        clip: {
          x: iframeBounds.x,
          y: iframeBounds.y,
          width: iframeBounds.width,
          height: Math.min(iframeBounds.height, 400),
        },
      });

      console.log('7. iframe 스크린샷 캡처');
    }

    // 최종 스크린샷
    await page.screenshot({ path: 'temp-ing/live-preview-07-final.png', fullPage: true });

    console.log('\n=== 테스트 완료 ===');
    console.log('스크린샷: temp-ing/live-preview-*.png');
    console.log('iframe 미리보기에 CSS 텍스트가 표시되지 않아야 합니다.');
  });
});
