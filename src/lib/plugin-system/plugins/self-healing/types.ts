/**
 * NCO Self-Healing Plugin - Type Definitions
 *
 * 자가 수복 시스템 타입 정의
 *
 * @module plugin-system/plugins/self-healing/types
 * @version 1.0.0
 */

import type { AIProvider } from '../cli-adapter/types';
import type { DetectedError, FixResult } from '../auto-fix/types';
import type { DetectedBottleneck, OptimizationAction } from '../bottleneck-detector/types';

// ============================================================================
// Health Types
// ============================================================================

/**
 * 시스템 건강 상태
 */
export type HealthStatus = 'healthy' | 'degraded' | 'unhealthy' | 'critical';

/**
 * 컴포넌트 타입
 */
export type ComponentType =
  | 'api_gateway'
  | 'websocket'
  | 'ai_provider'
  | 'database'
  | 'cache'
  | 'queue'
  | 'plugin'
  | 'workflow'
  | 'frontend';

/**
 * 컴포넌트 건강 상태
 */
export interface ComponentHealth {
  /** 컴포넌트 ID */
  id: string;
  /** 컴포넌트 타입 */
  type: ComponentType;
  /** 이름 */
  name: string;
  /** 상태 */
  status: HealthStatus;
  /** 마지막 체크 시간 */
  lastCheck: string;
  /** 연속 실패 횟수 */
  failureCount: number;
  /** 에러 메시지 (있는 경우) */
  error?: string;
  /** 응답 시간 (ms) */
  responseTime?: number;
  /** 메타데이터 */
  metadata?: Record<string, unknown>;
}

/**
 * 시스템 건강 보고서
 */
export interface SystemHealthReport {
  /** 전체 상태 */
  overallStatus: HealthStatus;
  /** 컴포넌트별 상태 */
  components: ComponentHealth[];
  /** 건강한 컴포넌트 수 */
  healthyCount: number;
  /** 저하된 컴포넌트 수 */
  degradedCount: number;
  /** 비정상 컴포넌트 수 */
  unhealthyCount: number;
  /** 위험 컴포넌트 수 */
  criticalCount: number;
  /** 활성 인시던트 */
  activeIncidents: Incident[];
  /** 진행 중인 복구 */
  activeRecoveries: RecoveryAttempt[];
  /** 보고서 생성 시간 */
  generatedAt: string;
}

// ============================================================================
// Incident Types
// ============================================================================

/**
 * 인시던트 심각도
 */
export type IncidentSeverity = 'critical' | 'major' | 'minor' | 'warning';

/**
 * 인시던트 상태
 */
export type IncidentStatus =
  | 'detected'
  | 'investigating'
  | 'recovering'
  | 'resolved'
  | 'escalated';

/**
 * 인시던트
 */
export interface Incident {
  /** 인시던트 ID */
  id: string;
  /** 제목 */
  title: string;
  /** 설명 */
  description: string;
  /** 심각도 */
  severity: IncidentSeverity;
  /** 상태 */
  status: IncidentStatus;
  /** 영향받는 컴포넌트 */
  affectedComponents: string[];
  /** 영향받는 Provider */
  affectedProviders?: AIProvider[];
  /** 관련 에러 */
  relatedErrors?: DetectedError[];
  /** 관련 병목 */
  relatedBottlenecks?: DetectedBottleneck[];
  /** 근본 원인 (분석된 경우) */
  rootCause?: string;
  /** 복구 시도 */
  recoveryAttempts: RecoveryAttempt[];
  /** 감지 시간 */
  detectedAt: string;
  /** 해결 시간 */
  resolvedAt?: string;
  /** 총 영향 시간 (ms) */
  impactDuration?: number;
  /** 메타데이터 */
  metadata?: Record<string, unknown>;
}

// ============================================================================
// Recovery Types
// ============================================================================

/**
 * 복구 전략
 */
