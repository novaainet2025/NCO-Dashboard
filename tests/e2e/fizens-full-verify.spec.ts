import { test, expect } from '@playwright/test';
import { exec, spawn } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

test.describe('Fizens Next.js 전체 검증', () => {
  let serverProcess: any;

  test.beforeAll(async () => {
    // 서버 시작
    console.log('🚀 개발 서버 시작 중...');
    serverProcess = spawn('npm', ['run', 'dev'], {
      cwd: '/mnt/d/NCO-Dashboard/downloads/fizens-framer-ai-nextjs',
      detached: true,
      stdio: 'pipe'
    });
    
    // 서버 준비 대기 (최대 30초)
    let ready = false;
    for (let i = 0; i < 30; i++) {
      try {
        const response = await fetch('http://localhost:3000');
        if (response.ok) {
          ready = true;
          console.log('✅ 서버 준비 완료!');
          break;
        }
      } catch (e) {
        // 아직 준비 안됨
      }
      await new Promise(r => setTimeout(r, 1000));
      console.log(`   대기 중... ${i + 1}초`);
    }
    
    if (!ready) {
      throw new Error('서버 시작 실패!');
    }
  });

  test.afterAll(async () => {
    // 서버 종료
    if (serverProcess) {
      process.kill(-serverProcess.pid, 'SIGTERM');
    }
  });

  test('1. 메인 페이지 로드 및 스크린샷', async ({ page }) => {
    console.log('\n📸 Step 1: 메인 페이지 로드');
    await page.goto('http://localhost:3000', { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(3000);
    
    await page.screenshot({ path: 'temp-ing/fizens-verify-1-main.png', fullPage: false });
    console.log('   스크린샷 저장: temp-ing/fizens-verify-1-main.png');
    
    const title = await page.title();
    console.log('   페이지 제목:', title);
    expect(title).toContain('Fizens');
  });

  test('2. OG 메타 태그 확인', async ({ page }) => {
    console.log('\n🏷️ Step 2: OG 메타 태그 확인');
    await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });
    
    const ogTitle = await page.$eval('meta[property="og:title"]', el => el.getAttribute('content')).catch(() => null);
    const ogImage = await page.$eval('meta[property="og:image"]', el => el.getAttribute('content')).catch(() => null);
    const ogDesc = await page.$eval('meta[property="og:description"]', el => el.getAttribute('content')).catch(() => null);
    const twitterCard = await page.$eval('meta[name="twitter:card"]', el => el.getAttribute('content')).catch(() => null);
    
    console.log('   og:title:', ogTitle);
    console.log('   og:image:', ogImage);
    console.log('   og:description:', ogDesc);
    console.log('   twitter:card:', twitterCard);
    
    expect(ogTitle).toBeTruthy();
    expect(ogImage).toContain('og-image.png');
  });

  test('3. OG 이미지 직접 접근 확인', async ({ page }) => {
    console.log('\n🖼️ Step 3: OG 이미지 직접 접근');
    const response = await page.goto('http://localhost:3000/images/og-image.png');
    
    console.log('   상태 코드:', response?.status());
    console.log('   Content-Type:', response?.headers()['content-type']);
    
    expect(response?.status()).toBe(200);
    expect(response?.headers()['content-type']).toContain('image');
    
    await page.screenshot({ path: 'temp-ing/fizens-verify-2-og-image.png' });
    console.log('   스크린샷 저장: temp-ing/fizens-verify-2-og-image.png');
  });

  test('4. iframe 내부 콘텐츠 확인', async ({ page }) => {
    console.log('\n📦 Step 4: iframe 콘텐츠 확인');
    await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);
    
    const iframe = page.frameLocator('iframe');
    
    // iframe 내부 요소 확인
    const hasContent = await iframe.locator('body').count() > 0;
    console.log('   iframe body 존재:', hasContent);
    
    await page.screenshot({ path: 'temp-ing/fizens-verify-3-iframe.png', fullPage: false });
    console.log('   스크린샷 저장: temp-ing/fizens-verify-3-iframe.png');
    
    expect(hasContent).toBeTruthy();
  });
});
