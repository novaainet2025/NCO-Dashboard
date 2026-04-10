/**
import { Framer } from 'lucide-react';

 * CSS Brace Balancer - CSS 중괄호 균형 수정
 *
 * Framer/Webflow에서 생성된 CSS의 중괄호 불균형 문제 해결
 * - 중괄호 스택 추적
 * - 불균형 감지 및 자동 수정
 * - @supports, @media 중첩 처리
 * - Framer 에디터 CSS 제거
 */

// ============================================
// Types
// ============================================

export interface BraceBalanceResult {
  /** 수정된 CSS */
  css: string;
  /** 균형 상태 */
  isBalanced: boolean;
  /** 원본 여는 괄호 수 */
  originalOpenCount: number;
  /** 원본 닫는 괄호 수 */
  originalCloseCount: number;
  /** 추가된 괄호 수 */
  addedBraces: number;
  /** 제거된 괄호 수 */
  removedBraces: number;
  /** 수정된 라인 */
  modifiedLines: number[];
  /** 경고 */
  warnings: string[];
}

export interface CSSCleanupResult {
  /** 정리된 CSS */
  css: string;
  /** 제거된 규칙 수 */
  removedRules: number;
  /** 제거된 선택자 목록 */
  removedSelectors: string[];
  /** 제거된 바이트 수 */
  removedBytes: number;
}

export interface CSSValidationResult {
  /** 유효성 */
  isValid: boolean;
  /** 에러 목록 */
  errors: CSSError[];
  /** 경고 목록 */
  warnings: string[];
}

export interface CSSError {
  /** 에러 타입 */
  type: 'brace' | 'syntax' | 'property' | 'selector';
  /** 라인 번호 */
  line: number;
  /** 컬럼 */
  column?: number;
  /** 에러 메시지 */
  message: string;
}

// ============================================
// Brace Balance Functions
// ============================================

/**
 * CSS 중괄호 균형 확인
 */
export function checkBraceBalance(css: string): {
  isBalanced: boolean;
  openCount: number;
  closeCount: number;
  imbalancePositions: number[];
} {
  let openCount = 0;
  let closeCount = 0;
  let balance = 0;
  const imbalancePositions: number[] = [];

  // 문자열과 주석 내부는 무시
  let inString = false;
  let inComment = false;
  let stringChar = '';

  for (let i = 0; i < css.length; i++) {
    const char = css[i];
    const nextChar = css[i + 1];
    const prevChar = css[i - 1];

    // 주석 시작/끝
    if (!inString && char === '/' && nextChar === '*') {
      inComment = true;
      continue;
    }
    if (inComment && char === '*' && nextChar === '/') {
      inComment = false;
      i++; // skip /
      continue;
    }
    if (inComment) continue;

    // 문자열 시작/끝
    if ((char === '"' || char === "'") && prevChar !== '\\') {
      if (!inString) {
        inString = true;
        stringChar = char;
      } else if (char === stringChar) {
        inString = false;
      }
      continue;
    }
    if (inString) continue;

    // 중괄호 카운트
    if (char === '{') {
      openCount++;
      balance++;
    } else if (char === '}') {
      closeCount++;
      balance--;
      if (balance < 0) {
        imbalancePositions.push(i);
      }
    }
  }

  return {
    isBalanced: balance === 0,
    openCount,
    closeCount,
    imbalancePositions,
  };
}

/**
 * CSS 중괄호 균형 수정
 */
