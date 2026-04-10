/**
 * NCO Plugin System - Type Definitions
 *
 * 모든 NCO 기능은 플러그인으로 구현됩니다.
 * 핵심 코어는 수정하지 않고 플러그인으로 기능을 추가/제거합니다.
 *
 * @module plugin-system/types
 * @version 1.0.0
 */

// AIProvider type - matches src/types/ai-provider.ts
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

// ============================================================================
// Plugin Lifecycle States
// ============================================================================

export type PluginState =
  | 'unloaded'    // 로드되지 않음
  | 'loading'     // 로딩 중
  | 'loaded'      // 로드됨 (비활성)
  | 'enabling'    // 활성화 중
  | 'enabled'     // 활성화됨
  | 'disabling'   // 비활성화 중
  | 'disabled'    // 비활성화됨
  | 'error';      // 오류 상태

// ============================================================================
// Plugin Metadata
// ============================================================================

export interface PluginMetadata {
  /** 고유 플러그인 ID (예: 'nco-auto-fix') */
  id: string;

  /** 표시 이름 */
  name: string;

  /** 버전 (semver) */
  version: string;

  /** 설명 */
  description: string;

  /** 작성자 */
  author?: string;

  /** 플러그인 카테고리 */
  category: PluginCategory;

  /** 의존하는 다른 플러그인 ID 목록 */
  dependencies?: string[];

  /** 이 플러그인과 충돌하는 플러그인 ID 목록 */
  conflicts?: string[];

  /** 지원하는 AI Provider 목록 (없으면 전체) */
  supportedProviders?: AIProvider[];

  /** 태그 */
  tags?: string[];

  /** 홈페이지/문서 URL */
  homepage?: string;
}

export type PluginCategory =
  | 'core'           // 핵심 시스템
  | 'ai'             // AI 관련
  | 'workflow'       // 워크플로우
  | 'monitoring'     // 모니터링
  | 'verification'   // 검증
  | 'knowledge'      // 지식 관리
  | 'ui'             // UI 확장
  | 'integration'    // 외부 통합
  | 'utility';       // 유틸리티

// ============================================================================
// Plugin Configuration
// ============================================================================

export interface PluginConfig {
  /** 플러그인 활성화 여부 */
  enabled: boolean;

  /** 플러그인별 설정 */
  settings: Record<string, unknown>;

  /** 우선순위 (낮을수록 먼저 로드) */
  priority?: number;

  /** 자동 시작 여부 */
  autoStart?: boolean;
}

// ============================================================================
// Plugin Hooks
// ============================================================================

export interface PluginHooks {
  /** 태스크 실행 전 */
  beforeTask?: (context: TaskContext) => Promise<TaskContext>;

  /** 태스크 실행 후 */
  afterTask?: (context: TaskContext, result: TaskResult) => Promise<TaskResult>;

  /** 에러 발생 시 */
  onError?: (error: PluginError, context?: TaskContext) => Promise<void>;

  /** 토론 메시지 수신 시 */
  onDiscussionMessage?: (message: DiscussionMessage) => Promise<void>;

  /** AI 응답 수신 시 */
  onAIResponse?: (response: AIResponse) => Promise<AIResponse>;

  /** 상태 변경 시 */
  onStateChange?: (oldState: PluginState, newState: PluginState) => void;
}

// ============================================================================
// Plugin API
// ============================================================================

/**
 * Base Plugin API interface.
 * Plugins should extend this with their specific API methods.
 * Using 'any' for flexibility with specific parameter types.
 */
export interface PluginAPI {
  /** API 함수들 - using any for flexibility with specific parameter types */
  [key: string]: (...args: any[]) => any;
}

// ============================================================================
// Plugin Interface
// ============================================================================

export interface NCOPlugin {
  /** 플러그인 메타데이터 */
  metadata: PluginMetadata;

  /** 기본 설정 */
  defaultConfig?: Partial<PluginConfig>;

  /** 플러그인 로드 시 호출 */
  onLoad?(context: PluginContext): Promise<void>;

  /** 플러그인 언로드 시 호출 */
  onUnload?(context: PluginContext): Promise<void>;

  /** 플러그인 활성화 시 호출 */
  onEnable?(context: PluginContext): Promise<void>;

  /** 플러그인 비활성화 시 호출 */
  onDisable?(context: PluginContext): Promise<void>;

  /** 훅 정의 */
  hooks?: PluginHooks;

  /** 외부에 노출할 API */
  getAPI?(context: PluginContext): PluginAPI;

  /** 설정 UI 컴포넌트 (React) */
  SettingsComponent?: React.ComponentType<PluginSettingsProps>;
}

// ============================================================================
// Plugin Context (플러그인에 주입되는 컨텍스트)
// ============================================================================

export interface PluginContext {
  /** 플러그인 ID */
  pluginId: string;

  /** 현재 설정 */
  config: PluginConfig;

  /** 로거 */
  logger: PluginLogger;

  /** 이벤트 버스 */
  events: PluginEventBus;

  /** 스토리지 (플러그인별 격리) */
  storage: PluginStorage;

  /** 다른 플러그인 API 접근 */
  getPluginAPI<T extends PluginAPI>(pluginId: string): T | undefined;

