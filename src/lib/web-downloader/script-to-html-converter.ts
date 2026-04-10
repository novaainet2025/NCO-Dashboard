/**
 * Script to HTML Converter
 * PHP/ASP/JSP 등 동적 서버사이드 스크립트를 Playwright로 렌더링하여 정적 HTML로 변환
 *
 * VIBE 원칙 적용:
 * - Verify: 타입 안전성 및 URL 검증
 * - Isolate: 모듈화된 단일 책임 함수들
 * - Benchmark: Playwright 렌더링 성능 최적화
 * - Eliminate: 불필요한 복잡성 제거
 */

import type { Browser, Page } from 'playwright';
import { ServerSideConverter, type ServerSideConversion } from './server-side-converter';

/**
 * 스크립트 렌더링 결과
 */
export interface ScriptRenderResult {
  /** 원본 URL */
  originalUrl: string;
  /** 렌더링된 최종 HTML */
  renderedHtml: string;
  /** 정적화된 URL (확장자 변환) */
  staticUrl: string;
  /** 로컬 저장 경로 */
  localPath: string;
  /** 렌더링 시간 (ms) */
  renderTime: number;
  /** 감지된 동적 콘텐츠 여부 */
  hasDynamicContent: boolean;
  /** 쿼리 파라미터 */
  queryParams: Record<string, string>;
  /** 원본 확장자 (.php, .asp 등) */
  originalExtension: string;
  /** 에러 발생 여부 */
  error?: string;
  /** 경고 메시지 */
  warnings: string[];
}

/**
 * 렌더링 옵션
 */
export interface RenderOptions {
  /** 페이지 로딩 타임아웃 (ms, 기본: 30000) */
  timeout?: number;
  /** JavaScript 활성화 여부 (기본: true) */
  enableJavaScript?: boolean;
  /** 이미지 로딩 여부 (기본: true) */
  loadImages?: boolean;
  /** 대기 전략 ('load' | 'domcontentloaded' | 'networkidle', 기본: 'networkidle') */
  waitUntil?: 'load' | 'domcontentloaded' | 'networkidle';
  /** 추가 대기 시간 (ms, 동적 콘텐츠 로딩용) */
  additionalWaitTime?: number;
  /** User-Agent 커스터마이징 */
  userAgent?: string;
  /** 뷰포트 크기 */
  viewport?: {
    width: number;
    height: number;
  };
  /** 쿠키 설정 */
  cookies?: Array<{
    name: string;
    value: string;
    domain?: string;
    path?: string;
  }>;
  /** HTTP 헤더 */
  headers?: Record<string, string>;
}

/**
 * 배치 처리 결과
 */
export interface BatchRenderResult {
  /** 성공한 렌더링 목록 */
  successful: ScriptRenderResult[];
  /** 실패한 렌더링 목록 */
  failed: Array<{
    url: string;
    error: string;
  }>;
  /** 총 처리 시간 (ms) */
  totalTime: number;
  /** 평균 렌더링 시간 (ms) */
  averageRenderTime: number;
  /** 통계 */
  stats: {
    total: number;
    successful: number;
    failed: number;
    withDynamicContent: number;
  };
}

const DEFAULT_OPTIONS: Required<RenderOptions> = {
  timeout: 30000,
  enableJavaScript: true,
  loadImages: true,
  waitUntil: 'networkidle',
  additionalWaitTime: 1000,
  userAgent:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  viewport: {
    width: 1920,
    height: 1080,
  },
  cookies: [],
  headers: {},
};

/**
 * Script to HTML Converter
 */
export class ScriptToHtmlConverter {
  private serverSideConverter: ServerSideConverter;
  private browser: Browser | null = null;
  private options: Required<RenderOptions>;

  constructor(serverSideConverter?: ServerSideConverter, options: RenderOptions = {}) {
    this.serverSideConverter = serverSideConverter || new ServerSideConverter();
    this.options = { ...DEFAULT_OPTIONS, ...options };
  }

  /**
   * Playwright 브라우저 초기화
   */
  async initBrowser(browser: Browser): Promise<void> {
    this.browser = browser;
  }

