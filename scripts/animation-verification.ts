#!/usr/bin/env tsx
/**
 * 웹사이트 애니메이션 완벽 검증 도구
 * 
 * 사용법:
 *   tsx scripts/animation-verification.ts --original <URL> --local <URL>
 *   tsx scripts/animation-verification.ts --original <URL> --local <URL> --report
 */

import { chromium, Browser, Page } from 'playwright';
import { writeFileSync, mkdirSync } from 'fs';
import { join } from 'path';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';

interface KeyframeRule {
  name: string;
  keyframes: Array<{
    offset: number;
    properties: Record<string, string>;
  }>;
}

interface AnimationProperties {
  name: string;
  duration: string;
  timingFunction: string;
  delay: string;
  iterationCount: string;
  direction: string;
  fillMode: string;
  playState: string;
}

interface ComparisonResult {
  missing: Array<{ name: string; keyframe: KeyframeRule }>;
  different: Array<{
    name: string;
    original: KeyframeRule;
    local: KeyframeRule;
  }>;
  extra: string[];
  matches: string[];
}

interface VerificationReport {
  timestamp: string;
  originalUrl: string;
  localUrl: string;
  cssAnimations: ComparisonResult;
  visualDiffs: Array<{
    position: string;
    diffPercentage: number;
    diffImagePath: string;
  }>;
  performance: {
    original: { fps: number; loadTime: number };
    local: { fps: number; loadTime: number };
  };
  overallScore: number;
}

class AnimationVerifier {
  private browser: Browser | null = null;
  private originalPage: Page | null = null;
  private localPage: Page | null = null;
  private reportDir: string;

  constructor(
    private originalUrl: string,
    private localUrl: string,
    private outputDir: string = 'animation-verification-results'
  ) {
    this.reportDir = join(process.cwd(), outputDir, Date.now().toString());
    mkdirSync(this.reportDir, { recursive: true });
  }

  async initialize() {
    this.browser = await chromium.launch({ headless: false });
    const context = await this.browser.newContext({
      viewport: { width: 1920, height: 1080 }
    });

    this.originalPage = await context.newPage();
    this.localPage = await context.newPage();

    // 애니메이션 이벤트 리스너 설정
    await this.setupAnimationListeners(this.originalPage);
    await this.setupAnimationListeners(this.localPage);
  }

  private async setupAnimationListeners(page: Page) {
    await page.addInitScript(() => {
      (window as any).__animationEvents = [];
      (window as any).__gsapAnimations = [];

      // Web Animations API 이벤트
      document.addEventListener('animationstart', (e: AnimationEvent) => {
        (window as any).__animationEvents.push({
          type: 'start',
          target: (e.target as Element).tagName,
          animationName: e.animationName,
          elapsedTime: e.elapsedTime,
          timestamp: Date.now()
        });
      });

      document.addEventListener('animationend', (e: AnimationEvent) => {
        (window as any).__animationEvents.push({
          type: 'end',
          target: (e.target as Element).tagName,
          animationName: e.animationName,
          elapsedTime: e.elapsedTime,
          timestamp: Date.now()
        });
      });
    });
  }

  async extractKeyframes(page: Page): Promise<KeyframeRule[]> {
    return await page.evaluate(() => {
      const keyframes: KeyframeRule[] = [];

      for (const sheet of document.styleSheets) {
        try {
          for (const rule of sheet.cssRules) {
            if (rule.type === CSSRule.KEYFRAMES_RULE) {
              const keyframeRule = rule as CSSKeyframesRule;
              const frames: Array<{
                offset: number;
                properties: Record<string, string>;
              }> = [];

              for (let i = 0; i < keyframeRule.cssRules.length; i++) {
                const frame = keyframeRule.cssRules[i] as CSSKeyframeRule;
                const keyText = frame.keyText;
                const offset =
                  keyText === 'from'
                    ? 0
                    : keyText === 'to'
                    ? 1
                    : parseFloat(keyText.replace('%', '')) / 100;

                const properties: Record<string, string> = {};
                for (let j = 0; j < frame.style.length; j++) {
                  const prop = frame.style[j];
                  properties[prop] = frame.style.getPropertyValue(prop);
                }

                frames.push({ offset, properties });
              }

              keyframes.push({
                name: keyframeRule.name,
                keyframes: frames
              });
            }
          }
        } catch (e) {
          // Cross-origin stylesheet, skip
        }
      }

      return keyframes;
    });
  }

