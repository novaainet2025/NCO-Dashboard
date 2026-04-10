/**
 * Health Monitoring System
 *
 * Comprehensive health monitoring and alerting for NCO Dashboard
 *
 * @module health
 */

// Health Checker
export {
  HealthChecker,
  healthChecker
} from './health-checker';

export type {
  ComponentStatus,
  ComponentHealth,
  AIProviderHealth,
  RedisHealth,
  NCOBackendHealth,
  AggregatedHealth,
  HealthCheckOptions
} from './health-checker';

// Status Tracker
export {
  StatusTracker,
  statusTracker
} from './status-tracker';

export type {
  StatusChange,
  UptimeMetrics,
  StatusSnapshot,
  DegradationTrend,
  StatusTrackerOptions
} from './status-tracker';

// Alert System
export {
  AlertSystem,
  alertSystem
} from './alert-system';

export type {
  AlertSeverity,
  Alert,
  AlertRule,
  AlertNotification,
  NotificationChannel,
  AlertSystemOptions
} from './alert-system';
