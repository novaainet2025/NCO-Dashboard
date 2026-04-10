/**
import { Images } from 'lucide-react';

 * Web Downloader Core Engine
 * TypeScript 마이그레이션 - Playwright 기반 웹사이트 다운로더
 */

import type {
  DownloadOptions,
  DownloadProgress,
  DownloadResult,
  DownloadedResource,
  CrawledPage,
  ResourceType,
} from './types';
import { CSSURLMapper } from './css-url-mapper';
import { FontProcessor } from './font-processor';

import { systemLogger } from '../logger';
interface ProgressCallback {
  (progress: DownloadProgress): void;
}

interface ResourceInfo {
  url: string;
  type: ResourceType;
  parentUrl: string;
}

export class WebsiteDownloader {
  private options: Required<DownloadOptions> & {
    priorityPages?: string[];
    discoverSitemap?: boolean;
  };
  private visitedUrls: Set<string> = new Set();
  private downloadedResources: Map<string, DownloadedResource> = new Map();
  private crawledPages: CrawledPage[] = [];
  private errors: Array<{ url: string; error: string }> = [];
  private progress: DownloadProgress;
  private progressCallback?: ProgressCallback;
  private abortController: AbortController;
  private taskId: string;
  private startTime: Date;
  private baseDomain: string;
  private priorityPages: Set<string> = new Set();

  constructor(options: DownloadOptions) {
    this.taskId = crypto.randomUUID();
    this.startTime = new Date();
    this.abortController = new AbortController();

    // URL에서 기본 도메인 추출
    const urlObj = new URL(options.url);
    this.baseDomain = urlObj.hostname;

    // 기본 옵션 설정
    this.options = {
      url: options.url,
      saveDir: options.saveDir,
      maxDepth: options.maxDepth ?? 5,
      maxConcurrency: options.maxConcurrency ?? 5,
      timeout: options.timeout ?? 30000,
      waitForSelector: options.waitForSelector ?? 'body',
      waitForTimeout: options.waitForTimeout ?? 2000,
      includeExternalResources: options.includeExternalResources ?? true,
      respectRobotsTxt: options.respectRobotsTxt ?? true,
      userAgent:
        options.userAgent ??
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      headers: options.headers ?? {},
      cookies: options.cookies ?? [],
      viewport: options.viewport ?? { width: 1920, height: 1080 },
      comparisonThreshold: options.comparisonThreshold ?? 0.01, // 1% 기본값
      enableVisualComparison: options.enableVisualComparison ?? true,
      priorityPages: options.priorityPages ?? [],
      discoverSitemap: options.discoverSitemap ?? false,
    };

    // 우선순위 페이지 URL 정규화 및 저장
    if (this.options.priorityPages) {
      for (const page of this.options.priorityPages) {
        try {
          const normalizedUrl = new URL(page, options.url).href;
          this.priorityPages.add(normalizedUrl);
        } catch {
          // 상대 경로인 경우
          const baseUrl = new URL(options.url);
          const normalizedUrl = new URL(page.startsWith('/') ? page : '/' + page, baseUrl.origin)
            .href;
          this.priorityPages.add(normalizedUrl);
        }
      }
    }

    this.progress = {
      taskId: this.taskId,
      url: this.options.url,
      phase: 'initializing',
      totalResources: 0,
      downloadedResources: 0,
      failedResources: 0,
      percentage: 0,
      bytesDownloaded: 0,
      estimatedTotalBytes: 0,
      startedAt: this.startTime,
      errors: [],
    };
  }

  /**
   * 진행 상황 콜백 설정
   */
  onProgress(callback: ProgressCallback): void {
    this.progressCallback = callback;
  }

  /**
   * 다운로드 취소
   */
  cancel(): void {
    this.abortController.abort();
    this.updateProgress({ phase: 'failed' });
  }

