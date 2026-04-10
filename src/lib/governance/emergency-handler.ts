/**
import { Check, Monitor } from 'lucide-react';

 * Emergency Handler - Handle critical resource exhaustion
 * Force kill runaway processes, emergency cleanup, recovery
 */

export interface EmergencyState {
  isEmergency: boolean;
  level: 'normal' | 'warning' | 'critical' | 'emergency';
  reason: string;
  triggeredAt?: number;
  actions: EmergencyAction[];
}

export interface EmergencyAction {
  id: string;
  name: string;
  executed: boolean;
  executedAt?: number;
  success?: boolean;
  error?: string;
}

export interface EmergencyConfig {
  enabled: boolean;
  autoRecovery: boolean;
  memoryThreshold: number; // 0-1, e.g., 0.95 for 95%
  maxRecoveryAttempts: number;
  recoveryDelayMs: number;
  notifyOnEmergency: boolean;
}

type EmergencyCallback = (state: EmergencyState) => void;
type RecoveryCallback = () => Promise<void>;

export class EmergencyHandler {
  private static instance: EmergencyHandler;
  private state: EmergencyState = {
    isEmergency: false,
    level: 'normal',
    reason: '',
    actions: [],
  };

  private config: EmergencyConfig = {
    enabled: true,
    autoRecovery: true,
    memoryThreshold: 0.95,
    maxRecoveryAttempts: 3,
    recoveryDelayMs: 2000,
    notifyOnEmergency: true,
  };

  private callbacks: Set<EmergencyCallback> = new Set();
  private recoveryCallbacks: Set<RecoveryCallback> = new Set();
  private recoveryAttempts = 0;
  private runawayProcesses: Set<string> = new Set();

  private constructor() {
    this.setupMonitoring();
  }

  static getInstance(): EmergencyHandler {
    if (!EmergencyHandler.instance) {
      EmergencyHandler.instance = new EmergencyHandler();
    }
    return EmergencyHandler.instance;
  }

  /**
   * Setup monitoring for emergency conditions
   */
  private setupMonitoring(): void {
    // Monitor memory every 2 seconds
    setInterval(() => {
      this.checkMemoryConditions();
    }, 2000);

    // Monitor for unresponsive operations
    setInterval(() => {
      this.checkRunawayProcesses();
    }, 5000);

    // Listen for browser events
    window.addEventListener('error', (event) => {
      this.handleGlobalError(event.error);
    });

    window.addEventListener('unhandledrejection', (event) => {
      this.handleGlobalError(event.reason);
    });
  }

