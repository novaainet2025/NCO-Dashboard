/**
import { Twitter, Video } from 'lucide-react';

 * Enhanced Resource Extractor
 * 이미지, CSS, 링크 등 모든 리소스를 100% 추출하기 위한 강화된 추출기
 */

import type { ResourceType } from './types';

export interface ExtractedResource {
  url: string;
  type: ResourceType;
  source: string; // 추출 소스 (img-src, data-src, srcset, css-bg, etc.)
  context?: string; // 추가 컨텍스트 정보
}

interface ExtractionResult {
  resources: ExtractedResource[];
  stats: {
    images: number;
    css: number;
    js: number;
    fonts: number;
    videos: number;
    links: number;
  };
}

/**
 * 강화된 리소스 추출기
 * - Lazy loading 이미지 완벽 감지
 * - Picture/source 요소 처리
 * - CSS background-image 완벽 추출
 * - SVG 내부 리소스 추출
 * - data-* 속성 URL 추출
 */
export class EnhancedResourceExtractor {
  private baseUrl: string;
  private baseDomain: string;
  private resources: Map<string, ExtractedResource> = new Map();

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
    try {
      this.baseDomain = new URL(baseUrl).hostname;
    } catch {
      this.baseDomain = '';
    }
  }

  /**
   * HTML에서 모든 리소스 추출
   */
  extract(html: string): ExtractionResult {
    this.resources.clear();

    // 1. 이미지 추출 (모든 가능한 소스)
    this.extractImages(html);

    // 2. CSS 파일 추출
    this.extractStylesheets(html);

    // 3. JavaScript 파일 추출
    this.extractScripts(html);

    // 4. 비디오/오디오 추출
    this.extractMedia(html);

    // 5. 링크 추출 (크롤링용)
    this.extractLinks(html);

    // 6. 인라인 스타일에서 URL 추출
    this.extractInlineStyleUrls(html);

    // 7. Noscript 내부 리소스 추출
    this.extractNoscriptResources(html);

    // 8. SVG 내부 리소스 추출
    this.extractSvgResources(html);

    // 9. Meta 태그 이미지 추출 (og:image, twitter:image 등)
    this.extractMetaImages(html);

    // 10. JSON-LD 내부 이미지 추출
    this.extractJsonLdImages(html);

    // 통계 계산
    const resources = Array.from(this.resources.values());
    const stats = {
      images: resources.filter(r => r.type === 'image').length,
      css: resources.filter(r => r.type === 'css').length,
      js: resources.filter(r => r.type === 'js').length,
      fonts: resources.filter(r => r.type === 'font').length,
      videos: resources.filter(r => r.type === 'video').length,
      links: resources.filter(r => r.type === 'html').length,
    };

    return { resources, stats };
  }

  /**
   * 이미지 추출 - 모든 가능한 소스에서
   */
  private extractImages(html: string): void {
    // 1. 기본 img src
    this.matchPattern(
      html,
      /<img[^>]+src=["']([^"']+)["'][^>]*>/gi,
      'image',
      'img-src'
    );

    // 2. img srcset - 각 이미지 개별 추출
    const srcsetPattern = /<img[^>]+srcset=["']([^"']+)["'][^>]*>/gi;
    let match;
    while ((match = srcsetPattern.exec(html)) !== null) {
      this.parseSrcset(match[1], 'img-srcset');
    }

    // 3. picture > source srcset
    const pictureSourcePattern = /<source[^>]+srcset=["']([^"']+)["'][^>]*>/gi;
    while ((match = pictureSourcePattern.exec(html)) !== null) {
      this.parseSrcset(match[1], 'picture-source');
    }

    // 4. Lazy loading 속성들
    const lazyPatterns = [
      { regex: /<img[^>]+data-src=["']([^"']+)["'][^>]*>/gi, source: 'data-src' },
      { regex: /<img[^>]+data-lazy-src=["']([^"']+)["'][^>]*>/gi, source: 'data-lazy-src' },
      { regex: /<img[^>]+data-srcset=["']([^"']+)["'][^>]*>/gi, source: 'data-srcset' },
      { regex: /<img[^>]+data-lazy-srcset=["']([^"']+)["'][^>]*>/gi, source: 'data-lazy-srcset' },
      { regex: /<img[^>]+data-original=["']([^"']+)["'][^>]*>/gi, source: 'data-original' },
      { regex: /<img[^>]+loading=["']lazy["'][^>]+src=["']([^"']+)["'][^>]*>/gi, source: 'lazy-src' },
    ];

    for (const { regex, source } of lazyPatterns) {
      while ((match = regex.exec(html)) !== null) {
        if (source.includes('srcset')) {
          this.parseSrcset(match[1], source);
        } else {
          this.addResource(match[1], 'image', source);
        }
      }
    }

    // 5. Background image in inline style
    this.matchPattern(
      html,
      /style=["'][^"']*background(?:-image)?:\s*url\(["']?([^"')]+)["']?\)[^"']*["']/gi,
      'image',
      'inline-bg'
    );

    // 5b. Background image with HTML entities (&quot;)
    // Webflow/many CMS use &quot; for quotes in style attributes
    const htmlEntityBgPattern = /style=["'][^"']*background(?:-image)?:\s*url\(&quot;([^&]+)&quot;\)[^"']*["']/gi;
    let bgMatch;
    while ((bgMatch = htmlEntityBgPattern.exec(html)) !== null) {
      this.addResource(bgMatch[1], 'image', 'inline-bg-entity');
    }

    // 5c. Background image with &#34; entity (alternate HTML entity for ")
    const numericEntityBgPattern = /style=["'][^"']*background(?:-image)?:\s*url\(&#34;([^&]+)&#34;\)[^"']*["']/gi;
    while ((bgMatch = numericEntityBgPattern.exec(html)) !== null) {
      this.addResource(bgMatch[1], 'image', 'inline-bg-entity');
    }

    // 6. Video poster
    this.matchPattern(
      html,
      /<video[^>]+poster=["']([^"']+)["'][^>]*>/gi,
      'image',
      'video-poster'
    );

    // 7. Input type="image"
    this.matchPattern(
      html,
      /<input[^>]+type=["']image["'][^>]+src=["']([^"']+)["'][^>]*>/gi,
      'image',
      'input-image'
    );

    // 8. Favicons and apple-touch-icons
    this.matchPattern(
      html,
      /<link[^>]+rel=["'](?:icon|shortcut icon|apple-touch-icon)[^"']*["'][^>]+href=["']([^"']+)["'][^>]*>/gi,
      'image',
      'favicon'
    );

    // 9. object/embed 태그
    this.matchPattern(
      html,
      /<(?:object|embed)[^>]+(?:data|src)=["']([^"']+\.(?:svg|png|jpg|jpeg|gif|webp))["'][^>]*>/gi,
      'image',
      'object-embed'
    );
  }

  /**
   * srcset 파싱 - 각 이미지 URL 개별 추출
   */
  private parseSrcset(srcset: string, source: string): void {
    // srcset 형식: "url1 1x, url2 2x" 또는 "url1 480w, url2 800w"
    const entries = srcset.split(',');
    for (const entry of entries) {
      const parts = entry.trim().split(/\s+/);
      if (parts.length > 0 && parts[0]) {
        this.addResource(parts[0], 'image', source);
      }
    }
  }

  /**
   * CSS 스타일시트 추출
   */
  private extractStylesheets(html: string): void {
    // 외부 CSS
    this.matchPattern(
      html,
      /<link[^>]+rel=["']stylesheet["'][^>]+href=["']([^"']+)["'][^>]*>/gi,
      'css',
      'link-stylesheet'
    );

    // href가 먼저 나오는 경우
    this.matchPattern(
      html,
      /<link[^>]+href=["']([^"']+\.css[^"']*)["'][^>]*>/gi,
      'css',
      'link-css'
    );

    // @import in style 태그
    const styleContent = html.match(/<style[^>]*>([\s\S]*?)<\/style>/gi);
    if (styleContent) {
      for (const style of styleContent) {
        this.extractCssImports(style);
      }
    }
  }

  /**
   * CSS @import 추출
   */
  private extractCssImports(css: string): void {
    const importPattern = /@import\s+(?:url\()?["']?([^"')]+)["']?\)?[^;]*;/gi;
    let match;
    while ((match = importPattern.exec(css)) !== null) {
      this.addResource(match[1], 'css', '@import');
    }
  }

  /**
   * JavaScript 파일 추출
   */
  private extractScripts(html: string): void {
    this.matchPattern(
      html,
      /<script[^>]+src=["']([^"']+)["'][^>]*>/gi,
      'js',
      'script-src'
    );

    // 모듈 스크립트
    this.matchPattern(
      html,
      /<script[^>]+type=["']module["'][^>]+src=["']([^"']+)["'][^>]*>/gi,
      'js',
      'module-script'
    );
  }

  /**
   * 비디오/오디오 추출
   */
  private extractMedia(html: string): void {
    // Video
    this.matchPattern(
      html,
      /<video[^>]+src=["']([^"']+)["'][^>]*>/gi,
      'video',
      'video-src'
    );

    // Audio
    this.matchPattern(
      html,
      /<audio[^>]+src=["']([^"']+)["'][^>]*>/gi,
      'audio',
      'audio-src'
    );

    // Source 태그
    this.matchPattern(
      html,
      /<source[^>]+src=["']([^"']+)["'][^>]+type=["']video\/[^"']+["'][^>]*>/gi,
      'video',
      'source-video'
    );

    this.matchPattern(
      html,
      /<source[^>]+src=["']([^"']+)["'][^>]+type=["']audio\/[^"']+["'][^>]*>/gi,
      'audio',
      'source-audio'
    );

    // Webflow data-video-urls attribute (comma-separated mp4,webm)
    const videoUrlsPattern = /data-video-urls=["']([^"']+)["']/gi;
    let videoMatch;
    while ((videoMatch = videoUrlsPattern.exec(html)) !== null) {
      const urls = videoMatch[1].split(',');
      for (const url of urls) {
        const trimmedUrl = url.trim();
        if (trimmedUrl) {
          this.addResource(trimmedUrl, 'video', 'data-video-urls');
        }
      }
    }

    // Generic data-src for video elements
    this.matchPattern(
      html,
      /<video[^>]+data-src=["']([^"']+)["'][^>]*>/gi,
      'video',
      'video-data-src'
    );
  }

  /**
   * 링크 추출 (크롤링용)
   */
  private extractLinks(html: string): void {
    const linkPattern = /<a[^>]+href=["']([^"'#]+)["'][^>]*>/gi;
    let match;
    while ((match = linkPattern.exec(html)) !== null) {
      const url = match[1];
      // 자바스크립트, 메일, 전화번호 제외
      if (!url.startsWith('javascript:') &&
          !url.startsWith('mailto:') &&
          !url.startsWith('tel:')) {
        this.addResource(url, 'html', 'a-href');
      }
    }
  }

  /**
   * 인라인 스타일에서 URL 추출
   */
  private extractInlineStyleUrls(html: string): void {
    // style 태그 내용
    const stylePattern = /<style[^>]*>([\s\S]*?)<\/style>/gi;
    let match;
    while ((match = stylePattern.exec(html)) !== null) {
      this.extractUrlsFromCss(match[1], 'style-tag');
    }
  }

  /**
   * CSS에서 URL 추출
   */
  extractUrlsFromCss(css: string, source: string): void {
    // 모든 url() 패턴
    const urlPattern = /url\(\s*["']?([^"')]+)["']?\s*\)/gi;
    let match;
    while ((match = urlPattern.exec(css)) !== null) {
      const url = match[1];
      // data URI 제외
      if (!url.startsWith('data:')) {
        const type = this.guessResourceType(url);
        this.addResource(url, type, source);
      }
    }
  }

  /**
   * iframe 내부 리소스 추출 (src 속성만)
   */
  private extractIframeResources(html: string): void {
    this.matchPattern(
      html,
      /<iframe[^>]+src=["']([^"']+)["'][^>]*>/gi,
      'html',
      'iframe-src'
    );
  }

  /**
   * base 태그 추출 (상대 경로 기준)
   */
  extractBaseHref(html: string): string | null {
    const baseMatch = html.match(/<base[^>]+href=["']([^"']+)["'][^>]*>/i);
    return baseMatch ? baseMatch[1] : null;
  }

  /**
   * noscript 내부 리소스 추출
   */
  private extractNoscriptResources(html: string): void {
    const noscriptPattern = /<noscript[^>]*>([\s\S]*?)<\/noscript>/gi;
    let match;
    while ((match = noscriptPattern.exec(html)) !== null) {
      const noscriptContent = match[1];
      // 이미지 추출
      this.matchPattern(
        noscriptContent,
        /<img[^>]+src=["']([^"']+)["'][^>]*>/gi,
        'image',
        'noscript-img'
      );
    }
  }

  /**
   * SVG 내부 리소스 추출
   */
  private extractSvgResources(html: string): void {
    // SVG use href
    this.matchPattern(
      html,
      /<use[^>]+(?:href|xlink:href)=["']([^"'#]+(?:#[^"']+)?)["'][^>]*>/gi,
      'image',
      'svg-use'
    );

    // SVG image href
    this.matchPattern(
      html,
      /<image[^>]+(?:href|xlink:href)=["']([^"']+)["'][^>]*>/gi,
      'image',
      'svg-image'
    );
  }

  /**
   * Meta 태그 이미지 추출
   */
  private extractMetaImages(html: string): void {
    // Open Graph images
    this.matchPattern(
      html,
      /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["'][^>]*>/gi,
      'image',
      'og:image'
    );

    // Twitter images
    this.matchPattern(
      html,
      /<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["'][^>]*>/gi,
      'image',
      'twitter:image'
    );

    // 순서가 바뀐 경우
    this.matchPattern(
      html,
      /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["'][^>]*>/gi,
      'image',
      'og:image'
    );
  }

  /**
   * JSON-LD 내부 이미지 추출
   */
  private extractJsonLdImages(html: string): void {
    const jsonLdPattern = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
    let match;
    while ((match = jsonLdPattern.exec(html)) !== null) {
      try {
        const jsonContent = match[1];
        // JSON 내부의 이미지 URL 패턴 매칭
        const imagePattern = /"(?:image|logo|thumbnail|url)":\s*"(https?:\/\/[^"]+\.(?:jpg|jpeg|png|gif|webp|svg))"/gi;
        let imgMatch;
        while ((imgMatch = imagePattern.exec(jsonContent)) !== null) {
          this.addResource(imgMatch[1], 'image', 'json-ld');
        }
      } catch {
        // JSON 파싱 실패 무시
      }
    }
  }

  /**
   * 패턴 매칭 헬퍼
   */
  private matchPattern(
    content: string,
    pattern: RegExp,
    type: ResourceType,
    source: string
  ): void {
    let match;
    while ((match = pattern.exec(content)) !== null) {
      const url = match[1];
      if (url) {
        this.addResource(url, type, source);
      }
    }
  }

  /**
   * URL에서 리소스 타입 추측
   */
  private guessResourceType(url: string): ResourceType {
    const lower = url.toLowerCase();
    if (/\.(jpg|jpeg|png|gif|svg|webp|ico|bmp|tiff?)$/i.test(lower)) return 'image';
    if (/\.(woff2?|ttf|otf|eot)$/i.test(lower)) return 'font';
    if (/\.css$/i.test(lower)) return 'css';
    if (/\.m?js$/i.test(lower)) return 'js';
    if (/\.(mp4|webm|ogg|avi|mov)$/i.test(lower)) return 'video';
    if (/\.(mp3|wav|aac|flac)$/i.test(lower)) return 'audio';
    return 'other';
  }

  /**
   * 리소스 추가 (중복 제거)
   */
  private addResource(url: string, type: ResourceType, source: string): void {
    // URL 정규화
    const normalizedUrl = this.normalizeUrl(url);
    if (!normalizedUrl) return;

    // 중복 체크
    if (!this.resources.has(normalizedUrl)) {
      this.resources.set(normalizedUrl, {
        url: normalizedUrl,
        type,
        source,
      });
    }
  }

  /**
   * URL 정규화
   */
  private normalizeUrl(url: string): string | null {
    try {
      // 데이터 URL, javascript: 등 무시
      if (url.startsWith('data:') ||
          url.startsWith('javascript:') ||
          url.startsWith('mailto:') ||
          url.startsWith('tel:') ||
          url.startsWith('#')) {
        return null;
      }

      // 프로토콜 상대 URL (//example.com) 명시적 처리
      let normalizedUrl = url;
      if (url.startsWith('//')) {
        const baseProtocol = this.baseUrl.startsWith('https') ? 'https:' : 'http:';
        normalizedUrl = baseProtocol + url;
      }

      // 절대 URL 생성
      const absoluteUrl = new URL(normalizedUrl, this.baseUrl);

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
  isExternalResource(url: string): boolean {
    try {
      const urlObj = new URL(url);
      return urlObj.hostname !== this.baseDomain;
    } catch {
      return false;
    }
  }
}

/**
 * CSS 콘텐츠에서 모든 URL 추출 (Google Fonts, @import 포함)
 */
export function extractCssUrls(css: string, baseUrl: string): ExtractedResource[] {
  const extractor = new EnhancedResourceExtractor(baseUrl);
  extractor.extractUrlsFromCss(css, 'css-content');

  // @import 추출
  const importPattern = /@import\s+(?:url\()?["']?([^"');\s]+)["']?\)?[^;]*;/gi;
  let match;
  const resources: ExtractedResource[] = [];

  while ((match = importPattern.exec(css)) !== null) {
    try {
      const url = new URL(match[1], baseUrl).href;
      resources.push({ url, type: 'css', source: '@import' });
    } catch {
      // 무시
    }
  }

  return resources;
}

/**
 * Google Fonts URL 파싱 및 폰트 파일 URL 추출
 */
export async function parseGoogleFontsUrl(googleFontsUrl: string): Promise<string[]> {
  try {
    // Google Fonts CSS 가져오기
    const response = await fetch(googleFontsUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });

    if (!response.ok) return [];

    const css = await response.text();

    // 폰트 파일 URL 추출
    const fontUrls: string[] = [];
    const urlPattern = /url\(([^)]+)\)/gi;
    let match;

    while ((match = urlPattern.exec(css)) !== null) {
      const url = match[1].replace(/["']/g, '');
      if (url.includes('fonts.gstatic.com') || url.endsWith('.woff2') || url.endsWith('.woff')) {
        fontUrls.push(url);
      }
    }

    return fontUrls;
  } catch {
    return [];
  }
}
