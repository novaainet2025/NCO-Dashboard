/**
 * Comprehensive Link Rewriter
 * 모든 URL을 완벽하게 로컬 경로로 변환
 * - HTML 속성 URL
 * - CSS URL
 * - JavaScript 문자열 URL
 * - JSON 내부 URL
 * - data-* 속성 URL
 */

import type { DownloadedResource } from './types';

interface RewriteResult {
  content: string;
  rewrittenCount: number;
  failedUrls: string[];
}

interface UrlMapping {
  originalUrl: string;
  localPath: string;
}

/**
 * 종합 링크 재작성기
 */
export class ComprehensiveLinkRewriter {
  private urlMappings: Map<string, string> = new Map();
  private baseDomain: string;
  private baseUrl: string;
  private saveDir: string;
  private failedUrls: Set<string> = new Set();

  // 알려진 CDN 도메인
  private static readonly CDN_DOMAINS = [
    'framerusercontent.com',
    'uploads-ssl.webflow.com',
    'assets.website-files.com',
    'cdn.prod.website-files.com', // Webflow production CDN
    'cdn.jsdelivr.net',
    'cdnjs.cloudflare.com',
    'unpkg.com',
    'fonts.googleapis.com',
    'fonts.gstatic.com',
    'images.unsplash.com',
    'res.cloudinary.com',
    'amazonaws.com',
    'googleusercontent.com',
    'website-files.com', // Generic Webflow
  ];

  constructor(
    downloadedResources: Map<string, DownloadedResource>,
    baseUrl: string,
    saveDir: string
  ) {
    this.baseUrl = baseUrl;
    this.saveDir = saveDir;

    try {
      this.baseDomain = new URL(baseUrl).hostname;
    } catch {
      this.baseDomain = '';
    }

    // URL 매핑 생성
    for (const [url, resource] of downloadedResources) {
      if (resource.status === 'success') {
        this.urlMappings.set(url, resource.localPath);
      }
    }
  }

  /**
   * HTML 파일 재작성
   */
  rewriteHtml(html: string, htmlFilePath: string): RewriteResult {
    let rewritten = html;
    let rewrittenCount = 0;

    // 1. 표준 속성 URL 재작성
    rewritten = this.rewriteStandardAttributes(rewritten, htmlFilePath, () => rewrittenCount++);

    // 2. data-* 속성 URL 재작성
    rewritten = this.rewriteDataAttributes(rewritten, htmlFilePath, () => rewrittenCount++);

    // 3. srcset 재작성
    rewritten = this.rewriteSrcset(rewritten, htmlFilePath, () => rewrittenCount++);

    // 4. 인라인 스타일 URL 재작성
    rewritten = this.rewriteInlineStyles(rewritten, htmlFilePath, () => rewrittenCount++);

    // 5. 스크립트 태그 내부 URL 재작성
    rewritten = this.rewriteScriptUrls(rewritten, htmlFilePath, () => rewrittenCount++);

    // 6. JSON-LD 내부 URL 재작성
    rewritten = this.rewriteJsonLdUrls(rewritten, htmlFilePath, () => rewrittenCount++);

    // 7. 내부 링크 재작성 (같은 도메인)
    rewritten = this.rewriteInternalLinks(rewritten, htmlFilePath, () => rewrittenCount++);

    return {
      content: rewritten,
      rewrittenCount,
      failedUrls: Array.from(this.failedUrls),
    };
  }

  /**
   * 표준 HTML 속성 URL 재작성
   */
  private rewriteStandardAttributes(
    html: string,
    htmlFilePath: string,
    onRewrite: () => void
  ): string {
    // URL을 포함하는 표준 속성들
    const urlAttributes = [
      'src', 'href', 'poster', 'action', 'formaction',
      'cite', 'data', 'manifest', 'icon', 'codebase'
    ];

    for (const attr of urlAttributes) {
      const pattern = new RegExp(`(${attr})=["']([^"']+)["']`, 'gi');

      html = html.replace(pattern, (match, attrName, url) => {
        const rewrittenUrl = this.rewriteUrl(url, htmlFilePath);
        if (rewrittenUrl && rewrittenUrl !== url) {
          onRewrite();
          return `${attrName}="${rewrittenUrl}"`;
        }
        return match;
      });
    }

    return html;
  }

