/**
 * Preview Debug Test - 미리보기 네트워크 요청 분석
 */
import { test, expect } from '@playwright/test';

test.describe('Preview Network Analysis', () => {
  test('analyze preview network requests for external domain calls', async ({ page }) => {
    // 네트워크 요청 수집
    const externalRequests: string[] = [];
    const localRequests: string[] = [];
    const failedRequests: string[] = [];

    page.on('request', (request) => {
      const url = request.url();
      if (url.includes('localhost') || url.includes('127.0.0.1')) {
        localRequests.push(url);
      } else if (url.startsWith('http')) {
        externalRequests.push(url);
      }
    });

    page.on('requestfailed', (request) => {
      failedRequests.push(`${request.url()} - ${request.failure()?.errorText}`);
    });

    // 다운로드 작업 가져오기
    const tasksResponse = await page.request.get('http://localhost:6260/api/downloader/tasks');
    const tasksData = await tasksResponse.json();

    console.log('\n=== Download Tasks ===');
    console.log(`Total tasks: ${tasksData.tasks?.length || 0}`);

    const completedTask = tasksData.tasks?.find((t: any) => t.status === 'completed');
    if (!completedTask) {
      console.log('No completed tasks found');
      return;
    }

    console.log(`Using task: ${completedTask.id}`);
    console.log(`URL: ${completedTask.url}`);
    console.log(`SaveDir: ${completedTask.saveDir}`);

    // 미리보기 페이지로 이동
    const previewUrl = `http://localhost:6260/api/downloader/preview?taskId=${completedTask.id}`;
    console.log(`\nNavigating to: ${previewUrl}`);

    await page.goto(previewUrl, { waitUntil: 'networkidle', timeout: 30000 });

    // 잠시 대기하여 모든 리소스 로드
    await page.waitForTimeout(3000);

    // 결과 출력
    console.log('\n=== Network Request Analysis ===');
    console.log(`\n📍 Local requests (${localRequests.length}):`);
    localRequests.slice(0, 20).forEach((url) => console.log(`  ✓ ${url.substring(0, 150)}`));
    if (localRequests.length > 20) console.log(`  ... and ${localRequests.length - 20} more`);

    console.log(`\n🌐 External requests (${externalRequests.length}):`);
    externalRequests.forEach((url) => console.log(`  ❌ ${url.substring(0, 150)}`));

    console.log(`\n❌ Failed requests (${failedRequests.length}):`);
    failedRequests.slice(0, 10).forEach((url) => console.log(`  ⚠️ ${url.substring(0, 150)}`));

    // 페이지 HTML에서 외부 URL 찾기
    const pageContent = await page.content();
    const externalUrlPattern = /(https?:\/\/(?!localhost)[^\s"'<>]+)/g;
    const htmlExternalUrls = [...new Set(pageContent.match(externalUrlPattern) || [])];

    console.log(`\n📄 External URLs in HTML (${htmlExternalUrls.length}):`);
    htmlExternalUrls.slice(0, 30).forEach((url) => console.log(`  ⚠️ ${url.substring(0, 150)}`));

    // 이미지 src 분석
    const images = await page.$$eval('img', (imgs) =>
      imgs.map((img) => ({
        src: img.getAttribute('src') || '',
        loaded: img.complete && img.naturalWidth > 0,
      }))
    );

    console.log(`\n🖼️ Images (${images.length}):`);
    const externalImages = images.filter(
      (img) =>
        !img.src.includes('localhost') && !img.src.startsWith('/') && !img.src.startsWith('data:')
    );
    console.log(`  External images: ${externalImages.length}`);
    externalImages.slice(0, 10).forEach((img) => console.log(`  ❌ ${img.src.substring(0, 100)}`));

    // 스크립트 src 분석
    const scripts = await page.$$eval('script[src]', (scripts) =>
      scripts.map((s) => s.getAttribute('src') || '')
    );
    const externalScripts = scripts.filter(
      (src) => !src.includes('localhost') && !src.startsWith('/') && !src.startsWith('data:')
    );

    console.log(`\n📜 Scripts (${scripts.length}):`);
    console.log(`  External scripts: ${externalScripts.length}`);
    externalScripts.slice(0, 10).forEach((src) => console.log(`  ❌ ${src.substring(0, 100)}`));

    // CSS link 분석
    const cssLinks = await page.$$eval('link[rel="stylesheet"]', (links) =>
      links.map((l) => l.getAttribute('href') || '')
    );
    const externalCss = cssLinks.filter(
      (href) => !href.includes('localhost') && !href.startsWith('/') && !href.startsWith('data:')
    );

    console.log(`\n🎨 CSS Links (${cssLinks.length}):`);
    console.log(`  External CSS: ${externalCss.length}`);
    externalCss.slice(0, 10).forEach((href) => console.log(`  ❌ ${href.substring(0, 100)}`));

    // 스크린샷 저장
    await page.screenshot({ path: 'temp-ing/preview-debug.png', fullPage: false });
    console.log('\n📸 Screenshot saved to temp-ing/preview-debug.png');

    // 테스트 검증
    console.log('\n=== Test Results ===');
    if (externalRequests.length > 0) {
      console.log(`⚠️ WARNING: ${externalRequests.length} external requests detected!`);
    } else {
      console.log('✅ No external requests - all resources loaded locally');
    }

    // 외부 요청이 없어야 함 (데이터 URL, 폰트 등 제외)
    const problematicRequests = externalRequests.filter(
      (url) =>
        !url.includes('fonts.googleapis.com') &&
        !url.includes('fonts.gstatic.com') &&
        !url.includes('data:')
    );

    expect(
      problematicRequests.length,
      `External domain calls detected: ${problematicRequests.join(', ')}`
    ).toBe(0);
  });

  test('check preview HTML for hardcoded external URLs', async ({ page }) => {
    // 다운로드 작업 가져오기
    const tasksResponse = await page.request.get('http://localhost:6260/api/downloader/tasks');
    const tasksData = await tasksResponse.json();

    const completedTask = tasksData.tasks?.find((t: any) => t.status === 'completed');
    if (!completedTask) {
      test.skip();
      return;
    }

    // 파일 내용 가져오기
    const fileResponse = await page.request.get(
      `http://localhost:6260/api/downloader/tasks/${completedTask.id}/file-content?file=index.html`
    );
    const fileData = await fileResponse.json();

    if (!fileData.content) {
      console.log('No index.html found');
      return;
    }

    console.log('\n=== HTML File Analysis ===');
    console.log(`File: index.html`);
    console.log(`Size: ${fileData.content.length} bytes`);

    // 외부 URL 패턴 찾기
    const originalDomain = new URL(completedTask.url).hostname;
    const originalDomainPattern = new RegExp(
      `https?://[^"'\\s]*${originalDomain.replace(/\./g, '\\.')}[^"'\\s]*`,
      'gi'
    );
    const originalDomainUrls = [...new Set(fileData.content.match(originalDomainPattern) || [])];

    console.log(`\n🔗 Original domain URLs in HTML (${originalDomainUrls.length}):`);
    originalDomainUrls
      .slice(0, 20)
      .forEach((url: string) => console.log(`  ❌ ${url.substring(0, 150)}`));

    // Framer/CDN URLs 찾기
    const cdnPattern = /https?:\/\/[^"'\s]*(framer|cdn|cloudfront|amazonaws|imgix)[^"'\s]*/gi;
    const cdnUrls = [...new Set(fileData.content.match(cdnPattern) || [])];

    console.log(`\n☁️ CDN URLs in HTML (${cdnUrls.length}):`);
    cdnUrls.slice(0, 20).forEach((url: string) => console.log(`  ⚠️ ${url.substring(0, 150)}`));

    if (originalDomainUrls.length > 0) {
      console.log(`\n⚠️ WARNING: ${originalDomainUrls.length} original domain URLs found in HTML!`);
    }
  });
});
