import { test, expect } from '@playwright/test';

test.use({
  baseURL: 'http://localhost:6260',
});

test.describe('AI 수정 - 로고 텍스트를 NOVA로 변경', () => {
  test('로고 텍스트 AI 수정 테스트', async ({ page }) => {
    console.log('\n=== AI 수정 테스트 시작 ===');

    // 콘솔 메시지 캡처
    const consoleLogs: string[] = [];
    page.on('console', (msg) => {
      const text = `[${msg.type()}] ${msg.text()}`;
      consoleLogs.push(text);
      if (msg.type() === 'error' || msg.text().includes('AI') || msg.text().includes('modify')) {
        console.log(text);
      }
    });

    // API 응답 캡처
    page.on('response', async (res) => {
      if (res.url().includes('/api/ai/')) {
        const status = res.status();
        let body = '';
        try {
          body = await res.text();
        } catch {}
        console.log(`[API] ${status} ${res.url()}`);
        if (body) console.log(`[API Response] ${body.substring(0, 500)}`);
      }
    });

    // 1. Web Downloader 페이지 로드
    await page.goto('/web-downloader', { waitUntil: 'load' });
    await page.waitForTimeout(3000);
    console.log('1. Web Downloader 페이지 로드 완료');
    await page.screenshot({ path: 'temp-ing/ai-logo-01-initial.png', fullPage: true });

    // 2. 완료된 작업 선택
    const completedTask = page
      .locator('[class*="cursor-pointer"]')
      .filter({ hasText: '완료' })
      .first();
    if (await completedTask.isVisible({ timeout: 5000 }).catch(() => false)) {
      await completedTask.click();
      await page.waitForTimeout(1500);
      console.log('2. 완료된 작업 선택');
    } else {
      const anyTask = page.locator('[class*="cursor-pointer"]').first();
      await anyTask.click();
      await page.waitForTimeout(1500);
      console.log('2. 첫 번째 작업 선택');
    }
    await page.screenshot({ path: 'temp-ing/ai-logo-02-selected.png', fullPage: true });

    // 3. 미리보기 열기 (눈 아이콘)
    const eyeButton = page.locator('button:has(svg.lucide-eye)').first();
    if (await eyeButton.isVisible().catch(() => false)) {
      await eyeButton.click();
      await page.waitForTimeout(3000);
      console.log('3. 미리보기 모달 열림');
    }
    await page.screenshot({ path: 'temp-ing/ai-logo-03-preview.png', fullPage: true });

    // 4. 편집 버튼 클릭 (JavaScript로 직접 클릭)
    await page.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('button'));
      const editBtn = buttons.find((btn) => btn.textContent?.includes('편집'));
      if (editBtn) {
        console.log('[Test] 편집 버튼 찾음:', editBtn.className);
        editBtn.click();
      } else {
        console.log('[Test] 편집 버튼 없음');
      }
    });
    await page.waitForTimeout(5000);
    console.log('4. PreviewEditor 열림');
    await page.screenshot({ path: 'temp-ing/ai-logo-04-editor.png', fullPage: true });

    // 5. iframe에서 로고 요소 찾아 클릭
    const iframe = page.locator('iframe').first();
    const iframeBounds = await iframe.boundingBox().catch(() => null);
    console.log('iframe bounds:', iframeBounds);

    if (iframeBounds) {
      // 로고는 보통 왼쪽 상단에 있음 - 여러 위치 시도
      const clickPositions = [
        { x: 0.1, y: 0.08, name: '왼쪽 상단 (로고 위치)' },
        { x: 0.15, y: 0.1, name: '로고 주변' },
        { x: 0.08, y: 0.15, name: '헤더 왼쪽' },
      ];

      for (const pos of clickPositions) {
        await page.mouse.click(
          iframeBounds.x + iframeBounds.width * pos.x,
          iframeBounds.y + iframeBounds.height * pos.y
        );
        await page.waitForTimeout(1500);
        console.log(`5. ${pos.name} 클릭`);

        // 선택된 요소 정보 확인
        const selectedInfo = await page.evaluate(() => {
          const infoElements = document.querySelectorAll('[class*="text-xs"], [class*="text-sm"]');
          for (const el of infoElements) {
            const text = el.textContent || '';
            if (text.includes('선택된') || text.includes('태그') || text.includes('<')) {
              return text.substring(0, 200);
            }
          }
          return null;
        });

        if (selectedInfo) {
          console.log('   선택된 요소:', selectedInfo);
          break;
        }
      }

      await page.screenshot({ path: 'temp-ing/ai-logo-05-element-selected.png', fullPage: true });

      // 6. AI 수정 입력 필드 찾기
      console.log('6. AI 수정 입력 필드 찾기...');

      // 입력 필드 목록 확인
      const inputFields = await page.locator('input').all();
      console.log(`   입력 필드 수: ${inputFields.length}`);

      for (let i = 0; i < Math.min(inputFields.length, 10); i++) {
        const placeholder = await inputFields[i].getAttribute('placeholder').catch(() => '');
        const value = await inputFields[i].inputValue().catch(() => '');
        if (placeholder || value) {
          console.log(`   입력 필드 ${i}: placeholder="${placeholder}", value="${value}"`);
        }
      }

      // AI 수정 입력 필드 찾기 (다양한 선택자 시도)
      const aiInputSelectors = [
        'input[placeholder*="배경색"]',
        'input[placeholder*="AI"]',
        'input[placeholder*="수정"]',
        'input[placeholder*="변경"]',
        'input[placeholder*="스타일"]',
        'textarea[placeholder*="AI"]',
      ];

      let aiInput = null;
      for (const selector of aiInputSelectors) {
        const input = page.locator(selector).first();
        if (await input.isVisible({ timeout: 1000 }).catch(() => false)) {
          aiInput = input;
          console.log(`   AI 입력 필드 찾음: ${selector}`);
          break;
        }
      }

      if (!aiInput) {
        // 모든 입력 필드 중 placeholder가 있는 것 찾기
        for (const input of inputFields) {
          const placeholder = await input.getAttribute('placeholder').catch(() => '');
          if (
            placeholder &&
            (placeholder.includes('색') ||
              placeholder.includes('AI') ||
              placeholder.includes('수정'))
          ) {
            aiInput = input;
            console.log(`   AI 입력 필드 발견: ${placeholder}`);
            break;
          }
        }
      }

      await page.screenshot({ path: 'temp-ing/ai-logo-06-before-ai-input.png', fullPage: true });

      if (aiInput) {
        // 7. AI 수정 프롬프트 입력
        console.log('7. AI 프롬프트 입력: "텍스트를 NOVA로 변경"');
        await aiInput.fill('텍스트를 NOVA로 변경');
        await page.waitForTimeout(500);
        await page.screenshot({ path: 'temp-ing/ai-logo-07-prompt-entered.png', fullPage: true });

        // 8. 수정 버튼 찾아 클릭
        const modifyButtons = await page.locator('button').all();
        let modifyBtn = null;
        for (const btn of modifyButtons) {
          const text = await btn.textContent().catch(() => '');
          if (text?.includes('수정') && !text?.includes('AI')) {
            modifyBtn = btn;
            break;
          }
        }

        if (modifyBtn) {
          console.log('8. 수정 버튼 클릭');
          await modifyBtn.click();
          await page.waitForTimeout(3000);
          await page.screenshot({ path: 'temp-ing/ai-logo-08-after-modify.png', fullPage: true });

          // 결과 확인
          console.log('\n=== AI 수정 결과 ===');
          const errorMsg = page.locator('text=실패').first();
          const successMsg = page.locator('text=완료').first();

          if (await errorMsg.isVisible({ timeout: 1000 }).catch(() => false)) {
            const errorText = await errorMsg.textContent().catch(() => '');
            console.log('❌ 에러 발생:', errorText);
          } else if (await successMsg.isVisible({ timeout: 1000 }).catch(() => false)) {
            console.log('✅ 성공!');
          } else {
            console.log('⚠️ 결과 확인 필요');
          }
        } else {
          console.log('8. 수정 버튼 찾을 수 없음');
          const allButtons = await page.locator('button').allTextContents();
          console.log('   현재 버튼들:', allButtons.slice(0, 15));
        }
      } else {
        console.log('7. AI 수정 입력 필드 찾을 수 없음');

        // 현재 UI 상태 분석
        const pageContent = await page.content();
        const hasAiInput = pageContent.includes('배경색') || pageContent.includes('AI 수정');
        console.log('   페이지에 AI 관련 요소 있음:', hasAiInput);
      }
    } else {
      console.log('iframe을 찾을 수 없음');
    }

    // 콘솔 에러 출력
    console.log('\n=== 콘솔 에러 ===');
    consoleLogs
      .filter((l) => l.includes('error') || l.includes('Error'))
      .forEach((l) => console.log(l));

    // 최종 스크린샷
    await page.screenshot({ path: 'temp-ing/ai-logo-09-final.png', fullPage: true });
    console.log('\n=== 테스트 완료 ===');
    console.log('스크린샷: temp-ing/ai-logo-*.png');
  });
});
