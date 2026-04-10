import { test, expect } from '@playwright/test';

test.describe('Next.js 프로젝트 썸네일 검증', () => {
  test('대시보드에서 Next.js 프로젝트 목록 및 썸네일 확인', async ({ page }) => {
    // 1. 대시보드 접속
    console.log('1. 대시보드 접속...');
    await page.goto('http://localhost:6260/web-downloader', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(3000);
    await page.screenshot({ path: 'temp-ing/nextjs-thumb-1-dashboard.png' });

    // 2. Next.js 탭 클릭
    console.log('2. Next.js 탭 클릭...');
    const nextjsTab = page.locator('button:has-text("Next.js")');
    if (await nextjsTab.count() > 0) {
      await nextjsTab.click();
      await page.waitForTimeout(2000);
      await page.screenshot({ path: 'temp-ing/nextjs-thumb-2-nextjs-tab.png' });
    } else {
      console.log('   Next.js 탭을 찾을 수 없음');
    }

    // 3. 프로젝트 목록 확인
    console.log('3. 프로젝트 목록 확인...');
    const projectCards = page.locator('[class*="bg-card"][class*="rounded-lg"][class*="border"]');
    const count = await projectCards.count();
    console.log(`   발견된 프로젝트: ${count}개`);

    // 4. 썸네일 이미지 확인
    console.log('4. 썸네일 이미지 확인...');
    const thumbnailImages = page.locator('img[src*="nextjs-thumbnail"]');
    const imgCount = await thumbnailImages.count();
    console.log(`   썸네일 이미지: ${imgCount}개`);

    // 5. 각 프로젝트 썸네일 검증
    if (imgCount > 0) {
      for (let i = 0; i < Math.min(imgCount, 4); i++) {
        const img = thumbnailImages.nth(i);
        const src = await img.getAttribute('src');
        console.log(`   - 썸네일 ${i + 1}: ${src?.substring(0, 80)}...`);

        // 이미지 로드 확인
        const isLoaded = await img.evaluate((el) => {
          return (el as HTMLImageElement).complete && (el as HTMLImageElement).naturalWidth > 0;
        });
        console.log(`     로드 상태: ${isLoaded ? '✅ 로드됨' : '❌ 로드 안됨'}`);
      }
    }

    await page.screenshot({ path: 'temp-ing/nextjs-thumb-3-thumbnails.png' });

    // 6. 특정 프로젝트 클릭하여 상세 보기
    console.log('5. 프로젝트 상세 보기...');
    const firstProject = projectCards.first();
    if (await firstProject.count() > 0) {
      await firstProject.click();
      await page.waitForTimeout(1000);
      await page.screenshot({ path: 'temp-ing/nextjs-thumb-4-detail.png' });
    }

    console.log('\n=== 검증 완료 ===');
    console.log(`프로젝트 수: ${count}`);
    console.log(`썸네일 수: ${imgCount}`);
  });

  test('fitflow 프로젝트 개별 실행 테스트', async ({ page }) => {
    // fitflow 프로젝트 dev 서버 시작
    console.log('1. fitflow dev 서버 시작...');

    const { spawn } = await import('child_process');
    const serverProcess = spawn('npm', ['run', 'dev'], {
      cwd: '/mnt/d/NCO-Dashboard/downloads/fitflow-template-framer-website-nextjs',
      detached: true,
      stdio: 'pipe'
    });

    // 서버 준비 대기
    let ready = false;
    for (let i = 0; i < 20; i++) {
      try {
        const response = await fetch('http://localhost:3000');
        if (response.ok) {
          ready = true;
          break;
        }
      } catch {
        // 아직 준비 안됨
      }
      await new Promise(r => setTimeout(r, 1000));
      console.log(`   대기 중... ${i + 1}초`);
    }

    if (!ready) {
      console.log('❌ 서버 시작 실패');
      process.kill(-serverProcess.pid!, 'SIGTERM');
      return;
    }

    console.log('✅ 서버 준비 완료');

    // 2. 페이지 접속
    console.log('2. fitflow 페이지 접속...');
    await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });
    await page.waitForTimeout(3000);
    await page.screenshot({ path: 'temp-ing/fitflow-1-main.png' });

    // 3. OG 이미지 확인
    console.log('3. OG 메타 태그 확인...');
    const ogImage = await page.$eval('meta[property="og:image"]', el => el.getAttribute('content')).catch(() => null);
    console.log(`   og:image: ${ogImage}`);

    // 4. iframe 확인
    console.log('4. iframe 확인...');
    const iframe = await page.$('iframe');
    if (iframe) {
      console.log('   ✅ iframe 존재');
    } else {
      console.log('   ❌ iframe 없음');
    }

    await page.screenshot({ path: 'temp-ing/fitflow-2-final.png' });

    // 서버 종료
    process.kill(-serverProcess.pid!, 'SIGTERM');
    console.log('\n✅ fitflow 테스트 완료');
  });
});