  /**
   * 브라우저 종료
   */
  async closeBrowser(): Promise<void> {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }
  }

  /**
   * URL이 서버사이드 스크립트인지 확인
   */
  isServerSideScript(url: string): boolean {
    return this.serverSideConverter.isServerSideUrl(url);
  }

  /**
   * 단일 URL 렌더링 및 HTML 캡처
   */
  async renderUrl(
    url: string,
    browser?: Browser,
    options?: Partial<RenderOptions>
  ): Promise<ScriptRenderResult> {
    const startTime = Date.now();
    const renderOptions = { ...this.options, ...options };
    const warnings: string[] = [];

    // 브라우저 준비
    const browserToUse = browser || this.browser;
    if (!browserToUse) {
      throw new Error(
        'Browser not initialized. Call initBrowser() first or pass a browser instance.'
      );
    }

    // 서버사이드 URL 검증
    if (!this.isServerSideScript(url)) {
      warnings.push('URL does not appear to be a server-side script');
    }

    // URL 변환 정보 가져오기
    const conversion = this.serverSideConverter.convertUrl(url);

    let page: Page | null = null;

    try {
      // 페이지 생성
      page = await browserToUse.newPage({
        userAgent: renderOptions.userAgent,
        viewport: renderOptions.viewport,
        javaScriptEnabled: renderOptions.enableJavaScript,
      });

      // 쿠키 설정
      if (renderOptions.cookies.length > 0) {
        await page.context().addCookies(renderOptions.cookies);
      }

      // 커스텀 헤더 설정
      if (Object.keys(renderOptions.headers).length > 0) {
        await page.setExtraHTTPHeaders(renderOptions.headers);
      }

      // 이미지 로딩 제어
      if (!renderOptions.loadImages) {
        await page.route('**/*.{png,jpg,jpeg,gif,webp,svg,ico}', (route) => route.abort());
      }

      // 페이지 로딩
      await page.goto(url, {
        waitUntil: renderOptions.waitUntil,
        timeout: renderOptions.timeout,
      });

      // 추가 대기 시간 (동적 콘텐츠 로딩)
      if (renderOptions.additionalWaitTime > 0) {
        await page.waitForTimeout(renderOptions.additionalWaitTime);
      }

      // 최종 렌더링된 HTML 캡처
      const renderedHtml = await page.content();

      // 동적 콘텐츠 감지
      const hasDynamicContent = await this.detectDynamicContent(page);
      if (hasDynamicContent) {
        warnings.push('Dynamic content detected - may require additional processing');
      }

      // 링크 확장자 변환 (HTML 내부의 .php → .html)
      const processedHtml = this.convertLinksInHtml(renderedHtml);

      const renderTime = Date.now() - startTime;

      return {
        originalUrl: url,
        renderedHtml: processedHtml,
        staticUrl: conversion.convertedUrl,
        localPath: conversion.localPath,
        renderTime,
        hasDynamicContent,
        queryParams: conversion.queryParams,
        originalExtension: conversion.originalExtension,
        warnings,
      };
    } catch (error) {
      const renderTime = Date.now() - startTime;
      const errorMessage = error instanceof Error ? error.message : String(error);

      return {
        originalUrl: url,
        renderedHtml: '',
        staticUrl: conversion.convertedUrl,
        localPath: conversion.localPath,
        renderTime,
        hasDynamicContent: false,
        queryParams: conversion.queryParams,
        originalExtension: conversion.originalExtension,
        error: errorMessage,
        warnings,
      };
    } finally {
      if (page) {
        await page.close();
      }
    }
  }

  /**
   * 여러 URL 배치 렌더링
   */
  async renderUrls(
    urls: string[],
    browser?: Browser,
    options?: Partial<RenderOptions>,
    concurrency: number = 3
  ): Promise<BatchRenderResult> {
    const startTime = Date.now();
    const successful: ScriptRenderResult[] = [];
    const failed: Array<{ url: string; error: string }> = [];

    // 브라우저 준비
    const browserToUse = browser || this.browser;
    if (!browserToUse) {
      throw new Error(
        'Browser not initialized. Call initBrowser() first or pass a browser instance.'
      );
    }

    // 동시 실행 제어를 위한 청크 분할
    const chunks: string[][] = [];
    for (let i = 0; i < urls.length; i += concurrency) {
      chunks.push(urls.slice(i, i + concurrency));
    }

    // 배치 처리
    for (const chunk of chunks) {
      const promises = chunk.map(async (url) => {
        try {
          const result = await this.renderUrl(url, browserToUse, options);
          if (result.error) {
            failed.push({ url, error: result.error });
          } else {
            successful.push(result);
          }
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : String(error);
          failed.push({ url, error: errorMessage });
        }
      });

      await Promise.all(promises);
    }

    const totalTime = Date.now() - startTime;
    const averageRenderTime =
      successful.length > 0
        ? successful.reduce((sum, r) => sum + r.renderTime, 0) / successful.length
        : 0;

    return {
      successful,
      failed,
      totalTime,
      averageRenderTime,
      stats: {
        total: urls.length,
        successful: successful.length,
        failed: failed.length,
        withDynamicContent: successful.filter((r) => r.hasDynamicContent).length,
      },
    };
  }

  /**
   * 동적 콘텐츠 감지
   *
   * 감지 대상:
   * - AJAX 요청
   * - WebSocket 연결
   * - 타이머 기반 업데이트
   * - 무한 스크롤
   * - Lazy loading
   */
  private async detectDynamicContent(page: Page): Promise<boolean> {
    try {
      const dynamicIndicators = await page.evaluate(() => {
        const indicators = {
          hasAjax: false,
          hasWebSocket: false,
          hasInterval: false,
          hasLazyLoad: false,
          hasInfiniteScroll: false,
        };

        // AJAX 요청 감지 (XMLHttpRequest, fetch)
        if (typeof XMLHttpRequest !== 'undefined' || typeof fetch !== 'undefined') {
          indicators.hasAjax = true;
        }

        // WebSocket 감지
        if (typeof WebSocket !== 'undefined') {
          indicators.hasWebSocket = true;
        }

        // data-lazy, loading="lazy" 속성 감지
        const lazyElements = document.querySelectorAll('[data-lazy], [loading="lazy"]');
        if (lazyElements.length > 0) {
          indicators.hasLazyLoad = true;
        }

        // 무한 스크롤 인디케이터 감지
        const infiniteScrollMarkers = document.querySelectorAll(
          '[data-infinite-scroll], .infinite-scroll, .load-more'
        );
        if (infiniteScrollMarkers.length > 0) {
          indicators.hasInfiniteScroll = true;
        }

        return indicators;
      });

      return Object.values(dynamicIndicators).some((v) => v);
    } catch {
      return false;
    }
  }

  /**
   * HTML 내부의 서버사이드 링크를 정적 링크로 변환
   *
   * 변환 예시:
   * - <a href="/page.php"> → <a href="/page.html">
   * - <form action="/submit.php"> → <form action="/submit.html">
   * - <script src="/api.php?type=json"> → <script src="/api_type_json.html">
   */
  private convertLinksInHtml(html: string): string {
    const { html: convertedHtml } = this.serverSideConverter.convertUrlsInHtml(html);
    return convertedHtml;
  }

  /**
   * 설정 업데이트
   */
  updateOptions(options: Partial<RenderOptions>): void {
    this.options = { ...this.options, ...options };
  }

  /**
   * 현재 설정 조회
   */
  getOptions(): Required<RenderOptions> {
    return { ...this.options };
  }

  /**
   * ServerSideConverter 인스턴스 조회
   */
  getServerSideConverter(): ServerSideConverter {
    return this.serverSideConverter;
  }
}

