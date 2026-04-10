/**
 * Visual Chat Test - 실제 AI 응답 테스트
 * 각 모드에서 실제 메시지를 보내고 응답을 받아 스크린샷 검증
 */

import { test, expect } from '@playwright/test';

test.describe('실제 채팅 기능 시각적 검증', () => {
  test('1. Individual 모드 - 실제 AI 응답 테스트', async ({ page }) => {
    await page.goto('http://localhost:6260/chat');
    await page.waitForTimeout(2000);

    // Individual 모드 선택
    const individualBtn = page
      .locator('button:has-text("개별"), button:has-text("Individual")')
      .first();
    if (await individualBtn.isVisible()) {
      await individualBtn.click();
      await page.waitForTimeout(500);
    }

    // AI 선택 (Gemini 또는 첫번째 사용 가능한 AI)
    const aiButton = page.locator('.flex.flex-wrap.gap-2 button:not(.bg-red-500)').first();
    if (await aiButton.isVisible()) {
      await aiButton.click();
      await page.waitForTimeout(300);
    }

    // 메시지 입력
    const input = page.locator('input[type="text"]').last();
    await input.fill('안녕하세요! 간단히 자기소개 해주세요.');

    // 입력 상태 스크린샷
    await page.screenshot({
      path: 'temp-ing/visual-test-1-individual-input.png',
      fullPage: true,
    });

    // 전송 버튼 클릭
    const sendBtn = page.locator('button:has(svg.lucide-send), button:has-text("Send")').last();
    await sendBtn.click();

    // AI 응답 대기 (최대 60초)
    await page.waitForTimeout(3000);

    // 로딩 상태 스크린샷
    await page.screenshot({
      path: 'temp-ing/visual-test-1-individual-loading.png',
      fullPage: true,
    });

    // 응답 완료 대기
    try {
      await page.waitForSelector('.whitespace-pre-wrap, [class*="message"]', { timeout: 60000 });
      await page.waitForTimeout(2000);
    } catch {
      console.log('응답 대기 타임아웃 - 현재 상태 캡처');
    }

    // 최종 결과 스크린샷
    await page.screenshot({
      path: 'temp-ing/visual-test-1-individual-response.png',
      fullPage: true,
    });

    console.log('Individual 모드 테스트 완료');
  });

  test('2. Parallel 모드 - 다중 AI 응답 테스트', async ({ page }) => {
    await page.goto('http://localhost:6260/chat');
    await page.waitForTimeout(2000);

    // Parallel 모드 선택
    const parallelBtn = page
      .locator('button:has-text("병렬"), button:has-text("Parallel")')
      .first();
    await parallelBtn.click();
    await page.waitForTimeout(500);

    // AI 선택 확인 (최소 2개)
    const selectedCount = await page.locator('.flex.gap-2.flex-wrap button:has-text("✓")').count();
    console.log(`선택된 AI: ${selectedCount}개`);

    // 만약 선택이 안되어 있으면 선택
    if (selectedCount < 2) {
      const aiButtons = page.locator(
        '.flex.gap-2.flex-wrap button:not(:has-text("감독")):not(:has-text("컨텍스트"))'
      );
      const count = await aiButtons.count();
      for (let i = 0; i < Math.min(count, 3); i++) {
        await aiButtons.nth(i).click();
        await page.waitForTimeout(200);
      }
    }

    // 메시지 입력
    const input = page.locator('input[type="text"]').last();
    await input.fill('React와 Vue의 차이점을 한 줄로 설명해주세요.');

    // 입력 상태 스크린샷
    await page.screenshot({
      path: 'temp-ing/visual-test-2-parallel-input.png',
      fullPage: true,
    });

    // 전송
    const sendBtn = page.locator('button:has-text("Send to"), button:has(svg.lucide-send)').last();
    await sendBtn.click();

    // 처리 중 상태 캡처
    await page.waitForTimeout(3000);
    await page.screenshot({
      path: 'temp-ing/visual-test-2-parallel-processing.png',
      fullPage: true,
    });

    // 응답 대기 (최대 90초)
    try {
      await page.waitForSelector('[class*="response"], [class*="grid"]', { timeout: 90000 });
      await page.waitForTimeout(5000);
    } catch {
      console.log('Parallel 응답 대기 타임아웃');
    }

    // 최종 결과 스크린샷
    await page.screenshot({
      path: 'temp-ing/visual-test-2-parallel-response.png',
      fullPage: true,
    });

    console.log('Parallel 모드 테스트 완료');
  });

  test('3. Discussion 모드 - AI 토론 테스트', async ({ page }) => {
    await page.goto('http://localhost:6260/chat');
    await page.waitForTimeout(2000);

    // Discussion 모드 선택
    const discussionBtn = page
      .locator('button:has-text("토론"), button:has-text("Discussion")')
      .first();
    await discussionBtn.click();
    await page.waitForTimeout(500);

    // 라운드 수 설정 (1라운드로 빠른 테스트)
    const roundsInput = page.locator('input[type="number"]').first();
    if (await roundsInput.isVisible()) {
      await roundsInput.fill('1');
    }

    // 토론 주제 입력
    const topicInput = page
      .locator('input[placeholder*="topic"], input[placeholder*="토론"]')
      .first();
    if (await topicInput.isVisible()) {
      await topicInput.fill('AI가 인간의 일자리를 대체할까요?');
    }

    // 입력 상태 스크린샷
    await page.screenshot({
      path: 'temp-ing/visual-test-3-discussion-input.png',
      fullPage: true,
    });

    // 토론 시작
    const startBtn = page
      .locator('button:has-text("Start Discussion"), button:has-text("토론 시작")')
      .first();
    if ((await startBtn.isVisible()) && (await startBtn.isEnabled())) {
      await startBtn.click();

      // 토론 진행 중 캡처
      await page.waitForTimeout(5000);
      await page.screenshot({
        path: 'temp-ing/visual-test-3-discussion-progress.png',
        fullPage: true,
      });

      // 토론 완료 대기 (최대 2분)
      try {
        await page.waitForSelector('text=completed, text=완료', { timeout: 120000 });
      } catch {
        console.log('Discussion 완료 대기 타임아웃');
      }

      await page.waitForTimeout(2000);
    }

    // 최종 결과 스크린샷
    await page.screenshot({
      path: 'temp-ing/visual-test-3-discussion-result.png',
      fullPage: true,
    });

    console.log('Discussion 모드 테스트 완료');
  });

  test('4. Consensus 모드 - AI 투표 테스트', async ({ page }) => {
    await page.goto('http://localhost:6260/chat');
    await page.waitForTimeout(2000);

    // Consensus 모드 선택
    const consensusBtn = page
      .locator('button:has-text("합의"), button:has-text("Consensus")')
      .first();
    await consensusBtn.click();
    await page.waitForTimeout(500);

    // 질문 입력
    const questionInput = page
      .locator('input[placeholder*="question"], input[placeholder*="problem"]')
      .first();
    if (await questionInput.isVisible()) {
      await questionInput.fill('프로젝트에서 TypeScript를 사용해야 할까요?');
    }

    // 입력 상태 스크린샷
    await page.screenshot({
      path: 'temp-ing/visual-test-4-consensus-input.png',
      fullPage: true,
    });

    // 합의 프로세스 시작
    const startBtn = page
      .locator('button:has-text("Start Consensus"), button:has-text("합의 시작")')
      .first();
    if ((await startBtn.isVisible()) && (await startBtn.isEnabled())) {
      await startBtn.click();

      // 제안 수집 중 캡처
      await page.waitForTimeout(5000);
      await page.screenshot({
        path: 'temp-ing/visual-test-4-consensus-proposing.png',
        fullPage: true,
      });

      // 투표 진행 중 캡처
      await page.waitForTimeout(10000);
      await page.screenshot({
        path: 'temp-ing/visual-test-4-consensus-voting.png',
        fullPage: true,
      });

      // 완료 대기
      try {
        await page.waitForSelector('text=completed, text=완료', { timeout: 120000 });
      } catch {
        console.log('Consensus 완료 대기 타임아웃');
      }

      await page.waitForTimeout(2000);
    }

    // 최종 결과 스크린샷
    await page.screenshot({
      path: 'temp-ing/visual-test-4-consensus-result.png',
      fullPage: true,
    });

    console.log('Consensus 모드 테스트 완료');
  });

  test('5. Unified 모드 - 통합 Agent 테스트', async ({ page }) => {
    await page.goto('http://localhost:6260/chat');
    await page.waitForTimeout(2000);

    // Unified 모드 선택
    const unifiedBtn = page.locator('button:has-text("통합"), button:has-text("Unified")').first();
    await unifiedBtn.click();
    await page.waitForTimeout(500);

    // 메시지 입력 (textarea 또는 input)
    const input = page.locator('textarea, input[type="text"]').last();
    await input.fill('이 프로젝트의 구조를 분석해주세요.');

    // 입력 상태 스크린샷
    await page.screenshot({
      path: 'temp-ing/visual-test-5-unified-input.png',
      fullPage: true,
    });

    // 전송
    const sendBtn = page.locator('button:has(svg), button[type="submit"]').last();
    if (await sendBtn.isVisible()) {
      await sendBtn.click();

      // 처리 중 캡처
      await page.waitForTimeout(3000);
      await page.screenshot({
        path: 'temp-ing/visual-test-5-unified-processing.png',
        fullPage: true,
      });

      // 응답 대기
      try {
        await page.waitForTimeout(30000);
      } catch {
        console.log('Unified 응답 대기');
      }
    }

    // 최종 결과 스크린샷
    await page.screenshot({
      path: 'temp-ing/visual-test-5-unified-result.png',
      fullPage: true,
    });

    console.log('Unified 모드 테스트 완료');
  });
});
