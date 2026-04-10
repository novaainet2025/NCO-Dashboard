/**
import { Check, Component, Send, Webhook } from 'lucide-react';

 * Alert System Module
 *
 * Generates alerts on status changes
 * Manages severity levels and notifications
 * Provides alert deduplication
 */

import type { ComponentStatus, AggregatedHealth } from './health-checker';
import type { StatusChange, DegradationTrend } from './status-tracker';

export type AlertSeverity = 'info' | 'warning' | 'critical';

export interface Alert {
  id: string;
  component: string;
  severity: AlertSeverity;
  title: string;
  message: string;
  timestamp: number;
  acknowledged: boolean;
  resolvedAt?: number;
  metadata?: Record<string, any>;
}

export interface AlertRule {
  id: string;
  component: string;
  condition: (change: StatusChange) => boolean;
  severity: AlertSeverity;
  title: (change: StatusChange) => string;
  message: (change: StatusChange) => string;
  cooldown?: number; // Minimum time between alerts in ms
}

export interface AlertNotification {
  alert: Alert;
  timestamp: number;
  channels: NotificationChannel[];
}

export type NotificationChannel = 'console' | 'toast' | 'email' | 'webhook';

export interface AlertSystemOptions {
  maxAlerts?: number;
  defaultCooldown?: number;
  enableDeduplication?: boolean;
  notificationChannels?: NotificationChannel[];
}

/**
 * Alert System Class
 * Manages alert generation, deduplication, and notifications
 */
export class AlertSystem {
  private alerts: Alert[] = [];
  private alertRules: AlertRule[] = [];
  private lastAlertTime = new Map<string, number>();
  private alertIndex = 0;

  private readonly maxAlerts: number;
  private readonly defaultCooldown: number;
  private readonly enableDeduplication: boolean;
  private readonly notificationChannels: NotificationChannel[];

  // Listeners for alert notifications
  private listeners = new Set<(alert: Alert) => void>();

  constructor(options: AlertSystemOptions = {}) {
    this.maxAlerts = options.maxAlerts || 500;
    this.defaultCooldown = options.defaultCooldown || 60000; // 1 minute
    this.enableDeduplication = options.enableDeduplication !== false;
    this.notificationChannels = options.notificationChannels || ['console', 'toast'];

    // Register default alert rules
    this.registerDefaultRules();
  }

  /**
   * Register default alert rules
   */
  private registerDefaultRules(): void {
    // Component went unhealthy
    this.addRule({
      id: 'component-unhealthy',
      component: '*',
      condition: (change) => change.to === 'unhealthy',
      severity: 'critical',
      title: (change) => `${this.formatComponentName(change.component)} is unhealthy`,
      message: (change) => `${this.formatComponentName(change.component)} changed from ${change.from} to ${change.to}`,
      cooldown: 300000 // 5 minutes
    });

    // Component degraded
    this.addRule({
      id: 'component-degraded',
      component: '*',
      condition: (change) => change.to === 'degraded',
      severity: 'warning',
      title: (change) => `${this.formatComponentName(change.component)} is degraded`,
      message: (change) => `${this.formatComponentName(change.component)} performance is degraded`,
      cooldown: 300000
    });

    // Component recovered
    this.addRule({
      id: 'component-recovered',
      component: '*',
      condition: (change) => change.to === 'healthy' &&
                           (change.from === 'unhealthy' || change.from === 'degraded'),
      severity: 'info',
      title: (change) => `${this.formatComponentName(change.component)} recovered`,
      message: (change) => `${this.formatComponentName(change.component)} is now healthy`,
      cooldown: 60000
    });

    // Overall system unhealthy
    this.addRule({
      id: 'system-critical',
      component: 'overall',
      condition: (change) => change.to === 'unhealthy',
      severity: 'critical',
      title: () => 'System Critical',
      message: () => 'Overall system health is critical',
      cooldown: 600000 // 10 minutes
    });
  }

  /**
   * Add an alert rule
   */
  addRule(rule: AlertRule): void {
    this.alertRules.push(rule);
  }

  /**
   * Remove an alert rule
   */
  removeRule(ruleId: string): void {
    this.alertRules = this.alertRules.filter(r => r.id !== ruleId);
  }

