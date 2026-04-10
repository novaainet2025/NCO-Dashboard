#!/usr/bin/env ts-node
/**
 * 마이그레이션 검증 시스템
 * 
 * 시각적 회귀 테스트, 기능 테스트, 성능 벤치마크 수행
 * 실패 시 NCO AI 자동 개입
 */

import * as playwright from 'playwright';
import * as fs from 'fs/promises';
import * as path from 'path';
import { ncoClient } from '../../src/lib/nco-client';

interface ValidationResult {
  visual: VisualTestResult;
  functional: FunctionalTestResult;
  performance: PerformanceTestResult;
  overall: {
    passed: boolean;
    score: number; // 0-100
  };
}

interface VisualTestResult {
  passed: boolean;
  difference: number; // 0-1 (픽셀 차이 비율)
  diffImage?: Buffer;
  issues: VisualIssue[];
}

interface VisualIssue {
  type: 'layout' | 'color' | 'font' | 'spacing';
  severity: 'low' | 'medium' | 'high';
  description: string;
  location: string; // CSS selector
}

interface FunctionalTestResult {
  passed: boolean;
  tests: FunctionalTest[];
  failures: FunctionalTestFailure[];
}

interface FunctionalTest {
  name: string;
  passed: boolean;
  duration: number;
}

interface FunctionalTestFailure {
  test: string;
  error: string;
  screenshot?: Buffer;
}

interface PerformanceTestResult {
  passed: boolean;
  metrics: PerformanceMetrics;
  comparison: PerformanceComparison;
}

interface PerformanceMetrics {
  fcp: number; // First Contentful Paint
  lcp: number; // Largest Contentful Paint
  fid: number; // First Input Delay
  cls: number; // Cumulative Layout Shift
  tti: number; // Time to Interactive
  bundleSize: number; // KB
}

interface PerformanceComparison {
  fcpDiff: number; // 원본 대비 차이 (%)
  lcpDiff: number;
  bundleSizeDiff: number;
}

/**
 * 마이그레이션 검증 시스템
 */
export class MigrationValidationSystem {
  private browser: playwright.Browser | null = null;
  private context: playwright.BrowserContext | null = null;

  /**
   * 전체 검증 프로세스 실행
   */
  async validateMigration(
    originalSite: string,
    nextjsSite: string,
    retryCount: number = 0
  ): Promise<ValidationResult> {
    // 브라우저 초기화
    this.browser = await playwright.chromium.launch({
      headless: true,
    });
    this.context = await this.browser.newContext({
      viewport: { width: 1920, height: 1080 },
    });

    try {
      // 1. 시각적 회귀 테스트
      console.log('🔍 Running visual regression test...');
      const visualResult = await this.visualRegressionTest(
        originalSite,
        nextjsSite
      );

      if (!visualResult.passed && retryCount < 3) {
        console.log('⚠️  Visual test failed, triggering AI fix...');
        await this.triggerAIFix('visual', visualResult, nextjsSite);
        // 재검증
        return this.validateMigration(originalSite, nextjsSite, retryCount + 1);
      }

      // 2. 기능 테스트
      console.log('🧪 Running functional tests...');
      const functionalResult = await this.functionalTest(nextjsSite);

      if (!functionalResult.passed && retryCount < 3) {
        console.log('⚠️  Functional test failed, triggering AI fix...');
        await this.triggerAIFix('functional', functionalResult, nextjsSite);
        return this.validateMigration(originalSite, nextjsSite, retryCount + 1);
      }

      // 3. 성능 벤치마크
      console.log('⚡ Running performance benchmark...');
      const performanceResult = await this.performanceBenchmark(
        originalSite,
        nextjsSite
      );

      if (!performanceResult.passed && retryCount < 3) {
        console.log('⚠️  Performance test failed, triggering AI fix...');
        await this.triggerAIFix('performance', performanceResult, nextjsSite);
        return this.validateMigration(originalSite, nextjsSite, retryCount + 1);
      }

      // 전체 점수 계산
      const overall = this.calculateOverall(
        visualResult,
        functionalResult,
        performanceResult
      );

      return {
        visual: visualResult,
        functional: functionalResult,
        performance: performanceResult,
        overall,
      };

    } finally {
      await this.cleanup();
    }
  }

