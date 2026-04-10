/**
import { Check, Monitor } from 'lucide-react';

 * Memory Watchdog - Monitor and manage memory usage
 * Tracks memory consumption and triggers alerts/GC when needed
 */

export interface MemoryMetrics {
  used: number;
  total: number;
  percentage: number;
  timestamp: number;
}

export interface MemoryThresholds {
  warning: number; // 70%
  critical: number; // 85%
  emergency: number; // 95%
}

export type MemoryAlertLevel = 'normal' | 'warning' | 'critical' | 'emergency';

export interface MemoryAlert {
  level: MemoryAlertLevel;
  metrics: MemoryMetrics;
  message: string;
  timestamp: number;
}

type MemoryAlertCallback = (alert: MemoryAlert) => void;

export class MemoryWatchdog {
  private static instance: MemoryWatchdog;
  private listeners: Set<MemoryAlertCallback> = new Set();
  private intervalId: number | null = null;
  private checkInterval: number = 5000; // Check every 5 seconds
  private lastMetrics: MemoryMetrics | null = null;
  private currentLevel: MemoryAlertLevel = 'normal';

  private thresholds: MemoryThresholds = {
    warning: 0.70,
    critical: 0.85,
    emergency: 0.95,
  };

  private constructor() {}

  static getInstance(): MemoryWatchdog {
    if (!MemoryWatchdog.instance) {
      MemoryWatchdog.instance = new MemoryWatchdog();
    }
    return MemoryWatchdog.instance;
  }

  /**
   * Start monitoring memory usage
   */
  start(): void {
    if (this.intervalId !== null) {
      return; // Already running
    }

    this.check(); // Initial check
    this.intervalId = window.setInterval(() => {
      this.check();
    }, this.checkInterval);

    // [REMOVED] console.log('[MemoryWatchdog] Started monitoring');
  }

  /**
   * Stop monitoring
   */
  stop(): void {
    if (this.intervalId !== null) {
      window.clearInterval(this.intervalId);
      this.intervalId = null;
      // [REMOVED] console.log('[MemoryWatchdog] Stopped monitoring');
    }
  }

  /**
   * Get current memory metrics
   */
  getMetrics(): MemoryMetrics {
    // Use performance.memory API if available (Chrome/Edge)
    if ('memory' in performance && (performance as any).memory) {
      const mem = (performance as any).memory;
      const used = mem.usedJSHeapSize;
      const total = mem.jsHeapSizeLimit;
      const percentage = total > 0 ? used / total : 0;

      return {
        used,
        total,
        percentage,
        timestamp: Date.now(),
      };
    }

    // Fallback: Estimate based on performance observations
    // This is a rough estimate for browsers without performance.memory
    const estimatedTotal = 2 * 1024 * 1024 * 1024; // Assume 2GB limit
    const estimatedUsed = this.estimateMemoryUsage();

    return {
      used: estimatedUsed,
      total: estimatedTotal,
      percentage: estimatedUsed / estimatedTotal,
      timestamp: Date.now(),
    };
  }

  /**
   * Estimate memory usage based on heuristics
   */
  private estimateMemoryUsage(): number {
    // Count DOM nodes, localStorage, etc. as rough estimate
    let estimate = 0;

    // DOM nodes (rough: 1KB per node)
    estimate += document.getElementsByTagName('*').length * 1024;

    // localStorage
    try {
      let localStorageSize = 0;
      for (const key in localStorage) {
        // eslint-disable-next-line no-prototype-builtins
        if (localStorage.hasOwnProperty(key)) {
          localStorageSize += localStorage[key].length + key.length;
        }
      }
      estimate += localStorageSize * 2; // UTF-16
    } catch (e) {
      // Ignore localStorage errors
    }

    // Base overhead
    estimate += 50 * 1024 * 1024; // 50MB base

    return estimate;
  }

