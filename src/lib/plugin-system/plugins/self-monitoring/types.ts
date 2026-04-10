/**
 * NCO Self-Monitoring Dashboard Plugin - Type Definitions
 *
 * 자가 모니터링 대시보드 타입 정의
 *
 * @module plugin-system/plugins/self-monitoring/types
 * @version 1.0.0
 */

import type { AIProvider } from '../cli-adapter/types';
import type { HealthStatus, ComponentHealth, Incident } from '../self-healing/types';
import type { DetectedBottleneck } from '../bottleneck-detector/types';

// ============================================================================
// Dashboard Types
// ============================================================================

/**
 * 대시보드 위젯 타입
 */
export type WidgetType =
  | 'health_overview'      // 전체 상태 개요
  | 'provider_status'      // AI Provider 상태
  | 'active_incidents'     // 활성 인시던트
  | 'bottleneck_list'      // 병목 목록
  | 'metrics_chart'        // 메트릭 차트
  | 'recent_activity'      // 최근 활동
  | 'task_stats'           // 태스크 통계
  | 'error_trends'         // 에러 트렌드
  | 'recovery_status'      // 복구 상태
  | 'resource_usage';      // 리소스 사용량

/**
 * 대시보드 위젯
 */
export interface DashboardWidget {
  /** 위젯 ID */
  id: string;
  /** 위젯 타입 */
  type: WidgetType;
  /** 제목 */
  title: string;
  /** 위치 */
  position: { x: number; y: number };
  /** 크기 */
  size: { width: number; height: number };
  /** 설정 */
  config?: WidgetConfig;
  /** 활성화 여부 */
  enabled: boolean;
}

/**
 * 위젯 설정
 */
export interface WidgetConfig {
  /** 새로고침 간격 (ms) */
  refreshInterval?: number;
  /** 표시할 항목 수 */
  maxItems?: number;
  /** 필터 */
  filter?: Record<string, unknown>;
  /** 차트 옵션 */
  chartOptions?: ChartOptions;
}

/**
 * 차트 옵션
 */
export interface ChartOptions {
  /** 차트 타입 */
  type: 'line' | 'bar' | 'area' | 'pie' | 'gauge';
  /** 시간 범위 */
  timeRange?: '1h' | '6h' | '24h' | '7d' | '30d';
  /** 데이터 포인트 수 */
  dataPoints?: number;
  /** 색상 */
  colors?: string[];
}

/**
 * 대시보드 레이아웃
 */
export interface DashboardLayout {
  /** 레이아웃 ID */
  id: string;
  /** 이름 */
  name: string;
  /** 위젯 목록 */
  widgets: DashboardWidget[];
  /** 기본 레이아웃 여부 */
  isDefault: boolean;
  /** 생성 시간 */
  createdAt: string;
  /** 수정 시간 */
  updatedAt: string;
}

// ============================================================================
// Dashboard Data Types
// ============================================================================

/**
 * 대시보드 개요 데이터
 */
export interface DashboardOverview {
  /** 시스템 상태 */
  systemStatus: HealthStatus;
  /** 컴포넌트 상태 */
  components: ComponentHealth[];
  /** AI Provider 상태 */
  providers: ProviderDashboardStatus[];
  /** 활성 인시던트 */
  activeIncidents: Incident[];
  /** 활성 병목 */
  activeBottlenecks: DetectedBottleneck[];
  /** 주요 메트릭 */
  keyMetrics: KeyMetrics;
  /** 최근 활동 */
  recentActivity: ActivityEntry[];
  /** 마지막 업데이트 */
  lastUpdated: string;
}

/**
 * Provider 대시보드 상태
 */
export interface ProviderDashboardStatus {
  /** Provider */
  provider: AIProvider;
  /** 상태 */
  status: 'online' | 'degraded' | 'offline' | 'rate_limited';
  /** 응답 시간 (ms) */
  avgResponseTime: number;
  /** 성공률 */
  successRate: number;
  /** 오늘 요청 수 */
  todayRequests: number;
  /** Rate limit 상태 */
  rateLimit?: {
    remaining: number;
    resetAt?: string;
  };
  /** 마지막 활동 */
  lastActivity?: string;
}

/**
 * 주요 메트릭
 */
export interface KeyMetrics {
  /** 총 요청 수 (오늘) */
  totalRequests: number;
  /** 성공 요청 수 */
  successfulRequests: number;
  /** 평균 응답 시간 (ms) */
  avgResponseTime: number;
  /** 에러율 */
  errorRate: number;
  /** 활성 태스크 수 */
  activeTasks: number;
  /** 완료된 태스크 수 (오늘) */
  completedTasks: number;
  /** 활성 토론 수 */
  activeDiscussions: number;
  /** 복구 성공률 */
  recoverySuccessRate: number;
}

/**
 * 활동 엔트리
 */
export interface ActivityEntry {
  /** 활동 ID */
  id: string;
  /** 활동 타입 */
  type: ActivityType;
  /** 설명 */
  description: string;
  /** 관련 Provider */
  provider?: AIProvider;
  /** 관련 컴포넌트 */
  component?: string;
  /** 심각도 */
  severity?: 'info' | 'warning' | 'error' | 'critical';
  /** 시간 */
  timestamp: string;
}

/**
 * 활동 타입
 */
export type ActivityType =
  | 'task_completed'
  | 'task_failed'
  | 'discussion_started'
  | 'discussion_completed'
  | 'incident_detected'
  | 'incident_resolved'
  | 'bottleneck_detected'
  | 'recovery_started'
  | 'recovery_completed'
  | 'rate_limit_hit'
  | 'error_fixed'
  | 'health_check';

// ============================================================================
// Metrics Time Series Types
// ============================================================================

