import { vibeLogger } from '../logger';
/**
 * Auto-Continuation System for Vibe Coding
 *
 * 문제: AI 응답이 토큰 제한으로 잘림
 * 해결: 자동 감지 + 연속 생성 + 병합
 *
 * Features:
 * - 응답 완성도 자동 검증
 * - 잘린 응답 자동 감지
 * - 연속 생성 요청 자동화
 * - 코드 청크 자동 병합
 * - 동적 토큰 제한 조절
 */

// ============================================================================
// Types
// ============================================================================

export interface ContinuationConfig {
  /** 최대 연속 요청 횟수 (기본: 5) */
  maxContinuations: number;
  /** 기본 토큰 제한 (기본: 32000) */
  baseTokenLimit: number;
  /** 복잡한 요청시 토큰 제한 (기본: 64000) */
  complexTokenLimit: number;
  /** 연속 생성 프롬프트 */
  continuationPrompt: string;
  /** 완성도 검증 활성화 */
  validateCompleteness: boolean;
  /** 자동 재시도 활성화 */
  autoRetry: boolean;
  /** 청크 병합 활성화 */
  mergeChunks: boolean;
  /** 디버그 로깅 */
  debug: boolean;
}

export interface CompletenessResult {
  isComplete: boolean;
  truncationType: TruncationType;
  confidence: number; // 0-1
  missingParts: string[];
  suggestedContinuation: string;
  lastValidPosition: number;
}

export type TruncationType =
  | 'none'           // 완전함
  | 'mid_code'       // 코드 중간에서 잘림
  | 'mid_json'       // JSON 중간에서 잘림
  | 'mid_string'     // 문자열 중간에서 잘림
  | 'mid_function'   // 함수 중간에서 잘림
  | 'mid_component'  // React 컴포넌트 중간에서 잘림
  | 'mid_sentence'   // 문장 중간에서 잘림
  | 'abrupt_end';    // 갑자기 끝남

export interface ContinuationChunk {
  index: number;
  content: string;
  isComplete: boolean;
  timestamp: number;
}

export interface GenerationSession {
  id: string;
  originalPrompt: string;
  chunks: ContinuationChunk[];
  totalTokensUsed: number;
  continuationCount: number;
  isComplete: boolean;
  finalContent: string;
  startTime: number;
  endTime?: number;
}

// ============================================================================
// Default Configuration
// ============================================================================

const DEFAULT_CONFIG: ContinuationConfig = {
  maxContinuations: 5,
  baseTokenLimit: 32000,
  complexTokenLimit: 64000,
  continuationPrompt: `이전 응답이 중간에 잘렸습니다. 정확히 끊긴 위치부터 이어서 작성해주세요.

중요:
1. 이전에 작성한 내용을 반복하지 마세요
2. 잘린 부분부터 바로 이어서 작성하세요
3. 완전한 코드가 될 때까지 계속하세요
4. 모든 괄호, 태그, 함수가 닫히도록 하세요

이전 응답의 마지막 부분:
\`\`\`
{LAST_CONTENT}
\`\`\`

위 내용에 이어서 계속 작성하세요:`,
  validateCompleteness: true,
  autoRetry: true,
  mergeChunks: true,
  debug: false,
};

// ============================================================================
// Completeness Validation
// ============================================================================

/**
 * 응답 완성도 검증
 */
