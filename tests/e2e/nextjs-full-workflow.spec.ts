import { test, expect } from '@playwright/test';

test.setTimeout(180000);

test('Next.js 마이그레이션 전체 워크플로우 테스트', async ({ page }) => {
  // 1. Web Downloader 페이지 로드
  console.log('1. Web Downloader 페이지 로드...');
  await page.goto('/web-downloader');
  await page.waitForLoadState('domcontentloaded');
  await page.waitForTimeout(2000);

  // 2. Next.js 탭 클릭
  console.log('2. Next.js 탭 클릭...');
  await page.click('button:has-text("Next.js")');
  await page.waitForSelector('text=새로고침', { timeout: 10000 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'temp-ing/nextjs-workflow-1-tab.png' });

  // 3. 프로젝트 확인
  const projectCards = await page.locator('div:has(span:text("N"))').filter({ has: page.locator('text=App Router') }).all();
  console.log(`   발견된 프로젝트: ${projectCards.length}개`);

  if (projectCards.length === 0) {
    console.log('   프로젝트가 없습니다 - 테스트 종료');
    return;
  }

  // 4. 첫 번째 프로젝트 선택 및 편집
  console.log('3. 프로젝트 선택 및 편집...');
  await projectCards[0].click();
  await page.waitForTimeout(500);

  const editBtn = page.getByRole('button', { name: /편집/ }).first();
  if (await editBtn.count() > 0) {
    await editBtn.click();
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'temp-ing/nextjs-workflow-2-editor.png' });

    // 5. AI 분석 버튼 확인
    console.log('4. AI 분석/수정/검증 버튼 확인...');
    // 한글 버튼 텍스트 매칭
    const analyzeBtn = page.locator('button').filter({ hasText: '분석' }).first();
    const fixBtn = page.locator('button').filter({ hasText: '수정' }).first();
    const validateBtn = page.locator('button').filter({ hasText: '검증' }).first();
    const smartStartBtn = page.locator('button').filter({ hasText: '스마트 시작' }).first();

    expect(await analyzeBtn.isVisible()).toBeTruthy();
    expect(await fixBtn.isVisible()).toBeTruthy();
    expect(await validateBtn.isVisible()).toBeTruthy();
    expect(await smartStartBtn.isVisible()).toBeTruthy();
    console.log('   AI 분석/수정/검증/스마트시작 버튼 확인됨');

    // 6. 분석 버튼 클릭
    console.log('5. AI 분석 실행...');
    await analyzeBtn.click();
    await page.waitForTimeout(3000);
    await page.screenshot({ path: 'temp-ing/nextjs-workflow-3-analysis.png' });

    // 7. 분석 결과 패널 확인
    const analysisPanel = page.locator('text=AI 분석 결과');
    if (await analysisPanel.count() > 0) {
      console.log('   분석 결과 패널 표시됨');

      // 에러/경고 수 확인
      const errorBadge = page.locator('text=/에러: \\d+/');
      const warningBadge = page.locator('text=/경고: \\d+/');

      if (await errorBadge.count() > 0) {
        const errorText = await errorBadge.first().textContent();
        console.log(`   ${errorText}`);
      }
      if (await warningBadge.count() > 0) {
        const warningText = await warningBadge.first().textContent();
        console.log(`   ${warningText}`);
      }
    }

    // 8. AI 자동 수정 실행
    console.log('6. AI 자동 수정 실행...');
    await fixBtn.click();
    await page.waitForTimeout(5000);
    await page.screenshot({ path: 'temp-ing/nextjs-workflow-4-fix.png' });

    // 수정 결과 확인
    const fixedCount = page.locator('text=/\\d+개 수정됨/');
    if (await fixedCount.count() > 0) {
      const fixText = await fixedCount.first().textContent();
      console.log(`   ${fixText}`);
    }

    // 9. 빌드 검증 실행
    console.log('7. 빌드 검증 실행...');
    await validateBtn.click();
    await page.waitForTimeout(10000); // npm install 시간 고려
    await page.screenshot({ path: 'temp-ing/nextjs-workflow-5-validate.png' });

    // TypeScript 검증 결과 확인
    const tsResult = page.locator('text=/TypeScript (통과|에러)/');
    if (await tsResult.count() > 0) {
      const tsText = await tsResult.first().textContent();
      console.log(`   ${tsText}`);
    }

    // 10. 파일 트리 확인
    console.log('8. 파일 트리 확인...');
    const fileItems = await page.locator('.lucide-file-code').all();
    console.log(`   파일 ${fileItems.length}개 표시됨`);

    // 11. page.tsx 선택 (있다면)
    const pageTsx = page.locator('text=page.tsx').first();
    if (await pageTsx.count() > 0) {
      console.log('9. page.tsx 파일 선택...');
      await pageTsx.click();
      await page.waitForTimeout(1500);
      await page.screenshot({ path: 'temp-ing/nextjs-workflow-6-file-selected.png' });
    }

    // 12. 최종 스크린샷
    await page.screenshot({ path: 'temp-ing/nextjs-workflow-7-final.png' });
    console.log('   테스트 완료!');

    // 닫기
    const closeBtn = page.locator('button:has(.lucide-x)').first();
    if (await closeBtn.count() > 0) {
      await closeBtn.click();
    }
  } else {
    console.log('   편집 버튼을 찾을 수 없습니다');
    await page.screenshot({ path: 'temp-ing/nextjs-workflow-no-edit-btn.png' });
  }
});