export function balanceBraces(css: string): BraceBalanceResult {
  const check = checkBraceBalance(css);
  const warnings: string[] = [];
  const modifiedLines: number[] = [];

  if (check.isBalanced) {
    return {
      css,
      isBalanced: true,
      originalOpenCount: check.openCount,
      originalCloseCount: check.closeCount,
      addedBraces: 0,
      removedBraces: 0,
      modifiedLines: [],
      warnings: [],
    };
  }

  let result = css;
  let addedBraces = 0;
  let removedBraces = 0;

  const diff = check.openCount - check.closeCount;

  if (diff > 0) {
    // 여는 괄호가 더 많음 → 닫는 괄호 추가
    warnings.push(`Adding ${diff} closing brace(s) at the end`);

    // 마지막에 닫는 괄호 추가
    result = result.trimEnd() + '\n' + '}'.repeat(diff) + '\n';
    addedBraces = diff;

    const lines = css.split('\n');
    modifiedLines.push(lines.length);
  } else if (diff < 0) {
    // 닫는 괄호가 더 많음 → 여분의 닫는 괄호 제거
    const excess = Math.abs(diff);
    warnings.push(`Removing ${excess} excess closing brace(s)`);

    // 불균형 위치에서 여분의 닫는 괄호 제거
    const lines = result.split('\n');
    let removed = 0;

    for (let i = lines.length - 1; i >= 0 && removed < excess; i--) {
      const line = lines[i];

      // 빈 줄이거나 닫는 괄호만 있는 줄 찾기
      if (/^\s*\}\s*$/.test(line)) {
        // 이전 줄 확인 (동일한 규칙의 끝인지)
        if (i > 0) {
          const prevLine = lines[i - 1];
          // @supports, @media 등의 끝이 아닌 경우만 제거
          if (!/@(supports|media|keyframes|font-face|layer|container|scope)/.test(prevLine)) {
            lines.splice(i, 1);
            removed++;
            modifiedLines.push(i + 1);
          }
        }
      }
    }

    result = lines.join('\n');
    removedBraces = removed;

    // 여전히 불균형이면 추가 처리
    if (removed < excess) {
      // 마지막 닫는 괄호들 중 여분 제거
      const remaining = excess - removed;
      result = result.replace(
        new RegExp(`(}\\s*){${remaining + 1}}$`),
        '}\n'
      );
      removedBraces = excess;
    }
  }

  // 최종 확인
  const finalCheck = checkBraceBalance(result);

  return {
    css: result,
    isBalanced: finalCheck.isBalanced,
    originalOpenCount: check.openCount,
    originalCloseCount: check.closeCount,
    addedBraces,
    removedBraces,
    modifiedLines,
    warnings,
  };
}

// ============================================
// Framer CSS Cleanup
// ============================================

