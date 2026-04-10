/**
 * Security Dashboard Visual Test
 * 전체 스캔, 빠른 스캔 버튼 클릭 후 UI 변화 시각적 확인
 */
import { test, expect } from '@playwright/test';

test.describe('Security Dashboard Scan Tests', () => {
  test.beforeEach(async ({ page }) => {
    // Security Dashboard로 이동
    await page.goto('http://localhost:6260/security');

    // 페이지 로드 대기
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000); // 컴포넌트 로딩 대기

    // 스크린샷: 초기 상태
    await page.screenshot({
      path: 'temp-ing/security-01-initial.png',
      fullPage: true
    });
  });

  test('전체 스캔 버튼 클릭 테스트', async ({ page }) => {
    console.log('=== 전체 스캔 테스트 시작 ===');

    // 전체 스캔 버튼 찾기
    const fullScanBtn = page.locator('button:has-text("전체 스캔"), button:has-text("Full Scan"), button:has-text("Start Scan")').first();

    // 버튼이 보이는지 확인
    if (await fullScanBtn.isVisible()) {
      console.log('전체 스캔 버튼 발견!');

      // 스크린샷: 클릭 전
      await page.screenshot({
        path: 'temp-ing/security-02-before-full-scan.png',
        fullPage: true
      });

      // 버튼 클릭
      await fullScanBtn.click();
      console.log('전체 스캔 버튼 클릭!');

      // 스캔 진행 중 상태 캡처 (1초 후)
      await page.waitForTimeout(1000);
      await page.screenshot({
        path: 'temp-ing/security-03-scanning-1s.png',
        fullPage: true
      });

      // 스캔 진행 중 상태 캡처 (3초 후)
      await page.waitForTimeout(2000);
      await page.screenshot({
        path: 'temp-ing/security-04-scanning-3s.png',
        fullPage: true
      });

      // 스캔 완료 대기 (최대 30초)
      await page.waitForTimeout(5000);
      await page.screenshot({
        path: 'temp-ing/security-05-after-full-scan.png',
        fullPage: true
      });

      console.log('=== 전체 스캔 완료 ===');
    } else {
      console.log('전체 스캔 버튼을 찾을 수 없음');

      // 페이지 내 모든 버튼 목록
      const buttons = await page.locator('button').allTextContents();
      console.log('페이지 내 버튼들:', buttons);

      await page.screenshot({
        path: 'temp-ing/security-error-no-scan-btn.png',
        fullPage: true
      });
    }
  });

  test('빠른 스캔 버튼 클릭 테스트', async ({ page }) => {
    console.log('=== 빠른 스캔 테스트 시작 ===');

    // 빠른 스캔 버튼 찾기
    const quickScanBtn = page.locator('button:has-text("빠른 스캔"), button:has-text("Quick Scan")').first();

    if (await quickScanBtn.isVisible()) {
      console.log('빠른 스캔 버튼 발견!');

      // 스크린샷: 클릭 전
      await page.screenshot({
        path: 'temp-ing/security-06-before-quick-scan.png',
        fullPage: true
      });

      // 버튼 클릭
      await quickScanBtn.click();
      console.log('빠른 스캔 버튼 클릭!');

      // 스캔 진행 중 상태 캡처
      await page.waitForTimeout(1000);
      await page.screenshot({
        path: 'temp-ing/security-07-quick-scanning.png',
        fullPage: true
      });

      // 스캔 완료 대기
      await page.waitForTimeout(3000);
      await page.screenshot({
        path: 'temp-ing/security-08-after-quick-scan.png',
        fullPage: true
      });

      console.log('=== 빠른 스캔 완료 ===');
    } else {
      console.log('빠른 스캔 버튼을 찾을 수 없음');
    }
  });

  test('스캔 결과 확인 및 취약점 목록 체크', async ({ page }) => {
    console.log('=== 취약점 목록 확인 ===');

    // 페이지 스크롤 다운하여 취약점 목록 확인
    await page.evaluate(() => window.scrollTo(0, 500));
    await page.waitForTimeout(500);
    await page.screenshot({
      path: 'temp-ing/security-09-findings-list.png',
      fullPage: true
    });

    // Critical/High 취약점 수 확인
    const criticalBadge = page.locator('[class*="critical"], .text-red-500, .bg-red-500').first();
    const highBadge = page.locator('[class*="high"], .text-orange-500, .bg-orange-500').first();

    if (await criticalBadge.isVisible()) {
      console.log('Critical 취약점 표시 발견');
    }

    if (await highBadge.isVisible()) {
      console.log('High 취약점 표시 발견');
    }

    // 보안 점수 확인
    const scoreElement = page.locator('[class*="score"], text=/\\d+\\s*\\/\\s*100/');
    if (await scoreElement.count() > 0) {
      const scoreText = await scoreElement.first().textContent();
      console.log('보안 점수:', scoreText);
    }
  });

  test('전체 화면 구성요소 탐색', async ({ page }) => {
    console.log('=== 전체 UI 구성요소 탐색 ===');

    // 1. 헤더 영역
    await page.screenshot({
      path: 'temp-ing/security-10-header.png',
      clip: { x: 0, y: 0, width: 1280, height: 200 }
    });

    // 2. 사이드바/네비게이션
    const sidebar = page.locator('aside, nav, [class*="sidebar"]').first();
    if (await sidebar.isVisible()) {
      await sidebar.screenshot({
        path: 'temp-ing/security-11-sidebar.png'
      });
    }

    // 3. 주요 카드/패널들
    const cards = page.locator('[class*="card"], [class*="panel"], [class*="Card"]');
    const cardCount = await cards.count();
    console.log(`발견된 카드/패널 수: ${cardCount}`);

    // 4. 전체 페이지 스크린샷
    await page.screenshot({
      path: 'temp-ing/security-12-full-page.png',
      fullPage: true
    });

    // 5. 현재 DOM 구조 출력 (디버깅용)
    const mainContent = await page.locator('main, [class*="main"], #root > div').first().innerHTML();
    console.log('메인 컨텐츠 HTML 일부:', mainContent?.substring(0, 500));
  });
});
