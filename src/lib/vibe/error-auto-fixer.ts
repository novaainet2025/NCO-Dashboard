import { vibeLogger } from '../logger';
/**
 * Vibe Error Auto-Fixer
 *
 * 바이브 코딩 페이지 에러 자동 수정 시스템
 * - 모듈 로딩 에러 감지 및 자동 수정
 * - 구문 에러 패턴 인식 및 수정
 * - AI 수정 요청 자동 생성
 * - HMR 자동 재로드 트리거
 */

export interface VibeError {
  type: VibeErrorType;
  message: string;
  file?: string;
  line?: number;
  column?: number;
  stack?: string;
  originalError?: Error;
}

export type VibeErrorType =
  | 'module-load'         // Failed to load module
  | 'dynamic-import'      // Dynamic import failed
  | 'syntax'              // Syntax error in file
  | 'typescript'          // TypeScript compilation error
  | 'react'               // React component error
  | 'build'               // Vite/build error
  | 'css-parse'           // CSS/PostCSS parse error
  | 'runtime'             // Runtime error
  | 'unknown';

export interface FixResult {
  success: boolean;
  fixType: 'auto' | 'ai' | 'retry' | 'manual';
  description: string;
  fileModified?: string;
  aiPrompt?: string;
  shouldReload?: boolean;
}

export interface ErrorPattern {
  type: VibeErrorType;
  pattern: RegExp;
  fix?: (error: VibeError, match: RegExpMatchArray) => Promise<FixResult>;
  aiPromptGenerator?: (error: VibeError, match: RegExpMatchArray) => string;
  description: string;
}

// ============================================
// Error Patterns & Auto-Fix Rules
// ============================================

