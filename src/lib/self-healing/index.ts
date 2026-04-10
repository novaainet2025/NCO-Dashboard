/**
 * Self-Healing Module
 *
 * Provides self-healing capabilities for NCO AI providers.
 */

// Metrics Collector
export {
  SelfHealingMetricsCollector,
  getMetricsCollector,
  createMetricsCollector,
  type RecoveryEventType,
  type RecoveryEvent,
  type ProviderMetrics,
  type SelfHealingMetrics,
  type MetricsConfig,
} from './metrics-collector';

// Default export
import { getMetricsCollector } from './metrics-collector';
export default getMetricsCollector;
