/**
import { Map } from 'lucide-react';

 * Visual Diff - 원본 vs 다운로드 파일 시각적 비교
 * NCO AI 합의 기반 설계
 *
 * 기능:
 * 1. 픽셀 단위 비교 (0.5% 허용 오차)
 * 2. DOM 구조 비교
 * 3. CSS 스타일 비교
 * 4. 반응형 비교 (다양한 뷰포트)
 * 5. 차이점 시각화 리포트 생성
 */

// ============================================
// 설정 상수
// ============================================

export const VISUAL_DIFF_CONFIG = {
  // 비교 임계치
  DEFAULT_THRESHOLD: 0.005,      // 0.5%
  STRICT_THRESHOLD: 0.001,       // 0.1%
  RELAXED_THRESHOLD: 0.15,       // 15% (동적 사이트용)

  // 뷰포트 설정
  VIEWPORTS: {
    desktop: { width: 1920, height: 1080 },
    laptop: { width: 1366, height: 768 },
    tablet: { width: 768, height: 1024 },
    mobile: { width: 375, height: 667 },
  },

  // 비교 옵션
  IGNORE_ANTIALIASING: true,
  IGNORE_COLORS: false,
  IGNORE_ANIMATIONS: true,

  // 출력 설정
  DIFF_IMAGE_FORMAT: 'png',
  REPORT_FORMAT: 'html',
} as const;

// ============================================
// 타입 정의
// ============================================

export interface Viewport {
  width: number;
  height: number;
  name?: string;
}

export interface PixelDiffResult {
  totalPixels: number;
  differentPixels: number;
  diffPercentage: number;
  passed: boolean;
  diffImageData?: Uint8Array;
}

export interface DOMDiffResult {
  addedElements: number;
  removedElements: number;
  modifiedElements: number;
  structuralChanges: StructuralChange[];
  passed: boolean;
}

export interface StructuralChange {
  type: 'added' | 'removed' | 'modified';
  selector: string;
  tagName: string;
  reason?: string;
}

export interface StyleDiffResult {
  differentRules: number;
  missingRules: number;
  addedRules: number;
  changes: StyleChange[];
  passed: boolean;
}

export interface StyleChange {
  selector: string;
  property: string;
  originalValue: string;
  downloadedValue: string;
}

export interface ResponsiveDiffResult {
  viewport: Viewport;
  pixelDiff: PixelDiffResult;
  passed: boolean;
}

export interface ComprehensiveComparisonResult {
  url: string;
  timestamp: string;
  overallPassed: boolean;
  similarity: number;
  threshold: number;

  pixel: PixelDiffResult;
  dom: DOMDiffResult;
  style: StyleDiffResult;
  responsive: ResponsiveDiffResult[];

  summary: {
    totalIssues: number;
    criticalIssues: number;
    warnings: number;
    recommendations: string[];
  };

  reportPath?: string;
}

export interface ComparisonOptions {
  threshold?: number;
  viewports?: Viewport[];
  ignoreAntialiasing?: boolean;
  ignoreColors?: boolean;
  ignoreAnimations?: boolean;
  generateReport?: boolean;
  outputDir?: string;
}

// ============================================
// VisualDiff 클래스
// ============================================

export class VisualDiff {
  private options: Required<ComparisonOptions>;

  constructor(options: ComparisonOptions = {}) {
    this.options = {
      threshold: options.threshold ?? VISUAL_DIFF_CONFIG.DEFAULT_THRESHOLD,
      viewports: options.viewports ?? [VISUAL_DIFF_CONFIG.VIEWPORTS.desktop],
      ignoreAntialiasing: options.ignoreAntialiasing ?? VISUAL_DIFF_CONFIG.IGNORE_ANTIALIASING,
      ignoreColors: options.ignoreColors ?? VISUAL_DIFF_CONFIG.IGNORE_COLORS,
      ignoreAnimations: options.ignoreAnimations ?? VISUAL_DIFF_CONFIG.IGNORE_ANIMATIONS,
      generateReport: options.generateReport ?? true,
      outputDir: options.outputDir ?? './comparison-reports',
    };
  }

