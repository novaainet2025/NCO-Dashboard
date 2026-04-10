/**
 * NCO Auto Fix Plugin - Type Definitions
 *
 * 자동 에러/버그 수정 타입 정의
 *
 * @module plugin-system/plugins/auto-fix/types
 * @version 1.0.0
 */

import type { AIProvider } from '../cli-adapter/types';

// ============================================================================
// Error Types
// ============================================================================

/**
 * 에러 심각도
 */
export type ErrorSeverity = 'critical' | 'high' | 'medium' | 'low' | 'info';

/**
 * 에러 카테고리
 */
export type ErrorCategory =
  | 'syntax'           // 구문 오류
  | 'type'             // 타입 오류
  | 'runtime'          // 런타임 오류
  | 'logic'            // 로직 오류
  | 'performance'      // 성능 문제
  | 'security'         // 보안 문제
  | 'style'            // 스타일 문제
  | 'dependency'       // 의존성 문제
  | 'configuration'    // 설정 문제
  | 'unknown';         // 알 수 없는 오류

/**
 * 감지된 에러
 */
export interface DetectedError {
  /** 에러 ID */
  id: string;
  /** 에러 메시지 */
  message: string;
  /** 에러 카테고리 */
  category: ErrorCategory;
  /** 심각도 */
  severity: ErrorSeverity;
  /** 파일 경로 */
  file?: string;
  /** 라인 번호 */
  line?: number;
  /** 컬럼 번호 */
  column?: number;
  /** 코드 스니펫 */
  codeSnippet?: string;
  /** 스택 트레이스 */
  stack?: string;
  /** 소스 (lint, build, test 등) */
  source: string;
  /** 발생 시간 */
  detectedAt: string;
  /** 지문 (중복 감지용) */
  fingerprint: string;
  /** 메타데이터 */
  metadata?: Record<string, unknown>;
}

// ============================================================================
// Fix Types
// ============================================================================

/**
 * 수정 상태
 */
export type FixStatus =
  | 'pending'
  | 'analyzing'
  | 'generating'
  | 'applying'
  | 'verifying'
  | 'completed'
  | 'failed'
  | 'rejected';

/**
 * 수정 제안
 */
export interface FixSuggestion {
  /** 제안 ID */
  id: string;
  /** 에러 ID */
  errorId: string;
  /** 제안 설명 */
  description: string;
  /** 수정 코드 */
  fix: CodeFix[];
  /** 신뢰도 (0-1) */
  confidence: number;
  /** 제안한 AI */
  suggestedBy: AIProvider;
  /** 자동 적용 가능 여부 */
  autoApplicable: boolean;
  /** 부작용 위험 */
  riskLevel: 'safe' | 'moderate' | 'risky';
  /** 예상 영향 범위 */
  impactScope: string[];
  /** 생성 시간 */
  createdAt: string;
}

/**
 * 코드 수정
 */
export interface CodeFix {
  /** 파일 경로 */
  file: string;
  /** 수정 타입 */
  type: 'replace' | 'insert' | 'delete';
  /** 시작 위치 */
  start: { line: number; column: number };
  /** 끝 위치 */
  end: { line: number; column: number };
  /** 기존 코드 */
  oldCode?: string;
  /** 새 코드 */
  newCode?: string;
}

/**
 * 수정 결과
 */
export interface FixResult {
  /** 에러 ID */
  errorId: string;
  /** 제안 ID */
  suggestionId: string;
  /** 성공 여부 */
  success: boolean;
  /** 수정 상태 */
  status: FixStatus;
  /** 적용된 수정 */
  appliedFixes: CodeFix[];
  /** 검증 결과 */
  verification?: VerificationResult;
  /** 롤백 가능 여부 */
  canRollback: boolean;
  /** 실행 시간 (ms) */
  executionTime: number;
  /** 에러 (실패 시) */
  error?: string;
  /** 완료 시간 */
  completedAt: string;
}

/**
 * 검증 결과
 */
export interface VerificationResult {
  /** 검증 통과 여부 */
  passed: boolean;
  /** 검증 항목별 결과 */
  checks: VerificationCheck[];
  /** 새로운 에러 발생 여부 */
  newErrors: DetectedError[];
  /** 검증 시간 */
  verifiedAt: string;
}

