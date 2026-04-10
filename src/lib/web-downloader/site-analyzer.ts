/**
import { Framer } from 'lucide-react';

 * Site Analyzer - 사이트 타입 감지 및 최적 설정 추천
 * Python unified_website_analyzer.py 로직 이식
 *
 * 지원 사이트:
 * - Framer (framer.com, framer.website)
 * - Webflow (webflow.io, webflow.com)
 * - WordPress (wp-content, wp-includes)
 * - Wix (wix.com, wixsite.com)
 * - Squarespace
 * - Shopify
 * - Custom (기타)
 */

/** 사이트 타입 */
export type SiteType =
  | 'framer'
  | 'webflow'
  | 'wordpress'
  | 'wix'
  | 'squarespace'
  | 'shopify'
  | 'ghost'
  | 'nextjs'
  | 'gatsby'
  | 'nuxt'
  | 'custom';

/** 사이트 특성 */
export interface SiteFeatures {
  /** 동적 애니메이션 사용 (Framer Motion, GSAP 등) */
  hasDynamicAnimations: boolean;
  /** 레이지 로딩 사용 */
  hasLazyLoading: boolean;
  /** 서버사이드 라우팅 (PHP, ASP 등) */
  hasServerSideRouting: boolean;
  /** SPA (Single Page Application) */
  isSPA: boolean;
  /** 인피니트 스크롤 */
  hasInfiniteScroll: boolean;
  /** 웹폰트 사용 */
  hasWebFonts: boolean;
  /** CDN 사용 */
  usesCDN: boolean;
  /** 비디오 콘텐츠 */
  hasVideoContent: boolean;
  /** 반응형 이미지 (srcset) */
  hasResponsiveImages: boolean;
  /** CSS-in-JS */
  hasCSSinJS: boolean;
}

/** 추천 설정 */
export interface RecommendedSettings {
  /** 페이지 로드 후 대기 시간 (ms) */
  waitTime: number;
  /** 스크롤 동작 */
  scrollBehavior: 'full' | 'lazy' | 'incremental' | 'none';
  /** 런타임 스크립트 보존 여부 */
  preserveRuntime: boolean;
  /** 동시 다운로드 수 */
  concurrency: number;
  /** 요청 간 딜레이 (ms) */
  requestDelay: number;
  /** User-Agent 설정 */
  userAgent: 'chrome' | 'googlebot' | 'custom';
  /** JavaScript 실행 필요 여부 */
  requiresJSExecution: boolean;
  /** 이미지 레이지 로딩 처리 */
  handleLazyImages: boolean;
  /** 애니메이션 대기 */
  waitForAnimations: boolean;
  /** 쿠키/세션 필요 여부 */
  requiresCookies: boolean;
}

/** 리소스 URL 목록 */
export interface ResourceUrls {
  html: string[];
  css: string[];
  js: string[];
  images: string[];
  fonts: string[];
  videos: string[];
  other: string[];
}

/** 분석 결과 */
export interface SiteAnalysis {
  /** 사이트 URL */
  url: string;
  /** 감지된 사이트 타입 */
  siteType: SiteType;
  /** 신뢰도 (0-1) */
  confidence: number;
  /** 사이트 특성 */
  features: SiteFeatures;
  /** 추천 설정 */
  recommendedSettings: RecommendedSettings;
  /** 발견된 리소스 URL */
  resources: ResourceUrls;
  /** 메타데이터 */
  metadata: {
    title?: string;
    description?: string;
    generator?: string;
    framework?: string;
  };
  /** 분석 시간 */
  analyzedAt: Date;
}

/** 사이트 감지 패턴 */
interface DetectionPattern {
  type: SiteType;
  patterns: {
    /** URL 패턴 */
    url?: RegExp[];
    /** HTML 내용 패턴 */
    html?: RegExp[];
    /** 메타 태그 패턴 */
    meta?: RegExp[];
    /** 스크립트 패턴 */
    scripts?: RegExp[];
    /** 스타일 패턴 */
    styles?: RegExp[];
  };
  weight: number;
}