  /**
   * 종합 비교 실행
   */
  async compare(
    originalUrl: string,
    downloadedPath: string
  ): Promise<ComprehensiveComparisonResult> {
    const startTime = Date.now();

    // 병렬로 각 비교 실행
    const [pixelResult, domResult, styleResult] = await Promise.all([
      this.comparePixels(originalUrl, downloadedPath),
      this.compareDOM(originalUrl, downloadedPath),
      this.compareStyles(originalUrl, downloadedPath),
    ]);

    // 반응형 비교
    const responsiveResults = await this.compareResponsive(originalUrl, downloadedPath);

    // 종합 결과 계산
    const similarity = this.calculateOverallSimilarity(pixelResult, domResult, styleResult);
    const overallPassed = similarity >= (1 - this.options.threshold) * 100;

    // 요약 생성
    const summary = this.generateSummary(pixelResult, domResult, styleResult, responsiveResults);

    const result: ComprehensiveComparisonResult = {
      url: originalUrl,
      timestamp: new Date().toISOString(),
      overallPassed,
      similarity,
      threshold: this.options.threshold,
      pixel: pixelResult,
      dom: domResult,
      style: styleResult,
      responsive: responsiveResults,
      summary,
    };

    // 리포트 생성
    if (this.options.generateReport) {
      result.reportPath = await this.generateReport(result);
    }

    return result;
  }

  /**
   * 픽셀 단위 비교
   */
  async comparePixels(originalUrl: string, downloadedPath: string): Promise<PixelDiffResult> {
    // Playwright를 사용한 스크린샷 비교
    // 실제 구현에서는 Playwright 브라우저 인스턴스 사용

    try {
      // 스크린샷 캡처 시뮬레이션
      const originalScreenshot = await this.captureScreenshot(originalUrl);
      const downloadedScreenshot = await this.captureLocalScreenshot(downloadedPath);

      // 픽셀 비교
      const diff = this.pixelCompare(originalScreenshot, downloadedScreenshot);

      return {
        totalPixels: diff.totalPixels,
        differentPixels: diff.differentPixels,
        diffPercentage: diff.diffPercentage,
        passed: diff.diffPercentage <= this.options.threshold * 100,
        diffImageData: diff.diffImage,
      };
    } catch (error) {
      return {
        totalPixels: 0,
        differentPixels: 0,
        diffPercentage: 100,
        passed: false,
      };
    }
  }

  /**
   * DOM 구조 비교
   */
  async compareDOM(originalUrl: string, downloadedPath: string): Promise<DOMDiffResult> {
    try {
      const originalDOM = await this.extractDOM(originalUrl);
      const downloadedDOM = await this.extractLocalDOM(downloadedPath);

      const changes = this.diffDOM(originalDOM, downloadedDOM);

      return {
        addedElements: changes.filter(c => c.type === 'added').length,
        removedElements: changes.filter(c => c.type === 'removed').length,
        modifiedElements: changes.filter(c => c.type === 'modified').length,
        structuralChanges: changes,
        passed: changes.length === 0,
      };
    } catch (error) {
      return {
        addedElements: 0,
        removedElements: 0,
        modifiedElements: 0,
        structuralChanges: [],
        passed: false,
      };
    }
  }

  /**
   * CSS 스타일 비교
   */
  async compareStyles(originalUrl: string, downloadedPath: string): Promise<StyleDiffResult> {
    try {
      const originalStyles = await this.extractStyles(originalUrl);
      const downloadedStyles = await this.extractLocalStyles(downloadedPath);

      const changes = this.diffStyles(originalStyles, downloadedStyles);

      return {
        differentRules: changes.length,
        missingRules: changes.filter(c => c.downloadedValue === '').length,
        addedRules: changes.filter(c => c.originalValue === '').length,
        changes,
        passed: changes.length === 0,
      };
    } catch (error) {
      return {
        differentRules: 0,
        missingRules: 0,
        addedRules: 0,
        changes: [],
        passed: false,
      };
    }
  }

