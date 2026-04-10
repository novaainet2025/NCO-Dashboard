/**
import { Check, Move, Save, Scan } from 'lucide-react';

 * Security Alert Engine
 * Manages real-time security alerts and notifications
 */

import { nanoid } from 'nanoid';
import type {
  SecurityAlert,
  AlertType,
  AlertStatus,
  AlertAction,
  SecuritySeverity,
  VulnerabilityFinding,
  SecurityScan,
  SecurityWorkflow,
} from './types';

import { logger } from '../logger';
// =======================
// Alert Configuration
// =======================

export interface AlertConfig {
  enabled: boolean;
  channels: ('toast' | 'console' | 'webhook' | 'sound')[];
  webhookUrl?: string;
  minSeverity: SecuritySeverity;
  soundEnabled: boolean;
  groupSimilar: boolean;
  maxActiveAlerts: number;
}

const DEFAULT_ALERT_CONFIG: AlertConfig = {
  enabled: true,
  channels: ['toast', 'console'],
  minSeverity: 'medium',
  soundEnabled: false,
  groupSimilar: true,
  maxActiveAlerts: 100,
};

// =======================
// Severity Priority
// =======================

const SEVERITY_PRIORITY: Record<SecuritySeverity, number> = {
  info: 0,
  low: 1,
  medium: 2,
  high: 3,
  critical: 4,
};

// =======================
// Alert Engine Class
// =======================

export class AlertEngine {
  private alerts: Map<string, SecurityAlert> = new Map();
  private alertHistory: SecurityAlert[] = [];
  private config: AlertConfig;
  private listeners: Set<(alert: SecurityAlert) => void> = new Set();
  private groupedAlerts: Map<string, string[]> = new Map(); // groupKey -> alertIds

  constructor(config?: Partial<AlertConfig>) {
    this.config = { ...DEFAULT_ALERT_CONFIG, ...config };
    this.loadAlerts();
  }

  // =======================
  // Alert Creation
  // =======================

  createAlert(params: {
    type: AlertType;
    severity: SecuritySeverity;
    title: string;
    description: string;
    source?: string;
    findingId?: string;
    workflowId?: string;
    scanId?: string;
    metadata?: Record<string, unknown>;
  }): SecurityAlert | null {
    // Check if enabled and meets severity threshold
    if (!this.config.enabled) return null;
    if (SEVERITY_PRIORITY[params.severity] < SEVERITY_PRIORITY[this.config.minSeverity]) {
      return null;
    }

    // Check for grouping
    if (this.config.groupSimilar) {
      const groupKey = this.getGroupKey(params);
      const existingGroup = this.groupedAlerts.get(groupKey);
      if (existingGroup && existingGroup.length > 0) {
        const existingAlert = this.alerts.get(existingGroup[0]);
        if (existingAlert && existingAlert.status === 'new') {
          // Update existing alert instead of creating new
          existingAlert.description += `\n[+1 similar event]`;
          existingAlert.relatedAlerts = existingAlert.relatedAlerts || [];
          this.notifyListeners(existingAlert);
          return existingAlert;
        }
      }
    }

    const alert: SecurityAlert = {
      id: `alert-${nanoid(8)}`,
      type: params.type,
      severity: params.severity,
      title: params.title,
      description: params.description,
      source: params.source || 'system',
      status: 'new',
      findingId: params.findingId,
      workflowId: params.workflowId,
      scanId: params.scanId,
      createdAt: Date.now(),
      actions: this.getActionsForType(params.type),
      metadata: params.metadata,
    };

    // Add to alerts
    this.alerts.set(alert.id, alert);

    // Track grouping
    if (this.config.groupSimilar) {
      const groupKey = this.getGroupKey(params);
      const group = this.groupedAlerts.get(groupKey) || [];
      group.push(alert.id);
      this.groupedAlerts.set(groupKey, group);
    }

    // Enforce max alerts
    this.enforceMaxAlerts();

    // Notify channels
    this.notify(alert);

    // Notify listeners
    this.notifyListeners(alert);

    // Save to storage
    this.saveAlerts();

    return alert;
  }

  // =======================
  // Alert from Events
  // =======================

  createAlertFromFinding(finding: VulnerabilityFinding): SecurityAlert | null {
    return this.createAlert({
      type: 'vulnerability-detected',
      severity: finding.severity,
      title: `${finding.title} Detected`,
      description: finding.description,
      source: 'scanner',
      findingId: finding.id,
      metadata: {
        category: finding.category,
        evidence: finding.evidence,
        location: finding.location,
      },
    });
  }