  /**
   * Check current memory status and trigger alerts
   */
  private check(): void {
    const metrics = this.getMetrics();
    this.lastMetrics = metrics;

    const newLevel = this.determineAlertLevel(metrics.percentage);

    // Only alert if level changed or is above normal
    if (newLevel !== this.currentLevel || newLevel !== 'normal') {
      this.currentLevel = newLevel;

      if (newLevel !== 'normal') {
        const alert: MemoryAlert = {
          level: newLevel,
          metrics,
          message: this.getAlertMessage(newLevel, metrics),
          timestamp: Date.now(),
        };

        this.notifyListeners(alert);

        // Trigger garbage collection for critical/emergency levels
        if (newLevel === 'critical' || newLevel === 'emergency') {
          this.suggestGarbageCollection();
        }
      }
    }
  }

  /**
   * Determine alert level based on memory percentage
   */
  private determineAlertLevel(percentage: number): MemoryAlertLevel {
    if (percentage >= this.thresholds.emergency) {
      return 'emergency';
    } else if (percentage >= this.thresholds.critical) {
      return 'critical';
    } else if (percentage >= this.thresholds.warning) {
      return 'warning';
    }
    return 'normal';
  }

  /**
   * Generate alert message
   */
  private getAlertMessage(level: MemoryAlertLevel, metrics: MemoryMetrics): string {
    const usedMB = (metrics.used / (1024 * 1024)).toFixed(1);
    const totalMB = (metrics.total / (1024 * 1024)).toFixed(1);
    const percent = (metrics.percentage * 100).toFixed(1);

    switch (level) {
      case 'warning':
        return `Memory usage at ${percent}% (${usedMB}MB / ${totalMB}MB). Consider closing unused tabs.`;
      case 'critical':
        return `CRITICAL: Memory usage at ${percent}% (${usedMB}MB / ${totalMB}MB). Performance may degrade.`;
      case 'emergency':
        return `EMERGENCY: Memory usage at ${percent}% (${usedMB}MB / ${totalMB}MB). System may crash!`;
      default:
        return `Memory usage: ${percent}% (${usedMB}MB / ${totalMB}MB)`;
    }
  }

  /**
   * Suggest garbage collection (browser-dependent)
   */
  private suggestGarbageCollection(): void {
    // Force GC if available (only in some environments)
    if (typeof (global as any).gc === 'function') {
      // [REMOVED] console.log('[MemoryWatchdog] Triggering garbage collection');
      (global as any).gc();
    } else {
      // Suggest GC by creating memory pressure
      // [REMOVED] console.log('[MemoryWatchdog] Suggesting garbage collection');
      // Clear any large caches, temporary data structures
      this.notifyListeners({
        level: 'critical',
        metrics: this.lastMetrics!,
        message: 'Request to clear caches and free memory',
        timestamp: Date.now(),
      });
    }
  }

  /**
   * Subscribe to memory alerts
   */
  subscribe(callback: MemoryAlertCallback): () => void {
    this.listeners.add(callback);
    return () => {
      this.listeners.delete(callback);
    };
  }

  /**
   * Notify all listeners
   */
  private notifyListeners(alert: MemoryAlert): void {
    this.listeners.forEach(listener => {
      try {
        listener(alert);
      } catch (error) {
        // [REMOVED] console.error('[MemoryWatchdog] Error in listener:', error);
      }
    });
  }

  /**
   * Get last recorded metrics
   */
  getLastMetrics(): MemoryMetrics | null {
    return this.lastMetrics;
  }

  /**
   * Get current alert level
   */
  getCurrentLevel(): MemoryAlertLevel {
    return this.currentLevel;
  }

  /**
   * Update thresholds
   */
  setThresholds(thresholds: Partial<MemoryThresholds>): void {
    this.thresholds = { ...this.thresholds, ...thresholds };
  }

  /**
   * Update check interval
   */
  setCheckInterval(interval: number): void {
    this.checkInterval = interval;
    if (this.intervalId !== null) {
      this.stop();
      this.start();
    }
  }

  /**
   * Force a memory check now
   */
  forceCheck(): MemoryMetrics {
    this.check();
    return this.getMetrics();
  }
}

// Export singleton instance
export const memoryWatchdog = MemoryWatchdog.getInstance();