  /**
   * data-* 속성 URL 재작성
   */
  private rewriteDataAttributes(
    html: string,
    htmlFilePath: string,
    onRewrite: () => void
  ): string {
    // data- 속성 중 URL을 포함할 가능성이 높은 것들
    const dataUrlPatterns = [
      'data-src', 'data-srcset', 'data-lazy-src', 'data-lazy-srcset',
      'data-original', 'data-thumb', 'data-image', 'data-bg', 'data-background',
      'data-href', 'data-url', 'data-poster', 'data-video-src',
      'data-fallback', 'data-high-res', 'data-low-res'
    ];

    for (const attr of dataUrlPatterns) {
      const pattern = new RegExp(`(${attr})=["']([^"']+)["']`, 'gi');

      html = html.replace(pattern, (match, attrName, url) => {
        // srcset 형식인지 확인
        if (attrName.toLowerCase().includes('srcset')) {
          const rewrittenSrcset = this.rewriteSrcsetValue(url, htmlFilePath, onRewrite);
          if (rewrittenSrcset !== url) {
            return `${attrName}="${rewrittenSrcset}"`;
          }
        } else {
          const rewrittenUrl = this.rewriteUrl(url, htmlFilePath);
          if (rewrittenUrl && rewrittenUrl !== url) {
            onRewrite();
            return `${attrName}="${rewrittenUrl}"`;
          }
        }
        return match;
      });
    }

    // Webflow data-video-urls (comma-separated mp4,webm URLs)
    html = html.replace(
      /data-video-urls=["']([^"']+)["']/gi,
      (match, urlList) => {
        const urls = urlList.split(',');
        const rewrittenUrls = urls.map((url: string) => {
          const trimmedUrl = url.trim();
          const rewrittenUrl = this.rewriteUrl(trimmedUrl, htmlFilePath);
          if (rewrittenUrl && rewrittenUrl !== trimmedUrl) {
            onRewrite();
            return rewrittenUrl;
          }
          return trimmedUrl;
        });
        return `data-video-urls="${rewrittenUrls.join(',')}"`;
      }
    );

    return html;
  }

  /**
   * srcset 재작성
   */
  private rewriteSrcset(
    html: string,
    htmlFilePath: string,
    onRewrite: () => void
  ): string {
    const srcsetPattern = /(srcset)=["']([^"']+)["']/gi;

    return html.replace(srcsetPattern, (match, attrName, srcset) => {
      const rewrittenSrcset = this.rewriteSrcsetValue(srcset, htmlFilePath, onRewrite);
      if (rewrittenSrcset !== srcset) {
        return `${attrName}="${rewrittenSrcset}"`;
      }
      return match;
    });
  }

  /**
   * srcset 값 재작성
   */
  private rewriteSrcsetValue(
    srcset: string,
    htmlFilePath: string,
    onRewrite: () => void
  ): string {
    const entries = srcset.split(',');
    const rewrittenEntries: string[] = [];

    for (const entry of entries) {
      const parts = entry.trim().split(/\s+/);
      if (parts.length >= 1) {
        const url = parts[0];
        const descriptor = parts.slice(1).join(' ');

        const rewrittenUrl = this.rewriteUrl(url, htmlFilePath);
        if (rewrittenUrl && rewrittenUrl !== url) {
          onRewrite();
          rewrittenEntries.push(
            descriptor ? `${rewrittenUrl} ${descriptor}` : rewrittenUrl
          );
        } else {
          rewrittenEntries.push(entry.trim());
        }
      } else {
        rewrittenEntries.push(entry.trim());
      }
    }

    return rewrittenEntries.join(', ');
  }

