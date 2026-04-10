/**
import { Code, Tag } from 'lucide-react';

 * Code Formatter & Cleaner
 * 다운로드된 HTML/CSS/JS 파일의 포맷팅 및 정리
 *
 * 기능:
 * - HTML/CSS/JS 코드 포맷팅 (들여쓰기, 정렬)
 * - 불필요한 코드 제거 (트래킹, 에디터 전용)
 * - 경로 검증 및 수정
 */

import * as fs from 'fs';
import * as path from 'path';

// 제거할 불필요한 패턴들
const UNNECESSARY_PATTERNS = {
  // 트래킹/분석 스크립트
  tracking: [
    /<script[^>]*google-analytics[^>]*>[\s\S]*?<\/script>/gi,
    /<script[^>]*gtag[^>]*>[\s\S]*?<\/script>/gi,
    /<script[^>]*facebook[^>]*>[\s\S]*?<\/script>/gi,
    /<script[^>]*hotjar[^>]*>[\s\S]*?<\/script>/gi,
    /<script[^>]*segment[^>]*>[\s\S]*?<\/script>/gi,
    /<script[^>]*mixpanel[^>]*>[\s\S]*?<\/script>/gi,
    /<script[^>]*amplitude[^>]*>[\s\S]*?<\/script>/gi,
    /<script[^>]*intercom[^>]*>[\s\S]*?<\/script>/gi,
    /<script[^>]*crisp[^>]*>[\s\S]*?<\/script>/gi,
    /<script[^>]*drift[^>]*>[\s\S]*?<\/script>/gi,
    /<!-- Google Tag Manager -->[\s\S]*?<!-- End Google Tag Manager -->/gi,
    /<!-- Google Analytics -->[\s\S]*?<!-- End Google Analytics -->/gi,
  ],

  // 에디터/CMS 전용 코드
  editor: [
    /<script[^>]*webflow[^>]*editor[^>]*>[\s\S]*?<\/script>/gi,
    /<script[^>]*framer[^>]*editor[^>]*>[\s\S]*?<\/script>/gi,
    /<link[^>]*webflow[^>]*editor[^>]*>/gi,
    /data-wf-page="[^"]*"/gi,
    /data-wf-site="[^"]*"/gi,
    /data-framer-[^=]*="[^"]*"/gi,
  ],

  // 주석 및 빈 태그
  cleanup: [
    /<!--\s*-->/g,
    /<script>\s*<\/script>/gi,
    /<style>\s*<\/style>/gi,
  ],

  // Webflow 브랜딩 (선택적)
  branding: [
    /<a[^>]*class="[^"]*w-webflow-badge[^"]*"[^>]*>[\s\S]*?<\/a>/gi,
    /Powered by Webflow/gi,
  ],
};

// CSS 정리 패턴
const CSS_CLEANUP_PATTERNS = [
  // 빈 규칙 제거
  /[^{}]+\{\s*\}/g,
  // 중복 세미콜론
  /;+/g,
  // 불필요한 공백
  /\s+(?=[{};:])/g,
];

export interface FormatOptions {
  indentSize?: number;
  removeTracking?: boolean;
  removeEditor?: boolean;
  removeBranding?: boolean;
  minify?: boolean;
}

export interface FormatResult {
  content: string;
  removedCount: number;
  formattedLines: number;
  errors: string[];
}

export interface PathValidationResult {
  valid: boolean;
  missingPaths: string[];
  fixedPaths: number;
}

/**
 * HTML 코드 포맷터
 */
export function formatHTML(html: string, options: FormatOptions = {}): FormatResult {
  const {
    indentSize = 2,
    removeTracking = true,
    removeEditor = true,
    removeBranding = false,
  } = options;

  let result = html;
  let removedCount = 0;
  const errors: string[] = [];

  try {
    // 1. 불필요한 코드 제거
    if (removeTracking) {
      for (const pattern of UNNECESSARY_PATTERNS.tracking) {
        const matches = result.match(pattern);
        if (matches) {
          removedCount += matches.length;
          result = result.replace(pattern, '');
        }
      }
    }

    if (removeEditor) {
      for (const pattern of UNNECESSARY_PATTERNS.editor) {
        const matches = result.match(pattern);
        if (matches) {
          removedCount += matches.length;
          result = result.replace(pattern, '');
        }
      }
    }

    if (removeBranding) {
      for (const pattern of UNNECESSARY_PATTERNS.branding) {
        const matches = result.match(pattern);
        if (matches) {
          removedCount += matches.length;
          result = result.replace(pattern, '');
        }
      }
    }

    // 2. 빈 태그 및 주석 정리
    for (const pattern of UNNECESSARY_PATTERNS.cleanup) {
      result = result.replace(pattern, '');
    }

    // 3. HTML 포맷팅 (들여쓰기)
    result = formatHTMLIndentation(result, indentSize);

    // 4. 연속 빈 줄 정리
    result = result.replace(/\n{3,}/g, '\n\n');

  } catch (e) {
    errors.push(`HTML formatting error: ${e instanceof Error ? e.message : String(e)}`);
  }

  return {
    content: result,
    removedCount,
    formattedLines: result.split('\n').length,
    errors,
  };
}

