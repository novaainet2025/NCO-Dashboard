/**
 * Error Auto-Fixer - Phase 4-2
 *
 * 빌드 에러 자동 수정
 * - 에러 패턴 인식
 * - 자동 수정 적용
 * - AI 수정 프롬프트 생성
 */

import * as fs from 'fs';
import * as path from 'path';
import { BuildError, BuildErrorType } from './build-validator';

// ============================================
// Types
// ============================================

export interface FixResult {
  error: BuildError;
  fixed: boolean;
  fixType: 'auto' | 'ai' | 'manual';
  originalContent?: string;
  fixedContent?: string;
  aiPrompt?: string;
  description: string;
}

export interface FixerOptions {
  dryRun?: boolean;
  maxFixes?: number;
  onProgress?: (error: BuildError, status: string) => void;
}

export interface FixPattern {
  errorType: BuildErrorType;
  pattern: RegExp;
  fix: (content: string, match: RegExpMatchArray, error: BuildError) => string;
  description: string;
}

// ============================================
// Auto-Fix Patterns
// ============================================

const AUTO_FIX_PATTERNS: FixPattern[] = [
  // 1. 'use client' 누락
  {
    errorType: 'client-component',
    pattern: /You're importing a component that needs|useState|useEffect.*server component/gi,
    fix: (content) => {
      if (!content.includes("'use client'")) {
        return "'use client';\n\n" + content;
      }
      return content;
    },
    description: "'use client' 지시자 추가",
  },

  // 2. class → className
  {
    errorType: 'jsx-error',
    pattern: /\bclass=/g,
    fix: (content) => content.replace(/\bclass=/g, 'className='),
    description: 'class → className 변환',
  },

  // 3. for → htmlFor
  {
    errorType: 'jsx-error',
    pattern: /\bfor=/g,
    fix: (content) => content.replace(/\bfor=/g, 'htmlFor='),
    description: 'for → htmlFor 변환',
  },

  // 4. Self-closing tags
  {
    errorType: 'jsx-error',
    pattern: /<(br|hr|img|input|meta|link)([^>]*)(?<!\/)>/gi,
    fix: (content) => content.replace(/<(br|hr|img|input|meta|link)([^>]*)(?<!\/)>/gi, '<$1$2 />'),
    description: 'Self-closing 태그 수정',
  },

  // 5. HTML comments
  {
    errorType: 'jsx-error',
    pattern: /<!--(.+?)-->/g,
    fix: (content) => content.replace(/<!--(.+?)-->/g, '{/* $1 */}'),
    description: 'HTML 주석 → JSX 주석 변환',
  },

  // 6. Inline style string
  {
    errorType: 'jsx-error',
    pattern: /style="([^"]+)"/g,
    fix: (content) => {
      return content.replace(/style="([^"]+)"/g, (match, styleStr) => {
        try {
          const parts = styleStr.split(';').filter((s: string) => s.trim());
          const obj: Record<string, string> = {};
          for (const part of parts) {
            const [key, value] = part.split(':').map((s: string) => s.trim());
            if (key && value) {
              const camelKey = key.replace(/-([a-z])/g, (_: string, c: string) => c.toUpperCase());
              obj[camelKey] = value;
            }
          }
          return `style={${JSON.stringify(obj)}}`;
        } catch {
          return match;
        }
      });
    },
    description: 'Inline style 문자열 → 객체 변환',
  },

  // 7. Missing React import (React 17+)
  {
    errorType: 'module-not-found',
    pattern: /React is not defined/gi,
    fix: (content) => {
      if (!content.includes("import React") && !content.includes("'use client'")) {
        return "import React from 'react';\n" + content;
      }
      return content;
    },
    description: 'React import 추가',
  },

  // 8. onclick → onClick
  {
    errorType: 'jsx-error',
    pattern: /\bonclick=/gi,
    fix: (content) => content.replace(/\bonclick=/gi, 'onClick='),
    description: 'onclick → onClick 변환',
  },

  // 9. onchange → onChange
  {
    errorType: 'jsx-error',
    pattern: /\bonchange=/gi,
    fix: (content) => content.replace(/\bonchange=/gi, 'onChange='),
    description: 'onchange → onChange 변환',
  },

  // 10. tabindex → tabIndex
  {
    errorType: 'jsx-error',
    pattern: /\btabindex=/gi,
    fix: (content) => content.replace(/\btabindex=/gi, 'tabIndex='),
    description: 'tabindex → tabIndex 변환',
  },

  // 11. SVG stroke-width
  {
    errorType: 'jsx-error',
    pattern: /\bstroke-width=/g,
    fix: (content) => content.replace(/\bstroke-width=/g, 'strokeWidth='),
    description: 'stroke-width → strokeWidth 변환',
  },

  // 12. SVG fill-rule
  {
    errorType: 'jsx-error',
    pattern: /\bfill-rule=/g,
    fix: (content) => content.replace(/\bfill-rule=/g, 'fillRule='),
    description: 'fill-rule → fillRule 변환',
  },
];

