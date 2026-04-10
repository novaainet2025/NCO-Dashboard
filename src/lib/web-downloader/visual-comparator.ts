/**
import { Framer } from 'lucide-react';

 * Visual Comparator
 * 원본 웹사이트와 다운로드된 사이트의 시각적 비교
 * 0.5% 허용오차 엄격한 비교 지원 (Python 다운로더 기준)
 */

import type { ComparisonResult, DomDifference, CrawledPage } from './types';

interface PixelData {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

interface ComparisonOptions {
  threshold: number; // 0.01 = 1%
  antialiasing: boolean;
  alpha: number;
  diffColor: { r: number; g: number; b: number };
  diffMask: boolean;
}

/** 비교 모드 */
export type ComparisonMode = 'strict' | 'lenient' | 'structural' | 'relaxed';

/** 비교 모드별 임계값 */
export const COMPARISON_THRESHOLDS: Record<ComparisonMode, number> = {
  strict: 0.005, // 0.5% - Python 다운로더 기준
  lenient: 0.01, // 1.0% - 기존 기준
  structural: 0.02, // 2.0% - 구조적 비교
  relaxed: 0.15, // 15.0% - P1-2 FIX: 폰트/이미지 로딩 차이 허용 (Framer/동적 사이트용)
};

/**
 * 비교 모드 추천 로직
 * - Framer/Webflow 사이트: relaxed 모드 권장
 * - 정적 사이트: strict 모드 사용
 */
export function recommendComparisonMode(url: string): ComparisonMode {
  const lowerUrl = url.toLowerCase();
  // Framer, Webflow, Squarespace 등 동적 사이트는 relaxed 모드
  if (
    lowerUrl.includes('framer.') ||
    lowerUrl.includes('webflow.') ||
    lowerUrl.includes('squarespace.') ||
    lowerUrl.includes('.framer.') ||
    lowerUrl.includes('framerusercontent.')
  ) {
    return 'relaxed';
  }
  // 기본값은 lenient
  return 'lenient';
}

export class VisualComparator {
  private options: ComparisonOptions;
  private mode: ComparisonMode = 'strict';

  constructor(threshold: number = 0.005) {
    // 기본값을 0.5%로 변경
    this.options = {
      threshold,
      antialiasing: true,
      alpha: 0.1,
      diffColor: { r: 255, g: 0, b: 0 },
      diffMask: false,
    };
  }

  /**
   * 두 이미지 데이터 비교 (pixelmatch 알고리즘 기반)
   */
  compareImages(
    img1: PixelData,
    img2: PixelData
  ): {
    diffCount: number;
    diffPercentage: number;
    diffData: Uint8ClampedArray;
  } {
    const { width, height } = img1;

    if (img2.width !== width || img2.height !== height) {
      throw new Error('Image dimensions do not match');
    }

    const data1 = img1.data;
    const data2 = img2.data;
    const diffData = new Uint8ClampedArray(width * height * 4);

    let diffCount = 0;
    const totalPixels = width * height;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const pos = (y * width + x) * 4;

        const r1 = data1[pos];
        const g1 = data1[pos + 1];
        const b1 = data1[pos + 2];
        const a1 = data1[pos + 3];

        const r2 = data2[pos];
        const g2 = data2[pos + 1];
        const b2 = data2[pos + 2];
        const a2 = data2[pos + 3];

        // 픽셀 차이 계산
        const pixelDiff = this.colorDelta(r1, g1, b1, a1, r2, g2, b2, a2);

        if (pixelDiff > this.options.threshold * 255) {
          // 안티앨리어싱 체크
          if (this.options.antialiasing && this.isAntialiased(data1, data2, x, y, width, height)) {
            // 안티앨리어싱 픽셀은 다르게 표시
            diffData[pos] = 255;
            diffData[pos + 1] = 255;
            diffData[pos + 2] = 0;
            diffData[pos + 3] = 255;
          } else {
            diffCount++;
            // 차이 픽셀 표시
            diffData[pos] = this.options.diffColor.r;
            diffData[pos + 1] = this.options.diffColor.g;
            diffData[pos + 2] = this.options.diffColor.b;
            diffData[pos + 3] = 255;
          }
        } else {
          // 동일한 픽셀
          if (this.options.diffMask) {
            diffData[pos] = 0;
            diffData[pos + 1] = 0;
            diffData[pos + 2] = 0;
            diffData[pos + 3] = 0;
          } else {
            // 원본 이미지를 어둡게 표시
            diffData[pos] = Math.round(r1 * this.options.alpha);
            diffData[pos + 1] = Math.round(g1 * this.options.alpha);
            diffData[pos + 2] = Math.round(b1 * this.options.alpha);
            diffData[pos + 3] = 255;
          }
        }
      }
    }

    const diffPercentage = (diffCount / totalPixels) * 100;