/**
 * HTML 들여쓰기 포맷팅
 */
function formatHTMLIndentation(html: string, indentSize: number): string {
  const indent = ' '.repeat(indentSize);
  let level = 0;
  const lines: string[] = [];

  // 태그별로 분리
  const tokens = html.split(/(<[^>]+>)/);

  for (const token of tokens) {
    const trimmed = token.trim();
    if (!trimmed) continue;

    if (trimmed.startsWith('</')) {
      // 닫는 태그
      level = Math.max(0, level - 1);
      lines.push(indent.repeat(level) + trimmed);
    } else if (trimmed.startsWith('<') && !trimmed.startsWith('<!') && !trimmed.startsWith('<?')) {
      // 여는 태그
      const isSelfClosing = trimmed.endsWith('/>') ||
        /^<(area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)/i.test(trimmed);
      const isVoid = /^<(area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)/i.test(trimmed);

      lines.push(indent.repeat(level) + trimmed);

      if (!isSelfClosing && !isVoid && !trimmed.includes('</')) {
        level++;
      }
    } else if (trimmed.startsWith('<!') || trimmed.startsWith('<?')) {
      // DOCTYPE, 주석, XML 선언
      lines.push(trimmed);
    } else {
      // 텍스트 콘텐츠
      const textLines = trimmed.split('\n');
      for (const line of textLines) {
        const lineTrimmed = line.trim();
        if (lineTrimmed) {
          lines.push(indent.repeat(level) + lineTrimmed);
        }
      }
    }
  }

  return lines.join('\n');
}

/**
 * CSS 코드 포맷터
 */