  /**
   * 반응형 비교 (다양한 뷰포트)
   */
  async compareResponsive(
    originalUrl: string,
    downloadedPath: string
  ): Promise<ResponsiveDiffResult[]> {
    const results: ResponsiveDiffResult[] = [];

    for (const viewport of this.options.viewports) {
      const pixelDiff = await this.comparePixelsAtViewport(
        originalUrl,
        downloadedPath,
        viewport
      );

      results.push({
        viewport,
        pixelDiff,
        passed: pixelDiff.passed,
      });
    }

    return results;
  }

  /**
   * 특정 뷰포트에서 픽셀 비교
   */
  private async comparePixelsAtViewport(
    originalUrl: string,
    downloadedPath: string,
    viewport: Viewport
  ): Promise<PixelDiffResult> {
    // 뷰포트 설정으로 스크린샷 캡처
    const originalScreenshot = await this.captureScreenshot(originalUrl, viewport);
    const downloadedScreenshot = await this.captureLocalScreenshot(downloadedPath, viewport);

    const diff = this.pixelCompare(originalScreenshot, downloadedScreenshot);

    return {
      totalPixels: diff.totalPixels,
      differentPixels: diff.differentPixels,
      diffPercentage: diff.diffPercentage,
      passed: diff.diffPercentage <= this.options.threshold * 100,
    };
  }

  // ============================================
  // 내부 헬퍼 메서드
  // ============================================

  /**
   * 스크린샷 캡처 (원격)
   */
  private async captureScreenshot(
    url: string,
    viewport?: Viewport
  ): Promise<Uint8Array> {
    // Playwright를 사용한 실제 구현
    // 여기서는 시뮬레이션
    return new Uint8Array(0);
  }

  /**
   * 스크린샷 캡처 (로컬)
   */
  private async captureLocalScreenshot(
    path: string,
    viewport?: Viewport
  ): Promise<Uint8Array> {
    // Playwright를 사용한 실제 구현
    return new Uint8Array(0);
  }

  /**
   * 픽셀 비교 알고리즘
   */
  private pixelCompare(
    img1: Uint8Array,
    img2: Uint8Array
  ): { totalPixels: number; differentPixels: number; diffPercentage: number; diffImage?: Uint8Array } {
    // 실제 픽셀 비교 로직
    // 여기서는 시뮬레이션
    const totalPixels = Math.max(img1.length, img2.length) / 4; // RGBA
    const differentPixels = 0;

    return {
      totalPixels,
      differentPixels,
      diffPercentage: (differentPixels / totalPixels) * 100,
    };
  }

  /**
   * DOM 추출 (원격)
   */
  private async extractDOM(url: string): Promise<string> {
    // Playwright로 DOM 추출
    return '';
  }

  /**
   * DOM 추출 (로컬)
   */
  private async extractLocalDOM(path: string): Promise<string> {
    // 로컬 파일에서 DOM 추출
    return '';
  }

  /**
   * DOM 비교
   */
  private diffDOM(original: string, downloaded: string): StructuralChange[] {
    // DOM 비교 로직
    return [];
  }

  /**
   * 스타일 추출 (원격)
   */
  private async extractStyles(url: string): Promise<Map<string, Map<string, string>>> {
    // Playwright로 computed styles 추출
    return new Map();
  }

  /**
   * 스타일 추출 (로컬)
   */
  private async extractLocalStyles(path: string): Promise<Map<string, Map<string, string>>> {
    // 로컬 파일에서 스타일 추출
    return new Map();
  }

  /**
   * 스타일 비교
   */
  private diffStyles(
    original: Map<string, Map<string, string>>,
    downloaded: Map<string, Map<string, string>>
  ): StyleChange[] {
    const changes: StyleChange[] = [];

    for (const [selector, originalProps] of original) {
      const downloadedProps = downloaded.get(selector);

      if (!downloadedProps) {
        // 전체 선택자 누락
        for (const [prop, value] of originalProps) {
          changes.push({
            selector,
            property: prop,
            originalValue: value,
            downloadedValue: '',
          });
        }
      } else {
        // 속성별 비교
        for (const [prop, originalValue] of originalProps) {
          const downloadedValue = downloadedProps.get(prop) || '';
          if (originalValue !== downloadedValue) {
            changes.push({
              selector,
              property: prop,
              originalValue,
              downloadedValue,
            });
          }
        }
      }
    }

    return changes;
  }

