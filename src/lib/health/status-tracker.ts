/**
 * Status Tracker Module
 *
 * Tracks component status over time
 * Calculates uptime, detects degradation trends
 * Maintains history of status changes
 */

import type { ComponentStatus, AggregatedHealth, ComponentHealth } from './health-checker';

export interface StatusChange {
  component: string;
  from: ComponentStatus;
  to: ComponentStatus;
  timestamp: number;
  duration?: number; // How long it was in the previous state
}

export interface UptimeMetrics {
  component: string;
  totalChecks: number;
  healthyChecks: number;
  degradedChecks: number;
  unhealthyChecks: number;
  unknownChecks: number;
  uptimePercentage: number;
  mtbf?: number; // Mean Time Between Failures (ms)
  mttr?: number; // Mean Time To Recovery (ms)
  currentStreak: {
    status: ComponentStatus;
    count: number;
    since: number;
  };
}

export interface StatusSnapshot {
  timestamp: number;
  health: AggregatedHealth;
}

export interface DegradationTrend {
  component: string;
  severity: 'low' | 'medium' | 'high';
  message: string;
  startTime: number;
  events: StatusChange[];
}

export interface StatusTrackerOptions {
  maxHistorySize?: number;
  maxIncidentHistory?: number;
  degradationThreshold?: number; // Number of failures within window to trigger alert
  degradationWindow?: number; // Time window in ms for degradation detection
}

/**
 * Status Tracker Class
 * Monitors and analyzes component health over time
 */
export class StatusTracker {
  private history: StatusSnapshot[] = [];
  private incidents: StatusChange[] = [];
  private componentStates = new Map<string, ComponentStatus>();
  private componentFirstSeen = new Map<string, number>();
  private failureTimestamps = new Map<string, number[]>();
  private recoveryTimestamps = new Map<string, number[]>();

  private readonly maxHistorySize: number;
  private readonly maxIncidentHistory: number;
  private readonly degradationThreshold: number;
  private readonly degradationWindow: number;

  constructor(options: StatusTrackerOptions = {}) {
    this.maxHistorySize = options.maxHistorySize || 1000;
    this.maxIncidentHistory = options.maxIncidentHistory || 100;
    this.degradationThreshold = options.degradationThreshold || 3;
    this.degradationWindow = options.degradationWindow || 300000; // 5 minutes
  }

  /**
   * Record a health check result
   */
  recordHealth(health: AggregatedHealth): StatusChange[] {
    const changes: StatusChange[] = [];
    const timestamp = health.timestamp;

    // Add to history
    this.history.push({ timestamp, health });
    if (this.history.length > this.maxHistorySize) {
      this.history.shift();
    }

    // Track NCO backend
    const ncoChange = this.trackComponent('nco', health.components.nco.status, timestamp);
    if (ncoChange) changes.push(ncoChange);

    // Track Redis
    const redisChange = this.trackComponent('redis', health.components.redis.status, timestamp);
    if (redisChange) changes.push(redisChange);

    // Track AI providers
    for (const provider of health.components.aiProviders) {
      const providerKey = `ai:${provider.provider}`;
      const providerChange = this.trackComponent(providerKey, provider.status, timestamp);
      if (providerChange) changes.push(providerChange);
    }

    // Track overall status
    const overallChange = this.trackComponent('overall', health.overall, timestamp);
    if (overallChange) changes.push(overallChange);

    // Record incidents
    for (const change of changes) {
      if (change.to === 'unhealthy' || change.to === 'degraded') {
        this.incidents.push(change);
        if (this.incidents.length > this.maxIncidentHistory) {
          this.incidents.shift();
        }

        // Track failure timestamp
        this.recordFailure(change.component, timestamp);
      } else if (change.to === 'healthy' &&
                 (change.from === 'unhealthy' || change.from === 'degraded')) {
        // Track recovery timestamp
        this.recordRecovery(change.component, timestamp);
      }
    }

    return changes;
  }

