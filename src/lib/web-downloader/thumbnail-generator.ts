/**
import { Map } from 'lucide-react';

 * Thumbnail Generator
 * Playwright를 사용한 컴포넌트 썸네일 자동 생성
 *
 * 기능:
 * 1. HTML 컴포넌트를 브라우저에서 렌더링
 * 2. 스크린샷 캡처
 * 3. 썸네일 크기로 리사이즈
 * 4. Base64 인코딩하여 저장
 */

import { chromium, type Browser, type Page } from 'playwright';
import * as fs from 'fs/promises';
import * as path from 'path';

// ============================================
// 타입 정의
// ============================================

export interface ThumbnailOptions {
  width?: number;        // 썸네일 너비 (기본: 400)
  height?: number;       // 썸네일 높이 (기본: 300)
  quality?: number;      // JPEG 품질 (기본: 80)
  format?: 'jpeg' | 'png' | 'webp'; // 이미지 포맷 (기본: jpeg)
  backgroundColor?: string; // 배경색 (기본: white)
  timeout?: number;      // 타임아웃 (기본: 10초)
  deviceScaleFactor?: number; // 디바이스 스케일 (기본: 2)
}

export interface ThumbnailResult {
  success: boolean;
  thumbnail?: string;    // Base64 인코딩된 썸네일
  width: number;
  height: number;
  format: string;
  size: number;          // 바이트 크기
  error?: string;
}

export interface ComponentThumbnailInput {
  html: string;
  css?: string;
  name: string;
  baseUrl?: string;      // 외부 리소스 로드용
}

// ============================================
// 상수
// ============================================

const DEFAULT_OPTIONS: Required<ThumbnailOptions> = {
  width: 400,
  height: 300,
  quality: 80,
  format: 'jpeg',
  backgroundColor: '#ffffff',
  timeout: 10000,
  deviceScaleFactor: 2,
};

// 기본 HTML 템플릿
const HTML_TEMPLATE = (content: string, css: string, bgColor: string) => `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      background-color: ${bgColor};
      display: flex;
      justify-content: center;
      align-items: flex-start;
      min-height: 100vh;
      padding: 20px;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    }
    .component-wrapper {
      max-width: 100%;
      overflow: hidden;
    }
    ${css}
  </style>
</head>
<body>
  <div class="component-wrapper">
    ${content}
  </div>
</body>
</html>
`;

// ============================================
// ThumbnailGenerator 클래스
// ============================================

export class ThumbnailGenerator {
  private browser: Browser | null = null;
  private options: Required<ThumbnailOptions>;

  constructor(options: ThumbnailOptions = {}) {
    this.options = { ...DEFAULT_OPTIONS, ...options };
  }

  /**
   * 브라우저 초기화
   */
  async initialize(): Promise<void> {
    if (!this.browser) {
      this.browser = await chromium.launch({
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox'],
      });
    }
  }