  createAlertFromScan(scan: SecurityScan, type: 'scan-completed'): SecurityAlert | null {
    const severity = this.determineScanSeverity(scan);

    return this.createAlert({
      type,
      severity,
      title: `Security Scan ${scan.status === 'completed' ? 'Completed' : 'Failed'}`,
      description: this.formatScanDescription(scan),
      source: 'scanner',
      scanId: scan.id,
      metadata: {
        findings: scan.summary.findings,
        duration: scan.summary.duration,
        score: scan.summary.securityScore,
      },
    });
  }

  createAlertFromWorkflow(
    workflow: SecurityWorkflow,
    type: 'fix-completed' | 'fix-failed' | 'approval-required'
  ): SecurityAlert | null {
    return this.createAlert({
      type,
      severity: workflow.finding.severity,
      title: this.getWorkflowAlertTitle(type, workflow),
      description: this.getWorkflowAlertDescription(type, workflow),
      source: 'workflow-engine',
      workflowId: workflow.id,
      findingId: workflow.findingId,
      metadata: {
        stages: workflow.stages.length,
        currentStage: workflow.currentStage,
        executedBy: workflow.executedBy,
      },
    });
  }

  // =======================
  // Alert Management
  // =======================

  getAlert(alertId: string): SecurityAlert | undefined {
    return this.alerts.get(alertId);
  }

  getActiveAlerts(): SecurityAlert[] {
    return Array.from(this.alerts.values())
      .filter((a) => a.status !== 'resolved')
      .sort((a, b) => {
        // Sort by severity (highest first), then by date (newest first)
        const severityDiff = SEVERITY_PRIORITY[b.severity] - SEVERITY_PRIORITY[a.severity];
        if (severityDiff !== 0) return severityDiff;
        return b.createdAt - a.createdAt;
      });
  }

  getAlertsByStatus(status: AlertStatus): SecurityAlert[] {
    return Array.from(this.alerts.values()).filter((a) => a.status === status);
  }

  getAlertsBySeverity(severity: SecuritySeverity): SecurityAlert[] {
    return Array.from(this.alerts.values()).filter((a) => a.severity === severity);
  }

  getAlertHistory(): SecurityAlert[] {
    return [...this.alertHistory];
  }

  acknowledgeAlert(alertId: string, acknowledgedBy: string): void {
    const alert = this.alerts.get(alertId);
    if (alert) {
      alert.status = 'acknowledged';
      alert.acknowledgedAt = Date.now();
      alert.acknowledgedBy = acknowledgedBy;
      this.notifyListeners(alert);
      this.saveAlerts();
    }
  }

  investigateAlert(alertId: string): void {
    const alert = this.alerts.get(alertId);
    if (alert) {
      alert.status = 'investigating';
      this.notifyListeners(alert);
      this.saveAlerts();
    }
  }

  resolveAlert(alertId: string, resolvedBy: string): void {
    const alert = this.alerts.get(alertId);
    if (alert) {
      alert.status = 'resolved';
      alert.resolvedAt = Date.now();
      alert.resolvedBy = resolvedBy;

      // Move to history
      this.alertHistory.unshift(alert);
      this.alerts.delete(alertId);

      // Limit history
      if (this.alertHistory.length > 200) {
        this.alertHistory = this.alertHistory.slice(0, 200);
      }

      this.notifyListeners(alert);
      this.saveAlerts();
    }
  }

  dismissAlert(alertId: string): void {
    const alert = this.alerts.get(alertId);
    if (alert) {
      alert.status = 'false_positive';
      alert.resolvedAt = Date.now();

      // Move to history
      this.alertHistory.unshift(alert);
      this.alerts.delete(alertId);

      this.notifyListeners(alert);
      this.saveAlerts();
    }
  }

  clearAllAlerts(): void {
    // Move all to history
    for (const alert of this.alerts.values()) {
      this.alertHistory.unshift(alert);
    }
    this.alerts.clear();
    this.groupedAlerts.clear();
    this.saveAlerts();
  }

  // =======================
  // Subscriptions
  // =======================