  async extractAnimationProperties(
    page: Page
  ): Promise<AnimationProperties[]> {
    return await page.evaluate(() => {
      const results: AnimationProperties[] = [];
      const elements = document.querySelectorAll('*');

      elements.forEach(el => {
        const style = getComputedStyle(el);
        if (style.animationName && style.animationName !== 'none') {
          results.push({
            name: style.animationName,
            duration: style.animationDuration,
            timingFunction: style.animationTimingFunction,
            delay: style.animationDelay,
            iterationCount: style.animationIterationCount,
            direction: style.animationDirection,
            fillMode: style.animationFillMode,
            playState: style.animationPlayState
          });
        }
      });

      return results;
    });
  }

  compareKeyframes(
    original: KeyframeRule[],
    local: KeyframeRule[]
  ): ComparisonResult {
    const results: ComparisonResult = {
      missing: [],
      different: [],
      extra: [],
      matches: []
    };

    const originalMap = new Map(original.map(k => [k.name, k]));
    const localMap = new Map(local.map(k => [k.name, k]));

    // 원본에만 있는 keyframes
    for (const [name, keyframe] of originalMap) {
      if (!localMap.has(name)) {
        results.missing.push({ name, keyframe });
      } else {
        const localKeyframe = localMap.get(name)!;
        if (!this.deepEqual(keyframe, localKeyframe)) {
          results.different.push({
            name,
            original: keyframe,
            local: localKeyframe
          });
        } else {
          results.matches.push(name);
        }
      }
    }

    // 로컬에만 있는 keyframes
    for (const [name] of localMap) {
      if (!originalMap.has(name)) {
        results.extra.push(name);
      }
    }

    return results;
  }

  private deepEqual(a: any, b: any): boolean {
    if (a === b) return true;
    if (a == null || b == null) return false;
    if (typeof a !== 'object' || typeof b !== 'object') return false;

    const keysA = Object.keys(a);
    const keysB = Object.keys(b);

    if (keysA.length !== keysB.length) return false;

    for (const key of keysA) {
      if (!keysB.includes(key)) return false;
      if (!this.deepEqual(a[key], b[key])) return false;
    }

    return true;
  }

  async captureScrollPositions(
    page: Page,
    positions: number[]
  ): Promise<Buffer[]> {
    const screenshots: Buffer[] = [];

    for (const position of positions) {
      await page.evaluate((pos: number) => {
        window.scrollTo(0, pos);
      }, position);

      await page.waitForTimeout(500); // 애니메이션 완료 대기

      const screenshot = await page.screenshot({ fullPage: false });
      screenshots.push(screenshot);
    }

    return screenshots;
  }

  async compareImages(
    img1: Buffer,
    img2: Buffer
  ): Promise<{ diffPercentage: number; diffImage: Buffer }> {
    const png1 = PNG.sync.read(img1);
    const png2 = PNG.sync.read(img2);

    const { width, height } = png1;
    const diff = new PNG({ width, height });

    const numDiffPixels = pixelmatch(
      png1.data,
      png2.data,
      diff.data,
      width,
      height,
      {
        threshold: 0.1
      }
    );

    const diffPercentage = (numDiffPixels / (width * height)) * 100;
    const diffImage = PNG.sync.write(diff);

    return { diffPercentage, diffImage };
  }

  async measureFPS(page: Page, duration: number = 5000): Promise<number> {
    return await page.evaluate((dur: number) => {
      return new Promise<number>(resolve => {
        let frames = 0;
        const startTime = performance.now();

        function countFrame() {
          frames++;
          const elapsed = performance.now() - startTime;

          if (elapsed < dur) {
            requestAnimationFrame(countFrame);
          } else {
            resolve(Math.round((frames / elapsed) * 1000));
          }
        }

        requestAnimationFrame(countFrame);
      });
    }, duration);
  }

  async measureLoadTime(page: Page): Promise<number> {
    return await page.evaluate(() => {
      const timing = performance.timing;
      return timing.loadEventEnd - timing.navigationStart;
    });
  }