export type RecoveryStrategy =
  | 'restart'          // 컴포넌트 재시작
  | 'failover'         // 페일오버
  | 'rollback'         // 롤백
  | 'scale'            // 스케일링
  | 'reroute'          // 라우팅 변경
  | 'circuit_break'    // 서킷 브레이커
  | 'auto_fix'         // 자동 수정
  | 'manual';          // 수동 개입 필요

/**
 * 복구 시도
 */
export interface RecoveryAttempt {
  /** 시도 ID */
  id: string;
  /** 인시던트 ID */
  incidentId: string;
  /** 복구 전략 */
  strategy: RecoveryStrategy;
  /** 설명 */
  description: string;
  /** 상태 */
  status: 'pending' | 'in_progress' | 'completed' | 'failed' | 'cancelled';
  /** 대상 컴포넌트 */
  targetComponent: string;
  /** 실행된 액션 */
  actions: RecoveryAction[];
  /** 시작 시간 */
  startedAt: string;
  /** 완료 시간 */
  completedAt?: string;
  /** 성공 여부 */
  success?: boolean;
  /** 에러 메시지 */
  error?: string;
  /** 재시도 횟수 */
  retryCount: number;
}

/**
 * 복구 액션
 */
export interface RecoveryAction {
  /** 액션 ID */
  id: string;
  /** 액션 타입 */
  type: string;
  /** 설명 */
  description: string;
  /** 파라미터 */
  params?: Record<string, unknown>;
  /** 실행 시간 */
  executedAt: string;
  /** 결과 */
  result?: {
    success: boolean;
    message?: string;
    output?: unknown;
  };
}

// ============================================================================
// Self-Healing Engine Interface
// ============================================================================

/**
 * 자가 수복 엔진 인터페이스
 */
export interface ISelfHealingEngine {
  /** 건강 체크 실행 */
  checkHealth(): Promise<SystemHealthReport>;

  /** 컴포넌트 건강 체크 */
  checkComponent(componentId: string): Promise<ComponentHealth>;

  /** 인시던트 분석 */
  analyzeIncident(incident: Incident): Promise<IncidentAnalysis>;

  /** 복구 시작 */
  startRecovery(incidentId: string, strategy?: RecoveryStrategy): Promise<RecoveryAttempt>;

  /** 복구 취소 */
  cancelRecovery(attemptId: string): Promise<void>;

  /** 수동 해결 표시 */
  markResolved(incidentId: string, resolution?: string): Promise<void>;

  /** 자동 수복 활성화 */
  enableAutoHealing(): void;

  /** 자동 수복 비활성화 */
  disableAutoHealing(): void;

  /** 현재 상태 */
  getStatus(): SelfHealingStatus;

  /** 이벤트 구독 */
  onEvent(handler: (event: SelfHealingEvent) => void): () => void;
}

/**
 * 인시던트 분석 결과
 */
export interface IncidentAnalysis {
  /** 인시던트 ID */
  incidentId: string;
  /** 근본 원인 */
  rootCause: string;
  /** 신뢰도 (0-1) */
  confidence: number;
  /** 관련 패턴 */
  relatedPatterns: string[];
  /** 권장 복구 전략 */
  recommendedStrategies: RecoveryStrategy[];
  /** 예상 복구 시간 (ms) */
  estimatedRecoveryTime?: number;
  /** 분석 시간 */
  analyzedAt: string;
}

/**
 * 자가 수복 상태
 */
export interface SelfHealingStatus {
  /** 자동 수복 활성화 여부 */
  autoHealingEnabled: boolean;
  /** 마지막 건강 체크 */
  lastHealthCheck?: string;
  /** 활성 인시던트 수 */
  activeIncidentCount: number;
  /** 진행 중인 복구 수 */
  activeRecoveryCount: number;
  /** 지난 24시간 복구 성공률 */
  recoverySuccessRate: number;
  /** 평균 복구 시간 (ms) */
  avgRecoveryTime: number;
}

