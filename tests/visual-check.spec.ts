/**
 * NCO v7 Polyfill Visual Check
 * Framer와 Webflow 사이트 시각적 확인
 */

import { test, expect } from '@playwright/test';
import { spawn, ChildProcess } from 'child_process';
import * as path from 'path';

const DOWNLOADS_DIR = '/mnt/d/NCO-Dashboard/downloads/test-sites';

// 테스트할 사이트들
const TEST_SITES = [
  { name: 'viral-sma_framer_website', type: 'Framer', port: 9901 },
  { name: 'vrtxs_webflow_io', type: 'Webflow', port: 9902 },
];

let servers: ChildProcess[] = [];

// 간단한 HTTP 서버 시작
async function startServer(sitePath: string, port: number): Promise<ChildProcess> {
  return new Promise((resolve, reject) => {
    const server = spawn('npx', ['serve', '-l', port.toString(), '-s', sitePath], {
      stdio: ['ignore', 'pipe', 'pipe'],
      shell: true,
    });

    let started = false;

    server.stdout?.on('data', (data) => {
      const output = data.toString();
      if (output.includes('Accepting connections') || output.includes('Local:')) {
        started = true;
        resolve(server);
      }
    });

    server.stderr?.on('data', (data) => {
      console.error(`Server error: ${data}`);
    });

    // 3초 후에도 시작 안되면 그냥 진행
    setTimeout(() => {
      if (!started) resolve(server);
    }, 3000);
  });
}

test.describe('NCO v7 Polyfill Visual Check', () => {
  test.beforeAll(async () => {
    // 서버들 시작
    for (const site of TEST_SITES) {
      const sitePath = path.join(DOWNLOADS_DIR, site.name);
      console.log(`Starting server for ${site.name} on port ${site.port}...`);
      const server = await startServer(sitePath, site.port);
      servers.push(server);
    }
    // 서버 안정화 대기
    await new Promise((r) => setTimeout(r, 2000));
  });

  test.afterAll(async () => {
    // 서버들 종료
    for (const server of servers) {
      server.kill('SIGTERM');
    }
  });

  for (const site of TEST_SITES) {
    test(`${site.type}: ${site.name} - 레이아웃 확인`, async ({ page }) => {
      const url = `http://localhost:${site.port}`;

      // 페이지 로드
      await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });

      // 5초 대기 (애니메이션 및 preloader 완료)
      await page.waitForTimeout(5000);

      // 스크린샷 저장
      const screenshotPath = `/mnt/d/NCO-Dashboard/temp-ing/v7-${site.name}-main.png`;
      await page.screenshot({ path: screenshotPath, fullPage: false });
      console.log(`Screenshot saved: ${screenshotPath}`);

      // 기본 레이아웃 검증
      // 1. body가 보이는지
      const bodyVisible = await page.locator('body').isVisible();
      expect(bodyVisible).toBe(true);

      // 2. 주요 콘텐츠가 있는지
      const hasContent = await page.evaluate(() => {
        const body = document.body;
        return body.innerText.length > 100;
      });
      expect(hasContent).toBe(true);

      // 3. 스크롤 가능한지
      const isScrollable = await page.evaluate(() => {
        return document.documentElement.scrollHeight > window.innerHeight;
      });
      console.log(`Scrollable: ${isScrollable}`);

      // 4. preloader가 숨겨졌는지 (Framer)
      if (site.type === 'Framer') {
        const preloaderHidden = await page.evaluate(() => {
          const preloader = document.querySelector('[data-framer-name="Preloader"]');
          if (!preloader) return true;
          const style = window.getComputedStyle(preloader);
          return style.opacity === '0' || style.visibility === 'hidden' || style.display === 'none';
        });
        console.log(`Preloader hidden: ${preloaderHidden}`);
      }

      // 5. 요소들이 겹치지 않는지 (간단한 체크)
      const layoutOk = await page.evaluate(() => {
        const nav = document.querySelector('nav, header, [class*="nav"], [class*="header"]');
        const main = document.querySelector('main, section, [class*="hero"], [class*="content"]');

        if (!nav || !main) return true; // 없으면 OK

        const navRect = nav.getBoundingClientRect();
        const mainRect = main.getBoundingClientRect();

        // nav와 main이 심하게 겹치면 레이아웃 깨짐
        const overlap = !(navRect.bottom < mainRect.top || navRect.top > mainRect.bottom);

        // 약간의 겹침은 OK (sticky header 등)
        if (overlap) {
          const overlapAmount =
            Math.min(navRect.bottom, mainRect.bottom) - Math.max(navRect.top, mainRect.top);
          return overlapAmount < 200; // 200px 이상 겹치면 문제
        }
        return true;
      });
      console.log(`Layout OK: ${layoutOk}`);

      // 내비게이션 클릭 테스트 (다른 페이지)
      const navLinks = await page
        .locator('a[href*="about"], a[href*="contact"], a[href*="blog"]')
        .all();
      if (navLinks.length > 0) {
        await navLinks[0].click();
        await page.waitForTimeout(2000);

        const screenshotPath2 = `/mnt/d/NCO-Dashboard/temp-ing/v7-${site.name}-nav.png`;
        await page.screenshot({ path: screenshotPath2, fullPage: false });
        console.log(`Nav screenshot saved: ${screenshotPath2}`);
      }
    });
  }
});
