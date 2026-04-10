/**
import { Check } from 'lucide-react';

 * Graceful Degradation - Disable features under pressure
 * Manages feature availability based on system load
 */

export enum FeaturePriority {
  CRITICAL = 0, // Never disable (core UI, auth)
  HIGH = 1, // Disable only in emergency (editing, saving)
  MEDIUM = 2, // Disable under pressure (real-time updates, animations)
  LOW = 3, // Disable early (background sync, analytics)
  OPTIONAL = 4, // Disable first (tooltips, fancy effects)
}

export interface Feature {
  id: string;
  name: string;
  priority: FeaturePriority;
  enabled: boolean;
  disabledAt?: number;
  disableReason?: string;
  onDisable?: () => void;
  onEnable?: () => void;
}

export interface DegradationState {
  level: 'none' | 'light' | 'moderate' | 'heavy' | 'emergency';
  disabledFeatures: string[];
  activeFeatures: string[];
  reason: string;
  timestamp: number;
}

export interface DegradationConfig {
  enabled: boolean;
  autoRecover: boolean;
  memoryThresholds: {
    light: number; // 0.70
    moderate: number; // 0.80
    heavy: number; // 0.85
    emergency: number; // 0.95
  };
  recoveryThreshold: number; // 0.60 - recover when memory drops below this
}

type DegradationCallback = (state: DegradationState) => void;

export class GracefulDegradation {
  private static instance: GracefulDegradation;
  private features: Map<string, Feature> = new Map();
  private callbacks: Set<DegradationCallback> = new Set();
  private currentLevel: DegradationState['level'] = 'none';
  private monitoringInterval: number | null = null;

  private config: DegradationConfig = {
    enabled: true,
    autoRecover: true,
    memoryThresholds: {
      light: 0.70,
      moderate: 0.80,
      heavy: 0.85,
      emergency: 0.95,
    },
    recoveryThreshold: 0.60,
  };

  private constructor() {
    this.registerDefaultFeatures();
    this.startMonitoring();
  }

  static getInstance(): GracefulDegradation {
    if (!GracefulDegradation.instance) {
      GracefulDegradation.instance = new GracefulDegradation();
    }
    return GracefulDegradation.instance;
  }

  /**
   * Register default features
   */
  private registerDefaultFeatures(): void {
    // Critical features (never disable)
    this.registerFeature({
      id: 'core-ui',
      name: 'Core UI',
      priority: FeaturePriority.CRITICAL,
      enabled: true,
    });

    this.registerFeature({
      id: 'auth',
      name: 'Authentication',
      priority: FeaturePriority.CRITICAL,
      enabled: true,
    });

    // High priority features
    this.registerFeature({
      id: 'editing',
      name: 'Content Editing',
      priority: FeaturePriority.HIGH,
      enabled: true,
    });

    this.registerFeature({
      id: 'save',
      name: 'Save Operations',
      priority: FeaturePriority.HIGH,
      enabled: true,
    });

    // Medium priority features
    this.registerFeature({
      id: 'realtime-updates',
      name: 'Real-time Updates',
      priority: FeaturePriority.MEDIUM,
      enabled: true,
    });

    this.registerFeature({
      id: 'animations',
      name: 'UI Animations',
      priority: FeaturePriority.MEDIUM,
      enabled: true,
    });

    this.registerFeature({
      id: 'syntax-highlighting',
      name: 'Syntax Highlighting',
      priority: FeaturePriority.MEDIUM,
      enabled: true,
    });

    // Low priority features
    this.registerFeature({
      id: 'background-sync',
      name: 'Background Sync',
      priority: FeaturePriority.LOW,
      enabled: true,
    });

    this.registerFeature({
      id: 'analytics',
      name: 'Analytics',
      priority: FeaturePriority.LOW,
      enabled: true,
    });

    this.registerFeature({
      id: 'auto-save',
      name: 'Auto-save',
      priority: FeaturePriority.LOW,
      enabled: true,
    });

    // Optional features
    this.registerFeature({
      id: 'tooltips',
      name: 'Tooltips',
      priority: FeaturePriority.OPTIONAL,
      enabled: true,
    });

    this.registerFeature({
      id: 'fancy-effects',
      name: 'Visual Effects',
      priority: FeaturePriority.OPTIONAL,
      enabled: true,
    });

    this.registerFeature({
      id: 'preview-thumbnails',
      name: 'Preview Thumbnails',
      priority: FeaturePriority.OPTIONAL,
      enabled: true,
    });
  }