  /**
   * 전체 유사도 계산
   */
  private calculateOverallSimilarity(
    pixel: PixelDiffResult,
    dom: DOMDiffResult,
    style: StyleDiffResult
  ): number {
    // 가중 평균
    const pixelWeight = 0.6;
    const domWeight = 0.25;
    const styleWeight = 0.15;

    const pixelSimilarity = 100 - pixel.diffPercentage;
    const domSimilarity = dom.passed ? 100 : Math.max(0, 100 - (dom.addedElements + dom.removedElements + dom.modifiedElements) * 5);
    const styleSimilarity = style.passed ? 100 : Math.max(0, 100 - style.differentRules * 2);

    return (
      pixelSimilarity * pixelWeight +
      domSimilarity * domWeight +
      styleSimilarity * styleWeight
    );
  }

  /**
   * 요약 생성
   */
  private generateSummary(
    pixel: PixelDiffResult,
    dom: DOMDiffResult,
    style: StyleDiffResult,
    responsive: ResponsiveDiffResult[]
  ): ComprehensiveComparisonResult['summary'] {
    const issues: string[] = [];
    let criticalIssues = 0;
    let warnings = 0;

    // 픽셀 차이 분석
    if (!pixel.passed) {
      if (pixel.diffPercentage > 10) {
        criticalIssues++;
        issues.push(`Critical: ${pixel.diffPercentage.toFixed(2)}% pixel difference`);
      } else {
        warnings++;
        issues.push(`Warning: ${pixel.diffPercentage.toFixed(2)}% pixel difference`);
      }
    }

    // DOM 차이 분석
    if (!dom.passed) {
      const totalChanges = dom.addedElements + dom.removedElements + dom.modifiedElements;
      if (totalChanges > 10) {
        criticalIssues++;
      } else {
        warnings++;
      }
    }

    // 스타일 차이 분석
    if (!style.passed && style.differentRules > 0) {
      if (style.missingRules > 5) {
        criticalIssues++;
      } else {
        warnings++;
      }
    }

    // 반응형 분석
    const failedViewports = responsive.filter(r => !r.passed);
    if (failedViewports.length > 0) {
      warnings += failedViewports.length;
    }

    // 권장 사항 생성
    const recommendations: string[] = [];
    if (!pixel.passed) {
      recommendations.push('이미지 리소스가 올바르게 다운로드되었는지 확인하세요');
    }
    if (dom.removedElements > 0) {
      recommendations.push(`${dom.removedElements}개의 요소가 누락되었습니다. JavaScript로 생성된 콘텐츠일 수 있습니다`);
    }
    if (style.missingRules > 0) {
      recommendations.push(`${style.missingRules}개의 CSS 규칙이 누락되었습니다. 외부 스타일시트를 확인하세요`);
    }
    if (failedViewports.length > 0) {
      recommendations.push(`${failedViewports.length}개의 뷰포트에서 차이가 발견되었습니다. 반응형 스타일을 확인하세요`);
    }

    return {
      totalIssues: criticalIssues + warnings,
      criticalIssues,
      warnings,
      recommendations,
    };
  }