  /**
   * Process status change and generate alerts
   */
  processStatusChange(change: StatusChange): Alert[] {
    const generatedAlerts: Alert[] = [];

    for (const rule of this.alertRules) {
      // Check if rule applies to this component
      if (rule.component !== '*' && rule.component !== change.component) {
        continue;
      }

      // Check if condition matches
      if (!rule.condition(change)) {
        continue;
      }

      // Check cooldown
      const cooldown = rule.cooldown || this.defaultCooldown;
      if (this.isInCooldown(rule.id, change.component, cooldown)) {
        continue;
      }

      // Generate alert
      const alert = this.createAlert(rule, change);

      // Check for duplicates
      if (this.enableDeduplication && this.isDuplicate(alert)) {
        continue;
      }

      // Add alert
      this.alerts.push(alert);
      generatedAlerts.push(alert);

      // Update last alert time
      this.lastAlertTime.set(this.getCooldownKey(rule.id, change.component), Date.now());

      // Trim alerts if needed
      if (this.alerts.length > this.maxAlerts) {
        this.alerts.shift();
      }

      // Dispatch notification
      this.dispatchNotification(alert);
    }

    return generatedAlerts;
  }

  /**
   * Process degradation trend and generate alert
   */
  processDegradationTrend(trend: DegradationTrend): Alert | null {
    const severity: AlertSeverity =
      trend.severity === 'high' ? 'critical'
      : trend.severity === 'medium' ? 'warning'
      : 'info';

    const alert: Alert = {
      id: this.generateAlertId(),
      component: trend.component,
      severity,
      title: `Degradation trend detected for ${this.formatComponentName(trend.component)}`,
      message: trend.message,
      timestamp: Date.now(),
      acknowledged: false,
      metadata: {
        trend,
        eventCount: trend.events.length
      }
    };

    // Check for duplicates
    if (this.enableDeduplication && this.isDuplicate(alert)) {
      return null;
    }

    this.alerts.push(alert);
    this.dispatchNotification(alert);

    return alert;
  }

  /**
   * Create alert from rule and change
   */
  private createAlert(rule: AlertRule, change: StatusChange): Alert {
    return {
      id: this.generateAlertId(),
      component: change.component,
      severity: rule.severity,
      title: rule.title(change),
      message: rule.message(change),
      timestamp: change.timestamp,
      acknowledged: false,
      metadata: {
        change,
        ruleId: rule.id
      }
    };
  }

  /**
   * Generate unique alert ID
   */
  private generateAlertId(): string {
    return `alert-${Date.now()}-${this.alertIndex++}`;
  }

  /**
   * Check if rule is in cooldown period
   */
  private isInCooldown(ruleId: string, component: string, cooldown: number): boolean {
    const key = this.getCooldownKey(ruleId, component);
    const lastTime = this.lastAlertTime.get(key);

    if (!lastTime) {
      return false;
    }

    return Date.now() - lastTime < cooldown;
  }

  /**
   * Get cooldown key for rule and component
   */
  private getCooldownKey(ruleId: string, component: string): string {
    return `${ruleId}:${component}`;
  }

  /**
   * Check if alert is duplicate of recent alert
   */
  private isDuplicate(alert: Alert): boolean {
    const recentWindow = 60000; // 1 minute
    const cutoff = Date.now() - recentWindow;

    return this.alerts.some(existing =>
      existing.component === alert.component &&
      existing.severity === alert.severity &&
      existing.title === alert.title &&
      existing.timestamp > cutoff &&
      !existing.resolvedAt
    );
  }

  /**
   * Format component name for display
   */
  private formatComponentName(component: string): string {
    if (component === 'overall') return 'System';
    if (component === 'nco') return 'NCO Backend';
    if (component === 'redis') return 'Redis';
    if (component.startsWith('ai:')) {
      const provider = component.substring(3);
      return this.formatProviderName(provider);
    }
    return component;
  }

  /**
   * Format provider name
   */
  private formatProviderName(provider: string): string {
    const names: Record<string, string> = {
      'gemini': 'Google Gemini',
      'claude-code': 'Claude Code',
      'ollama': 'Ollama',
      'codex': 'OpenAI Codex',
      'copilot': 'GitHub Copilot',
      'cursor-agent': 'Cursor Agent'
    };
    return names[provider] || provider;
  }

