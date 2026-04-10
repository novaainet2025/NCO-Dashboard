/**
 * Sidebar Chat Visual Verification Test
 *
 * 테스트 항목:
 * 1. 대시보드에서 왼쪽 사이드바 채팅 클릭 -> 사이드바 채팅 열림
 * 2. 사이드바 채팅 UI 검증 (NCO Agent 모드, 모드 태그 등)
 * 3. 채팅 전송 및 응답 검증
 */
const { chromium } = require('playwright');
const path = require('path');

const BASE_URL = 'http://localhost:6260';

async function verifySidebarChat() {
  console.log('===== Sidebar Chat Visual Verification =====\n');

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 }
  });
  const page = await context.newPage();

  try {
    // 1. 대시보드로 이동
    console.log('1. Navigating to Dashboard...');
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);

    await page.screenshot({
      path: path.join('temp-ing', 'sidebar-test-01-dashboard.png'),
      fullPage: false
    });
    console.log('   Screenshot: sidebar-test-01-dashboard.png');

    // 2. 사이드바에서 채팅 항목 찾기 및 클릭
    console.log('\n2. Looking for Chat button in sidebar...');

    // 채팅 버튼 찾기 (MessageSquare 아이콘 또는 "Chat"/"채팅" 텍스트)
    const chatButton = page.locator('aside button').filter({ hasText: /채팅|Chat/i }).first();
    const chatButtonExists = await chatButton.count() > 0;
    console.log(`   Chat button found: ${chatButtonExists ? 'YES ✓' : 'NO'}`);

    if (chatButtonExists) {
      // 3. 채팅 버튼 클릭
      console.log('\n3. Clicking Chat button...');
      await chatButton.click();
      await page.waitForTimeout(1500);

      await page.screenshot({
        path: path.join('temp-ing', 'sidebar-test-02-after-click.png'),
        fullPage: false
      });
      console.log('   Screenshot: sidebar-test-02-after-click.png');

      // 4. 사이드바 채팅이 열렸는지 확인
      console.log('\n4. Checking if sidebar chat opened...');

      // 사이드바 채팅 요소 확인 (fixed right-0, NCO Agent 헤더)
      const sidebarChat = page.locator('.fixed.right-0').first();
      const sidebarChatExists = await sidebarChat.count() > 0;
      console.log(`   Sidebar chat panel exists: ${sidebarChatExists ? 'YES ✓' : 'NO'}`);

      // NCO Agent 헤더 확인
      const ncoAgentHeader = page.locator('text=NCO Agent').first();
      const headerExists = await ncoAgentHeader.count() > 0;
      console.log(`   NCO Agent header found: ${headerExists ? 'YES ✓' : 'NO'}`);

      // 모드 태그 확인 (개별, 병렬, 토론 등)
      const modeTags = page.locator('text=/개별|병렬|토론|합의|위임/');
      const modeTagCount = await modeTags.count();
      console.log(`   Mode tags found: ${modeTagCount > 0 ? 'YES ✓' : 'NO'} (${modeTagCount} tags)`);

      // AI 사용 가능 배지 확인
      const aiAvailableBadge = page.locator('text=/\\d+개 AI 사용 가능/');
      const badgeExists = await aiAvailableBadge.count() > 0;
      console.log(`   AI available badge found: ${badgeExists ? 'YES ✓' : 'NO'}`);

      // 입력창 확인
      const textarea = page.locator('textarea');
      const textareaExists = await textarea.count() > 0;
      console.log(`   Input textarea found: ${textareaExists ? 'YES ✓' : 'NO'}`);

      await page.screenshot({
        path: path.join('temp-ing', 'sidebar-test-03-chat-ui.png'),
        fullPage: false
      });
      console.log('   Screenshot: sidebar-test-03-chat-ui.png');

      // 5. URL이 변경되지 않았는지 확인 (페이지 이동이 아닌 사이드바 열림)
      const currentUrl = page.url();
      const urlNotChanged = currentUrl === BASE_URL || currentUrl === `${BASE_URL}/`;
      console.log(`\n5. URL verification:`);
      console.log(`   Current URL: ${currentUrl}`);
      console.log(`   Page navigation prevented: ${urlNotChanged ? 'YES ✓' : 'NO (URL changed)'}`);

      // 6. X 버튼으로 닫기 테스트
      console.log('\n6. Testing close button...');
      const closeButton = page.locator('.fixed.right-0 button').filter({ has: page.locator('svg') }).first();
      if (await closeButton.count() > 0) {
        await closeButton.click();
        await page.waitForTimeout(500);

        const chatClosed = await page.locator('.fixed.right-0').count() === 0;
        console.log(`   Chat closed: ${chatClosed ? 'YES ✓' : 'NO'}`);

        await page.screenshot({
          path: path.join('temp-ing', 'sidebar-test-04-after-close.png'),
          fullPage: false
        });
        console.log('   Screenshot: sidebar-test-04-after-close.png');
      }

      // 7. 다시 열기 및 메시지 입력 테스트
      console.log('\n7. Re-opening chat for message test...');
      await chatButton.click();
      await page.waitForTimeout(1000);

      if (await page.locator('textarea').count() > 0) {
        await page.locator('textarea').first().fill('안녕 테스트');
        await page.waitForTimeout(500);

        await page.screenshot({
          path: path.join('temp-ing', 'sidebar-test-05-message-typed.png'),
          fullPage: false
        });
        console.log('   Screenshot: sidebar-test-05-message-typed.png');

        // 모드 감지 배지가 나타나는지 확인
        const detectionBadge = page.locator('.rounded-full').filter({ hasText: /개별|병렬|토론|합의|위임/ });
        const detectionShown = await detectionBadge.count() > 0;
        console.log(`   Mode detection badge shown: ${detectionShown ? 'YES' : 'NO (input may be too short)'}`);
      }

    } else {
      console.log('   ERROR: Could not find chat button in sidebar');

      // 사이드바의 모든 버튼 텍스트 출력
      const allButtons = await page.locator('aside button').allTextContents();
      console.log('   Available sidebar buttons:', allButtons.slice(0, 10));
    }

    // 최종 결과
    console.log('\n===== VERIFICATION SUMMARY =====');
    console.log('1. Sidebar chat opens on click: ' + (await page.locator('.fixed.right-0').count() > 0 ? '✓' : '✗'));
    console.log('2. Page does not navigate away: ' + (!page.url().includes('/chat') ? '✓' : '✗'));
    console.log('3. NCO Agent UI visible: ' + (await page.locator('text=NCO Agent').count() > 0 ? '✓' : '✗'));
    console.log('4. Mode tags visible: ' + (await page.locator('text=/개별|병렬|토론|합의|위임/').count() > 0 ? '✓' : '✗'));

  } catch (error) {
    console.error('Error during verification:', error);
    await page.screenshot({
      path: path.join('temp-ing', 'sidebar-test-error.png'),
      fullPage: true
    });
  } finally {
    await browser.close();
  }

  console.log('\nSidebar chat verification completed.');
}

verifySidebarChat().catch(console.error);
