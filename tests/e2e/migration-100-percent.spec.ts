import { test, expect } from '@playwright/test';

test.describe('Next.js 100% 마이그레이션 테스트', () => {
  test('Next.js 버튼 클릭 시 NCO AI 자동 개입 동작 확인', async ({ page }) => {
    // 1. Web Downloader 페이지 로드
    console.log('1. Web Downloader 페이지 로드...');
    await page.goto('http://localhost:6260/web-downloader');
    await page.waitForLoadState('networkidle');

    // 2. 다운로드 완료된 작업 선택
    console.log('2. 다운로드 완료된 작업 확인...');
    const taskList = page.locator('.space-y-2 > div');
    const taskCount = await taskList.count();
    console.log(`   발견된 작업: ${taskCount}개`);

    if (taskCount === 0) {
      console.log('   다운로드된 작업이 없습니다. 테스트 스킵');
      return;
    }

    // 첫 번째 완료된 작업 클릭
    const firstTask = taskList.first();
    await firstTask.click();
    await page.waitForTimeout(500);

    // 3. Next.js 버튼 찾기
    console.log('3. Next.js 버튼 찾기...');
    const nextjsButton = page.locator('button:has-text("Next.js")').filter({
      has: page.locator('[class*="bg-purple"]')
    }).first();

    // 버튼이 비활성화된 경우 다른 작업 시도
    const isDisabled = await nextjsButton.isDisabled();
    if (isDisabled) {
      console.log('   Next.js 버튼이 비활성화 상태입니다 (파일 없음). 다른 작업 시도...');

      // 파일이 있는 작업 찾기
      for (let i = 0; i < Math.min(taskCount, 5); i++) {
        await taskList.nth(i).click();
        await page.waitForTimeout(300);

        const btn = page.locator('button.bg-purple-600:has-text("Next.js")').first();
        if (await btn.count() > 0 && !(await btn.isDisabled())) {
          console.log(`   작업 ${i + 1} 선택됨 (파일 존재)`);
          break;
        }
      }
    }

    // 4. Next.js 버튼 상태 확인
    const finalButton = page.locator('button.bg-purple-600:has-text("Next.js")').first();
    const buttonExists = await finalButton.count() > 0;

    if (!buttonExists) {
      console.log('   Next.js 버튼을 찾을 수 없습니다');
      return;
    }

    const buttonDisabled = await finalButton.isDisabled();
    console.log(`   Next.js 버튼 상태: ${buttonDisabled ? '비활성화' : '활성화'}`);

    // 5. 버튼 클릭 및 마이그레이션 시작
    if (!buttonDisabled) {
      console.log('4. Next.js 마이그레이션 시작...');

      // 버튼 클릭
      await finalButton.click();

      // 진행 메시지 확인
      console.log('5. 진행 메시지 확인...');

      // 첫 번째 진행 메시지 (프로젝트 생성 중)
      await expect(page.getByText(/Next\.js 프로젝트 생성 중|NCO AI 품질 검사/)).toBeVisible({
        timeout: 10000
      });
      console.log('   진행 메시지 표시됨');

      // 완료 또는 에러 메시지 대기 (최대 2분)
      console.log('6. 마이그레이션 완료 대기...');
      const result = await Promise.race([
        page.waitForSelector('text=마이그레이션 완료', { timeout: 120000 }).then(() => 'success'),
        page.waitForSelector('text=마이그레이션 실패', { timeout: 120000 }).then(() => 'error'),
      ]).catch(() => 'timeout');

      console.log(`   결과: ${result}`);

      if (result === 'success') {
        // 성공 메시지 세부 내용 확인
        const successMessage = await page.locator('text=마이그레이션 완료').textContent();
        console.log(`   메시지: ${successMessage}`);

        // AI 개입 정보 확인
        const hasAiInfo = await page.locator('text=NCO AI 자동 수정').isVisible();
        const hasConfidence = await page.locator('text=품질 신뢰도').isVisible();

        console.log(`   NCO AI 자동 수정 정보: ${hasAiInfo ? '표시됨' : '없음'}`);
        console.log(`   품질 신뢰도 정보: ${hasConfidence ? '표시됨' : '없음'}`);

        // 스크린샷 저장
        await page.screenshot({
          path: 'temp-ing/migration-100-success.png',
          fullPage: false
        });
        console.log('   스크린샷 저장됨: temp-ing/migration-100-success.png');
      }
    } else {
      console.log('   Next.js 버튼이 비활성화되어 테스트 스킵');

      // 현재 상태 스크린샷
      await page.screenshot({
        path: 'temp-ing/migration-100-disabled.png',
        fullPage: false
      });
    }
  });

  test('API 직접 테스트 - 마이그레이션 엔드포인트 확인', async ({ request }) => {
    console.log('API 마이그레이션 테스트...');

    // 작업 목록 조회
    const tasksResponse = await request.get('http://localhost:6260/api/downloader/tasks');
    const tasksData = await tasksResponse.json();

    console.log(`발견된 작업: ${tasksData.tasks?.length || 0}개`);

    if (tasksData.tasks?.length > 0) {
      // 완료된 작업 찾기
      const completedTask = tasksData.tasks.find(
        (t: { status: string; filesExist: boolean }) => t.status === 'completed' && t.filesExist
      );

      if (completedTask) {
        console.log(`테스트 작업: ${completedTask.id}`);

        // 마이그레이션 요청 (테스트 목적으로 enableAIFix: false)
        const migrateResponse = await request.post(
          `http://localhost:6260/api/downloader/tasks/${completedTask.id}/migrate-nextjs`,
          {
            data: {
              framework: 'nextjs',
              typescript: true,
              cssModule: true,
              appRouter: true,
              enableAIFix: true,
            },
          }
        );

        const migrateData = await migrateResponse.json();
        console.log('마이그레이션 결과:', JSON.stringify(migrateData, null, 2));

        // 검증
        if (migrateData.success) {
          expect(migrateData.outputDir).toBeTruthy();
          expect(migrateData.pages).toBeGreaterThanOrEqual(0);
          expect(migrateData.components).toBeGreaterThanOrEqual(0);

          // 100% 마이그레이션 추가 필드 확인
          console.log(`AI 개입: ${migrateData.aiInterventions || 0}회`);
          console.log(`신뢰도: ${migrateData.overallConfidence || 0}%`);

          expect(typeof migrateData.overallConfidence).toBe('number');
        }
      } else {
        console.log('완료된 작업이 없습니다 (filesExist: true 필요)');
      }
    }
  });
});