  /**
   * 브라우저 종료
   */
  async close(): Promise<void> {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }
  }

  /**
   * 컴포넌트 썸네일 생성
   */
  async generateThumbnail(
    input: ComponentThumbnailInput,
    options: ThumbnailOptions = {}
  ): Promise<ThumbnailResult> {
    const opts = { ...this.options, ...options };

    let page: Page | null = null;

    try {
      await this.initialize();

      if (!this.browser) {
        throw new Error('Browser not initialized');
      }

      // 새 페이지 생성
      page = await this.browser.newPage();

      // 뷰포트 설정 (썸네일 크기의 2배 해상도)
      await page.setViewportSize({
        width: opts.width * opts.deviceScaleFactor,
        height: opts.height * opts.deviceScaleFactor,
      });

      // HTML 생성 및 로드
      const fullHtml = HTML_TEMPLATE(
        input.html,
        input.css || '',
        opts.backgroundColor
      );

      await page.setContent(fullHtml, {
        waitUntil: 'networkidle',
        timeout: opts.timeout,
      });

      // 렌더링 대기
      await page.waitForTimeout(100);

      // 스크린샷 캡처
      const screenshotBuffer = await page.screenshot({
        type: opts.format === 'jpeg' ? 'jpeg' : 'png',
        quality: opts.format === 'jpeg' ? opts.quality : undefined,
        clip: {
          x: 0,
          y: 0,
          width: opts.width * opts.deviceScaleFactor,
          height: opts.height * opts.deviceScaleFactor,
        },
      });

      // Base64 인코딩
      const base64 = screenshotBuffer.toString('base64');
      const mimeType = opts.format === 'jpeg' ? 'image/jpeg' : opts.format === 'webp' ? 'image/webp' : 'image/png';
      const thumbnail = `data:${mimeType};base64,${base64}`;

      return {
        success: true,
        thumbnail,
        width: opts.width,
        height: opts.height,
        format: opts.format,
        size: screenshotBuffer.length,
      };
    } catch (error) {
      return {
        success: false,
        width: opts.width,
        height: opts.height,
        format: opts.format,
        size: 0,
        error: error instanceof Error ? error.message : String(error),
      };
    } finally {
      if (page) {
        await page.close().catch(() => {});
      }
    }
  }

  /**
   * 여러 컴포넌트의 썸네일 일괄 생성
   */
  async generateBatch(
    inputs: ComponentThumbnailInput[],
    options: ThumbnailOptions = {}
  ): Promise<Map<string, ThumbnailResult>> {
    const results = new Map<string, ThumbnailResult>();

    try {
      await this.initialize();

      for (const input of inputs) {
        const result = await this.generateThumbnail(input, options);
        results.set(input.name, result);
      }
    } finally {
      await this.close();
    }

    return results;
  }

  /**
   * 로컬 HTML 파일에서 썸네일 생성
   */
  async generateFromFile(
    filePath: string,
    options: ThumbnailOptions = {}
  ): Promise<ThumbnailResult> {
    const opts = { ...this.options, ...options };

    let page: Page | null = null;

    try {
      await this.initialize();

      if (!this.browser) {
        throw new Error('Browser not initialized');
      }

      page = await this.browser.newPage();

      await page.setViewportSize({
        width: opts.width * opts.deviceScaleFactor,
        height: opts.height * opts.deviceScaleFactor,
      });

      // 파일 URL로 로드
      const fileUrl = `file://${path.resolve(filePath)}`;
      await page.goto(fileUrl, {
        waitUntil: 'networkidle',
        timeout: opts.timeout,
      });

      await page.waitForTimeout(500);

      // 스크린샷 캡처
      const screenshotBuffer = await page.screenshot({
        type: opts.format === 'jpeg' ? 'jpeg' : 'png',
        quality: opts.format === 'jpeg' ? opts.quality : undefined,
        fullPage: false,
      });

      const base64 = screenshotBuffer.toString('base64');
      const mimeType = opts.format === 'jpeg' ? 'image/jpeg' : 'image/png';
      const thumbnail = `data:${mimeType};base64,${base64}`;

      return {
        success: true,
        thumbnail,
        width: opts.width,
        height: opts.height,
        format: opts.format,
        size: screenshotBuffer.length,
      };
    } catch (error) {
      return {
        success: false,
        width: opts.width,
        height: opts.height,
        format: opts.format,
        size: 0,
        error: error instanceof Error ? error.message : String(error),
      };
    } finally {
      if (page) {
        await page.close().catch(() => {});
      }
    }
  }

  /**
   * 썸네일을 파일로 저장
   */
  async saveThumbnail(
    result: ThumbnailResult,
    outputPath: string
  ): Promise<void> {
    if (!result.success || !result.thumbnail) {
      throw new Error('Invalid thumbnail result');
    }

    // Base64에서 버퍼로 변환
    const base64Data = result.thumbnail.split(',')[1];
    const buffer = Buffer.from(base64Data, 'base64');

    // 디렉토리 생성
    await fs.mkdir(path.dirname(outputPath), { recursive: true });

    // 파일 저장
    await fs.writeFile(outputPath, buffer);
  }
}

// ============================================
// 싱글톤 인스턴스
// ============================================

let generatorInstance: ThumbnailGenerator | null = null;

export function getThumbnailGenerator(options?: ThumbnailOptions): ThumbnailGenerator {
  if (!generatorInstance) {
    generatorInstance = new ThumbnailGenerator(options);
  }
  return generatorInstance;
}

// ============================================
// 편의 함수
// ============================================

/**
 * 컴포넌트 썸네일 생성 (편의 함수)
 */
export async function generateComponentThumbnail(
  html: string,
  css: string = '',
  name: string = 'component',
  options?: ThumbnailOptions
): Promise<ThumbnailResult> {
  const generator = new ThumbnailGenerator(options);
  try {
    return await generator.generateThumbnail({ html, css, name }, options);
  } finally {
    await generator.close();
  }
}

/**
 * 파일에서 썸네일 생성 (편의 함수)
 */
export async function generateThumbnailFromFile(
  filePath: string,
  options?: ThumbnailOptions
): Promise<ThumbnailResult> {
  const generator = new ThumbnailGenerator(options);
  try {
    return await generator.generateFromFile(filePath, options);
  } finally {
    await generator.close();
  }
}

/**
 * 다운로드된 프로젝트의 메인 페이지 썸네일 생성
 */
export async function generateProjectThumbnail(
  projectDir: string,
  options?: ThumbnailOptions
): Promise<ThumbnailResult> {
  // index.html 찾기
  const indexPath = path.join(projectDir, 'index.html');

  try {
    await fs.access(indexPath);
  } catch {
    return {
      success: false,
      width: options?.width || DEFAULT_OPTIONS.width,
      height: options?.height || DEFAULT_OPTIONS.height,
      format: options?.format || DEFAULT_OPTIONS.format,
      size: 0,
      error: 'index.html not found',
    };
  }

  return generateThumbnailFromFile(indexPath, options);
}

export default ThumbnailGenerator;
