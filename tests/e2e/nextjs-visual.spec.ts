import { test, expect } from '@playwright/test';

test.setTimeout(120000);

test('Next.js 탭 및 편집기 시각적 확인', async ({ page }) => {
  // 1. Web Downloader 페이지 로드
  console.log('1. Web Downloader 페이지 로드...');
  await page.goto('/web-downloader');
  await page.waitForLoadState('domcontentloaded');
  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'temp-ing/nextjs-1-downloads-tab.png' });

  // 2. Next.js 탭 클릭
  console.log('2. Next.js 탭 클릭...');
  await page.click('button:has-text("Next.js")');
  // 로딩 완료 대기
  await page.waitForSelector('text=새로고침', { timeout: 10000 });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'temp-ing/nextjs-2-nextjs-tab.png' });

  // 3. 프로젝트가 있는지 확인 (N 로고가 있는 카드)
  const projectCards = await page.locator('div:has(span:text("N"))').filter({ has: page.locator('text=App Router') }).all();
  console.log(`   발견된 프로젝트: ${projectCards.length}개`);

  if (projectCards.length > 0) {
    // 4. 첫 번째 프로젝트 클릭
    console.log('3. 프로젝트 선택...');
    await projectCards[0].click();
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'temp-ing/nextjs-3-project-selected.png' });

    // 5. 편집 버튼 클릭 (카드 내부)
    console.log('4. 편집 버튼 클릭...');
    // 카드 내부의 편집 버튼
    const editBtn = page.getByRole('button', { name: /편집/ }).first();
    const editBtnCount = await editBtn.count();
    console.log(`   편집 버튼 발견: ${editBtnCount}개`);

    if (editBtnCount > 0) {
      await editBtn.click();
      await page.waitForTimeout(3000);
      await page.screenshot({ path: 'temp-ing/nextjs-4-editor-open.png' });
      console.log('   편집기 열림');

      // 6. 파일 선택
      console.log('5. 파일 선택...');
      const fileItem = page.locator('text=page.tsx').first();
      if (await fileItem.isVisible()) {
        await fileItem.click();
        await page.waitForTimeout(1500);
      }
      await page.screenshot({ path: 'temp-ing/nextjs-5-file-selected.png' });

      // 7. Dev Server UI 확인
      console.log('6. Dev Server UI 확인...');
      await page.screenshot({ path: 'temp-ing/nextjs-6-dev-server-ui.png' });

      // 닫기
      const closeBtn = page.locator('button:has(.lucide-x)').first();
      if (await closeBtn.count() > 0) {
        await closeBtn.click();
      }
    } else {
      console.log('   편집 버튼을 찾을 수 없습니다');
    }
  } else {
    console.log('   프로젝트가 없습니다 - 빈 상태 캡처');
    await page.screenshot({ path: 'temp-ing/nextjs-3-no-projects.png' });
  }

  console.log('완료!');
});
