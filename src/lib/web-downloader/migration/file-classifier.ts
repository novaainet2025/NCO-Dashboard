/**
 * File Classifier - Phase 1-1
 *
 * 다운로드된 프로젝트 파일을 자동 분류
 * - minified: 압축된 JS/CSS 파일
 * - gsap: GSAP/ScrollTrigger 사용 파일
 * - css-in-js: styled-components/emotion 등 사용 파일
 * - dynamic-import: 동적 import 사용 파일
 * - normal: 일반 파일
 */

import * as fs from 'fs';
import * as path from 'path';

// ============================================
// Types
// ============================================

export type FileCategory =
  | 'minified'
  | 'gsap'
  | 'css-in-js'
  | 'dynamic-import'
  | 'browser-api'
  | 'normal';

export interface ClassifiedFile {
  path: string;
  relativePath: string;
  category: FileCategory;
  subcategories: string[];
  confidence: number; // 0-1
  details: {
    isMinified: boolean;
    hasGSAP: boolean;
    hasScrollTrigger: boolean;
    hasCSSInJS: string[]; // ['styled-components', 'emotion', etc.]
    hasDynamicImport: boolean;
    hasBrowserAPI: string[]; // ['window', 'document', 'localStorage', etc.]
    lineCount: number;
    avgLineLength: number;
  };
}

export interface ClassificationResult {
  projectPath: string;
  totalFiles: number;
  classifiedFiles: ClassifiedFile[];
  summary: {
    minified: number;
    gsap: number;
    cssInJs: number;
    dynamicImport: number;
    browserApi: number;
    normal: number;
  };
  warnings: string[];
}

export interface ClassifierOptions {
  extensions?: string[];
  excludePatterns?: RegExp[];
  maxFileSize?: number; // bytes
  onProgress?: (current: number, total: number, file: string) => void;
}

// ============================================
// Constants
// ============================================

const DEFAULT_EXTENSIONS = ['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs'];

const DEFAULT_EXCLUDE_PATTERNS = [
  /node_modules/,
  /\.next/,
  /\.git/,
  /dist/,
  /build/,
];

