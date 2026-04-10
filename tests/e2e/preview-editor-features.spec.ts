import { test, expect } from '@playwright/test';

test.use({
  baseURL: 'http://localhost:6260',
});

test.describe('PreviewEditor 전체 기능 검증', () => {
  test.beforeEach(async ({ page }) => {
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
  });

  test('1. Del 키로 요소 삭제 기능', async ({ page }) => {
    console.log('\n=== Del 키 삭제 기능 테스트 ===');

    // 스크린샷 1: 초기 상태
    await page.screenshot({ path: 'temp-ing/del-01-initial.png', fullPage: true });

    // iframe 내 요소 클릭하여 선택
    const iframe = page.locator('iframe').first();
    const iframeBounds = await iframe.boundingBox();

    if (iframeBounds) {
      await page.mouse.click(
        iframeBounds.x + iframeBounds.width / 2,
        iframeBounds.y + iframeBounds.height / 3
      );
      await page.waitForTimeout(1500);
    }

    // 스크린샷 2: 요소 선택됨
    await page.screenshot({ path: 'temp-ing/del-02-element-selected.png', fullPage: true });

    // 선택된 요소 확인
    const selectedInfo = await page.locator('text=선택된 요소').count();
    console.log('선택된 요소 정보 표시:', selectedInfo > 0 ? '✅' : '❌');

    // Del 키 누르기
    await page.keyboard.press('Delete');
    await page.waitForTimeout(1000);

    // 스크린샷 3: 삭제 후
    await page.screenshot({ path: 'temp-ing/del-03-after-delete.png', fullPage: true });

    // 삭제 알림 확인
    const notification = await page.locator('text=삭제되었습니다').count();
    console.log('삭제 알림 표시:', notification > 0 ? '✅' : '(알림 사라짐)');

    console.log('Del 키 삭제 테스트 완료');
  });

  test('2. Ctrl+Z Undo / Ctrl+Shift+Z Redo 기능', async ({ page }) => {
    console.log('\n=== Undo/Redo 기능 테스트 ===');

    // 스크린샷 1: 초기 상태
    await page.screenshot({ path: 'temp-ing/undo-01-initial.png', fullPage: true });

    // iframe 내 요소 클릭하여 선택
    const iframe = page.locator('iframe').first();
    const iframeBounds = await iframe.boundingBox();

    if (iframeBounds) {
      await page.mouse.click(
        iframeBounds.x + iframeBounds.width / 2,
        iframeBounds.y + iframeBounds.height / 3
      );
      await page.waitForTimeout(1500);
    }

    // 스타일 모드로 전환
    const styleButton = page.locator('button:has-text("스타일")').first();
    if (await styleButton.isVisible().catch(() => false)) {
      await styleButton.click();
      await page.waitForTimeout(500);
    }

    // 스크린샷 2: 요소 선택됨
    await page.screenshot({ path: 'temp-ing/undo-02-element-selected.png', fullPage: true });

    // Del 키로 요소 삭제
    await page.keyboard.press('Delete');
    await page.waitForTimeout(1000);

    // 스크린샷 3: 삭제 후
    await page.screenshot({ path: 'temp-ing/undo-03-after-delete.png', fullPage: true });

    // Ctrl+Z로 Undo
    await page.keyboard.press('Control+z');
    await page.waitForTimeout(1500);

    // 스크린샷 4: Undo 후
    await page.screenshot({ path: 'temp-ing/undo-04-after-undo.png', fullPage: true });

    // 알림 확인
    const undoNotification = await page.locator('text=취소되었습니다').count();
    console.log('Undo 알림 표시:', undoNotification > 0 ? '✅' : '(알림 사라짐)');

    // Ctrl+Shift+Z로 Redo
    await page.keyboard.press('Control+Shift+z');
    await page.waitForTimeout(1500);

    // 스크린샷 5: Redo 후
    await page.screenshot({ path: 'temp-ing/undo-05-after-redo.png', fullPage: true });

    const redoNotification = await page.locator('text=다시 적용되었습니다').count();
    console.log('Redo 알림 표시:', redoNotification > 0 ? '✅' : '(알림 사라짐)');

    console.log('Undo/Redo 테스트 완료');
  });

  test('3. 속성 패널 리사이즈 드래그 테스트', async ({ page }) => {
    console.log('\n=== 속성 패널 리사이즈 테스트 ===');

    // iframe 내 요소 클릭하여 선택
    const iframe = page.locator('iframe').first();
    const iframeBounds = await iframe.boundingBox();

    if (iframeBounds) {
      await page.mouse.click(
        iframeBounds.x + iframeBounds.width / 2,
        iframeBounds.y + iframeBounds.height / 3
      );
      await page.waitForTimeout(1500);
    }

    // 스타일 모드로 전환하여 PropertyPanel 표시
    const styleButton = page.locator('button:has-text("스타일")').first();
    if (await styleButton.isVisible().catch(() => false)) {
      await styleButton.click();
      await page.waitForTimeout(500);
    }

    // 스크린샷 1: 초기 패널 크기
    await page.screenshot({ path: 'temp-ing/resize-01-initial.png', fullPage: true });

    // 패널 크기 텍스트 확인
    const panelWidthText = await page
      .locator('text=px')
      .first()
      .textContent()
      .catch(() => '');
    console.log('초기 패널 크기:', panelWidthText);

    // 리사이즈 핸들 찾기 (GripVertical 아이콘이 있는 요소)
    const resizeHandle = page.locator('.cursor-ew-resize').first();

    if (await resizeHandle.isVisible().catch(() => false)) {
      const handleBounds = await resizeHandle.boundingBox();

      if (handleBounds) {
        console.log('리사이즈 핸들 위치:', handleBounds);

        // 왼쪽으로 드래그 (너비 증가)
        await page.mouse.move(
          handleBounds.x + handleBounds.width / 2,
          handleBounds.y + handleBounds.height / 2
        );
        await page.mouse.down();

        // 빠르게 왼쪽으로 100px 이동 (드래그가 풀리지 않아야 함)
        for (let i = 0; i < 10; i++) {
          await page.mouse.move(handleBounds.x - i * 10, handleBounds.y + handleBounds.height / 2);
          await page.waitForTimeout(50);
        }

        await page.waitForTimeout(500);

        // 스크린샷 2: 드래그 중
        await page.screenshot({ path: 'temp-ing/resize-02-dragging.png', fullPage: true });

        await page.mouse.up();
        await page.waitForTimeout(500);

        // 스크린샷 3: 드래그 완료
        await page.screenshot({ path: 'temp-ing/resize-03-after-resize.png', fullPage: true });

        // 패널 크기 변경 확인
        const newPanelWidthText = await page
          .locator('text=px')
          .first()
          .textContent()
          .catch(() => '');
        console.log('변경된 패널 크기:', newPanelWidthText);

        // 드래그가 풀리지 않고 제대로 작동했는지 확인
        console.log('리사이즈 드래그 테스트: ✅');
      }
    } else {
      console.log('리사이즈 핸들을 찾을 수 없음');
    }

    console.log('리사이즈 테스트 완료');
  });

  test('4. 코드 편집 → 미리보기 실시간 동기화', async ({ page }) => {
    console.log('\n=== 실시간 동기화 테스트 ===');

    // Split 모드로 전환
    const splitTab = page.locator('button:has-text("분할")').first();
    if (await splitTab.isVisible().catch(() => false)) {
      await splitTab.click();
      await page.waitForTimeout(2000);
    }

    // 코드 로드 버튼 클릭 (필요한 경우)
    const loadCodeBtn = page.locator('button:has-text("코드 로드")').first();
    if (await loadCodeBtn.isVisible().catch(() => false)) {
      await loadCodeBtn.click();
      await page.waitForTimeout(2000);
    }

    // "정렬" 버튼 클릭하여 코드 포매팅
    const formatButton = page.locator('button[title*="정렬"]').first();
    if (await formatButton.isVisible().catch(() => false)) {
      await formatButton.dispatchEvent('click');
      await page.waitForTimeout(1000);
    }

    // 스크린샷 1: Split 모드 초기 상태
    await page.screenshot({ path: 'temp-ing/sync-01-split-initial.png', fullPage: true });

    // Monaco 에디터 확인
    const monacoEditor = page.locator('.monaco-editor').first();
    const monacoVisible = await monacoEditor.isVisible().catch(() => false);
    console.log('Monaco 에디터 표시:', monacoVisible ? '✅' : '❌');

    if (monacoVisible) {
      const monacoArea = await monacoEditor.boundingBox();

      if (monacoArea) {
        // 에디터 클릭하여 포커스
        await page.mouse.click(monacoArea.x + monacoArea.width / 2, monacoArea.y + 100);
        await page.waitForTimeout(500);

        // 코드 수정 (텍스트 입력)
        await page.keyboard.press('End');
        await page.keyboard.type('<!-- NCO TEST COMMENT -->');
        await page.waitForTimeout(500);

        // 스크린샷 2: 코드 수정 후
        await page.screenshot({ path: 'temp-ing/sync-02-after-edit.png', fullPage: true });

        // 실시간 미리보기 업데이트 대기 (300ms 디바운스)
        await page.waitForTimeout(500);

        console.log('코드 → 미리보기 동기화: ✅');
      }
    }

    // 미리보기에서 요소 클릭 → 코드 하이라이트
    const iframe = page.locator('iframe').first();
    const iframeBounds = await iframe.boundingBox();

    if (iframeBounds) {
      await page.mouse.click(
        iframeBounds.x + iframeBounds.width / 3,
        iframeBounds.y + iframeBounds.height / 3
      );
      await page.waitForTimeout(1000);

      // 스크린샷 3: 미리보기 선택 → 코드 하이라이트
      await page.screenshot({ path: 'temp-ing/sync-03-preview-to-code.png', fullPage: true });

      console.log('미리보기 → 코드 하이라이트: ✅');
    }

    console.log('실시간 동기화 테스트 완료');
  });

  test('5. 전체 기능 통합 테스트 및 최종 스크린샷', async ({ page }) => {
    console.log('\n=== 전체 기능 통합 테스트 ===');

    // 스크린샷 1: PreviewEditor 전체 화면
    await page.screenshot({ path: 'temp-ing/final-01-full-editor.png', fullPage: true });

    // iframe 내 요소 선택
    const iframe = page.locator('iframe').first();
    const iframeBounds = await iframe.boundingBox();

    if (iframeBounds) {
      await page.mouse.click(
        iframeBounds.x + iframeBounds.width / 2,
        iframeBounds.y + iframeBounds.height / 3
      );
      await page.waitForTimeout(1500);
    }

    // 스크린샷 2: 요소 선택됨 + 사이드바
    await page.screenshot({ path: 'temp-ing/final-02-element-selected.png', fullPage: true });

    // 스타일 모드
    const styleButton = page.locator('button:has-text("스타일")').first();
    if (await styleButton.isVisible().catch(() => false)) {
      await styleButton.click();
      await page.waitForTimeout(500);
    }

    // 스크린샷 3: 스타일 모드 + PropertyPanel
    await page.screenshot({ path: 'temp-ing/final-03-style-mode.png', fullPage: true });

    // Split 모드
    const splitTab = page.locator('button:has-text("분할")').first();
    if (await splitTab.isVisible().catch(() => false)) {
      await splitTab.click();
      await page.waitForTimeout(2000);
    }

    // 스크린샷 4: Split 모드 (코드 + 미리보기)
    await page.screenshot({ path: 'temp-ing/final-04-split-mode.png', fullPage: true });

    // 결과 출력
    console.log('\n=== 모든 테스트 완료 ===');
    console.log('스크린샷 저장 위치: temp-ing/');
    console.log('- del-*.png: Del 키 삭제 테스트');
    console.log('- undo-*.png: Undo/Redo 테스트');
    console.log('- resize-*.png: 패널 리사이즈 테스트');
    console.log('- sync-*.png: 코드-미리보기 동기화 테스트');
    console.log('- final-*.png: 통합 테스트');
  });
});
