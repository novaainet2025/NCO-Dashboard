/**
 * Debug Save Issue - 저장 문제 디버깅 테스트
 */

import { test, expect } from '@playwright/test';

const BASE_URL = 'http://localhost:6260';

test.setTimeout(120000);

test('미리보기 편집기 저장 문제 디버깅', async ({ page }) => {
  const consoleLogs: string[] = [];
  const apiCalls: { url: string; status: number; body: string }[] = [];

  // 모든 콘솔 로그 수집
  page.on('console', (msg) => {
    const text = msg.text();
    consoleLogs.push(`[${msg.type()}] ${text}`);
    if (text.includes('[PreviewEditor]') || text.includes('iframe') || text.includes('Script')) {
      console.log(`CONSOLE: ${text}`);
    }
  });

  // 페이지 에러 수집
  page.on('pageerror', (error) => {
    console.log(`PAGE ERROR: ${error.message}`);
  });

  // API 호출 모니터링
  page.on('response', async (response) => {
    if (response.url().includes('/api/downloader')) {
      try {
        const body = await response.text();
        apiCalls.push({
          url: response.url(),
          status: response.status(),
          body: body.substring(0, 500)
        });
      } catch {}
    }
  });

  // 1. 웹 다운로더 페이지로 이동
  console.log('\n=== 1. 웹 다운로더 페이지 이동 ===');
  await page.goto(`${BASE_URL}/web-downloader`, { waitUntil: 'domcontentloaded', timeout: 30000 });

  // React 앱이 완전히 로드될 때까지 대기
  await page.waitForSelector('table, [class*="download"], [class*="task"]', { timeout: 15000 }).catch(() => {
    console.log('테이블을 기다리는 중 타임아웃');
  });
  await page.waitForTimeout(3000);

  await page.screenshot({ path: 'temp-ing/debug-00-downloads-page.png', fullPage: true });

  // 2. 작업 카드 찾기 및 클릭 (테이블이 아닌 카드 UI)
  console.log('\n=== 2. 작업 카드 클릭 ===');

  // 작업 카드 선택 (미리보기 이미지가 있는 div를 찾음)
  const taskCards = page.locator('div:has(img):has-text("completed")');
  const cardCount = await taskCards.count();
  console.log(`작업 카드 수: ${cardCount}`);

  if (cardCount > 0) {
    // 첫 번째 카드 클릭
    await taskCards.first().click();
    await page.waitForTimeout(1500);
    console.log('첫 번째 작업 카드 클릭됨');
  } else {
    // 대안: URL이 포함된 카드 찾기
    const urlCards = page.locator('div:has-text("https://")');
    const urlCardCount = await urlCards.count();
    console.log(`URL 카드 수: ${urlCardCount}`);
    if (urlCardCount > 0) {
      await urlCards.first().click();
      await page.waitForTimeout(1500);
    }
  }

  await page.screenshot({ path: 'temp-ing/debug-01-task-selected.png', fullPage: true });

  // 3. 미리보기 버튼 클릭 (모달 열기)
  console.log('\n=== 3. 미리보기 버튼 클릭 ===');

  // 작업이 선택된 후 나타나는 미리보기 버튼 찾기 (눈 아이콘 버튼)
  const previewBtns = page.locator('button:has(svg)');
  let previewClicked = false;

  // 버튼 목록 확인
  const btnCount = await previewBtns.count();
  console.log(`SVG 버튼 수: ${btnCount}`);

  // 'Eye' 클래스가 있는 버튼 또는 미리보기 관련 버튼 찾기
  for (let i = 0; i < Math.min(btnCount, 30); i++) {
    const btn = previewBtns.nth(i);
    const title = await btn.getAttribute('title');
    const className = await btn.getAttribute('class');

    if (title?.includes('미리보기') || title?.includes('Preview') || title?.includes('보기') ||
        className?.includes('preview') || className?.includes('eye')) {
      console.log(`미리보기 버튼 발견: title="${title}"`);
      await btn.click();
      previewClicked = true;
      break;
    }
  }

  // 미리보기 버튼을 못 찾으면 첫 번째 작업 카드의 눈 아이콘 클릭 시도
  if (!previewClicked) {
    const eyeButton = page.locator('button').filter({ has: page.locator('svg.lucide-eye') }).first();
    if (await eyeButton.count() > 0) {
      console.log('눈 아이콘 버튼 발견');
      await eyeButton.click();
      previewClicked = true;
    }
  }

  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'temp-ing/debug-02-preview-modal.png', fullPage: true });

  // 4. 미리보기 모달에서 "편집" 버튼 클릭 (PreviewEditor 열기)
  console.log('\n=== 4. 편집 버튼 클릭 (PreviewEditor 열기) ===');

  // 모달 푸터의 편집 버튼 찾기 (bg-purple-600 클래스를 가진 편집 버튼)
  // 정확한 선택자: 모달 내 보라색 편집 버튼
  const modalEditBtn = page.locator('button.bg-purple-600:has-text("편집"), button:has-text("편집"):has(svg)').first();
  const editBtnCount = await page.locator('button:has-text("편집")').count();
  console.log(`편집 버튼 수: ${editBtnCount}`);

  if (await modalEditBtn.count() > 0) {
    console.log('모달 편집 버튼 발견');

    // JavaScript로 직접 클릭 (이벤트 버블링 우회)
    await page.evaluate(() => {
      // 편집 버튼 찾기 (보라색 배경, Wand2 아이콘이 있는 버튼)
      const buttons = document.querySelectorAll('button');
      for (const btn of buttons) {
        if (btn.textContent?.includes('편집') && btn.classList.contains('bg-purple-600')) {
          console.log('[Test] Clicking edit button via JS:', btn.className);
          btn.click();
          return;
        }
      }
      // 대체: 편집 텍스트가 있고 SVG가 있는 버튼
      for (const btn of buttons) {
        if (btn.textContent?.includes('편집') && btn.querySelector('svg')) {
          console.log('[Test] Clicking edit button (with SVG) via JS');
          btn.click();
          return;
        }
      }
    });
    await page.waitForTimeout(4000);

    // 확인: PreviewEditor가 열렸는지 체크
    const isPreviewEditorOpen = await page.locator('button:has-text("저장")').count() > 0 ||
                                  await page.locator('[class*="split"]').count() > 0;
    console.log(`PreviewEditor 열림: ${isPreviewEditorOpen ? 'O' : 'X'}`);

  } else {
    console.log('모달 편집 버튼을 찾지 못함');
    // 모든 편집 버튼 확인
    const allEditBtns = page.locator('button:has-text("편집")');
    const count = await allEditBtns.count();
    for (let i = 0; i < count; i++) {
      const className = await allEditBtns.nth(i).getAttribute('class');
      console.log(`  편집 버튼 ${i}: class="${className?.substring(0, 100)}"`);
    }
  }

  await page.screenshot({ path: 'temp-ing/debug-03-editor-open.png', fullPage: true });

  // 5. iframe 확인
  console.log('\n=== 5. iframe 상태 확인 ===');
  const iframes = page.locator('iframe');
  const iframeCount = await iframes.count();
  console.log(`iframe 수: ${iframeCount}`);

  if (iframeCount > 0) {
    const iframeElement = iframes.first();
    const box = await iframeElement.boundingBox();
    console.log(`iframe box: ${JSON.stringify(box)}`);

    // iframe 속성 확인
    const src = await iframeElement.getAttribute('src');
    const srcdoc = await iframeElement.getAttribute('srcdoc');
    console.log(`iframe src: ${src?.substring(0, 100)}`);
    console.log(`iframe srcdoc: ${srcdoc ? 'exists (' + srcdoc.length + ' chars)' : 'none'}`);

    // iframe 내 스크립트 주입 여부 확인
    await page.waitForTimeout(2000);

    // 6. iframe 클릭 (재시도 로직 포함)
    console.log('\n=== 6. iframe 내 요소 클릭 ===');
    if (box) {
      let elementSelected = false;
      const maxRetries = 5;

      for (let retry = 0; retry < maxRetries && !elementSelected; retry++) {
        // 다양한 위치 클릭 시도
        const positions = [
          { x: box.x + box.width / 2, y: box.y + box.height / 3 },
          { x: box.x + box.width / 3, y: box.y + box.height / 4 },
          { x: box.x + box.width * 0.6, y: box.y + box.height / 2 },
          { x: box.x + 100, y: box.y + 150 },
          { x: box.x + box.width / 2, y: box.y + 200 }
        ];

        const pos = positions[retry % positions.length];
        console.log(`클릭 시도 ${retry + 1}: (${pos.x.toFixed(0)}, ${pos.y.toFixed(0)})`);

        await page.mouse.click(pos.x, pos.y);
        await page.waitForTimeout(1500);

        // element-selected 메시지 확인
        elementSelected = consoleLogs.some(log => log.includes('element-selected'));

        if (elementSelected) {
          console.log(`요소 선택 성공 (시도 ${retry + 1})`);
        }
      }

      if (!elementSelected) {
        console.log('모든 클릭 시도 실패 - 강제 요소 선택 시도');
        // JavaScript로 직접 첫 번째 요소 선택 시도
        await page.evaluate(() => {
          const iframe = document.querySelector('iframe');
          if (iframe?.contentWindow) {
            const doc = iframe.contentDocument || iframe.contentWindow.document;
            const firstDiv = doc.querySelector('div.framer-olurd9, section > div, main > div > div');
            if (firstDiv) {
              firstDiv.classList.add('preview-selected');
              firstDiv.dispatchEvent(new MouseEvent('click', { bubbles: true }));
            }
          }
        });
        await page.waitForTimeout(1000);
      }
    }

    await page.screenshot({ path: 'temp-ing/debug-03-element-clicked.png', fullPage: true });
  }

  // 7. 콘솔 로그 분석
  console.log('\n=== 7. 콘솔 로그 분석 ===');
  const previewEditorLogs = consoleLogs.filter(log => log.includes('[PreviewEditor]'));
  console.log(`[PreviewEditor] 로그 수: ${previewEditorLogs.length}`);
  previewEditorLogs.slice(-20).forEach(log => console.log(`  ${log}`));

  // 8. 핵심 이벤트 확인
  console.log('\n=== 8. 핵심 이벤트 확인 ===');
  const hasElementSelected = consoleLogs.some(log => log.includes('element-selected'));
  const hasScriptInjection = consoleLogs.some(log => log.includes('Injecting script') || log.includes('Script injection'));
  const hasEditorReady = consoleLogs.some(log => log.includes('editor-ready'));

  console.log(`스크립트 주입 시도: ${hasScriptInjection ? 'O' : 'X'}`);
  console.log(`에디터 준비됨: ${hasEditorReady ? 'O' : 'X'}`);
  console.log(`요소 선택됨: ${hasElementSelected ? 'O' : 'X'}`);

  // 9. React 상태 확인 (가능한 경우)
  console.log('\n=== 9. 편집기 상태 확인 ===');
  const editorState = await page.evaluate(() => {
    // DOM에서 편집 패널 찾기
    const propertyPanel = document.querySelector('[class*="PropertyPanel"], [class*="property"]');
    const selectedIndicator = document.querySelector('.preview-selected, [class*="selected"]');
    const saveButton = Array.from(document.querySelectorAll('button'))
      .find(btn => btn.textContent?.includes('저장') || btn.textContent?.includes('Save'));

    return {
      hasPropertyPanel: !!propertyPanel,
      hasSelectedIndicator: !!selectedIndicator,
      saveButtonText: saveButton?.textContent || 'not found',
      bodyClassList: document.body.className
    };
  });
  console.log('편집기 상태:', JSON.stringify(editorState, null, 2));

  // 10. 삭제 및 저장 테스트
  console.log('\n=== 10. 삭제 및 저장 테스트 ===');

  // "요소 삭제" 버튼 찾기 (PreviewEditor 우측 패널의 빨간색 삭제 버튼)
  const deleteElementBtn = page.locator('button:has-text("요소 삭제")').first();

  if (await deleteElementBtn.count() > 0 && await deleteElementBtn.isVisible()) {
    console.log('요소 삭제 버튼 발견');

    // 버튼 상태 확인
    const isDisabled = await deleteElementBtn.isDisabled();
    console.log(`버튼 disabled 상태: ${isDisabled}`);

    if (!isDisabled) {
      await deleteElementBtn.click({ force: true });
      await page.waitForTimeout(1500);
      console.log('요소 삭제 버튼 클릭됨');
    } else {
      console.log('버튼이 비활성화되어 있음');
    }
  } else {
    console.log('요소 삭제 버튼 미발견');

    // 대안: 버튼 텍스트로 검색
    const allBtns = page.locator('button');
    const count = await allBtns.count();
    console.log(`총 버튼 수: ${count}`);

    for (let i = 0; i < Math.min(count, 50); i++) {
      const btn = allBtns.nth(i);
      const text = await btn.textContent();
      if (text?.includes('삭제') || text?.includes('Delete')) {
        console.log(`삭제 관련 버튼 발견: "${text?.trim()}"`);
      }
    }
  }

  // 콘솔 로그 확인
  const logsAfterDelete = consoleLogs.filter(l => l.includes('[PreviewEditor]'));
  console.log('삭제 후 콘솔 로그 수:', logsAfterDelete.length);

  // 삭제 관련 로그 확인
  const deleteRelatedLogs = consoleLogs.filter(l =>
    l.includes('deleteElement') || l.includes('delete') || l.includes('addModification')
  );
  console.log('삭제 관련 로그:');
  deleteRelatedLogs.forEach(l => console.log('  ' + l));

  // 11. 저장 버튼 클릭
  console.log('\n=== 11. 저장 버튼 클릭 ===');

  // 저장 버튼은 수정사항이 있으면 숫자를 표시 (예: "1"), 없으면 "저장"
  // title 속성으로 찾는 것이 안정적
  const saveBtn = page.locator('button[title*="저장"], button:has-text("저장"), button:has-text("Save")').first();

  const saveBtnCount = await saveBtn.count();
  console.log(`저장 버튼 수: ${saveBtnCount}`);

  if (saveBtnCount > 0) {
    // 버튼 텍스트 및 title 확인
    const btnText = await saveBtn.textContent();
    const btnTitle = await saveBtn.getAttribute('title');
    console.log(`저장 버튼 텍스트: "${btnText?.trim()}", title: "${btnTitle}"`);

    // API 응답 대기
    const responsePromise = page.waitForResponse(
      res => res.url().includes('modifications') || res.url().includes('save') || res.url().includes('apply'),
      { timeout: 15000 }
    ).catch(() => null);

    await saveBtn.click({ force: true });
    console.log('저장 버튼 클릭됨!');

    const response = await responsePromise;
    if (response) {
      console.log(`저장 API 응답: ${response.status()}`);
      const body = await response.text().catch(() => '');
      console.log(`응답 내용: ${body.substring(0, 200)}`);
    } else {
      console.log('저장 API 응답 없음 (modifications가 비어있을 수 있음)');
    }
  }

  const deleteLogFound = consoleLogs.some(log =>
    log.includes('deleteElement') || log.includes('addModification') || log.includes('Deleting element')
  );
  console.log(`deleteElement 호출됨: ${deleteLogFound ? 'O' : 'X'}`);

  await page.screenshot({ path: 'temp-ing/debug-04-after-delete.png', fullPage: true });

  // 10. 최종 진단
  console.log('\n========== 최종 진단 ==========');
  if (!hasScriptInjection) {
    console.log('>>> 문제: 스크립트 주입이 시도되지 않음');
    console.log('>>> 가능한 원인: useEffect가 실행되지 않았거나, iframe 접근 불가');
  } else if (!hasEditorReady) {
    console.log('>>> 문제: 에디터가 준비되지 않음');
    console.log('>>> 가능한 원인: 스크립트가 주입되었지만 초기화 실패');
  } else if (!hasElementSelected) {
    console.log('>>> 문제: 요소 선택이 되지 않음');
    console.log('>>> 가능한 원인: 클릭 이벤트가 iframe으로 전달되지 않음 또는 postMessage 실패');
  } else {
    console.log('>>> 요소 선택까지 정상 작동');
    if (!deleteLogFound) {
      console.log('>>> 문제: deleteElement가 호출되지 않음');
      console.log('>>> 가능한 원인: 키보드 이벤트 핸들러 또는 selectedElement 상태 문제');
    }
  }

  // 모든 [PreviewEditor] 로그 출력
  console.log('\n========== 전체 PreviewEditor 로그 ==========');
  previewEditorLogs.forEach(log => console.log(log));
});
