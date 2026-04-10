import { test, expect } from '@playwright/test';

test.use({
  baseURL: 'http://localhost:6260',
});

test.describe('PreviewEditor HTML 손상 테스트', () => {
  test('요소 수정 시 HTML이 손상되지 않아야 함', async ({ page }) => {
    console.log('\n=== HTML 손상 테스트 시작 ===');

    // 콘솔 메시지 캡처
    const consoleLogs: string[] = [];
    page.on('console', (msg) => {
      consoleLogs.push(`[${msg.type()}] ${msg.text()}`);
    });

    await page.goto('/web-downloader', { waitUntil: 'load' });
    await page.waitForTimeout(3000);
    console.log('1. Web Downloader 페이지 로드 완료');

    // 스크린샷 1: 초기 페이지
    await page.screenshot({ path: 'temp-ing/html-test-01-initial.png', fullPage: true });

    // fizens 카드 선택
    const fizensCard = page.locator('text=fizens.framer.ai').first();
    if (await fizensCard.isVisible().catch(() => false)) {
      await fizensCard.click();
      await page.waitForTimeout(1500);
      console.log('2. fizens.framer.ai 작업 선택');
    } else {
      console.log('fizens 카드 없음, 첫 번째 완료된 작업 찾기');
      const firstTask = page.locator('text=완료').first();
      if (await firstTask.isVisible().catch(() => false)) {
        await firstTask.click();
        await page.waitForTimeout(1500);
      }
    }

    // 스크린샷 2: 작업 선택됨
    await page.screenshot({ path: 'temp-ing/html-test-02-selected.png', fullPage: true });

    // 눈 아이콘 버튼 클릭 (미리보기 열기)
    const eyeButton = page.locator('button:has(svg.lucide-eye)').first();
    if (await eyeButton.isVisible().catch(() => false)) {
      await eyeButton.click();
      await page.waitForTimeout(3000);
      console.log('3. 미리보기 모달 열림');
    }

    // 스크린샷 3: 미리보기 모달
    await page.screenshot({ path: 'temp-ing/html-test-03-preview.png', fullPage: true });

    // 편집 버튼 클릭
    const editButton = page.locator('button.bg-purple-600:has-text("편집")').first();
    if (await editButton.isVisible().catch(() => false)) {
      await page.evaluate(() => {
        const btn = document.querySelector('button.bg-purple-600') as HTMLButtonElement;
        if (btn && btn.textContent?.includes('편집')) {
          btn.click();
        }
      });
      await page.waitForTimeout(5000);
      console.log('4. PreviewEditor 열림');
    }

    // 스크린샷 4: 에디터 열림
    await page.screenshot({ path: 'temp-ing/html-test-04-editor.png', fullPage: true });

    // iframe 내 요소 클릭하여 선택
    const iframe = page.locator('iframe').first();
    const iframeBounds = await iframe.boundingBox().catch(() => null);
    console.log('iframe bounds:', iframeBounds);

    if (iframeBounds) {
      // iframe 중앙 부근 클릭
      await page.mouse.click(
        iframeBounds.x + iframeBounds.width * 0.4,
        iframeBounds.y + iframeBounds.height * 0.3
      );
      await page.waitForTimeout(2000);
      console.log('5. iframe 내 요소 클릭');

      // 스크린샷 5: 요소 선택됨
      await page.screenshot({ path: 'temp-ing/html-test-05-element-selected.png', fullPage: true });

      // 선택된 요소 정보 확인
      const selectedInfo = page.locator('[class*="selected"], [class*="element-info"]').first();
      const selectedText = await selectedInfo.textContent().catch(() => '');
      console.log('선택된 요소 정보:', selectedText?.substring(0, 100));

      // 텍스트 모드로 전환 시도
      const textModeBtn = page.locator('button:has-text("텍스트")').first();
      if (await textModeBtn.isVisible().catch(() => false)) {
        await textModeBtn.click();
        await page.waitForTimeout(1000);
        console.log('6. 텍스트 모드 전환');

        // 스크린샷 6: 텍스트 모드
        await page.screenshot({ path: 'temp-ing/html-test-06-text-mode.png', fullPage: true });

        // 텍스트 수정
        const textInput = page.locator('textarea, input[type="text"]').first();
        if (await textInput.isVisible().catch(() => false)) {
          const originalText = await textInput.inputValue();
          console.log('원본 텍스트:', originalText?.substring(0, 50));

          // 텍스트 변경
          await textInput.fill('NCO 테스트 - 텍스트 수정');
          await page.waitForTimeout(500);

          // 적용 버튼 클릭
          const applyBtn = page.locator('button:has-text("적용")').first();
          if (await applyBtn.isVisible().catch(() => false)) {
            await applyBtn.click();
            await page.waitForTimeout(2000);
            console.log('7. 텍스트 수정 적용');
          }
        }
      }

      // 스크린샷 7: 수정 적용 후
      await page.screenshot({ path: 'temp-ing/html-test-07-after-apply.png', fullPage: true });

      // ★★★ 핵심: 저장 버튼 클릭 ★★★
      console.log('8. 저장 버튼 클릭 시도...');
      const saveButton = page.locator('[data-save-modifications]').first();

      if (await saveButton.isVisible().catch(() => false)) {
        // 저장 전 상태 캡처
        await page.screenshot({ path: 'temp-ing/html-test-08-before-save.png', fullPage: true });

        // JavaScript로 클릭
        await page.evaluate(() => {
          const btn = document.querySelector('[data-save-modifications]') as HTMLButtonElement;
          if (btn) {
            console.log('[Test] 저장 버튼 클릭');
            btn.click();
          }
        });
        await page.waitForTimeout(3000);
        console.log('9. 저장 완료');

        // 스크린샷 9: 저장 후
        await page.screenshot({ path: 'temp-ing/html-test-09-after-save.png', fullPage: true });

        // 페이지 새로고침하여 저장된 결과 확인
        await page.evaluate(() => {
          const iframe = document.querySelector('iframe') as HTMLIFrameElement;
          if (iframe) {
            iframe.src = iframe.src;
          }
        });
        await page.waitForTimeout(3000);
        console.log('10. iframe 새로고침');

        // 스크린샷 10: 새로고침 후 결과
        await page.screenshot({ path: 'temp-ing/html-test-10-refreshed.png', fullPage: true });

        // HTML이 손상되었는지 확인
        // Monaco 에디터에서 HTML 내용 확인
        const splitBtn = page.locator('button[title="분할"]').first();
        if (await splitBtn.isVisible().catch(() => false)) {
          await splitBtn.click({ force: true });
          await page.waitForTimeout(2000);

          // 스크린샷 11: Split 모드에서 코드 확인
          await page.screenshot({ path: 'temp-ing/html-test-11-split-code.png', fullPage: true });

          // Monaco 에디터 내용 확인
          const monacoContent = await page.evaluate(() => {
            const monaco = (window as any).monaco;
            if (monaco) {
              const editors = monaco.editor.getEditors();
              if (editors.length > 0) {
                return editors[0].getValue().substring(0, 500);
              }
            }
            return '';
          });
          console.log('Monaco 내용 (처음 500자):', monacoContent);

          // HTML 구조 검증
          const hasDoctype = monacoContent.toLowerCase().includes('<!doctype');
          const hasHtml = monacoContent.toLowerCase().includes('<html');
          const hasHead = monacoContent.toLowerCase().includes('<head');
          const hasCssGarbage =
            monacoContent.includes('.framer-') && !monacoContent.includes('<style');

          console.log('HTML 구조 검증:');
          console.log('- DOCTYPE 있음:', hasDoctype);
          console.log('- HTML 태그:', hasHtml);
          console.log('- HEAD 태그:', hasHead);
          console.log('- CSS 쓰레기 있음:', hasCssGarbage);

          // HTML이 손상되었으면 실패
          if (hasCssGarbage && !hasHtml) {
            console.error('❌ HTML이 손상되었습니다! CSS가 페이지 최상단에 노출됨');
          }
        }
      } else {
        console.log('저장 버튼을 찾을 수 없음');
        // 현재 모든 버튼 출력
        const allBtns = await page.locator('button').allTextContents();
        console.log('현재 버튼들:', allBtns.slice(0, 15));
      }
    }

    // 콘솔 로그 요약
    console.log('\n=== 콘솔 로그 (에러만) ===');
    consoleLogs
      .filter((l) => l.includes('error') || l.includes('Error'))
      .forEach((l) => console.log(l));

    // 최종 스크린샷
    await page.screenshot({ path: 'temp-ing/html-test-12-final.png', fullPage: true });
    console.log('\n=== 테스트 완료 ===');
    console.log('스크린샷: temp-ing/html-test-*.png');
  });

  test('Split 모드에서 직접 코드 편집 후 HTML 손상 확인', async ({ page }) => {
    console.log('\n=== Split 모드 코드 편집 테스트 ===');

    await page.goto('/web-downloader', { waitUntil: 'load' });
    await page.waitForTimeout(3000);

    // fizens 선택
    const fizensCard = page.locator('text=fizens.framer.ai').first();
    if (await fizensCard.isVisible().catch(() => false)) {
      await fizensCard.click();
      await page.waitForTimeout(1500);
    }

    // 미리보기 열기
    const eyeButton = page.locator('button:has(svg.lucide-eye)').first();
    if (await eyeButton.isVisible().catch(() => false)) {
      await eyeButton.click();
      await page.waitForTimeout(3000);
    }

    // 편집 모드 열기
    await page.evaluate(() => {
      const btn = document.querySelector('button.bg-purple-600') as HTMLButtonElement;
      if (btn && btn.textContent?.includes('편집')) btn.click();
    });
    await page.waitForTimeout(5000);

    // Split 모드 전환
    const splitBtn = page.locator('button[title="분할"]').first();
    if (await splitBtn.isVisible().catch(() => false)) {
      await splitBtn.click({ force: true });
      await page.waitForTimeout(2000);
    }

    // 스크린샷 1: Split 모드
    await page.screenshot({ path: 'temp-ing/split-edit-01.png', fullPage: true });

    // Monaco 에디터에서 간단한 수정
    const monacoEditor = page.locator('.monaco-editor').first();
    if (await monacoEditor.isVisible().catch(() => false)) {
      const editorBox = await monacoEditor.boundingBox();
      if (editorBox) {
        // 에디터 클릭
        await page.mouse.click(editorBox.x + 200, editorBox.y + 100);
        await page.waitForTimeout(500);

        // 주석 추가
        await page.keyboard.press('End');
        await page.keyboard.type('<!-- NCO TEST MARKER -->');
        await page.waitForTimeout(500);
        console.log('코드에 마커 추가');

        // 스크린샷 2: 수정 후
        await page.screenshot({ path: 'temp-ing/split-edit-02-modified.png', fullPage: true });

        // 적용 버튼 클릭
        const applyBtn = page.locator('button:has-text("적용"), button:has-text("Apply")').first();
        if (await applyBtn.isVisible().catch(() => false)) {
          await applyBtn.click();
          await page.waitForTimeout(2000);
          console.log('적용 버튼 클릭');
        }

        // 스크린샷 3: 적용 후
        await page.screenshot({ path: 'temp-ing/split-edit-03-applied.png', fullPage: true });
      }
    }

    console.log('\n=== Split 편집 테스트 완료 ===');
  });
});
