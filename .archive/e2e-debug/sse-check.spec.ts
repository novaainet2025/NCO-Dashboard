import { test, expect } from '@playwright/test';

test('SSE 404 에러 없이 페이지 로드', async ({ page }) => {
  const consoleErrors: string[] = [];
  const networkErrors: { url: string; status: number }[] = [];

  // 콘솔 에러 수집
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });

  // 네트워크 요청 실패 수집
  page.on('response', (response) => {
    if (response.status() === 404 && response.url().includes('/api/events')) {
      networkErrors.push({ url: response.url(), status: response.status() });
    }
  });

  // 페이지 로드 (WebSocket 연결로 인해 networkidle 대신 domcontentloaded 사용)
  await page.goto('http://localhost:6260/', { waitUntil: 'domcontentloaded' });

  // 3초 대기 (SSE 재연결 시도가 있었다면 이 시간 내에 발생)
  await page.waitForTimeout(3000);

  // SSE 관련 에러 확인
  const sseErrors = consoleErrors.filter(
    (e) => e.includes('SSE') || e.includes('/api/events') || e.includes('404')
  );

  console.log('=== 콘솔 에러 ===');
  console.log(consoleErrors.length > 0 ? consoleErrors : '없음');

  console.log('\n=== SSE 관련 에러 ===');
  console.log(sseErrors.length > 0 ? sseErrors : '없음');

  console.log('\n=== /api/events 404 에러 ===');
  console.log(networkErrors.length > 0 ? networkErrors : '없음');

  // SSE 404 에러가 없어야 함
  expect(networkErrors.length).toBe(0);
  expect(sseErrors.length).toBe(0);
});
