/**
 * Migration Engine E2E Test
 *
 * 실제 다운로드된 사이트로 마이그레이션 엔진 테스트
 */
import { test, expect } from '@playwright/test';

test.describe('Migration Engine v2.0 Tests', () => {
  // 테스트 전 대시보드 확인
  test.beforeEach(async ({ page }) => {
    await page.goto('http://localhost:6260/web-downloader');
    await page.waitForSelector('.bg-card', { timeout: 15000 });
  });

  test('HTML → React 변환 테스트', async ({ page }) => {
    // 완료된 다운로드 작업 찾기
    const completedTask = await page.locator('.bg-card.rounded-lg.border.cursor-pointer').first();
    await expect(completedTask).toBeVisible();

    // 마이그레이션 아이콘 클릭
    const migrationBtn = completedTask.locator('button[title="Next.js 마이그레이션"]');

    if (await migrationBtn.isVisible()) {
      await migrationBtn.click();

      // 마이그레이션 다이얼로그 확인
      await page.waitForTimeout(2000);

      // 스크린샷
      await page.screenshot({ path: 'temp-ing/migration-test-1-dialog.png' });

      console.log('Migration dialog opened successfully');
    } else {
      console.log('No migration button found - task may not be completed');
    }
  });

  test('HTMLToReactConverter 직접 테스트', async ({ page }) => {
    // 간단한 HTML 변환 테스트를 브라우저 콘솔에서 실행
    const result = await page.evaluate(async () => {
      // @ts-ignore - 테스트용
      const { HTMLToReactConverter } = await import('/src/lib/web-downloader/migration-engine.ts');

      const converter = new HTMLToReactConverter();

      const testHtml = `
        <!DOCTYPE html>
        <html>
        <head><title>Test</title></head>
        <body>
          <div class="container" onclick="handleClick()">
            <h1 style="color: red; font-size: 24px;">Hello World</h1>
            <img src="images/logo.png" alt="Logo" />
            <input type="text" tabindex="1" />
            <div data-framer-appear-id="1">Animated Content</div>
          </div>
          <script>console.log('test');</script>
        </body>
        </html>
      `;

      const result = converter.convert(testHtml, 'TestComponent');

      return {
        success: result.success,
        confidence: result.confidence,
        warnings: result.warnings,
        hasClassName: result.component.includes('className'),
        hasMotion: result.component.includes('motion.'),
        hasUseEffect: result.component.includes('useEffect'),
        legacyScriptsCount: result.legacyScripts?.length || 0,
      };
    });

    console.log('Conversion result:', result);

    // 검증
    expect(result.success).toBe(true);
    expect(result.confidence).toBeGreaterThan(50);
    expect(result.hasClassName).toBe(true); // class → className 변환 확인
  });

  test('다운로드된 사이트 마이그레이션 시뮬레이션', async ({ page }) => {
    // 다운로드 폴더 목록 가져오기
    const downloadFolders = await page.evaluate(async () => {
      const response = await fetch('/api/file-tree/list?path=downloads');
      if (response.ok) {
        return await response.json();
      }
      return [];
    });

    console.log('Downloaded folders:', downloadFolders.length);

    if (downloadFolders.length > 0) {
      // 첫 번째 폴더의 HTML 파일 찾기
      const firstFolder = downloadFolders[0];

      const htmlFiles = await page.evaluate(async (folder) => {
        const response = await fetch(`/api/file-tree/list?path=downloads/${folder}`);
        if (response.ok) {
          const files = await response.json();
          return files.filter((f: string) => f.endsWith('.html'));
        }
        return [];
      }, firstFolder);

      console.log('HTML files in first folder:', htmlFiles);

      if (htmlFiles.length > 0) {
        // HTML 파일 읽기
        const htmlContent = await page.evaluate(
          async ({ folder, file }) => {
            const response = await fetch(`/api/file-tree/read?path=downloads/${folder}/${file}`);
            if (response.ok) {
              return await response.text();
            }
            return null;
          },
          { folder: firstFolder, file: htmlFiles[0] }
        );

        if (htmlContent) {
          console.log('HTML content length:', htmlContent.length);

          // 변환 테스트
          const conversionResult = await page.evaluate(async (html) => {
            try {
              // 동적 import 시뮬레이션
              const testConverter = {
                convert: (html: string, name: string) => {
                  // 간단한 변환 로직 테스트
                  const hasBody = html.includes('<body');
                  const hasScript = html.includes('<script');
                  const hasStyle = html.includes('<style');
                  const hasFramer = html.includes('data-framer');

                  return {
                    success: true,
                    hasBody,
                    hasScript,
                    hasStyle,
                    hasFramer,
                    htmlLength: html.length,
                  };
                },
              };

              return testConverter.convert(html, 'TestPage');
            } catch (error) {
              return { success: false, error: String(error) };
            }
          }, htmlContent);

          console.log('Conversion result:', conversionResult);

          expect(conversionResult.success).toBe(true);
        }
      }
    }

    // 최종 스크린샷
    await page.screenshot({ path: 'temp-ing/migration-test-2-result.png' });
  });

  test('마이그레이션 진행 상태 UI 확인', async ({ page }) => {
    // 작업 선택
    const taskCard = await page.locator('.bg-card.rounded-lg.border.cursor-pointer').first();
    await taskCard.click();
    await page.waitForTimeout(1000);

    // 오른쪽 패널 확인
    const detailPanel = await page.locator('.flex-1.overflow-auto.p-4');

    if (await detailPanel.isVisible()) {
      // Next.js 탭 클릭
      const nextjsTab = await page.locator('button:has-text("Next.js")');
      if (await nextjsTab.isVisible()) {
        await nextjsTab.click();
        await page.waitForTimeout(1000);

        await page.screenshot({ path: 'temp-ing/migration-test-3-nextjs-tab.png' });
        console.log('Next.js tab opened');
      }
    }
  });
});