  /** NCO 서비스 접근 */
  services: NCOServices;
}

// ============================================================================
// Plugin Logger
// ============================================================================

export interface PluginLogger {
  debug(message: string, ...args: unknown[]): void;
  info(message: string, ...args: unknown[]): void;
  warn(message: string, ...args: unknown[]): void;
  error(message: string, ...args: unknown[]): void;
}

// ============================================================================
// Plugin Event Bus
// ============================================================================

export interface PluginEventBus {
  /** 이벤트 발행 */
  emit(event: string, data?: unknown): void;

  /** 이벤트 구독 */
  on(event: string, handler: (data: unknown) => void): () => void;

  /** 일회성 이벤트 구독 */
  once(event: string, handler: (data: unknown) => void): () => void;
}

// ============================================================================
// Plugin Storage
// ============================================================================

export interface PluginStorage {
  /** 값 가져오기 */
  get<T>(key: string): Promise<T | undefined>;

  /** 값 저장 */
  set<T>(key: string, value: T): Promise<void>;

  /** 값 삭제 */
  delete(key: string): Promise<void>;

  /** 모든 키 조회 */
  keys(): Promise<string[]>;

  /** 전체 삭제 */
  clear(): Promise<void>;
}

// ============================================================================
// NCO Services (플러그인에서 접근 가능한 서비스)
// ============================================================================

export interface NCOServices {
  /** NCO API 클라이언트 */
  api: NCOAPIService;

  /** AI 오케스트레이터 */
  orchestrator: OrchestratorService;

  /** 태스크 관리 */
  tasks: TaskService;

  /** 토론 관리 */
  discussions: DiscussionService;

  /** 학습 시스템 */
  learning: LearningService;
}

// Service interfaces (간략화)
export interface NCOAPIService {
  fetch(endpoint: string, options?: RequestInit): Promise<Response>;
  get<T>(endpoint: string): Promise<T>;
  post<T>(endpoint: string, data: unknown): Promise<T>;
}

export interface OrchestratorService {
  executeTask(provider: AIProvider, prompt: string): Promise<TaskResult>;
  getAvailableProviders(): AIProvider[];
}

export interface TaskService {
  create(task: Partial<Task>): Promise<Task>;
  update(id: string, updates: Partial<Task>): Promise<Task>;
  get(id: string): Promise<Task | undefined>;
  list(filter?: TaskFilter): Promise<Task[]>;
}

export interface DiscussionService {
  create(topic: string, participants: AIProvider[]): Promise<Discussion>;
  addMessage(discussionId: string, message: string): Promise<void>;
  getMessages(discussionId: string): Promise<DiscussionMessage[]>;
}

export interface LearningService {
  recordTask(record: TaskRecord): Promise<void>;
  recordError(pattern: ErrorPattern): Promise<void>;
  getPatterns(): Promise<ErrorPattern[]>;
}

// ============================================================================
// Supporting Types
// ============================================================================

export interface TaskContext {
  taskId: string;
  provider: AIProvider;
  prompt: string;
  workspace: string;
  metadata?: Record<string, unknown>;
}

export interface TaskResult {
  success: boolean;
  response?: string;
  error?: string;
  executionTime: number;
  metadata?: Record<string, unknown>;
}

export interface Task {
  id: string;
  title: string;
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  assignedTo?: AIProvider;
  workspace: string;
  createdAt: string;
  updatedAt: string;
}

export interface TaskFilter {
  status?: Task['status'];
  assignedTo?: AIProvider;
  workspace?: string;
}

export interface Discussion {
  id: string;
  topic: string;
  participants: AIProvider[];
  status: 'active' | 'completed';
  createdAt: string;
}

export interface DiscussionMessage {
  id: string;
  discussionId: string;
  sender: AIProvider | 'user';
  content: string;
  timestamp: string;
}

export interface AIResponse {
  provider: AIProvider;
  content: string;
  tokens?: number;
  executionTime: number;
}

export interface TaskRecord {
  taskId: string;
  provider: AIProvider;
  success: boolean;
  executionTime: number;
  errorType?: string;
}

export interface ErrorPattern {
  id: string;
  fingerprint: string;
  errorType: string;
  occurrences: number;
  lastSeen: string;
}

export interface PluginError {
  code: string;
  message: string;
  pluginId: string;
  stack?: string;
  context?: Record<string, unknown>;
}

export interface PluginSettingsProps {
  config: PluginConfig;
  onConfigChange: (updates: Partial<PluginConfig['settings']>) => void;
}

// ============================================================================
// Plugin Registry Entry
// ============================================================================

export interface PluginRegistryEntry {
  plugin: NCOPlugin;
  state: PluginState;
  config: PluginConfig;
  context?: PluginContext;
  error?: PluginError;
  loadedAt?: number;
  enabledAt?: number;
}

// ============================================================================
// Plugin Events
// ============================================================================

export type PluginEventType =
  | 'plugin:loaded'
  | 'plugin:unloaded'
  | 'plugin:enabled'
  | 'plugin:disabled'
  | 'plugin:error'
  | 'plugin:config-changed';

export interface PluginEvent {
  type: PluginEventType;
  pluginId: string;
  timestamp: number;
  data?: unknown;
}