const ERROR_PATTERNS: ErrorPattern[] = [
  // 1. Dynamic import failure
  {
    type: 'dynamic-import',
    pattern: /Failed to fetch dynamically imported module:\s*(.+)/i,
    description: '동적 모듈 로딩 실패',
    fix: async (error, match) => {
      const modulePath = match[1];
      vibeLogger.info('[VibeAutoFixer] Detected dynamic import failure:', modulePath);

      // Try to extract file path from module URL
      const filePathMatch = modulePath.match(/\/src\/(.+\.tsx?)/);
      if (filePathMatch) {
        const filePath = `src/${filePathMatch[1]}`;

        // Request server to validate and fix the file
        try {
          const response = await fetch('/api/vibe/auto-fix', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              type: 'module-load-error',
              filePath,
              errorMessage: error.message,
            }),
          });

          if (response.ok) {
            const result = await response.json();
            if (result.fixed) {
              return {
                success: true,
                fixType: 'auto',
                description: result.description || '파일 구문 오류 자동 수정',
                fileModified: filePath,
                shouldReload: true,
              };
            }
          }
        } catch (e) {
          vibeLogger.warn('[VibeAutoFixer] API fix failed, falling back to retry');
        }
      }

      // Fallback: retry with cache bust
      return {
        success: false,
        fixType: 'retry',
        description: '모듈 로딩 재시도',
        shouldReload: true,
      };
    },
  },

  // 2. Module not found (500 error)
  {
    type: 'module-load',
    pattern: /GET\s+(.+\.tsx?)\s+net::ERR_ABORTED\s+500/i,
    description: '모듈 서버 에러 (500)',
    fix: async (error, match) => {
      const modulePath = match[1];
      const filePathMatch = modulePath.match(/\/src\/(.+\.tsx?)/);

      if (filePathMatch) {
        const filePath = `src/${filePathMatch[1]}`;

        try {
          const response = await fetch('/api/vibe/auto-fix', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              type: 'syntax-error',
              filePath,
              errorMessage: error.message,
            }),
          });

          if (response.ok) {
            const result = await response.json();
            if (result.fixed) {
              return {
                success: true,
                fixType: 'auto',
                description: result.description,
                fileModified: filePath,
                shouldReload: true,
              };
            }
          }
        } catch {
          // Continue to AI fix
        }
      }

      return {
        success: false,
        fixType: 'ai',
        description: '서버 에러 - AI 수정 필요',
        aiPrompt: `다음 모듈에서 500 에러가 발생했습니다:\n${modulePath}\n\n파일의 구문 오류를 확인하고 수정해주세요.`,
      };
    },
  },

  // 3. Invalid character / Syntax error
  {
    type: 'syntax',
    pattern: /(?:Invalid character|Unterminated (?:template literal|string)|Unexpected token)/i,
    description: '구문 오류',
    aiPromptGenerator: (error) => {
      return `# 구문 오류 자동 수정 요청

## 에러 메시지
${error.message}

## 파일
${error.file || '알 수 없음'}:${error.line || '?'}

## 요청
위 파일의 구문 오류를 분석하고 수정해주세요.
특히 다음 패턴을 확인해주세요:
- 이스케이프되지 않은 백틱 (\`)
- 닫히지 않은 문자열
- 잘못된 템플릿 리터럴
- 누락된 괄호나 중괄호`;
    },
  },

  // 4. TypeScript error
  {
    type: 'typescript',
    pattern: /TS(\d+):\s*(.+)/i,
    description: 'TypeScript 컴파일 에러',
    aiPromptGenerator: (error, match) => {
      const tsCode = match[1];
      const tsMessage = match[2];
      return `# TypeScript 에러 수정 요청

## 에러 코드
TS${tsCode}

## 에러 메시지
${tsMessage}

## 파일
${error.file || '알 수 없음'}:${error.line || '?'}

## 요청
위 TypeScript 에러를 분석하고 수정 코드를 제공해주세요.`;
    },
  },

  // 5. React component error
  {
    type: 'react',
    pattern: /(?:React|Error boundary|Suspense)/i,
    description: 'React 컴포넌트 에러',
    fix: async (error) => {
      // React errors often can be fixed by HMR reload
      if (error.message.includes('Minified React error')) {
        return {
          success: false,
          fixType: 'retry',
          description: 'React 에러 - 페이지 새로고침으로 복구 시도',
          shouldReload: true,
        };
      }

      return {
        success: false,
        fixType: 'ai',
        description: 'React 컴포넌트 에러 - AI 분석 필요',
        aiPrompt: `# React 컴포넌트 에러

## 에러
${error.message}

## 스택
${error.stack || '없음'}

## 요청
위 에러를 분석하고 수정 방법을 제안해주세요.`,
      };
    },
  },

  // 6. Build/Vite error
  {
    type: 'build',
    pattern: /\[vite\]|Transform failed|Build failed/i,
    description: 'Vite 빌드 에러',
    aiPromptGenerator: (error) => {
      return `# Vite 빌드 에러

## 에러 메시지
${error.message}

## 요청
위 빌드 에러를 분석하고 수정해주세요.`;
    },
  },

  // 6.5 Alias Import Error (e.g. @/ components)
  {
    type: 'build',
    pattern: /Failed to resolve import ["'](@\/[^"']+)["'] from ["']([^"']+)["']/i,
    description: 'Alias Import 실패',
    aiPromptGenerator: (error, match) => {
      const importPath = match[1];
      const sourceFile = match[2];
      return `# Alias Import 에러 수정 요청

## 문제
파일 '${sourceFile}'에서 '${importPath}'를 import할 수 없습니다.
Vite 환경에서 '@/' alias가 설정되지 않았을 수 있습니다.

## 요청
해당 import를 **상대 경로** (예: '../components/...')로 변경하여 수정해주세요.
파일의 모든 '@/' import를 상대 경로로 변경하세요.`;
    },
  },

  // 7. Missing CSS/SCSS import
  {
    type: 'module-load',
    pattern: /Failed to resolve import ["']\.\/([^"']+\.(?:css|scss|sass))["']/i,
    description: 'CSS 파일 누락',
    fix: async (_error, match) => {
      const cssFile = match[1];
      return {
        success: false,
        fixType: 'ai',
        description: `CSS 파일 누락: ${cssFile}`,
        aiPrompt: `파일 ${cssFile}이(가) 누락되었습니다. 프로젝트에 맞는 기본 CSS 파일을 생성해주세요.
Tailwind CSS 사용 시 @tailwind base, components, utilities를 포함하세요.`,
        shouldReload: false,
      };
    },
  },

  // 8. JSX/TSX runtime error (component render failure)
  {
    type: 'runtime',
    pattern: /(?:Cannot read propert(?:y|ies) of (?:undefined|null)|is not a function|is not defined)/i,
    description: '런타임 에러 - 속성 접근 오류',
    aiPromptGenerator: (error) => {
      return `# 런타임 에러 자동 수정

## 에러
${error.message}

## 파일
${error.file || '알 수 없음'}:${error.line || '?'}

## 요청
이 에러는 null/undefined 참조 또는 미정의 함수 호출입니다.
옵셔널 체이닝(?.)이나 기본값 설정으로 수정해주세요.
수정 코드만 반환해주세요.`;
    },
  },

  // 9. Import path error (common in AI-generated code)
  {
    type: 'module-load',
    pattern: /(?:The requested module|Failed to resolve).*does not provide an export named ['"](\w+)['"]/i,
    description: '잘못된 export/import',
    aiPromptGenerator: (error, match) => {
      const exportName = match[1];
      return `# Export 오류 수정

## 에러
"${exportName}"가 해당 모듈에서 export되지 않습니다.

## 에러 메시지
${error.message}

## 요청
올바른 import 경로와 export 이름을 사용하도록 수정해주세요.`;
    },
  },

  // 10. Network/fetch error in preview
  {
    type: 'runtime',
    pattern: /(?:NetworkError|Failed to fetch|ERR_CONNECTION_REFUSED)/i,
    description: '네트워크 에러',
    fix: async () => {
      return {
        success: false,
        fixType: 'retry',
        description: '네트워크 에러 - 개발 서버 재시작 필요',
        shouldReload: true,
      };
    },
  },

  // 11. CSS/PostCSS parse error (common with AI-generated CSS)
  {
    type: 'css-parse',
    pattern: /\[(?:postcss|vite:css)\]\s*(?:.*?):(\d+):(\d+):\s*(.+)/i,
    description: 'CSS 파싱 에러',
    fix: async (error, match) => {
      const line = parseInt(match[1], 10);
      const col = parseInt(match[2], 10);
      const cssError = match[3];

      // Extract file path from the full error message
      const fileMatch = error.message.match(/(?:\/src\/[^\s:]+\.(?:css|scss))/);
      const filePath = fileMatch ? fileMatch[0].replace(/^\//, '') : undefined;

      return {
        success: false,
        fixType: 'ai',
        description: `CSS 파싱 에러 (line ${line}, col ${col}): ${cssError}`,
        fileModified: filePath,
        aiPrompt: `# CSS 파싱 에러 자동 수정

## 에러 위치
파일: ${filePath || '알 수 없음'}, 행: ${line}, 열: ${col}

## 에러 메시지
${cssError}

## 요청
이 CSS 파일의 파싱 에러를 수정해주세요.
일반적 원인:
- // 주석 사용 (CSS는 /* */ 만 가능)
- @keyframes 블록 미완성 (닫는 } 누락)
- @media 쿼리 미완성
- 잘못된 CSS 속성값

수정된 전체 CSS 파일을 반환해주세요.`,
        shouldReload: true,
      };
    },
  },

  // 12. Unknown word in CSS (PostCSS specific - often from // comments or filepath)
  {
    type: 'css-parse',
    pattern: /Unknown word/i,
    description: 'CSS 알 수 없는 구문',
    fix: async (error) => {
      return {
        success: false,
        fixType: 'ai',
        description: 'CSS에 알 수 없는 구문 (// 주석 또는 잘못된 CSS)',
        aiPrompt: `# CSS Unknown Word 에러

## 에러
${error.message}

## 일반적 원인
1. CSS 파일에 JavaScript 스타일 // 주석 사용 (/* */ 로 변경 필요)
2. CSS 파일 첫 줄에 "// filepath:" 주석 남아있음
3. CSS가 아닌 내용이 CSS 파일에 포함됨

## 요청
위 문제를 확인하고, // 주석을 /* */ 로 변경한 수정 CSS를 반환해주세요.`,
        shouldReload: true,
      };
    },
  },
];

// ============================================
// Auto-Fixer Class
// ============================================

export class VibeAutoFixer {
  private retryCount: Map<string, number> = new Map();
  private maxRetries = 3;
  private onFixAttempt?: (error: VibeError, result: FixResult) => void;
  private onAIRequest?: (prompt: string) => void;
  // Cache successful fixes for pattern learning
  private fixCache: Map<string, { fix: FixResult; timestamp: number }> = new Map();
  private static readonly FIX_CACHE_TTL = 30 * 60 * 1000; // 30 minutes

  constructor(options?: {
    maxRetries?: number;
    onFixAttempt?: (error: VibeError, result: FixResult) => void;
    onAIRequest?: (prompt: string) => void;
  }) {
    this.maxRetries = options?.maxRetries ?? 3;
    this.onFixAttempt = options?.onFixAttempt;
    this.onAIRequest = options?.onAIRequest;
  }

  /**
   * Record a successful fix for future pattern matching
   */
  recordSuccessfulFix(errorKey: string, fix: FixResult): void {
    this.fixCache.set(errorKey, { fix, timestamp: Date.now() });
    // Also reset retry count since we know how to fix this
    this.retryCount.delete(errorKey);
  }

  /**
   * Check if we have a cached fix for this error pattern
   */
  private getCachedFix(errorKey: string): FixResult | null {
    const cached = this.fixCache.get(errorKey);
    if (!cached) return null;
    // Expire old fixes
    if (Date.now() - cached.timestamp > VibeAutoFixer.FIX_CACHE_TTL) {
      this.fixCache.delete(errorKey);
      return null;
    }
    return cached.fix;
  }

  /**
   * Parse error to structured VibeError
   */
  parseError(error: Error | string): VibeError {
    const errorStr = typeof error === 'string' ? error : error.message;
    const stack = typeof error === 'string' ? undefined : error.stack;

    // Extract file path and location
    const fileMatch = errorStr.match(/(?:at\s+)?(.+\.tsx?):(\d+)(?::(\d+))?/);
    const urlMatch = errorStr.match(/http:\/\/[^/]+(.+\.tsx?)/);

    // Determine error type
    let type: VibeErrorType = 'unknown';
    for (const pattern of ERROR_PATTERNS) {
      if (pattern.pattern.test(errorStr)) {
        type = pattern.type;
        break;
      }
    }

    return {
      type,
      message: errorStr,
      file: fileMatch?.[1] || urlMatch?.[1],
      line: fileMatch?.[2] ? parseInt(fileMatch[2], 10) : undefined,
      column: fileMatch?.[3] ? parseInt(fileMatch[3], 10) : undefined,
      stack,
      originalError: typeof error === 'object' ? error : undefined,
    };
  }

  /**
   * Attempt to auto-fix an error
   */
  async attemptFix(error: VibeError): Promise<FixResult> {
    const errorKey = `${error.type}:${error.file || error.message.slice(0, 100)}`;

    // Check fix cache first (pattern learning)
    const cachedFix = this.getCachedFix(errorKey);
    if (cachedFix) {
      vibeLogger.info(`[VibeAutoFixer] Using cached fix for: ${errorKey}`);
      this.onFixAttempt?.(error, cachedFix);
      return cachedFix;
    }

    // Check retry limit
    const retries = this.retryCount.get(errorKey) || 0;
    if (retries >= this.maxRetries) {
      return {
        success: false,
        fixType: 'manual',
        description: `최대 재시도 횟수(${this.maxRetries}회) 초과 - 수동 수정 필요`,
      };
    }

    this.retryCount.set(errorKey, retries + 1);

    // Find matching pattern
    for (const pattern of ERROR_PATTERNS) {
      const match = pattern.pattern.exec(error.message);
      if (match) {
        vibeLogger.info(`[VibeAutoFixer] Matched pattern: ${pattern.description}`);

        // Try auto-fix if available
        if (pattern.fix) {
          const result = await pattern.fix(error, match);
          this.onFixAttempt?.(error, result);

          if (result.success || result.shouldReload) {
            return result;
          }
        }

        // Generate AI prompt if auto-fix not available or failed
        if (pattern.aiPromptGenerator) {
          const aiPrompt = pattern.aiPromptGenerator(error, match);
          this.onAIRequest?.(aiPrompt);

          return {
            success: false,
            fixType: 'ai',
            description: pattern.description,
            aiPrompt,
          };
        }
      }
    }

    // No pattern matched - generate generic AI prompt
    const genericPrompt = this.generateGenericAIPrompt(error);
    this.onAIRequest?.(genericPrompt);

    return {
      success: false,
      fixType: 'ai',
      description: '알 수 없는 에러 - AI 분석 필요',
      aiPrompt: genericPrompt,
    };
  }

  /**
   * Generate generic AI prompt for unknown errors
   */
  private generateGenericAIPrompt(error: VibeError): string {
    return `# 에러 분석 및 수정 요청

## 에러 유형
${error.type}

## 에러 메시지
${error.message}

## 파일
${error.file || '알 수 없음'}${error.line ? `:${error.line}` : ''}

## 스택 트레이스
${error.stack || '없음'}

## 요청
위 에러를 분석하고 수정 방법을 제안해주세요.
가능하다면 수정 코드를 SEARCH/REPLACE 블록으로 제공해주세요.`;
  }

  /**
   * Attempt AI-based regeneration for a file that has errors.
   * Sends the error + current content to AI and asks for a corrected version.
   * Returns the corrected content or null if regeneration failed.
   */
  async attemptAIRegeneration(
    error: VibeError,
    fileContent: string,
    filePath: string,
    sendToAI?: (prompt: string) => Promise<string>
  ): Promise<{ success: boolean; content?: string; attempts: number }> {
    if (!sendToAI) {
      return { success: false, attempts: 0 };
    }

    const maxAttempts = 2;
    let currentContent = fileContent;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const ext = filePath.split('.').pop()?.toLowerCase();
      const isCSS = ext === 'css' || ext === 'scss';

      const prompt = `# 에러 수정 요청 (시도 ${attempt}/${maxAttempts})

## 파일
${filePath}

## 에러
${error.message}

## 현재 파일 내용
\`\`\`${ext}
${currentContent.slice(0, 3000)}${currentContent.length > 3000 ? '\n... (truncated)' : ''}
\`\`\`

## 요청
위 에러를 수정한 **완전한** 파일을 반환하세요.
${isCSS ? `
CSS 규칙:
- // 주석 사용 금지 (/* */ 만 허용)
- 모든 @keyframes, @media 블록 닫기
- 모든 중괄호 균형 맞추기
` : ''}
코드만 반환하세요. 설명이나 마크다운 없이 순수 코드만.`;

      try {
        const result = await sendToAI(prompt);
        if (result && result.trim().length > 10) {
          // Strip any markdown fences the AI might add
          let cleaned = result.trim();
          const fenceMatch = cleaned.match(/^```\w*\n([\s\S]*?)```$/);
          if (fenceMatch) {
            cleaned = fenceMatch[1].trim();
          }

          currentContent = cleaned;

          // Record as successful fix
          const errorKey = `${error.type}:${filePath}`;
          this.recordSuccessfulFix(errorKey, {
            success: true,
            fixType: 'ai',
            description: `AI regeneration fixed ${filePath} (attempt ${attempt})`,
            fileModified: filePath,
            shouldReload: true,
          });

          return { success: true, content: cleaned, attempts: attempt };
        }
      } catch (e) {
        vibeLogger.warn(`[VibeAutoFixer] AI regeneration attempt ${attempt} failed:`, e);
      }
    }

    return { success: false, attempts: maxAttempts };
  }

  /**
   * Reset retry counter for a specific error
   */
  resetRetryCount(errorKey?: string) {
    if (errorKey) {
      this.retryCount.delete(errorKey);
    } else {
      this.retryCount.clear();
    }
  }

  /**
   * Check if page reload should be triggered
   */
  shouldReload(result: FixResult): boolean {
    return result.shouldReload === true;
  }
}