export function formatCSS(css: string, options: FormatOptions = {}): FormatResult {
  const { indentSize = 2, minify = false } = options;
  const indent = ' '.repeat(indentSize);
  let result = css;
  let removedCount = 0;
  const errors: string[] = [];

  try {
    if (minify) {
      // 미니파이
      result = result
        .replace(/\/\*[\s\S]*?\*\//g, '') // 주석 제거
        .replace(/\s+/g, ' ') // 공백 압축
        .replace(/\s*([{}:;,])\s*/g, '$1') // 구분자 주변 공백 제거
        .trim();
    } else {
      // 포맷팅
      // 주석 보존하면서 포맷팅
      result = result
        // 중괄호 앞뒤 줄바꿈
        .replace(/\{/g, ' {\n')
        .replace(/\}/g, '\n}\n')
        // 세미콜론 뒤 줄바꿈
        .replace(/;/g, ';\n')
        // 들여쓰기 적용
        .split('\n')
        .map(line => {
          const trimmed = line.trim();
          if (!trimmed) return '';
          if (trimmed.startsWith('}')) return trimmed;
          if (trimmed.endsWith('{')) return trimmed;
          if (trimmed.includes(':')) return indent + trimmed;
          return trimmed;
        })
        .filter(line => line !== '')
        .join('\n');

      // 연속 빈 줄 정리
      result = result.replace(/\n{3,}/g, '\n\n');
    }

    // 빈 규칙 제거
    const emptyRules = result.match(/[^{}]+\{\s*\}/g);
    if (emptyRules) {
      removedCount += emptyRules.length;
      result = result.replace(/[^{}]+\{\s*\}/g, '');
    }

  } catch (e) {
    errors.push(`CSS formatting error: ${e instanceof Error ? e.message : String(e)}`);
  }

  return {
    content: result,
    removedCount,
    formattedLines: result.split('\n').length,
    errors,
  };
}

/**
 * JavaScript 코드 포맷터 (기본)
 */
export function formatJS(js: string, options: FormatOptions = {}): FormatResult {
  const { indentSize = 2, minify = false } = options;
  const indent = ' '.repeat(indentSize);
  let result = js;
  const errors: string[] = [];

  try {
    if (minify) {
      // 기본 미니파이 (주의: 완전한 미니파이가 아님)
      result = result
        .replace(/\/\/.*$/gm, '') // 한 줄 주석 제거
        .replace(/\/\*[\s\S]*?\*\//g, '') // 블록 주석 제거
        .replace(/\s+/g, ' ') // 공백 압축
        .trim();
    } else {
      // 기본 포맷팅 (세미콜론 뒤 줄바꿈)
      result = result
        .replace(/;(?!\s*\n)/g, ';\n')
        .replace(/\{(?!\s*\n)/g, '{\n')
        .replace(/\}(?!\s*\n)/g, '}\n');

      // 들여쓰기 적용
      let level = 0;
      result = result
        .split('\n')
        .map(line => {
          const trimmed = line.trim();
          if (!trimmed) return '';

          if (trimmed.startsWith('}')) level = Math.max(0, level - 1);
          const indented = indent.repeat(level) + trimmed;
          if (trimmed.endsWith('{')) level++;

          return indented;
        })
        .join('\n');
    }

  } catch (e) {
    errors.push(`JS formatting error: ${e instanceof Error ? e.message : String(e)}`);
  }

  return {
    content: result,
    removedCount: 0,
    formattedLines: result.split('\n').length,
    errors,
  };
}

/**
 * 리소스 경로 검증
 */
export function validatePaths(
  htmlContent: string,
  baseDir: string
): PathValidationResult {
  const missingPaths: string[] = [];
  const fixedPaths = 0;

  // src, href 속성에서 로컬 경로 추출
  const pathPattern = /(?:src|href)=["']([^"']+)["']/gi;
  let match;

  while ((match = pathPattern.exec(htmlContent)) !== null) {
    const resourcePath = match[1];

    // 외부 URL, data URI 등은 스킵
    if (resourcePath.startsWith('http://') ||
        resourcePath.startsWith('https://') ||
        resourcePath.startsWith('data:') ||
        resourcePath.startsWith('javascript:') ||
        resourcePath.startsWith('mailto:') ||
        resourcePath.startsWith('#')) {
      continue;
    }

    // 로컬 경로 확인
    const fullPath = path.resolve(baseDir, resourcePath.split('?')[0].split('#')[0]);

    if (!fs.existsSync(fullPath)) {
      missingPaths.push(resourcePath);
    }
  }

  return {
    valid: missingPaths.length === 0,
    missingPaths,
    fixedPaths,
  };
}

/**
 * 다운로드된 프로젝트 전체 포맷팅
 */
export async function formatDownloadedProject(
  projectDir: string,
  options: FormatOptions = {}
): Promise<{
  htmlFiles: number;
  cssFiles: number;
  jsFiles: number;
  totalRemoved: number;
  errors: string[];
}> {
  const errors: string[] = [];
  let htmlFiles = 0;
  let cssFiles = 0;
  let jsFiles = 0;
  let totalRemoved = 0;

  // 재귀적으로 파일 처리
  async function processDir(dir: string): Promise<void> {
    const entries = fs.readdirSync(dir, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);

      if (entry.isDirectory()) {
        await processDir(fullPath);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();

        try {
          if (ext === '.html' || ext === '.htm') {
            const content = fs.readFileSync(fullPath, 'utf-8');
            const result = formatHTML(content, options);
            fs.writeFileSync(fullPath, result.content, 'utf-8');
            htmlFiles++;
            totalRemoved += result.removedCount;
            errors.push(...result.errors);
          } else if (ext === '.css') {
            const content = fs.readFileSync(fullPath, 'utf-8');
            const result = formatCSS(content, options);
            fs.writeFileSync(fullPath, result.content, 'utf-8');
            cssFiles++;
            totalRemoved += result.removedCount;
            errors.push(...result.errors);
          } else if (ext === '.js' && !entry.name.includes('.min.')) {
            const content = fs.readFileSync(fullPath, 'utf-8');
            const result = formatJS(content, options);
            fs.writeFileSync(fullPath, result.content, 'utf-8');
            jsFiles++;
            errors.push(...result.errors);
          }
        } catch (e) {
          errors.push(`Error processing ${fullPath}: ${e instanceof Error ? e.message : String(e)}`);
        }
      }
    }
  }

  await processDir(projectDir);

  return {
    htmlFiles,
    cssFiles,
    jsFiles,
    totalRemoved,
    errors,
  };
}

/**
 * 단일 파일 포맷팅
 */
export function formatFile(filePath: string, options: FormatOptions = {}): FormatResult {
  const ext = path.extname(filePath).toLowerCase();
  const content = fs.readFileSync(filePath, 'utf-8');

  let result: FormatResult;

  switch (ext) {
    case '.html':
    case '.htm':
      result = formatHTML(content, options);
      break;
    case '.css':
      result = formatCSS(content, options);
      break;
    case '.js':
      result = formatJS(content, options);
      break;
    default:
      return {
        content,
        removedCount: 0,
        formattedLines: content.split('\n').length,
        errors: [`Unsupported file type: ${ext}`],
      };
  }

  fs.writeFileSync(filePath, result.content, 'utf-8');
  return result;
}