export function validateCompleteness(content: string): CompletenessResult {
  const result: CompletenessResult = {
    isComplete: true,
    truncationType: 'none',
    confidence: 1.0,
    missingParts: [],
    suggestedContinuation: '',
    lastValidPosition: content.length,
  };

  if (!content || content.trim().length === 0) {
    return {
      ...result,
      isComplete: false,
      truncationType: 'abrupt_end',
      confidence: 0,
      missingParts: ['전체 응답'],
    };
  }

  // 1. 중괄호/괄호 균형 검사
  const bracketBalance = checkBracketBalance(content);
  if (!bracketBalance.isBalanced) {
    result.isComplete = false;
    result.truncationType = bracketBalance.type;
    result.confidence = Math.max(0, 1 - (bracketBalance.unclosed / 10));
    result.missingParts.push(`닫히지 않은 ${bracketBalance.unclosedType}: ${bracketBalance.unclosed}개`);
    result.lastValidPosition = bracketBalance.lastValidPosition;
  }

  // 2. React 컴포넌트 완성도 검사
  const componentCheck = checkReactComponentComplete(content);
  if (!componentCheck.isComplete) {
    result.isComplete = false;
    result.truncationType = 'mid_component';
    result.confidence = Math.min(result.confidence, componentCheck.confidence);
    result.missingParts.push(...componentCheck.missingParts);
  }

  // 3. JSON 완성도 검사
  const jsonCheck = checkJsonComplete(content);
  if (!jsonCheck.isComplete) {
    result.isComplete = false;
    result.truncationType = 'mid_json';
    result.confidence = Math.min(result.confidence, jsonCheck.confidence);
    result.missingParts.push(...jsonCheck.missingParts);
  }

  // 4. 갑작스러운 종료 패턴 검사
  const abruptCheck = checkAbruptEnding(content);
  if (abruptCheck.isAbrupt) {
    result.isComplete = false;
    result.truncationType = 'abrupt_end';
    result.confidence = Math.min(result.confidence, 0.3);
    result.missingParts.push('응답이 갑자기 종료됨');
    result.suggestedContinuation = abruptCheck.suggestion;
  }

  // 5. 코드 펜스 완성도 검사
  const fenceCheck = checkCodeFenceComplete(content);
  if (!fenceCheck.isComplete) {
    result.isComplete = false;
    result.truncationType = 'mid_code';
    result.confidence = Math.min(result.confidence, 0.4);
    result.missingParts.push(`닫히지 않은 코드 블록: ${fenceCheck.unclosedCount}개`);
  }

  return result;
}

interface BracketBalanceResult {
  isBalanced: boolean;
  type: TruncationType;
  unclosed: number;
  unclosedType: string;
  lastValidPosition: number;
}

function checkBracketBalance(content: string): BracketBalanceResult {
  const stack: { char: string; pos: number }[] = [];
  const pairs: Record<string, string> = {
    '{': '}',
    '[': ']',
    '(': ')',
    '<': '>',
  };
  const reversePairs: Record<string, string> = {
    '}': '{',
    ']': '[',
    ')': '(',
    '>': '<',
  };

  let inString = false;
  let stringChar = '';
  let inComment = false;
  let lastValidPos = 0;

  for (let i = 0; i < content.length; i++) {
    const char = content[i];
    const prevChar = content[i - 1];

    // 문자열 내부 처리
    if ((char === '"' || char === "'" || char === '`') && prevChar !== '\\') {
      if (!inString) {
        inString = true;
        stringChar = char;
      } else if (char === stringChar) {
        inString = false;
        stringChar = '';
      }
      continue;
    }

    if (inString) continue;

    // 주석 처리
    if (char === '/' && content[i + 1] === '/') {
      const newlinePos = content.indexOf('\n', i);
      if (newlinePos !== -1) {
        i = newlinePos;
      }
      continue;
    }

    if (char === '/' && content[i + 1] === '*') {
      inComment = true;
      continue;
    }

    if (inComment && char === '*' && content[i + 1] === '/') {
      inComment = false;
      i++;
      continue;
    }

    if (inComment) continue;

    // 괄호 처리
    if (pairs[char]) {
      stack.push({ char, pos: i });
    } else if (reversePairs[char]) {
      if (stack.length > 0 && stack[stack.length - 1].char === reversePairs[char]) {
        stack.pop();
        lastValidPos = i;
      }
    }
  }

  if (stack.length === 0) {
    return {
      isBalanced: true,
      type: 'none',
      unclosed: 0,
      unclosedType: '',
      lastValidPosition: content.length,
    };
  }

  // 가장 많이 열린 괄호 타입 찾기
  const counts: Record<string, number> = {};
  for (const item of stack) {
    counts[item.char] = (counts[item.char] || 0) + 1;
  }
  const mostUnclosed = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];

  let truncationType: TruncationType = 'mid_code';
  if (mostUnclosed[0] === '{') {
    truncationType = 'mid_function';
  } else if (mostUnclosed[0] === '<') {
    truncationType = 'mid_component';
  }

  return {
    isBalanced: false,
    type: truncationType,
    unclosed: stack.length,
    unclosedType: mostUnclosed[0],
    lastValidPosition: lastValidPos,
  };
}

interface ComponentCheckResult {
  isComplete: boolean;
  confidence: number;
  missingParts: string[];
}

