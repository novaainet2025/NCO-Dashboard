/**
 * Minified File Rewriter - Phase 3-4
 *
 * Minified 파일을 AI로 재작성
 * - 코드 분석 및 목적 파악
 * - 가독성 있는 코드로 재생성
 * - Next.js 패턴 적용
 */

import * as fs from 'fs';
import * as path from 'path';

// ============================================
// Types
// ============================================

export interface MinifiedAnalysis {
  filePath: string;
  isMinified: boolean;
  size: number;
  lineCount: number;
  avgLineLength: number;
  hasSourceMap: boolean;
  estimatedType: MinifiedFileType;
  complexity: 'simple' | 'moderate' | 'complex';
  rewritePriority: number; // 1-10
}

export type MinifiedFileType =
  | 'library'
  | 'framework'
  | 'utility'
  | 'component'
  | 'page'
  | 'config'
  | 'unknown';

export interface RewriteResult {
  filePath: string;
  originalContent: string;
  analysis: MinifiedAnalysis;
  aiPrompt: string;
  rewrittenContent?: string;
  success: boolean;
  error?: string;
}

export interface MinifiedRewriterOptions {
  minLineLength?: number; // Minified 판단 기준 (기본 500)
  maxFileSize?: number; // 최대 처리 크기 (기본 1MB)
  skipLibraries?: boolean;
  onProgress?: (file: string, status: string) => void;
}

// ============================================
// Minified 패턴 감지
// ============================================

const MINIFIED_INDICATORS = {
  // 매우 긴 라인
  longLines: (avgLength: number) => avgLength > 500,

  // 짧은 변수명 패턴
  shortVarNames: /\b([a-z])\s*[=,\(\)]/g,

  // 공백 제거 패턴
  noSpaces: /[;\{\}]\s*[a-zA-Z]/g,

  // 연속된 함수 호출
  chainedCalls: /\)\s*\.\s*\w+\s*\(/g,

  // 압축된 조건문
  compressedTernary: /\?[^:]+:[^;]+;/g,
};

// 라이브러리 감지 패턴
const LIBRARY_PATTERNS = {
  react: /React\.|ReactDOM\.|__react/i,
  vue: /Vue\.|__vue/i,
  angular: /angular\.|ng\./i,
  jquery: /jQuery|\$\.\w+/,
  lodash: /_\.\w+|lodash/i,
  gsap: /gsap|TweenMax|ScrollTrigger/i,
  framer: /framer-motion|motion\./i,
  three: /THREE\.|three\.js/i,
};

// ============================================
// Minified Rewriter Class
// ============================================

export class MinifiedRewriter {
  private options: Required<MinifiedRewriterOptions>;

  constructor(options: MinifiedRewriterOptions = {}) {
    this.options = {
      minLineLength: options.minLineLength ?? 500,
      maxFileSize: options.maxFileSize ?? 1024 * 1024, // 1MB
      skipLibraries: options.skipLibraries ?? true,
      onProgress: options.onProgress || (() => {}),
    };
  }

  /**
   * Minified 여부 분석
   */
  analyzeFile(filePath: string): MinifiedAnalysis {
    const content = fs.readFileSync(filePath, 'utf-8');
    const stats = fs.statSync(filePath);
    const lines = content.split('\n');
    const avgLineLength = content.length / Math.max(lines.length, 1);

    const isMinified =
      avgLineLength > this.options.minLineLength ||
      (lines.length < 10 && content.length > 5000);

    // Source map 확인
    const hasSourceMap =
      content.includes('//# sourceMappingURL=') ||
      fs.existsSync(filePath + '.map');

    // 파일 타입 추정
    const estimatedType = this.estimateFileType(content, filePath);

    // 복잡도 계산
    const complexity = this.calculateComplexity(content);

    // 재작성 우선순위 (1-10)
    const rewritePriority = this.calculatePriority(
      isMinified,
      estimatedType,
      complexity,
      stats.size
    );

    return {
      filePath,
      isMinified,
      size: stats.size,
      lineCount: lines.length,
      avgLineLength,
      hasSourceMap,
      estimatedType,
      complexity,
      rewritePriority,
    };
  }

  /**
   * 파일 타입 추정
   */
  private estimateFileType(content: string, filePath: string): MinifiedFileType {
    const filename = path.basename(filePath).toLowerCase();

    // 파일명으로 추정
    if (filename.includes('vendor') || filename.includes('lib')) {
      return 'library';
    }
    if (filename.includes('react') || filename.includes('vue') || filename.includes('angular')) {
      return 'framework';
    }
    if (filename.includes('util') || filename.includes('helper')) {
      return 'utility';
    }
    if (filename.includes('page') || filename.includes('route')) {
      return 'page';
    }
    if (filename.includes('config') || filename.includes('setting')) {
      return 'config';
    }

    // 내용으로 추정
    for (const [lib, pattern] of Object.entries(LIBRARY_PATTERNS)) {
      if (pattern.test(content)) {
        return lib === 'react' || lib === 'vue' || lib === 'angular'
          ? 'framework'
          : 'library';
      }
    }

    // 컴포넌트 패턴 확인
    if (/export\s+(default\s+)?function\s+\w+|const\s+\w+\s*=\s*\([^)]*\)\s*=>/g.test(content)) {
      return 'component';
    }

