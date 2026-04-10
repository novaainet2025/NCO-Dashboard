/**
import { Component, Type } from 'lucide-react';

 * NCO Auto Healthcare System - Type Definitions
 */

export type HealthStatus = 'healthy' | 'degraded' | 'unhealthy' | 'critical' | 'unknown';
export type RepairStatus = 'pending' | 'in_progress' | 'completed' | 'failed' | 'skipped';
export type FeatureStatus = 'installed' | 'missing' | 'outdated' | 'incompatible';

// Component types that can be monitored
export type ComponentType =
  | 'nco-gateway'
  | 'nco-websocket'
  | 'redis'
  | 'ai-provider'
  | 'dashboard'
  | 'vite-plugin'
  | 'workspace'
  | 'file-system';

// AI Provider types
export type AIProviderType = 'gemini' | 'gemini-api' | 'codex' | 'ollama' | 'claude-code' | 'copilot' | 'cursor-agent' | 'aider';

// Issue severity levels
export type IssueSeverity = 'low' | 'medium' | 'high' | 'critical';

// Health check result for a single component
export interface ComponentHealthCheck {
  component: ComponentType;
  name: string;
  status: HealthStatus;
  message: string;
  responseTime?: number;
  lastCheck: number;
  issues: HealthIssue[];
  metadata?: Record<string, unknown>;
}

// Health issue detected during check
export interface HealthIssue {
  id: string;
  component: ComponentType;
  severity: IssueSeverity;
  title: string;
  description: string;
  detectedAt: number;
  autoRepairAvailable: boolean;
  repairAction?: RepairAction;
  metadata?: Record<string, unknown>;
}

// Repair action definition
export interface RepairAction {
  id: string;
  type: RepairActionType;
  description: string;
  estimatedDuration: number; // ms
  requiresConfirmation: boolean;
  rollbackAvailable: boolean;
  parameters?: Record<string, unknown>;
}

export type RepairActionType =
  | 'restart-service'
  | 'clear-cache'
  | 'reconnect'
  | 'reinstall'
  | 'reset-config'
  | 'flush-queue'
  | 'run-command'
  | 'install-dependency'
  | 'update-config'
  | 'custom';

// Repair execution result
export interface RepairResult {
  actionId: string;
  status: RepairStatus;
  startedAt: number;
  completedAt?: number;
  message: string;
  logs: string[];
  rollbackData?: unknown;
}

// Feature definition for auto-install
export interface Feature {
  id: string;
  name: string;
  description: string;
  category: FeatureCategory;
  status: FeatureStatus;
  version?: string;
  latestVersion?: string;
  dependencies: string[];
  installAction?: InstallAction;
  metadata?: Record<string, unknown>;
}

export type FeatureCategory =
  | 'ai-provider'
  | 'integration'
  | 'monitoring'
  | 'ui-component'
  | 'utility'
  | 'plugin';

// Install action for features
export interface InstallAction {
  type: 'npm' | 'script' | 'api' | 'file-copy';
  command?: string;
  endpoint?: string;
  files?: string[];
  postInstallCheck?: () => Promise<boolean>;
}

// Healthcare event for history tracking
export interface HealthcareEvent {
  id: string;
  type: HealthcareEventType;
  timestamp: number;
  component?: ComponentType;
  issue?: HealthIssue;
  repair?: RepairResult;
  feature?: Feature;
  message: string;
  metadata?: Record<string, unknown>;
}

export type HealthcareEventType =
  | 'health-check'
  | 'issue-detected'
  | 'repair-started'
  | 'repair-completed'
  | 'repair-failed'
  | 'feature-detected'
  | 'feature-installed'
  | 'feature-updated'
  | 'system-recovered'
  | 'alert-triggered';

// Healthcare configuration
export interface HealthcareConfig {
  enabled: boolean;
  checkInterval: number; // ms - 기본 30초
  autoRepairEnabled: boolean;
  autoInstallEnabled: boolean;
  maxRepairAttempts: number;
  alertThreshold: IssueSeverity;
  components: ComponentType[];
  excludeComponents: ComponentType[];
  notifications: {
    enabled: boolean;
    channels: ('toast' | 'console' | 'webhook')[];
    webhookUrl?: string;
  };
}

// Overall system health status
export interface SystemHealthStatus {
  overall: HealthStatus;
  timestamp: number;
  components: ComponentHealthCheck[];
  activeIssues: HealthIssue[];
  pendingRepairs: RepairAction[];
  recentEvents: HealthcareEvent[];
  missingFeatures: Feature[];
  statistics: HealthStatistics;
}

// Health statistics
export interface HealthStatistics {
  totalChecks: number;
  issuesDetected: number;
  issuesResolved: number;
  repairsAttempted: number;
  repairsSuccessful: number;
  featuresInstalled: number;
  uptime: number;
  lastHealthyAt?: number;
}

// Healthcare service state
export interface HealthcareState {
  isRunning: boolean;
  lastCheck?: number;
  nextCheck?: number;
  currentStatus: SystemHealthStatus;
  config: HealthcareConfig;
  history: HealthcareEvent[];
}
