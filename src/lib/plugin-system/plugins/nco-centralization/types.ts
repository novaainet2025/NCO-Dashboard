/**
 * NCO Centralization Plugin - Type Definitions
 *
 * DI 컨테이너와 서비스 격리를 위한 타입 정의
 *
 * @module plugin-system/plugins/nco-centralization/types
 * @version 1.0.0
 */

// ============================================================================
// Service Identifiers
// ============================================================================

export const SERVICE_IDENTIFIERS = {
  // Core Services
  NCO_CLIENT: Symbol.for('NCOClient'),
  NCO_WEBSOCKET: Symbol.for('NCOWebSocket'),
  EVENT_BUS: Symbol.for('EventBus'),
  LOGGER: Symbol.for('Logger'),

  // AI Services
  AI_ORCHESTRATOR: Symbol.for('AIOrchestrator'),
  AI_PROVIDER_REGISTRY: Symbol.for('AIProviderRegistry'),
  TASK_EXECUTOR: Symbol.for('TaskExecutor'),

  // Data Services
  TASK_REPOSITORY: Symbol.for('TaskRepository'),
  DISCUSSION_REPOSITORY: Symbol.for('DiscussionRepository'),
  PLAN_REPOSITORY: Symbol.for('PlanRepository'),
  LEARNING_REPOSITORY: Symbol.for('LearningRepository'),

  // Plugin Services
  PLUGIN_MANAGER: Symbol.for('PluginManager'),
  PLUGIN_STORAGE: Symbol.for('PluginStorage'),

  // Infrastructure
  RATE_LIMITER: Symbol.for('RateLimiter'),
  CIRCUIT_BREAKER: Symbol.for('CircuitBreaker'),
  CACHE: Symbol.for('Cache'),
} as const;

export type ServiceIdentifier = (typeof SERVICE_IDENTIFIERS)[keyof typeof SERVICE_IDENTIFIERS];

// ============================================================================
// Service Interfaces
// ============================================================================

/**
 * 기본 서비스 인터페이스
 */
export interface IService {
  /** 서비스 초기화 */
  initialize?(): Promise<void>;
  /** 서비스 종료 */
  dispose?(): Promise<void>;
}

/**
 * NCO 클라이언트 인터페이스
 */
export interface INCOClient extends IService {
  fetch<T>(endpoint: string, options?: RequestInit): Promise<T>;
  get<T>(endpoint: string): Promise<T>;
  post<T>(endpoint: string, data: unknown): Promise<T>;
  put<T>(endpoint: string, data: unknown): Promise<T>;
  delete<T>(endpoint: string): Promise<T>;
}

/**
 * NCO WebSocket 인터페이스
 */
export interface INCOWebSocket extends IService {
  connect(sessionId: string): Promise<void>;
  disconnect(): void;
  send(message: unknown): void;
  onMessage(handler: (message: unknown) => void): () => void;
  onError(handler: (error: Error) => void): () => void;
  onStateChange(handler: (state: WebSocketState) => void): () => void;
  getState(): WebSocketState;
}

export type WebSocketState = 'connecting' | 'connected' | 'disconnected' | 'error';

/**
 * 이벤트 버스 인터페이스
 */
export interface IEventBus extends IService {
  emit<T>(event: string, data?: T): void;
  on<T>(event: string, handler: (data: T) => void): () => void;
  once<T>(event: string, handler: (data: T) => void): () => void;
  off(event: string, handler?: (data: unknown) => void): void;
}

/**
 * 로거 인터페이스
 */
export interface ILogger extends IService {
  debug(message: string, ...args: unknown[]): void;
  info(message: string, ...args: unknown[]): void;
  warn(message: string, ...args: unknown[]): void;
  error(message: string, ...args: unknown[]): void;
  child(context: Record<string, unknown>): ILogger;
}

/**
 * AI 오케스트레이터 인터페이스
 */
export interface IAIOrchestrator extends IService {
  executeTask(provider: string, prompt: string, options?: TaskOptions): Promise<TaskResult>;
  startDiscussion(topic: string, participants: string[]): Promise<DiscussionSession>;
  getAvailableProviders(): string[];
  getProviderStatus(provider: string): ProviderStatus;
}

export interface TaskOptions {
  timeout?: number;
  priority?: number;
  metadata?: Record<string, unknown>;
}