  /**
   * Register a feature
   */
  registerFeature(feature: Omit<Feature, 'enabled'> & { enabled?: boolean }): void {
    const fullFeature: Feature = {
      ...feature,
      enabled: feature.enabled !== undefined ? feature.enabled : true,
    };

    this.features.set(feature.id, fullFeature);
    // [REMOVED] console.log(`[GracefulDegradation] Registered feature: ${feature.name} (P${feature.priority})`);
  }

  /**
   * Start monitoring system resources
   */
  private startMonitoring(): void {
    if (this.monitoringInterval !== null) {
      return;
    }

    this.monitoringInterval = window.setInterval(() => {
      this.checkSystemLoad();
    }, 3000); // Check every 3 seconds

    // [REMOVED] console.log('[GracefulDegradation] Started monitoring');
  }

  /**
   * Stop monitoring
   */
  stopMonitoring(): void {
    if (this.monitoringInterval !== null) {
      window.clearInterval(this.monitoringInterval);
      this.monitoringInterval = null;
      // [REMOVED] console.log('[GracefulDegradation] Stopped monitoring');
    }
  }

  /**
   * Check system load and adjust degradation level
   */
  private checkSystemLoad(): void {
    if (!this.config.enabled) {
      return;
    }

    const memoryPressure = this.getMemoryPressure();
    const newLevel = this.determineDegradationLevel(memoryPressure);

    if (newLevel !== this.currentLevel) {
      // [REMOVED] console.log(`[GracefulDegradation] Degradation level changed: ${this.currentLevel} -> ${newLevel}`);
      this.applyDegradationLevel(newLevel, memoryPressure);
    }

    // Auto-recovery
    if (this.config.autoRecover && memoryPressure < this.config.recoveryThreshold && this.currentLevel !== 'none') {
      // [REMOVED] console.log('[GracefulDegradation] System recovered, restoring features');
      this.recoverFeatures();
    }
  }

  /**
   * Get memory pressure (0-1)
   */
  private getMemoryPressure(): number {
    if ('memory' in performance && (performance as any).memory) {
      const mem = (performance as any).memory;
      return mem.usedJSHeapSize / mem.jsHeapSizeLimit;
    }
    return 0.5; // Default assumption
  }

  /**
   * Determine degradation level based on memory pressure
   */
  private determineDegradationLevel(memoryPressure: number): DegradationState['level'] {
    if (memoryPressure >= this.config.memoryThresholds.emergency) {
      return 'emergency';
    } else if (memoryPressure >= this.config.memoryThresholds.heavy) {
      return 'heavy';
    } else if (memoryPressure >= this.config.memoryThresholds.moderate) {
      return 'moderate';
    } else if (memoryPressure >= this.config.memoryThresholds.light) {
      return 'light';
    }
    return 'none';
  }

  /**
   * Apply degradation level
   */
  private applyDegradationLevel(level: DegradationState['level'], memoryPressure: number): void {
    const previousLevel = this.currentLevel;
    this.currentLevel = level;

    const prioritiesToDisable = this.getPrioritiesToDisable(level);
    const reason = `Memory pressure at ${(memoryPressure * 100).toFixed(1)}%`;

    // Disable features based on priority
    for (const [featureId, feature] of this.features.entries()) {
      if (prioritiesToDisable.includes(feature.priority) && feature.enabled) {
        this.disableFeature(featureId, reason);
      }
    }

    // If degradation level decreased, enable some features
    if (this.getLevelSeverity(level) < this.getLevelSeverity(previousLevel)) {
      this.enableFeaturesByLevel(level);
    }

    this.notifyCallbacks(reason);
  }

  /**
   * Get priorities to disable for a given level
   */
  private getPrioritiesToDisable(level: DegradationState['level']): FeaturePriority[] {
    switch (level) {
      case 'light':
        return [FeaturePriority.OPTIONAL];
      case 'moderate':
        return [FeaturePriority.OPTIONAL, FeaturePriority.LOW];
      case 'heavy':
        return [FeaturePriority.OPTIONAL, FeaturePriority.LOW, FeaturePriority.MEDIUM];
      case 'emergency':
        return [FeaturePriority.OPTIONAL, FeaturePriority.LOW, FeaturePriority.MEDIUM, FeaturePriority.HIGH];
      default:
        return [];
    }
  }

  /**
   * Get numeric severity of degradation level
   */
  private getLevelSeverity(level: DegradationState['level']): number {
    const levels = { none: 0, light: 1, moderate: 2, heavy: 3, emergency: 4 };
    return levels[level];
  }

