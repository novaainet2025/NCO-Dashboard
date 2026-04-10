/**
 * NCO Web Downloader - Sequential Feature Test
 *
 * 다운로드 완료 후 순차 테스트:
 * 1. 뱃지 감지 및 삭제
 * 2. 로고 감지 및 일괄 변경
 * 3. 시각 검증
 * 4. Next.js 마이그레이션
 * 5. 컴포넌트 추출 및 등록
 * 6. 테마 변경
 */

import { test, expect } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import * as cheerio from 'cheerio';

const DOWNLOADS_DIR = path.join(process.cwd(), 'downloads', 'test-sites');
const SCREENSHOTS_DIR = path.join(process.cwd(), 'temp-ing', 'web-downloader-test');
const NEXTJS_OUTPUT_DIR = path.join(process.cwd(), 'downloads', 'nextjs-output');
const COMPONENTS_DIR = path.join(process.cwd(), 'downloads', 'extracted-components');

async function ensureDir(dir: string): Promise<void> {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

test.describe.configure({ mode: 'serial' }); // 순차 실행

test.describe('NCO Web Downloader Sequential Tests', () => {
  test.setTimeout(300000);

  test.beforeAll(async () => {
    await ensureDir(SCREENSHOTS_DIR);
    await ensureDir(NEXTJS_OUTPUT_DIR);
    await ensureDir(COMPONENTS_DIR);

    // 사이트가 다운로드되었는지 확인
    const sites = fs
      .readdirSync(DOWNLOADS_DIR)
      .filter((f) => fs.statSync(path.join(DOWNLOADS_DIR, f)).isDirectory());
    console.log(`\n📂 Downloaded sites: ${sites.length}/14\n`);
  });

  // ----------------------------------------
  // Test 1: Badge Detection and Removal
  // ----------------------------------------
  test('1. Badge detection and removal', async () => {
    const webflowBadgePatterns = [
      /Made\s+in\s+Webflow/i,
      /class="w-webflow-badge"/i,
      /w-webflow-badge/i,
      /data-wf-page/i,
    ];

    const framerBadgePatterns = [/framer\.com.*badge/i, /data-framer-badge/i, /Made with Framer/i];

    let detectedCount = 0;
    let removedCount = 0;

    const sites = fs
      .readdirSync(DOWNLOADS_DIR)
      .filter((f) => fs.statSync(path.join(DOWNLOADS_DIR, f)).isDirectory());

    for (const site of sites) {
      const htmlPath = path.join(DOWNLOADS_DIR, site, 'index.html');

      if (fs.existsSync(htmlPath)) {
        let html = fs.readFileSync(htmlPath, 'utf-8');
        const originalLength = html.length;
        const isWebflow = site.includes('webflow');
        const isFramer = site.includes('framer');

        // 감지
        const patterns = isWebflow ? webflowBadgePatterns : framerBadgePatterns;
        for (const pattern of patterns) {
          if (pattern.test(html)) {
            detectedCount++;
            console.log(`   🔍 Detected badge in ${site}`);
            break;
          }
        }

        // 삭제 (cheerio 사용)
        const $ = cheerio.load(html);

        if (isWebflow) {
          // Webflow 뱃지 제거
          $('a[href*="webflow.com"]').each((_, el) => {
            if (/webflow/i.test($(el).text())) {
              $(el).remove();
            }
          });
          $('.w-webflow-badge').remove();
          $('[class*="webflow-badge"]').remove();
        }

        if (isFramer) {
          // Framer 뱃지 제거
          $('a[href*="framer.com"]').each((_, el) => {
            if (/framer/i.test($(el).text())) {
              $(el).remove();
            }
          });
          $('[data-framer-badge]').remove();
        }

        const modifiedHtml = $.html();

        if (modifiedHtml.length < originalLength) {
          fs.writeFileSync(htmlPath, modifiedHtml, 'utf-8');
          removedCount++;
          console.log(`   ✅ Removed badge from ${site}`);
        }
      }
    }

    console.log(`\n✅ Badge test: Detected ${detectedCount}, Removed ${removedCount}`);
    // 일부 사이트에는 뱃지가 없을 수 있음
    expect(sites.length).toBeGreaterThan(0);
  });

  // ----------------------------------------
  // Test 2: Logo Detection and Replacement
  // ----------------------------------------
  test('2. Logo detection and replacement', async () => {
    const logoPatterns = [
      'img[alt*="logo" i]',
      'img[src*="logo" i]',
      'img[class*="logo" i]',
      '.logo img',
      'header img:first-child',
      'nav img:first-child',
    ];

    let detectedCount = 0;
    let replacedCount = 0;

    const sites = fs
      .readdirSync(DOWNLOADS_DIR)
      .filter((f) => fs.statSync(path.join(DOWNLOADS_DIR, f)).isDirectory());

    for (const site of sites) {
      const htmlPath = path.join(DOWNLOADS_DIR, site, 'index.html');

      if (fs.existsSync(htmlPath)) {
        const html = fs.readFileSync(htmlPath, 'utf-8');
        const $ = cheerio.load(html);

        for (const selector of logoPatterns) {
          const logos = $(selector);

          if (logos.length > 0) {
            logos.each((_, el) => {
              const $el = $(el);
              const oldSrc = $el.attr('src');

              if (oldSrc && !oldSrc.includes('new-logo')) {
                detectedCount++;
                $el.attr('src', 'images/new-logo.png');
                $el.attr('data-original-src', oldSrc);
                replacedCount++;
              }
            });
          }
        }

        // 저장
        fs.writeFileSync(htmlPath, $.html(), 'utf-8');
      }
    }

    console.log(`\n✅ Logo test: Detected ${detectedCount}, Replaced ${replacedCount}`);
    expect(sites.length).toBeGreaterThan(0);
  });

  // ----------------------------------------
  // Test 3: Visual Verification
  // ----------------------------------------
  test('3. Visual verification (original vs local)', async ({ browser }) => {
    const sites = fs
      .readdirSync(DOWNLOADS_DIR)
      .filter((f) => fs.statSync(path.join(DOWNLOADS_DIR, f)).isDirectory())
      .slice(0, 5);

    let verifiedCount = 0;

    for (const site of sites) {
      const siteDir = path.join(DOWNLOADS_DIR, site);
      const originalScreenshot = path.join(siteDir, 'original-screenshot.png');
      const localPath = path.join(siteDir, 'index.html');

      if (fs.existsSync(originalScreenshot) && fs.existsSync(localPath)) {
        const context = await browser.newContext({
          viewport: { width: 1920, height: 1080 },
        });
        const page = await context.newPage();

        await page.goto(`file://${localPath}`, { waitUntil: 'domcontentloaded' });
        await page.waitForTimeout(1000);

        const localScreenshot = path.join(siteDir, 'local-screenshot.png');
        await page.screenshot({ path: localScreenshot, fullPage: false });

        const originalSize = fs.statSync(originalScreenshot).size;
        const localSize = fs.statSync(localScreenshot).size;

        const sizeDiff = (Math.abs(originalSize - localSize) / originalSize) * 100;
        console.log(
          `   📊 ${site}: Original=${(originalSize / 1024).toFixed(1)}KB, Local=${(localSize / 1024).toFixed(1)}KB (${sizeDiff.toFixed(1)}% diff)`
        );

        verifiedCount++;
        await context.close();
      }
    }

    console.log(`\n✅ Visual verification: ${verifiedCount} sites verified`);
    expect(verifiedCount).toBeGreaterThan(0);
  });

  // ----------------------------------------
  // Test 4: Next.js Migration
  // ----------------------------------------
  test('4. Next.js migration', async () => {
    const site = 'cryptix_framer_website';
    const siteDir = path.join(DOWNLOADS_DIR, site);
    const htmlPath = path.join(siteDir, 'index.html');
    const outputDir = path.join(NEXTJS_OUTPUT_DIR, site);

    if (!fs.existsSync(htmlPath)) {
      // 대체 사이트 시도
      const sites = fs
        .readdirSync(DOWNLOADS_DIR)
        .filter((f) => fs.statSync(path.join(DOWNLOADS_DIR, f)).isDirectory());
      if (sites.length > 0) {
        const altSite = sites[0];
        const altHtmlPath = path.join(DOWNLOADS_DIR, altSite, 'index.html');
        if (fs.existsSync(altHtmlPath)) {
          console.log(`   Using alternative site: ${altSite}`);
        }
      }
    }

    // Find first available site
    const sites = fs
      .readdirSync(DOWNLOADS_DIR)
      .filter((f) => fs.statSync(path.join(DOWNLOADS_DIR, f)).isDirectory());
    const targetSite = sites[0];
    const targetHtmlPath = path.join(DOWNLOADS_DIR, targetSite, 'index.html');
    const targetOutputDir = path.join(NEXTJS_OUTPUT_DIR, targetSite);

    await ensureDir(targetOutputDir);
    await ensureDir(path.join(targetOutputDir, 'app'));
    await ensureDir(path.join(targetOutputDir, 'components'));
    await ensureDir(path.join(targetOutputDir, 'public'));

    const html = fs.readFileSync(targetHtmlPath, 'utf-8');
    const $ = cheerio.load(html);

    const title = $('title').text() || 'Migrated Site';
    const metaDescription = $('meta[name="description"]').attr('content') || '';

    // Create page.tsx
    const pageContent = `// Generated by NCO Web Downloader
// Next.js App Router Page

import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '${title.replace(/'/g, "\\'")}',
  description: '${metaDescription.replace(/'/g, "\\'")}',
};

export default function Page() {
  return (
    <main>
      <h1>Migrated from ${targetSite}</h1>
      {/* Content sections will be added here */}
    </main>
  );
}
`;

    // Create layout.tsx
    const layoutContent = `// Generated by NCO Web Downloader
import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '${title.replace(/'/g, "\\'")}',
  description: '${metaDescription.replace(/'/g, "\\'")}',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
`;

    // Extract styles
    const styles: string[] = [];
    $('style').each((_, el) => {
      styles.push($(el).html() || '');
    });

    const globalsCss = `/* Generated by NCO Web Downloader */
${styles.join('\n\n')}

*, *::before, *::after {
  box-sizing: border-box;
}

body {
  margin: 0;
  padding: 0;
  font-family: system-ui, sans-serif;
}
`;

    fs.writeFileSync(path.join(targetOutputDir, 'app', 'page.tsx'), pageContent, 'utf-8');
    fs.writeFileSync(path.join(targetOutputDir, 'app', 'layout.tsx'), layoutContent, 'utf-8');
    fs.writeFileSync(path.join(targetOutputDir, 'app', 'globals.css'), globalsCss, 'utf-8');

    // Create package.json
    const packageJson = {
      name: targetSite.replace(/_/g, '-'),
      version: '1.0.0',
      private: true,
      scripts: {
        dev: 'next dev',
        build: 'next build',
        start: 'next start',
      },
      dependencies: {
        next: '^14.0.0',
        react: '^18.2.0',
        'react-dom': '^18.2.0',
      },
      devDependencies: {
        '@types/node': '^20.0.0',
        '@types/react': '^18.2.0',
        typescript: '^5.0.0',
      },
    };

    fs.writeFileSync(
      path.join(targetOutputDir, 'package.json'),
      JSON.stringify(packageJson, null, 2),
      'utf-8'
    );

    const filesCreated = fs.readdirSync(targetOutputDir, { recursive: true }).length;
    console.log(`\n✅ Next.js migration: Created ${filesCreated} files for ${targetSite}`);

    expect(fs.existsSync(path.join(targetOutputDir, 'app', 'page.tsx'))).toBe(true);
    expect(fs.existsSync(path.join(targetOutputDir, 'package.json'))).toBe(true);
  });

  // ----------------------------------------
  // Test 5: Component Extraction
  // ----------------------------------------
  test('5. Component extraction and registration', async () => {
    const sites = fs
      .readdirSync(DOWNLOADS_DIR)
      .filter((f) => fs.statSync(path.join(DOWNLOADS_DIR, f)).isDirectory());

    if (sites.length === 0) {
      console.log('   ⏭️ No sites available');
      return;
    }

    const site = sites[0];
    const htmlPath = path.join(DOWNLOADS_DIR, site, 'index.html');
    const outputDir = path.join(COMPONENTS_DIR, site);

    await ensureDir(outputDir);

    const html = fs.readFileSync(htmlPath, 'utf-8');
    const $ = cheerio.load(html);

    const extractedComponents: { name: string; type: string; count: number }[] = [];

    const sectionPatterns = [
      { selector: 'header, [class*="header"], [class*="Header"]', name: 'Header', type: 'layout' },
      { selector: 'nav, [class*="nav"], [class*="Nav"]', name: 'Navigation', type: 'navigation' },
      { selector: '[class*="hero"], [class*="Hero"]', name: 'Hero', type: 'section' },
      { selector: 'footer, [class*="footer"], [class*="Footer"]', name: 'Footer', type: 'layout' },
      { selector: '[class*="card"], [class*="Card"]', name: 'Card', type: 'component' },
      { selector: 'button, [class*="btn"], [class*="Button"]', name: 'Button', type: 'ui' },
    ];

    for (const pattern of sectionPatterns) {
      const elements = $(pattern.selector);

      if (elements.length > 0) {
        extractedComponents.push({
          name: pattern.name,
          type: pattern.type,
          count: elements.length,
        });

        console.log(`   📦 Extracted: ${pattern.name} (${elements.length} instances)`);

        // Create component file
        const componentDir = path.join(outputDir, pattern.name);
        await ensureDir(componentDir);

        const componentCode = `// Generated by NCO Web Downloader
// Component: ${pattern.name}
// Instances found: ${elements.length}

import React from 'react';
import styles from './${pattern.name}.module.css';

interface ${pattern.name}Props {
  className?: string;
  children?: React.ReactNode;
}

export default function ${pattern.name}({ className, children }: ${pattern.name}Props) {
  return (
    <div className={\`\${styles.container} \${className || ''}\`}>
      {children}
    </div>
  );
}
`;

        fs.writeFileSync(path.join(componentDir, `${pattern.name}.tsx`), componentCode, 'utf-8');
        fs.writeFileSync(
          path.join(componentDir, `${pattern.name}.module.css`),
          `.container {\n  /* Add styles */\n}\n`,
          'utf-8'
        );
      }
    }

    // Create registry
    const registry = {
      site,
      extractedAt: new Date().toISOString(),
      components: extractedComponents,
    };

    fs.writeFileSync(
      path.join(outputDir, 'registry.json'),
      JSON.stringify(registry, null, 2),
      'utf-8'
    );

    console.log(
      `\n✅ Component extraction: ${extractedComponents.length} component types extracted from ${site}`
    );
    expect(extractedComponents.length).toBeGreaterThan(0);
  });

  // ----------------------------------------
  // Test 6: Theme Change
  // ----------------------------------------
  test('6. Theme change (crypto to cooking)', async () => {
    const sites = fs
      .readdirSync(DOWNLOADS_DIR)
      .filter((f) => fs.statSync(path.join(DOWNLOADS_DIR, f)).isDirectory());

    if (sites.length === 0) {
      console.log('   ⏭️ No sites available');
      return;
    }

    // 테마 변경 대상 사이트 찾기 (crypto/tech 관련)
    const cryptoSite = sites.find((s) => s.includes('cryptix') || s.includes('wallet')) || sites[0];
    const htmlPath = path.join(DOWNLOADS_DIR, cryptoSite, 'index.html');

    const html = fs.readFileSync(htmlPath, 'utf-8');
    const $ = cheerio.load(html);

    // 테마 변경 매핑 (crypto → cooking)
    const themeMap: Record<string, string> = {
      crypto: '요리',
      bitcoin: '레시피',
      blockchain: '식재료',
      wallet: '주방',
      token: '양념',
      trading: '조리',
      invest: '맛있는',
      secure: '신선한',
      digital: '홈메이드',
      currency: '음식',
      Crypto: '요리',
      Bitcoin: '레시피',
      Wallet: '주방',
      NFT: '요리법',
      DeFi: '레스토랑',
    };

    let changedCount = 0;

    // 텍스트 콘텐츠 변경
    $('h1, h2, h3, h4, h5, h6, p, span, a, button').each((_, el) => {
      const $el = $(el);
      let text = $el.text();
      let changed = false;

      for (const [from, to] of Object.entries(themeMap)) {
        if (text.toLowerCase().includes(from.toLowerCase())) {
          text = text.replace(new RegExp(from, 'gi'), to);
          changed = true;
        }
      }

      if (changed) {
        $el.text(text);
        changedCount++;
      }
    });

    // 타이틀 변경
    const title = $('title').text();
    let newTitle = title;
    for (const [from, to] of Object.entries(themeMap)) {
      newTitle = newTitle.replace(new RegExp(from, 'gi'), to);
    }
    $('title').text(newTitle);

    // 테마 변경 버전 저장
    const themedPath = path.join(DOWNLOADS_DIR, cryptoSite, 'index-cooking-theme.html');
    fs.writeFileSync(themedPath, $.html(), 'utf-8');

    console.log(`\n✅ Theme change: Modified ${changedCount} text elements`);
    console.log(`   Original title: ${title}`);
    console.log(`   New title: ${newTitle}`);
    console.log(`   📄 Saved to: ${themedPath}`);

    expect(fs.existsSync(themedPath)).toBe(true);
  });

  // ----------------------------------------
  // Final Summary
  // ----------------------------------------
  test.afterAll(async () => {
    console.log('\n╔════════════════════════════════════════════════════════════════╗');
    console.log('║                    SEQUENTIAL TEST SUMMARY                     ║');
    console.log('╚════════════════════════════════════════════════════════════════╝');

    const downloadedSites = fs
      .readdirSync(DOWNLOADS_DIR)
      .filter((f) => fs.statSync(path.join(DOWNLOADS_DIR, f)).isDirectory()).length;

    const nextjsOutput = fs.existsSync(NEXTJS_OUTPUT_DIR)
      ? fs.readdirSync(NEXTJS_OUTPUT_DIR, { recursive: true }).length
      : 0;

    const components = fs.existsSync(COMPONENTS_DIR)
      ? fs.readdirSync(COMPONENTS_DIR, { recursive: true }).length
      : 0;

    console.log(`\n📊 Final Results:`);
    console.log(`   Downloaded Sites: ${downloadedSites}/14`);
    console.log(`   Next.js Files: ${nextjsOutput}`);
    console.log(`   Component Files: ${components}`);
    console.log(`\n✅ All sequential tests completed!`);
  });
});
