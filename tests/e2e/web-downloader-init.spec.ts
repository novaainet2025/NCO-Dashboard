/**
 * Web Downloader Initialization Test
 * 웹 다운로더 페이지 초기화 및 렌더링 테스트
 */

import { test, expect } from '@playwright/test';

const BASE_URL = 'http://localhost:6260';
const SCREENSHOT_DIR = 'temp-ing';

test.setTimeout(60000);

test.describe('Web Downloader Initialization', () => {
  test('페이지 로드 및 작업 목록 렌더링 확인', async ({ page }) => {
    // 콘솔 로그 수집
    const consoleLogs: string[] = [];
    const consoleErrors: string[] = [];

    page.on('console', msg => {
      const text = `[${msg.type()}] ${msg.text()}`;
      consoleLogs.push(text);
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    // 네트워크 요청 모니터링
    const apiCalls: string[] = [];
    page.on('request', request => {
      if (request.url().includes('/api/downloader')) {
        apiCalls.push(`Request: ${request.method()} ${request.url()}`);
      }
    });

    page.on('response', response => {
      if (response.url().includes('/api/downloader')) {
        apiCalls.push(`Response: ${response.status()} ${response.url()}`);
      }
    });

    // 1. 웹 다운로더 페이지로 이동
    console.log('1. 웹 다운로더 페이지로 이동...');
    await page.goto(`${BASE_URL}/web-downloader`, {
      waitUntil: 'domcontentloaded',
      timeout: 30000
    });

    // 2. 초기 상태 스크린샷
    await page.screenshot({ path: `${SCREENSHOT_DIR}/init-01-immediate.png`, fullPage: true });

    // 3. 3초 대기 후 스크린샷
    await page.waitForTimeout(3000);
    await page.screenshot({ path: `${SCREENSHOT_DIR}/init-02-after-3s.png`, fullPage: true });

    // 4. 5초 더 대기
    await page.waitForTimeout(5000);
    await page.screenshot({ path: `${SCREENSHOT_DIR}/init-03-after-8s.png`, fullPage: true });

    // 5. 현재 페이지 상태 확인
    console.log('\n=== 페이지 상태 ===');
    console.log('URL:', page.url());
    console.log('Title:', await page.title());

    // 6. 로딩 인디케이터 확인
    const loadingSpinner = page.locator('.animate-spin');
    const spinnerCount = await loadingSpinner.count();
    console.log('Loading spinner 수:', spinnerCount);

    // 7. 메인 콘텐츠 확인
    const mainContent = await page.locator('body').textContent();
    console.log('페이지 텍스트 (첫 500자):', mainContent?.substring(0, 500));

    // 8. 작업 카드 요소 확인
    const taskCards = page.locator('[class*="task"], [class*="card"]');
    console.log('Task/Card 요소 수:', await taskCards.count());

    // 9. API 호출 로그
    console.log('\n=== API 호출 ===');
    apiCalls.forEach(call => console.log(call));

    // 10. 콘솔 에러 확인
    console.log('\n=== 콘솔 에러 ===');
    consoleErrors.forEach(err => console.log('ERROR:', err));

    // 11. isInitialized 관련 로그 확인
    const initLogs = consoleLogs.filter(log =>
      log.includes('WebDownloaderStore') ||
      log.includes('isInitialized') ||
      log.includes('Sync')
    );
    console.log('\n=== Store 초기화 로그 ===');
    initLogs.forEach(log => console.log(log));

    // 12. 특정 요소 확인
    const header = page.locator('h1');
    const headerText = await header.first().textContent().catch(() => 'N/A');
    console.log('\n헤더 텍스트:', headerText);

    // 결과 검증
    console.log('\n=== 테스트 결과 ===');

    // 로딩 스피너가 사라졌는지 확인
    if (spinnerCount > 0) {
      console.log('WARNING: 로딩 스피너가 아직 표시됨');
    } else {
      console.log('OK: 로딩 완료');
    }

    // 작업 목록이 있는지 확인
    const hasContent = mainContent && mainContent.includes('Web Downloader');
    if (hasContent) {
      console.log('OK: 페이지 콘텐츠 로드됨');
    } else {
      console.log('WARNING: 예상 콘텐츠 없음');
    }
  });

  test('API 직접 호출 테스트', async ({ request }) => {
    console.log('API 직접 호출 테스트...');

    // tasks API 호출
    const response = await request.get(`${BASE_URL}/api/downloader/tasks`);
    expect(response.status()).toBe(200);

    const data = await response.json();
    console.log('작업 수:', data.tasks?.length);
    console.log('첫 번째 작업 ID:', data.tasks?.[0]?.id);
    console.log('첫 번째 작업 상태:', data.tasks?.[0]?.status);

    expect(data.tasks).toBeDefined();
    expect(data.tasks.length).toBeGreaterThan(0);
  });

  test('SSE 이벤트 연결 테스트', async ({ page }) => {
    console.log('SSE 연결 테스트...');

    // SSE 연결 상태 모니터링
    const sseEvents: string[] = [];

    page.on('console', msg => {
      if (msg.text().includes('SSE') || msg.text().includes('EventSource')) {
        sseEvents.push(msg.text());
      }
    });

    await page.goto(`${BASE_URL}/web-downloader`, {
      waitUntil: 'domcontentloaded'
    });

    await page.waitForTimeout(5000);

    console.log('\n=== SSE 이벤트 ===');
    sseEvents.forEach(event => console.log(event));

    // SSE 연결 상태 UI 확인
    const liveIndicator = page.locator('text=Live');
    const liveCount = await liveIndicator.count();
    console.log('Live 인디케이터:', liveCount > 0 ? '표시됨' : '없음');
  });
});
