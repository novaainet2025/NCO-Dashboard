/**
 * Server-Side URL Converter
 * PHP/ASP/JSP 등 서버사이드 URL을 HTML로 변환
 * Python 다운로더의 서버사이드 처리 로직 이식
 */

/** 서버사이드 확장자 패턴 */
const SERVER_SIDE_EXTENSIONS = /\.(php|asp|aspx|jsp|cfm|cgi|pl|py|rb|do|action|shtml|phtml)(\?|$)/i;

/** 서버사이드 확장자 목록 */
const SERVER_SIDE_EXT_LIST = [
  '.php',
  '.asp',
  '.aspx',
  '.jsp',
  '.cfm',
  '.cgi',
  '.pl',
  '.py',
  '.rb',
  '.do',
  '.action',
  '.shtml',
  '.phtml',
];

export interface ServerSideConversion {
  /** 원본 URL */
  originalUrl: string;
  /** 변환된 URL (.html) */
  convertedUrl: string;
  /** 로컬 저장 경로 */
  localPath: string;
  /** 쿼리 파라미터 */
  queryParams: Record<string, string>;
  /** 원본 확장자 */
  originalExtension: string;
  /** 변환 타입 */
  conversionType: 'extension' | 'query' | 'both';
}

export interface ConversionConfig {
  /** 쿼리 파라미터를 파일명에 포함할지 여부 */
  includeQueryInFilename: boolean;
  /** 파라미터 구분자 (기본: '_') */
  paramSeparator: string;
  /** 최대 파일명 길이 */
  maxFilenameLength: number;
  /** 특수 문자 대체 문자 */
  specialCharReplacement: string;
  /** 인덱스 페이지명 (기본: 'index') */
  indexPageName: string;
}

const DEFAULT_CONFIG: ConversionConfig = {
  includeQueryInFilename: true,
  paramSeparator: '_',
  maxFilenameLength: 200,
  specialCharReplacement: '-',
  indexPageName: 'index',
};

/**
 * Server-Side URL Converter
 */
export class ServerSideConverter {
  private config: ConversionConfig;
  private conversionMap: Map<string, ServerSideConversion> = new Map();