  /**
   * 인라인 스타일 URL 재작성
   */
  private rewriteInlineStyles(
    html: string,
    htmlFilePath: string,
    onRewrite: () => void
  ): string {
    // style 속성 내 url() 재작성
    let result = html.replace(
      /style=["']([^"']*url\([^)]+\)[^"']*)["']/gi,
      (match, styleContent) => {
        const rewrittenStyle = styleContent.replace(
          /url\(\s*["']?([^"')]+)["']?\s*\)/gi,
          (urlMatch: string, url: string) => {
            if (url.startsWith('data:')) return urlMatch;

            const rewrittenUrl = this.rewriteUrl(url, htmlFilePath);
            if (rewrittenUrl && rewrittenUrl !== url) {
              onRewrite();
              return `url("${rewrittenUrl}")`;
            }
            return urlMatch;
          }
        );

        return `style="${rewrittenStyle}"`;
      }
    );

    // HTML 엔티티 &quot;를 사용하는 url() 처리 (Webflow 등)
    result = result.replace(
      /style=["']([^"']*url\(&quot;[^&]+&quot;\)[^"']*)["']/gi,
      (match, styleContent) => {
        const rewrittenStyle = styleContent.replace(
          /url\(&quot;([^&]+)&quot;\)/gi,
          (urlMatch: string, url: string) => {
            if (url.startsWith('data:')) return urlMatch;

            const rewrittenUrl = this.rewriteUrl(url, htmlFilePath);
            if (rewrittenUrl && rewrittenUrl !== url) {
              onRewrite();
              return `url("${rewrittenUrl}")`;
            }
            return urlMatch;
          }
        );

        return `style="${rewrittenStyle}"`;
      }
    );

    return result;
  }

