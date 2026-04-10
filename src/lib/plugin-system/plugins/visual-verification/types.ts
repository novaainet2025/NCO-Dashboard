/**
 * NCO Visual Verification Plugin - Type Definitions
 *
 * 시각적 검증 시스템 타입 정의
 *
 * @module plugin-system/plugins/visual-verification/types
 * @version 1.0.0
 */

// ============================================================================
// Verification Types
// ============================================================================

/**
 * 검증 모드
 */
export type VerificationMode =
  | 'api_only'         // API만 검증 (브라우저 없음)
  | 'screenshot'       // 스크린샷 포함
  | 'full'             // 전체 검증
  | 'interactive';     // 인터랙티브 검증

/**
 * 검증 상태
 */
export type VerificationStatus =
  | 'pending'
  | 'running'
  | 'completed'
  | 'failed'
  | 'timeout';

/**
 * 검증 타겟
 */
export interface VerificationTarget {
  /** 타겟 ID */
  id: string;
  /** 타겟 타입 */
  type: 'url' | 'api' | 'element' | 'component';
  /** URL 또는 엔드포인트 */
  url: string;
  /** 설명 */
  description?: string;
  /** 선택자 (element 타입) */
  selector?: string;
  /** 기대 조건 */
  expectedConditions?: ExpectedCondition[];
}

/**
 * 기대 조건
 */
export interface ExpectedCondition {
  /** 조건 타입 */
  type: 'visible' | 'hidden' | 'contains' | 'matches' | 'status_code' | 'response_time';
  /** 값 */
  value: string | number | RegExp;
  /** 타임아웃 (ms) */
  timeout?: number;
}

// ============================================================================
// Verification Request/Result Types
// ============================================================================

/**
 * 검증 요청
 */
export interface VerificationRequest {
  /** 요청 ID */
  id: string;
  /** 검증 모드 */
  mode: VerificationMode;
  /** 타겟 목록 */
  targets: VerificationTarget[];
  /** 옵션 */
  options?: VerificationOptions;
  /** 생성 시간 */
  createdAt: string;
}

/**
 * 검증 옵션
 */
export interface VerificationOptions {
  /** 타임아웃 (ms) */
  timeout?: number;
  /** 스크린샷 저장 */
  saveScreenshots?: boolean;
  /** 스크린샷 경로 */
  screenshotPath?: string;
  /** 전체 페이지 스크린샷 */
  fullPage?: boolean;
  /** 뷰포트 크기 */
  viewport?: { width: number; height: number };
  /** 헤더 */
  headers?: Record<string, string>;
  /** 인증 */
  auth?: { username: string; password: string };
  /** 프록시 */
  proxy?: string;
  /** 재시도 */
  retries?: number;
}

/**
 * 검증 결과
 */
export interface VerificationResult {
  /** 요청 ID */
  requestId: string;
  /** 상태 */
  status: VerificationStatus;
  /** 전체 성공 여부 */
  success: boolean;
  /** 개별 타겟 결과 */
  targetResults: TargetVerificationResult[];
  /** 스크린샷 경로 (있는 경우) */
  screenshots?: string[];
  /** 총 실행 시간 (ms) */
  totalTime: number;
  /** 에러 (실패 시) */
  error?: string;
  /** 완료 시간 */
  completedAt: string;
}

/**
 * 타겟별 검증 결과
 */
export interface TargetVerificationResult {
  /** 타겟 ID */
  targetId: string;
  /** 성공 여부 */
  success: boolean;
  /** 상태 코드 (HTTP 요청) */
  statusCode?: number;
  /** 응답 시간 (ms) */
  responseTime?: number;
  /** 조건별 결과 */
  conditionResults?: ConditionResult[];
  /** 스크린샷 경로 */
  screenshot?: string;
  /** 에러 메시지 */
  error?: string;
  /** 응답 데이터 (API 검증) */
  responseData?: unknown;
}

/**
 * 조건 검증 결과
 */
export interface ConditionResult {
  /** 조건 */
  condition: ExpectedCondition;
  /** 통과 여부 */
  passed: boolean;
  /** 실제 값 */
  actualValue?: unknown;
  /** 메시지 */
  message?: string;
}

// ============================================================================
// Visual Verifier Interface
// ============================================================================

/**
 * 시각적 검증기 인터페이스
 */
export interface IVisualVerifier {
  /** 검증 실행 */
  verify(request: VerificationRequest): Promise<VerificationResult>;

  /** API만 검증 */
  verifyApi(url: string, options?: ApiVerificationOptions): Promise<ApiVerificationResult>;

  /** 스크린샷 캡처 */
  captureScreenshot(url: string, options?: ScreenshotOptions): Promise<ScreenshotResult>;

  /** 요소 검증 */
  verifyElement(url: string, selector: string, conditions?: ExpectedCondition[]): Promise<ElementVerificationResult>;

  /** 상태 조회 */
  getStatus(): VerifierStatus;

  /** 브라우저 정리 */
  cleanup(): Promise<void>;