  constructor(config: Partial<ConversionConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * URL이 서버사이드 URL인지 확인
   */
  isServerSideUrl(url: string): boolean {
    try {
      const urlObj = new URL(url, 'http://localhost');
      const pathname = urlObj.pathname.toLowerCase();
      return SERVER_SIDE_EXTENSIONS.test(pathname);
    } catch {
      return SERVER_SIDE_EXTENSIONS.test(url.toLowerCase());
    }
  }

  /**
   * 서버사이드 URL의 확장자 추출
   */
  getServerSideExtension(url: string): string | null {
    try {
      const urlObj = new URL(url, 'http://localhost');
      const pathname = urlObj.pathname.toLowerCase();

      for (const ext of SERVER_SIDE_EXT_LIST) {
        if (pathname.includes(ext)) {
          return ext;
        }
      }
      return null;
    } catch {
      return null;
    }
  }

  /**
   * 쿼리 파라미터 파싱
   */
  parseQueryParams(url: string): Record<string, string> {
    try {
      const urlObj = new URL(url, 'http://localhost');
      const params: Record<string, string> = {};

      urlObj.searchParams.forEach((value, key) => {
        params[key] = value;
      });

      return params;
    } catch {
      // URL 파싱 실패 시 수동 파싱
      const queryIndex = url.indexOf('?');
      if (queryIndex === -1) return {};

      const queryString = url.substring(queryIndex + 1);
      const params: Record<string, string> = {};

      queryString.split('&').forEach((pair) => {
        const [key, value] = pair.split('=');
        if (key) {
          params[decodeURIComponent(key)] = value ? decodeURIComponent(value) : '';
        }
      });

      return params;
    }
  }

  /**
   * 파일명에서 특수 문자 제거/대체
   */
  sanitizeFilename(filename: string): string {
    // 파일 시스템에서 허용되지 않는 문자 대체
    let sanitized = filename
      .replace(/[<>:"/\\|?*]/g, this.config.specialCharReplacement)
      .replace(/\s+/g, this.config.specialCharReplacement)
      .replace(/-+/g, '-')
      .replace(/_+/g, '_');

    // 최대 길이 제한
    if (sanitized.length > this.config.maxFilenameLength) {
      const ext = '.html';
      const maxBase = this.config.maxFilenameLength - ext.length;
      sanitized = sanitized.substring(0, maxBase) + ext;
    }

    return sanitized;
  }

  /**
   * 쿼리 파라미터를 파일명 suffix로 변환
   * 예: ?id=123&type=post → _id_123_type_post
   */
  queryToFilenameSuffix(params: Record<string, string>): string {
    if (Object.keys(params).length === 0) return '';

    const parts: string[] = [];
    const sep = this.config.paramSeparator;

    // 파라미터를 키 기준 정렬 (일관된 파일명 생성)
    const sortedKeys = Object.keys(params).sort();

    for (const key of sortedKeys) {
      const value = params[key];
      if (value) {
        parts.push(`${key}${sep}${value}`);
      } else {
        parts.push(key);
      }
    }

    return parts.length > 0 ? sep + parts.join(sep) : '';
  }

  /**
   * 서버사이드 URL을 HTML URL로 변환
   *
   * 변환 규칙:
   * 1. /contact.php → /contact.html
   * 2. /page.php?id=123 → /page_id_123.html
   * 3. /api/data.php?type=json&id=5 → /api/data_type_json_id_5.html
   * 4. /index.php → /index.html
   * 5. / (루트) → /index.html
   */
  convertUrl(url: string): ServerSideConversion {
    // 이미 변환된 URL 확인
    const cached = this.conversionMap.get(url);
    if (cached) return cached;

    const originalUrl = url;
    let pathname: string;
    let queryParams: Record<string, string> = {};
    let originalExtension = '';

    try {
      const urlObj = new URL(url, 'http://localhost');
      pathname = urlObj.pathname;
      queryParams = this.parseQueryParams(url);
    } catch {
      // URL 파싱 실패 시 수동 처리
      const queryIndex = url.indexOf('?');
      if (queryIndex !== -1) {
        pathname = url.substring(0, queryIndex);
        queryParams = this.parseQueryParams(url);
      } else {
        pathname = url;
      }
    }

    // 루트 경로 처리
    if (pathname === '/' || pathname === '') {
      pathname = `/${this.config.indexPageName}`;
    }

    // 확장자 추출 및 제거
    let baseName = pathname;
    for (const ext of SERVER_SIDE_EXT_LIST) {
      const extLower = ext.toLowerCase();
      const pathLower = pathname.toLowerCase();

      if (pathLower.endsWith(extLower)) {
        originalExtension = ext;
        baseName = pathname.slice(0, -ext.length);
        break;
      }
    }

    // 쿼리 파라미터 suffix 생성
    const querySuffix = this.config.includeQueryInFilename
      ? this.queryToFilenameSuffix(queryParams)
      : '';

    // 최종 경로 생성
    let convertedPath = baseName + querySuffix + '.html';
    convertedPath = this.sanitizeFilename(convertedPath);

    // 변환 타입 결정
    let conversionType: 'extension' | 'query' | 'both' = 'extension';
    if (originalExtension && Object.keys(queryParams).length > 0) {
      conversionType = 'both';
    } else if (Object.keys(queryParams).length > 0) {
      conversionType = 'query';
    }

    const conversion: ServerSideConversion = {
      originalUrl,
      convertedUrl: convertedPath,
      localPath: convertedPath.startsWith('/') ? convertedPath.slice(1) : convertedPath,
      queryParams,
      originalExtension,
      conversionType,
    };

    // 캐시에 저장
    this.conversionMap.set(url, conversion);

    return conversion;
  }

  /**
   * HTML 내의 모든 서버사이드 URL을 변환
   * href, src, action 속성의 서버사이드 URL을 찾아 변환
   */
  convertUrlsInHtml(html: string): {
    html: string;
    conversions: ServerSideConversion[];
  } {
    const conversions: ServerSideConversion[] = [];

    // URL이 포함될 수 있는 속성 패턴
    const urlPatterns = [
      // href 속성
      /href\s*=\s*["']([^"']*(?:\.php|\.asp|\.aspx|\.jsp|\.cfm|\.cgi|\.pl|\.py|\.rb|\.do|\.action|\.shtml|\.phtml)[^"']*)["']/gi,
      // src 속성
      /src\s*=\s*["']([^"']*(?:\.php|\.asp|\.aspx|\.jsp|\.cfm|\.cgi|\.pl|\.py|\.rb|\.do|\.action|\.shtml|\.phtml)[^"']*)["']/gi,
      // action 속성
      /action\s*=\s*["']([^"']*(?:\.php|\.asp|\.aspx|\.jsp|\.cfm|\.cgi|\.pl|\.py|\.rb|\.do|\.action|\.shtml|\.phtml)[^"']*)["']/gi,
      // data-* 속성
      /data-[a-z-]+\s*=\s*["']([^"']*(?:\.php|\.asp|\.aspx|\.jsp|\.cfm|\.cgi|\.pl|\.py|\.rb|\.do|\.action|\.shtml|\.phtml)[^"']*)["']/gi,
    ];

    let result = html;

    for (const pattern of urlPatterns) {
      result = result.replace(pattern, (match, url) => {
        if (this.isServerSideUrl(url)) {
          const conversion = this.convertUrl(url);
          conversions.push(conversion);

          // 원본 URL을 변환된 URL로 대체
          return match.replace(url, conversion.convertedUrl);
        }
        return match;
      });
    }

    return { html: result, conversions };
  }

  /**
   * CSS 내의 서버사이드 URL 변환 (url() 패턴)
   */
  convertUrlsInCss(css: string): {
    css: string;
    conversions: ServerSideConversion[];
  } {
    const conversions: ServerSideConversion[] = [];

    // CSS url() 패턴
    const urlPattern =
      /url\s*\(\s*['"]?([^'")]+(?:\.php|\.asp|\.aspx|\.jsp|\.cfm|\.cgi|\.pl|\.py|\.rb|\.do|\.action|\.shtml|\.phtml)[^'")\s]*)['"]?\s*\)/gi;

    const result = css.replace(urlPattern, (match, url) => {
      if (this.isServerSideUrl(url)) {
        const conversion = this.convertUrl(url);
        conversions.push(conversion);
        return match.replace(url, conversion.convertedUrl);
      }
      return match;
    });

    return { css: result, conversions };
  }

  /**
   * JavaScript 내의 서버사이드 URL 변환
   * 문자열 리터럴 내의 URL만 변환 (주의: 제한적)
   */
  convertUrlsInJs(js: string): {
    js: string;
    conversions: ServerSideConversion[];
  } {
    const conversions: ServerSideConversion[] = [];

    // 문자열 리터럴 내 서버사이드 URL 패턴
    // 주의: JavaScript 정적 분석은 완벽하지 않음
    const stringUrlPattern =
      /(['"`])([^'"`]*(?:\.php|\.asp|\.aspx|\.jsp|\.cfm|\.cgi|\.pl|\.py|\.rb|\.do|\.action|\.shtml|\.phtml)[^'"`]*)\1/gi;

    const result = js.replace(stringUrlPattern, (match, quote, url) => {
      // URL 패턴 검증 (경로처럼 보이는 것만 변환)
      if (
        this.isServerSideUrl(url) &&
        (url.startsWith('/') ||
          url.startsWith('./') ||
          url.startsWith('../') ||
          url.includes('://'))
      ) {
        const conversion = this.convertUrl(url);
        conversions.push(conversion);
        return quote + conversion.convertedUrl + quote;
      }
      return match;
    });

    return { js: result, conversions };
  }

  /**
   * 변환 맵 조회
   */
  getConversionMap(): Map<string, ServerSideConversion> {
    return new Map(this.conversionMap);
  }

  /**
   * 원본 URL로 변환 정보 조회
   */
  getConversion(originalUrl: string): ServerSideConversion | undefined {
    return this.conversionMap.get(originalUrl);
  }

  /**
   * 변환된 URL로 원본 URL 찾기
   */
  findOriginalUrl(convertedUrl: string): string | undefined {
    for (const [original, conversion] of this.conversionMap.entries()) {
      if (conversion.convertedUrl === convertedUrl || conversion.localPath === convertedUrl) {
        return original;
      }
    }
    return undefined;
  }

  /**
   * 변환 통계 조회
   */
  getStats(): {
    totalConversions: number;
    byExtension: Record<string, number>;
    byType: Record<string, number>;
  } {
    const byExtension: Record<string, number> = {};
    const byType: Record<string, number> = {};

    for (const conversion of this.conversionMap.values()) {
      // 확장자별 통계
      const ext = conversion.originalExtension || 'unknown';
      byExtension[ext] = (byExtension[ext] || 0) + 1;

      // 타입별 통계
      byType[conversion.conversionType] = (byType[conversion.conversionType] || 0) + 1;
    }

    return {
      totalConversions: this.conversionMap.size,
      byExtension,
      byType,
    };
  }

  /**
   * 변환 맵 초기화
   */
  clear(): void {
    this.conversionMap.clear();
  }

  /**
   * 설정 업데이트
   */
  updateConfig(config: Partial<ConversionConfig>): void {
    this.config = { ...this.config, ...config };
  }
}

/**
 * 기본 ServerSideConverter 인스턴스 생성 헬퍼
 */
export function createServerSideConverter(config?: Partial<ConversionConfig>): ServerSideConverter {
  return new ServerSideConverter(config);
}

/**
 * 단일 URL 변환 헬퍼
 */
export function convertServerSideUrl(
  url: string,
  config?: Partial<ConversionConfig>
): ServerSideConversion {
  const converter = new ServerSideConverter(config);
  return converter.convertUrl(url);
}

/**
 * URL이 서버사이드인지 확인 헬퍼
 */
export function isServerSideUrl(url: string): boolean {
  return SERVER_SIDE_EXTENSIONS.test(url);
}

export { SERVER_SIDE_EXTENSIONS, SERVER_SIDE_EXT_LIST };