function checkReactComponentComplete(content: string): ComponentCheckResult {
  const result: ComponentCheckResult = {
    isComplete: true,
    confidence: 1.0,
    missingParts: [],
  };

  // Detect component declarations: function App(), const App = () =>, export default function()
  const componentPatterns = [
    /(?:export\s+default\s+)?function\s+\w+\s*\(/,
    /(?:export\s+)?const\s+\w+\s*=\s*(?:\([^)]*\)\s*=>|\function)/,
    /export\s+default\s+(?:memo|forwardRef)\s*\(/,
  ];
  const hasComponentStart = componentPatterns.some(p => p.test(content));

  if (hasComponentStart) {
    // Check for return statement
    const hasReturn = /return\s*[\(\<]/.test(content);
    if (!hasReturn && content.length > 100) {
      result.isComplete = false;
      result.confidence = 0.3;
      result.missingParts.push('React 컴포넌트에 return 문 누락');
    }

    if (hasReturn) {
      // Check return statement completeness: should end with );} or similar
      const trimmed = content.trimEnd();
      const lastChars = trimmed.slice(-20);
      const endsWithClosing = /[;}\)]\s*$/.test(lastChars);

      if (!endsWithClosing) {
        result.isComplete = false;
        result.confidence = 0.4;
        result.missingParts.push('React 컴포넌트 return 문이 완성되지 않음');
      }
    }

    // Check for export (any form)
    const hasExport = /export\s+(default\s+)?\w+/.test(content) ||
                      /export\s+default\s+function/.test(content) ||
                      /export\s+\{/.test(content);
    if (!hasExport) {
      // Only flag if it looks like a standalone component file
      const hasImports = /^import\s+/m.test(content);
      if (hasImports) {
        result.isComplete = false;
        result.confidence = Math.min(result.confidence, 0.6);
        result.missingParts.push('export default 누락 가능');
      }
    }

    // Check for incomplete JSX tags
    const openTags = (content.match(/<[A-Z]\w*[\s>]/g) || []).length;
    const closeTags = (content.match(/<\/[A-Z]\w*>/g) || []).length;
    const selfCloseTags = (content.match(/<[A-Z]\w*[^>]*\/>/g) || []).length;
    if (openTags > closeTags + selfCloseTags + 2) { // Allow some tolerance
      result.isComplete = false;
      result.confidence = Math.min(result.confidence, 0.5);
      result.missingParts.push(`닫히지 않은 JSX 태그 가능성 (open: ${openTags}, close: ${closeTags})`);
    }
  }

  return result;
}

interface JsonCheckResult {
  isComplete: boolean;
  confidence: number;
  missingParts: string[];
}

function checkJsonComplete(content: string): JsonCheckResult {
  const result: JsonCheckResult = {
    isComplete: true,
    confidence: 1.0,
    missingParts: [],
  };

  // JSON 블록 찾기
  const jsonMatches = content.match(/```json\s*([\s\S]*?)(?:```|$)/g);
  if (!jsonMatches) return result;

  for (const match of jsonMatches) {
    // 닫는 ``` 가 없으면 잘린 것
    if (!match.endsWith('```')) {
      result.isComplete = false;
      result.confidence = 0.3;
      result.missingParts.push('JSON 코드 블록이 닫히지 않음');
      continue;
    }

    // JSON 파싱 시도
    const jsonContent = match.replace(/```json\s*/, '').replace(/```$/, '').trim();
    try {
      JSON.parse(jsonContent);
    } catch {
      // JSON 파싱 실패 - 잘린 것일 수 있음
      if (jsonContent.length > 100) { // 짧은 건 무시
        result.isComplete = false;
        result.confidence = Math.min(result.confidence, 0.5);
        result.missingParts.push('JSON 구조가 완전하지 않음');
      }
    }
  }

  return result;
}

interface AbruptEndingResult {
  isAbrupt: boolean;
  suggestion: string;
}