test('Next.js 스마트 시작 테스트', async ({ page }) => {
  // 1. Web Downloader 페이지 로드
  console.log('1. Web Downloader 페이지 로드...');
  await page.goto('/web-downloader');
  await page.waitForLoadState('domcontentloaded');
  await page.waitForTimeout(2000);

  // 2. Next.js 탭 클릭
  await page.click('button:has-text("Next.js")');
  await page.waitForSelector('text=새로고침', { timeout: 10000 });
  await page.waitForTimeout(1500);

  // 3. 프로젝트 확인 및 편집
  const projectCards = await page.locator('div:has(span:text("N"))').filter({ has: page.locator('text=App Router') }).all();
  if (projectCards.length === 0) {
    console.log('   프로젝트가 없습니다 - 테스트 종료');
    return;
  }

  await projectCards[0].click();
  await page.waitForTimeout(500);

  const editBtn = page.getByRole('button', { name: /편집/ }).first();
  if (await editBtn.count() > 0) {
    await editBtn.click();
    await page.waitForTimeout(2000);

    // 4. 스마트 시작 버튼 클릭
    console.log('2. 스마트 시작 버튼 클릭...');
    const smartStartBtn = page.locator('button').filter({ hasText: '스마트 시작' }).first();
    await smartStartBtn.click();
    await page.screenshot({ path: 'temp-ing/nextjs-smart-1-started.png' });

    // 5. 분석 → 수정 → 검증 프로세스 대기
    console.log('3. 스마트 시작 프로세스 대기...');
    await page.waitForTimeout(5000);
    await page.screenshot({ path: 'temp-ing/nextjs-smart-2-processing.png' });

    // 6. 분석 패널 확인
    const analysisPanel = page.locator('text=AI 분석 결과');
    if (await analysisPanel.count() > 0) {
      console.log('   분석 결과 패널 표시됨');
    }

    // 7. 더 대기 (검증 완료까지)
    await page.waitForTimeout(15000);
    await page.screenshot({ path: 'temp-ing/nextjs-smart-3-complete.png' });

    // 8. Dev Server 상태 확인
    const devServerRunning = page.locator('text=:31').first();
    const devServerStarting = page.locator('text=시작 중...');

    if (await devServerRunning.count() > 0) {
      console.log('   Dev Server 실행 중!');
    } else if (await devServerStarting.count() > 0) {
      console.log('   Dev Server 시작 중...');
    } else {
      console.log('   Dev Server가 시작되지 않음 (에러 있을 수 있음)');
    }

    await page.screenshot({ path: 'temp-ing/nextjs-smart-4-final.png' });

    // 닫기
    const closeBtn = page.locator('button:has(.lucide-x)').first();
    if (await closeBtn.count() > 0) {
      await closeBtn.click();
    }
  }
});
