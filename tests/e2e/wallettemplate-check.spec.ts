/**
 * wallettemplate.framer.website 다운로드 검증 테스트
 */
import { test, expect } from '@playwright/test';

test('wallettemplate 원본 vs 로컬 비교', async ({ page, context }) => {
  const downloadId = 'dl-1766645024572-7vnxg3n';
  const originalUrl = 'https://wallettemplate.framer.website/';
  const localUrl = `http://localhost:6260/api/downloader/preview?taskId=${downloadId}`;

  console.log('=== wallettemplate 다운로드 검증 ===\n');

  // 1. 원본 사이트 확인
  console.log('1. 원본 사이트 접속 테스트...');
  try {
    const originalResponse = await page.goto(originalUrl, { timeout: 30000 });
    console.log(`   원본 상태: ${originalResponse?.status()}`);
    await page.waitForTimeout(3000);
    await page.screenshot({ path: 'temp-ing/wallettemplate-original.png', fullPage: true });
    console.log('   ✅ 원본 스크린샷 저장됨');
  } catch (e: any) {
    console.log(`   ❌ 원본 접속 실패: ${e.message}`);
  }

  // 2. 로컬 프리뷰 확인
  console.log('\n2. 로컬 프리뷰 테스트...');
  const newPage = await context.newPage();
  try {
    const localResponse = await newPage.goto(localUrl, { timeout: 30000 });
    console.log(`   로컬 상태: ${localResponse?.status()}`);
    await newPage.waitForTimeout(3000);
    await newPage.screenshot({ path: 'temp-ing/wallettemplate-local.png', fullPage: true });
    console.log('   ✅ 로컬 스크린샷 저장됨');

    // HTML 내용 확인
    const html = await newPage.content();
    const hasFramerRuntime = html.includes('framer');
    const hasAnimations = html.includes('animation') || html.includes('@keyframes');
    console.log(`   - Framer 런타임: ${hasFramerRuntime ? '✅' : '❌'}`);
    console.log(`   - 애니메이션: ${hasAnimations ? '✅' : '❌'}`);

    // 이미지 로딩 확인
    const images = await newPage.locator('img').count();
    const loadedImages = await newPage.evaluate(() => {
      const imgs = document.querySelectorAll('img');
      return Array.from(imgs).filter((img) => (img as HTMLImageElement).complete).length;
    });
    console.log(`   - 이미지: ${loadedImages}/${images} 로드됨`);

    // CSS 로딩 확인
    const stylesheets = await newPage.evaluate(() => document.styleSheets.length);
    console.log(`   - 스타일시트: ${stylesheets}개 로드됨`);
  } catch (e: any) {
    console.log(`   ❌ 로컬 프리뷰 실패: ${e.message}`);
  }

  // 3. 파일 시스템 확인
  console.log('\n3. 다운로드 파일 확인...');
  const fs = await import('fs');
  const path = await import('path');
  const downloadPath = `/mnt/d/NCO-Dashboard/downloads/${downloadId}`;

  const checkFile = (file: string) => {
    const filePath = path.join(downloadPath, file);
    try {
      const stat = fs.statSync(filePath);
      return { exists: true, size: stat.size };
    } catch {
      return { exists: false, size: 0 };
    }
  };

  const files = ['index.html', 'css', 'js', 'images', 'fonts'];
  for (const file of files) {
    const result = checkFile(file);
    console.log(
      `   ${result.exists ? '✅' : '❌'} ${file}: ${result.exists ? (result.size > 0 ? `${result.size} bytes` : '디렉토리') : '없음'}`
    );
  }

  await newPage.close();
  console.log('\n=== 검증 완료 ===');
});
