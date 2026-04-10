import { vibeLogger } from '../logger';
/**
 * Vibe Performance Monitor
 *
 * Instruments critical paths in the visual editing pipeline:
 * - Style sync latency (PropertyPanel → code write → HMR)
 * - AST parse/generate time
 * - Element selection round-trip
 * - Batch transaction overhead
 *
 * Part of Phase 2: Advanced Visual Editing (Sub-Phase 2.6)
 */

// ─── Types ────────────────────────────────────────────────────

export interface PerfEntry {
  name: string;
  startTime: number;
  duration: number;
  metadata?: Record<string, unknown>;
}

export interface PerfSummary {
  totalEntries: number;
  avgDuration: number;
  p50: number;
  p95: number;
  p99: number;
  maxDuration: number;
  minDuration: number;
}

type PerfCallback = (entry: PerfEntry) => void;

// ─── Constants ────────────────────────────────────────────────

const MAX_ENTRIES = 500;
const SLOW_THRESHOLD_MS = 100;

// ─── Perf Monitor ─────────────────────────────────────────────

class VibePerfMonitor {
  private entries: Map<string, PerfEntry[]> = new Map();
  private activeTimers: Map<string, number> = new Map();
  private listeners: PerfCallback[] = [];
  private enabled = true;

  /** Start a named timer. Returns a stop function. */
  start(name: string, metadata?: Record<string, unknown>): () => PerfEntry {
    if (!this.enabled) return () => ({ name, startTime: 0, duration: 0 });

    const startTime = performance.now();
    const timerId = `${name}_${startTime}`;
    this.activeTimers.set(timerId, startTime);

    return () => {
      const duration = performance.now() - startTime;
      this.activeTimers.delete(timerId);

      const entry: PerfEntry = { name, startTime, duration, metadata };
      this.record(entry);

      if (duration > SLOW_THRESHOLD_MS) {
        vibeLogger.warn(`[VibePerfMonitor] Slow operation: ${name} took ${duration.toFixed(1)}ms`, metadata);
      }

      return entry;
    };
  }

  /** Record a completed perf entry. */
  record(entry: PerfEntry): void {
    if (!this.enabled) return;

    const bucket = this.entries.get(entry.name) || [];
    bucket.push(entry);

    // Evict old entries
    if (bucket.length > MAX_ENTRIES) {
      bucket.splice(0, bucket.length - MAX_ENTRIES);
    }

    this.entries.set(entry.name, bucket);
    this.listeners.forEach(cb => cb(entry));
  }

  /** Measure an async function. */
  async measure<T>(name: string, fn: () => Promise<T>, metadata?: Record<string, unknown>): Promise<T> {
    const stop = this.start(name, metadata);
    try {
      return await fn();
    } finally {
      stop();
    }
  }

  /** Measure a sync function. */
  measureSync<T>(name: string, fn: () => T, metadata?: Record<string, unknown>): T {
    const stop = this.start(name, metadata);
    try {
      return fn();
    } finally {
      stop();
    }
  }

  /** Get summary statistics for a named operation. */
  getSummary(name: string): PerfSummary | null {
    const bucket = this.entries.get(name);
    if (!bucket || bucket.length === 0) return null;

    const durations = bucket.map(e => e.duration).sort((a, b) => a - b);
    const total = durations.reduce((s, d) => s + d, 0);

    return {
      totalEntries: durations.length,
      avgDuration: total / durations.length,
      p50: durations[Math.floor(durations.length * 0.5)],
      p95: durations[Math.floor(durations.length * 0.95)],
      p99: durations[Math.floor(durations.length * 0.99)],
      maxDuration: durations[durations.length - 1],
      minDuration: durations[0],
    };
  }

  /** Get all operation names. */
  getOperationNames(): string[] {
    return Array.from(this.entries.keys());
  }

  /** Get all summaries. */
  getAllSummaries(): Record<string, PerfSummary> {
    const result: Record<string, PerfSummary> = {};
    for (const name of this.entries.keys()) {
      const summary = this.getSummary(name);
      if (summary) result[name] = summary;
    }
    return result;
  }

  /** Subscribe to perf entries. */
  subscribe(callback: PerfCallback): () => void {
    this.listeners.push(callback);
    return () => {
      this.listeners = this.listeners.filter(cb => cb !== callback);
    };
  }

  /** Clear all recorded data. */
  clear(): void {
    this.entries.clear();
    this.activeTimers.clear();
  }

  /** Enable/disable monitoring. */
  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.activeTimers.clear();
    }
  }

  isEnabled(): boolean {
    return this.enabled;
  }
}

// ─── Singleton ────────────────────────────────────────────────

export const vibePerfMonitor = new VibePerfMonitor();

// ─── Convenience helpers for common operations ────────────────

export const PerfOps = {
  STYLE_SYNC: 'style-sync',
  AST_PARSE: 'ast-parse',
  AST_GENERATE: 'ast-generate',
  AST_REORDER: 'ast-reorder',
  AST_PROP_CHANGE: 'ast-prop-change',
  ELEMENT_SELECT: 'element-select',
  BATCH_TX: 'batch-transaction',
  CSS_MODULE_PARSE: 'css-module-parse',
  CSS_MODULE_APPLY: 'css-module-apply',
  FILE_READ: 'file-read',
  FILE_WRITE: 'file-write',
  HMR_ROUNDTRIP: 'hmr-roundtrip',
} as const;

export type PerfOpName = typeof PerfOps[keyof typeof PerfOps];
