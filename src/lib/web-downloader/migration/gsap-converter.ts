/**
import { Import } from 'lucide-react';

 * GSAP/ScrollTrigger Converter - Phase 3-1
 *
 * GSAP 애니메이션을 Next.js/React 환경에 맞게 변환
 * - gsap → useGSAP hook
 * - ScrollTrigger → client component 분리
 * - Timeline → useRef 패턴
 */

import * as fs from 'fs';
import * as path from 'path';

// ============================================
// Types
// ============================================

export interface GSAPConvertResult {
  filePath: string;
  originalContent: string;
  convertedContent: string;
  changes: GSAPChange[];
  warnings: string[];
  requiresAI: boolean;
  success: boolean;
  error?: string;
}

export interface GSAPChange {
  line: number;
  type: GSAPChangeType;
  original: string;
  converted: string;
  description: string;
}

export type GSAPChangeType =
  | 'import-gsap'
  | 'import-scrolltrigger'
  | 'use-client-directive'
  | 'gsap-to-hook'
  | 'timeline-to-ref'
  | 'scrolltrigger-cleanup'
  | 'register-plugin'
  | 'effect-wrapper';

export interface GSAPConverterOptions {
  useGSAPHook?: boolean;
  addClientDirective?: boolean;
  extractToComponent?: boolean;
  onProgress?: (file: string, status: string) => void;
}

// ============================================
// GSAP 패턴 정의
// ============================================