/** Framer 에디터/개발용 선택자 패턴 */
const FRAMER_EDITOR_PATTERNS = [
  /#__framer-editorbar/,
  /\.framer-editorbar/,
  /#__framer_badge/,
  /\.framer-badge/,
  /#__framer-badge/,
  /\.framer-dev-/,
  /#framer-editor/,
  /\[data-framer-editor/,
  /\.framer-.*-debug/,
  /\.framer-.*-overlay/,
];

/** Framer 트래킹 스크립트 관련 선택자 */
const FRAMER_TRACKING_PATTERNS = [
  /\.framer-analytics/,
  /\.framer-tracking/,
  /\[data-framer-track/,
];

/**
 * Framer 에디터/개발용 CSS 제거
 */
export function cleanupFramerCSS(css: string): CSSCleanupResult {
  let result = css;
  let removedRules = 0;
  const removedSelectors: string[] = [];
  const originalLength = css.length;

  // 모든 패턴 결합
  const allPatterns = [...FRAMER_EDITOR_PATTERNS, ...FRAMER_TRACKING_PATTERNS];

  // CSS 규칙 파싱 및 제거
  // 간단한 정규식 기반 접근 (완전한 CSS 파서는 아님)
  for (const pattern of allPatterns) {
    // 선택자 { ... } 패턴 매칭
    const rulePattern = new RegExp(
      `[^{}]*${pattern.source}[^{]*\\{[^}]*\\}`,
      'gis'
    );

    const matches = result.match(rulePattern);
    if (matches) {
      matches.forEach(match => {
        const selectorMatch = match.match(/^([^{]+)\{/);
        if (selectorMatch) {
          removedSelectors.push(selectorMatch[1].trim());
        }
        removedRules++;
      });
      result = result.replace(rulePattern, '');
    }
  }

  // 빈 @media, @supports 규칙 제거
  result = result.replace(/@(media|supports)[^{]*\{\s*\}/g, '');

  // 연속된 빈 줄 정리
  result = result.replace(/\n{3,}/g, '\n\n');

  return {
    css: result,
    removedRules,
    removedSelectors,
    removedBytes: originalLength - result.length,
  };
}

// ============================================
// CSS Validation
// ============================================

/**
 * CSS 유효성 검사
 */
export function validateCSS(css: string): CSSValidationResult {
  const errors: CSSError[] = [];
  const warnings: string[] = [];

  // 1. 중괄호 균형 검사
  const braceCheck = checkBraceBalance(css);
  if (!braceCheck.isBalanced) {
    const diff = braceCheck.openCount - braceCheck.closeCount;
    errors.push({
      type: 'brace',
      line: 0,
      message: diff > 0
        ? `Missing ${diff} closing brace(s)`
        : `${Math.abs(diff)} extra closing brace(s)`,
    });
  }

  // 2. 라인별 검사
  const lines = css.split('\n');
  let inRule = false;
  let currentSelector = '';

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineNum = i + 1;

    // 빈 선택자 검사
    if (/^\s*\{\s*$/.test(line) && !currentSelector.trim()) {
      errors.push({
        type: 'selector',
        line: lineNum,
        message: 'Empty selector before opening brace',
      });
    }

    // 잘못된 속성 값 검사 (기본적인)
    const propertyMatch = line.match(/^\s*([a-z-]+)\s*:\s*;/i);
    if (propertyMatch) {
      errors.push({
        type: 'property',
        line: lineNum,
        message: `Empty value for property "${propertyMatch[1]}"`,
      });
    }

    // 세미콜론 누락 경고 (속성 라인에서)
    if (
      inRule &&
      /^\s*[a-z-]+\s*:[^;{}]+$/.test(line) &&
      !line.trim().endsWith('{') &&
      !line.trim().endsWith('}')
    ) {
      // 다음 줄이 속성이거나 닫는 괄호인 경우
      const nextLine = lines[i + 1]?.trim() || '';
      if (nextLine.startsWith('}') || /^[a-z-]+\s*:/.test(nextLine)) {
        warnings.push(`Line ${lineNum}: Possible missing semicolon`);
      }
    }

    // 규칙 상태 추적
    if (line.includes('{')) {
      inRule = true;
      currentSelector = line.split('{')[0];
    }
    if (line.includes('}')) {
      inRule = false;
      currentSelector = '';
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
  };
}

// ============================================
// Full CSS Processing
// ============================================

export interface CSSProcessResult {
  /** 처리된 CSS */
  css: string;
  /** 균형 수정 결과 */
  balanceResult: BraceBalanceResult;
  /** 정리 결과 */
  cleanupResult: CSSCleanupResult;
  /** 유효성 검사 결과 */
  validationResult: CSSValidationResult;
}

/**
 * CSS 전체 처리 (균형 수정 + 정리 + 검증)
 */
export function processCSS(
  css: string,
  options: {
    balance?: boolean;
    cleanup?: boolean;
    validate?: boolean;
  } = {}
): CSSProcessResult {
  const { balance = true, cleanup = true, validate = true } = options;

  let result = css;

  // 1. Framer CSS 정리
  const cleanupResult = cleanup
    ? cleanupFramerCSS(result)
    : { css: result, removedRules: 0, removedSelectors: [], removedBytes: 0 };
  result = cleanupResult.css;

  // 2. 중괄호 균형 수정
  const balanceResult = balance
    ? balanceBraces(result)
    : {
        css: result,
        isBalanced: checkBraceBalance(result).isBalanced,
        originalOpenCount: 0,
        originalCloseCount: 0,
        addedBraces: 0,
        removedBraces: 0,
        modifiedLines: [],
        warnings: [],
      };
  result = balanceResult.css;

  // 3. 유효성 검사
  const validationResult = validate
    ? validateCSS(result)
    : { isValid: true, errors: [], warnings: [] };

  return {
    css: result,
    balanceResult,
    cleanupResult,
    validationResult,
  };
}

// ============================================
// Export
// ============================================

export {
  FRAMER_EDITOR_PATTERNS,
  FRAMER_TRACKING_PATTERNS,
};
