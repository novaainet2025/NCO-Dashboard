import { test, expect } from '@playwright/test';

test('요소 선택 시 속성 패널 표시 확인', async ({ page }) => {
  // 콘솔 로그 수집
  const consoleMessages: { type: string; text: string }[] = [];
  page.on('console', (msg) => {
    consoleMessages.push({ type: msg.type(), text: msg.text() });
  });

  // 대시보드 접속
  await page.goto('http://localhost:6260');
  await page.waitForLoadState('domcontentloaded');
  await page.waitForTimeout(2000);

  // 랜딩 페이지 건너뛰기
  const launchBtn = page
    .locator('button:has-text("Launch Dashboard"), button:has-text("Get Started")')
    .first();
  if ((await launchBtn.count()) > 0) {
    await launchBtn.click();
    await page.waitForTimeout(2000);
  }

  // Web Downloader로 이동
  const webDownloaderLink = page.locator('button:has-text("Web Downloader")').first();
  if ((await webDownloaderLink.count()) > 0) {
    await webDownloaderLink.click();
    await page.waitForTimeout(3000);
  }

  // 에러 발생 시 Try Again 클릭
  let hasError = (await page.locator('text=Something went wrong').count()) > 0;
  if (hasError) {
    console.log('Initial error detected, clicking Try Again...');
    const tryAgainBtn = page.locator('button:has-text("Try Again")');
    if ((await tryAgainBtn.count()) > 0) {
      await tryAgainBtn.click();
      await page.waitForTimeout(3000);
    }
  }

  // 스크린샷 1: Web Downloader 페이지
  await page.screenshot({ path: 'temp-ing/prop-panel-1-webdownloader.png' });
  console.log('\n=== Step 1: Web Downloader Page ===');

  // 다운로드 태스크 행 선택
  const taskRow = page
    .locator('tr, [class*="task"], [class*="item"]')
    .filter({
      hasText: /framer|webflow/i,
    })
    .first();

  if ((await taskRow.count()) > 0) {
    const taskText = await taskRow.textContent();
    console.log('Found task row:', taskText?.slice(0, 80));
    await taskRow.click();
    await page.waitForTimeout(1500);
  } else {
    const tableRows = page.locator('tbody tr').filter({ hasText: /http/ });
    if ((await tableRows.count()) > 0) {
      await tableRows.first().click();
      await page.waitForTimeout(1500);
    }
  }

  // 스크린샷 2: 태스크 선택 후
  await page.screenshot({ path: 'temp-ing/prop-panel-2-task-selected.png' });
  console.log('\n=== Step 2: Task Selected ===');

  // "편집" 버튼 찾기
  const editButtonAlt = page.locator('button:has-text("편집"):not(:has-text("미리보기"))').first();

  let editorOpened = false;
  if ((await editButtonAlt.count()) > 0 && (await editButtonAlt.isVisible())) {
    console.log('Clicking 편집 button...');
    await editButtonAlt.click();
    await page.waitForTimeout(4000);
    editorOpened = true;
  }

  // 스크린샷 3: 편집 모드
  await page.screenshot({ path: 'temp-ing/prop-panel-3-editor.png' });
  console.log('\n=== Step 3: Editor Mode ===');
  console.log('Editor opened:', editorOpened);

  // iframe 확인
  const iframes = page.frameLocator('iframe').first();

  // iframe 내부 요소 클릭 시도
  try {
    // iframe이 로드될 때까지 대기
    await page.waitForTimeout(3000);

    // iframe 내부에서 클릭 가능한 요소 찾기
    const frameLocator = page.frameLocator('iframe');

    // 여러 가지 요소 시도
    const clickableSelectors = [
      'header',
      'nav',
      'section',
      'h1',
      'button',
      'a',
      'div.hero',
      'main',
    ];
    let clicked = false;

    for (const selector of clickableSelectors) {
      try {
        const element = frameLocator.locator(selector).first();
        const elementCount = await element.count();
        if (elementCount > 0) {
          await element.click({ timeout: 3000 });
          clicked = true;
          console.log(`Clicked element in iframe: ${selector}`);
          break;
        }
      } catch (e) {
        continue;
      }
    }

    if (!clicked) {
      // 좌표로 클릭 시도
      console.log('Trying coordinate-based click...');
      const iframe = page.locator('iframe').first();
      const box = await iframe.boundingBox();
      if (box) {
        // iframe 중앙 클릭
        await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
        clicked = true;
        console.log('Clicked iframe center at:', box.x + box.width / 2, box.y + box.height / 2);
      }
    }

    await page.waitForTimeout(2000);
    console.log('Element clicked:', clicked);
  } catch (e) {
    console.log('iframe interaction error:', e instanceof Error ? e.message : String(e));
  }

  // 스크린샷 4: 요소 선택 후
  await page.screenshot({ path: 'temp-ing/prop-panel-4-element-selected.png' });

  // 속성 패널 확인
  console.log('\n=== Step 4: Property Panel Check ===');

  const propertyPanelSelectors = [
    '[class*="PropertyPanel"]',
    '[class*="property-panel"]',
    '[class*="props-panel"]',
    '[class*="PropsPanel"]',
    '[class*="inspector"]',
    '[class*="Inspector"]',
    '[class*="element-panel"]',
    '[class*="style-panel"]',
    '[class*="StylePanel"]',
    '[data-testid*="property"]',
    '[data-testid*="inspector"]',
    '[class*="right-panel"]',
    '[class*="RightPanel"]',
  ];

  let propertyPanelFound = false;
  for (const selector of propertyPanelSelectors) {
    const panel = page.locator(selector);
    const count = await panel.count();
    if (count > 0) {
      const isVisible = await panel
        .first()
        .isVisible()
        .catch(() => false);
      if (isVisible) {
        propertyPanelFound = true;
        console.log(`Found property panel: ${selector}`);
        break;
      }
    }
  }

  // 속성 관련 텍스트 검색 - 더 구체적으로
  const styleKeywords = [
    '스타일',
    'Style',
    '속성',
    'Property',
    'Layout',
    'Size',
    'Width',
    'Height',
    'Position',
    'Color',
    'Font',
    'Margin',
    'Padding',
    'Typography',
    'Background',
    'Border',
    '레이아웃',
    '배경',
    '테두리',
    '크기',
  ];
  const foundKeywords: string[] = [];
  for (const keyword of styleKeywords) {
    const found = await page.locator(`text=${keyword}`).count();
    if (found > 0) {
      foundKeywords.push(keyword);
    }
  }
  console.log('Style-related keywords found:', foundKeywords.join(', ') || 'None');

  // 선택된 요소 정보 확인
  const selectedElementInfo = await page
    .locator('text=/선택된 요소|Selected Element|<[A-Z]+>|tagName/i')
    .count();
  console.log('Selected element info visible:', selectedElementInfo > 0);

  // editMode 상태 확인 - 스타일 버튼이 활성화되어 있는지
  const styleButtonActive = await page.locator('button.bg-purple-600:has(svg)').count();
  console.log('Style button active (purple):', styleButtonActive > 0);

  // 모든 패널 정보 출력
  const visiblePanels = await page
    .locator('aside, [class*="panel"], [class*="Panel"]')
    .evaluateAll((els) =>
      els
        .filter((el) => {
          const rect = el.getBoundingClientRect();
          const style = window.getComputedStyle(el);
          return (
            rect.width > 100 &&
            rect.height > 100 &&
            style.display !== 'none' &&
            style.visibility !== 'hidden'
          );
        })
        .map((el) => ({
          class: el.className.slice(0, 100),
          width: Math.round(el.getBoundingClientRect().width),
          height: Math.round(el.getBoundingClientRect().height),
          text: el.textContent?.slice(0, 100),
        }))
    );
  console.log('\nAll visible panels:', JSON.stringify(visiblePanels, null, 2));

  // 콘솔 에러 확인
  const errors = consoleMessages.filter((m) => m.type === 'error');
  console.log('Console errors:', errors.length);
  if (errors.length > 0 && errors.length <= 5) {
    console.log(
      'Error samples:',
      errors.slice(0, 3).map((e) => e.text.slice(0, 100))
    );
  }

  // 최종 스크린샷
  await page.screenshot({ path: 'temp-ing/prop-panel-5-final.png', fullPage: true });

  // 결과 요약
  console.log('\n=== SUMMARY ===');
  console.log('1. Editor opened:', editorOpened);
  console.log('2. Property Panel found:', propertyPanelFound);
  console.log('3. Style keywords found:', foundKeywords.length);
  console.log('4. Selected element info visible:', selectedElementInfo > 0);
  console.log('5. Console errors:', errors.length);

  if (!propertyPanelFound && editorOpened) {
    console.log('\n*** ISSUE: Property Panel may not be visible ***');
    console.log('Check temp-ing/prop-panel-*.png screenshots for visual verification');
  }
});
