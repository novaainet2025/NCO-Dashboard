/**
 * NCO Dashboard Domain Module
 *
 * 통합 도메인 이벤트 시스템
 * 모든 기능 간 이벤트 기반 통신의 진입점
 */

// Event Types
export * from './event-types';

// Event Bus
export {
  domainEventBus,
  publish,
  on,
  once,
  onAll,
  onSource,
  getHistory,
  getMetrics,
  DomainEventBus,
  type EventBusConfig,
} from './event-bus';

// Domain Integrations
export * from './integrations';