// ============================================
// Error Auto-Fixer Class
// ============================================

export class ErrorAutoFixer {
  private options: Required<FixerOptions>;
  private fixPatterns: FixPattern[];

  constructor(options: FixerOptions = {}) {
    this.options = {
      dryRun: options.dryRun ?? false,
      maxFixes: options.maxFixes ?? 100,
      onProgress: options.onProgress || (() => {}),
    };
    this.fixPatterns = AUTO_FIX_PATTERNS;
  }

  /**
   * 단일 에러 수정 시도
   */
  async fixError(error: BuildError, projectPath: string): Promise<FixResult> {
    // 파일이 없으면 AI 수정 필요
    if (!error.file) {
      return {
        error,
        fixed: false,
        fixType: 'ai',
        aiPrompt: this.generateAIPrompt(error),
        description: '파일 경로 없음 - AI 분석 필요',
      };
    }

    const filePath = path.isAbsolute(error.file)
      ? error.file
      : path.join(projectPath, error.file);

    if (!fs.existsSync(filePath)) {
      return {
        error,
        fixed: false,
        fixType: 'manual',
        description: `파일 없음: ${filePath}`,
      };
    }

    const content = fs.readFileSync(filePath, 'utf-8');
    let fixedContent = content;
    let fixed = false;
    let description = '';

    // 자동 수정 패턴 적용
    for (const pattern of this.fixPatterns) {
      if (pattern.errorType === error.type || pattern.pattern.test(error.message)) {
        const before = fixedContent;
        fixedContent = pattern.fix(fixedContent, [] as unknown as RegExpMatchArray, error);
        if (before !== fixedContent) {
          fixed = true;
          description = pattern.description;
          break;
        }
      }
    }

    if (fixed) {
      this.options.onProgress(error, 'auto-fixed');

      if (!this.options.dryRun) {
        fs.writeFileSync(filePath, fixedContent);
      }

      return {
        error,
        fixed: true,
        fixType: 'auto',
        originalContent: content,
        fixedContent,
        description,
      };
    }

    // 자동 수정 불가 → AI 프롬프트 생성
    return {
      error,
      fixed: false,
      fixType: 'ai',
      aiPrompt: this.generateAIPrompt(error, content),
      description: '자동 수정 불가 - AI 분석 필요',
    };
  }

  /**
   * 여러 에러 일괄 수정
   */
  async fixErrors(errors: BuildError[], projectPath: string): Promise<{
    results: FixResult[];
    summary: {
      total: number;
      autoFixed: number;
      aiNeeded: number;
      manualNeeded: number;
    };
  }> {
    const results: FixResult[] = [];
    let autoFixed = 0;
    let aiNeeded = 0;
    let manualNeeded = 0;

    for (const error of errors.slice(0, this.options.maxFixes)) {
      const result = await this.fixError(error, projectPath);
      results.push(result);

      switch (result.fixType) {
        case 'auto':
          if (result.fixed) autoFixed++;
          break;
        case 'ai':
          aiNeeded++;
          break;
        case 'manual':
          manualNeeded++;
          break;
      }
    }

    return {
      results,
      summary: {
        total: results.length,
        autoFixed,
        aiNeeded,
        manualNeeded,
      },
    };
  }