// ============================================
// Singleton Instance
// ============================================

let autoFixerInstance: VibeAutoFixer | null = null;

export function getVibeAutoFixer(options?: ConstructorParameters<typeof VibeAutoFixer>[0]): VibeAutoFixer {
  if (!autoFixerInstance) {
    autoFixerInstance = new VibeAutoFixer(options);
  }
  return autoFixerInstance;
}

// ============================================
// Utility Functions
// ============================================

/**
 * Quick fix attempt - convenience function
 */
export async function quickFix(error: Error | string): Promise<FixResult> {
  const fixer = getVibeAutoFixer();
  const vibeError = fixer.parseError(error);
  return fixer.attemptFix(vibeError);
}

/**
 * Trigger HMR reload
 */
export function triggerHMRReload(): void {
  if (import.meta.hot) {
    vibeLogger.info('[VibeAutoFixer] Triggering HMR reload...');
    import.meta.hot.invalidate();
  } else {
    vibeLogger.info('[VibeAutoFixer] HMR not available, triggering page reload...');
    window.location.reload();
  }
}

/**
 * Watch for console errors and auto-fix
 */
export function enableGlobalErrorWatcher(onAIRequest?: (prompt: string) => void): () => void {
  const fixer = getVibeAutoFixer({ onAIRequest });

  const originalError = console.error;
  console.error = (...args) => {
    originalError.apply(console, args);

    // Check if this is a fixable error
    const errorStr = args.map(a => String(a)).join(' ');
    if (
      errorStr.includes('Failed to fetch dynamically imported module') ||
      errorStr.includes('net::ERR_ABORTED 500')
    ) {
      const vibeError = fixer.parseError(errorStr);
      fixer.attemptFix(vibeError).then(result => {
        if (result.shouldReload) {
          setTimeout(() => triggerHMRReload(), 1000);
        }
      });
    }
  };

  // Return cleanup function
  return () => {
    console.error = originalError;
  };
}

export default VibeAutoFixer;
