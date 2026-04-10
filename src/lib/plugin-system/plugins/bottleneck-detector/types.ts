/**
 * NCO Bottleneck Detector Plugin - Type Definitions
 *
 * 병목 자동 감지 및 최적화 타입 정의
 *
 * @module plugin-system/plugins/bottleneck-detector/types
 * @version 1.0.0
 */

import type { AIProvider } from '../cli-adapter/types';

// ============================================================================
// Metric Types
// ============================================================================

/**
 * 메트릭 타입
 */
export type MetricType =
  | 'response_time'    // 응답 시간
  | 'throughput'       // 처리량
  | 'error_rate'       // 에러율
  | 'memory_usage'     // 메모리 사용량
  | 'cpu_usage'        // CPU 사용량
  | 'queue_depth'      // 큐 깊이
  | 'rate_limit'       // Rate limit 상태
  | 'latency'          // 지연 시간
  | 'availability';    // 가용성

/**
 * 수집된 메트릭
 */
export interface CollectedMetric {
  /** 메트릭 ID */
  id: string;
  /** 메트릭 타입 */
  type: MetricType;
  /** 값 */
  value: number;
  /** 단위 */
  unit: string;
  /** 소스 (provider, service 등) */
  source: string;
  /** 태그 */
  tags?: Record<string, string>;
  /** 수집 시간 */
  timestamp: string;
}

/**
 * 메트릭 통계
 */
export interface MetricStats {
  /** 평균 */
  avg: number;
  /** 최소 */
  min: number;
  /** 최대 */
  max: number;
  /** 표준편차 */
  stdDev: number;
  /** P50 */
  p50: number;
  /** P95 */
  p95: number;
  /** P99 */
  p99: number;
  /** 샘플 수 */
  sampleCount: number;
}

// ============================================================================
// Bottleneck Types
// ============================================================================

/**
 * 병목 심각도
 */
export type BottleneckSeverity = 'critical' | 'high' | 'medium' | 'low';

/**
 * 병목 카테고리
 */
export type BottleneckCategory =
  | 'performance'      // 성능 병목
  | 'resource'         // 리소스 부족
  | 'rate_limit'       // Rate limit
  | 'dependency'       // 의존성 병목
  | 'network'          // 네트워크 병목
  | 'queue'            // 큐 병목
  | 'contention';      // 리소스 경쟁

/**
 * 감지된 병목
 */
export interface DetectedBottleneck {
  /** 병목 ID */
  id: string;
  /** 병목 카테고리 */
  category: BottleneckCategory;
  /** 심각도 */
  severity: BottleneckSeverity;
  /** 설명 */
  description: string;
  /** 영향받는 컴포넌트 */
  affectedComponent: string;
  /** 영향받는 Provider (있는 경우) */
  affectedProvider?: AIProvider;
  /** 관련 메트릭 */
  metrics: CollectedMetric[];
  /** 메트릭 통계 */
  stats?: MetricStats;
  /** 임계값 */
  threshold: {
    expected: number;
    actual: number;
    unit: string;
  };
  /** 권장 조치 */
  recommendations: BottleneckRecommendation[];
  /** 감지 시간 */
  detectedAt: string;
  /** 지속 시간 (ms) */
  duration?: number;
  /** 지문 (중복 감지용) */
  fingerprint: string;
}

/**
 * 병목 해결 권장사항
 */
export interface BottleneckRecommendation {
  /** 권장 ID */
  id: string;
  /** 설명 */
  description: string;
  /** 조치 타입 */
  actionType: 'scale' | 'optimize' | 'configure' | 'reroute' | 'notify';
  /** 자동 적용 가능 여부 */
  autoApplicable: boolean;
  /** 예상 개선율 */
  expectedImprovement?: number;
  /** 우선순위 */
  priority: number;
}

// ============================================================================
// Bottleneck Detector Interface
// ============================================================================

/**
 * 병목 감지기 인터페이스
 */
export interface IBottleneckDetector {
  /** 메트릭 수집 시작 */
  startCollecting(): void;

  /** 메트릭 수집 중지 */
  stopCollecting(): void;

  /** 메트릭 추가 */
  recordMetric(metric: Omit<CollectedMetric, 'id' | 'timestamp'>): void;

  /** 병목 분석 */
  analyze(): Promise<DetectedBottleneck[]>;

  /** 실시간 병목 감지 */
  detectRealtime(): DetectedBottleneck[];

  /** 메트릭 통계 조회 */
  getStats(type: MetricType, source?: string): MetricStats | null;

  /** 히스토리 조회 */
  getHistory(options?: HistoryOptions): BottleneckHistory;

  /** 이벤트 구독 */
  onEvent(handler: (event: BottleneckEvent) => void): () => void;
}

/**
 * 히스토리 조회 옵션
 */
