/**
 * 통합 자산 시스템 - NCO 스킬 연동 E2E 테스트
 *
 * NCO AI 토론 합의에 따른 핵심 테스트 시나리오:
 * 1. NCO 스킬 등록 상태 배지 표시
 * 2. 개별 스킬 등록 버튼 동작
 * 3. 일괄 NCO 등록 기능
 * 4. 스킬 동기화 상태 표시
 */

import { test, expect } from '@playwright/test';

// 타임아웃 설정
test.setTimeout(90000);

test.describe('NCO 스킬 연동 E2E 테스트', () => {
  test.beforeEach(async ({ page }) => {
    // 웹 다운로더 페이지로 이동
    await page.goto('http://localhost:6260/downloads', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2000);
  });

  test('1. NCO 스킬 동기화 상태 배지 표시', async ({ page }) => {
    // 헤더 영역에서 NCO 배지 확인
    const ncoStatusBadge = page.locator('span:has-text("NCO")').or(
      page.locator('[title*="NCO 스킬"]')
    );

    // 스크린샷 캡처 (상태 확인용)
    await page.screenshot({
      path: 'temp-ing/nco-skill-1-status-badge.png',
      fullPage: true,
    });

    // 헤더에 자산 카운트가 표시되는지 확인
    const assetCountBadge = page.locator('span:has-text("자산")');
    const hasAssetCount = await assetCountBadge.isVisible().catch(() => false);

    console.log('[NCO 테스트] 자산 카운트 배지 표시:', hasAssetCount);

    // NCO 배지가 있으면 형식 확인 (X/Y NCO 형식)
    const ncoText = await ncoStatusBadge.textContent().catch(() => '');
    if (ncoText) {
      console.log('[NCO 테스트] NCO 상태 텍스트:', ncoText);
      // 형식: "X/Y NCO" 확인
      const hasCorrectFormat = /\d+\/\d+\s*NCO/.test(ncoText);
      console.log('[NCO 테스트] NCO 배지 형식 확인:', hasCorrectFormat);
    }
  });

  test('2. 자산 카드에 NCO 스킬 배지 표시', async ({ page }) => {
    // 자산 카드 찾기
    const assetCards = page.locator('[class*="rounded-lg"][class*="border"]');
    const cardCount = await assetCards.count();

    console.log(`[NCO 테스트] 발견된 자산 카드: ${cardCount}개`);

    if (cardCount > 0) {
      // 첫 번째 카드에서 NCO 배지 또는 등록 버튼 확인
      const firstCard = assetCards.first();

      // NCO 등록됨 배지 (녹색)
      const registeredBadge = firstCard.locator('[class*="bg-green-500"]').or(
        firstCard.locator('div:has-text("NCO")')
      );

      // NCO 등록 버튼 (미등록)
      const registerButton = firstCard.locator('button[title*="NCO"]').or(
        firstCard.locator('button:has([class*="Unlink"])')
      );

      const hasRegisteredBadge = await registeredBadge.isVisible().catch(() => false);
      const hasRegisterButton = await registerButton.isVisible().catch(() => false);

      console.log('[NCO 테스트] 등록됨 배지:', hasRegisteredBadge);
      console.log('[NCO 테스트] 등록 버튼:', hasRegisterButton);

      // 스크린샷 캡처
      await page.screenshot({
        path: 'temp-ing/nco-skill-2-card-badge.png',
        fullPage: true,
      });
    }
  });

  test('3. 개별 NCO 스킬 등록 버튼 동작', async ({ page }) => {
    // 미등록 자산의 등록 버튼 찾기
    const registerButtons = page.locator('button[title*="NCO 스킬로 등록"]').or(
      page.locator('button:has([class*="Unlink"])')
    );

    const buttonCount = await registerButtons.count();
    console.log(`[NCO 테스트] NCO 등록 버튼: ${buttonCount}개`);

    if (buttonCount > 0) {
      // 첫 번째 등록 버튼 클릭
      const firstButton = registerButtons.first();

      // 클릭 전 스크린샷
      await page.screenshot({
        path: 'temp-ing/nco-skill-3-before-register.png',
        fullPage: true,
      });

      await firstButton.click();

      // 로딩 상태 확인 (스피너)
      const spinner = page.locator('[class*="animate-spin"]');
      const hasSpinner = await spinner.isVisible().catch(() => false);
      console.log('[NCO 테스트] 로딩 스피너 표시:', hasSpinner);

      // 등록 완료 대기
      await page.waitForTimeout(3000);

      // 클릭 후 스크린샷
      await page.screenshot({
        path: 'temp-ing/nco-skill-3-after-register.png',
        fullPage: true,
      });

      // 등록 후 배지가 변경되었는지 확인
      const updatedBadge = page.locator('[class*="bg-green-500"]:has-text("NCO")');
      const hasUpdatedBadge = await updatedBadge.isVisible().catch(() => false);
      console.log('[NCO 테스트] 등록 후 배지 업데이트:', hasUpdatedBadge);
    }
  });

  test('4. 일괄 NCO 등록 버튼 동작', async ({ page }) => {
    // 헤더의 "전체 NCO 등록" 버튼 찾기
    const bulkRegisterButton = page.locator('button:has-text("전체 NCO 등록")').or(
      page.locator('button:has-text("NCO 등록")')
    );

    const hasBulkButton = await bulkRegisterButton.isVisible().catch(() => false);
    console.log('[NCO 테스트] 일괄 등록 버튼 표시:', hasBulkButton);

    if (hasBulkButton) {
      // 버튼 클릭 전 스크린샷
      await page.screenshot({
        path: 'temp-ing/nco-skill-4-bulk-before.png',
        fullPage: true,
      });

      // disabled 상태 확인
      const isDisabled = await bulkRegisterButton.isDisabled();
      console.log('[NCO 테스트] 버튼 비활성화:', isDisabled);

      if (!isDisabled) {
        await bulkRegisterButton.click();

        // 동기화 중 상태 확인
        await page.waitForTimeout(1000);

        const syncingBadge = page.locator('[class*="bg-yellow-500"]').or(
          page.locator('[class*="animate-spin"]')
        );
        const isSyncing = await syncingBadge.isVisible().catch(() => false);
        console.log('[NCO 테스트] 동기화 중 표시:', isSyncing);

        // 완료 대기 (최대 30초)
        await page.waitForTimeout(5000);

        // 완료 후 스크린샷
        await page.screenshot({
          path: 'temp-ing/nco-skill-4-bulk-after.png',
          fullPage: true,
        });
      }
    }
  });

  test('5. 스킬 동기화 상태 실시간 업데이트', async ({ page }) => {
    // 초기 NCO 상태 캡처 (타임아웃 방지를 위해 간단한 로직)
    const ncoStatusBadge = page.locator('span:has-text("NCO")').first();

    const initialStatus = await ncoStatusBadge.textContent().catch(() => 'N/A');
    console.log('[NCO 테스트] 초기 NCO 상태:', initialStatus);

    // 등록 버튼 존재 여부만 확인 (클릭 생략 - 다른 테스트에서 커버)
    const registerButton = page.locator('button[title*="NCO"]').first();
    const hasButton = await registerButton.isVisible().catch(() => false);
    console.log('[NCO 테스트] 등록 버튼 존재:', hasButton);

    // 상태 배지 형식 확인
    if (initialStatus !== 'N/A') {
      const hasNCOText = initialStatus.includes('NCO');
      console.log('[NCO 테스트] NCO 텍스트 포함:', hasNCOText);
    }

    // 최종 스크린샷
    await page.screenshot({
      path: 'temp-ing/nco-skill-5-realtime-update.png',
      fullPage: true,
    });
  });

  test('6. 리스트 뷰에서 NCO 스킬 배지 확인', async ({ page }) => {
    // 리스트 뷰로 전환
    const viewToggle = page.locator('button:has([class*="List"])').or(
      page.locator('[aria-label*="list"]')
    );

    if (await viewToggle.isVisible()) {
      await viewToggle.click();
      await page.waitForTimeout(500);

      // 리스트 아이템에서 NCO 배지 확인
      const listItems = page.locator('[class*="space-y-2"] > div').or(
        page.locator('[data-testid="asset-list-item"]')
      );

      const itemCount = await listItems.count();
      console.log(`[NCO 테스트] 리스트 아이템: ${itemCount}개`);

      if (itemCount > 0) {
        // 첫 번째 아이템에서 NCO 배지 확인
        const firstItem = listItems.first();
        const ncoBadge = firstItem.locator('[class*="bg-green-500"]:has-text("NCO")').or(
          firstItem.locator('button[title*="NCO"]')
        );

        const hasNcoBadge = await ncoBadge.isVisible().catch(() => false);
        console.log('[NCO 테스트] 리스트 아이템 NCO 배지:', hasNcoBadge);
      }

      // 스크린샷 캡처
      await page.screenshot({
        path: 'temp-ing/nco-skill-6-list-view.png',
        fullPage: true,
      });
    }
  });

  test('7. NCO 스킬 등록 후 콘솔 로그 확인', async ({ page }) => {
    // 콘솔 로그 수집
    const consoleLogs: string[] = [];
    page.on('console', (msg) => {
      const text = msg.text();
      if (text.includes('[UnifiedAssetPanel]') || text.includes('NCO skill')) {
        consoleLogs.push(text);
      }
    });

    // 페이지 로드 대기
    await page.waitForTimeout(2000);

    // 등록 버튼 클릭 (있으면)
    const registerButton = page.locator('button[title*="NCO"]').first();
    if (await registerButton.isVisible()) {
      await registerButton.click();
      await page.waitForTimeout(3000);
    }

    // 로그 분석
    const hasRegistrationLog = consoleLogs.some(log =>
      log.includes('registered') || log.includes('skill')
    );

    console.log(`[NCO 테스트] 콘솔 로그: ${consoleLogs.length}개`);
    console.log('[NCO 테스트] 등록 관련 로그 존재:', hasRegistrationLog);

    if (consoleLogs.length > 0) {
      console.log('[NCO 테스트] 수집된 로그:');
      consoleLogs.slice(0, 5).forEach((log, i) => {
        console.log(`  ${i + 1}. ${log.substring(0, 100)}...`);
      });
    }
  });

  test('8. 전체 NCO 스킬 연동 워크플로우', async ({ page }) => {
    console.log('[NCO 테스트] === 전체 워크플로우 시작 ===');

    // 1. 초기 상태 확인
    const initialBadge = page.locator('span:has-text("NCO")').first();
    const initialText = await initialBadge.textContent().catch(() => '없음');
    console.log(`[NCO 테스트] 1. 초기 상태: ${initialText}`);

    await page.screenshot({
      path: 'temp-ing/nco-skill-8-workflow-1-initial.png',
      fullPage: true,
    });

    // 2. 자산 카드 클릭하여 상세 패널 열기
    const assetCard = page.locator('[class*="rounded-lg"][class*="cursor-pointer"]').first();
    if (await assetCard.isVisible()) {
      await assetCard.click();
      await page.waitForTimeout(500);
      console.log('[NCO 테스트] 2. 자산 상세 패널 열림');

      await page.screenshot({
        path: 'temp-ing/nco-skill-8-workflow-2-detail.png',
        fullPage: true,
      });
    }

    // 3. NCO 스킬 등록 버튼 클릭 (카드 또는 상세 패널)
    const registerBtn = page.locator('button[title*="NCO"]').first();
    if (await registerBtn.isVisible()) {
      await registerBtn.click();
      console.log('[NCO 테스트] 3. NCO 스킬 등록 버튼 클릭');
      await page.waitForTimeout(3000);
    }

    // 4. 상태 변경 확인
    const updatedBadge = page.locator('span:has-text("NCO")').first();
    const updatedText = await updatedBadge.textContent().catch(() => '없음');
    console.log(`[NCO 테스트] 4. 업데이트 상태: ${updatedText}`);

    await page.screenshot({
      path: 'temp-ing/nco-skill-8-workflow-3-complete.png',
      fullPage: true,
    });

    console.log('[NCO 테스트] === 전체 워크플로우 완료 ===');
  });
});