  async verify(): Promise<VerificationReport> {
    if (!this.originalPage || !this.localPage) {
      throw new Error('Pages not initialized. Call initialize() first.');
    }

    console.log('🔍 Loading original page...');
    await this.originalPage.goto(this.originalUrl, {
      waitUntil: 'networkidle',
      timeout: 60000
    });
    await this.originalPage.waitForTimeout(3000); // 초기 애니메이션 대기

    console.log('🔍 Loading local page...');
    await this.localPage.goto(this.localUrl, {
      waitUntil: 'networkidle',
      timeout: 60000
    });
    await this.localPage.waitForTimeout(3000);

    console.log('📊 Extracting CSS keyframes...');
    const originalKeyframes = await this.extractKeyframes(this.originalPage);
    const localKeyframes = await this.extractKeyframes(this.localPage);

    console.log(`   Original: ${originalKeyframes.length} keyframes`);
    console.log(`   Local: ${localKeyframes.length} keyframes`);

    const cssComparison = this.compareKeyframes(
      originalKeyframes,
      localKeyframes
    );

    console.log(`   ✅ Matches: ${cssComparison.matches.length}`);
    console.log(`   ❌ Missing: ${cssComparison.missing.length}`);
    console.log(`   ⚠️  Different: ${cssComparison.different.length}`);
    console.log(`   ➕ Extra: ${cssComparison.extra.length}`);

    console.log('📸 Capturing scroll positions...');
    const scrollPositions = [0, 500, 1000, 1500, 2000];
    const originalScreenshots = await this.captureScrollPositions(
      this.originalPage,
      scrollPositions
    );
    const localScreenshots = await this.captureScrollPositions(
      this.localPage,
      scrollPositions
    );

    console.log('🖼️  Comparing images...');
    const visualDiffs = [];
    for (let i = 0; i < scrollPositions.length; i++) {
      const { diffPercentage, diffImage } = await this.compareImages(
        originalScreenshots[i],
        localScreenshots[i]
      );

      const diffImagePath = join(
        this.reportDir,
        `diff-scroll-${scrollPositions[i]}.png`
      );
      writeFileSync(diffImagePath, diffImage);

      visualDiffs.push({
        position: `scroll-${scrollPositions[i]}`,
        diffPercentage,
        diffImagePath
      });

      console.log(
        `   Scroll ${scrollPositions[i]}px: ${diffPercentage.toFixed(2)}% difference`
      );
    }

    console.log('⚡ Measuring performance...');
    const originalFPS = await this.measureFPS(this.originalPage);
    const localFPS = await this.measureFPS(this.localPage);
    const originalLoadTime = await this.measureLoadTime(this.originalPage);
    const localLoadTime = await this.measureLoadTime(this.localPage);

    console.log(`   Original FPS: ${originalFPS}, Load: ${originalLoadTime}ms`);
    console.log(`   Local FPS: ${localFPS}, Load: ${localLoadTime}ms`);

    // 전체 점수 계산 (0-100)
    const cssScore =
      cssComparison.matches.length /
      (originalKeyframes.length || 1) *
      100;
    const visualScore =
      100 -
      visualDiffs.reduce((sum, d) => sum + d.diffPercentage, 0) /
        visualDiffs.length;
    const performanceScore =
      ((localFPS / originalFPS) * 50 + (originalLoadTime / localLoadTime) * 50) /
      2;

    const overallScore = (cssScore * 0.4 + visualScore * 0.4 + performanceScore * 0.2);

    const report: VerificationReport = {
      timestamp: new Date().toISOString(),
      originalUrl: this.originalUrl,
      localUrl: this.localUrl,
      cssAnimations: cssComparison,
      visualDiffs,
      performance: {
        original: { fps: originalFPS, loadTime: originalLoadTime },
        local: { fps: localFPS, loadTime: localLoadTime }
      },
      overallScore: Math.round(overallScore)
    };

    return report;
  }

  async cleanup() {
    if (this.originalPage) await this.originalPage.close();
    if (this.localPage) await this.localPage.close();
    if (this.browser) await this.browser.close();
  }
}

// CLI 실행
async function main() {
  const args = process.argv.slice(2);
  const originalIndex = args.indexOf('--original');
  const localIndex = args.indexOf('--local');
  const reportIndex = args.indexOf('--report');

  if (originalIndex === -1 || localIndex === -1) {
    console.error('Usage: tsx scripts/animation-verification.ts --original <URL> --local <URL> [--report]');
    process.exit(1);
  }

  const originalUrl = args[originalIndex + 1];
  const localUrl = args[localIndex + 1];
  const generateReport = reportIndex !== -1;

  const verifier = new AnimationVerifier(originalUrl, localUrl);

  try {
    await verifier.initialize();
    const report = await verifier.verify();

    console.log('\n📊 Verification Complete!');
    console.log(`Overall Score: ${report.overallScore}/100`);

    if (generateReport) {
      const reportPath = join(verifier['reportDir'], 'report.json');
      writeFileSync(reportPath, JSON.stringify(report, null, 2));
      console.log(`\n📄 Report saved to: ${reportPath}`);
    }
  } catch (error) {
    console.error('❌ Verification failed:', error);
    process.exit(1);
  } finally {
    await verifier.cleanup();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}

export { AnimationVerifier };
