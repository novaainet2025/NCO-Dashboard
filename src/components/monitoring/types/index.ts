/**
 * Monitoring Types
 *
 * Common types used across monitoring components
 *
 * @module components/monitoring/types
 */

// Re-export types from submodules
export type { EventDetail } from '../events/EventDetailModal';
export type { HealthDashboardProps } from '../health/HealthDashboard';

// Common monitoring types
export interface MonitoringStatus {
  healthy: boolean;
  degraded: boolean;
  unhealthy: boolean;
  lastCheck: Date;
  message: string;
}

export interface TaskStatus {
  id: string;
  name: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  progress: number;
  createdAt: string;
  completedAt?: string;
  error?: string;
}

export interface WorkflowStatus {
  id: string;
  name: string;
  status: string;
  tasksTotal: number;
  tasksCompleted: number;
  tasksFailed: number;
}
