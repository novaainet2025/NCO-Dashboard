import { test, expect } from '@playwright/test';

test.describe('Skill & Component Library Debug', () => {
  test('스킬/컴포넌트 라이브러리 직접 확인', async ({ page }) => {
    // 콘솔 에러 수집
    const consoleErrors: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.goto('http://localhost:6260/web-downloader');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(3000);

    // 스크린샷 1: 초기 상태
    await page.screenshot({ path: 'temp-ing/debug-wd-1-initial.png', fullPage: true });

    // Web Downloader 페이지 확인
    const pageTitle = await page.locator('h1, h2').filter({ hasText: 'Web Downloader' }).first();
    await expect(pageTitle).toBeVisible({ timeout: 10000 });
    console.log('Web Downloader 페이지 확인됨');

    // 탭 버튼들 확인 (border-b-2 클래스를 가진 탭 버튼들)
    const tabContainer = page.locator('.flex.items-center.gap-1.border-b.border-border').first();
    const skillTabBtn = tabContainer.locator('button').filter({ hasText: '스킬 라이브러리' });
    const compTabBtn = tabContainer.locator('button').filter({ hasText: '컴포넌트' });

    console.log('스킬 탭 버튼 존재:', await skillTabBtn.count());
    console.log('컴포넌트 탭 버튼 존재:', await compTabBtn.count());

    // 1. 스킬 라이브러리 탭 클릭
    if (await skillTabBtn.count() > 0) {
      await skillTabBtn.click();
      await page.waitForTimeout(5000);
      await page.screenshot({ path: 'temp-ing/debug-wd-2-skill-tab.png', fullPage: true });

      // 스킬 라이브러리 컴포넌트 확인
      const skillLibraryHeader = page.locator('h2').filter({ hasText: 'Skill Library' });
      const skillBadge = page.locator('text=/\\d+ skills/');
      const loadingSpinner = page.locator('.animate-spin').first();

      console.log('Skill Library 헤더:', await skillLibraryHeader.count());
      console.log('스킬 배지:', await skillBadge.textContent().catch(() => 'not found'));
      console.log('로딩 스피너:', await loadingSpinner.count());

      // 스킬 그룹 확인 (카테고리별 그룹)
      const skillGroups = page.locator('.bg-card.rounded-lg.overflow-hidden');
      console.log('스킬 그룹 수:', await skillGroups.count());
    } else {
      console.log('스킬 탭 버튼을 찾지 못함');
    }

    // 2. 컴포넌트 탭 클릭
    if (await compTabBtn.count() > 0) {
      await compTabBtn.click();
      await page.waitForTimeout(5000);
      await page.screenshot({ path: 'temp-ing/debug-wd-3-comp-tab.png', fullPage: true });

      // 컴포넌트 라이브러리 헤더 확인
      const compHeader = page.locator('h1').filter({ hasText: 'Component Library' });
      const compBadge = page.locator('text=/\\d+ components/');

      console.log('Component Library 헤더:', await compHeader.count());
      console.log('컴포넌트 배지:', await compBadge.textContent().catch(() => 'not found'));

      // 컴포넌트 카드 확인
      const compCards = page.locator('.grid > div').filter({ has: page.locator('[class*="bg-card"]') });
      console.log('컴포넌트 카드 수:', await compCards.count());
    } else {
      console.log('컴포넌트 탭 버튼을 찾지 못함');
    }

    // API 직접 테스트
    const skillApiResult = await page.evaluate(async () => {
      const res = await fetch('/api/downloader/skills/list');
      const data = await res.json();
      return { success: data.success, count: data.skills?.length || 0 };
    });
    console.log('Skills API:', skillApiResult);

    const compApiResult = await page.evaluate(async () => {
      const res = await fetch('/api/web-downloader/components/registry');
      const data = await res.json();
      return { success: data.success, count: data.components?.length || 0 };
    });
    console.log('Components API:', compApiResult);

    // 콘솔 에러
    if (consoleErrors.length > 0) {
      console.log('Console Errors:', consoleErrors.slice(0, 5));
    }

    // 검증
    expect(skillApiResult.success).toBe(true);
    expect(compApiResult.success).toBe(true);
  });

  test('컴포넌트 라이브러리 렌더링 문제 분석', async ({ page }) => {
    await page.goto('http://localhost:6260/web-downloader');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);

    // 컴포넌트 탭으로 직접 이동
    const compTabBtn = page.locator('button.px-4.py-2').filter({ hasText: '컴포넌트' });
    if (await compTabBtn.count() > 0) {
      await compTabBtn.click();
      await page.waitForTimeout(8000); // 충분히 대기
    }

    // 스크린샷
    await page.screenshot({ path: 'temp-ing/debug-wd-comp-detail.png', fullPage: true });

    // 상세 DOM 분석
    const domAnalysis = await page.evaluate(() => {
      // ComponentLibrary 루트 찾기
      const componentLibrary = document.querySelector('.flex.flex-col.h-full.bg-background');
      const header = document.querySelector('h1');
      const badge = document.querySelector('[class*="purple-600"][class*="rounded-full"]');
      const grid = document.querySelector('.grid');
      const loadingSpinner = document.querySelector('.animate-spin');
      const errorText = document.querySelector('[class*="text-red"]');
      const noComponentsMsg = document.body.textContent?.includes('No components found');

      return {
        hasComponentLibrary: !!componentLibrary,
        headerText: header?.textContent || 'no header',
        badgeText: badge?.textContent || 'no badge',
        hasGrid: !!grid,
        gridChildCount: grid?.children.length || 0,
        isLoading: !!loadingSpinner,
        hasError: !!errorText,
        errorText: errorText?.textContent || null,
        showsNoComponents: noComponentsMsg,
      };
    });
    console.log('DOM Analysis:', JSON.stringify(domAnalysis, null, 2));

    // React state 확인 (전역 변수로 노출된 경우)
    const stateInfo = await page.evaluate(() => {
      // @ts-ignore
      const root = document.querySelector('#root');
      return {
        rootExists: !!root,
        rootChildCount: root?.children.length || 0,
      };
    });
    console.log('State Info:', stateInfo);
  });
});
