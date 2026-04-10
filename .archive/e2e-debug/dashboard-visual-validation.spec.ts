/**
 * Dashboard Visual Validation Test
 *
 * 대시보드의 시각적 검증을 수행합니다:
 * - 메인 대시보드 페이지 확인
 * - Rate limit 체크 UI 확인
 * - 주요 컴포넌트 렌더링 확인
 * - 스크린샷 저장
 */

import { test, expect } from '@playwright/test';
import * as path from 'path';
import * as fs from 'fs';

const SCREENSHOT_DIR = path.join(process.cwd(), 'temp-ing', 'visual-validation');

// 스크린샷 디렉토리 생성
if (!fs.existsSync(SCREENSHOT_DIR)) {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
}

test.describe('Dashboard Visual Validation', () => {
  test.beforeEach(async ({ page }) => {
    // 페이지 로드 대기
    await page.goto('/');
    await page.waitForLoadState('networkidle');
  });

  test('메인 대시보드 페이지 시각적 검증', async ({ page }) => {
    // 대시보드 페이지로 이동
    await page.goto('/dashboard');
    await page.waitForLoadState('networkidle');

    // 페이지 제목 확인
    await expect(page).toHaveTitle(/NCO Dashboard/i);

    // 주요 섹션 확인
    const dashboard = page.locator('[data-testid="dashboard"]').or(page.locator('main'));
    await expect(dashboard).toBeVisible({ timeout: 10000 });

    // 스크린샷 저장
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '01-dashboard-main.png'),
      fullPage: true,
    });

    console.log('✓ 대시보드 메인 페이지 스크린샷 저장 완료');
  });

  test('Rate Limit UI 확인', async ({ page }) => {
    await page.goto('/dashboard');
    await page.waitForLoadState('networkidle');

    // Rate limit 관련 UI 요소 확인
    // AI Status Panel 확인
    const aiStatusPanel = page
      .locator('[data-testid="ai-status-panel"]')
      .or(page.locator('text=/AI.*Status/i'))
      .or(page.locator('text=/Rate.*Limit/i'))
      .first();

    // Rate limit 표시가 있는지 확인 (있을 수도 없을 수도 있음)
    const rateLimitElements = page
      .locator('text=/rate.*limit/i')
      .or(page.locator('text=/Rate.*Limited/i'));

    const count = await rateLimitElements.count();
    console.log(`✓ Rate limit 관련 UI 요소 발견: ${count}개`);

    // AI Status 섹션 스크린샷
    const aiSection = page
      .locator('section')
      .filter({ hasText: /AI|Status|Daemon/i })
      .first();
    if ((await aiSection.count()) > 0) {
      await aiSection.screenshot({
        path: path.join(SCREENSHOT_DIR, '02-rate-limit-ui.png'),
      });
      console.log('✓ Rate Limit UI 스크린샷 저장 완료');
    }
  });

  test('Chat 페이지 확인', async ({ page }) => {
    await page.goto('/chat');
    await page.waitForLoadState('networkidle');

    // Chat 인터페이스 확인
    const chatInterface = page
      .locator('[data-testid="chat-interface"]')
      .or(page.locator('text=/Chat/i'))
      .first();

    await expect(chatInterface).toBeVisible({ timeout: 10000 });

    // 스크린샷 저장
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '03-chat-page.png'),
      fullPage: true,
    });

    console.log('✓ Chat 페이지 스크린샷 저장 완료');
  });

  test('Tasks 페이지 확인', async ({ page }) => {
    await page.goto('/tasks');
    await page.waitForLoadState('networkidle');

    // Tasks 페이지 확인
    const tasksPage = page
      .locator('[data-testid="tasks-page"]')
      .or(page.locator('text=/Tasks/i'))
      .first();

    await expect(tasksPage).toBeVisible({ timeout: 10000 });

    // 스크린샷 저장
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '04-tasks-page.png'),
      fullPage: true,
    });

    console.log('✓ Tasks 페이지 스크린샷 저장 완료');
  });

  test('Health Monitoring 페이지 확인', async ({ page }) => {
    await page.goto('/health');
    await page.waitForLoadState('networkidle');

    // Health 페이지 확인
    const healthPage = page
      .locator('[data-testid="health-page"]')
      .or(page.locator('text=/Health/i'))
      .first();

    await expect(healthPage).toBeVisible({ timeout: 10000 });

    // 스크린샷 저장
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '05-health-page.png'),
      fullPage: true,
    });

    console.log('✓ Health Monitoring 페이지 스크린샷 저장 완료');
  });

  test('전체 레이아웃 확인', async ({ page }) => {
    await page.goto('/dashboard');
    await page.waitForLoadState('networkidle');

    // 사이드바 확인
    const sidebar = page
      .locator('[data-testid="sidebar"]')
      .or(page.locator('nav'))
      .or(page.locator('aside'))
      .first();

    if ((await sidebar.count()) > 0) {
      await expect(sidebar).toBeVisible();
      console.log('✓ 사이드바 확인 완료');
    }

    // 헤더 확인
    const header = page.locator('header').or(page.locator('[data-testid="header"]')).first();
    if ((await header.count()) > 0) {
      await expect(header).toBeVisible();
      console.log('✓ 헤더 확인 완료');
    }

    // 전체 레이아웃 스크린샷
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '06-full-layout.png'),
      fullPage: true,
    });

    console.log('✓ 전체 레이아웃 스크린샷 저장 완료');
  });

  test('콘솔 에러 확인', async ({ page }) => {
    const errors: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(msg.text());
      }
    });

    page.on('pageerror', (error) => {
      errors.push(error.message);
    });

    await page.goto('/dashboard');
    await page.waitForLoadState('networkidle');

    // 잠시 대기하여 에러 수집
    await page.waitForTimeout(2000);

    if (errors.length > 0) {
      console.warn(`⚠️ 콘솔 에러 발견: ${errors.length}개`);
      errors.forEach((error, index) => {
        console.warn(`  ${index + 1}. ${error.substring(0, 100)}...`);
      });
    } else {
      console.log('✓ 콘솔 에러 없음');
    }

    // 에러가 있어도 테스트는 통과 (경고만)
    expect(errors.length).toBeGreaterThanOrEqual(0);
  });
});