  /**
   * 스크립트 태그 내부 URL 재작성
   */
  private rewriteScriptUrls(
    html: string,
    htmlFilePath: string,
    onRewrite: () => void
  ): string {
    // 인라인 스크립트에서 URL 패턴 찾기
    return html.replace(
      /<script[^>]*>([\s\S]*?)<\/script>/gi,
      (match, scriptContent) => {
        // JSON 객체 또는 문자열에서 URL 패턴 찾기
        let rewrittenScript = scriptContent;

        // "url": "https://..." 패턴
        rewrittenScript = rewrittenScript.replace(
          /["']([^"']*(?:src|url|href|image|poster|background)[^"']*)["']\s*:\s*["'](https?:\/\/[^"']+)["']/gi,
          (urlMatch: string, key: string, url: string) => {
            const rewrittenUrl = this.rewriteUrl(url, htmlFilePath);
            if (rewrittenUrl && rewrittenUrl !== url) {
              onRewrite();
              return `"${key}": "${rewrittenUrl}"`;
            }
            return urlMatch;
          }
        );

        return match.replace(scriptContent, rewrittenScript);
      }
    );
  }

  /**
   * JSON-LD 내부 URL 재작성
   */
  private rewriteJsonLdUrls(
    html: string,
    htmlFilePath: string,
    onRewrite: () => void
  ): string {
    return html.replace(
      /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
      (match, jsonContent) => {
        try {
          // URL 패턴 찾기 (JSON 파싱 없이)
          let rewrittenJson = jsonContent;

          // "image": "url" 또는 "logo": "url" 패턴
          rewrittenJson = rewrittenJson.replace(
            /"(image|logo|url|thumbnailUrl|contentUrl)":\s*"(https?:\/\/[^"]+)"/gi,
            (urlMatch: string, key: string, url: string) => {
              const rewrittenUrl = this.rewriteUrl(url, htmlFilePath);
              if (rewrittenUrl && rewrittenUrl !== url) {
                onRewrite();
                return `"${key}": "${rewrittenUrl}"`;
              }
              return urlMatch;
            }
          );

          return match.replace(jsonContent, rewrittenJson);
        } catch {
          return match;
        }
      }
    );
  }

  /**
   * 내부 링크 재작성
   */
  private rewriteInternalLinks(
    html: string,
    htmlFilePath: string,
    onRewrite: () => void
  ): string {
    // 같은 도메인 링크를 로컬 경로로 변환
    const domainPattern = new RegExp(
      `href=["'](https?://${this.escapeRegex(this.baseDomain)}[^"']*)["']`,
      'gi'
    );

    return html.replace(domainPattern, (match, url) => {
      try {
        const urlObj = new URL(url);
        let localPath = urlObj.pathname;

        // 경로가 /로 끝나면 index.html 추가
        if (localPath.endsWith('/')) {
          localPath += 'index.html';
        }

        // 확장자가 없으면 /index.html 추가
        if (!localPath.match(/\.[a-z0-9]+$/i)) {
          localPath += '/index.html';
        }

        // 상대 경로 계산
        const relativePath = this.getRelativePath(htmlFilePath, this.saveDir + localPath);
        onRewrite();
        return `href="${relativePath}"`;
      } catch {
        return match;
      }
    });
  }

  /**
   * URL 재작성 (핵심 메서드)
   */
  private rewriteUrl(url: string, fromFilePath: string): string | null {
    // 데이터 URL, javascript: 등은 무시
    if (url.startsWith('data:') ||
        url.startsWith('javascript:') ||
        url.startsWith('mailto:') ||
        url.startsWith('tel:') ||
        url.startsWith('#')) {
      return null;
    }

    try {
      // 프로토콜 상대 URL (//example.com/path) 처리
      let normalizedUrl = url;
      if (url.startsWith('//')) {
        // 기본 URL의 프로토콜 사용
        const baseProtocol = this.baseUrl.startsWith('https') ? 'https:' : 'http:';
        normalizedUrl = baseProtocol + url;
      }

      // 절대 URL로 변환
      const absoluteUrl = new URL(normalizedUrl, this.baseUrl).href;

      // 다운로드된 리소스에서 찾기
      if (this.urlMappings.has(absoluteUrl)) {
        const localPath = this.urlMappings.get(absoluteUrl)!;
        return this.getRelativePath(fromFilePath, localPath);
      }

      // URL 변형으로 다시 시도
      const urlWithoutQuery = absoluteUrl.split('?')[0];
      if (this.urlMappings.has(urlWithoutQuery)) {
        const localPath = this.urlMappings.get(urlWithoutQuery)!;
        return this.getRelativePath(fromFilePath, localPath);
      }

      // 파일명으로 검색
      const fileName = url.split('/').pop()?.split('?')[0];
      if (fileName) {
        for (const [mappedUrl, localPath] of this.urlMappings) {
          if (mappedUrl.endsWith(fileName)) {
            return this.getRelativePath(fromFilePath, localPath);
          }
        }
      }

      // CDN URL인 경우 external 폴더에 있을 수 있음
      if (this.isCdnUrl(absoluteUrl)) {
        const cdnPath = this.getCdnLocalPath(absoluteUrl);
        if (cdnPath) {
          // 상대 경로 반환
          return this.getRelativePath(fromFilePath, cdnPath);
        }
      }

      // 실패한 URL 기록
      this.failedUrls.add(url);
      return null;
    } catch {
      this.failedUrls.add(url);
      return null;
    }
  }

  /**
   * CDN URL 체크
   */
  private isCdnUrl(url: string): boolean {
    try {
      const hostname = new URL(url).hostname;
      return ComprehensiveLinkRewriter.CDN_DOMAINS.some(domain =>
        hostname.includes(domain)
      );
    } catch {
      return false;
    }
  }

  /**
   * CDN URL의 로컬 경로 추측
   */
  private getCdnLocalPath(cdnUrl: string): string | null {
    try {
      const urlObj = new URL(cdnUrl);
      const hostDir = urlObj.hostname.replace(/\./g, '_');
      const pathname = urlObj.pathname;

      // external/{hostname}/{path} 형태
      return `${this.saveDir}/external/${hostDir}${pathname}`;
    } catch {
      return null;
    }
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

    const result = relativeParts.join('/');
    return result.startsWith('.') ? result : './' + result;
  }

  /**
   * 정규식 이스케이프
   */
  private escapeRegex(str: string): string {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  /**
   * URL 매핑 추가
   */
  addUrlMapping(originalUrl: string, localPath: string): void {
    this.urlMappings.set(originalUrl, localPath);
  }

  /**
   * URL 매핑 조회
   */
  getUrlMapping(url: string): string | undefined {
    return this.urlMappings.get(url);
  }
}

/**
 * HTML 파일 일괄 재작성
 */
export function rewriteAllHtmlFiles(
  htmlFiles: Array<{ path: string; content: string }>,
  downloadedResources: Map<string, DownloadedResource>,
  baseUrl: string,
  saveDir: string
): Map<string, RewriteResult> {
  const rewriter = new ComprehensiveLinkRewriter(downloadedResources, baseUrl, saveDir);
  const results = new Map<string, RewriteResult>();

  for (const file of htmlFiles) {
    const result = rewriter.rewriteHtml(file.content, file.path);
    results.set(file.path, result);
  }

  return results;
}