export interface TaskResult {
  success: boolean;
  response?: string;
  error?: string;
  executionTime: number;
  provider: string;
  metadata?: Record<string, unknown>;
}

export interface DiscussionSession {
  id: string;
  topic: string;
  participants: string[];
  status: 'active' | 'completed' | 'cancelled';
  createdAt: string;
}

export interface ProviderStatus {
  available: boolean;
  lastSeen?: string;
  errorCount: number;
  rateLimit?: {
    remaining: number;
    resetAt: string;
  };
}

/**
 * Repository 기본 인터페이스
 */
export interface IRepository<T, ID = string> extends IService {
  findById(id: ID): Promise<T | null>;
  findAll(filter?: Record<string, unknown>): Promise<T[]>;
  create(entity: Omit<T, 'id'>): Promise<T>;
  update(id: ID, updates: Partial<T>): Promise<T>;
  delete(id: ID): Promise<boolean>;
}

/**
 * Rate Limiter 인터페이스
 */
export interface IRateLimiter extends IService {
  checkLimit(key: string): Promise<RateLimitResult>;
  recordUsage(key: string): Promise<void>;
  getRemainingRequests(key: string): Promise<number>;
  getResetTime(key: string): Promise<Date | null>;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt?: Date;
  retryAfter?: number;
}

/**
 * Circuit Breaker 인터페이스
 */
export interface ICircuitBreaker extends IService {
  execute<T>(key: string, fn: () => Promise<T>): Promise<T>;
  getState(key: string): CircuitState;
  reset(key: string): void;
}

export type CircuitState = 'closed' | 'open' | 'half-open';

/**
 * 캐시 인터페이스
 */
export interface ICache extends IService {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T, ttl?: number): Promise<void>;
  delete(key: string): Promise<boolean>;
  clear(): Promise<void>;
  has(key: string): Promise<boolean>;
}

// ============================================================================
// DI Container Types
// ============================================================================

/**
 * 서비스 바인딩 타입
 */
export type ServiceScope = 'singleton' | 'transient' | 'scoped';

/**
 * 서비스 팩토리 타입
 */
export type ServiceFactory<T> = (container: IContainer) => T | Promise<T>;

/**
 * 서비스 등록 옵션
 */
export interface ServiceRegistration<T> {
  identifier: ServiceIdentifier | string;
  factory: ServiceFactory<T>;
  scope: ServiceScope;
  tags?: string[];
}

/**
 * DI 컨테이너 인터페이스
 */
export interface IContainer {
  /** 서비스 등록 */
  register<T>(registration: ServiceRegistration<T>): void;

  /** 서비스 해결 */
  resolve<T>(identifier: ServiceIdentifier | string): Promise<T>;

  /** 동기 서비스 해결 (이미 생성된 싱글톤만) */
  resolveSync<T>(identifier: ServiceIdentifier | string): T | null;

  /** 서비스 존재 확인 */
  has(identifier: ServiceIdentifier | string): boolean;

  /** 태그로 서비스 조회 */
  resolveByTag<T>(tag: string): Promise<T[]>;

  /** 새 스코프 생성 */
  createScope(): IContainer;

  /** 컨테이너 dispose */
  dispose(): Promise<void>;
}

// ============================================================================
// Workspace Isolation Types
// ============================================================================

/**
 * 워크스페이스 컨텍스트
 */
export interface WorkspaceContext {
  /** 워크스페이스 ID */
  id: string;
  /** 워크스페이스 이름 */
  name: string;
  /** 워크스페이스 경로 */
  path: string;
  /** 격리된 컨테이너 */
  container: IContainer;
  /** 메타데이터 */
  metadata?: Record<string, unknown>;
}

/**
 * 워크스페이스 매니저 인터페이스
 */
export interface IWorkspaceManager extends IService {
  /** 현재 워크스페이스 가져오기 */
  getCurrentWorkspace(): WorkspaceContext | null;

  /** 워크스페이스 전환 */
  switchWorkspace(id: string): Promise<WorkspaceContext>;

  /** 워크스페이스 생성 */
  createWorkspace(name: string, path: string): Promise<WorkspaceContext>;

  /** 워크스페이스 삭제 */
  deleteWorkspace(id: string): Promise<boolean>;

  /** 모든 워크스페이스 조회 */
  listWorkspaces(): WorkspaceContext[];
}
