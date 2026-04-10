/**
import { Check, Map, Monitor, Save, Webhook } from 'lucide-react';

 * NCO Auto Healthcare Service
 * Main service that orchestrates health monitoring, auto-repair, and feature detection
 *
 * ARCHITECTURE: Subscribes to health-monitor.ts (Observer pattern) - NO independent polling
 * Health data comes from centralized health-monitor singleton (30-second polling)
 */

import { createMonitors, type HealthMonitor } from './health-monitors';
import { repairEngine } from './repair-engine';
import { featureDetector } from './feature-detector';
import { toast } from '../toast';
import { getHealthMonitor, type SystemHealthState } from '../health-monitor';
import type {
  HealthcareConfig,
  HealthcareState,
  HealthcareEvent,
  HealthcareEventType,
  SystemHealthStatus,
  HealthStatus,
  ComponentHealthCheck,
  HealthIssue,
  RepairAction,
  Feature,
  HealthStatistics,
  RepairResult,
} from './types';

// Generate unique ID
const generateId = () => `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

// Storage key for healthcare data
const STORAGE_KEY = 'nco_healthcare';
const STORAGE_CONFIG_KEY = 'nco_healthcare_config';

/**
 * Default configuration
 *
 * Note: checkInterval removed - healthcare now subscribes to health-monitor.ts
 * which polls every 30 seconds. Healthcare runs diagnostics/repair when health
 * state changes are received via Observer pattern.
 */
const DEFAULT_CONFIG: HealthcareConfig = {
  enabled: true,
  checkInterval: 30000, // Preserved for compatibility but not used for polling
  autoRepairEnabled: true,
  autoInstallEnabled: false, // Disabled by default for safety
  maxRepairAttempts: 3,
  alertThreshold: 'high',
  components: [
    'nco-gateway',
    'nco-websocket',
    'redis',
    'ai-provider',
    'dashboard',
  ],
  excludeComponents: [],
  notifications: {
    enabled: true,
    channels: ['toast', 'console'],
  },
};

/**
 * NCO Healthcare Service Class
 */
export class HealthcareService {
  private config: HealthcareConfig;
  private monitors: HealthMonitor[] = [];
  private healthMonitorUnsubscribe: (() => void) | null = null;
  private history: HealthcareEvent[] = [];
  private statistics: HealthStatistics;
  private lastStatus: SystemHealthStatus | null = null;
  private repairAttempts: Map<string, number> = new Map();
  private listeners: Set<(state: HealthcareState) => void> = new Set();
  private startTime: number = Date.now();
  private loggedMissingFeatures: Set<string> = new Set(); // Track already logged missing features
  private healthMonitor = getHealthMonitor();

  constructor(config?: Partial<HealthcareConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.monitors = createMonitors();
    this.statistics = this.createInitialStatistics();
    this.loadState();

    // Listen for repair completions
    repairEngine.onComplete((result) => {
      this.addEvent(
        result.status === 'completed' ? 'repair-completed' : 'repair-failed',
        result.message,
        { repair: result }
      );
    });
  }

  /**
   * Load saved state from localStorage
   */
  private loadState() {
    try {
      const savedConfig = localStorage.getItem(STORAGE_CONFIG_KEY);
      if (savedConfig) {
        this.config = { ...this.config, ...JSON.parse(savedConfig) };
      }

      const savedState = localStorage.getItem(STORAGE_KEY);
      if (savedState) {
        const state = JSON.parse(savedState);
        this.history = state.history || [];
        this.statistics = { ...this.statistics, ...state.statistics };
      }
    } catch (error) {
      // [REMOVED] console.warn('[HealthcareService] Failed to load saved state:', error);
    }
  }

  /**
   * Save state to localStorage
   */
  private saveState() {
    try {
      localStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify(this.config));
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        history: this.history.slice(0, 500), // Keep last 500 events
        statistics: this.statistics,
      }));
    } catch (error) {
      // [REMOVED] console.warn('[HealthcareService] Failed to save state:', error);
    }
  }

  /**
   * Start the healthcare service
   * Subscribes to health-monitor for health state updates (NO independent polling)
   */
  start() {
    if (this.healthMonitorUnsubscribe) {
      // [REMOVED] console.log('[HealthcareService] Already running');
      return;
    }

    // [REMOVED] console.log('[HealthcareService] Starting healthcare service (subscribing to health-monitor)...');
    this.startTime = Date.now();
    this.addEvent('health-check', 'Healthcare service started');

    // Subscribe to health-monitor (Observer pattern)
    this.healthMonitorUnsubscribe = this.healthMonitor.subscribeToSystemHealth((state) => {
      this.processSystemHealthState(state);
    });

    // Start health-monitor if not already running
    if (!this.healthMonitor.isRunning()) {
      this.healthMonitor.start();
    }

    // Initial check
    this.performHealthCheck();

    this.notifyListeners();
  }

  /**
   * Stop the healthcare service
   */
  stop() {
    if (this.healthMonitorUnsubscribe) {
      this.healthMonitorUnsubscribe();
      this.healthMonitorUnsubscribe = null;
      this.addEvent('health-check', 'Healthcare service stopped');
      this.notifyListeners();
    }
  }

  /**
   * Process system health state updates from health-monitor (Observer pattern)
   * This is called whenever health-monitor detects a state change
   */
  private processSystemHealthState(state: SystemHealthState) {
    // [REMOVED] console.log('[HealthcareService] Processing health state update from monitor');

    // Map health-monitor state to healthcare diagnostics
    // Run diagnostics and auto-repair if issues detected
    if (state.overallStatus === 'unhealthy' || state.overallStatus === 'degraded') {
      // Trigger diagnostic check when system health degrades
      this.performHealthCheck().catch(error => {
        // [REMOVED] console.error('[HealthcareService] Health check failed:', error);
      });
    }
  }

  /**
   * Perform a comprehensive health check
   */
  async performHealthCheck(): Promise<SystemHealthStatus> {
    // [REMOVED] console.log('[HealthcareService] Performing health check...');
    this.statistics.totalChecks++;

    const components: ComponentHealthCheck[] = [];
    const activeIssues: HealthIssue[] = [];
    const pendingRepairs: RepairAction[] = [];

    // Run all monitors
    for (const monitor of this.monitors) {
      if (this.config.excludeComponents.includes(monitor.component)) {
        continue;
      }

      try {
        const result = await monitor.check();
        components.push(result);

        // Collect issues
        if (result.issues.length > 0) {
          result.issues.forEach(issue => {
            activeIssues.push(issue);
            this.statistics.issuesDetected++;

            // Add to pending repairs if auto-repair available
            if (issue.autoRepairAvailable && issue.repairAction) {
              pendingRepairs.push(issue.repairAction);
            }

            // Log issue event
            this.addEvent('issue-detected', issue.title, { issue });
          });
        }
      } catch (error) {
        // [REMOVED] console.error(`[HealthcareService] Monitor ${monitor.component} failed:`, error);
      }
    }

    // Detect missing features (only log new ones to prevent duplicate spam)
    let missingFeatures: Feature[] = [];
    try {
      missingFeatures = await featureDetector.getMissingFeatures();
      missingFeatures.forEach(feature => {
        // Only log if not already logged in this session
        if (!this.loggedMissingFeatures.has(feature.id)) {
          this.loggedMissingFeatures.add(feature.id);
          this.addEvent('feature-detected', `Missing feature: ${feature.name}`, { feature });
        }
      });

      // Clear logged features that are now installed
      const installedIds = new Set(missingFeatures.map(f => f.id));
      this.loggedMissingFeatures.forEach(id => {
        if (!installedIds.has(id)) {
          this.loggedMissingFeatures.delete(id);
        }
      });
    } catch (error) {
      // [REMOVED] console.error('[HealthcareService] Feature detection failed:', error);
    }

    // Calculate overall status
    const overall = this.calculateOverallStatus(components);

    // Update last healthy timestamp
    if (overall === 'healthy') {
      this.statistics.lastHealthyAt = Date.now();
    }

    // Create status object
    const status: SystemHealthStatus = {
      overall,
      timestamp: Date.now(),
      components,
      activeIssues,
      pendingRepairs,
      recentEvents: this.history.slice(0, 20),
      missingFeatures,
      statistics: { ...this.statistics, uptime: Date.now() - this.startTime },
    };

    this.lastStatus = status;

    // Auto-repair if enabled
    if (this.config.autoRepairEnabled && activeIssues.length > 0) {
      await this.performAutoRepair(activeIssues);
    }

    // Notify listeners
    this.notifyListeners();
    this.saveState();

    // Show notification if status changed to unhealthy AND there are actual issues
    // Don't spam notifications when there are no specific issues to report
    if ((overall === 'unhealthy' || overall === 'critical') && activeIssues.length > 0) {
      this.notify(
        `System ${overall}: ${activeIssues.length} issue(s) detected`,
        overall === 'critical' ? 'error' : 'warning'
      );
    }

    return status;
  }

  /**
   * Perform auto-repair for detected issues
   */
  private async performAutoRepair(issues: HealthIssue[]) {
    const repairableIssues = issues.filter(issue => {
      if (!issue.autoRepairAvailable || !issue.repairAction) return false;
      if (issue.repairAction.requiresConfirmation) return false;

      // Check repair attempt count
      const attempts = this.repairAttempts.get(issue.id) || 0;
      if (attempts >= this.config.maxRepairAttempts) {
        // [REMOVED] console.log(`[HealthcareService] Max repair attempts reached for ${issue.id}`);
        return false;
      }

      return true;
    });

    for (const issue of repairableIssues) {
      const attempts = (this.repairAttempts.get(issue.id) || 0) + 1;
      this.repairAttempts.set(issue.id, attempts);

      this.addEvent('repair-started', `Auto-repair: ${issue.title}`, { issue });
      this.statistics.repairsAttempted++;

      const result = await repairEngine.executeRepair(issue.repairAction!);

      if (result.status === 'completed') {
        this.statistics.repairsSuccessful++;
        this.statistics.issuesResolved++;
        this.repairAttempts.delete(issue.id); // Reset attempts on success
      }
    }
  }

  /**
   * Calculate overall system status
   */
  private calculateOverallStatus(components: ComponentHealthCheck[]): HealthStatus {
    if (components.some(c => c.status === 'critical')) {
      return 'critical';
    }
    if (components.some(c => c.status === 'unhealthy')) {
      return 'unhealthy';
    }
    if (components.some(c => c.status === 'degraded')) {
      return 'degraded';
    }
    if (components.every(c => c.status === 'healthy')) {
      return 'healthy';
    }
    return 'unknown';
  }

  /**
   * Add an event to history
   */
  private addEvent(
    type: HealthcareEventType,
    message: string,
    metadata?: Partial<HealthcareEvent>
  ) {
    const event: HealthcareEvent = {
      id: generateId(),
      type,
      timestamp: Date.now(),
      message,
      ...metadata,
    };

    this.history.unshift(event);

    // Keep history size manageable
    if (this.history.length > 1000) {
      this.history = this.history.slice(0, 1000);
    }

    // [REMOVED] console.log(`[HealthcareService] Event: ${type} - ${message}`);
  }

  /**
   * Show notification
   */
  private notify(message: string, level: 'info' | 'warning' | 'error' = 'info') {
    if (!this.config.notifications.enabled) return;

    if (this.config.notifications.channels.includes('toast')) {
      switch (level) {
        case 'error':
          toast.error(message);
          break;
        case 'warning':
          toast.warning(message);
          break;
        default:
          toast.info(message);
      }
    }

    if (this.config.notifications.channels.includes('console')) {
      // [REMOVED] console.log(`[Healthcare ${level.toUpperCase()}] ${message}`);
    }

    // Webhook notification
    if (this.config.notifications.channels.includes('webhook') && this.config.notifications.webhookUrl) {
      fetch(this.config.notifications.webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ level, message, timestamp: Date.now() }),
      }).catch(() => { /* ignore webhook errors */ });
    }
  }

  /**
   * Create initial statistics
   */
  private createInitialStatistics(): HealthStatistics {
    return {
      totalChecks: 0,
      issuesDetected: 0,
      issuesResolved: 0,
      repairsAttempted: 0,
      repairsSuccessful: 0,
      featuresInstalled: 0,
      uptime: 0,
    };
  }

  /**
   * Manual repair trigger
   */
  async triggerRepair(action: RepairAction): Promise<RepairResult> {
    this.addEvent('repair-started', action.description);
    this.statistics.repairsAttempted++;

    const result = await repairEngine.executeRepair(action);

    if (result.status === 'completed') {
      this.statistics.repairsSuccessful++;
    }

    this.notifyListeners();
    this.saveState();

    return result;
  }

  /**
   * Install a missing feature
   */
  async installFeature(featureId: string): Promise<boolean> {
    const feature = featureDetector.getFeature(featureId);
    if (feature) {
      this.addEvent('feature-detected', `Installing: ${feature.name}`, { feature });
    }

    const success = await featureDetector.installFeature(featureId);

    if (success) {
      this.statistics.featuresInstalled++;
      this.addEvent('feature-installed', `Installed: ${featureId}`);
    }

    this.notifyListeners();
    this.saveState();

    return success;
  }

  /**
   * Get current state
   */
  getState(): HealthcareState {
    return {
      isRunning: this.healthMonitorUnsubscribe !== null,
      lastCheck: this.lastStatus?.timestamp,
      nextCheck: this.healthMonitorUnsubscribe
        ? (this.lastStatus?.timestamp || Date.now()) + this.config.checkInterval
        : undefined,
      currentStatus: this.lastStatus || this.createEmptyStatus(),
      config: this.config,
      history: this.history,
    };
  }

  /**
   * Get current status
   */
  getStatus(): SystemHealthStatus | null {
    return this.lastStatus;
  }

  /**
   * Get configuration
   */
  getConfig(): HealthcareConfig {
    return { ...this.config };
  }

  /**
   * Update configuration
   */
  updateConfig(updates: Partial<HealthcareConfig>) {
    this.config = { ...this.config, ...updates };
    this.saveState();

    // Note: checkInterval changes don't require restart since we subscribe to health-monitor
    // The health-monitor has its own polling interval (30s)

    this.notifyListeners();
  }

  /**
   * Get event history
   */
  getHistory(): HealthcareEvent[] {
    return [...this.history];
  }

  /**
   * Clear history
   */
  clearHistory() {
    this.history = [];
    this.saveState();
    this.notifyListeners();
  }

  /**
   * Reset statistics
   */
  resetStatistics() {
    this.statistics = this.createInitialStatistics();
    this.saveState();
    this.notifyListeners();
  }

  /**
   * Subscribe to state changes
   */
  subscribe(listener: (state: HealthcareState) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /**
   * Notify all listeners
   */
  private notifyListeners() {
    const state = this.getState();
    this.listeners.forEach(listener => {
      try {
        listener(state);
      } catch (error) {
        // [REMOVED] console.error('[HealthcareService] Listener error:', error);
      }
    });
  }

  /**
   * Create empty status
   */
  private createEmptyStatus(): SystemHealthStatus {
    return {
      overall: 'unknown',
      timestamp: Date.now(),
      components: [],
      activeIssues: [],
      pendingRepairs: [],
      recentEvents: [],
      missingFeatures: [],
      statistics: this.createInitialStatistics(),
    };
  }

  /**
   * Force immediate health check
   */
  async forceCheck(): Promise<SystemHealthStatus> {
    return this.performHealthCheck();
  }

  /**
   * Check if service is running
   */
  isRunning(): boolean {
    return this.healthMonitorUnsubscribe !== null;
  }
}

/**
 * Singleton instance
 */
export const healthcareService = new HealthcareService();

// Auto-start on import (can be disabled via config)
if (typeof window !== 'undefined') {
  // Start after a short delay to allow app initialization
  setTimeout(() => {
    const config = healthcareService.getConfig();
    if (config.enabled) {
      healthcareService.start();
    }
  }, 3000);
}