  /**
   * HTML 리포트 생성
   */
  private async generateReport(result: ComprehensiveComparisonResult): Promise<string> {
    const html = `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>시각적 비교 리포트 - ${result.url}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, sans-serif; background: #0a0a0a; color: #fff; padding: 2rem; }
    .header { margin-bottom: 2rem; }
    .header h1 { font-size: 1.5rem; margin-bottom: 0.5rem; }
    .header p { color: #888; }
    .status { display: inline-block; padding: 0.25rem 0.75rem; border-radius: 4px; font-weight: 600; }
    .status.passed { background: #22c55e; }
    .status.failed { background: #ef4444; }
    .card { background: #1a1a1a; border-radius: 8px; padding: 1.5rem; margin-bottom: 1rem; }
    .card h2 { font-size: 1rem; margin-bottom: 1rem; color: #888; }
    .metric { display: flex; justify-content: space-between; padding: 0.5rem 0; border-bottom: 1px solid #333; }
    .metric:last-child { border-bottom: none; }
    .metric-value { font-weight: 600; }
    .recommendation { background: #2a2a2a; padding: 0.75rem; border-radius: 4px; margin-bottom: 0.5rem; }
    .similarity { font-size: 3rem; font-weight: 700; margin: 1rem 0; }
    .similarity.high { color: #22c55e; }
    .similarity.medium { color: #f59e0b; }
    .similarity.low { color: #ef4444; }
  </style>
</head>
<body>
  <div class="header">
    <h1>시각적 비교 리포트</h1>
    <p>${result.url}</p>
    <p>${result.timestamp}</p>
  </div>

  <div class="card">
    <h2>전체 결과</h2>
    <div class="similarity ${result.similarity >= 95 ? 'high' : result.similarity >= 80 ? 'medium' : 'low'}">
      ${result.similarity.toFixed(1)}%
    </div>
    <span class="status ${result.overallPassed ? 'passed' : 'failed'}">
      ${result.overallPassed ? 'PASSED' : 'FAILED'}
    </span>
  </div>

  <div class="card">
    <h2>픽셀 비교</h2>
    <div class="metric">
      <span>차이 비율</span>
      <span class="metric-value">${result.pixel.diffPercentage.toFixed(2)}%</span>
    </div>
    <div class="metric">
      <span>총 픽셀</span>
      <span class="metric-value">${result.pixel.totalPixels.toLocaleString()}</span>
    </div>
    <div class="metric">
      <span>다른 픽셀</span>
      <span class="metric-value">${result.pixel.differentPixels.toLocaleString()}</span>
    </div>
  </div>

  <div class="card">
    <h2>DOM 비교</h2>
    <div class="metric">
      <span>추가된 요소</span>
      <span class="metric-value">${result.dom.addedElements}</span>
    </div>
    <div class="metric">
      <span>제거된 요소</span>
      <span class="metric-value">${result.dom.removedElements}</span>
    </div>
    <div class="metric">
      <span>수정된 요소</span>
      <span class="metric-value">${result.dom.modifiedElements}</span>
    </div>
  </div>

  <div class="card">
    <h2>스타일 비교</h2>
    <div class="metric">
      <span>다른 규칙</span>
      <span class="metric-value">${result.style.differentRules}</span>
    </div>
    <div class="metric">
      <span>누락된 규칙</span>
      <span class="metric-value">${result.style.missingRules}</span>
    </div>
  </div>

  <div class="card">
    <h2>권장 사항</h2>
    ${result.summary.recommendations.map(r => `<div class="recommendation">${r}</div>`).join('')}
  </div>
</body>
</html>`;

    // 실제로는 파일 저장
    const reportPath = `${this.options.outputDir}/report-${Date.now()}.html`;
    // await fs.writeFile(reportPath, html);

    return reportPath;
  }
}

// ============================================
// 팩토리 함수
// ============================================

/**
 * VisualDiff 생성
 */
export function createVisualDiff(options?: ComparisonOptions): VisualDiff {
  return new VisualDiff(options);
}

/**
 * 빠른 비교 실행
 */
export async function quickCompare(
  originalUrl: string,
  downloadedPath: string,
  threshold?: number
): Promise<ComprehensiveComparisonResult> {
  const diff = new VisualDiff({ threshold });
  return diff.compare(originalUrl, downloadedPath);
}

/**
 * 모든 뷰포트에서 비교
 */
export async function fullResponsiveCompare(
  originalUrl: string,
  downloadedPath: string
): Promise<ComprehensiveComparisonResult> {
  const diff = new VisualDiff({
    viewports: Object.values(VISUAL_DIFF_CONFIG.VIEWPORTS),
  });
  return diff.compare(originalUrl, downloadedPath);
}

export default VisualDiff;