/**
 * 검증 항목
 */
export interface VerificationCheck {
  /** 항목 이름 */
  name: string;
  /** 통과 여부 */
  passed: boolean;
  /** 메시지 */
  message?: string;
}

// ============================================================================
// Auto Fix Engine Interface
// ============================================================================

/**
 * 자동 수정 엔진 인터페이스
 */
export interface IAutoFixEngine {
  /** 에러 분석 */
  analyzeError(error: DetectedError): Promise<FixSuggestion[]>;

  /** 수정 적용 */
  applyFix(suggestion: FixSuggestion): Promise<FixResult>;

  /** 수정 검증 */
  verifyFix(result: FixResult): Promise<VerificationResult>;

  /** 롤백 */
  rollback(resultId: string): Promise<boolean>;

  /** 자동 수정 실행 */
  autoFix(errors: DetectedError[], options?: AutoFixOptions): Promise<AutoFixReport>;

  /** 이벤트 구독 */
  onEvent(handler: (event: AutoFixEvent) => void): () => void;
}

/**
 * 자동 수정 옵션
 */
export interface AutoFixOptions {
  /** 자동 적용 활성화 */
  autoApply: boolean;
  /** 최대 신뢰도 임계값 (이상일 때만 자동 적용) */
  minConfidence: number;
  /** 허용 위험 수준 */
  maxRiskLevel: 'safe' | 'moderate' | 'risky';
  /** 검증 활성화 */
  verifyAfterFix: boolean;
  /** 롤백 활성화 */
  enableRollback: boolean;
  /** 처리할 카테고리 */
  categories?: ErrorCategory[];
  /** 제외할 파일 패턴 */
  excludePatterns?: string[];
  /** AI Provider 선호도 */
  preferredProviders?: AIProvider[];
}

/**
 * 자동 수정 보고서
 */
export interface AutoFixReport {
  /** 총 에러 수 */
  totalErrors: number;
  /** 분석된 에러 수 */
  analyzedCount: number;
  /** 수정 제안 수 */
  suggestionsCount: number;
  /** 적용된 수정 수 */
  appliedCount: number;
  /** 성공 수 */
  successCount: number;
  /** 실패 수 */
  failedCount: number;
  /** 롤백된 수 */
  rolledBackCount: number;
  /** 상세 결과 */
  results: FixResult[];
  /** 총 실행 시간 (ms) */
  totalExecutionTime: number;
  /** 보고서 생성 시간 */
  generatedAt: string;
}

// ============================================================================
// Error Detection Types
// ============================================================================

/**
 * 에러 감지기 인터페이스
 */
export interface IErrorDetector {
  /** 에러 감지 소스 */
  source: string;
  /** 감지 실행 */
  detect(): Promise<DetectedError[]>;
  /** 활성화 여부 */
  isEnabled(): boolean;
}

/**
 * 에러 감지 설정
 */
export interface ErrorDetectionConfig {
  /** TypeScript 에러 감지 */
  typescript: boolean;
  /** ESLint 에러 감지 */
  eslint: boolean;
  /** 빌드 에러 감지 */
  build: boolean;
  /** 테스트 에러 감지 */
  test: boolean;
  /** 런타임 에러 감지 */
  runtime: boolean;
  /** 감지 주기 (ms) */
  pollInterval?: number;
}

// ============================================================================
// Events
// ============================================================================

/**
 * 자동 수정 이벤트
 */
export type AutoFixEvent =
  | { type: 'error:detected'; error: DetectedError }
  | { type: 'error:analyzing'; errorId: string }
  | { type: 'suggestion:generated'; suggestion: FixSuggestion }
  | { type: 'fix:applying'; suggestionId: string }
  | { type: 'fix:applied'; result: FixResult }
  | { type: 'fix:verified'; resultId: string; passed: boolean }
  | { type: 'fix:rolled_back'; resultId: string }
  | { type: 'autofix:started'; errorCount: number }
  | { type: 'autofix:completed'; report: AutoFixReport };