function checkAbruptEnding(content: string): AbruptEndingResult {
  const trimmed = content.trim();

  // 갑작스러운 종료 패턴
  const abruptPatterns = [
    // 문자열 중간에서 끝남
    { pattern: /["'`][^"'`]*$/, suggestion: '문자열을 완성하세요' },
    // 속성 중간에서 끝남
    { pattern: /\w+\s*=\s*$/, suggestion: '속성 값을 추가하세요' },
    // 함수 호출 중간
    { pattern: /\w+\s*\(\s*$/, suggestion: '함수 호출을 완성하세요' },
    // 화살표 함수 중간
    { pattern: /=>\s*$/, suggestion: '화살표 함수 본문을 추가하세요' },
    // import 중간
    { pattern: /import\s+(?:{\s*)?[^}]*$/, suggestion: 'import 문을 완성하세요' },
    // className 중간
    { pattern: /className\s*=\s*["'][^"']*$/, suggestion: 'className을 완성하세요' },
    // 객체 속성 중간
    { pattern: /:\s*$/, suggestion: '속성 값을 추가하세요' },
    // 배열 중간
    { pattern: /,\s*$/, suggestion: '다음 요소를 추가하세요' },
    // JSX 태그 중간
    { pattern: /<\w+[^>]*$/, suggestion: 'JSX 태그를 닫으세요' },
    // 주석 중간
    { pattern: /\/\*[^*]*$/, suggestion: '주석을 닫으세요' },
    // CSS: @keyframes 블록 중간에서 끊김
    { pattern: /@keyframes\s+[\w-]+\s*\{[^}]*$/, suggestion: '@keyframes 블록을 완성하세요 (닫는 } 필요)' },
    // CSS: @media 쿼리 중간에서 끊김
    { pattern: /@media\s*\([^)]*\)\s*\{[^}]*$/, suggestion: '@media 쿼리를 완성하세요 (닫는 } 필요)' },
    // CSS: transform/animation 속성 중간 잘림
    { pattern: /transform:\s*[^;]*$/, suggestion: 'CSS transform 속성을 완성하세요' },
    // CSS: animation 속성 중간 잘림
    { pattern: /animation:\s*[^;]*$/, suggestion: 'CSS animation 속성을 완성하세요' },
  ];

  for (const { pattern, suggestion } of abruptPatterns) {
    if (pattern.test(trimmed)) {
      return { isAbrupt: true, suggestion };
    }
  }

  // 마지막 줄이 완전한 문장/코드인지 검사
  const lastLine = trimmed.split('\n').pop() || '';
  if (lastLine.length > 50 && !/[;{})\]>]$/.test(lastLine.trim())) {
    return { isAbrupt: true, suggestion: '마지막 줄을 완성하세요' };
  }

  return { isAbrupt: false, suggestion: '' };
}

interface CodeFenceCheckResult {
  isComplete: boolean;
  unclosedCount: number;
}

function checkCodeFenceComplete(content: string): CodeFenceCheckResult {
  const openFences = (content.match(/```\w*/g) || []).length;
  const closeFences = (content.match(/```\s*$/gm) || []).length;

  // 코드 펜스는 항상 쌍으로 나와야 함
  const unclosed = openFences - closeFences;

  return {
    isComplete: unclosed === 0,
    unclosedCount: Math.max(0, unclosed),
  };
}

// ============================================================================
// Auto-Continuation Engine
// ============================================================================

export class AutoContinuationEngine {
  private config: ContinuationConfig;
  private sessions: Map<string, GenerationSession> = new Map();
  private onProgress?: (session: GenerationSession, chunk: ContinuationChunk) => void;
  private onComplete?: (session: GenerationSession) => void;
  private onError?: (session: GenerationSession, error: Error) => void;

  constructor(config: Partial<ContinuationConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * 이벤트 핸들러 설정
   */
  setEventHandlers(handlers: {
    onProgress?: (session: GenerationSession, chunk: ContinuationChunk) => void;
    onComplete?: (session: GenerationSession) => void;
    onError?: (session: GenerationSession, error: Error) => void;
  }): void {
    this.onProgress = handlers.onProgress;
    this.onComplete = handlers.onComplete;
    this.onError = handlers.onError;
  }

  /**
   * 요청 복잡도 분석
   */
  analyzeComplexity(prompt: string): {
    complexity: 'simple' | 'medium' | 'complex' | 'very_complex';
    suggestedTokenLimit: number;
    estimatedSections: number;
  } {
    const lowerPrompt = prompt.toLowerCase();

    // 복잡도 지표
    const indicators = {
      fullSite: /전체|full|complete|완전한|사이트|website/.test(lowerPrompt) ? 2 : 0,
      multipleSections: (prompt.match(/섹션|section|페이지|page/gi) || []).length,
      animations: /애니메이션|animation|모션|motion|효과|effect/.test(lowerPrompt) ? 1 : 0,
      responsive: /반응형|responsive|모바일|mobile/.test(lowerPrompt) ? 1 : 0,
      highQuality: /고퀄|high.?quality|webflow|framer|premium/.test(lowerPrompt) ? 2 : 0,
      features: (prompt.match(/그리고|and|또한|also|추가|add/gi) || []).length,
    };

    const score =
      indicators.fullSite +
      indicators.multipleSections +
      indicators.animations +
      indicators.responsive +
      indicators.highQuality +
      indicators.features;

    let complexity: 'simple' | 'medium' | 'complex' | 'very_complex';
    let suggestedTokenLimit: number;
    let estimatedSections: number;

    if (score <= 2) {
      complexity = 'simple';
      suggestedTokenLimit = this.config.baseTokenLimit;
      estimatedSections = 1;
    } else if (score <= 5) {
      complexity = 'medium';
      suggestedTokenLimit = this.config.baseTokenLimit * 1.5;
      estimatedSections = 3;
    } else if (score <= 8) {
      complexity = 'complex';
      suggestedTokenLimit = this.config.complexTokenLimit;
      estimatedSections = 5;
    } else {
      complexity = 'very_complex';
      suggestedTokenLimit = this.config.complexTokenLimit * 1.5;
      estimatedSections = 8;
    }

    if (this.config.debug) {
      vibeLogger.info('[AutoContinuation] Complexity analysis:', {
        indicators,
        score,
        complexity,
        suggestedTokenLimit,
        estimatedSections,
      });
    }

    return { complexity, suggestedTokenLimit, estimatedSections };
  }

  /**
   * 동적 토큰 제한 계산
   */
  calculateDynamicTokenLimit(prompt: string, iteration: number): number {
    const { suggestedTokenLimit } = this.analyzeComplexity(prompt);

    // 연속 요청일수록 토큰 증가 (남은 부분이 적을 수 있음)
    const iterationMultiplier = Math.max(0.5, 1 - (iteration * 0.1));

    return Math.round(suggestedTokenLimit * iterationMultiplier);
  }

  /**
   * 세션 생성
   */
  createSession(prompt: string): GenerationSession {
    const id = `vibe-${Date.now()}-${Math.random().toString(36).substring(7)}`;
    const session: GenerationSession = {
      id,
      originalPrompt: prompt,
      chunks: [],
      totalTokensUsed: 0,
      continuationCount: 0,
      isComplete: false,
      finalContent: '',
      startTime: Date.now(),
    };

    this.sessions.set(id, session);
    return session;
  }

  /**
   * 청크 추가 및 완성도 검증
   */
  addChunk(sessionId: string, content: string): {
    session: GenerationSession;
    completeness: CompletenessResult;
    needsContinuation: boolean;
  } {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(`Session not found: ${sessionId}`);
    }

    const chunk: ContinuationChunk = {
      index: session.chunks.length,
      content,
      isComplete: false,
      timestamp: Date.now(),
    };

    // 완성도 검증
    const mergedContent = this.mergeChunks([...session.chunks, chunk]);
    const completeness = validateCompleteness(mergedContent);

    chunk.isComplete = completeness.isComplete;
    session.chunks.push(chunk);
    session.finalContent = mergedContent;

    const needsContinuation =
      !completeness.isComplete &&
      session.continuationCount < this.config.maxContinuations;

    if (this.config.debug) {
      vibeLogger.info('[AutoContinuation] Chunk added:', {
        sessionId,
        chunkIndex: chunk.index,
        contentLength: content.length,
        isComplete: completeness.isComplete,
        truncationType: completeness.truncationType,
        confidence: completeness.confidence,
        needsContinuation,
      });
    }

    // 이벤트 발생
    this.onProgress?.(session, chunk);

    if (completeness.isComplete) {
      session.isComplete = true;
      session.endTime = Date.now();
      this.onComplete?.(session);
    }

    return { session, completeness, needsContinuation };
  }

  /**
   * 연속 생성 프롬프트 생성
   */
  buildContinuationPrompt(session: GenerationSession, completeness: CompletenessResult): string {
    // Include more context for better continuation (last 800 chars)
    const lastContent = session.finalContent.slice(-800);

    let prompt = this.config.continuationPrompt.replace('{LAST_CONTENT}', lastContent);

    // Indicate exactly what's missing
    if (completeness.missingParts.length > 0) {
      prompt += `\n\n누락된 부분: ${completeness.missingParts.join(', ')}`;
    }

    // Add suggested continuation
    if (completeness.suggestedContinuation) {
      prompt += `\n힌트: ${completeness.suggestedContinuation}`;
    }

    // Add truncation type for AI context
    if (completeness.truncationType !== 'none') {
      const typeHints: Record<string, string> = {
        'mid_function': '함수 본문이 완성되지 않았습니다. 닫는 중괄호와 export를 포함해주세요.',
        'mid_component': 'React 컴포넌트의 JSX가 완성되지 않았습니다. 닫는 태그와 return을 완성해주세요.',
        'mid_code': '코드 블록이 완성되지 않았습니다. 이어서 작성해주세요. CSS인 경우 모든 @keyframes, @media 블록의 닫는 중괄호를 반드시 포함하세요.',
        'mid_json': 'JSON 구조가 완성되지 않았습니다. 닫는 괄호를 포함해주세요.',
        'abrupt_end': '응답이 갑자기 종료되었습니다. 마지막 코드를 이어서 완성해주세요. CSS인 경우 /* */ 주석만 사용하고 모든 중괄호를 닫아주세요.',
      };
      const hint = typeHints[completeness.truncationType];
      if (hint) prompt += `\n중요: ${hint}`;
    }

    // Critical instruction for continuation
    prompt += '\n\nIMPORTANT: 코드만 반환하세요. 설명이나 마크다운 없이 순수 코드만 이어서 작성하세요.';

    return prompt;
  }

  /**
   * 청크 병합
   */
  private mergeChunks(chunks: ContinuationChunk[]): string {
    if (chunks.length === 0) return '';
    if (chunks.length === 1) return chunks[0].content;

    // 스마트 병합: 중복 제거
    let merged = chunks[0].content;

    for (let i = 1; i < chunks.length; i++) {
      const current = chunks[i].content;

      // 중복 시작 부분 찾기 (최대 200자)
      let overlapStart = 0;
      const searchLength = Math.min(200, merged.length, current.length);

      for (let j = searchLength; j > 10; j--) {
        const mergedEnd = merged.slice(-j);
        if (current.startsWith(mergedEnd)) {
          overlapStart = j;
          break;
        }
      }

      // 중복 제거하고 병합
      merged += current.slice(overlapStart);
    }

    return merged;
  }

  /**
   * 세션 조회
   */
  getSession(sessionId: string): GenerationSession | undefined {
    return this.sessions.get(sessionId);
  }

  /**
   * 세션 정리
   */
  cleanupSession(sessionId: string): void {
    this.sessions.delete(sessionId);
  }

  /**
   * 모든 세션 정리 (1시간 이상 된 세션)
   */
  cleanupOldSessions(): number {
    const oneHourAgo = Date.now() - 60 * 60 * 1000;
    let cleaned = 0;

    for (const [id, session] of this.sessions) {
      if (session.startTime < oneHourAgo) {
        this.sessions.delete(id);
        cleaned++;
      }
    }

    return cleaned;
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

let instance: AutoContinuationEngine | null = null;

export function getAutoContinuation(config?: Partial<ContinuationConfig>): AutoContinuationEngine {
  if (!instance) {
    instance = new AutoContinuationEngine(config);
  }
  return instance;
}

export function resetAutoContinuation(): void {
  instance = null;
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * 응답이 완전한지 빠르게 검사
 */
export function isResponseComplete(content: string): boolean {
  return validateCompleteness(content).isComplete;
}

/**
 * 추정 완성도 백분율
 */
export function estimateCompleteness(content: string): number {
  const result = validateCompleteness(content);
  return Math.round(result.confidence * 100);
}

/**
 * 연속 생성이 필요한지 확인
 */
export function needsContinuation(content: string): {
  needs: boolean;
  reason: string;
  suggestion: string;
} {
  const result = validateCompleteness(content);

  if (result.isComplete) {
    return { needs: false, reason: '', suggestion: '' };
  }

  return {
    needs: true,
    reason: result.missingParts.join(', ') || result.truncationType,
    suggestion: result.suggestedContinuation,
  };
}