/** 감지 패턴 정의 */
const DETECTION_PATTERNS: DetectionPattern[] = [
  {
    type: 'framer',
    patterns: {
      url: [/framer\.com/, /framer\.website/, /framer\.app/],
      html: [/framer-motion/, /data-framer/, /framerusercontent\.com/],
      scripts: [/framer\.com/, /framer-motion/],
    },
    weight: 1.0,
  },
  {
    type: 'webflow',
    patterns: {
      url: [/webflow\.io/, /webflow\.com/],
      html: [/data-wf-/, /w-webflow-badge/, /webflow/i],
      scripts: [/webflow\.js/, /webflow\.com/],
      meta: [/Webflow/i],
    },
    weight: 1.0,
  },
  {
    type: 'wordpress',
    patterns: {
      html: [/wp-content/, /wp-includes/, /wordpress/i],
      scripts: [/wp-content/, /wp-includes/, /wp-embed/],
      styles: [/wp-content/, /wp-includes/],
      meta: [/WordPress/i],
    },
    weight: 0.9,
  },
  {
    type: 'wix',
    patterns: {
      url: [/wix\.com/, /wixsite\.com/],
      html: [/wix-/, /data-wix/, /wixstatic\.com/],
      scripts: [/wix\.com/, /wixstatic\.com/],
    },
    weight: 1.0,
  },
  {
    type: 'squarespace',
    patterns: {
      url: [/squarespace\.com/],
      html: [/squarespace/, /data-block-type/, /sqs-/],
      scripts: [/squarespace-cdn\.com/],
      meta: [/Squarespace/i],
    },
    weight: 1.0,
  },
  {
    type: 'shopify',
    patterns: {
      url: [/shopify\.com/, /myshopify\.com/],
      html: [/shopify/, /Shopify\.theme/],
      scripts: [/shopify\.com/, /cdn\.shopify\.com/],
      meta: [/Shopify/i],
    },
    weight: 1.0,
  },
  {
    type: 'ghost',
    patterns: {
      html: [/ghost-/, /ghost\.org/],
      meta: [/Ghost/i],
    },
    weight: 0.9,
  },
  {
    type: 'nextjs',
    patterns: {
      html: [/__NEXT_DATA__/, /_next\//, /next\.js/],
      scripts: [/_next\/static/, /next\.js/],
    },
    weight: 0.9,
  },
  {
    type: 'gatsby',
    patterns: {
      html: [/gatsby/, /___gatsby/, /gatsby-image/],
      scripts: [/gatsby/],
    },
    weight: 0.9,
  },
  {
    type: 'nuxt',
    patterns: {
      html: [/__NUXT__/, /_nuxt\//],
      scripts: [/_nuxt\//, /nuxt\.js/],
    },
    weight: 0.9,
  },
];

/** 기본 추천 설정 */
const DEFAULT_SETTINGS: RecommendedSettings = {
  waitTime: 2000,
  scrollBehavior: 'lazy',
  preserveRuntime: false,
  concurrency: 5,
  requestDelay: 100,
  userAgent: 'chrome',
  requiresJSExecution: false,
  handleLazyImages: true,
  waitForAnimations: false,
  requiresCookies: false,
};

/** 사이트별 최적 설정 */
const SITE_SETTINGS: Record<SiteType, Partial<RecommendedSettings>> = {
  framer: {
    waitTime: 3000,
    scrollBehavior: 'full',
    preserveRuntime: true,
    requiresJSExecution: true,
    waitForAnimations: true,
    handleLazyImages: true,
  },
  webflow: {
    waitTime: 2500,
    scrollBehavior: 'lazy',
    preserveRuntime: true,
    requiresJSExecution: true,
    waitForAnimations: true,
  },
  wordpress: {
    waitTime: 2000,
    scrollBehavior: 'lazy',
    preserveRuntime: false,
    concurrency: 10,
  },
  wix: {
    waitTime: 3000,
    scrollBehavior: 'incremental',
    preserveRuntime: true,
    requiresJSExecution: true,
    requiresCookies: true,
  },
  squarespace: {
    waitTime: 2500,
    scrollBehavior: 'lazy',
    preserveRuntime: false,
  },
  shopify: {
    waitTime: 2000,
    scrollBehavior: 'lazy',
    concurrency: 5,
    requestDelay: 200,
  },
  ghost: {
    waitTime: 1500,
    scrollBehavior: 'none',
    preserveRuntime: false,
    concurrency: 10,
  },
  nextjs: {
    waitTime: 2000,
    scrollBehavior: 'lazy',
    preserveRuntime: true,
    requiresJSExecution: true,
  },
  gatsby: {
    waitTime: 2000,
    scrollBehavior: 'lazy',
    preserveRuntime: true,
    requiresJSExecution: true,
  },
  nuxt: {
    waitTime: 2000,
    scrollBehavior: 'lazy',
    preserveRuntime: true,
    requiresJSExecution: true,
  },
  custom: DEFAULT_SETTINGS,
};

/**
 * Site Analyzer
 */
export class SiteAnalyzer {
  private detectionScores: Map<SiteType, number> = new Map();

  /**
   * 사이트 분석
   */
  async analyze(url: string, html: string): Promise<SiteAnalysis> {
    // 점수 초기화
    this.detectionScores.clear();

    // 사이트 타입 감지
    const { type, confidence } = this.detectSiteType(url, html);

    // 특성 분석
    const features = this.analyzeFeatures(html);

    // 리소스 추출
    const resources = this.extractResources(url, html);

    // 메타데이터 추출
    const metadata = this.extractMetadata(html);

    // 추천 설정 생성
    const recommendedSettings = this.generateRecommendedSettings(type, features);

    return {
      url,
      siteType: type,
      confidence,
      features,
      recommendedSettings,
      resources,
      metadata,
      analyzedAt: new Date(),
    };
  }

  /**
   * 사이트 타입 감지
   */
  private detectSiteType(url: string, html: string): { type: SiteType; confidence: number } {
    // 각 패턴에 대해 점수 계산
    for (const pattern of DETECTION_PATTERNS) {
      let score = 0;
      let matches = 0;
      let totalChecks = 0;

      // URL 패턴 검사
      if (pattern.patterns.url) {
        totalChecks++;
        for (const regex of pattern.patterns.url) {
          if (regex.test(url)) {
            matches++;
            score += 2; // URL 매치는 높은 가중치
            break;
          }
        }
      }

      // HTML 내용 패턴 검사
      if (pattern.patterns.html) {
        totalChecks++;
        for (const regex of pattern.patterns.html) {
          if (regex.test(html)) {
            matches++;
            score += 1;
          }
        }
      }

      // 메타 태그 패턴 검사
      if (pattern.patterns.meta) {
        totalChecks++;
        for (const regex of pattern.patterns.meta) {
          if (regex.test(html)) {
            matches++;
            score += 1.5;
          }
        }
      }

      // 스크립트 패턴 검사
      if (pattern.patterns.scripts) {
        totalChecks++;
        const scriptMatches = html.match(/<script[^>]*src=["']([^"']+)["'][^>]*>/gi) || [];
        for (const script of scriptMatches) {
          for (const regex of pattern.patterns.scripts) {
            if (regex.test(script)) {
              matches++;
              score += 1;
            }
          }
        }
      }

      // 스타일 패턴 검사
      if (pattern.patterns.styles) {
        totalChecks++;
        const styleMatches = html.match(/<link[^>]*href=["']([^"']+)["'][^>]*>/gi) || [];
        for (const style of styleMatches) {
          for (const regex of pattern.patterns.styles) {
            if (regex.test(style)) {
              matches++;
              score += 1;
            }
          }
        }
      }

      // 최종 점수 계산
      const finalScore = score * pattern.weight;
      this.detectionScores.set(pattern.type, finalScore);
    }

    // 최고 점수 타입 찾기
    let bestType: SiteType = 'custom';
    let bestScore = 0;

    for (const [type, score] of this.detectionScores.entries()) {
      if (score > bestScore) {
        bestScore = score;
        bestType = type;
      }
    }

    // 신뢰도 계산 (0-1)
    const confidence = bestScore > 0 ? Math.min(bestScore / 5, 1) : 0;

    // 점수가 너무 낮으면 custom으로 처리
    if (bestScore < 1) {
      return { type: 'custom', confidence: 0.5 };
    }

    return { type: bestType, confidence };
  }

  /**
   * 사이트 특성 분석
   */
  private analyzeFeatures(html: string): SiteFeatures {
    const lowerHtml = html.toLowerCase();

    return {
      hasDynamicAnimations: /framer-motion|gsap|anime\.js|lottie|aos|scroll-?reveal/i.test(html),
      hasLazyLoading: /loading=["']lazy["']|data-lazy|lazyload|lazysizes/i.test(html),
      hasServerSideRouting: /\.php|\.asp|\.aspx|\.jsp|\.cfm/i.test(html),
      isSPA: /__NEXT_DATA__|__NUXT__|___gatsby|ng-app|data-reactroot/i.test(html),
      hasInfiniteScroll: /infinite-?scroll|load-?more|pagination|data-page/i.test(html),
      hasWebFonts:
        /fonts\.googleapis\.com|fonts\.gstatic\.com|typekit|fontawesome|@font-face/i.test(html),
      usesCDN: /cloudflare|cloudfront|fastly|akamai|cdn\./i.test(html),
      hasVideoContent: /<video|youtube\.com|vimeo\.com|wistia\.com/i.test(html),
      hasResponsiveImages: /srcset|sizes=["']|picture>/i.test(html),
      hasCSSinJS: /styled-components|emotion|css-in-js|sc-/i.test(html),
    };
  }

  /**
   * 리소스 URL 추출
   */
  private extractResources(baseUrl: string, html: string): ResourceUrls {
    const resources: ResourceUrls = {
      html: [],
      css: [],
      js: [],
      images: [],
      fonts: [],
      videos: [],
      other: [],
    };

    // CSS 파일
    const cssMatches = html.matchAll(/<link[^>]*href=["']([^"']+\.css[^"']*)["'][^>]*>/gi);
    for (const match of cssMatches) {
      resources.css.push(this.resolveUrl(baseUrl, match[1]));
    }

    // JS 파일
    const jsMatches = html.matchAll(/<script[^>]*src=["']([^"']+)["'][^>]*>/gi);
    for (const match of jsMatches) {
      resources.js.push(this.resolveUrl(baseUrl, match[1]));
    }

    // 이미지
    const imgMatches = html.matchAll(/<img[^>]*src=["']([^"']+)["'][^>]*/gi);
    for (const match of imgMatches) {
      resources.images.push(this.resolveUrl(baseUrl, match[1]));
    }

    // srcset 이미지
    const srcsetMatches = html.matchAll(/srcset=["']([^"']+)["']/gi);
    for (const match of srcsetMatches) {
      const srcset = match[1];
      const urls = srcset.split(',').map((s) => s.trim().split(/\s+/)[0]);
      for (const url of urls) {
        if (url) resources.images.push(this.resolveUrl(baseUrl, url));
      }
    }

    // 비디오
    const videoMatches = html.matchAll(/<(?:video|source)[^>]*src=["']([^"']+)["'][^>]*/gi);
    for (const match of videoMatches) {
      resources.videos.push(this.resolveUrl(baseUrl, match[1]));
    }

    // 폰트 (CSS 내 @font-face)
    const fontMatches = html.matchAll(
      /url\s*\(\s*['"]?([^'")\s]+\.(?:woff2?|ttf|otf|eot))['"]?\s*\)/gi
    );
    for (const match of fontMatches) {
      resources.fonts.push(this.resolveUrl(baseUrl, match[1]));
    }

    // 내부 링크 (HTML 페이지)
    const linkMatches = html.matchAll(/<a[^>]*href=["']([^"'#]+)["'][^>]*/gi);
    for (const match of linkMatches) {
      const href = match[1];
      if (this.isInternalLink(baseUrl, href) && !this.isAssetUrl(href)) {
        resources.html.push(this.resolveUrl(baseUrl, href));
      }
    }

    // 중복 제거
    for (const key of Object.keys(resources) as (keyof ResourceUrls)[]) {
      resources[key] = [...new Set(resources[key])];
    }

    return resources;
  }

  /**
   * 메타데이터 추출
   */
  private extractMetadata(html: string): SiteAnalysis['metadata'] {
    const metadata: SiteAnalysis['metadata'] = {};

    // Title
    const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    if (titleMatch) {
      metadata.title = titleMatch[1].trim();
    }

    // Description
    const descMatch = html.match(
      /<meta[^>]*name=["']description["'][^>]*content=["']([^"']+)["'][^>]*>/i
    );
    if (descMatch) {
      metadata.description = descMatch[1].trim();
    }

    // Generator
    const genMatch = html.match(
      /<meta[^>]*name=["']generator["'][^>]*content=["']([^"']+)["'][^>]*>/i
    );
    if (genMatch) {
      metadata.generator = genMatch[1].trim();
    }

    return metadata;
  }

  /**
   * 추천 설정 생성
   */
  private generateRecommendedSettings(type: SiteType, features: SiteFeatures): RecommendedSettings {
    // 기본 설정 + 사이트별 설정 병합
    const settings: RecommendedSettings = {
      ...DEFAULT_SETTINGS,
      ...SITE_SETTINGS[type],
    };

    // 특성 기반 조정
    if (features.hasDynamicAnimations) {
      settings.waitTime = Math.max(settings.waitTime, 3000);
      settings.waitForAnimations = true;
    }

    if (features.hasLazyLoading) {
      settings.scrollBehavior = 'full';
      settings.handleLazyImages = true;
    }

    if (features.isSPA) {
      settings.requiresJSExecution = true;
      settings.preserveRuntime = true;
    }

    if (features.hasInfiniteScroll) {
      settings.scrollBehavior = 'incremental';
    }

    if (features.usesCDN) {
      settings.concurrency = Math.min(settings.concurrency, 5);
      settings.requestDelay = Math.max(settings.requestDelay, 150);
    }

    return settings;
  }

  /**
   * URL 해석 (상대 → 절대)
   */
  private resolveUrl(baseUrl: string, url: string): string {
    if (!url) return '';
    if (url.startsWith('data:')) return url;
    if (url.startsWith('//')) return 'https:' + url;
    if (/^https?:\/\//i.test(url)) return url;

    try {
      return new URL(url, baseUrl).href;
    } catch {
      return url;
    }
  }

  /**
   * 내부 링크 확인
   */
  private isInternalLink(baseUrl: string, url: string): boolean {
    if (!url || url.startsWith('#') || url.startsWith('javascript:') || url.startsWith('mailto:')) {
      return false;
    }

    try {
      const base = new URL(baseUrl);
      const target = new URL(url, baseUrl);
      return target.hostname === base.hostname;
    } catch {
      return !url.includes('://');
    }
  }

  /**
   * 에셋 URL 확인
   */
  private isAssetUrl(url: string): boolean {
    return /\.(css|js|png|jpg|jpeg|gif|svg|webp|ico|woff2?|ttf|otf|eot|mp4|webm|pdf)(\?|$)/i.test(
      url
    );
  }

  /**
   * 감지 점수 조회
   */
  getDetectionScores(): Map<SiteType, number> {
    return new Map(this.detectionScores);
  }
}

/**
 * 기본 SiteAnalyzer 인스턴스 생성 헬퍼
 */
export function createSiteAnalyzer(): SiteAnalyzer {
  return new SiteAnalyzer();
}

/**
 * 빠른 사이트 타입 감지 헬퍼
 */
export async function detectSiteType(
  url: string,
  html: string
): Promise<{ type: SiteType; confidence: number }> {
  const analyzer = new SiteAnalyzer();
  const analysis = await analyzer.analyze(url, html);
  return { type: analysis.siteType, confidence: analysis.confidence };
}

/**
 * 추천 설정 가져오기 헬퍼
 */
export function getRecommendedSettings(siteType: SiteType): RecommendedSettings {
  return {
    ...DEFAULT_SETTINGS,
    ...SITE_SETTINGS[siteType],
  };
}

export { DETECTION_PATTERNS, DEFAULT_SETTINGS, SITE_SETTINGS };