  /** 이벤트 구독 */
  onEvent(handler: (event: VisualVerificationEvent) => void): () => void;
}

/**
 * 검증기 상태
 */
export interface VerifierStatus {
  /** 브라우저 실행 중 */
  browserRunning: boolean;
  /** 진행 중인 검증 수 */
  activeVerifications: number;
  /** 완료된 검증 수 */
  completedCount: number;
  /** 실패한 검증 수 */
  failedCount: number;
  /** 마지막 검증 시간 */
  lastVerificationAt?: string;
}

// ============================================================================
// API Verification Types
// ============================================================================

/**
 * API 검증 옵션
 */
export interface ApiVerificationOptions {
  /** HTTP 메서드 */
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  /** 헤더 */
  headers?: Record<string, string>;
  /** 바디 */
  body?: unknown;
  /** 타임아웃 (ms) */
  timeout?: number;
  /** 기대 상태 코드 */
  expectedStatus?: number | number[];
  /** 기대 응답 스키마 */
  expectedSchema?: unknown;
}

/**
 * API 검증 결과
 */
export interface ApiVerificationResult {
  /** 성공 여부 */
  success: boolean;
  /** 상태 코드 */
  statusCode: number;
  /** 응답 시간 (ms) */
  responseTime: number;
  /** 응답 헤더 */
  headers: Record<string, string>;
  /** 응답 바디 */
  body?: unknown;
  /** 스키마 검증 결과 */
  schemaValidation?: {
    valid: boolean;
    errors?: string[];
  };
  /** 에러 */
  error?: string;
}

// ============================================================================
// Screenshot Types
// ============================================================================

/**
 * 스크린샷 옵션
 */
export interface ScreenshotOptions {
  /** 전체 페이지 */
  fullPage?: boolean;
  /** 뷰포트 */
  viewport?: { width: number; height: number };
  /** 포맷 */
  type?: 'png' | 'jpeg';
  /** 품질 (jpeg만) */
  quality?: number;
  /** 저장 경로 */
  path?: string;
  /** 요소 선택자 */
  selector?: string;
  /** 대기 시간 (ms) */
  waitFor?: number;
}

/**
 * 스크린샷 결과
 */
export interface ScreenshotResult {
  /** 성공 여부 */
  success: boolean;
  /** 파일 경로 */
  path?: string;
  /** Base64 데이터 */
  base64?: string;
  /** 크기 */
  size?: { width: number; height: number };
  /** 에러 */
  error?: string;
}

// ============================================================================
// Element Verification Types
// ============================================================================

/**
 * 요소 검증 결과
 */
export interface ElementVerificationResult {
  /** 성공 여부 */
  success: boolean;
  /** 요소 존재 여부 */
  exists: boolean;
  /** 요소 표시 여부 */
  visible?: boolean;
  /** 요소 텍스트 */
  text?: string;
  /** 요소 속성 */
  attributes?: Record<string, string>;
  /** 요소 위치/크기 */
  boundingBox?: { x: number; y: number; width: number; height: number };
  /** 조건 결과 */
  conditionResults?: ConditionResult[];
  /** 에러 */
  error?: string;
}

// ============================================================================
// Playwright Integration Types
// ============================================================================

/**
 * Playwright 브라우저 설정
 */
export interface PlaywrightConfig {
  /** 브라우저 타입 */
  browser: 'chromium' | 'firefox' | 'webkit';
  /** 헤드리스 모드 */
  headless: boolean;
  /** 슬로우모 (ms) */
  slowMo?: number;
  /** 기본 뷰포트 */
  viewport?: { width: number; height: number };
  /** 디바이스 에뮬레이션 */
  device?: string;
  /** 프록시 */
  proxy?: { server: string; username?: string; password?: string };
}

// ============================================================================
// Events
// ============================================================================

/**
 * 시각적 검증 이벤트
 */
export type VisualVerificationEvent =
  | { type: 'verification:started'; requestId: string }
  | { type: 'verification:completed'; result: VerificationResult }
  | { type: 'verification:failed'; requestId: string; error: string }
  | { type: 'screenshot:captured'; path: string }
  | { type: 'api:verified'; url: string; success: boolean }
  | { type: 'element:verified'; selector: string; success: boolean }
  | { type: 'browser:launched' }
  | { type: 'browser:closed' };

// ============================================================================
// Default Configuration
// ============================================================================

/**
 * 기본 검증 옵션
 */
export const DEFAULT_VERIFICATION_OPTIONS: VerificationOptions = {
  timeout: 30000,
  saveScreenshots: true,
  screenshotPath: '.playwright-mcp',
  fullPage: false,
  viewport: { width: 1280, height: 720 },
  retries: 1,
};

/**
 * 기본 Playwright 설정
 */
export const DEFAULT_PLAYWRIGHT_CONFIG: PlaywrightConfig = {
  browser: 'chromium',
  headless: true,
  viewport: { width: 1280, height: 720 },
};
