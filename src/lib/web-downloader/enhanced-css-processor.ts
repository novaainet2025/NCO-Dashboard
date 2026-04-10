/**
import { Map } from 'lucide-react';

 * Enhanced CSS Processor
 * CSS 완벽 보존을 위한 강화된 처리기
 * - @import 재귀 처리
 * - Google Fonts 로컬화
 * - 모든 URL 완벽 변환
 */

import type { DownloadedResource } from './types';

import { systemLogger } from '../logger';
interface CSSImport {
  url: string;
  media?: string;
  layer?: string;
  supports?: string;
}

interface CSSUrlMapping {
  originalUrl: string;
  localPath: string;
  type: 'font' | 'image' | 'css';
}

interface ProcessedCSS {
  content: string;
  imports: CSSImport[];
  urlMappings: CSSUrlMapping[];
  externalFonts: string[]; // Google Fonts 등 외부 폰트 서비스 URL
}

/**
 * 강화된 CSS 프로세서
 */
export class EnhancedCSSProcessor {
  private downloadedResources: Map<string, DownloadedResource>;
  private baseDir: string;
  private processedCss: Set<string> = new Set();

  // 외부 폰트 CDN 패턴
  private static readonly FONT_CDN_PATTERNS = [
    /fonts\.googleapis\.com/i,
    /fonts\.gstatic\.com/i,
    /use\.typekit\.net/i,
    /use\.fontawesome\.com/i,
    /cdnjs\.cloudflare\.com.*font/i,
  ];

  constructor(downloadedResources: Map<string, DownloadedResource>, baseDir: string) {
    this.downloadedResources = downloadedResources;
    this.baseDir = baseDir;
  }

  /**
   * CSS 콘텐츠 처리
   */
  async processCSS(cssContent: string, cssFilePath: string): Promise<ProcessedCSS> {
    let processed = cssContent;
    const imports: CSSImport[] = [];
    const urlMappings: CSSUrlMapping[] = [];
    const externalFonts: string[] = [];

    // 1. @import 추출 및 처리
    processed = this.processImports(processed, cssFilePath, imports, externalFonts);

    // 2. @font-face URL 처리
    processed = this.processFontFace(processed, cssFilePath, urlMappings);

    // 3. 모든 url() 처리 (background-image, cursor, etc.)
    processed = this.processAllUrls(processed, cssFilePath, urlMappings);

    // 4. CSS 변수에서 url() 처리
    processed = this.processCssVariables(processed, cssFilePath, urlMappings);

    return {
      content: processed,
      imports,
      urlMappings,
      externalFonts,
    };
  }

  /**
   * @import 처리
   */
  private processImports(
    css: string,
    cssFilePath: string,
    imports: CSSImport[],
    externalFonts: string[]
  ): string {
    // @import 패턴들
    const patterns = [
      // @import url("path") media;
      /@import\s+url\(\s*["']?([^"')]+)["']?\s*\)([^;]*);/gi,
      // @import "path" media;
      /@import\s+["']([^"']+)["']([^;]*);/gi,
    ];

    for (const pattern of patterns) {
      css = css.replace(pattern, (match, url, rest) => {
        const trimmedUrl = url.trim();

        // 외부 폰트 CDN 체크
        if (this.isExternalFontCdn(trimmedUrl)) {
          externalFonts.push(trimmedUrl);
          // 로컬 폰트 경로로 대체 (나중에 다운로드됨)
          const localFontPath = this.generateLocalFontPath(trimmedUrl, cssFilePath);
          imports.push({
            url: trimmedUrl,
            media: rest.trim() || undefined,
          });
          return `@import url("${localFontPath}")${rest};`;
        }

        // 일반 @import - 상대 경로로 변환
        const localPath = this.resolveToLocalPath(trimmedUrl, cssFilePath);
        if (localPath) {
          imports.push({
            url: trimmedUrl,
            media: rest.trim() || undefined,
          });
          return `@import url("${localPath}")${rest};`;
        }

        return match;
      });
    }

    return css;
  }

  /**
   * @font-face 처리
   */
  private processFontFace(
    css: string,
    cssFilePath: string,
    urlMappings: CSSUrlMapping[]
  ): string {
    // @font-face 블록 찾기
    const fontFacePattern = /@font-face\s*\{([^}]+)\}/gi;