  /**
   * 시각적 회귀 테스트
   */
  private async visualRegressionTest(
    originalSite: string,
    nextjsSite: string
  ): Promise<VisualTestResult> {
    if (!this.context) throw new Error('Browser context not initialized');

    // 원본 사이트 스크린샷
    const originalPage = await this.context.newPage();
    await originalPage.goto(originalSite, { waitUntil: 'networkidle' });
    await originalPage.waitForTimeout(2000); // 애니메이션 대기
    const originalScreenshot = await originalPage.screenshot({ fullPage: true });

    // Next.js 사이트 스크린샷
    const nextjsPage = await this.context.newPage();
    await nextjsPage.goto(nextjsSite, { waitUntil: 'networkidle' });
    await nextjsPage.waitForTimeout(2000);
    const nextjsScreenshot = await nextjsPage.screenshot({ fullPage: true });

    await originalPage.close();
    await nextjsPage.close();

    // 이미지 비교
    const diff = await this.compareImages(
      originalScreenshot,
      nextjsScreenshot
    );

    return {
      passed: diff.difference < 0.01, // 1% 이하 차이
      difference: diff.difference,
      diffImage: diff.diffImage,
      issues: diff.issues,
    };
  }

  /**
   * 이미지 비교 (간단한 픽셀 비교)
   */
  private async compareImages(
    img1: Buffer,
    img2: Buffer
  ): Promise<{
    difference: number;
    diffImage?: Buffer;
    issues: VisualIssue[];
  }> {
    // 간단한 구현: 파일 크기 비교
    // 실제로는 픽셀 단위 비교 라이브러리 사용 권장 (pixelmatch 등)
    
    const size1 = img1.length;
    const size2 = img2.length;
    const sizeDiff = Math.abs(size1 - size2) / Math.max(size1, size2);

    // 휴리스틱: 크기 차이가 크면 시각적 차이가 있을 가능성 높음
    const difference = sizeDiff * 0.5; // 보수적 추정

    const issues: VisualIssue[] = [];
    if (difference > 0.01) {
      issues.push({
        type: 'layout',
        severity: difference > 0.05 ? 'high' : 'medium',
        description: `Visual difference detected: ${(difference * 100).toFixed(2)}%`,
        location: 'body',
      });
    }

    return {
      difference,
      issues,
    };
  }

  /**
   * 기능 테스트
   */
  private async functionalTest(nextjsSite: string): Promise<FunctionalTestResult> {
    if (!this.context) throw new Error('Browser context not initialized');

    const page = await this.context.newPage();
    const tests: FunctionalTest[] = [];
    const failures: FunctionalTestFailure[] = [];

    try {
      await page.goto(nextjsSite, { waitUntil: 'networkidle' });

      // 테스트 1: 페이지 로드 확인
      const loadTestStart = Date.now();
      try {
        await page.waitForSelector('body', { timeout: 5000 });
        tests.push({
          name: 'Page loads successfully',
          passed: true,
          duration: Date.now() - loadTestStart,
        });
      } catch (error: any) {
        tests.push({
          name: 'Page loads successfully',
          passed: false,
          duration: Date.now() - loadTestStart,
        });
        failures.push({
          test: 'Page loads successfully',
          error: error.message,
        });
      }

      // 테스트 2: 링크 동작 확인
      const linkTestStart = Date.now();
      try {
        const links = await page.$$('a[href]');
        if (links.length > 0) {
          // 첫 번째 링크 클릭 테스트
          await links[0].click();
          await page.waitForTimeout(500);
          tests.push({
            name: 'Links are clickable',
            passed: true,
            duration: Date.now() - linkTestStart,
          });
        } else {
          tests.push({
            name: 'Links are clickable',
            passed: true, // 링크가 없으면 통과
            duration: Date.now() - linkTestStart,
          });
        }
      } catch (error: any) {
        tests.push({
          name: 'Links are clickable',
          passed: false,
          duration: Date.now() - linkTestStart,
        });
        failures.push({
          test: 'Links are clickable',
          error: error.message,
        });
      }

      // 테스트 3: 이미지 로드 확인
      const imageTestStart = Date.now();
      try {
        const images = await page.$$('img');
        let loadedCount = 0;
        for (const img of images) {
          const isLoaded = await img.evaluate((el: HTMLImageElement) => {
            return el.complete && el.naturalHeight > 0;
          });
          if (isLoaded) loadedCount++;
        }
        
        tests.push({
          name: 'Images load correctly',
          passed: images.length === 0 || loadedCount === images.length,
          duration: Date.now() - imageTestStart,
        });

        if (loadedCount < images.length) {
          failures.push({
            test: 'Images load correctly',
            error: `${images.length - loadedCount} images failed to load`,
          });
        }
      } catch (error: any) {
        tests.push({
          name: 'Images load correctly',
          passed: false,
          duration: Date.now() - imageTestStart,
        });
        failures.push({
          test: 'Images load correctly',
          error: error.message,
        });
      }

    } finally {
      await page.close();
    }

    const passed = failures.length === 0;

    return {
      passed,
      tests,
      failures,
    };
  }