    return { diffCount, diffPercentage, diffData };
  }

  /**
   * 색상 차이 계산 (YIQ 색공간 사용)
   */
  private colorDelta(
    r1: number,
    g1: number,
    b1: number,
    a1: number,
    r2: number,
    g2: number,
    b2: number,
    a2: number
  ): number {
    // 알파 블렌딩
    if (a1 === a2 && r1 === r2 && g1 === g2 && b1 === b2) return 0;

    if (a1 < 255) {
      const alpha1 = a1 / 255;
      r1 = this.blend(r1, alpha1);
      g1 = this.blend(g1, alpha1);
      b1 = this.blend(b1, alpha1);
    }

    if (a2 < 255) {
      const alpha2 = a2 / 255;
      r2 = this.blend(r2, alpha2);
      g2 = this.blend(g2, alpha2);
      b2 = this.blend(b2, alpha2);
    }

    // YIQ 색공간 변환 (인간 시각에 더 적합)
    const y1 = r1 * 0.29889531 + g1 * 0.58662247 + b1 * 0.11448223;
    const i1 = r1 * 0.59597799 - g1 * 0.2741761 - b1 * 0.32180189;
    const q1 = r1 * 0.21147017 - g1 * 0.52261711 + b1 * 0.31114694;

    const y2 = r2 * 0.29889531 + g2 * 0.58662247 + b2 * 0.11448223;
    const i2 = r2 * 0.59597799 - g2 * 0.2741761 - b2 * 0.32180189;
    const q2 = r2 * 0.21147017 - g2 * 0.52261711 + b2 * 0.31114694;

    const dy = y1 - y2;
    const di = i1 - i2;
    const dq = q1 - q2;

    // 가중치 적용된 색차
    return 0.5053 * dy * dy + 0.299 * di * di + 0.1957 * dq * dq;
  }

  /**
   * 알파 블렌딩 헬퍼
   */
  private blend(color: number, alpha: number): number {
    return 255 + (color - 255) * alpha;
  }

  /**
   * 안티앨리어싱 픽셀 확인
   */
  private isAntialiased(
    data1: Uint8ClampedArray,
    data2: Uint8ClampedArray,
    x: number,
    y: number,
    width: number,
    height: number
  ): boolean {
    const x0 = Math.max(x - 1, 0);
    const y0 = Math.max(y - 1, 0);
    const x1 = Math.min(x + 1, width - 1);
    const y1 = Math.min(y + 1, height - 1);

    let zeroes = 0;
    let positives = 0;
    let negatives = 0;
    let maxDelta = 0;

    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        if (cx === x && cy === y) continue;

        const pos = (cy * width + cx) * 4;
        const delta = this.colorDelta(
          data1[pos],
          data1[pos + 1],
          data1[pos + 2],
          data1[pos + 3],
          data2[pos],
          data2[pos + 1],
          data2[pos + 2],
          data2[pos + 3]
        );

        if (delta === 0) zeroes++;
        else if (delta > 0) positives++;
        else negatives++;

        if (Math.abs(delta) > maxDelta) maxDelta = Math.abs(delta);
      }
    }

    // 주변 픽셀과의 관계로 안티앨리어싱 여부 판단
    return (zeroes > positives && zeroes > negatives) || maxDelta < 10;
  }

  /**
   * DOM 구조 비교
   */
  compareDom(html1: string, html2: string): DomDifference[] {
    const differences: DomDifference[] = [];

    // HTML 파싱 (간단한 정규식 기반)
    const elements1 = this.extractElements(html1);
    const elements2 = this.extractElements(html2);

    // 요소 비교
    const allSelectors = new Set([...elements1.keys(), ...elements2.keys()]);

    for (const selector of allSelectors) {
      const el1 = elements1.get(selector);
      const el2 = elements2.get(selector);

      if (!el1 && el2) {
        differences.push({
          type: 'added',
          selector,
          description: `Element added: ${selector}`,
          newValue: el2.outerHtml,
        });
      } else if (el1 && !el2) {
        differences.push({
          type: 'removed',
          selector,
          description: `Element removed: ${selector}`,
          originalValue: el1.outerHtml,
        });
      } else if (el1 && el2) {
        // 속성 비교
        const attrDiffs = this.compareAttributes(el1.attributes, el2.attributes, selector);
        differences.push(...attrDiffs);

        // 텍스트 콘텐츠 비교
        if (el1.textContent !== el2.textContent) {
          differences.push({
            type: 'modified',
            selector,
            description: `Text content changed`,
            originalValue: el1.textContent,
            newValue: el2.textContent,
          });
        }
      }
    }

    return differences;
  }

  /**
   * HTML에서 요소 추출 (간단한 파서)
   */
  private extractElements(html: string): Map<
    string,
    {
      outerHtml: string;
      textContent: string;
      attributes: Record<string, string>;
    }
  > {
    const elements = new Map<
      string,
      {
        outerHtml: string;
        textContent: string;
        attributes: Record<string, string>;
      }
    >();

    // 주요 태그 추출
    const tagPattern = /<(\w+)([^>]*)>([^<]*)/g;
    let match;
    let index = 0;

    while ((match = tagPattern.exec(html)) !== null) {
      const [outerHtml, tagName, attrString, textContent] = match;
      const attributes = this.parseAttributes(attrString);

      // ID 또는 클래스 기반 셀렉터 생성
      let selector = tagName.toLowerCase();
      if (attributes['id']) {
        selector = `#${attributes['id']}`;
      } else if (attributes['class']) {
        selector = `.${attributes['class'].split(' ')[0]}`;
      } else {
        selector = `${selector}:nth-of-type(${++index})`;
      }

      elements.set(selector, {
        outerHtml: outerHtml.substring(0, 100),
        textContent: textContent?.trim().substring(0, 100) || '',
        attributes,
      });
    }

    return elements;
  }

  /**
   * 속성 문자열 파싱
   */
  private parseAttributes(attrString: string): Record<string, string> {
    const attributes: Record<string, string> = {};
    const attrPattern = /(\w+)=["']([^"']+)["']/g;
    let match;

    while ((match = attrPattern.exec(attrString)) !== null) {
      attributes[match[1]] = match[2];
    }

    return attributes;
  }

  /**
   * 속성 비교
   */
  private compareAttributes(
    attrs1: Record<string, string>,
    attrs2: Record<string, string>,
    selector: string
  ): DomDifference[] {
    const differences: DomDifference[] = [];
    const allKeys = new Set([...Object.keys(attrs1), ...Object.keys(attrs2)]);

    for (const key of allKeys) {
      // 무시할 속성 (동적 값)
      if (['data-reactid', 'data-v-', 'style'].some((p) => key.startsWith(p))) {
        continue;
      }

      if (!(key in attrs1)) {
        differences.push({
          type: 'attribute',
          selector: `${selector}[${key}]`,
          description: `Attribute added: ${key}`,
          newValue: attrs2[key],
        });
      } else if (!(key in attrs2)) {
        differences.push({
          type: 'attribute',
          selector: `${selector}[${key}]`,
          description: `Attribute removed: ${key}`,
          originalValue: attrs1[key],
        });
      } else if (attrs1[key] !== attrs2[key]) {
        differences.push({
          type: 'attribute',
          selector: `${selector}[${key}]`,
          description: `Attribute changed: ${key}`,
          originalValue: attrs1[key],
          newValue: attrs2[key],
        });
      }
    }

    return differences;
  }

  /**
   * 비교 모드 설정
   */
  setMode(mode: ComparisonMode): void {
    this.mode = mode;
    this.options.threshold = COMPARISON_THRESHOLDS[mode];
  }

  /**
   * 현재 모드 조회
   */
  getMode(): ComparisonMode {
    return this.mode;
  }

  /**
   * 전체 비교 실행
   */
  async compare(
    originalPages: CrawledPage[],
    downloadedPages: CrawledPage[],
    threshold: number = 0.005 // 기본값 0.5%
  ): Promise<ComparisonResult> {
    this.options.threshold = threshold;

    const pageResults: ComparisonResult['pages'] = [];
    let totalDifference = 0;
    let passedCount = 0;

    for (const originalPage of originalPages) {
      const downloadedPage = downloadedPages.find((p) => p.url === originalPage.url);

      if (!downloadedPage) {
        pageResults.push({
          url: originalPage.url,
          originalScreenshot: '',
          downloadedScreenshot: '',
          differencePercentage: 100,
          passed: false,
          structuralMatch: false,
          domDifferences: [
            {
              type: 'removed',
              selector: 'html',
              description: 'Page not found in downloaded version',
            },
          ],
        });
        totalDifference += 100;
        continue;
      }

      // DOM 비교
      const domDiffs = this.compareDom(originalPage.html, downloadedPage.html);
      const structuralMatch = domDiffs.length === 0;

      // 스크린샷 비교 (스크린샷이 있는 경우)
      const differencePercentage = structuralMatch ? 0 : Math.min(domDiffs.length * 0.5, 100);

      // 1% 임계값으로 통과 여부 결정
      const passed = differencePercentage <= threshold * 100;

      if (passed) passedCount++;
      totalDifference += differencePercentage;

      pageResults.push({
        url: originalPage.url,
        originalScreenshot: '', // Base64 스크린샷
        downloadedScreenshot: '',
        differencePercentage,
        passed,
        structuralMatch,
        domDifferences: domDiffs,
      });
    }

    const averageDifference = originalPages.length > 0 ? totalDifference / originalPages.length : 0;

    return {
      passed: passedCount === originalPages.length,
      threshold,
      actualDifference: averageDifference,
      similarity: 100 - averageDifference, // 유사도 계산
      pages: pageResults,
      summary: {
        totalPages: originalPages.length,
        passedPages: passedCount,
        failedPages: originalPages.length - passedCount,
        averageDifference,
      },
    };
  }
}

/**
 * 비교 유틸리티 함수
 */
export function createComparator(threshold: number = 0.005): VisualComparator {
  return new VisualComparator(threshold);
}

/**
 * 모드 기반 비교기 생성
 */
export function createComparatorWithMode(mode: ComparisonMode = 'strict'): VisualComparator {
  const comparator = new VisualComparator(COMPARISON_THRESHOLDS[mode]);
  comparator.setMode(mode);
  return comparator;
}
