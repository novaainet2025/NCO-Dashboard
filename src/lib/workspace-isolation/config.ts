/**
 * Workspace Isolation Configuration
 */

export interface IsolationConfig {
  /** 워크스페이스 ID 필수 여부 (기본: true) */
  requireWorkspaceId: boolean;

  /** 기본 워크스페이스 사용 허용 여부 (기본: false) */
  allowDefaultWorkspace: boolean;

  /** 기본 워크스페이스 ID (allowDefaultWorkspace가 true일 때만 사용) */
  defaultWorkspaceId: string;

  /** 락 타임아웃 (ms) */
  lockTimeout: number;

  /** 락 최대 재시도 횟수 */
  lockMaxRetries: number;

  /** 락 재시도 간격 (ms) */
  lockRetryInterval: number;

  /** 캐시 TTL (ms) */
  cacheTTL: number;

  /** 검증 캐시 활성화 */
  enableValidationCache: boolean;

  /** 엄격 모드 - 모든 검증 실패를 에러로 처리 */
  strictMode: boolean;

  /** 로깅 활성화 */
  enableLogging: boolean;

  /** 저장소 키 프리픽스 */
  storageKeyPrefix: string;
}

/**
 * 기본 격리 설정
 */
export const ISOLATION_CONFIG: IsolationConfig = {
  // 필수 설정
  requireWorkspaceId: true,
  allowDefaultWorkspace: false,
  defaultWorkspaceId: '',

  // 락 설정
  lockTimeout: 30000,        // 30초
  lockMaxRetries: 3,
  lockRetryInterval: 1000,   // 1초

  // 캐시 설정
  cacheTTL: 300000,          // 5분
  enableValidationCache: true,

  // 동작 설정
  strictMode: true,
  enableLogging: true,

  // 저장소 설정
  storageKeyPrefix: 'nco-ws-',
};

/**
 * 개발 환경용 설정 (덜 엄격)
 */
export const DEV_ISOLATION_CONFIG: IsolationConfig = {
  ...ISOLATION_CONFIG,
  strictMode: false,
  allowDefaultWorkspace: true,
  defaultWorkspaceId: 'dev-workspace',
  enableLogging: true,
};

/**
 * 프로덕션 환경용 설정 (엄격)
 */
export const PROD_ISOLATION_CONFIG: IsolationConfig = {
  ...ISOLATION_CONFIG,
  strictMode: true,
  allowDefaultWorkspace: false,
  lockTimeout: 60000,
  enableLogging: false,
};

/**
 * 현재 환경에 맞는 설정 반환
 */
export function getIsolationConfig(): IsolationConfig {
  const env = import.meta.env?.MODE || 'development';

  switch (env) {
    case 'production':
      return PROD_ISOLATION_CONFIG;
    case 'development':
    default:
      return ISOLATION_CONFIG;
  }
}
