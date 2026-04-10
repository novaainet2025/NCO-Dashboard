import { test, expect } from '@playwright/test';

test.use({
  baseURL: 'http://localhost:6260',
});

test.describe('PreviewEditor AI 수정 기능 테스트', () => {
  test('AI 수정 기능 상세 분석', async ({ page }) => {
    console.log('\n=== AI 수정 기능 분석 시작 ===');

    // 콘솔 로그 캡처
    const logs: string[] = [];
    page.on('console', (msg) => {
      logs.push(`[${msg.type()}] ${msg.text()}`);
    });

    // 네트워크 요청 캡처
    const apiCalls: { url: string; status: number; body?: string }[] = [];
    page.on('request', (req) => {
      if (req.url().includes('/api/ai/')) {
        console.log('[API Request]', req.method(), req.url());
      }
    });
    page.on('response', (res) => {
      if (res.url().includes('/api/ai/')) {
        apiCalls.push({ url: res.url(), status: res.status() });
        console.log('[API Response]', res.status(), res.url());
      }
    });

    await page.goto('/web-downloader', { waitUntil: 'load' });
    await page.waitForTimeout(3000);
    console.log('1. Web Downloader 페이지 로드 완료');

    // 스크린샷 1: 초기 페이지
    await page.screenshot({ path: 'temp-ing/ai-modify-01-initial.png', fullPage: true });

    // 완료된 작업 찾기
    const completedTask = page
      .locator('[class*="cursor-pointer"]')
      .filter({ hasText: '완료' })
      .first();
    if (await completedTask.isVisible({ timeout: 5000 }).catch(() => false)) {
      await completedTask.click();
      await page.waitForTimeout(1500);
      console.log('2. 완료된 작업 선택');
    } else {
      // 아무 작업이나 선택
      const anyTask = page.locator('[class*="cursor-pointer"]').first();
      if (await anyTask.isVisible().catch(() => false)) {
        await anyTask.click();
        await page.waitForTimeout(1500);
        console.log('2. 첫 번째 작업 선택');
      } else {
        console.log('선택 가능한 작업 없음');
        await page.screenshot({ path: 'temp-ing/ai-modify-02-no-tasks.png', fullPage: true });
        return;
      }
    }

    // 스크린샷 2: 작업 선택됨
    await page.screenshot({ path: 'temp-ing/ai-modify-02-selected.png', fullPage: true });

    // 미리보기 열기 (눈 아이콘)
    const eyeButton = page.locator('button:has(svg.lucide-eye)').first();
    if (await eyeButton.isVisible().catch(() => false)) {
      await eyeButton.click();
      await page.waitForTimeout(3000);
      console.log('3. 미리보기 모달 열림');
    }

    // 스크린샷 3: 미리보기 모달
    await page.screenshot({ path: 'temp-ing/ai-modify-03-preview.png', fullPage: true });

    // 편집 버튼 클릭
    const editButton = page.locator('button:has-text("편집")').first();
    if (await editButton.isVisible().catch(() => false)) {
      await editButton.click();
      await page.waitForTimeout(5000);
      console.log('4. PreviewEditor 열림');
    }

    // 스크린샷 4: 에디터 열림
    await page.screenshot({ path: 'temp-ing/ai-modify-04-editor.png', fullPage: true });

    // iframe 내 요소 클릭
    const iframe = page.locator('iframe').first();
    const iframeBounds = await iframe.boundingBox().catch(() => null);
    console.log('iframe bounds:', iframeBounds);

    if (iframeBounds) {
      // iframe 중앙 부근 클릭하여 요소 선택
      await page.mouse.click(
        iframeBounds.x + iframeBounds.width * 0.5,
        iframeBounds.y + iframeBounds.height * 0.3
      );
      await page.waitForTimeout(2000);
      console.log('5. iframe 내 요소 클릭');

      // 스크린샷 5: 요소 선택됨
      await page.screenshot({ path: 'temp-ing/ai-modify-05-element-selected.png', fullPage: true });

      // 선택된 요소 정보 확인
      const elementInfo = page.locator('text=선택된 요소').first();
      if (await elementInfo.isVisible().catch(() => false)) {
        console.log('6. 요소 선택 확인됨');
      } else {
        console.log('6. 요소 선택 확인 안됨 - 다른 위치 시도');
        // 다른 위치 클릭
        await page.mouse.click(
          iframeBounds.x + iframeBounds.width * 0.3,
          iframeBounds.y + iframeBounds.height * 0.5
        );
        await page.waitForTimeout(2000);
      }

      // AI 수정 입력 필드 찾기
      const aiInput = page.locator('input[placeholder*="배경색"]').first();
      if (await aiInput.isVisible().catch(() => false)) {
        console.log('7. AI 수정 입력 필드 발견');

        // AI 수정 프롬프트 입력
        await aiInput.fill('배경색을 파란색으로');
        await page.waitForTimeout(500);

        // 스크린샷 6: AI 프롬프트 입력
        await page.screenshot({ path: 'temp-ing/ai-modify-06-prompt-entered.png', fullPage: true });

        // 수정 버튼 클릭
        const modifyButton = page
          .locator('button:has-text("수정")')
          .filter({ hasText: /^수정$/ })
          .first();
        if (await modifyButton.isVisible().catch(() => false)) {
          console.log('8. 수정 버튼 클릭');
          await modifyButton.click();
          await page.waitForTimeout(3000);

          // 스크린샷 7: AI 수정 후
          await page.screenshot({ path: 'temp-ing/ai-modify-07-after-modify.png', fullPage: true });

          // API 호출 확인
          console.log('\n=== API 호출 결과 ===');
          apiCalls.forEach((call) => {
            console.log(`  ${call.status} ${call.url}`);
          });

          // 에러 메시지 확인
          const errorMsg = page.locator('text=실패').first();
          if (await errorMsg.isVisible({ timeout: 1000 }).catch(() => false)) {
            console.log('9. 에러 메시지 발견');
            const errorText = await errorMsg.textContent().catch(() => '');
            console.log('   에러 내용:', errorText);
          } else {
            console.log('9. 에러 없음 - 성공?');
          }

          // 성공 메시지 확인
          const successMsg = page.locator('text=완료').first();
          if (await successMsg.isVisible({ timeout: 1000 }).catch(() => false)) {
            console.log('10. 성공 메시지 확인');
          }
        } else {
          console.log('8. 수정 버튼 찾을 수 없음');
          // 현재 버튼 목록
          const buttons = await page.locator('button').allTextContents();
          console.log('   현재 버튼들:', buttons.slice(0, 15));
        }
      } else {
        console.log('7. AI 수정 입력 필드 찾을 수 없음');
        // 현재 입력 필드 목록
        const inputs = await page.locator('input').all();
        console.log('   현재 입력 필드 수:', inputs.length);
      }
    }

    // 콘솔 로그 요약 (에러만)
    console.log('\n=== 콘솔 에러 ===');
    logs.filter((l) => l.includes('error') || l.includes('Error')).forEach((l) => console.log(l));

    // 최종 스크린샷
    await page.screenshot({ path: 'temp-ing/ai-modify-08-final.png', fullPage: true });
    console.log('\n=== 테스트 완료 ===');
    console.log('스크린샷: temp-ing/ai-modify-*.png');
  });

  test('AI 수정 API 직접 테스트', async ({ request }) => {
    console.log('\n=== AI 수정 API 직접 테스트 ===');

    // 테스트 1: 배경색 파란색
    const response1 = await request.post('/api/ai/element-modify', {
      data: {
        prompt: '배경색을 파란색으로',
        element: { tagName: 'div', className: 'test-element', id: 'test' },
        currentStyles: { backgroundColor: '#ffffff' },
      },
    });

    expect(response1.ok()).toBeTruthy();
    const result1 = await response1.json();
    console.log('테스트 1 (배경색 파란색):', JSON.stringify(result1, null, 2));
    expect(result1.result?.success).toBeTruthy();
    expect(result1.result?.changes?.length).toBeGreaterThan(0);

    // 테스트 2: 폰트 크기 24px
    const response2 = await request.post('/api/ai/element-modify', {
      data: {
        prompt: '폰트 크기를 24px로',
        element: { tagName: 'p', className: 'text' },
        currentStyles: { fontSize: '16px' },
      },
    });

    expect(response2.ok()).toBeTruthy();
    const result2 = await response2.json();
    console.log('테스트 2 (폰트 크기 24px):', JSON.stringify(result2, null, 2));

    // 테스트 3: 둥근 모서리
    const response3 = await request.post('/api/ai/element-modify', {
      data: {
        prompt: '모서리를 둥글게 8px',
        element: { tagName: 'button', className: 'btn' },
        currentStyles: {},
      },
    });

    expect(response3.ok()).toBeTruthy();
    const result3 = await response3.json();
    console.log('테스트 3 (둥근 모서리):', JSON.stringify(result3, null, 2));

    // 테스트 4: 그림자 추가
    const response4 = await request.post('/api/ai/element-modify', {
      data: {
        prompt: '그림자 추가',
        element: { tagName: 'div', className: 'card' },
        currentStyles: {},
      },
    });

    expect(response4.ok()).toBeTruthy();
    const result4 = await response4.json();
    console.log('테스트 4 (그림자):', JSON.stringify(result4, null, 2));

    console.log('\n=== API 테스트 완료 ===');
  });
});