// ============================================================================
// Circuit Breaker Types
// ============================================================================

/**
 * 서킷 브레이커 상태
 */
export type CircuitState = 'closed' | 'open' | 'half_open';

/**
 * 서킷 브레이커 설정
 */
export interface CircuitBreakerConfig {
  /** 컴포넌트 ID */
  componentId: string;
  /** 실패 임계값 */
  failureThreshold: number;
  /** 성공 임계값 (half-open에서 closed로) */
  successThreshold: number;
  /** 타임아웃 (ms) */
  timeout: number;
  /** 리셋 타임아웃 (ms) */
  resetTimeout: number;
  /** 모니터링 기간 (ms) */
  monitoringPeriod: number;
}

/**
 * 서킷 브레이커 상태
 */
export interface CircuitBreakerStatus {
  /** 컴포넌트 ID */
  componentId: string;
  /** 현재 상태 */
  state: CircuitState;
  /** 실패 카운트 */
  failureCount: number;
  /** 성공 카운트 (half-open에서) */
  successCount: number;
  /** 마지막 실패 시간 */
  lastFailureAt?: string;
  /** 다음 리셋 시간 */
  nextResetAt?: string;
}

// ============================================================================
// Watchdog Types
// ============================================================================

/**
 * 워치독 설정
 */
export interface WatchdogConfig {
  /** 건강 체크 간격 (ms) */
  healthCheckInterval: number;
  /** 컴포넌트별 체크 타임아웃 (ms) */
  componentTimeout: number;
  /** 자동 복구 활성화 */
  autoRecoveryEnabled: boolean;
  /** 최대 복구 시도 횟수 */
  maxRecoveryAttempts: number;
  /** 복구 시도 간 대기 시간 (ms) */
  recoveryBackoff: number;
  /** 에스컬레이션 임계값 */
  escalationThreshold: number;
}

// ============================================================================
// Events
// ============================================================================

/**
 * 자가 수복 이벤트
 */
export type SelfHealingEvent =
  | { type: 'health_check:started' }
  | { type: 'health_check:completed'; report: SystemHealthReport }
  | { type: 'component:healthy'; component: ComponentHealth }
  | { type: 'component:degraded'; component: ComponentHealth }
  | { type: 'component:unhealthy'; component: ComponentHealth }
  | { type: 'incident:detected'; incident: Incident }
  | { type: 'incident:analyzed'; analysis: IncidentAnalysis }
  | { type: 'incident:resolved'; incidentId: string }
  | { type: 'incident:escalated'; incident: Incident }
  | { type: 'recovery:started'; attempt: RecoveryAttempt }
  | { type: 'recovery:action_executed'; action: RecoveryAction }
  | { type: 'recovery:completed'; attempt: RecoveryAttempt }
  | { type: 'recovery:failed'; attempt: RecoveryAttempt }
  | { type: 'circuit:opened'; componentId: string }
  | { type: 'circuit:half_opened'; componentId: string }
  | { type: 'circuit:closed'; componentId: string };

// ============================================================================
// Default Configuration
// ============================================================================

/**
 * 기본 워치독 설정
 */
export const DEFAULT_WATCHDOG_CONFIG: WatchdogConfig = {
  healthCheckInterval: 30000, // 30초
  componentTimeout: 5000, // 5초
  autoRecoveryEnabled: true,
  maxRecoveryAttempts: 3,
  recoveryBackoff: 5000, // 5초
  escalationThreshold: 3,
};

/**
 * 기본 서킷 브레이커 설정
 */
export const DEFAULT_CIRCUIT_BREAKER_CONFIG: Partial<CircuitBreakerConfig> = {
  failureThreshold: 5,
  successThreshold: 3,
  timeout: 30000,
  resetTimeout: 60000,
  monitoringPeriod: 60000,
};
