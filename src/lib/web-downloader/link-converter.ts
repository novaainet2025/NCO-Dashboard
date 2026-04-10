/**
 * Link Converter - 절대 URL → 상대 경로 변환
 * Python link_converter.py의 핵심 로직을 TypeScript로 이식
 *
 * 주요 기능:
 * 1. 절대 URL을 상대 경로로 변환
 * 2. srcset 속성 특수 처리
 * 3. CSS url() 패턴 변환
 * 4. 인라인 스타일 처리
 */

import path from 'path';
import { ServerSideConverter, isServerSideUrl } from './server-side-converter';

import { systemLogger } from '../logger';
/** URL 속성이 있는 HTML 태그와 속성 매핑 */
const URL_ATTRIBUTES: Record<string, string[]> = {
  a: ['href'],
  link: ['href'],
  script: ['src'],
  img: ['src', 'srcset'],
  source: ['src', 'srcset'],
  video: ['src', 'poster'],
  audio: ['src'],
  iframe: ['src'],
  form: ['action'],
  embed: ['src'],
  object: ['data'],
  input: ['src'], // type="image"
  track: ['src'],
  area: ['href'],
  base: ['href'],
};

/** CSS url() 패턴 */
const CSS_URL_PATTERN = /url\s*\(\s*(['"]?)([^'")\s]+)\1\s*\)/gi;

/** @import 패턴 */
const CSS_IMPORT_PATTERN = /@import\s+(?:url\s*\(\s*)?(['"]?)([^'")\s;]+)\1\)?(?:\s*;)?/gi;

/** srcset 항목 패턴 (URL + optional descriptor) */
const SRCSET_PATTERN = /([^\s,]+)(\s+[\d.]+[wx])?\s*(,|$)/g;

export interface ConversionEntry {
  /** 원본 URL */
  original: string;
  /** 변환된 상대 경로 */
  converted: string;
  /** 변환 소스 파일 */
  sourceFile: string;
  /** 변환 타입 */
  type: 'href' | 'src' | 'srcset' | 'css-url' | 'css-import' | 'inline-style' | 'action';
  /** 태그명 (HTML의 경우) */
  tag?: string;
  /** 속성명 */
  attribute?: string;
}

export interface LinkConversionResult {
  /** 총 파일 수 */
  totalFiles: number;
  /** 총 링크 수 */
  totalLinks: number;
  /** 업데이트된 링크 수 */
  updatedLinks: number;
  /** 에러 수 */
  errors: number;
  /** 변환 내역 */
  conversions: ConversionEntry[];
  /** 에러 목록 */
  errorList: Array<{ file: string; url: string; error: string }>;
}

export interface LinkConverterConfig {
  /** 기본 URL (절대 경로 변환용) */
  baseUrl: string;
  /** 다운로드 루트 디렉토리 */
  downloadRoot: string;
  /** 서버사이드 URL 변환 여부 */
  convertServerSide: boolean;
  /** .html 확장자 자동 추가 */
  autoAddHtmlExtension: boolean;
  /** 외부 URL 유지 여부 */
  keepExternalUrls: boolean;
  /** 프로토콜 상대 URL 처리 (//cdn.example.com) */
  handleProtocolRelative: boolean;
  /** 디버그 모드 */
  debug: boolean;
}

const DEFAULT_CONFIG: LinkConverterConfig = {
  baseUrl: '',
  downloadRoot: '',
  convertServerSide: true,
  autoAddHtmlExtension: true,
  keepExternalUrls: true,
  handleProtocolRelative: true,
  debug: false,
};

/**
 * Link Converter
 * 다운로드된 파일 내의 모든 URL을 상대 경로로 변환
 */
export class LinkConverter {
  private config: LinkConverterConfig;
  private serverSideConverter: ServerSideConverter;
  private baseHostname: string = '';
  private conversions: ConversionEntry[] = [];
  private errors: Array<{ file: string; url: string; error: string }> = [];

  constructor(config: Partial<LinkConverterConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.serverSideConverter = new ServerSideConverter();

    // baseUrl에서 호스트네임 추출
    if (this.config.baseUrl) {
      try {
        const url = new URL(this.config.baseUrl);
        this.baseHostname = url.hostname;
      } catch {
        // URL 파싱 실패 시 무시
      }
    }
  }

  /**
   * URL이 외부 URL인지 확인
   *
   * FIX: 루트 시작 경로(/)는 항상 내부 링크로 처리
   */
  isExternalUrl(url: string): boolean {
    if (!url) return false;

    // 루트 시작 경로는 항상 내부 링크 (절대 경로지만 같은 도메인)
    // 예: "/", "/notice", "/login" 등
    if (url.startsWith('/') && !url.startsWith('//')) {
      return false;
    }

    // 데이터 URI, javascript:, mailto:, tel: 등은 외부로 취급
    if (/^(data:|javascript:|mailto:|tel:|#)/i.test(url)) {
      return true;
    }

    // 프로토콜 상대 URL (//cdn.example.com)
    if (url.startsWith('//')) {
      if (!this.config.handleProtocolRelative) return true;
      const urlHost = url.replace(/^\/\//, '').split('/')[0].split('?')[0];
      return urlHost !== this.baseHostname;
    }

    // 절대 URL (https://, http://)
    if (/^https?:\/\//i.test(url)) {
      try {
        const urlObj = new URL(url);
        return urlObj.hostname !== this.baseHostname;
      } catch {
        return true;
      }
    }

    // 상대 경로는 내부 링크
    return false;
  }

  /**
   * 앵커 링크인지 확인
   */
  isAnchorLink(url: string): boolean {
    return url.startsWith('#');
  }

  /**
   * 경로 깊이 계산 (다운로드 루트 기준)
   */
  getPathDepth(filePath: string): number {
    const relativePath = this.getRelativeToRoot(filePath);
    const parts = relativePath.split('/').filter((p) => p && p !== '.');
    return parts.length - 1; // 파일 자체는 제외
  }

  /**
   * 다운로드 루트 기준 상대 경로 얻기
   */
  getRelativeToRoot(filePath: string): string {
    if (!this.config.downloadRoot) return filePath;

    const normalizedFile = path.normalize(filePath).replace(/\\/g, '/');
    const normalizedRoot = path.normalize(this.config.downloadRoot).replace(/\\/g, '/');

    if (normalizedFile.startsWith(normalizedRoot)) {
      return normalizedFile.slice(normalizedRoot.length).replace(/^\//, '');
    }
    return filePath;
  }

  /**
   * URL에서 경로 부분 추출
   */
  extractPathFromUrl(url: string): string {
    // 프로토콜 상대 URL 처리
    if (url.startsWith('//')) {
      const withProtocol = 'https:' + url;
      try {
        return new URL(withProtocol).pathname;
      } catch {
        return url;
      }
    }

    // 절대 URL
    if (/^https?:\/\//i.test(url)) {
      try {
        return new URL(url).pathname;
      } catch {
        return url;
      }
    }

    // 쿼리 문자열 제거
    const queryIndex = url.indexOf('?');
    if (queryIndex !== -1) {
      return url.substring(0, queryIndex);
    }

    return url;
  }

  /**
   * 두 경로의 공통 조상 찾기
   */
  findCommonPrefix(pathA: string, pathB: string): string[] {
    const partsA = pathA.split('/').filter((p) => p);
    const partsB = pathB.split('/').filter((p) => p);
    const common: string[] = [];

    for (let i = 0; i < Math.min(partsA.length, partsB.length); i++) {
      if (partsA[i] === partsB[i]) {
        common.push(partsA[i]);
      } else {
        break;
      }
    }

    return common;
  }

  /**
   * 상대 경로 계산 (핵심 알고리즘)
   *
   * from: /downloads/site/blog/post.html
   * to:   /downloads/site/images/photo.jpg
   * result: ../images/photo.jpg
   */
  calculateRelativePath(fromFile: string, toPath: string): string {
    // 정규화
    const normalizedFrom = fromFile.replace(/\\/g, '/');
    const normalizedTo = toPath.replace(/\\/g, '/');

    // 파일의 디렉토리 경로
    const fromDir = path.dirname(normalizedFrom);
    const fromParts = fromDir.split('/').filter((p) => p && p !== '.');
    const toParts = normalizedTo.split('/').filter((p) => p && p !== '.');

    // 공통 조상 찾기
    const commonParts = this.findCommonPrefix(fromParts.join('/'), toParts.join('/'));
    const commonLength = commonParts.length;

    // 상위로 올라가야 할 횟수
    const upCount = fromParts.length - commonLength;

    // 상대 경로 구성
    const upPath = '../'.repeat(upCount);
    const downPath = toParts.slice(commonLength).join('/');

    let relativePath = upPath + downPath;

    // 빈 경로 처리
    if (!relativePath) {
      relativePath = './';
    }

    // ./ 접두사가 없으면 추가 (현재 디렉토리 명시)
    if (!relativePath.startsWith('../') && !relativePath.startsWith('./')) {
      relativePath = './' + relativePath;
    }

    return relativePath;
  }

  /**
   * URL을 로컬 경로로 변환
   */
  urlToLocalPath(url: string): string {
    let localPath = this.extractPathFromUrl(url);

    // 서버사이드 URL 변환
    if (this.config.convertServerSide && isServerSideUrl(url)) {
      const conversion = this.serverSideConverter.convertUrl(url);
      localPath = conversion.localPath;
    }

    // 루트 경로 → index.html
    if (localPath === '/' || localPath === '') {
      localPath = 'index.html';
    }

    // 앞의 슬래시 제거
    localPath = localPath.replace(/^\//, '');

    // 확장자 없는 경로에 .html 추가
    if (this.config.autoAddHtmlExtension) {
      const ext = path.extname(localPath);
      if (!ext && !localPath.endsWith('/')) {
        localPath += '.html';
      }
    }

    return localPath;
  }

  /**
   * 절대 URL을 상대 경로로 변환
   *
   * FIX: 루트 경로(/) 및 절대 경로(/notice 등) 완벽 처리
   */
  convertUrl(fromFile: string, url: string): string {
    // 앵커 링크는 그대로 유지
    if (this.isAnchorLink(url)) {
      return url;
    }

    // 데이터 URI는 그대로 유지
    if (url.startsWith('data:')) {
      return url;
    }

    // 외부 URL은 설정에 따라 처리
    if (this.isExternalUrl(url)) {
      if (this.config.keepExternalUrls) {
        return url;
      }
      // 외부 URL도 로컬화 (advanced 모드)
    }

    // 이미 상대 경로인 경우
    if (url.startsWith('./') || url.startsWith('../')) {
      // 서버사이드 URL 확인만 수행
      if (this.config.convertServerSide && isServerSideUrl(url)) {
        const conversion = this.serverSideConverter.convertUrl(url);
        return url.replace(/[^/]+$/, conversion.localPath.split('/').pop() || '');
      }
      return url;
    }

    try {
      // 루트 시작 절대 경로 처리 (/, /notice, /login 등)
      // 이 경우 baseUrl을 사용하여 절대 URL로 변환 후 처리
      let absoluteUrl = url;
      if (url.startsWith('/') && !url.startsWith('//')) {
        // baseUrl이 있으면 절대 URL로 변환
        if (this.config.baseUrl) {
          try {
            const base = new URL(this.config.baseUrl);
            absoluteUrl = new URL(url, base.origin).href;
          } catch {
            // baseUrl 파싱 실패 시 원본 URL 사용
            absoluteUrl = url;
          }
        }
      }

      // URL을 로컬 경로로 변환
      const localPath = this.urlToLocalPath(absoluteUrl);

      // 상대 경로 계산
      const fromRelative = this.getRelativeToRoot(fromFile);
      const relativePath = this.calculateRelativePath(fromRelative, localPath);

      return relativePath;
    } catch (error) {
      if (this.config.debug) {
        systemLogger.error(`[LinkConverter] Failed to convert URL: ${url}`, error);
      }
      this.errors.push({
        file: fromFile,
        url,
        error: error instanceof Error ? error.message : String(error),
      });
      return url;
    }
  }

  /**
   * srcset 속성 변환
   * 예: "image-1x.jpg 1x, image-2x.jpg 2x" → "./images/image-1x.jpg 1x, ./images/image-2x.jpg 2x"
   */
  convertSrcset(fromFile: string, srcset: string): string {
    const parts: string[] = [];
    let match: RegExpExecArray | null;

    // 패턴 리셋
    SRCSET_PATTERN.lastIndex = 0;

    while ((match = SRCSET_PATTERN.exec(srcset)) !== null) {
      const url = match[1].trim();
      const descriptor = match[2] || '';
      const comma = match[3] === ',' ? ', ' : '';

      if (url) {
        const converted = this.convertUrl(fromFile, url);
        this.conversions.push({
          original: url,
          converted,
          sourceFile: fromFile,
          type: 'srcset',
          attribute: 'srcset',
        });
        parts.push(converted + descriptor + comma);
      }
    }

    return parts.join('').replace(/,\s*$/, '');
  }

  /**
   * CSS url() 패턴 변환
   */
  convertCssUrls(fromFile: string, css: string): string {
    // url() 패턴 변환
    let result = css.replace(CSS_URL_PATTERN, (match, quote, url) => {
      if (url.startsWith('data:')) return match;

      const converted = this.convertUrl(fromFile, url);
      this.conversions.push({
        original: url,
        converted,
        sourceFile: fromFile,
        type: 'css-url',
      });

      return `url(${quote}${converted}${quote})`;
    });

    // @import 패턴 변환
    result = result.replace(CSS_IMPORT_PATTERN, (match, quote, url) => {
      const converted = this.convertUrl(fromFile, url);
      this.conversions.push({
        original: url,
        converted,
        sourceFile: fromFile,
        type: 'css-import',
      });

      return `@import ${quote}${converted}${quote};`;
    });

    return result;
  }

  /**
   * 인라인 스타일 변환
   */
  convertInlineStyle(fromFile: string, style: string): string {
    return this.convertCssUrls(fromFile, style);
  }

  /**
   * HTML 문자열 내의 모든 URL 변환 (JSDOM 없이 정규식 기반)
   */
  convertHtmlString(fromFile: string, html: string): string {
    let result = html;

    // 1. 일반 URL 속성 변환
    for (const [tag, attrs] of Object.entries(URL_ATTRIBUTES)) {
      for (const attr of attrs) {
        // srcset은 별도 처리
        if (attr === 'srcset') {
          const srcsetPattern = new RegExp(
            `(<${tag}[^>]*\\s${attr}\\s*=\\s*)(['"])([^'"]+)\\2`,
            'gi'
          );
          result = result.replace(srcsetPattern, (match, prefix, quote, value) => {
            const converted = this.convertSrcset(fromFile, value);
            return prefix + quote + converted + quote;
          });
        } else {
          const attrPattern = new RegExp(
            `(<${tag}[^>]*\\s${attr}\\s*=\\s*)(['"])([^'"]+)\\2`,
            'gi'
          );
          result = result.replace(attrPattern, (match, prefix, quote, url) => {
            const converted = this.convertUrl(fromFile, url);
            this.conversions.push({
              original: url,
              converted,
              sourceFile: fromFile,
              type: attr === 'href' ? 'href' : attr === 'action' ? 'action' : 'src',
              tag,
              attribute: attr,
            });
            return prefix + quote + converted + quote;
          });
        }
      }
    }

    // 2. style 속성 (인라인 스타일) 변환
    result = result.replace(
      /(<[^>]+\sstyle\s*=\s*)(['"])([^'"]+)\2/gi,
      (match, prefix, quote, style) => {
        const converted = this.convertInlineStyle(fromFile, style);
        return prefix + quote + converted + quote;
      }
    );

    // 3. <style> 태그 내용 변환
    result = result.replace(
      /(<style[^>]*>)([\s\S]*?)(<\/style>)/gi,
      (match, openTag, content, closeTag) => {
        const converted = this.convertCssUrls(fromFile, content);
        return openTag + converted + closeTag;
      }
    );

    return result;
  }

  /**
   * CSS 파일 변환
   */
  convertCssFile(fromFile: string, css: string): string {
    return this.convertCssUrls(fromFile, css);
  }

  /**
   * 변환 결과 조회
   */
  getConversions(): ConversionEntry[] {
    return [...this.conversions];
  }

  /**
   * 에러 목록 조회
   */
  getErrors(): Array<{ file: string; url: string; error: string }> {
    return [...this.errors];
  }

  /**
   * 변환 결과 초기화
   */
  clearResults(): void {
    this.conversions = [];
    this.errors = [];
  }

  /**
   * 변환 결과 요약
   */
  getSummary(): LinkConversionResult {
    const uniqueFiles = new Set(this.conversions.map((c) => c.sourceFile));

    return {
      totalFiles: uniqueFiles.size,
      totalLinks: this.conversions.length,
      updatedLinks: this.conversions.filter((c) => c.original !== c.converted).length,
      errors: this.errors.length,
      conversions: this.conversions,
      errorList: this.errors,
    };
  }

  /**
   * 설정 업데이트
   */
  updateConfig(config: Partial<LinkConverterConfig>): void {
    this.config = { ...this.config, ...config };

    // baseUrl 변경 시 호스트네임 재추출
    if (config.baseUrl) {
      try {
        const url = new URL(config.baseUrl);
        this.baseHostname = url.hostname;
      } catch {
        // URL 파싱 실패 시 무시
      }
    }
  }

  /**
   * 현재 설정 조회
   */
  getConfig(): LinkConverterConfig {
    return { ...this.config };
  }
}

/**
 * 기본 LinkConverter 인스턴스 생성 헬퍼
 */
export function createLinkConverter(config?: Partial<LinkConverterConfig>): LinkConverter {
  return new LinkConverter(config);
}

/**
 * 단일 URL 변환 헬퍼
 */
export function convertToRelativePath(
  fromFile: string,
  url: string,
  config?: Partial<LinkConverterConfig>
): string {
  const converter = new LinkConverter(config);
  return converter.convertUrl(fromFile, url);
}

/**
 * HTML 문자열 변환 헬퍼
 */
export function convertHtmlLinks(
  fromFile: string,
  html: string,
  config?: Partial<LinkConverterConfig>
): { html: string; summary: LinkConversionResult } {
  const converter = new LinkConverter(config);
  const convertedHtml = converter.convertHtmlString(fromFile, html);
  return {
    html: convertedHtml,
    summary: converter.getSummary(),
  };
}

/**
 * CSS 문자열 변환 헬퍼
 */
export function convertCssLinks(
  fromFile: string,
  css: string,
  config?: Partial<LinkConverterConfig>
): { css: string; summary: LinkConversionResult } {
  const converter = new LinkConverter(config);
  const convertedCss = converter.convertCssFile(fromFile, css);
  return {
    css: convertedCss,
    summary: converter.getSummary(),
  };
}

export { URL_ATTRIBUTES, CSS_URL_PATTERN, CSS_IMPORT_PATTERN, SRCSET_PATTERN };