// GSAP 관련 패턴
const GSAP_PATTERNS = [
  /import\s+.*from\s+['"]gsap['"]/,
  /import\s+.*from\s+['"]@gsap/,
  /require\s*\(\s*['"]gsap['"]\s*\)/,
  /gsap\.(to|from|fromTo|set|timeline|registerPlugin)/,
  /ScrollTrigger/,
  /ScrollSmoother/,
  /SplitText/,
  /DrawSVGPlugin/,
  /MorphSVGPlugin/,
  /MotionPathPlugin/,
];

// CSS-in-JS 라이브러리 패턴
const CSS_IN_JS_PATTERNS: Record<string, RegExp[]> = {
  'styled-components': [
    /import\s+styled\s+from\s+['"]styled-components['"]/,
    /import\s+\{\s*styled.*\}\s+from\s+['"]styled-components['"]/,
    /styled\.[a-z]+`/,
    /styled\([^)]+\)`/,
  ],
  'emotion': [
    /import\s+.*from\s+['"]@emotion/,
    /css`/,
    /styled\.[a-z]+`/,
  ],
  'linaria': [
    /import\s+.*from\s+['"]linaria/,
    /css`/,
  ],
  'vanilla-extract': [
    /import\s+.*from\s+['"]@vanilla-extract/,
    /style\(\{/,
  ],
};

// 동적 import 패턴
const DYNAMIC_IMPORT_PATTERNS = [
  /import\s*\(/,
  /require\.ensure/,
  /System\.import/,
  /await\s+import\s*\(/,
];

// 브라우저 API 패턴
const BROWSER_API_PATTERNS: Record<string, RegExp> = {
  'window': /\bwindow\./,
  'document': /\bdocument\./,
  'localStorage': /\blocalStorage\./,
  'sessionStorage': /\bsessionStorage\./,
  'navigator': /\bnavigator\./,
  'location': /\blocation\.(href|pathname|search|hash)/,
  'history': /\bhistory\.(push|replace|back|forward)/,
  'fetch': /\bfetch\s*\(/,
  'XMLHttpRequest': /\bXMLHttpRequest/,
  'WebSocket': /\bWebSocket/,
  'IntersectionObserver': /\bIntersectionObserver/,
  'ResizeObserver': /\bResizeObserver/,
  'MutationObserver': /\bMutationObserver/,
};

// ============================================
// Classifier Class
// ============================================

export class FileClassifier {
  private options: Required<ClassifierOptions>;

  constructor(options: ClassifierOptions = {}) {
    this.options = {
      extensions: options.extensions || DEFAULT_EXTENSIONS,
      excludePatterns: options.excludePatterns || DEFAULT_EXCLUDE_PATTERNS,
      maxFileSize: options.maxFileSize || 5 * 1024 * 1024, // 5MB
      onProgress: options.onProgress || (() => {}),
    };
  }

  /**
   * 프로젝트 전체 파일 분류
   */
  async classifyProject(projectPath: string): Promise<ClassificationResult> {
    const warnings: string[] = [];
    const classifiedFiles: ClassifiedFile[] = [];

    // 파일 목록 수집
    const files = this.collectFiles(projectPath);
    const total = files.length;

    // 각 파일 분류
    for (let i = 0; i < files.length; i++) {
      const filePath = files[i];
      this.options.onProgress(i + 1, total, filePath);

      try {
        const classified = await this.classifyFile(filePath, projectPath);
        classifiedFiles.push(classified);
      } catch (error) {
        warnings.push(`Failed to classify ${filePath}: ${error}`);
      }
    }

    // 요약 생성
    const summary = this.generateSummary(classifiedFiles);

    return {
      projectPath,
      totalFiles: total,
      classifiedFiles,
      summary,
      warnings,
    };
  }

  /**
   * 단일 파일 분류
   */
  async classifyFile(filePath: string, basePath: string): Promise<ClassifiedFile> {
    const content = fs.readFileSync(filePath, 'utf-8');
    const relativePath = path.relative(basePath, filePath);

    const details = this.analyzeContent(content);
    const { category, subcategories, confidence } = this.determineCategory(details);

    return {
      path: filePath,
      relativePath,
      category,
      subcategories,
      confidence,
      details,
    };
  }

  /**
   * 파일 내용 분석
   */
  private analyzeContent(content: string): ClassifiedFile['details'] {
    const lines = content.split('\n');
    const lineCount = lines.length;
    const avgLineLength = content.length / Math.max(lineCount, 1);

    // Minified 감지 (평균 라인 길이가 매우 길거나, 라인 수가 적고 파일이 큰 경우)
    const isMinified = avgLineLength > 500 || (lineCount < 10 && content.length > 5000);

    // GSAP 감지
    const hasGSAP = GSAP_PATTERNS.some(pattern => pattern.test(content));
    const hasScrollTrigger = /ScrollTrigger/.test(content);

    // CSS-in-JS 감지
    const hasCSSInJS: string[] = [];
    for (const [lib, patterns] of Object.entries(CSS_IN_JS_PATTERNS)) {
      if (patterns.some(pattern => pattern.test(content))) {
        hasCSSInJS.push(lib);
      }
    }

    // 동적 import 감지
    const hasDynamicImport = DYNAMIC_IMPORT_PATTERNS.some(pattern => pattern.test(content));

    // 브라우저 API 감지
    const hasBrowserAPI: string[] = [];
    for (const [api, pattern] of Object.entries(BROWSER_API_PATTERNS)) {
      if (pattern.test(content)) {
        hasBrowserAPI.push(api);
      }
    }

    return {
      isMinified,
      hasGSAP,
      hasScrollTrigger,
      hasCSSInJS,
      hasDynamicImport,
      hasBrowserAPI,
      lineCount,
      avgLineLength,
    };
  }

  /**
   * 카테고리 결정
   */
  private determineCategory(details: ClassifiedFile['details']): {
    category: FileCategory;
    subcategories: string[];
    confidence: number;
  } {
    const subcategories: string[] = [];
    const confidence = 1.0;

    // 우선순위에 따라 카테고리 결정
    // 1. Minified (변환 불가능한 경우가 많음)
    if (details.isMinified) {
      return { category: 'minified', subcategories: ['compressed'], confidence: 0.9 };
    }

    // 2. GSAP (복잡한 애니메이션, AI 필요)
    if (details.hasGSAP || details.hasScrollTrigger) {
      if (details.hasScrollTrigger) subcategories.push('scrolltrigger');
      if (details.hasGSAP) subcategories.push('gsap');
      return { category: 'gsap', subcategories, confidence: 0.95 };
    }

    // 3. CSS-in-JS (SSR 설정 필요)
    if (details.hasCSSInJS.length > 0) {
      return {
        category: 'css-in-js',
        subcategories: details.hasCSSInJS,
        confidence: 0.9
      };
    }

    // 4. Dynamic Import (next/dynamic 변환 필요)
    if (details.hasDynamicImport) {
      return {
        category: 'dynamic-import',
        subcategories: ['lazy-loading'],
        confidence: 0.85
      };
    }

    // 5. Browser API (SSR 호환성 문제)
    if (details.hasBrowserAPI.length > 0) {
      return {
        category: 'browser-api',
        subcategories: details.hasBrowserAPI,
        confidence: 0.8
      };
    }

    // 6. Normal (자동 변환 가능)
    return { category: 'normal', subcategories: [], confidence: 1.0 };
  }

  /**
   * 파일 목록 수집
   */
  private collectFiles(dirPath: string): string[] {
    const files: string[] = [];

    const traverse = (currentPath: string) => {
      // 제외 패턴 체크
      if (this.options.excludePatterns.some(pattern => pattern.test(currentPath))) {
        return;
      }

      const stat = fs.statSync(currentPath);

      if (stat.isDirectory()) {
        const entries = fs.readdirSync(currentPath);
        for (const entry of entries) {
          traverse(path.join(currentPath, entry));
        }
      } else if (stat.isFile()) {
        const ext = path.extname(currentPath).toLowerCase();
        if (this.options.extensions.includes(ext)) {
          if (stat.size <= this.options.maxFileSize) {
            files.push(currentPath);
          }
        }
      }
    };

    traverse(dirPath);
    return files;
  }

  /**
   * 요약 생성
   */
  private generateSummary(files: ClassifiedFile[]): ClassificationResult['summary'] {
    return {
      minified: files.filter(f => f.category === 'minified').length,
      gsap: files.filter(f => f.category === 'gsap').length,
      cssInJs: files.filter(f => f.category === 'css-in-js').length,
      dynamicImport: files.filter(f => f.category === 'dynamic-import').length,
      browserApi: files.filter(f => f.category === 'browser-api').length,
      normal: files.filter(f => f.category === 'normal').length,
    };
  }
}

// ============================================
// Convenience Functions
// ============================================

/**
 * 프로젝트 분류 (간편 함수)
 */
export async function classifyProject(
  projectPath: string,
  options?: ClassifierOptions
): Promise<ClassificationResult> {
  const classifier = new FileClassifier(options);
  return classifier.classifyProject(projectPath);
}

/**
 * 단일 파일 분류 (간편 함수)
 */
export async function classifyFile(
  filePath: string,
  basePath?: string
): Promise<ClassifiedFile> {
  const classifier = new FileClassifier();
  return classifier.classifyFile(filePath, basePath || path.dirname(filePath));
}

/**
 * 카테고리별 파일 그룹화
 */
export function groupByCategory(
  result: ClassificationResult
): Record<FileCategory, ClassifiedFile[]> {
  const groups: Record<FileCategory, ClassifiedFile[]> = {
    minified: [],
    gsap: [],
    'css-in-js': [],
    'dynamic-import': [],
    'browser-api': [],
    normal: [],
  };

  for (const file of result.classifiedFiles) {
    groups[file.category].push(file);
  }

  return groups;
}

/**
 * AI 필요 파일 추출
 */
export function getAIRequiredFiles(result: ClassificationResult): ClassifiedFile[] {
  const aiCategories: FileCategory[] = ['minified', 'gsap', 'css-in-js'];
  return result.classifiedFiles.filter(f => aiCategories.includes(f.category));
}

/**
 * 스크립트 변환 가능 파일 추출
 */
export function getScriptConvertibleFiles(result: ClassificationResult): ClassifiedFile[] {
  const scriptCategories: FileCategory[] = ['dynamic-import', 'browser-api', 'normal'];
  return result.classifiedFiles.filter(f => scriptCategories.includes(f.category));
}