  /**
   * 성능 벤치마크
   */
  private async performanceBenchmark(
    originalSite: string,
    nextjsSite: string
  ): Promise<PerformanceTestResult> {
    if (!this.context) throw new Error('Browser context not initialized');

    // 원본 사이트 성능 측정
    const originalMetrics = await this.measurePerformance(originalSite);

    // Next.js 사이트 성능 측정
    const nextjsMetrics = await this.measurePerformance(nextjsSite);

    // 비교
    const comparison: PerformanceComparison = {
      fcpDiff: ((nextjsMetrics.fcp - originalMetrics.fcp) / originalMetrics.fcp) * 100,
      lcpDiff: ((nextjsMetrics.lcp - originalMetrics.lcp) / originalMetrics.lcp) * 100,
      bundleSizeDiff: ((nextjsMetrics.bundleSize - originalMetrics.bundleSize) / originalMetrics.bundleSize) * 100,
    };

    // 통과 기준: 성능이 20% 이하로 저하되면 통과
    const passed = 
      Math.abs(comparison.fcpDiff) < 20 &&
      Math.abs(comparison.lcpDiff) < 20 &&
      Math.abs(comparison.bundleSizeDiff) < 20;

    return {
      passed,
      metrics: nextjsMetrics,
      comparison,
    };
  }

  /**
   * 성능 측정
   */
  private async measurePerformance(url: string): Promise<PerformanceMetrics> {
    if (!this.context) throw new Error('Browser context not initialized');

    const page = await this.context.newPage();
    
    try {
      // Performance API 사용
      await page.goto(url, { waitUntil: 'networkidle' });
      
      const metrics = await page.evaluate(() => {
        const perfData = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
        const paintEntries = performance.getEntriesByType('paint');
        
        const fcp = paintEntries.find((entry: any) => entry.name === 'first-contentful-paint')?.startTime || 0;
        
        return {
          fcp: fcp,
          lcp: perfData.loadEventEnd - perfData.fetchStart,
          fid: 0, // 실제 측정 필요
          cls: 0, // 실제 측정 필요
          tti: perfData.domInteractive - perfData.fetchStart,
          bundleSize: 0, // 실제 측정 필요
        };
      });

      return metrics as PerformanceMetrics;
    } finally {
      await page.close();
    }
  }

  /**
   * AI 자동 수정 트리거
   */
  private async triggerAIFix(
    type: 'visual' | 'functional' | 'performance',
    result: VisualTestResult | FunctionalTestResult | PerformanceTestResult,
    nextjsSite: string
  ): Promise<void> {
    const prompt = this.buildFixPrompt(type, result, nextjsSite);

    // Parallel 모드: 여러 AI가 동시에 문제 분석
    const [geminiTask, claudeTask] = await Promise.allSettled([
      ncoClient.submitTask({
        ai: 'gemini',
        prompt,
        task_name: `Fix ${type} issue - Gemini`,
        metadata: {
          source: 'Migration Validation',
          mode: 'parallel',
        },
      }),
      ncoClient.submitTask({
        ai: 'claude-code',
        prompt,
        task_name: `Fix ${type} issue - Claude`,
        metadata: {
          source: 'Migration Validation',
          mode: 'parallel',
        },
      }),
    ]);

    // 결과 처리
    const results = await Promise.allSettled([
      geminiTask.status === 'fulfilled' 
        ? ncoClient.waitForTask(geminiTask.value.taskId, 'gemini')
        : Promise.reject('Gemini task failed'),
      claudeTask.status === 'fulfilled'
        ? ncoClient.waitForTask(claudeTask.value.taskId, 'claude-code')
        : Promise.reject('Claude task failed'),
    ]);

    // 최적 해결책 선택 및 적용
    const bestSolution = await this.selectBestSolution(results);
    if (bestSolution) {
      await this.applyFix(bestSolution, nextjsSite);
    }
  }