export interface HistoryOptions {
  /** 시작 시간 */
  from?: string;
  /** 끝 시간 */
  to?: string;
  /** 카테고리 필터 */
  category?: BottleneckCategory;
  /** 심각도 필터 */
  severity?: BottleneckSeverity;
  /** 제한 */
  limit?: number;
}

/**
 * 병목 히스토리
 */
export interface BottleneckHistory {
  /** 병목 목록 */
  bottlenecks: DetectedBottleneck[];
  /** 총 감지 횟수 */
  totalCount: number;
  /** 카테고리별 통계 */
  byCategory: Record<BottleneckCategory, number>;
  /** 심각도별 통계 */
  bySeverity: Record<BottleneckSeverity, number>;
}

// ============================================================================
// Detection Rules
// ============================================================================

/**
 * 감지 규칙
 */
export interface DetectionRule {
  /** 규칙 ID */
  id: string;
  /** 규칙 이름 */
  name: string;
  /** 설명 */
  description: string;
  /** 대상 메트릭 타입 */
  metricType: MetricType;
  /** 조건 */
  condition: RuleCondition;
  /** 생성할 병목 카테고리 */
  category: BottleneckCategory;
  /** 기본 심각도 */
  defaultSeverity: BottleneckSeverity;
  /** 활성화 여부 */
  enabled: boolean;
  /** 쿨다운 (ms) */
  cooldown?: number;
}

/**
 * 규칙 조건
 */
export interface RuleCondition {
  /** 연산자 */
  operator: '>' | '<' | '>=' | '<=' | '==' | 'between';
  /** 임계값 */
  threshold: number;
  /** 상한 (between 연산자용) */
  upperThreshold?: number;
  /** 지속 시간 (ms) */
  duration?: number;
  /** 연속 횟수 */
  consecutiveCount?: number;
}

// ============================================================================
// Auto Optimization Types
// ============================================================================

/**
 * 자동 최적화 액션
 */
export interface OptimizationAction {
  /** 액션 ID */
  id: string;
  /** 병목 ID */
  bottleneckId: string;
  /** 액션 타입 */
  type: 'scale' | 'optimize' | 'configure' | 'reroute';
  /** 설명 */
  description: string;
  /** 파라미터 */
  params: Record<string, unknown>;
  /** 실행 시간 */
  executedAt?: string;
  /** 결과 */
  result?: {
    success: boolean;
    message?: string;
    improvement?: number;
  };
}

// ============================================================================
// Provider Monitoring
// ============================================================================

/**
 * Provider 모니터링 상태
 */
export interface ProviderMonitoringStatus {
  /** Provider */
  provider: AIProvider;
  /** 현재 상태 */
  status: 'healthy' | 'degraded' | 'unhealthy';
  /** 응답 시간 (ms) */
  responseTime: MetricStats;
  /** 에러율 */
  errorRate: number;
  /** Rate limit 상태 */
  rateLimit: {
    isLimited: boolean;
    remaining?: number;
    resetAt?: string;
  };
  /** 활성 병목 */
  activeBottlenecks: DetectedBottleneck[];
  /** 마지막 업데이트 */
  lastUpdated: string;
}

// ============================================================================
// Events
// ============================================================================

/**
 * 병목 감지 이벤트
 */
export type BottleneckEvent =
  | { type: 'metric:collected'; metric: CollectedMetric }
  | { type: 'bottleneck:detected'; bottleneck: DetectedBottleneck }
  | { type: 'bottleneck:resolved'; bottleneckId: string }
  | { type: 'bottleneck:escalated'; bottleneck: DetectedBottleneck }
  | { type: 'optimization:started'; action: OptimizationAction }
  | { type: 'optimization:completed'; action: OptimizationAction }
  | { type: 'provider:status_changed'; status: ProviderMonitoringStatus }
  | { type: 'threshold:exceeded'; rule: DetectionRule; value: number };

// ============================================================================
// Default Thresholds
// ============================================================================

/**
 * 기본 임계값
 */
export const DEFAULT_THRESHOLDS: Record<MetricType, { warning: number; critical: number; unit: string }> = {
  response_time: { warning: 2000, critical: 5000, unit: 'ms' },
  throughput: { warning: 10, critical: 5, unit: 'req/s' },
  error_rate: { warning: 0.05, critical: 0.15, unit: '%' },
  memory_usage: { warning: 0.8, critical: 0.95, unit: '%' },
  cpu_usage: { warning: 0.7, critical: 0.9, unit: '%' },
  queue_depth: { warning: 100, critical: 500, unit: 'items' },
  rate_limit: { warning: 0.2, critical: 0.05, unit: 'remaining%' },
  latency: { warning: 500, critical: 2000, unit: 'ms' },
  availability: { warning: 0.99, critical: 0.95, unit: '%' },
};