/**
 * 기본 ScriptToHtmlConverter 인스턴스 생성 헬퍼
 */
export function createScriptToHtmlConverter(options?: RenderOptions): ScriptToHtmlConverter {
  return new ScriptToHtmlConverter(undefined, options);
}

/**
 * 단일 URL 렌더링 헬퍼 (브라우저 자동 관리)
 */
export async function renderScriptUrl(
  url: string,
  browser: Browser,
  options?: RenderOptions
): Promise<ScriptRenderResult> {
  const converter = new ScriptToHtmlConverter(undefined, options);
  return await converter.renderUrl(url, browser, options);
}

/**
 * 여러 URL 배치 렌더링 헬퍼 (브라우저 자동 관리)
 */
export async function renderScriptUrls(
  urls: string[],
  browser: Browser,
  options?: RenderOptions,
  concurrency?: number
): Promise<BatchRenderResult> {
  const converter = new ScriptToHtmlConverter(undefined, options);
  return await converter.renderUrls(urls, browser, options, concurrency);
}

/**
 * URL이 서버사이드 스크립트인지 확인 헬퍼
 */
export function isServerSideScript(url: string): boolean {
  const converter = new ScriptToHtmlConverter();
  return converter.isServerSideScript(url);
}

/**
 * 렌더링 통계 생성
 */
export function generateRenderStats(results: ScriptRenderResult[]): {
  total: number;
  successful: number;
  failed: number;
  averageRenderTime: number;
  withDynamicContent: number;
  byExtension: Record<string, number>;
  totalWarnings: number;
} {
  const successful = results.filter((r) => !r.error);
  const failed = results.filter((r) => r.error);
  const averageRenderTime =
    successful.length > 0
      ? successful.reduce((sum, r) => sum + r.renderTime, 0) / successful.length
      : 0;
  const withDynamicContent = successful.filter((r) => r.hasDynamicContent).length;

  const byExtension: Record<string, number> = {};
  for (const result of results) {
    const ext = result.originalExtension || 'unknown';
    byExtension[ext] = (byExtension[ext] || 0) + 1;
  }

  const totalWarnings = results.reduce((sum, r) => sum + r.warnings.length, 0);

  return {
    total: results.length,
    successful: successful.length,
    failed: failed.length,
    averageRenderTime,
    withDynamicContent,
    byExtension,
    totalWarnings,
  };
}
