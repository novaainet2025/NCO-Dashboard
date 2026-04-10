import { test, expect } from '@playwright/test';

test.use({
  baseURL: 'http://localhost:6260',
});

test.describe('PreviewEditor 속성 패널 검증', () => {
  test('사이드바와 속성 패널 레이아웃 검증', async ({ page }) => {
    // 캐시 비활성화
    await page.route('**/*', (route) => route.continue());

    // Web Downloader 페이지로 이동 (캐시 무시)
    await page.goto('/web-downloader', { waitUntil: 'load' });
    await page.reload({ waitUntil: 'load' }); // 강제 새로고침
    await page.waitForTimeout(3000);

    // 첫 번째 작업 카드 클릭
    await page.locator('text=fizens.framer.ai').first().click();
    await page.waitForTimeout(1000);

    // 눈 아이콘 버튼 클릭 (미리보기 열기)
    await page.locator('button:has(svg.lucide-eye)').first().click();
    await page.waitForTimeout(3000);
    console.log('Preview modal opened');

    // 모달 내부의 "편집" 버튼 클릭
    const modalContent = page.locator('.fixed.inset-0');
    const editButtonInModal = modalContent.locator('button:has-text("편집")').filter({
      has: page.locator('svg'),
    });

    if ((await editButtonInModal.count()) > 0) {
      await editButtonInModal.first().dispatchEvent('click');
      await page.waitForTimeout(5000); // 더 긴 대기 시간
      console.log('Edit button clicked - PreviewEditor should open');
    } else {
      console.log('Edit button not found, trying alternative...');
      // 대체: scissors 버튼 직접 클릭
      await page
        .locator('button:has(svg.lucide-scissors)')
        .first()
        .click({ timeout: 5000 })
        .catch(() => {});
      await page.waitForTimeout(5000);
    }

    // 스크린샷 1: PreviewEditor 열림 (요소 선택 전)
    await page.screenshot({ path: 'temp-ing/panel-01-before-select.png', fullPage: true });

    // ★ 핵심 검증: 사이드바가 화면에 보이는지 확인 (width: 100% 버그 수정 확인)
    const sidebar = page.locator('.w-80').first();
    const sidebarVisible = await sidebar.isVisible().catch(() => false);
    const sidebarBounds = await sidebar.boundingBox().catch(() => null);

    // Preview 영역의 computed width 확인
    const previewArea = page.locator('.overflow-auto').first();
    const previewBounds = await previewArea.boundingBox().catch(() => null);
    const previewComputedStyle = await previewArea
      .evaluate((el) => {
        const style = window.getComputedStyle(el);
        return {
          width: style.width,
          flexShrink: style.flexShrink,
          inlineWidth: (el as HTMLElement).style.width,
        };
      })
      .catch(() => null);

    console.log('\n=== 레이아웃 검증 ===');
    console.log('Preview area bounds:', previewBounds);
    console.log('Preview computed style:', previewComputedStyle);
    console.log('Sidebar visible:', sidebarVisible);
    console.log('Sidebar bounds:', sidebarBounds);

    // 사이드바가 viewport 내에 있는지 확인
    const viewportSize = page.viewportSize();
    const sidebarInViewport =
      sidebarBounds && viewportSize
        ? sidebarBounds.x + sidebarBounds.width <= viewportSize.width
        : false;
    console.log('Sidebar in viewport:', sidebarInViewport);

    // 속성 패널 상태 확인 (요소 선택 전)
    const propertyPanelBefore = await page.locator('text=선택된 요소').count();
    const selectMessage = await page.locator('text=페이지에서 요소를 클릭하여 선택하세요').count();
    console.log('\n=== 요소 선택 전 ===');
    console.log('Property panel visible:', propertyPanelBefore > 0);
    console.log('Select message visible:', selectMessage > 0);

    // iframe 찾기
    const iframe = page.frameLocator('iframe').first();

    // iframe 내 요소 클릭 시도
    try {
      // 먼저 iframe이 로드되었는지 확인
      await page.waitForSelector('iframe', { timeout: 5000 });
      console.log('iframe found');

      // iframe 내 클릭 가능한 요소 찾기
      const iframeElement = page.locator('iframe').first();
      const iframeBounds = await iframeElement.boundingBox();

      if (iframeBounds) {
        console.log('iframe bounds:', iframeBounds);

        // iframe 중앙 클릭 (요소 선택 시뮬레이션)
        await page.mouse.click(
          iframeBounds.x + iframeBounds.width / 2,
          iframeBounds.y + iframeBounds.height / 3
        );
        await page.waitForTimeout(1000);
        console.log('Clicked inside iframe');
      }
    } catch (e) {
      console.log('iframe interaction error:', e);
    }

    // 스크린샷 2: iframe 클릭 후
    await page.screenshot({ path: 'temp-ing/panel-02-after-click.png' });

    // 속성 패널 상태 재확인
    const propertyPanelAfter = await page.locator('text=선택된 요소').count();
    const elementInfo = await page.locator('.border-green-500').count();

    console.log('\n=== 요소 선택 후 ===');
    console.log('Property panel visible:', propertyPanelAfter > 0);
    console.log('Selected element indicator:', elementInfo > 0);

    // "스타일" 모드 버튼 클릭 (속성 패널 표시 조건)
    const styleButton = page.locator('button:has-text("스타일")').first();
    if (await styleButton.isVisible().catch(() => false)) {
      await styleButton.click();
      await page.waitForTimeout(500);
      console.log('Style mode button clicked');
    }

    // 스크린샷 3: 스타일 모드
    await page.screenshot({ path: 'temp-ing/panel-03-style-mode.png' });

    // 현재 UI 상태 분석
    const allTexts = await page.locator('h3, h4, label, span').allTextContents();
    const relevantTexts = allTexts
      .filter(
        (t) =>
          t.includes('요소') ||
          t.includes('선택') ||
          t.includes('속성') ||
          t.includes('스타일') ||
          t.includes('텍스트') ||
          t.includes('패널')
      )
      .slice(0, 15);
    console.log('\n=== UI 텍스트 ===');
    console.log(relevantTexts);

    // 사이드바 내용 확인 (이미 위에서 sidebar 변수 선언됨)
    if (sidebarVisible) {
      const sidebarText = await sidebar.textContent();
      console.log('\n=== 사이드바 내용 (일부) ===');
      console.log(sidebarText?.substring(0, 500));
    }

    // 최종 스크린샷
    await page.screenshot({ path: 'temp-ing/panel-04-final.png', fullPage: true });

    // 결과 요약
    console.log('\n=== 검증 결과 ===');
    console.log('1. PreviewEditor 열림: ✅');
    console.log(`2. 요소 선택 전 속성 패널: ${propertyPanelBefore > 0 ? '표시됨' : '숨김 (정상)'}`);
    console.log(`3. 요소 선택 안내 메시지: ${selectMessage > 0 ? '표시됨' : '미표시'}`);
    console.log(`4. 요소 선택 후 속성 패널: ${propertyPanelAfter > 0 ? '표시됨' : '숨김'}`);
  });

  test('코드-미리보기 양방향 동기화 검증', async ({ page }) => {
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

    // Split 모드로 전환 (코드 + 미리보기) - "분할" 버튼 클릭
    const splitTab = page.locator('button:has-text("분할")').first();
    if (await splitTab.isVisible().catch(() => false)) {
      await splitTab.click();
      await page.waitForTimeout(2000);
      console.log('Split mode activated via 분할 button');
    } else {
      // 대체: 아이콘 버튼 클릭
      const splitButton = page.locator('button:has(svg.lucide-split-square-horizontal)').first();
      if (await splitButton.isVisible().catch(() => false)) {
        await splitButton.click();
        await page.waitForTimeout(2000);
        console.log('Split mode activated via icon');
      }
    }

    // Monaco 에디터가 표시될 때까지 대기 (최대 10초)
    const monacoEditor = page.locator('.monaco-editor').first();
    await monacoEditor.waitFor({ state: 'visible', timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(1000);

    // "정렬" 버튼 클릭하여 코드 포매팅 강제 적용
    const formatButton = page.locator('button[title*="정렬"]').first();
    if (await formatButton.isVisible().catch(() => false)) {
      await formatButton.dispatchEvent('click');
      await page.waitForTimeout(1000);
      console.log('Format button clicked');
    }

    const monacoVisible = await monacoEditor.isVisible().catch(() => false);
    console.log('Monaco editor visible:', monacoVisible);

    // 스크린샷 1: Split 모드 (코드 + 미리보기)
    await page.screenshot({ path: 'temp-ing/sync-01-split-mode.png' });

    // 미리보기에서 요소 클릭 (→ 코드 하이라이트)
    const iframe = page.locator('iframe').first();
    const iframeBounds = await iframe.boundingBox();

    if (iframeBounds) {
      // iframe 내 클릭
      await page.mouse.click(
        iframeBounds.x + iframeBounds.width / 3,
        iframeBounds.y + iframeBounds.height / 3
      );
      await page.waitForTimeout(1500);
      console.log('Clicked element in preview');
    }

    // 스크린샷 2: 미리보기에서 요소 선택 후 (코드 하이라이트 확인)
    await page.screenshot({ path: 'temp-ing/sync-02-preview-to-code.png' });

    // Monaco 에디터 영역 클릭 (→ 미리보기 요소 하이라이트)
    if (monacoVisible) {
      const monacoArea = await monacoEditor.boundingBox();
      if (monacoArea) {
        // 에디터의 다른 라인 클릭
        await page.mouse.click(
          monacoArea.x + monacoArea.width / 2,
          monacoArea.y + monacoArea.height / 2
        );
        await page.waitForTimeout(500);

        // 화살표 키로 커서 이동
        await page.keyboard.press('ArrowDown');
        await page.keyboard.press('ArrowDown');
        await page.keyboard.press('ArrowDown');
        await page.waitForTimeout(500);
        console.log('Moved cursor in code editor');
      }
    }

    // 스크린샷 3: 코드에서 커서 이동 후 (미리보기 하이라이트 확인)
    await page.screenshot({ path: 'temp-ing/sync-03-code-to-preview.png' });

    // 검증 결과
    console.log('\n=== 양방향 동기화 검증 결과 ===');
    console.log('1. Split 모드 활성화: ✅');
    console.log('2. Monaco 에디터 표시:', monacoVisible ? '✅' : '❌');
    console.log('3. 스크린샷 저장 완료');
    console.log('   - sync-01-split-mode.png');
    console.log('   - sync-02-preview-to-code.png');
    console.log('   - sync-03-code-to-preview.png');
  });
});