  subscribe(listener: (alert: SecurityAlert) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  // =======================
  // Configuration
  // =======================

  updateConfig(updates: Partial<AlertConfig>): void {
    this.config = { ...this.config, ...updates };
  }

  getConfig(): AlertConfig {
    return { ...this.config };
  }

  // =======================
  // Statistics
  // =======================

  getStats(): {
    total: number;
    byStatus: Record<AlertStatus, number>;
    bySeverity: Record<SecuritySeverity, number>;
    byType: Record<string, number>;
  } {
    const alerts = Array.from(this.alerts.values());

    const byStatus: Record<string, number> = {
      new: 0,
      acknowledged: 0,
      investigating: 0,
      resolved: 0,
      false_positive: 0,
    };

    const bySeverity: Record<string, number> = {
      info: 0,
      low: 0,
      medium: 0,
      high: 0,
      critical: 0,
    };

    const byType: Record<string, number> = {};

    for (const alert of alerts) {
      byStatus[alert.status]++;
      bySeverity[alert.severity]++;
      byType[alert.type] = (byType[alert.type] || 0) + 1;
    }

    return {
      total: alerts.length,
      byStatus: byStatus as Record<AlertStatus, number>,
      bySeverity: bySeverity as Record<SecuritySeverity, number>,
      byType,
    };
  }

  // =======================
  // Private Methods
  // =======================

  private getGroupKey(params: { type: AlertType; severity: SecuritySeverity; title: string }): string {
    return `${params.type}:${params.severity}:${params.title}`;
  }

  private getActionsForType(type: AlertType): AlertAction[] {
    const baseActions: AlertAction[] = [
      { id: 'ack', label: 'Acknowledge', type: 'acknowledge', handler: 'acknowledgeAlert' },
      { id: 'dismiss', label: 'Dismiss', type: 'dismiss', handler: 'dismissAlert' },
    ];

    switch (type) {
      case 'vulnerability-detected':
        return [
          ...baseActions,
          { id: 'investigate', label: 'Investigate', type: 'investigate', handler: 'investigateAlert' },
          { id: 'fix', label: 'Start Fix', type: 'start-workflow', handler: 'startWorkflow' },
        ];
      case 'approval-required':
        return [
          { id: 'approve', label: 'Approve', type: 'resolve', handler: 'approveWorkflow' },
          { id: 'reject', label: 'Reject', type: 'dismiss', handler: 'rejectWorkflow' },
        ];
      case 'attack-detected':
      case 'anomaly-detected':
        return [
          ...baseActions,
          { id: 'investigate', label: 'Investigate', type: 'investigate', handler: 'investigateAlert' },
          { id: 'escalate', label: 'Escalate', type: 'escalate', handler: 'escalateAlert' },
        ];
      default:
        return baseActions;
    }
  }

  private determineScanSeverity(scan: SecurityScan): SecuritySeverity {
    const { findings } = scan.summary;
    if (findings.critical > 0) return 'critical';
    if (findings.high > 0) return 'high';
    if (findings.medium > 0) return 'medium';
    if (findings.low > 0) return 'low';
    return 'info';
  }

  private formatScanDescription(scan: SecurityScan): string {
    const { findings, securityScore, duration } = scan.summary;
    const durationSec = Math.round(duration / 1000);

    let desc = `Security Score: ${securityScore}/100\n`;
    desc += `Duration: ${durationSec}s\n`;
    desc += `Findings: ${findings.critical} critical, ${findings.high} high, ${findings.medium} medium, ${findings.low} low`;

    return desc;
  }

  private getWorkflowAlertTitle(
    type: 'fix-completed' | 'fix-failed' | 'approval-required',
    workflow: SecurityWorkflow
  ): string {
    switch (type) {
      case 'fix-completed':
        return `Fix Applied: ${workflow.finding.title}`;
      case 'fix-failed':
        return `Fix Failed: ${workflow.finding.title}`;
      case 'approval-required':
        return `Approval Required: ${workflow.finding.title}`;
    }
  }

  private getWorkflowAlertDescription(
    type: 'fix-completed' | 'fix-failed' | 'approval-required',
    workflow: SecurityWorkflow
  ): string {
    switch (type) {
      case 'fix-completed':
        return `Successfully fixed ${workflow.finding.severity} severity vulnerability.\nVerification: ${workflow.verificationResult?.message || 'Passed'}`;
      case 'fix-failed':
        const failedStage = workflow.stages.find((s) => s.status === 'failed');
        return `Fix workflow failed at stage: ${failedStage?.name || 'Unknown'}\nError: ${failedStage?.error || 'Unknown error'}`;
      case 'approval-required':
        return `A ${workflow.finding.severity} severity fix requires your approval.\nFinding: ${workflow.finding.description}`;
    }
  }

  private enforceMaxAlerts(): void {
    if (this.alerts.size > this.config.maxActiveAlerts) {
      // Remove oldest resolved/dismissed first, then oldest acknowledged
      const sortedAlerts = Array.from(this.alerts.values()).sort((a, b) => {
        const statusPriority = { new: 3, investigating: 2, acknowledged: 1, resolved: 0, false_positive: 0 };
        const statusDiff = (statusPriority[a.status] || 0) - (statusPriority[b.status] || 0);
        if (statusDiff !== 0) return statusDiff;
        return a.createdAt - b.createdAt;
      });

      while (this.alerts.size > this.config.maxActiveAlerts) {
        const toRemove = sortedAlerts.shift();
        if (toRemove) {
          this.alertHistory.unshift(toRemove);
          this.alerts.delete(toRemove.id);
        }
      }
    }
  }

  private notify(alert: SecurityAlert): void {
    for (const channel of this.config.channels) {
      switch (channel) {
        case 'console':
          this.notifyConsole(alert);
          break;
        case 'toast':
          this.notifyToast(alert);
          break;
        case 'webhook':
          this.notifyWebhook(alert);
          break;
        case 'sound':
          this.notifySound(alert);
          break;
      }
    }
  }

  private notifyConsole(alert: SecurityAlert): void {
    const prefix = `[Security Alert] [${alert.severity.toUpperCase()}]`;
    if (alert.severity === 'critical' || alert.severity === 'high') {
      // [REMOVED] logger.error(`${prefix} ${alert.title}: ${alert.description}`);
    } else if (alert.severity === 'medium') {
      // [REMOVED] logger.warn(`${prefix} ${alert.title}: ${alert.description}`);
    } else {
      logger.info(`${prefix} ${alert.title}: ${alert.description}`);
    }
  }

  private notifyToast(alert: SecurityAlert): void {
    // Dispatch custom event for toast notification
    window.dispatchEvent(
      new CustomEvent('security-alert', {
        detail: {
          id: alert.id,
          severity: alert.severity,
          title: alert.title,
          description: alert.description,
        },
      })
    );
  }

  private async notifyWebhook(alert: SecurityAlert): Promise<void> {
    if (!this.config.webhookUrl) return;

    try {
      await fetch(this.config.webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'security_alert',
          alert,
          timestamp: Date.now(),
        }),
      });
    } catch (error) {
      // [REMOVED] logger.error('Failed to send webhook notification:', error);
    }
  }

  private notifySound(alert: SecurityAlert): void {
    if (!this.config.soundEnabled) return;

    // Only play sound for high/critical alerts
    if (alert.severity === 'critical' || alert.severity === 'high') {
      try {
        const audio = new Audio('/sounds/alert.mp3');
        audio.volume = 0.5;
        audio.play().catch(() => {});
      } catch (error) {
        // Ignore sound errors
      }
    }
  }

  private notifyListeners(alert: SecurityAlert): void {
    for (const listener of this.listeners) {
      try {
        listener(alert);
      } catch (error) {
        // [REMOVED] logger.error('Alert listener error:', error);
      }
    }
  }

  private loadAlerts(): void {
    try {
      const alertsStr = localStorage.getItem('nco_security_alerts');
      if (alertsStr) {
        const data = JSON.parse(alertsStr);
        if (data.active) {
          for (const alert of data.active) {
            this.alerts.set(alert.id, alert);
          }
        }
        if (data.history) {
          this.alertHistory = data.history;
        }
      }
    } catch (error) {
      // [REMOVED] logger.warn('Failed to load alerts:', error);
    }
  }

  private saveAlerts(): void {
    try {
      localStorage.setItem(
        'nco_security_alerts',
        JSON.stringify({
          active: Array.from(this.alerts.values()),
          history: this.alertHistory.slice(0, 200),
        })
      );
    } catch (error) {
      // [REMOVED] logger.error('Failed to save alerts:', error);
    }
  }
}

// =======================
// Singleton Instance
// =======================

let alertEngineInstance: AlertEngine | null = null;

export function getAlertEngine(config?: Partial<AlertConfig>): AlertEngine {
  if (!alertEngineInstance) {
    alertEngineInstance = new AlertEngine(config);
  }
  return alertEngineInstance;
}