  /**
   * Enable features appropriate for current level
   */
  private enableFeaturesByLevel(level: DegradationState['level']): void {
    const prioritiesToDisable = this.getPrioritiesToDisable(level);

    for (const [featureId, feature] of this.features.entries()) {
      if (!prioritiesToDisable.includes(feature.priority) && !feature.enabled) {
        this.enableFeature(featureId);
      }
    }
  }

  /**
   * Disable a feature
   */
  disableFeature(featureId: string, reason?: string): boolean {
    const feature = this.features.get(featureId);
    if (!feature) {
      // [REMOVED] console.warn(`[GracefulDegradation] Feature not found: ${featureId}`);
      return false;
    }

    if (!feature.enabled) {
      return false; // Already disabled
    }

    // Don't disable critical features
    if (feature.priority === FeaturePriority.CRITICAL) {
      // [REMOVED] console.warn(`[GracefulDegradation] Cannot disable critical feature: ${feature.name}`);
      return false;
    }

    feature.enabled = false;
    feature.disabledAt = Date.now();
    feature.disableReason = reason || 'System under pressure';

    if (feature.onDisable) {
      try {
        feature.onDisable();
      } catch (error) {
        // [REMOVED] console.error(`[GracefulDegradation] Error disabling feature ${featureId}:`, error);
      }
    }

    // [REMOVED] console.log(`[GracefulDegradation] Disabled feature: ${feature.name}`);
    return true;
  }

  /**
   * Enable a feature
   */
  enableFeature(featureId: string): boolean {
    const feature = this.features.get(featureId);
    if (!feature) {
      // [REMOVED] console.warn(`[GracefulDegradation] Feature not found: ${featureId}`);
      return false;
    }

    if (feature.enabled) {
      return false; // Already enabled
    }

    feature.enabled = true;
    feature.disabledAt = undefined;
    feature.disableReason = undefined;

    if (feature.onEnable) {
      try {
        feature.onEnable();
      } catch (error) {
        // [REMOVED] console.error(`[GracefulDegradation] Error enabling feature ${featureId}:`, error);
      }
    }

    // [REMOVED] console.log(`[GracefulDegradation] Enabled feature: ${feature.name}`);
    return true;
  }

  /**
   * Recover all features
   */
  recoverFeatures(): void {
    this.currentLevel = 'none';

    for (const [featureId, feature] of this.features.entries()) {
      if (!feature.enabled) {
        this.enableFeature(featureId);
      }
    }

    this.notifyCallbacks('System recovered');
  }

  /**
   * Check if a feature is enabled
   */
  isFeatureEnabled(featureId: string): boolean {
    const feature = this.features.get(featureId);
    return feature ? feature.enabled : false;
  }

  /**
   * Get feature status
   */
  getFeature(featureId: string): Feature | undefined {
    return this.features.get(featureId);
  }

  /**
   * Get all features
   */
  getAllFeatures(): Feature[] {
    return Array.from(this.features.values());
  }

  /**
   * Get current degradation state
   */
  getState(): DegradationState {
    const disabledFeatures = Array.from(this.features.values())
      .filter(f => !f.enabled)
      .map(f => f.id);

    const activeFeatures = Array.from(this.features.values())
      .filter(f => f.enabled)
      .map(f => f.id);

    return {
      level: this.currentLevel,
      disabledFeatures,
      activeFeatures,
      reason: this.currentLevel !== 'none' ? 'System under pressure' : 'Normal operation',
      timestamp: Date.now(),
    };
  }

  /**
   * Subscribe to degradation events
   */
  subscribe(callback: DegradationCallback): () => void {
    this.callbacks.add(callback);
    return () => {
      this.callbacks.delete(callback);
    };
  }

  /**
   * Notify all callbacks
   */
  private notifyCallbacks(reason: string): void {
    const state = this.getState();
    state.reason = reason;

    this.callbacks.forEach(callback => {
      try {
        callback(state);
      } catch (error) {
        // [REMOVED] console.error('[GracefulDegradation] Error in callback:', error);
      }
    });
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<DegradationConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Get configuration
   */
  getConfig(): DegradationConfig {
    return { ...this.config };
  }

  /**
   * Force degradation level (for testing)
   */
  forceDegradationLevel(level: DegradationState['level']): void {
    // [REMOVED] console.log(`[GracefulDegradation] Forcing degradation level: ${level}`);
    this.applyDegradationLevel(level, 0);
  }

  /**
   * Reset to normal state
   */
  reset(): void {
    this.recoverFeatures();
    // [REMOVED] console.log('[GracefulDegradation] Reset to normal state');
  }
}

// Export singleton instance
export const gracefulDegradation = GracefulDegradation.getInstance();
