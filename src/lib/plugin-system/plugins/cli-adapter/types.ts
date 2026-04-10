/**
 * NCO CLI Adapter - Type Definitions
 *
 * 9개 AI CLI 도구 통합 인터페이스
 *
 * @module plugin-system/plugins/cli-adapter/types
 * @version 1.0.0
 */

// ============================================================================
// AI Provider Types
// ============================================================================

export type AIProvider =
  | 'gemini'
  | 'gemini-api'
  | 'codex'
  | 'ollama'
  | 'claude-code'
  | 'copilot'
  | 'cursor-agent'
  | 'aider'
  | 'opencode';

export const ALL_AI_PROVIDERS: AIProvider[] = [
  'gemini',
  'gemini-api',
  'codex',
  'ollama',
  'claude-code',
  'copilot',
  'cursor-agent',
  'aider',
  'opencode',
];

// ============================================================================
// CLI Command Types
// ============================================================================

/**
 * CLI 실행 옵션
 */
export interface CLIExecuteOptions {
  /** 작업 디렉토리 */
  cwd?: string;
  /** 환경 변수 */
  env?: Record<string, string>;
  /** 타임아웃 (ms) */
  timeout?: number;
  /** 스트리밍 모드 */
  streaming?: boolean;
  /** 메타데이터 */
  metadata?: Record<string, unknown>;
}

/**
 * CLI 실행 결과
 */
export interface CLIExecuteResult {
  /** 성공 여부 */
  success: boolean;
  /** 응답 내용 */
  response?: string;
  /** 에러 메시지 */
  error?: string;
  /** 에러 코드 */
  errorCode?: string;
  /** 실행 시간 (ms) */
  executionTime: number;
  /** 토큰 수 (가능한 경우) */
  tokens?: {
    input?: number;
    output?: number;
    total?: number;
  };
  /** 메타데이터 */
  metadata?: Record<string, unknown>;
}

/**
 * 스트리밍 청크
 */
export interface CLIStreamChunk {
  /** 청크 타입 */
  type: 'token' | 'thinking' | 'tool_use' | 'error' | 'done';
  /** 청크 내용 */
  content: string;
  /** 타임스탬프 */
  timestamp: number;
  /** 메타데이터 */
  metadata?: Record<string, unknown>;
}

// ============================================================================
// CLI Adapter Interface
// ============================================================================

/**
 * CLI 어댑터 인터페이스
 *
 * 모든 AI CLI 도구가 구현해야 하는 통합 인터페이스
 */
export interface ICLIAdapter {
  /** AI Provider ID */
  readonly provider: AIProvider;

  /** CLI 도구 이름 */
  readonly name: string;

  /** CLI 도구 버전 */
  readonly version: string;

  /** 사용 가능 여부 확인 */
  isAvailable(): Promise<boolean>;

  /** 상태 확인 */
  getStatus(): Promise<CLIAdapterStatus>;

  /**
   * 프롬프트 실행
   */
  execute(prompt: string, options?: CLIExecuteOptions): Promise<CLIExecuteResult>;

  /**
   * 스트리밍 프롬프트 실행
   */
  executeStream(
    prompt: string,
    onChunk: (chunk: CLIStreamChunk) => void,
    options?: CLIExecuteOptions
  ): Promise<CLIExecuteResult>;

  /**
   * 실행 중단
   */
  abort(): Promise<void>;

  /**
   * 대화 초기화 (컨텍스트 리셋)
   */
  reset(): Promise<void>;
}

/**
 * CLI 어댑터 상태
 */
export interface CLIAdapterStatus {
  /** Provider */
  provider: AIProvider;
  /** 사용 가능 여부 */
  available: boolean;
  /** 정상 상태 여부 */
  healthy: boolean;
  /** 마지막 확인 시간 */
  lastChecked: string;
  /** 에러 카운트 */
  errorCount: number;
  /** 성공률 */
  successRate: number;
  /** 평균 응답 시간 (ms) */
  avgResponseTime?: number;
  /** Rate Limit 상태 */
  rateLimit?: {
    isLimited: boolean;
    remaining: number;
    resetAt?: string;
  };
  /** 추가 정보 */
  info?: Record<string, unknown>;
}

// ============================================================================
// CLI Command Definitions
// ============================================================================

/**
 * 각 AI Provider별 CLI 명령어 정의
 */