  /**
   * Track individual component status change
   */
  private trackComponent(
    component: string,
    status: ComponentStatus,
    timestamp: number
  ): StatusChange | null {
    const previousStatus = this.componentStates.get(component);

    // First time seeing this component
    if (!previousStatus) {
      this.componentStates.set(component, status);
      this.componentFirstSeen.set(component, timestamp);
      return null;
    }

    // Status changed
    if (previousStatus !== status) {
      const firstSeen = this.componentFirstSeen.get(component) || timestamp;
      const duration = timestamp - firstSeen;

      this.componentStates.set(component, status);
      this.componentFirstSeen.set(component, timestamp);

      return {
        component,
        from: previousStatus,
        to: status,
        timestamp,
        duration
      };
    }

    return null;
  }

  /**
   * Record a failure event
   */
  private recordFailure(component: string, timestamp: number): void {
    if (!this.failureTimestamps.has(component)) {
      this.failureTimestamps.set(component, []);
    }

    const failures = this.failureTimestamps.get(component)!;
    failures.push(timestamp);

    // Keep only recent failures within window
    const cutoff = timestamp - this.degradationWindow * 10; // Keep 10x window for MTBF
    this.failureTimestamps.set(
      component,
      failures.filter(ts => ts > cutoff)
    );
  }

  /**
   * Record a recovery event
   */
  private recordRecovery(component: string, timestamp: number): void {
    if (!this.recoveryTimestamps.has(component)) {
      this.recoveryTimestamps.set(component, []);
    }

    const recoveries = this.recoveryTimestamps.get(component)!;
    recoveries.push(timestamp);

    // Keep only recent recoveries
    const cutoff = timestamp - this.degradationWindow * 10;
    this.recoveryTimestamps.set(
      component,
      recoveries.filter(ts => ts > cutoff)
    );
  }

  /**
   * Calculate uptime metrics for a component
   */
  calculateUptime(component: string): UptimeMetrics | null {
    const snapshots = this.getComponentHistory(component);

    if (snapshots.length === 0) {
      return null;
    }

    const counts = {
      total: snapshots.length,
      healthy: 0,
      degraded: 0,
      unhealthy: 0,
      unknown: 0
    };

    for (const snapshot of snapshots) {
      const status = this.getComponentStatus(snapshot.health, component);
      if (status === 'healthy') counts.healthy++;
      else if (status === 'degraded') counts.degraded++;
      else if (status === 'unhealthy') counts.unhealthy++;
      else counts.unknown++;
    }

    const uptimePercentage = (counts.healthy / counts.total) * 100;

    // Calculate MTBF and MTTR
    const mtbf = this.calculateMTBF(component);
    const mttr = this.calculateMTTR(component);

    // Current streak
    const currentStatus = this.componentStates.get(component) || 'unknown';
    const firstSeen = this.componentFirstSeen.get(component) || Date.now();
    const streakCount = this.calculateStreakCount(component, currentStatus);

    return {
      component,
      totalChecks: counts.total,
      healthyChecks: counts.healthy,
      degradedChecks: counts.degraded,
      unhealthyChecks: counts.unhealthy,
      unknownChecks: counts.unknown,
      uptimePercentage,
      mtbf,
      mttr,
      currentStreak: {
        status: currentStatus,
        count: streakCount,
        since: firstSeen
      }
    };
  }

  /**
   * Calculate Mean Time Between Failures
   */
  private calculateMTBF(component: string): number | undefined {
    const failures = this.failureTimestamps.get(component);

    if (!failures || failures.length < 2) {
      return undefined;
    }

    const intervals: number[] = [];
    for (let i = 1; i < failures.length; i++) {
      intervals.push(failures[i] - failures[i - 1]);
    }

    return intervals.reduce((a, b) => a + b, 0) / intervals.length;
  }