    return 'unknown';
  }

  /**
   * 복잡도 계산
   */
  private calculateComplexity(content: string): 'simple' | 'moderate' | 'complex' {
    const functionCount = (content.match(/function\s*\(|=>\s*\{/g) || []).length;
    const classCount = (content.match(/class\s+\w+/g) || []).length;
    const importCount = (content.match(/import\s+|require\s*\(/g) || []).length;

    const score = functionCount * 1 + classCount * 3 + importCount * 0.5;

    if (score > 50) return 'complex';
    if (score > 15) return 'moderate';
    return 'simple';
  }

  /**
   * 재작성 우선순위 계산
   */
  private calculatePriority(
    isMinified: boolean,
    type: MinifiedFileType,
    complexity: string,
    size: number
  ): number {
    if (!isMinified) return 0;

    let priority = 5;

    // 타입별 가중치
    switch (type) {
      case 'library':
      case 'framework':
        priority -= 3; // 라이브러리는 낮은 우선순위
        break;
      case 'component':
      case 'page':
        priority += 2; // 컴포넌트/페이지는 높은 우선순위
        break;
      case 'utility':
        priority += 1;
        break;
    }

    // 복잡도 가중치
    switch (complexity) {
      case 'simple':
        priority += 2;
        break;
      case 'moderate':
        priority += 1;
        break;
      case 'complex':
        priority -= 1;
        break;
    }

    // 크기 가중치 (작을수록 우선)
    if (size < 10000) priority += 1;
    if (size > 100000) priority -= 2;

    return Math.max(1, Math.min(10, priority));
  }

  /**
   * AI 재작성 프롬프트 생성
   */
  generateRewritePrompt(analysis: MinifiedAnalysis, content: string): string {
    const truncatedContent = content.length > 10000
      ? content.slice(0, 10000) + '\n// ... (truncated)'
      : content;

    return `
# Minified 코드 재작성 요청

## 파일 정보
- 파일: ${analysis.filePath}
- 크기: ${(analysis.size / 1024).toFixed(1)}KB
- 라인 수: ${analysis.lineCount}
- 평균 라인 길이: ${analysis.avgLineLength.toFixed(0)}
- 추정 타입: ${analysis.estimatedType}
- 복잡도: ${analysis.complexity}
- Source Map: ${analysis.hasSourceMap ? '있음' : '없음'}

## 재작성 요구사항
1. Minified 코드를 가독성 있는 코드로 재작성
2. 적절한 변수명과 함수명 사용
3. 주석 추가로 로직 설명
4. Next.js App Router 패턴 적용
5. TypeScript 타입 추가 (가능한 경우)
6. 불필요한 코드 제거

## 출력 형식
- 깔끔하게 포맷팅된 코드
- JSDoc 스타일 주석
- ESLint/Prettier 호환

## 원본 Minified 코드
\`\`\`javascript
${truncatedContent}
\`\`\`

## 재작성된 코드를 작성해주세요.
`;
  }

  /**
   * 단일 파일 처리
   */
  processFile(filePath: string): RewriteResult {
    try {
      const content = fs.readFileSync(filePath, 'utf-8');
      const analysis = this.analyzeFile(filePath);

      // Minified가 아니면 스킵
      if (!analysis.isMinified) {
        return {
          filePath,
          originalContent: content,
          analysis,
          aiPrompt: '',
          success: true,
        };
      }

      // 라이브러리 스킵 옵션
      if (this.options.skipLibraries &&
          (analysis.estimatedType === 'library' || analysis.estimatedType === 'framework')) {
        return {
          filePath,
          originalContent: content,
          analysis,
          aiPrompt: '',
          success: true,
        };
      }

      // 크기 제한
      if (analysis.size > this.options.maxFileSize) {
        return {
          filePath,
          originalContent: content,
          analysis,
          aiPrompt: '',
          success: false,
          error: `파일 크기가 제한(${this.options.maxFileSize / 1024}KB)을 초과합니다.`,
        };
      }

      // AI 프롬프트 생성
      const aiPrompt = this.generateRewritePrompt(analysis, content);

      this.options.onProgress(filePath, 'analyzed');

      return {
        filePath,
        originalContent: content,
        analysis,
        aiPrompt,
        success: true,
      };
    } catch (error) {
      return {
        filePath,
        originalContent: '',
        analysis: {
          filePath,
          isMinified: false,
          size: 0,
          lineCount: 0,
          avgLineLength: 0,
          hasSourceMap: false,
          estimatedType: 'unknown',
          complexity: 'simple',
          rewritePriority: 0,
        },
        aiPrompt: '',
        success: false,
        error: String(error),
      };
    }
  }

  /**
   * 프로젝트 전체 분석
   */
  async analyzeProject(projectPath: string): Promise<{
    results: RewriteResult[];
    summary: {
      total: number;
      minified: number;
      toRewrite: number;
      skipped: number;
      byType: Record<MinifiedFileType, number>;
    };
  }> {
    const files = this.collectFiles(projectPath);
    const results: RewriteResult[] = [];
    const byType: Record<MinifiedFileType, number> = {
      library: 0,
      framework: 0,
      utility: 0,
      component: 0,
      page: 0,
      config: 0,
      unknown: 0,
    };

    for (const file of files) {
      const result = this.processFile(file);
      results.push(result);

      if (result.analysis.isMinified) {
        byType[result.analysis.estimatedType]++;
      }
    }

    const minified = results.filter(r => r.analysis.isMinified);
    const toRewrite = minified.filter(r => r.aiPrompt.length > 0);
    const skipped = minified.filter(r => r.aiPrompt.length === 0);

    return {
      results,
      summary: {
        total: results.length,
        minified: minified.length,
        toRewrite: toRewrite.length,
        skipped: skipped.length,
        byType,
      },
    };
  }

  /**
   * 파일 수집
   */
  private collectFiles(dirPath: string): string[] {
    const files: string[] = [];

    const traverse = (currentPath: string) => {
      if (!fs.existsSync(currentPath)) return;

      const stat = fs.statSync(currentPath);
      if (stat.isDirectory()) {
        if (['node_modules', '.next', '.git', 'dist', 'build'].includes(path.basename(currentPath))) {
          return;
        }
        const entries = fs.readdirSync(currentPath);
        for (const entry of entries) {
          traverse(path.join(currentPath, entry));
        }
      } else if (stat.isFile()) {
        const ext = path.extname(currentPath);
        if (['.js', '.jsx', '.ts', '.tsx', '.mjs'].includes(ext)) {
          files.push(currentPath);
        }
      }
    };

    traverse(dirPath);
    return files;
  }
}

// ============================================
// Convenience Functions
// ============================================

export function analyzeMinifiedFile(
  filePath: string,
  options?: MinifiedRewriterOptions
): MinifiedAnalysis {
  const rewriter = new MinifiedRewriter(options);
  return rewriter.analyzeFile(filePath);
}

export function processMinifiedFile(
  filePath: string,
  options?: MinifiedRewriterOptions
): RewriteResult {
  const rewriter = new MinifiedRewriter(options);
  return rewriter.processFile(filePath);
}

export async function analyzeProjectMinified(
  projectPath: string,
  options?: MinifiedRewriterOptions
): Promise<{
  results: RewriteResult[];
  summary: {
    total: number;
    minified: number;
    toRewrite: number;
    skipped: number;
    byType: Record<MinifiedFileType, number>;
  };
}> {
  const rewriter = new MinifiedRewriter(options);
  return rewriter.analyzeProject(projectPath);
}

/**
 * 재작성 리포트 생성
 */
export function generateMinifiedReport(
  results: RewriteResult[],
  summary: {
    total: number;
    minified: number;
    toRewrite: number;
    skipped: number;
    byType: Record<MinifiedFileType, number>;
  }
): string {
  let report = `# Minified 파일 분석 리포트\n\n`;

  report += `## 요약\n\n`;
  report += `- 총 파일: ${summary.total}개\n`;
  report += `- Minified: ${summary.minified}개 (${((summary.minified / summary.total) * 100).toFixed(1)}%)\n`;
  report += `- 재작성 대상: ${summary.toRewrite}개\n`;
  report += `- 스킵: ${summary.skipped}개 (라이브러리/크기초과)\n\n`;

  report += `## 파일 타입별\n\n`;
  for (const [type, count] of Object.entries(summary.byType)) {
    if (count > 0) {
      report += `- ${type}: ${count}개\n`;
    }
  }
  report += '\n';

  // 재작성 대상 파일 목록
  const toRewrite = results.filter(r => r.aiPrompt.length > 0);
  if (toRewrite.length > 0) {
    report += `## 재작성 대상 파일 (우선순위순)\n\n`;
    const sorted = toRewrite.sort((a, b) => b.analysis.rewritePriority - a.analysis.rewritePriority);
    for (const result of sorted.slice(0, 20)) {
      report += `### ${result.filePath}\n`;
      report += `- 우선순위: ${result.analysis.rewritePriority}/10\n`;
      report += `- 타입: ${result.analysis.estimatedType}\n`;
      report += `- 복잡도: ${result.analysis.complexity}\n`;
      report += `- 크기: ${(result.analysis.size / 1024).toFixed(1)}KB\n\n`;
    }
  }

  return report;
}

/**
 * Beautify 시도 (기본 포맷팅)
 */
export function basicBeautify(minifiedCode: string): string {
  let result = minifiedCode;

  // 기본적인 줄바꿈 추가
  result = result.replace(/;/g, ';\n');
  result = result.replace(/\{/g, ' {\n');
  result = result.replace(/\}/g, '\n}\n');

  // 연속 공백 제거
  result = result.replace(/\n\s*\n/g, '\n');

  return result;
}