/**
 * 시계열 데이터 포인트
 */
export interface TimeSeriesDataPoint {
  /** 타임스탬프 */
  timestamp: string;
  /** 값 */
  value: number;
}

/**
 * 시계열 데이터
 */
export interface TimeSeriesData {
  /** 메트릭 이름 */
  name: string;
  /** 단위 */
  unit: string;
  /** 데이터 포인트 */
  dataPoints: TimeSeriesDataPoint[];
  /** 집계 방식 */
  aggregation: 'avg' | 'sum' | 'max' | 'min' | 'count';
}

/**
 * 메트릭 쿼리
 */
export interface MetricQuery {
  /** 메트릭 이름 */
  name: string;
  /** 시작 시간 */
  from: string;
  /** 끝 시간 */
  to: string;
  /** 간격 */
  interval: '1m' | '5m' | '15m' | '1h' | '1d';
  /** 필터 */
  filter?: Record<string, string>;
  /** 집계 방식 */
  aggregation?: 'avg' | 'sum' | 'max' | 'min' | 'count';
}

// ============================================================================
// Dashboard Manager Interface
// ============================================================================

/**
 * 대시보드 관리자 인터페이스
 */
export interface IDashboardManager {
  /** 개요 데이터 조회 */
  getOverview(): Promise<DashboardOverview>;

  /** 메트릭 시계열 조회 */
  getMetrics(query: MetricQuery): Promise<TimeSeriesData>;

  /** Provider 상태 조회 */
  getProviderStatus(provider?: AIProvider): Promise<ProviderDashboardStatus[]>;

  /** 활동 로그 조회 */
  getActivityLog(limit?: number, filter?: Partial<ActivityEntry>): Promise<ActivityEntry[]>;

  /** 레이아웃 저장 */
  saveLayout(layout: DashboardLayout): Promise<void>;

  /** 레이아웃 로드 */
  loadLayout(layoutId?: string): Promise<DashboardLayout>;

  /** 레이아웃 목록 */
  listLayouts(): Promise<DashboardLayout[]>;

  /** 실시간 업데이트 구독 */
  subscribeToUpdates(handler: (update: DashboardUpdate) => void): () => void;

  /** 이벤트 구독 */
  onEvent(handler: (event: DashboardEvent) => void): () => void;
}

/**
 * 대시보드 업데이트
 */
export interface DashboardUpdate {
  /** 업데이트 타입 */
  type: 'overview' | 'provider' | 'incident' | 'bottleneck' | 'metrics' | 'activity';
  /** 업데이트 데이터 */
  data: unknown;
  /** 타임스탬프 */
  timestamp: string;
}

// ============================================================================
// Alert Types
// ============================================================================

/**
 * 대시보드 알림
 */
export interface DashboardAlert {
  /** 알림 ID */
  id: string;
  /** 알림 타입 */
  type: AlertType;
  /** 심각도 */
  severity: 'info' | 'warning' | 'error' | 'critical';
  /** 제목 */
  title: string;
  /** 메시지 */
  message: string;
  /** 관련 컴포넌트 */
  component?: string;
  /** 관련 Provider */
  provider?: AIProvider;
  /** 확인 여부 */
  acknowledged: boolean;
  /** 생성 시간 */
  createdAt: string;
  /** 확인 시간 */
  acknowledgedAt?: string;
}

/**
 * 알림 타입
 */
export type AlertType =
  | 'health_degraded'
  | 'incident_created'
  | 'bottleneck_detected'
  | 'rate_limit_warning'
  | 'error_spike'
  | 'recovery_failed'
  | 'system_warning';

// ============================================================================
// Events
// ============================================================================

/**
 * 대시보드 이벤트
 */
export type DashboardEvent =
  | { type: 'overview:updated'; overview: DashboardOverview }
  | { type: 'provider:status_changed'; status: ProviderDashboardStatus }
  | { type: 'metrics:updated'; metrics: TimeSeriesData }
  | { type: 'activity:new'; entry: ActivityEntry }
  | { type: 'alert:created'; alert: DashboardAlert }
  | { type: 'alert:acknowledged'; alertId: string }
  | { type: 'layout:saved'; layoutId: string }
  | { type: 'layout:loaded'; layout: DashboardLayout };

// ============================================================================
// Default Configuration
// ============================================================================

/**
 * 기본 대시보드 레이아웃
 */
export const DEFAULT_DASHBOARD_LAYOUT: DashboardLayout = {
  id: 'default',
  name: 'Default Layout',
  isDefault: true,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  widgets: [
    {
      id: 'health-overview',
      type: 'health_overview',
      title: 'System Health',
      position: { x: 0, y: 0 },
      size: { width: 4, height: 2 },
      enabled: true,
    },
    {
      id: 'provider-status',
      type: 'provider_status',
      title: 'AI Providers',
      position: { x: 4, y: 0 },
      size: { width: 4, height: 2 },
      enabled: true,
    },
    {
      id: 'active-incidents',
      type: 'active_incidents',
      title: 'Active Incidents',
      position: { x: 8, y: 0 },
      size: { width: 4, height: 2 },
      enabled: true,
    },
    {
      id: 'metrics-chart',
      type: 'metrics_chart',
      title: 'Request Metrics',
      position: { x: 0, y: 2 },
      size: { width: 6, height: 3 },
      config: {
        chartOptions: {
          type: 'line',
          timeRange: '24h',
        },
      },
      enabled: true,
    },
    {
      id: 'recent-activity',
      type: 'recent_activity',
      title: 'Recent Activity',
      position: { x: 6, y: 2 },
      size: { width: 6, height: 3 },
      config: {
        maxItems: 10,
      },
      enabled: true,
    },
  ],
};