  /**
   * Calculate Mean Time To Recovery
   */
  private calculateMTTR(component: string): number | undefined {
    const failures = this.failureTimestamps.get(component);
    const recoveries = this.recoveryTimestamps.get(component);

    if (!failures || !recoveries || failures.length === 0 || recoveries.length === 0) {
      return undefined;
    }

    const recoveryTimes: number[] = [];

    for (const failureTime of failures) {
      const recovery = recoveries.find(r => r > failureTime);
      if (recovery) {
        recoveryTimes.push(recovery - failureTime);
      }
    }

    if (recoveryTimes.length === 0) {
      return undefined;
    }

    return recoveryTimes.reduce((a, b) => a + b, 0) / recoveryTimes.length;
  }

  /**
   * Calculate current streak count
   */
  private calculateStreakCount(component: string, status: ComponentStatus): number {
    const snapshots = this.getComponentHistory(component);
    let count = 0;

    for (let i = snapshots.length - 1; i >= 0; i--) {
      const snapshotStatus = this.getComponentStatus(snapshots[i].health, component);
      if (snapshotStatus === status) {
        count++;
      } else {
        break;
      }
    }

    return count;
  }

  /**
   * Detect degradation trends
   */
  detectDegradation(): DegradationTrend[] {
    const trends: DegradationTrend[] = [];
    const now = Date.now();
    const cutoff = now - this.degradationWindow;

    this.failureTimestamps.forEach((failures, component) => {
      const recentFailures = failures.filter(ts => ts > cutoff);

      if (recentFailures.length >= this.degradationThreshold) {
        const relevantChanges = this.incidents.filter(
          inc => inc.component === component && inc.timestamp > cutoff
        );

        const severity: 'low' | 'medium' | 'high' =
          recentFailures.length >= this.degradationThreshold * 2 ? 'high'
          : recentFailures.length >= this.degradationThreshold * 1.5 ? 'medium'
          : 'low';

        trends.push({
          component,
          severity,
          message: `${recentFailures.length} failures in last ${Math.round(this.degradationWindow / 60000)} minutes`,
          startTime: recentFailures[0],
          events: relevantChanges
        });
      }
    });

    return trends;
  }

  /**
   * Get component history
   */
  private getComponentHistory(component: string): StatusSnapshot[] {
    return this.history;
  }

  /**
   * Get component status from health snapshot
   */
  private getComponentStatus(health: AggregatedHealth, component: string): ComponentStatus {
    if (component === 'overall') {
      return health.overall;
    }
    if (component === 'nco') {
      return health.components.nco.status;
    }
    if (component === 'redis') {
      return health.components.redis.status;
    }
    if (component.startsWith('ai:')) {
      const provider = component.substring(3);
      const aiProvider = health.components.aiProviders.find(p => p.provider === provider);
      return aiProvider?.status || 'unknown';
    }
    return 'unknown';
  }

  /**
   * Get recent incidents
   */
  getRecentIncidents(limit?: number): StatusChange[] {
    const incidents = [...this.incidents].reverse();
    return limit ? incidents.slice(0, limit) : incidents;
  }

  /**
   * Get all uptime metrics
   */
  getAllUptimeMetrics(): UptimeMetrics[] {
    const metrics: UptimeMetrics[] = [];
    const components = new Set<string>();

    // Collect all component names
    for (const snapshot of this.history) {
      components.add('overall');
      components.add('nco');
      components.add('redis');
      for (const provider of snapshot.health.components.aiProviders) {
        components.add(`ai:${provider.provider}`);
      }
    }

    // Calculate metrics for each component
    components.forEach(component => {
      const metric = this.calculateUptime(component);
      if (metric) {
        metrics.push(metric);
      }
    });

    return metrics;
  }

  /**
   * Get full history
   */
  getHistory(): StatusSnapshot[] {
    return [...this.history];
  }

  /**
   * Clear all history
   */
  clearHistory(): void {
    this.history = [];
    this.incidents = [];
    this.componentStates.clear();
    this.componentFirstSeen.clear();
    this.failureTimestamps.clear();
    this.recoveryTimestamps.clear();
  }

  /**
   * Get current component states
   */
  getCurrentStates(): Map<string, ComponentStatus> {
    return new Map(this.componentStates);
  }
}

/**
 * Singleton instance
 */
export const statusTracker = new StatusTracker();
