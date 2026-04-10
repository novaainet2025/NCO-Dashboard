/**
 * 실제 브라우저에서 대시보드가 실행되는지 확인
 */

import { test, expect } from '@playwright/test';
import * as path from 'path';

const SCREENSHOT_DIR = path.join(process.cwd(), 'temp-ing', 'dashboard-verification');

test.describe('대시보드 실행 확인', () => {
  test('실제 브라우저에서 대시보드 접속 확인', async ({ page }) => {
    // 접속 시도
    console.log('대시보드 접속 시도: http://localhost:6260');

    try {
      await page.goto('http://localhost:6260', {
        waitUntil: 'networkidle',
        timeout: 30000,
      });

      // 페이지 로드 확인
      await page.waitForLoadState('networkidle', { timeout: 10000 });
      await page.waitForTimeout(3000);

      // 전체 페이지 스크린샷
      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, 'dashboard-full-page.png'),
        fullPage: true,
      });

      // 페이지 제목 확인
      const title = await page.title();
      console.log('페이지 제목:', title);

      // 에러 확인
      const errors: string[] = [];
      page.on('pageerror', (error) => {
        errors.push(error.message);
        console.log('페이지 에러:', error.message);
      });

      // 콘솔 에러 확인
      const consoleErrors: string[] = [];
      page.on('console', (msg) => {
        if (msg.type() === 'error') {
          consoleErrors.push(msg.text());
          console.log('콘솔 에러:', msg.text());
        }
      });

      await page.waitForTimeout(2000);

      // 대시보드 요소 확인
      const dashboardElements = await page.locator('body').count();
      console.log('body 요소 개수:', dashboardElements);

      // URL 확인
      const currentUrl = page.url();
      console.log('현재 URL:', currentUrl);

      // 결과 리포트
      const result = {
        success: dashboardElements > 0,
        title,
        url: currentUrl,
        errors: errors.length,
        consoleErrors: consoleErrors.length,
        screenshot: path.join(SCREENSHOT_DIR, 'dashboard-full-page.png'),
      };

      console.log('확인 결과:', JSON.stringify(result, null, 2));

      // 최소한 body가 있어야 함
      expect(dashboardElements).toBeGreaterThan(0);
    } catch (error: any) {
      console.error('접속 실패:', error.message);

      // 에러 스크린샷
      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, 'dashboard-error.png'),
        fullPage: true,
      });

      throw error;
    }
  });
});