  /**
   * AI 수정 프롬프트 생성
   */
  private generateAIPrompt(error: BuildError, content?: string): string {
    let prompt = `# Next.js 빌드 에러 수정 요청\n\n`;

    prompt += `## 에러 정보\n`;
    prompt += `- 타입: ${error.type}\n`;
    prompt += `- 메시지: ${error.message}\n`;
    if (error.file) prompt += `- 파일: ${error.file}\n`;
    if (error.line) prompt += `- 라인: ${error.line}\n`;
    if (error.code) prompt += `- 코드: ${error.code}\n`;
    if (error.suggestion) prompt += `- 힌트: ${error.suggestion}\n`;
    prompt += '\n';

    if (content) {
      const lines = content.split('\n');
      const errorLine = error.line || 1;
      const start = Math.max(0, errorLine - 5);
      const end = Math.min(lines.length, errorLine + 5);
      const context = lines.slice(start, end).map((line, i) => {
        const lineNum = start + i + 1;
        const marker = lineNum === errorLine ? '>>> ' : '    ';
        return `${marker}${lineNum}: ${line}`;
      }).join('\n');

      prompt += `## 에러 주변 코드\n\`\`\`\n${context}\n\`\`\`\n\n`;
    }

    prompt += `## 요청\n`;
    prompt += `위 에러를 수정하는 코드를 작성해주세요.\n`;
    prompt += `Next.js App Router와 React 18 패턴을 따라주세요.\n`;

    return prompt;
  }

  /**
   * 프로젝트 전체 자동 수정 (에러 없이 선제적으로)
   */
  async preemptiveFix(projectPath: string): Promise<{
    files: { path: string; changes: string[] }[];
    totalChanges: number;
  }> {
    const files = this.collectFiles(projectPath);
    const results: { path: string; changes: string[] }[] = [];
    let totalChanges = 0;

    for (const file of files) {
      const content = fs.readFileSync(file, 'utf-8');
      let fixed = content;
      const changes: string[] = [];

      for (const pattern of this.fixPatterns) {
        if (pattern.pattern.test(fixed)) {
          const before = fixed;
          fixed = pattern.fix(fixed, [] as unknown as RegExpMatchArray, {} as BuildError);
          if (before !== fixed) {
            changes.push(pattern.description);
            totalChanges++;
          }
        }
      }

      if (changes.length > 0) {
        if (!this.options.dryRun) {
          fs.writeFileSync(file, fixed);
        }
        results.push({ path: file, changes });
      }
    }

    return { files: results, totalChanges };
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
        if (['.js', '.jsx', '.ts', '.tsx'].includes(ext)) {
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

export async function autoFixErrors(
  errors: BuildError[],
  projectPath: string,
  options?: FixerOptions
): Promise<{
  results: FixResult[];
  summary: {
    total: number;
    autoFixed: number;
    aiNeeded: number;
    manualNeeded: number;
  };
}> {
  const fixer = new ErrorAutoFixer(options);
  return fixer.fixErrors(errors, projectPath);
}

export async function preemptiveAutoFix(
  projectPath: string,
  options?: FixerOptions
): Promise<{
  files: { path: string; changes: string[] }[];
  totalChanges: number;
}> {
  const fixer = new ErrorAutoFixer(options);
  return fixer.preemptiveFix(projectPath);
}

/**
 * 수정 리포트 생성
 */
export function generateFixReport(results: FixResult[]): string {
  let report = `# 에러 수정 리포트\n\n`;

  const autoFixed = results.filter(r => r.fixed && r.fixType === 'auto');
  const aiNeeded = results.filter(r => r.fixType === 'ai');
  const manual = results.filter(r => r.fixType === 'manual');

  report += `## 요약\n\n`;
  report += `- 총 에러: ${results.length}개\n`;
  report += `- 자동 수정: ${autoFixed.length}개\n`;
  report += `- AI 필요: ${aiNeeded.length}개\n`;
  report += `- 수동 필요: ${manual.length}개\n\n`;

  if (autoFixed.length > 0) {
    report += `## 자동 수정됨\n\n`;
    for (const result of autoFixed) {
      report += `- ${result.error.file}: ${result.description}\n`;
    }
    report += '\n';
  }

  if (aiNeeded.length > 0) {
    report += `## AI 수정 필요\n\n`;
    for (const result of aiNeeded.slice(0, 10)) {
      report += `### ${result.error.file || 'Unknown'}\n`;
      report += `- 에러: ${result.error.message}\n`;
      report += `- 타입: ${result.error.type}\n\n`;
    }
  }

  return report;
}