  /**
   * Dispatch notification for alert
   */
  private dispatchNotification(alert: Alert): void {
    // Notify listeners
    this.listeners.forEach(listener => {
      try {
        listener(alert);
      } catch (error) {
        // [REMOVED] console.error('Alert listener error:', error);
      }
    });

    // Channel-specific dispatch
    for (const channel of this.notificationChannels) {
      this.sendToChannel(alert, channel);
    }
  }

  /**
   * Send alert to specific notification channel
   */
  private sendToChannel(alert: Alert, channel: NotificationChannel): void {
    switch (channel) {
      case 'console':
        this.sendToConsole(alert);
        break;
      case 'toast':
        // Toast notifications will be handled by listeners
        break;
      case 'email':
        // Email implementation would go here
        // [REMOVED] console.log('[Email notification not implemented]', alert);
        break;
      case 'webhook':
        // Webhook implementation would go here
        // [REMOVED] console.log('[Webhook notification not implemented]', alert);
        break;
    }
  }

  /**
   * Send alert to console
   */
  private sendToConsole(alert: Alert): void {
    const icon =
      alert.severity === 'critical' ? '🚨'
      : alert.severity === 'warning' ? '⚠️'
      : 'ℹ️';

    const style =
      alert.severity === 'critical' ? 'color: red; font-weight: bold'
      : alert.severity === 'warning' ? 'color: orange; font-weight: bold'
      : 'color: blue';

    // [REMOVED] console.log(`%c${icon} ${alert.title}`, style);
    // [REMOVED] console.log(`   ${alert.message}`);
  }

  /**
   * Subscribe to alert notifications
   */
  subscribe(listener: (alert: Alert) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /**
   * Acknowledge an alert
   */
  acknowledgeAlert(alertId: string): boolean {
    const alert = this.alerts.find(a => a.id === alertId);
    if (alert) {
      alert.acknowledged = true;
      return true;
    }
    return false;
  }

  /**
   * Resolve an alert
   */
  resolveAlert(alertId: string): boolean {
    const alert = this.alerts.find(a => a.id === alertId);
    if (alert) {
      alert.resolvedAt = Date.now();
      return true;
    }
    return false;
  }

  /**
   * Get all alerts
   */
  getAllAlerts(): Alert[] {
    return [...this.alerts].reverse();
  }

  /**
   * Get active (unresolved) alerts
   */
  getActiveAlerts(): Alert[] {
    return this.alerts.filter(a => !a.resolvedAt).reverse();
  }

  /**
   * Get alerts by severity
   */
  getAlertsBySeverity(severity: AlertSeverity): Alert[] {
    return this.alerts.filter(a => a.severity === severity).reverse();
  }

  /**
   * Get alerts by component
   */
  getAlertsByComponent(component: string): Alert[] {
    return this.alerts.filter(a => a.component === component).reverse();
  }

  /**
   * Get recent alerts
   */
  getRecentAlerts(limit: number = 10): Alert[] {
    return [...this.alerts].reverse().slice(0, limit);
  }

  /**
   * Clear all alerts
   */
  clearAlerts(): void {
    this.alerts = [];
    this.lastAlertTime.clear();
  }

  /**
   * Clear resolved alerts
   */
  clearResolvedAlerts(): void {
    this.alerts = this.alerts.filter(a => !a.resolvedAt);
  }

  /**
   * Get alert statistics
   */
  getStatistics(): {
    total: number;
    active: number;
    bySevertiy: Record<AlertSeverity, number>;
    byComponent: Record<string, number>;
  } {
    const stats = {
      total: this.alerts.length,
      active: this.alerts.filter(a => !a.resolvedAt).length,
      bySevertiy: {
        info: 0,
        warning: 0,
        critical: 0
      } as Record<AlertSeverity, number>,
      byComponent: {} as Record<string, number>
    };

    for (const alert of this.alerts) {
      if (!alert.resolvedAt) {
        stats.bySevertiy[alert.severity]++;
        stats.byComponent[alert.component] = (stats.byComponent[alert.component] || 0) + 1;
      }
    }

    return stats;
  }
}

/**
 * Singleton instance
 */
export const alertSystem = new AlertSystem();
