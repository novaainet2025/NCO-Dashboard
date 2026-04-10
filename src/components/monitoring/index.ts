/**
 * Monitoring Components
 *
 * Unified module for all health/monitoring/workflow components
 *
 * @module components/monitoring
 */

// Health components
export { HealthDashboard, AutoRepairPanel, HealthcareDashboard } from './health';
export type { HealthDashboardProps } from './health';

// Event components
export { EventDetailModal } from './events';
export type { EventDetail } from './events';

// Task components
export { TaskDetailModal } from './tasks';

// Workflow components
export { WorkflowStatusDashboard, WorkflowOverview } from './workflow';

// Types
export * from './types';