  /**
   * 진행 상황 업데이트
   */
  private updateProgress(updates: Partial<DownloadProgress>): void {
    Object.assign(this.progress, updates);

    // 퍼센트 계산
    if (this.progress.totalResources > 0) {
      this.progress.percentage = Math.round(
        (this.progress.downloadedResources / this.progress.totalResources) * 100
      );
    }

    this.progressCallback?.(this.progress);
  }

  /**
   * 리소스 타입 결정
   */
  private getResourceType(url: string, contentType?: string): ResourceType {
    const urlLower = url.toLowerCase();

    // Content-Type 기반 판단
    if (contentType) {
      if (contentType.includes('text/html')) return 'html';
      if (contentType.includes('text/css')) return 'css';
      if (contentType.includes('javascript')) return 'js';
      if (contentType.includes('image/')) return 'image';
      if (contentType.includes('font/') || contentType.includes('application/font')) return 'font';
      if (contentType.includes('video/')) return 'video';
      if (contentType.includes('audio/')) return 'audio';
    }

    // URL 확장자 기반 판단
    if (/\.html?$/i.test(urlLower)) return 'html';
    if (/\.css$/i.test(urlLower)) return 'css';
    if (/\.m?js$/i.test(urlLower)) return 'js';
    if (/\.(jpg|jpeg|png|gif|svg|webp|ico|bmp|tiff?)$/i.test(urlLower)) return 'image';
    if (/\.(woff2?|ttf|otf|eot)$/i.test(urlLower)) return 'font';
    if (/\.(mp4|webm|ogg|avi|mov)$/i.test(urlLower)) return 'video';
    if (/\.(mp3|wav|ogg|aac|flac)$/i.test(urlLower)) return 'audio';

    return 'other';
  }

  /**
   * URL 정규화
   */
  private normalizeUrl(url: string, baseUrl: string): string | null {
    try {
      // 데이터 URL, javascript: 등 무시
      if (url.startsWith('data:') || url.startsWith('javascript:') || url.startsWith('mailto:')) {
        return null;
      }

      // 절대 URL 생성
      const absoluteUrl = new URL(url, baseUrl);

      // 해시 제거
      absoluteUrl.hash = '';

      return absoluteUrl.href;
    } catch {
      return null;
    }
  }

  /**
   * 외부 리소스 여부 확인
   */
  private isExternalResource(url: string): boolean {
    try {
      const urlObj = new URL(url);
      return urlObj.hostname !== this.baseDomain;
    } catch {
      return false;
    }
  }

  /**
   * 로컬 경로 생성
   */
  private generateLocalPath(url: string, type: ResourceType): string {
    try {
      const urlObj = new URL(url);
      let pathname = urlObj.pathname;

      // 경로가 /로 끝나면 index.html 추가
      if (pathname.endsWith('/')) {
        pathname += 'index.html';
      }

      // 확장자가 없으면 타입에 따라 추가
      if (!pathname.match(/\.[a-z0-9]+$/i)) {
        const extensions: Record<ResourceType, string> = {
          html: '.html',
          css: '.css',
          js: '.js',
          image: '.png',
          font: '.woff2',
          video: '.mp4',
          audio: '.mp3',
          other: '',
        };
        pathname += extensions[type];
      }

      // 외부 리소스는 별도 폴더에 저장
      if (this.isExternalResource(url)) {
        const hostDir = urlObj.hostname.replace(/\./g, '_');
        return `${this.options.saveDir}/external/${hostDir}${pathname}`;
      }

      return `${this.options.saveDir}${pathname}`;
    } catch {
      // 해시로 파일명 생성
      const hash = this.hashString(url);
      const extensions: Record<ResourceType, string> = {
        html: '.html',
        css: '.css',
        js: '.js',
        image: '.png',
        font: '.woff2',
        video: '.mp4',
        audio: '.mp3',
        other: '',
      };
      return `${this.options.saveDir}/assets/${type}/${hash}${extensions[type]}`;
    }
  }

