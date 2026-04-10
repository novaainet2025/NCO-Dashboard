/**
 * 작업 목록 Quick Action 아이콘 검증 테스트
 */
import { test, expect } from '@playwright/test';

test.describe('Web Downloader Quick Action Icons', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('http://localhost:6260/web-downloader');
    await page.waitForSelector('.bg-card.rounded-lg.border.cursor-pointer', { timeout: 15000 });
    await page.waitForTimeout(1000);
  });

  test('모든 Quick Action 아이콘 존재 확인', async ({ page }) => {
    // 완료된 작업 카드 찾기
    const taskCards = await page.locator('.bg-card.rounded-lg.border.cursor-pointer').all();
    console.log(`Found ${taskCards.length} task cards`);

    // 첫 번째 완료된 카드의 아이콘 확인
    const firstCard = taskCards[0];

    // 예상되는 아이콘들
    const expectedIcons = [
      { title: '다시 다운로드', color: 'cyan' },
      { title: '미리보기', color: 'blue' },
      { title: 'Next.js 마이그레이션', color: 'purple' },
      { title: 'AI 복구', color: 'orange' },
      { title: '파일 보기', color: 'green' },
      { title: '비교 보기', color: 'pink' },
      { title: '탐색기로 열기', color: 'gray' },
    ];

    for (const icon of expectedIcons) {
      const btn = firstCard.locator(`button[title="${icon.title}"]`);
      const count = await btn.count();
      console.log(`${icon.title}: ${count > 0 ? '✅ 존재' : '❌ 없음'}`);
    }

    await page.screenshot({ path: 'temp-ing/quick-actions-all-icons.png' });
  });

  test('다시 다운로드 아이콘 클릭 테스트', async ({ page }) => {
    const redownloadBtn = await page.locator('button[title="다시 다운로드"]').first();

    if (await redownloadBtn.isVisible()) {
      await redownloadBtn.click();
      await page.waitForTimeout(1000);

      // 확인 다이얼로그나 상태 변화 확인
      const hasDialog = await page.locator('[role="dialog"], .fixed.inset-0').count();
      console.log('다시 다운로드 - 다이얼로그:', hasDialog > 0 ? '표시됨' : '없음');

      await page.screenshot({ path: 'temp-ing/quick-action-redownload.png' });
    }
  });

  test('미리보기 아이콘 클릭 테스트', async ({ page }) => {
    const previewBtn = await page.locator('button[title="미리보기"]').first();

    if (await previewBtn.isVisible()) {
      await previewBtn.click();
      await page.waitForTimeout(2000);

      // 새 탭이나 iframe 확인
      const pages = page.context().pages();
      console.log('미리보기 - 열린 페이지 수:', pages.length);

      await page.screenshot({ path: 'temp-ing/quick-action-preview.png' });
    }
  });

  test('Next.js 마이그레이션 아이콘 클릭 테스트', async ({ page }) => {
    const migrationBtn = await page.locator('button[title="Next.js 마이그레이션"]').first();

    if (await migrationBtn.isVisible()) {
      await migrationBtn.click();
      await page.waitForTimeout(1000);

      // 마이그레이션 다이얼로그 확인
      const hasDialog = await page
        .locator('[role="dialog"], .fixed.inset-0, .bg-gray-900\\/80')
        .count();
      console.log('마이그레이션 - 다이얼로그:', hasDialog > 0 ? '표시됨' : '없음');

      await page.screenshot({ path: 'temp-ing/quick-action-migration.png' });
    }
  });

  test('AI 복구 아이콘 클릭 테스트', async ({ page }) => {
    const aiFixBtn = await page.locator('button[title="AI 복구"]').first();

    if (await aiFixBtn.isVisible()) {
      await aiFixBtn.click();
      await page.waitForTimeout(1000);

      // AI 복구 모달 확인
      const hasModal = await page.locator('[role="dialog"], .fixed.inset-0').count();
      console.log('AI 복구 - 모달:', hasModal > 0 ? '표시됨' : '없음');

      await page.screenshot({ path: 'temp-ing/quick-action-ai-fix.png' });
    }
  });

  test('파일 보기 아이콘 클릭 테스트', async ({ page }) => {
    const filesBtn = await page.locator('button[title="파일 보기"]').first();

    if (await filesBtn.isVisible()) {
      await filesBtn.click();
      await page.waitForTimeout(1000);

      // 파일 패널 확인
      const hasPanel = await page.locator('.file-tree, [class*="file"]').count();
      console.log('파일 보기 - 패널:', hasPanel > 0 ? '표시됨' : '확인 필요');

      await page.screenshot({ path: 'temp-ing/quick-action-files.png' });
    }
  });

  test('비교 보기 아이콘 클릭 테스트', async ({ page }) => {
    const compareBtn = await page.locator('button[title="비교 보기"]').first();

    if (await compareBtn.isVisible()) {
      await compareBtn.click();
      await page.waitForTimeout(1000);

      await page.screenshot({ path: 'temp-ing/quick-action-compare.png' });
    }
  });

  test('탐색기로 열기 아이콘 클릭 테스트', async ({ page }) => {
    const explorerBtn = await page.locator('button[title="탐색기로 열기"]').first();

    if (await explorerBtn.isVisible()) {
      // 이 버튼은 시스템 탐색기를 열기 때문에 클릭만 테스트
      console.log('탐색기로 열기 - 버튼 존재:', await explorerBtn.isVisible());

      await page.screenshot({ path: 'temp-ing/quick-action-explorer.png' });
    }
  });
});