export const CLI_COMMANDS: Record<AIProvider, CLICommandConfig> = {
  'claude-code': {
    binary: 'claude',
    defaultArgs: ['--print', '--dangerously-skip-permissions'],
    streamArgs: ['--print', '--dangerously-skip-permissions'],
    versionArg: '--version',
    interactiveMode: false,
    supportsStreaming: true,
  },
  gemini: {
    binary: 'gemini',
    defaultArgs: ['--non-interactive'],
    streamArgs: ['--stream'],
    versionArg: '--version',
    interactiveMode: false,
    supportsStreaming: true,
  },
  'gemini-api': {
    binary: 'curl',
    defaultArgs: [], // API 호출용
    streamArgs: [],
    versionArg: '--version',
    interactiveMode: false,
    supportsStreaming: true,
    isApiMode: true,
  },
  codex: {
    binary: 'codex',
    defaultArgs: ['exec', '--json'],
    streamArgs: ['exec', '--stream'],
    versionArg: '--version',
    interactiveMode: false,
    supportsStreaming: true,
  },
  ollama: {
    binary: 'ollama',
    defaultArgs: ['run'],
    streamArgs: ['run'],
    versionArg: '--version',
    interactiveMode: true,
    supportsStreaming: true,
    defaultModel: 'llama3.2:latest',
  },
  copilot: {
    binary: 'gh',
    defaultArgs: ['copilot', 'suggest'],
    streamArgs: ['copilot', 'suggest'],
    versionArg: '--version',
    interactiveMode: false,
    supportsStreaming: false,
  },
  'cursor-agent': {
    binary: 'cursor',
    defaultArgs: ['--agent'],
    streamArgs: ['--agent', '--stream'],
    versionArg: '--version',
    interactiveMode: false,
    supportsStreaming: true,
  },
  aider: {
    binary: 'aider',
    defaultArgs: ['--yes', '--no-auto-commits'],
    streamArgs: ['--yes', '--no-auto-commits', '--stream'],
    versionArg: '--version',
    interactiveMode: true,
    supportsStreaming: true,
  },
  opencode: {
    binary: 'opencode',
    defaultArgs: ['run'],
    streamArgs: ['run', '--stream'],
    versionArg: '--version',
    interactiveMode: false,
    supportsStreaming: true,
    // Super provider: 75+ LLMs via antigravity
    features: ['antigravity', 'sisyphus', 'multi-llm'],
  },
};

/**
 * CLI 명령어 설정
 */
export interface CLICommandConfig {
  /** 실행 바이너리 */
  binary: string;
  /** 기본 인자 */
  defaultArgs: string[];
  /** 스트리밍 인자 */
  streamArgs: string[];
  /** 버전 확인 인자 */
  versionArg: string;
  /** 인터랙티브 모드 여부 */
  interactiveMode: boolean;
  /** 스트리밍 지원 여부 */
  supportsStreaming: boolean;
  /** API 모드 여부 */
  isApiMode?: boolean;
  /** 기본 모델 (ollama 등) */
  defaultModel?: string;
  /** 추가 기능 */
  features?: string[];
}

// ============================================================================
// CLI Registry Types
// ============================================================================

/**
 * CLI 어댑터 레지스트리 인터페이스
 */
export interface ICLIAdapterRegistry {
  /** 어댑터 등록 */
  register(adapter: ICLIAdapter): void;

  /** 어댑터 해제 */
  unregister(provider: AIProvider): void;

  /** 어댑터 가져오기 */
  get(provider: AIProvider): ICLIAdapter | undefined;

  /** 사용 가능한 어댑터 목록 */
  getAvailable(): Promise<ICLIAdapter[]>;

  /** 모든 어댑터 상태 */
  getAllStatus(): Promise<CLIAdapterStatus[]>;

  /** 최적 어댑터 선택 */
  selectBest(options?: SelectBestOptions): Promise<ICLIAdapter | null>;
}

/**
 * 최적 어댑터 선택 옵션
 */
export interface SelectBestOptions {
  /** 선호 provider */
  preferred?: AIProvider[];
  /** 제외 provider */
  excluded?: AIProvider[];
  /** 작업 유형 */
  taskType?: TaskType;
  /** 스트리밍 필요 여부 */
  requireStreaming?: boolean;
  /** 빠른 응답 필요 여부 */
  requireFast?: boolean;
}

/**
 * 작업 유형 (최적 AI 선택에 사용)
 */
export type TaskType =
  | 'code_review'
  | 'code_generation'
  | 'bug_fix'
  | 'refactoring'
  | 'documentation'
  | 'reasoning'
  | 'general';

/**
 * 작업 유형별 최적 Provider
 */
export const BEST_PROVIDERS_BY_TASK: Record<TaskType, AIProvider[]> = {
  code_review: ['claude-code', 'gemini', 'cursor-agent'],
  code_generation: ['gemini', 'codex', 'claude-code'],
  bug_fix: ['claude-code', 'aider', 'gemini'],
  refactoring: ['aider', 'claude-code', 'cursor-agent'],
  documentation: ['gemini', 'claude-code', 'copilot'],
  reasoning: ['claude-code', 'gemini', 'opencode'],
  general: ['claude-code', 'gemini', 'opencode'],
};

/**
 * Provider 지능 순위 (높을수록 우수)
 */
export const PROVIDER_INTELLIGENCE_RANKING: Record<AIProvider, number> = {
  'claude-code': 95,
  opencode: 90,
  gemini: 85,
  'gemini-api': 85,
  codex: 83,
  aider: 82,
  'cursor-agent': 78,
  copilot: 75,
  ollama: 70,
};

// ============================================================================
// Event Types
// ============================================================================

/**
 * CLI 어댑터 이벤트
 */
export type CLIAdapterEvent =
  | { type: 'adapter:registered'; provider: AIProvider }
  | { type: 'adapter:unregistered'; provider: AIProvider }
  | { type: 'adapter:available'; provider: AIProvider }
  | { type: 'adapter:unavailable'; provider: AIProvider; error?: string }
  | { type: 'adapter:rate_limited'; provider: AIProvider; resetAt?: string }
  | { type: 'adapter:error'; provider: AIProvider; error: string }
  | { type: 'execution:start'; provider: AIProvider; taskId: string }
  | { type: 'execution:complete'; provider: AIProvider; taskId: string; success: boolean }
  | { type: 'execution:chunk'; provider: AIProvider; taskId: string; chunk: CLIStreamChunk };
