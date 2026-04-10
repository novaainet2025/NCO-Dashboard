/**
 * Stream Batcher - rAF-based batch flush utility
 *
 * Collects high-frequency items and flushes them in batches
 * aligned with requestAnimationFrame for smooth 60fps rendering.
 *
 * Usage:
 *   const batcher = createStreamBatcher<Message>({
 *     onFlush: (messages) => store.addManyMessages(messages),
 *     maxBatchSize: 50,
 *   });
 *   ws.onmessage = (e) => batcher.push(JSON.parse(e.data));
 *   // cleanup
 *   batcher.destroy();
 */

export interface StreamBatcherConfig<T> {
  /** Called when batch is flushed with accumulated items */
  onFlush: (items: T[]) => void;
  /** Maximum items before immediate flush (default: 50) */
  maxBatchSize?: number;
  /** Use rAF (true) or setInterval (false, for Worker context) */
  useRAF?: boolean;
  /** Interval in ms when useRAF is false (default: 100) */
  intervalMs?: number;
}

export interface StreamBatcher<T> {
  /** Add an item to the batch buffer */
  push(item: T): void;
  /** Add multiple items to the batch buffer */
  pushMany(items: T[]): void;
  /** Force flush all buffered items immediately */
  flush(): void;
  /** Stop batching and flush remaining items */
  destroy(): void;
  /** Current buffer size */
  readonly size: number;
}

export function createStreamBatcher<T>(config: StreamBatcherConfig<T>): StreamBatcher<T> {
  const {
    onFlush,
    maxBatchSize = 50,
    useRAF = typeof requestAnimationFrame !== 'undefined',
    intervalMs = 100,
  } = config;

  let buffer: T[] = [];
  let rafId: number | null = null;
  let intervalId: ReturnType<typeof setInterval> | null = null;
  let destroyed = false;

  function flush(): void {
    if (buffer.length === 0) return;
    const items = buffer;
    buffer = [];
    try {
      onFlush(items);
    } catch (error) {
      console.error('[StreamBatcher] onFlush error:', error);
    }
  }

  function scheduleFlush(): void {
    if (destroyed) return;

    if (useRAF) {
      if (rafId === null) {
        rafId = requestAnimationFrame(() => {
          rafId = null;
          flush();
          // Keep scheduling if there are more items
          if (buffer.length > 0) {
            scheduleFlush();
          }
        });
      }
    }
    // interval-based flush is handled by setInterval
  }

  // Start interval-based flushing if not using rAF
  if (!useRAF) {
    intervalId = setInterval(flush, intervalMs);
  }

  return {
    push(item: T): void {
      if (destroyed) return;
      buffer.push(item);
      if (buffer.length >= maxBatchSize) {
        flush();
      } else if (useRAF) {
        scheduleFlush();
      }
    },

    pushMany(items: T[]): void {
      if (destroyed || items.length === 0) return;
      buffer.push(...items);
      if (buffer.length >= maxBatchSize) {
        flush();
      } else if (useRAF) {
        scheduleFlush();
      }
    },

    flush,

    destroy(): void {
      destroyed = true;
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (intervalId !== null) {
        clearInterval(intervalId);
        intervalId = null;
      }
      flush(); // Final flush
    },

    get size(): number {
      return buffer.length;
    },
  };
}