const GSAP_PATTERNS = {
  // Import 패턴
  imports: {
    gsap: /import\s+(?:\{[^}]*gsap[^}]*\}|gsap)\s+from\s+['"]gsap['"]/g,
    scrollTrigger: /import\s+(?:\{[^}]*ScrollTrigger[^}]*\}|ScrollTrigger)\s+from\s+['"]gsap\/ScrollTrigger['"]/g,
    scrollSmoother: /import\s+(?:\{[^}]*ScrollSmoother[^}]*\}|ScrollSmoother)\s+from\s+['"]gsap\/ScrollSmoother['"]/g,
    splitText: /import\s+(?:\{[^}]*SplitText[^}]*\}|SplitText)\s+from\s+['"]gsap\/SplitText['"]/g,
  },

  // GSAP 메서드 패턴
  methods: {
    gsapTo: /gsap\.to\s*\(/g,
    gsapFrom: /gsap\.from\s*\(/g,
    gsapFromTo: /gsap\.fromTo\s*\(/g,
    gsapSet: /gsap\.set\s*\(/g,
    gsapTimeline: /gsap\.timeline\s*\(/g,
    gsapRegisterPlugin: /gsap\.registerPlugin\s*\(/g,
  },

  // ScrollTrigger 패턴
  scrollTrigger: {
    create: /ScrollTrigger\.create\s*\(/g,
    batch: /ScrollTrigger\.batch\s*\(/g,
    scrollerProxy: /ScrollTrigger\.scrollerProxy\s*\(/g,
    refresh: /ScrollTrigger\.refresh\s*\(/g,
    getAll: /ScrollTrigger\.getAll\s*\(/g,
    kill: /ScrollTrigger\.kill\s*\(/g,
  },

  // 인라인 ScrollTrigger 옵션
  inlineScrollTrigger: /scrollTrigger:\s*\{[^}]+\}/g,
};

// ============================================
// useGSAP 훅 템플릿
// ============================================

const USE_GSAP_TEMPLATE = `
'use client';

import { useRef, useLayoutEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

// GSAP 플러그인 등록
if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

/**
 * useGSAP Hook - GSAP 애니메이션을 React에서 안전하게 사용
 */
export function useGSAP(
  callback: (gsap: typeof gsap) => void,
  deps: React.DependencyList = []
) {
  const containerRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (typeof window === 'undefined') return;

    const ctx = gsap.context(() => {
      callback(gsap);
    }, containerRef);

    return () => ctx.revert();
  }, deps);

  return containerRef;
}
`;

// ============================================
// GSAP Converter Class
// ============================================

export class GSAPConverter {
  private options: Required<GSAPConverterOptions>;

  constructor(options: GSAPConverterOptions = {}) {
    this.options = {
      useGSAPHook: options.useGSAPHook ?? true,
      addClientDirective: options.addClientDirective ?? true,
      extractToComponent: options.extractToComponent ?? false,
      onProgress: options.onProgress || (() => {}),
    };
  }

  /**
   * GSAP 사용 여부 감지
   */
  detectGSAP(content: string): {
    hasGSAP: boolean;
    hasScrollTrigger: boolean;
    hasScrollSmoother: boolean;
    hasSplitText: boolean;
    complexity: 'low' | 'medium' | 'high';
  } {
    const hasGSAP =
      GSAP_PATTERNS.imports.gsap.test(content) ||
      /\bgsap\./g.test(content);

    const hasScrollTrigger =
      GSAP_PATTERNS.imports.scrollTrigger.test(content) ||
      /ScrollTrigger/g.test(content);

    const hasScrollSmoother =
      GSAP_PATTERNS.imports.scrollSmoother.test(content) ||
      /ScrollSmoother/g.test(content);

    const hasSplitText =
      GSAP_PATTERNS.imports.splitText.test(content) ||
      /SplitText/g.test(content);

    // 복잡도 계산
    let complexity: 'low' | 'medium' | 'high' = 'low';
    const methodCount =
      (content.match(/gsap\.(to|from|fromTo|set|timeline)/g) || []).length;
    const scrollTriggerCount =
      (content.match(/ScrollTrigger/g) || []).length;

    if (methodCount > 10 || scrollTriggerCount > 5 || hasScrollSmoother) {
      complexity = 'high';
    } else if (methodCount > 3 || scrollTriggerCount > 1) {
      complexity = 'medium';
    }

    return {
      hasGSAP,
      hasScrollTrigger,
      hasScrollSmoother,
      hasSplitText,
      complexity,
    };
  }

  /**
   * 단일 파일 변환
   */
  convertFile(filePath: string): GSAPConvertResult {
    try {
      const content = fs.readFileSync(filePath, 'utf-8');
      const detection = this.detectGSAP(content);

      if (!detection.hasGSAP && !detection.hasScrollTrigger) {
        return {
          filePath,
          originalContent: content,
          convertedContent: content,
          changes: [],
          warnings: [],
          requiresAI: false,
          success: true,
        };
      }

      const changes: GSAPChange[] = [];
      const warnings: string[] = [];
      let converted = content;

      // 1. 'use client' 추가
      if (this.options.addClientDirective && !content.includes("'use client'")) {
        converted = "'use client';\n\n" + converted;
        changes.push({
          line: 1,
          type: 'use-client-directive',
          original: '',
          converted: "'use client';",
          description: 'Client component 지시자 추가',
        });
      }

      // 2. Import 변환
      converted = this.convertImports(converted, changes);

      // 3. GSAP registerPlugin 추가
      if (detection.hasScrollTrigger && !content.includes('registerPlugin')) {
        const importEnd = this.findImportEnd(converted);
        const registerCode = `
// GSAP 플러그인 등록
if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}
`;
        converted =
          converted.slice(0, importEnd) +
          registerCode +
          converted.slice(importEnd);

        changes.push({
          line: this.getLineNumber(converted, importEnd),
          type: 'register-plugin',
          original: '',
          converted: 'gsap.registerPlugin(ScrollTrigger)',
          description: 'ScrollTrigger 플러그인 등록 추가',
        });
      }

      // 4. useLayoutEffect로 래핑 필요 확인
      if (this.needsEffectWrapper(content)) {
        warnings.push('GSAP 코드가 useLayoutEffect/useGSAP로 래핑되어야 합니다.');
      }

      // 5. 클린업 코드 확인
      if (detection.hasScrollTrigger && !content.includes('ScrollTrigger.kill')) {
        warnings.push('ScrollTrigger 클린업이 필요합니다: useEffect return에서 ScrollTrigger.kill() 호출');
      }

      // 6. 복잡도가 높으면 AI 변환 필요
      const requiresAI = detection.complexity === 'high' || detection.hasScrollSmoother;

      if (requiresAI) {
        warnings.push('복잡한 GSAP 코드입니다. AI 기반 정밀 변환을 권장합니다.');
      }

      this.options.onProgress(filePath, 'converted');

      return {
        filePath,
        originalContent: content,
        convertedContent: converted,
        changes,
        warnings,
        requiresAI,
        success: true,
      };
    } catch (error) {
      return {
        filePath,
        originalContent: '',
        convertedContent: '',
        changes: [],
        warnings: [],
        requiresAI: true,
        success: false,
        error: String(error),
      };
    }
  }

  /**
   * Import 문 변환
   */
  private convertImports(content: string, changes: GSAPChange[]): string {
    let result = content;

    // gsap import 정규화
    if (!result.includes("from 'gsap'") && /\bgsap\./g.test(result)) {
      const importPos = result.indexOf('import');
      if (importPos !== -1) {
        const insertCode = "import gsap from 'gsap';\n";
        result = result.slice(0, importPos) + insertCode + result.slice(importPos);
        changes.push({
          line: 1,
          type: 'import-gsap',
          original: '',
          converted: insertCode.trim(),
          description: 'GSAP import 추가',
        });
      }
    }

    // ScrollTrigger import 정규화
    if (!result.includes("from 'gsap/ScrollTrigger'") && /ScrollTrigger/g.test(result)) {
      const gsapImportMatch = result.match(/import\s+gsap\s+from\s+['"]gsap['"]/);
      if (gsapImportMatch) {
        const insertPos = result.indexOf(gsapImportMatch[0]) + gsapImportMatch[0].length;
        const insertCode = "\nimport { ScrollTrigger } from 'gsap/ScrollTrigger';";
        result = result.slice(0, insertPos) + insertCode + result.slice(insertPos);
        changes.push({
          line: 1,
          type: 'import-scrolltrigger',
          original: '',
          converted: insertCode.trim(),
          description: 'ScrollTrigger import 추가',
        });
      }
    }

    return result;
  }

  /**
   * Import 끝 위치 찾기
   */
  private findImportEnd(content: string): number {
    const lines = content.split('\n');
    let lastImportLine = 0;

    for (let i = 0; i < lines.length; i++) {
      if (lines[i].startsWith('import ') || lines[i].includes(' from ')) {
        lastImportLine = i;
      }
    }

    let pos = 0;
    for (let i = 0; i <= lastImportLine; i++) {
      pos += lines[i].length + 1;
    }

    return pos;
  }

  /**
   * Effect 래핑 필요 여부
   */
  private needsEffectWrapper(content: string): boolean {
    const hasGSAPCalls =
      /gsap\.(to|from|fromTo|set|timeline)\s*\(/g.test(content);

    const hasUseEffect =
      /useEffect\s*\(|useLayoutEffect\s*\(|useGSAP\s*\(/g.test(content);

    return hasGSAPCalls && !hasUseEffect;
  }

  /**
   * 라인 번호 계산
   */
  private getLineNumber(content: string, index: number): number {
    return content.substring(0, index).split('\n').length;
  }

  /**
   * 프로젝트 전체 GSAP 변환
   */
  async convertProject(
    projectPath: string,
    options?: { dryRun?: boolean }
  ): Promise<{
    results: GSAPConvertResult[];
    summary: {
      total: number;
      converted: number;
      requiresAI: number;
      failed: number;
    };
  }> {
    const files = this.collectFiles(projectPath);
    const results: GSAPConvertResult[] = [];

    for (const file of files) {
      const result = this.convertFile(file);
      results.push(result);

      if (!options?.dryRun && result.success && result.changes.length > 0) {
        fs.writeFileSync(file, result.convertedContent);
      }
    }

    return {
      results,
      summary: {
        total: results.length,
        converted: results.filter(r => r.success && r.changes.length > 0).length,
        requiresAI: results.filter(r => r.requiresAI).length,
        failed: results.filter(r => !r.success).length,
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
// AI 변환 프롬프트 생성
// ============================================

/**
 * GSAP 코드를 AI에 변환 요청하기 위한 프롬프트 생성
 */
export function generateGSAPConversionPrompt(
  content: string,
  filePath: string
): string {
  const detection = new GSAPConverter().detectGSAP(content);

  return `
# GSAP → Next.js/React 변환 요청

## 파일: ${filePath}

## 감지된 GSAP 기능:
- GSAP 기본: ${detection.hasGSAP ? '예' : '아니오'}
- ScrollTrigger: ${detection.hasScrollTrigger ? '예' : '아니오'}
- ScrollSmoother: ${detection.hasScrollSmoother ? '예' : '아니오'}
- SplitText: ${detection.hasSplitText ? '예' : '아니오'}
- 복잡도: ${detection.complexity}

## 변환 요구사항:
1. 'use client' 지시자 추가
2. useLayoutEffect 또는 useGSAP 훅으로 래핑
3. gsap.context() 사용하여 안전한 클린업
4. ScrollTrigger.kill() 클린업 추가
5. 서버/클라이언트 분리 고려

## 원본 코드:
\`\`\`javascript
${content}
\`\`\`

## 변환된 React/Next.js 코드를 작성해주세요.
`;
}

// ============================================
// Convenience Functions
// ============================================

export function convertGSAP(
  filePath: string,
  options?: GSAPConverterOptions
): GSAPConvertResult {
  const converter = new GSAPConverter(options);
  return converter.convertFile(filePath);
}

export async function convertProjectGSAP(
  projectPath: string,
  options?: GSAPConverterOptions & { dryRun?: boolean }
): Promise<{
  results: GSAPConvertResult[];
  summary: {
    total: number;
    converted: number;
    requiresAI: number;
    failed: number;
  };
}> {
  const converter = new GSAPConverter(options);
  return converter.convertProject(projectPath, { dryRun: options?.dryRun });
}

/**
 * useGSAP 훅 파일 생성
 */
export function generateUseGSAPHook(outputPath: string): void {
  fs.writeFileSync(outputPath, USE_GSAP_TEMPLATE.trim());
}

/**
 * GSAP 변환 리포트 생성
 */
export function generateGSAPReport(results: GSAPConvertResult[]): string {
  let report = `# GSAP 변환 리포트\n\n`;

  const converted = results.filter(r => r.success && r.changes.length > 0);
  const requiresAI = results.filter(r => r.requiresAI);
  const failed = results.filter(r => !r.success);

  report += `## 요약\n\n`;
  report += `- 총 파일: ${results.length}개\n`;
  report += `- 변환됨: ${converted.length}개\n`;
  report += `- AI 필요: ${requiresAI.length}개\n`;
  report += `- 실패: ${failed.length}개\n\n`;

  if (converted.length > 0) {
    report += `## 변환된 파일\n\n`;
    for (const result of converted.slice(0, 10)) {
      report += `### ${result.filePath}\n`;
      report += `- 변경: ${result.changes.length}건\n`;
      for (const warning of result.warnings) {
        report += `- 경고: ${warning}\n`;
      }
      report += '\n';
    }
  }

  if (requiresAI.length > 0) {
    report += `## AI 변환 필요\n\n`;
    for (const result of requiresAI) {
      report += `- ${result.filePath}\n`;
    }
  }

  return report;
}