  /**
   * 간단한 해시 함수
   */
  private hashString(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash = hash & hash;
    }
    return Math.abs(hash).toString(16).padStart(8, '0');
  }

  /**
   * HTML에서 리소스 URL 추출
   */
  private extractResources(html: string, baseUrl: string): ResourceInfo[] {
    const resources: ResourceInfo[] = [];
    const patterns = [
      // CSS
      {
        regex: /<link[^>]+href=["']([^"']+)["'][^>]*>/gi,
        type: 'css' as ResourceType,
      },
      // JavaScript
      {
        regex: /<script[^>]+src=["']([^"']+)["'][^>]*>/gi,
        type: 'js' as ResourceType,
      },
      // Images
      {
        regex: /<img[^>]+src=["']([^"']+)["'][^>]*>/gi,
        type: 'image' as ResourceType,
      },
      {
        regex: /<img[^>]+srcset=["']([^"']+)["'][^>]*>/gi,
        type: 'image' as ResourceType,
      },
      // Background images in style
      { regex: /url\(["']?([^"')]+)["']?\)/gi, type: 'image' as ResourceType },
      // Fonts
      {
        regex: /@font-face[^}]*src:[^}]*url\(["']?([^"')]+)["']?\)/gi,
        type: 'font' as ResourceType,
      },
      // Video/Audio
      {
        regex: /<(video|audio)[^>]+src=["']([^"']+)["'][^>]*>/gi,
        type: 'video' as ResourceType,
      },
      {
        regex: /<source[^>]+src=["']([^"']+)["'][^>]*>/gi,
        type: 'video' as ResourceType,
      },
      // Links (for crawling)
      {
        regex: /<a[^>]+href=["']([^"'#]+)["'][^>]*>/gi,
        type: 'html' as ResourceType,
      },
    ];

    for (const { regex, type } of patterns) {
      let match;
      while ((match = regex.exec(html)) !== null) {
        const url = match[1] || match[2];
        if (url) {
          const normalizedUrl = this.normalizeUrl(url, baseUrl);
          if (normalizedUrl) {
            // 외부 리소스 필터링
            if (!this.options.includeExternalResources && this.isExternalResource(normalizedUrl)) {
              continue;
            }
            resources.push({ url: normalizedUrl, type, parentUrl: baseUrl });
          }
        }
      }
    }

    return resources;
  }

  /**
   * 단일 리소스 다운로드 (브라우저 없이)
   */
  private async downloadResource(
    url: string,
    type: ResourceType,
    parentUrl: string,
    depth: number
  ): Promise<DownloadedResource | null> {
    // 이미 다운로드된 리소스 스킵
    if (this.downloadedResources.has(url)) {
      return this.downloadedResources.get(url)!;
    }

    const localPath = this.generateLocalPath(url, type);
    const resource: DownloadedResource = {
      id: crypto.randomUUID(),
      originalUrl: url,
      localPath,
      type,
      size: 0,
      hash: '',
      downloadedAt: new Date(),
      status: 'success',
      parentUrl,
      depth,
    };

    try {
      const response = await fetch(url, {
        headers: {
          'User-Agent': this.options.userAgent,
          ...this.options.headers,
        },
        signal: this.abortController.signal,
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const buffer = await response.arrayBuffer();
      resource.size = buffer.byteLength;
      resource.hash = this.hashString(url + buffer.byteLength);

      // 실제 파일 저장은 백엔드에서 처리
      // 여기서는 메타데이터만 추적

      this.downloadedResources.set(url, resource);
      this.updateProgress({
        downloadedResources: this.downloadedResources.size,
        bytesDownloaded: this.progress.bytesDownloaded + resource.size,
        currentResource: url,
      });

      return resource;
    } catch (error) {
      resource.status = 'failed';
      resource.error = error instanceof Error ? error.message : String(error);

      this.errors.push({ url, error: resource.error });
      this.updateProgress({
        failedResources: this.progress.failedResources + 1,
        errors: [...this.progress.errors, { url, error: resource.error, timestamp: new Date() }],
      });

      return resource;
    }
  }

  /**
   * 페이지 크롤링 (서버 사이드에서 Playwright 사용)
   *
   * FIX: 우선순위 페이지는 maxDepth 무시하고 다운로드
   */
  async crawlPage(url: string, depth: number = 0): Promise<CrawledPage | null> {
    // 우선순위 페이지는 depth 무시
    const isPriority = this.priorityPages.has(url);
    const effectiveDepth = isPriority ? 0 : depth;

    if (effectiveDepth > this.options.maxDepth || this.visitedUrls.has(url)) {
      return null;
    }

    this.visitedUrls.add(url);
    this.updateProgress({ phase: 'crawling', currentResource: url });

    try {
      // 기본 HTML 가져오기 (서버 사이드에서 Playwright로 처리)
      const response = await fetch(url, {
        headers: {
          'User-Agent': this.options.userAgent,
          ...this.options.headers,
        },
        signal: this.abortController.signal,
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const html = await response.text();

      // 리소스 추출
      const resources = this.extractResources(html, url);
      const links = resources
        .filter((r) => r.type === 'html')
        .map((r) => r.url)
        .filter((link) => {
          try {
            const linkUrl = new URL(link);
            return linkUrl.hostname === this.baseDomain;
          } catch {
            return false;
          }
        });

      const page: CrawledPage = {
        url,
        title: this.extractTitle(html),
        depth,
        links,
        resources: resources.map((r) => ({ url: r.url, type: r.type })),
        html,
      };

      this.crawledPages.push(page);

      // 리소스 다운로드
      const nonHtmlResources = resources.filter((r) => r.type !== 'html');
      this.updateProgress({
        totalResources: this.progress.totalResources + nonHtmlResources.length,
      });

      // 병렬 다운로드 (동시성 제한)
      const chunks = this.chunkArray(nonHtmlResources, this.options.maxConcurrency);
      for (const chunk of chunks) {
        await Promise.all(
          chunk.map((r) => this.downloadResource(r.url, r.type, r.parentUrl, depth))
        );
      }

      // 하위 페이지 크롤링
      for (const link of links) {
        await this.crawlPage(link, depth + 1);
      }

      return page;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      this.errors.push({ url, error: errorMessage });
      return null;
    }
  }

  /**
   * HTML에서 제목 추출
   */
  private extractTitle(html: string): string {
    const match = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    return match ? match[1].trim() : 'Untitled';
  }

  /**
   * 배열을 청크로 분할
   */
  private chunkArray<T>(array: T[], size: number): T[][] {
    const chunks: T[][] = [];
    for (let i = 0; i < array.length; i += size) {
      chunks.push(array.slice(i, i + size));
    }
    return chunks;
  }

  /**
   * CSS 파일 후처리 - @font-face URL 및 background-image URL 변환
   * P1 이슈 수정: 외부 CDN URL을 로컬 경로로 변환
   */
  private async postProcessCSS(): Promise<{
    processed: number;
    fontUrls: number;
    bgUrls: number;
  }> {
    const cssResources = Array.from(this.downloadedResources.values()).filter(
      (r) => r.type === 'css' && r.status === 'success'
    );

    const fontResources = Array.from(this.downloadedResources.values()).filter(
      (r) => r.type === 'font' && r.status === 'success'
    );

    let totalFontUrls = 0;
    let totalBgUrls = 0;

    for (const cssResource of cssResources) {
      try {
        // CSS 파일 내용을 메모리에서 처리 (실제 파일 I/O는 백엔드에서)
        // 여기서는 URL 매핑 정보만 생성

        // 1. @font-face URL 매핑 생성
        const fontUrlMappings: Array<{ from: string; to: string }> = [];
        for (const font of fontResources) {
          // 원본 URL과 로컬 경로 매핑
          const relativePath = this.getRelativePath(cssResource.localPath, font.localPath);
          fontUrlMappings.push({
            from: font.originalUrl,
            to: relativePath,
          });
        }
        totalFontUrls += fontUrlMappings.length;

        // 2. background-image URL 매핑 생성
        const imageResources = Array.from(this.downloadedResources.values()).filter(
          (r) => r.type === 'image' && r.status === 'success'
        );

        const bgUrlMappings: Array<{ from: string; to: string }> = [];
        for (const img of imageResources) {
          const relativePath = this.getRelativePath(cssResource.localPath, img.localPath);
          bgUrlMappings.push({
            from: img.originalUrl,
            to: relativePath,
          });
        }
        totalBgUrls += bgUrlMappings.length;

        // 메타데이터에 URL 매핑 정보 저장 (백엔드에서 실제 치환 수행)
        cssResource.urlMappings = {
          fonts: fontUrlMappings,
          images: bgUrlMappings,
        };
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        this.errors.push({
          url: cssResource.originalUrl,
          error: `CSS post-processing failed: ${errorMessage}`,
        });
      }
    }

    return {
      processed: cssResources.length,
      fontUrls: totalFontUrls,
      bgUrls: totalBgUrls,
    };
  }

  /**
   * 두 경로 간의 상대 경로 계산
   */
  private getRelativePath(fromPath: string, toPath: string): string {
    // 경로를 정규화
    const fromParts = fromPath.replace(/\\/g, '/').split('/');
    const toParts = toPath.replace(/\\/g, '/').split('/');

    // fromPath의 디렉토리 부분만 사용
    fromParts.pop();

    // 공통 prefix 찾기
    let commonLength = 0;
    for (let i = 0; i < Math.min(fromParts.length, toParts.length); i++) {
      if (fromParts[i] === toParts[i]) {
        commonLength++;
      } else {
        break;
      }
    }

    // 상대 경로 생성
    const upCount = fromParts.length - commonLength;
    const relativeParts = [...Array(upCount).fill('..'), ...toParts.slice(commonLength)];

    return relativeParts.join('/');
  }

  /**
   * 전체 다운로드 실행
   */
  async download(): Promise<DownloadResult> {
    this.updateProgress({ phase: 'crawling' });

    try {
      // 메인 페이지부터 크롤링 시작
      await this.crawlPage(this.options.url, 0);

      this.updateProgress({ phase: 'processing' });

      // CSS 후처리: @font-face 및 background-image URL 변환
      const cssProcessingResult = await this.postProcessCSS();
      systemLogger.info(
        `[WebDownloader] CSS post-processing: ${cssProcessingResult.processed} files, ` +
          `${cssProcessingResult.fontUrls} font URLs, ${cssProcessingResult.bgUrls} background URLs`
      );

      // 결과 생성
      const completedAt = new Date();
      const result: DownloadResult = {
        taskId: this.taskId,
        url: this.options.url,
        saveDir: this.options.saveDir,
        success: this.errors.length === 0,
        startedAt: this.startTime,
        completedAt,
        duration: completedAt.getTime() - this.startTime.getTime(),
        pages: this.crawledPages,
        resources: Array.from(this.downloadedResources.values()),
        totalSize: Array.from(this.downloadedResources.values()).reduce(
          (sum, r) => sum + r.size,
          0
        ),
        errors: this.errors,
        cssProcessing: cssProcessingResult, // 후처리 결과 추가
      };

      this.updateProgress({ phase: 'completed', percentage: 100 });

      return result;
    } catch (error) {
      this.updateProgress({ phase: 'failed' });
      throw error;
    }
  }

  /**
   * 작업 ID 조회
   */
  getTaskId(): string {
    return this.taskId;
  }

  /**
   * 현재 진행 상황 조회
   */
  getProgress(): DownloadProgress {
    return { ...this.progress };
  }
}

/**
 * 다운로드 작업 생성 헬퍼
 */
export function createDownloadTask(options: DownloadOptions): WebsiteDownloader {
  return new WebsiteDownloader(options);
}