    return css.replace(fontFacePattern, (match, block) => {
      // src 속성 내 url() 처리
      const processedBlock = block.replace(
        /url\(\s*["']?([^"')]+)["']?\s*\)/gi,
        (urlMatch: string, url: string) => {
          const trimmedUrl = url.trim();

          // data URI는 그대로
          if (trimmedUrl.startsWith('data:')) {
            return urlMatch;
          }

          const localPath = this.resolveToLocalPath(trimmedUrl, cssFilePath);
          if (localPath) {
            urlMappings.push({
              originalUrl: trimmedUrl,
              localPath,
              type: 'font',
            });
            return `url("${localPath}")`;
          }

          return urlMatch;
        }
      );

      return `@font-face {${processedBlock}}`;
    });
  }

  /**
   * 모든 url() 처리 (background-image, cursor, etc.)
   */
  private processAllUrls(
    css: string,
    cssFilePath: string,
    urlMappings: CSSUrlMapping[]
  ): string {
    // @font-face 외부의 url() 처리
    // 먼저 @font-face를 임시로 마커로 대체
    const fontFaceBlocks: string[] = [];
    let tempCss = css.replace(/@font-face\s*\{[^}]+\}/gi, (match) => {
      fontFaceBlocks.push(match);
      return `__FONTFACE_${fontFaceBlocks.length - 1}__`;
    });

    // url() 처리
    tempCss = tempCss.replace(
      /url\(\s*["']?([^"')]+)["']?\s*\)/gi,
      (match, url) => {
        const trimmedUrl = url.trim();

        // data URI는 그대로
        if (trimmedUrl.startsWith('data:')) {
          return match;
        }

        // 해시만 있는 것 (SVG 필터 등)
        if (trimmedUrl.startsWith('#')) {
          return match;
        }

        const localPath = this.resolveToLocalPath(trimmedUrl, cssFilePath);
        if (localPath) {
          const type = this.guessUrlType(trimmedUrl);
          urlMappings.push({
            originalUrl: trimmedUrl,
            localPath,
            type: type === 'font' ? 'font' : 'image',
          });
          return `url("${localPath}")`;
        }

        return match;
      }
    );

    // @font-face 복원
    for (let i = 0; i < fontFaceBlocks.length; i++) {
      tempCss = tempCss.replace(`__FONTFACE_${i}__`, fontFaceBlocks[i]);
    }

    return tempCss;
  }

  /**
   * CSS 변수에서 url() 처리
   */
  private processCssVariables(
    css: string,
    cssFilePath: string,
    urlMappings: CSSUrlMapping[]
  ): string {
    // --variable: url(...) 패턴
    return css.replace(
      /(--[a-zA-Z0-9_-]+\s*:\s*)url\(\s*["']?([^"')]+)["']?\s*\)/gi,
      (match, prefix, url) => {
        const trimmedUrl = url.trim();

        if (trimmedUrl.startsWith('data:')) {
          return match;
        }

        const localPath = this.resolveToLocalPath(trimmedUrl, cssFilePath);
        if (localPath) {
          urlMappings.push({
            originalUrl: trimmedUrl,
            localPath,
            type: 'image',
          });
          return `${prefix}url("${localPath}")`;
        }

        return match;
      }
    );
  }

  /**
   * 외부 폰트 CDN 체크
   */
  private isExternalFontCdn(url: string): boolean {
    return EnhancedCSSProcessor.FONT_CDN_PATTERNS.some(pattern => pattern.test(url));
  }

  /**
   * 외부 폰트에 대한 로컬 경로 생성
   */
  private generateLocalFontPath(fontCdnUrl: string, cssFilePath: string): string {
    try {
      const urlObj = new URL(fontCdnUrl);
      const pathParts = urlObj.pathname.split('/').filter(Boolean);
      const fileName = pathParts.pop() || 'font.css';

      // fonts/external/google-fonts/... 형태로 저장
      const fontDir = urlObj.hostname.replace(/\./g, '-');
      return `./fonts/external/${fontDir}/${fileName}`;
    } catch {
      return './fonts/external/unknown-font.css';
    }
  }

  /**
   * URL을 로컬 경로로 변환
   */
  private resolveToLocalPath(url: string, cssFilePath: string): string | null {
    try {
      // 이미 다운로드된 리소스에서 찾기
      const resource = this.findDownloadedResource(url);
      if (resource) {
        return this.getRelativePath(cssFilePath, resource.localPath);
      }

      // 상대 경로는 그대로 (이미 로컬 파일일 수 있음)
      if (!url.startsWith('http://') && !url.startsWith('https://') && !url.startsWith('//')) {
        return url;
      }

      return null;
    } catch {
      return null;
    }
  }

  /**
   * 다운로드된 리소스 찾기
   */
  private findDownloadedResource(url: string): DownloadedResource | null {
    // 정확히 일치
    if (this.downloadedResources.has(url)) {
      return this.downloadedResources.get(url)!;
    }

    // URL 정규화 후 검색
    try {
      const normalizedUrl = new URL(url).href;
      if (this.downloadedResources.has(normalizedUrl)) {
        return this.downloadedResources.get(normalizedUrl)!;
      }
    } catch {
      // 무시
    }

    // 파일명으로 검색
    const fileName = url.split('/').pop()?.split('?')[0];
    if (fileName) {
      for (const [key, resource] of this.downloadedResources) {
        if (key.endsWith(fileName) || resource.localPath.endsWith(fileName)) {
          return resource;
        }
      }
    }

    return null;
  }

  /**
   * URL 타입 추측
   */
  private guessUrlType(url: string): 'font' | 'image' | 'other' {
    const lower = url.toLowerCase();
    if (/\.(woff2?|ttf|otf|eot)(\?|$)/i.test(lower)) return 'font';
    if (/\.(jpg|jpeg|png|gif|svg|webp|ico|bmp)(\?|$)/i.test(lower)) return 'image';
    return 'other';
  }

  /**
   * 상대 경로 계산
   */
  private getRelativePath(fromPath: string, toPath: string): string {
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

    return relativeParts.join('/') || '.';
  }
}