  /**
   * Check memory conditions
   */
  private checkMemoryConditions(): void {
    if (!this.config.enabled) return;

    const memoryPressure = this.getMemoryPressure();

    if (memoryPressure >= this.config.memoryThreshold) {
      this.triggerEmergency('critical', `Memory usage at ${(memoryPressure * 100).toFixed(1)}%`);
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
    return 0;
  }

  /**
   * Check for runaway processes
   */
  private checkRunawayProcesses(): void {
    // This is a placeholder - in a real implementation, you would track
    // long-running operations and kill them if they exceed thresholds
    if (this.runawayProcesses.size > 0) {
      // [REMOVED] console.warn(`[EmergencyHandler] ${this.runawayProcesses.size} runaway processes detected`);
    }
  }

  /**
   * Handle global errors
   */
  private handleGlobalError(error: any): void {
    // Check if error indicates critical condition
    const errorMessage = error?.message || String(error);

    if (
      errorMessage.includes('out of memory') ||
      errorMessage.includes('memory') && errorMessage.includes('exceeded')
    ) {
      this.triggerEmergency('emergency', `Critical error: ${errorMessage}`);
    }
  }

  /**
   * Trigger emergency state
   */
  triggerEmergency(level: 'warning' | 'critical' | 'emergency', reason: string): void {
    // [REMOVED] console.error(`[EmergencyHandler] EMERGENCY TRIGGERED (${level}): ${reason}`);

    this.state = {
      isEmergency: true,
      level,
      reason,
      triggeredAt: Date.now(),
      actions: [],
    };

    // Execute emergency procedures
    this.executeEmergencyProcedures(level);

    // Notify callbacks
    this.notifyCallbacks();

    // Attempt auto-recovery if enabled
    if (this.config.autoRecovery) {
      this.attemptRecovery();
    }
  }

  /**
   * Execute emergency procedures based on level
   */
  private async executeEmergencyProcedures(level: 'warning' | 'critical' | 'emergency'): Promise<void> {
    const actions: EmergencyAction[] = [];

    // Always: Clear caches
    actions.push(this.executeAction('clear-caches', 'Clear browser caches', async () => {
      await this.clearCaches();
    }));

    if (level === 'critical' || level === 'emergency') {
      // Kill low priority tasks
      actions.push(this.executeAction('kill-low-priority', 'Kill low priority tasks', async () => {
        await this.killLowPriorityTasks();
      }));

      // Clear large data structures
      actions.push(this.executeAction('clear-data', 'Clear large data structures', async () => {
        await this.clearLargeDataStructures();
      }));
    }

    if (level === 'emergency') {
      // Force garbage collection
      actions.push(this.executeAction('force-gc', 'Force garbage collection', async () => {
        await this.forceGarbageCollection();
      }));

      // Kill all runaway processes
      actions.push(this.executeAction('kill-runaway', 'Kill runaway processes', async () => {
        await this.killRunawayProcesses();
      }));

      // Emergency memory release
      actions.push(this.executeAction('emergency-memory', 'Emergency memory release', async () => {
        await this.emergencyMemoryRelease();
      }));
    }

    this.state.actions = actions;
  }

  /**
   * Execute a single emergency action
   */
  private executeAction(id: string, name: string, action: () => Promise<void>): EmergencyAction {
    const emergencyAction: EmergencyAction = {
      id,
      name,
      executed: false,
    };

    try {
      action().then(() => {
        emergencyAction.executed = true;
        emergencyAction.executedAt = Date.now();
        emergencyAction.success = true;
        // [REMOVED] console.log(`[EmergencyHandler] Action completed: ${name}`);
      }).catch(error => {
        emergencyAction.executed = true;
        emergencyAction.executedAt = Date.now();
        emergencyAction.success = false;
        emergencyAction.error = String(error);
        // [REMOVED] console.error(`[EmergencyHandler] Action failed: ${name}`, error);
      });
    } catch (error) {
      emergencyAction.executed = true;
      emergencyAction.executedAt = Date.now();
      emergencyAction.success = false;
      emergencyAction.error = String(error);
      // [REMOVED] console.error(`[EmergencyHandler] Action failed immediately: ${name}`, error);
    }

    return emergencyAction;
  }

  /**
   * Clear browser caches
   */
  private async clearCaches(): Promise<void> {
    // Clear localStorage
    try {
      const keysToKeep = ['auth-token', 'user-preferences']; // Keep critical data
      const allKeys = Object.keys(localStorage);
      allKeys.forEach(key => {
        if (!keysToKeep.includes(key)) {
          localStorage.removeItem(key);
        }
      });
    } catch (e) {
      // [REMOVED] console.error('Failed to clear localStorage:', e);
    }

    // Clear sessionStorage
    try {
      sessionStorage.clear();
    } catch (e) {
      // [REMOVED] console.error('Failed to clear sessionStorage:', e);
    }

    // Clear Cache API if available
    if ('caches' in window) {
      try {
        const cacheNames = await caches.keys();
        await Promise.all(cacheNames.map(name => caches.delete(name)));
      } catch (e) {
        // [REMOVED] console.error('Failed to clear Cache API:', e);
      }
    }
  }

  /**
   * Kill low priority tasks
   */
  private async killLowPriorityTasks(): Promise<void> {
    // This would integrate with TaskPrioritizer
    // For now, just log
    // [REMOVED] console.log('[EmergencyHandler] Killing low priority tasks');

    // In real implementation:
    // const prioritizer = TaskPrioritizer.getInstance();
    // prioritizer.cancelTasksByPriority(TaskPriority.P3_LOW, TaskPriority.P4_OPTIONAL);
  }

  /**
   * Clear large data structures
   */
  private async clearLargeDataStructures(): Promise<void> {
    // Clear any large arrays, maps, or objects in global scope
    // [REMOVED] console.log('[EmergencyHandler] Clearing large data structures');

    // This is application-specific - would need to be customized
    // Example: clear image caches, data caches, etc.
  }

  /**
   * Force garbage collection
   */
  private async forceGarbageCollection(): Promise<void> {
    // [REMOVED] console.log('[EmergencyHandler] Forcing garbage collection');

    if (typeof (global as any).gc === 'function') {
      (global as any).gc();
    } else {
      // Create memory pressure to encourage GC
      const temp = new Array(1000000).fill(0);
      temp.length = 0;
    }
  }

  /**
   * Kill runaway processes
   */
  private async killRunawayProcesses(): Promise<void> {
    // [REMOVED] console.log('[EmergencyHandler] Killing runaway processes');

    for (const processId of this.runawayProcesses) {
      // [REMOVED] console.log(`[EmergencyHandler] Killing process: ${processId}`);
      // Implementation depends on how processes are tracked
    }

    this.runawayProcesses.clear();
  }

  /**
   * Emergency memory release
   */
  private async emergencyMemoryRelease(): Promise<void> {
    // [REMOVED] console.log('[EmergencyHandler] Emergency memory release');

    // Reload critical parts of the app
    // This is a last resort - may cause data loss
    // Would typically show a warning to the user first
  }

  /**
   * Attempt recovery from emergency state
   */
  private async attemptRecovery(): Promise<void> {
    if (this.recoveryAttempts >= this.config.maxRecoveryAttempts) {
      // [REMOVED] console.error('[EmergencyHandler] Max recovery attempts reached');
      return;
    }

    this.recoveryAttempts++;
    // [REMOVED] console.log(`[EmergencyHandler] Recovery attempt ${this.recoveryAttempts}/${this.config.maxRecoveryAttempts}`);

    // Wait before attempting recovery
    await new Promise(resolve => setTimeout(resolve, this.config.recoveryDelayMs));

    // Execute recovery callbacks
    for (const callback of this.recoveryCallbacks) {
      try {
        await callback();
      } catch (error) {
        // [REMOVED] console.error('[EmergencyHandler] Recovery callback failed:', error);
      }
    }

    // Check if recovery was successful
    const memoryPressure = this.getMemoryPressure();
    if (memoryPressure < this.config.memoryThreshold * 0.9) {
      this.clearEmergency();
    } else if (this.recoveryAttempts < this.config.maxRecoveryAttempts) {
      // Try again
      setTimeout(() => this.attemptRecovery(), this.config.recoveryDelayMs);
    }
  }

  /**
   * Clear emergency state
   */
  clearEmergency(): void {
    // [REMOVED] console.log('[EmergencyHandler] Emergency cleared');

    this.state = {
      isEmergency: false,
      level: 'normal',
      reason: '',
      actions: [],
    };

    this.recoveryAttempts = 0;
    this.notifyCallbacks();
  }

  /**
   * Register a runaway process
   */
  registerRunawayProcess(processId: string): void {
    this.runawayProcesses.add(processId);
    // [REMOVED] console.warn(`[EmergencyHandler] Registered runaway process: ${processId}`);

    if (this.runawayProcesses.size >= 3) {
      this.triggerEmergency('critical', `${this.runawayProcesses.size} runaway processes detected`);
    }
  }

  /**
   * Unregister a runaway process
   */
  unregisterRunawayProcess(processId: string): void {
    this.runawayProcesses.delete(processId);
  }

  /**
   * Get current emergency state
   */
  getState(): EmergencyState {
    return { ...this.state };
  }

  /**
   * Subscribe to emergency events
   */
  subscribe(callback: EmergencyCallback): () => void {
    this.callbacks.add(callback);
    return () => {
      this.callbacks.delete(callback);
    };
  }

  /**
   * Subscribe to recovery events
   */
  onRecovery(callback: RecoveryCallback): () => void {
    this.recoveryCallbacks.add(callback);
    return () => {
      this.recoveryCallbacks.delete(callback);
    };
  }

  /**
   * Notify all callbacks
   */
  private notifyCallbacks(): void {
    this.callbacks.forEach(callback => {
      try {
        callback(this.state);
      } catch (error) {
        // [REMOVED] console.error('[EmergencyHandler] Error in callback:', error);
      }
    });
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<EmergencyConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Get configuration
   */
  getConfig(): EmergencyConfig {
    return { ...this.config };
  }

  /**
   * Manual emergency trigger
   */
  manualTrigger(reason: string): void {
    this.triggerEmergency('emergency', `Manual trigger: ${reason}`);
  }

  /**
   * Reset handler state
   */
  reset(): void {
    this.clearEmergency();
    this.runawayProcesses.clear();
    this.recoveryAttempts = 0;
    // [REMOVED] console.log('[EmergencyHandler] Handler reset');
  }
}

// Export singleton instance
export const emergencyHandler = EmergencyHandler.getInstance();
