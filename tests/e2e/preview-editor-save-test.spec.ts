import { test, expect } from '@playwright/test';

test.use({
  baseURL: 'http://localhost:6260',
});

test.describe('PreviewEditor 수정/저장 기능 검증', () => {
  test('요소 수정 및 저장 전체 프로세스', async ({ page }) => {
    console.log('\n=== PreviewEditor 수정/저장 테스트 시작 ===');

    // Web Downloader 페이지로 이동
    await page.goto('/web-downloader', { waitUntil: 'load' });
    await page.waitForTimeout(3000);

    // 스크린샷 1: 초기 페이지
    await page.screenshot({ path: 'temp-ing/save-test-01-initial.png', fullPage: true });
    console.log('1. Web Downloader 페이지 로드 완료');

    // 다운로드 작업 카드 찾기
    const taskCards = await page.locator('[class*="card"], [class*="Card"]').count();
    console.log(`발견된 작업 카드 수: ${taskCards}`);

    // fizens.framer.ai 또는 첫 번째 작업 선택
    const fizensCard = page.locator('text=fizens.framer.ai').first();
    if (await fizensCard.isVisible().catch(() => false)) {
      await fizensCard.click();
      console.log('fizens.framer.ai 카드 선택');
    } else {
      // 첫 번째 다운로드 완료된 작업 찾기
      const downloadedTask = page.locator('text=완료').first();
      if (await downloadedTask.isVisible().catch(() => false)) {
        await downloadedTask.click();
      }
    }
    await page.waitForTimeout(1500);

    // 스크린샷 2: 작업 선택됨
    await page.screenshot({ path: 'temp-ing/save-test-02-task-selected.png', fullPage: true });

    // 눈 아이콘 버튼 클릭 (미리보기 열기)
    const eyeButton = page.locator('button:has(svg.lucide-eye)').first();
    if (await eyeButton.isVisible().catch(() => false)) {
      await eyeButton.click();
      await page.waitForTimeout(3000);
      console.log('2. 미리보기 모달 열림');
    } else {
      console.log('눈 아이콘 버튼을 찾을 수 없음');
    }

    // 스크린샷 3: 미리보기 모달
    await page.screenshot({ path: 'temp-ing/save-test-03-preview-modal.png', fullPage: true });

    // 모달 내부의 "편집" 버튼 클릭
    const modalContent = page.locator('.fixed.inset-0');
    const editButton = modalContent.locator('button:has-text("편집")').filter({
      has: page.locator('svg'),
    });

    if ((await editButton.count()) > 0) {
      await editButton.first().dispatchEvent('click');
      await page.waitForTimeout(4000);
      console.log('3. PreviewEditor 열림');
    } else {
      // 대체: scissors 버튼 직접 클릭
      const scissorsBtn = page.locator('button:has(svg.lucide-scissors)').first();
      if (await scissorsBtn.isVisible().catch(() => false)) {
        await scissorsBtn.click();
        await page.waitForTimeout(4000);
      }
    }

    // 스크린샷 4: PreviewEditor 열림
    await page.screenshot({ path: 'temp-ing/save-test-04-editor-open.png', fullPage: true });

    // iframe 확인
    const iframe = page.locator('iframe').first();
    const iframeBounds = await iframe.boundingBox().catch(() => null);
    console.log('iframe bounds:', iframeBounds);

    if (iframeBounds) {
      // iframe 내부 요소 클릭하여 선택
      await page.mouse.click(
        iframeBounds.x + iframeBounds.width / 2,
        iframeBounds.y + iframeBounds.height / 3
      );
      await page.waitForTimeout(2000);
      console.log('4. iframe 내 요소 클릭');

      // 스크린샷 5: 요소 선택됨
      await page.screenshot({ path: 'temp-ing/save-test-05-element-selected.png', fullPage: true });

      // 선택된 요소 정보 확인
      const selectedInfo = await page.locator('text=선택된 요소').count();
      console.log('선택된 요소 정보 표시:', selectedInfo > 0);

      // 스타일 모드로 전환
      const styleBtn = page.locator('button:has-text("스타일")').first();
      if (await styleBtn.isVisible().catch(() => false)) {
        await styleBtn.click();
        await page.waitForTimeout(1000);
        console.log('5. 스타일 모드 전환');
      }

      // 스크린샷 6: 스타일 모드
      await page.screenshot({ path: 'temp-ing/save-test-06-style-mode.png', fullPage: true });

      // 스타일 변경 테스트 - 색상 입력 찾기
      const colorInputs = page.locator(
        'input[type="color"], input[placeholder*="색상"], input[placeholder*="color"]'
      );
      if ((await colorInputs.count()) > 0) {
        console.log('색상 입력 필드 발견');
      }

      // 텍스트 편집 테스트
      const textMode = page.locator('button:has-text("텍스트")').first();
      if (await textMode.isVisible().catch(() => false)) {
        await textMode.click();
        await page.waitForTimeout(500);
        console.log('6. 텍스트 모드 전환');

        // 텍스트 입력 필드 찾기
        const textInput = page.locator('textarea, input[type="text"]').first();
        if (await textInput.isVisible().catch(() => false)) {
          const currentText = await textInput.inputValue();
          console.log('현재 텍스트:', currentText?.substring(0, 50));

          // 텍스트 수정
          await textInput.fill('NCO 테스트 텍스트 수정됨');
          await page.waitForTimeout(500);

          // 적용 버튼 클릭
          const applyBtn = page.locator('button:has-text("적용")').first();
          if (await applyBtn.isVisible().catch(() => false)) {
            await applyBtn.click();
            await page.waitForTimeout(1000);
            console.log('7. 텍스트 수정 적용');
          }
        }
      }

      // 스크린샷 7: 수정 후
      await page.screenshot({ path: 'temp-ing/save-test-07-after-modify.png', fullPage: true });

      // 저장 버튼 찾기 및 클릭 (data-save-modifications 속성 사용)
      const saveButton = page.locator('[data-save-modifications]').first();
      const saveButtonVisible = await saveButton.isVisible().catch(() => false);
      console.log('저장 버튼 visible:', saveButtonVisible);

      // 버튼 위치 확인
      const saveButtonBox = await saveButton.boundingBox().catch(() => null);
      console.log('저장 버튼 위치:', saveButtonBox);

      if (saveButtonBox) {
        // 강제로 요소 위치로 스크롤
        await saveButton.scrollIntoViewIfNeeded().catch(() => {});
        await page.waitForTimeout(500);

        // 강제 클릭 (force: true)
        try {
          await saveButton.click({ force: true, timeout: 5000 });
          await page.waitForTimeout(2000);
          console.log('8. 저장 버튼 클릭 성공');
        } catch (clickError) {
          console.log('저장 버튼 클릭 실패, JavaScript로 클릭 시도');
          // JavaScript로 직접 클릭
          await page.evaluate(() => {
            const btn = document.querySelector('[data-save-modifications]') as HTMLButtonElement;
            if (btn) btn.click();
          });
          await page.waitForTimeout(2000);
          console.log('8. JavaScript로 저장 버튼 클릭');
        }
      } else {
        console.log('저장 버튼을 찾을 수 없음');
      }

      // 스크린샷 8: 저장 후
      await page.screenshot({ path: 'temp-ing/save-test-08-after-save.png', fullPage: true });

      // 알림 메시지 확인
      const successNotification = await page.locator('text=저장 완료').count();
      const errorNotification = await page.locator('text=저장 실패, text=오류').count();
      console.log('저장 완료 알림:', successNotification > 0);
      console.log('저장 실패 알림:', errorNotification > 0);
    }

    // UI 상태 분석
    console.log('\n=== UI 상태 분석 ===');
    const allButtons = await page.locator('button').all();
    const buttonTexts = await Promise.all(
      allButtons.slice(0, 20).map(async (btn) => {
        try {
          return await btn.textContent();
        } catch {
          return '';
        }
      })
    );
    console.log('발견된 버튼들:', buttonTexts.filter((t) => t && t.trim()).slice(0, 10));

    // 에러 메시지 확인
    const errorMessages = await page
      .locator('.text-red-500, .text-destructive, [class*="error"]')
      .allTextContents();
    if (errorMessages.length > 0) {
      console.log('에러 메시지:', errorMessages);
    }

    // 최종 스크린샷
    await page.screenshot({ path: 'temp-ing/save-test-09-final.png', fullPage: true });

    console.log('\n=== 테스트 완료 ===');
    console.log('스크린샷 저장 위치: temp-ing/save-test-*.png');
  });

  test('Split 모드에서 코드 편집 및 저장', async ({ page }) => {
    console.log('\n=== Split 모드 코드 편집 테스트 ===');

    await page.goto('/web-downloader', { waitUntil: 'load' });
    await page.waitForTimeout(2000);

    // 작업 선택
    const fizensCard = page.locator('text=fizens.framer.ai').first();
    if (await fizensCard.isVisible().catch(() => false)) {
      await fizensCard.click();
      await page.waitForTimeout(1000);
    }

    // 미리보기 열기
    const eyeButton = page.locator('button:has(svg.lucide-eye)').first();
    if (await eyeButton.isVisible().catch(() => false)) {
      await eyeButton.click();
      await page.waitForTimeout(3000);
    }

    // 편집 모드 열기
    const modalContent = page.locator('.fixed.inset-0');
    const editButton = modalContent.locator('button:has-text("편집")').first();
    if (await editButton.isVisible().catch(() => false)) {
      await editButton.dispatchEvent('click');
      await page.waitForTimeout(3000);
    }

    // 스크린샷 1: 편집 모드
    await page.screenshot({ path: 'temp-ing/code-edit-01-editor.png', fullPage: true });

    // Split 모드로 전환
    const splitTab = page.locator('button:has-text("분할")').first();
    if (await splitTab.isVisible().catch(() => false)) {
      await splitTab.click();
      await page.waitForTimeout(2000);
      console.log('Split 모드 전환');
    }

    // 스크린샷 2: Split 모드
    await page.screenshot({ path: 'temp-ing/code-edit-02-split-mode.png', fullPage: true });

    // Monaco 에디터 확인
    const monacoEditor = page.locator('.monaco-editor').first();
    const monacoVisible = await monacoEditor.isVisible().catch(() => false);
    console.log('Monaco 에디터 표시:', monacoVisible);

    if (monacoVisible) {
      // 에디터 클릭
      const monacoArea = await monacoEditor.boundingBox();
      if (monacoArea) {
        await page.mouse.click(monacoArea.x + 100, monacoArea.y + 100);
        await page.waitForTimeout(500);

        // 코드 수정
        await page.keyboard.press('End');
        await page.keyboard.type('<!-- NCO TEST -->');
        await page.waitForTimeout(500);
        console.log('코드 수정 완료');
      }

      // 스크린샷 3: 코드 수정 후
      await page.screenshot({ path: 'temp-ing/code-edit-03-after-edit.png', fullPage: true });

      // 적용 버튼 클릭
      const applyCodeBtn = page
        .locator('button:has-text("적용"), button:has-text("Apply")')
        .first();
      if (await applyCodeBtn.isVisible().catch(() => false)) {
        await applyCodeBtn.click();
        await page.waitForTimeout(2000);
        console.log('코드 적용 버튼 클릭');
      }

      // 스크린샷 4: 적용 후
      await page.screenshot({ path: 'temp-ing/code-edit-04-after-apply.png', fullPage: true });
    }

    console.log('\n=== Split 모드 테스트 완료 ===');
  });
});