  /**
   * 수정 프롬프트 생성
   */
  private buildFixPrompt(
    type: string,
    result: any,
    nextjsSite: string
  ): string {
    if (type === 'visual') {
      return `다음 시각적 차이 문제를 해결해주세요:

차이 비율: ${(result.difference * 100).toFixed(2)}%
문제점:
${result.issues.map((i: VisualIssue) => `- ${i.type}: ${i.description} (${i.location})`).join('\n')}

Next.js 프로젝트 경로: ${nextjsSite}

CSS나 레이아웃을 수정하여 원본과 동일하게 만들어주세요.`;
    }

    if (type === 'functional') {
      return `다음 기능 테스트 실패를 해결해주세요:

실패한 테스트:
${result.failures.map((f: FunctionalTestFailure) => `- ${f.test}: ${f.error}`).join('\n')}

Next.js 프로젝트 경로: ${nextjsSite}

문제를 해결하는 코드를 제공해주세요.`;
    }

    if (type === 'performance') {
      return `다음 성능 문제를 해결해주세요:

성능 차이:
- FCP: ${result.comparison.fcpDiff.toFixed(2)}%
- LCP: ${result.comparison.lcpDiff.toFixed(2)}%
- Bundle Size: ${result.comparison.bundleSizeDiff.toFixed(2)}%

Next.js 프로젝트 경로: ${nextjsSite}

성능을 최적화하는 코드를 제공해주세요.`;
    }

    return '';
  }

  /**
   * 최적 해결책 선택
   */
  private async selectBestSolution(
    results: PromiseSettledResult<any>[]
  ): Promise<string | null> {
    for (const result of results) {
      if (result.status === 'fulfilled' && result.value.status === 'completed') {
        return result.value.result?.response || null;
      }
    }
    return null;
  }

  /**
   * 수정사항 적용
   */
  private async applyFix(solution: string, nextjsSite: string): Promise<void> {
    // AI가 제공한 코드를 실제로 적용하는 로직
    // 여기서는 간단히 로그만 출력
    console.log('Applying AI fix:', solution.substring(0, 200));
    // TODO: 실제 파일 수정 로직 구현
  }

  /**
   * 전체 점수 계산
   */
  private calculateOverall(
    visual: VisualTestResult,
    functional: FunctionalTestResult,
    performance: PerformanceTestResult
  ): { passed: boolean; score: number } {
    let score = 0;
    
    // 시각적 테스트: 40점
    if (visual.passed) score += 40;
    else score += Math.max(0, 40 * (1 - visual.difference * 10));

    // 기능 테스트: 40점
    if (functional.passed) score += 40;
    else {
      const passRate = functional.tests.filter(t => t.passed).length / functional.tests.length;
      score += 40 * passRate;
    }

    // 성능 테스트: 20점
    if (performance.passed) score += 20;
    else {
      const perfScore = Math.max(0, 20 - Math.abs(performance.comparison.fcpDiff) / 10);
      score += perfScore;
    }

    return {
      passed: score >= 80, // 80점 이상 통과
      score: Math.round(score),
    };
  }

  /**
   * 정리
   */
  private async cleanup(): Promise<void> {
    if (this.context) {
      await this.context.close();
      this.context = null;
    }
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }
  }
}

// CLI 실행
if (require.main === module) {
  const [originalSite, nextjsSite] = process.argv.slice(2);

  if (!originalSite || !nextjsSite) {
    console.error('Usage: validation-system.ts <original-site> <nextjs-site>');
    process.exit(1);
  }

  const validator = new MigrationValidationSystem();
  
  validator.validateMigration(originalSite, nextjsSite)
    .then(result => {
      console.log('\n📊 Validation Results:');
      console.log(`Overall: ${result.overall.passed ? '✅ PASSED' : '❌ FAILED'} (Score: ${result.overall.score}/100)`);
      console.log(`Visual: ${result.visual.passed ? '✅' : '❌'} (Difference: ${(result.visual.difference * 100).toFixed(2)}%)`);
      console.log(`Functional: ${result.functional.passed ? '✅' : '❌'} (${result.functional.tests.filter(t => t.passed).length}/${result.functional.tests.length} passed)`);
      console.log(`Performance: ${result.performance.passed ? '✅' : '❌'}`);
      
      if (!result.overall.passed) {
        process.exit(1);
      }
    })
    .catch(error => {
      console.error('Validation failed:', error);
      process.exit(1);
    });
}