/**
 * CSS 파일 일괄 처리
 */
export async function processCSSFiles(
  cssResources: Array<{ resource: DownloadedResource; content: string }>,
  allResources: Map<string, DownloadedResource>,
  baseDir: string
): Promise<Map<string, ProcessedCSS>> {
  const processor = new EnhancedCSSProcessor(allResources, baseDir);
  const results = new Map<string, ProcessedCSS>();

  for (const { resource, content } of cssResources) {
    if (resource.status !== 'success' || !content) {
      continue;
    }

    try {
      const processed = await processor.processCSS(
        content,
        resource.localPath
      );
      results.set(resource.originalUrl, processed);
    } catch (error) {
      systemLogger.error(`CSS processing failed for ${resource.originalUrl}:`, error);
    }
  }

  return results;
}

/**
 * Google Fonts CSS 다운로드 및 로컬화
 */
export async function localizeGoogleFonts(
  googleFontsUrl: string,
  saveDir: string
): Promise<{
  css: string;
  fonts: Array<{ url: string; localPath: string }>;
}> {
  try {
    // CSS 다운로드 (woff2 형식 요청)
    const response = await fetch(googleFontsUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      }
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch Google Fonts: ${response.status}`);
    }

    let css = await response.text();
    const fonts: Array<{ url: string; localPath: string }> = [];

    // 폰트 URL 추출 및 로컬 경로로 변환
    css = css.replace(
      /url\(([^)]+)\)/gi,
      (match, url) => {
        const fontUrl = url.replace(/["']/g, '').trim();

        if (fontUrl.includes('fonts.gstatic.com')) {
          // 로컬 경로 생성
          const urlObj = new URL(fontUrl);
          const pathParts = urlObj.pathname.split('/');
          const fileName = pathParts.pop() || 'font.woff2';
          const localPath = `fonts/google/${fileName}`;

          fonts.push({
            url: fontUrl,
            localPath: `${saveDir}/${localPath}`,
          });

          return `url("./${localPath}")`;
        }

        return match;
      }
    );

    return { css, fonts };
  } catch (error) {
    systemLogger.error('Google Fonts localization failed:', error);
    return { css: '', fonts: [] };
  }
}
