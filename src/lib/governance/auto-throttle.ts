/**
import { Check } from 'lucide-react';

 * Auto Throttle - Automatic throttling under load
 * Delays non-critical operations and rate limits requests
 */

export interface ThrottleConfig {
  enabled: boolean;
  baseDelayMs: number; // Base delay for throttled operations
  maxDelayMs: number; // Maximum delay
  aiRequestRateLimit: number; // Max AI requests per minute
  adaptiveThrottling: boolean; // Adjust rates based on load
}

export interface ThrottleStats {
  totalThrottled: number;
  currentDelayMs: number;
  aiRequestsLastMinute: number;
  throttleLevel: 'none' | 'light' | 'moderate' | 'heavy' | 'extreme';
  isThrottling: boolean;
}

type ThrottledFunction = (...args: any[]) => Promise<any>;

interface QueuedOperation {
  id: string;
  fn: () => Promise<any>;
  priority: number;
  enqueuedAt: number;
  resolve: (value: any) => void;
  reject: (error: any) => void;
}

export class AutoThrottle {
  private static instance: AutoThrottle;
  private config: ThrottleConfig = {
    enabled: true,
    baseDelayMs: 100,
    maxDelayMs: 5000,
    aiRequestRateLimit: 10, // 10 requests per minute
    adaptiveThrottling: true,
  };

  private operationQueue: QueuedOperation[] = [];
  private processingQueue = false;
  private totalThrottled = 0;
  private currentDelayMs = 0;
  private aiRequestTimestamps: number[] = [];
  private throttleLevel: ThrottleStats['throttleLevel'] = 'none';

  private constructor() {}

  static getInstance(): AutoThrottle {
    if (!AutoThrottle.instance) {
      AutoThrottle.instance = new AutoThrottle();
    }
    return AutoThrottle.instance;
  }

  /**
   * Throttle a function call
   */
  async throttle<T>(
    fn: () => Promise<T>,
    priority: number = 5,
    operationId?: string
  ): Promise<T> {
    if (!this.config.enabled) {
      return fn();
    }

    // Calculate current delay based on load
    const delay = this.calculateDelay();

    if (delay > 0) {
      this.totalThrottled++;
      // [REMOVED] console.log(`[AutoThrottle] Delaying operation by ${delay}ms (priority: ${priority})`);
      await this.sleep(delay);
    }

    return fn();
  }

  /**
   * Enqueue an operation to be processed with rate limiting
   */
  async enqueue<T>(
    fn: () => Promise<T>,
    priority: number = 5,
    operationId?: string
  ): Promise<T> {
    return new Promise((resolve, reject) => {
      const operation: QueuedOperation = {
        id: operationId || `op-${Date.now()}-${Math.random()}`,
        fn,
        priority,
        enqueuedAt: Date.now(),
        resolve,
        reject,
      };

      this.operationQueue.push(operation);
      this.operationQueue.sort((a, b) => a.priority - b.priority);

      // Start processing queue if not already processing
      if (!this.processingQueue) {
        this.processQueue();
      }
    });
  }

  /**
   * Process the operation queue
   */
  private async processQueue(): Promise<void> {
    if (this.processingQueue || this.operationQueue.length === 0) {
      return;
    }

    this.processingQueue = true;

    while (this.operationQueue.length > 0) {
      const operation = this.operationQueue.shift()!;

      try {
        // Apply throttling delay
        const delay = this.calculateDelay();
        if (delay > 0) {
          await this.sleep(delay);
        }

        const result = await operation.fn();
        operation.resolve(result);
      } catch (error) {
        operation.reject(error);
      }

      // Small delay between operations
      await this.sleep(10);
    }

    this.processingQueue = false;
  }

  /**
   * Calculate delay based on current load
   */
  private calculateDelay(): number {
    if (!this.config.adaptiveThrottling) {
      this.currentDelayMs = this.config.baseDelayMs;
      return this.currentDelayMs;
    }

    // Get system load indicators
    const queueLength = this.operationQueue.length;
    const memoryPressure = this.getMemoryPressure();
    const aiRequestRate = this.getAIRequestRate();

    // Calculate delay multiplier based on various factors
    let multiplier = 1;

    // Queue length factor (0-3x)
    if (queueLength > 20) {
      multiplier += 2;
    } else if (queueLength > 10) {
      multiplier += 1;
    } else if (queueLength > 5) {
      multiplier += 0.5;
    }

    // Memory pressure factor (0-2x)
    if (memoryPressure > 0.9) {
      multiplier += 2;
    } else if (memoryPressure > 0.8) {
      multiplier += 1;
    } else if (memoryPressure > 0.7) {
      multiplier += 0.5;
    }

    // AI request rate factor (0-2x)
    const requestRatio = aiRequestRate / this.config.aiRequestRateLimit;
    if (requestRatio > 1) {
      multiplier += Math.min(2, requestRatio);
    }

    // Calculate final delay
    const delay = Math.min(
      this.config.maxDelayMs,
      this.config.baseDelayMs * multiplier
    );

    this.currentDelayMs = delay;
    this.updateThrottleLevel(multiplier);

    return delay;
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
   * Update throttle level based on multiplier
   */
  private updateThrottleLevel(multiplier: number): void {
    if (multiplier >= 5) {
      this.throttleLevel = 'extreme';
    } else if (multiplier >= 3) {
      this.throttleLevel = 'heavy';
    } else if (multiplier >= 2) {
      this.throttleLevel = 'moderate';
    } else if (multiplier > 1) {
      this.throttleLevel = 'light';
    } else {
      this.throttleLevel = 'none';
    }
  }

  /**
   * Rate limit AI requests
   */
  async rateLimitAIRequest<T>(fn: () => Promise<T>): Promise<T> {
    // Clean up old timestamps (older than 1 minute)
    const oneMinuteAgo = Date.now() - 60000;
    this.aiRequestTimestamps = this.aiRequestTimestamps.filter(t => t > oneMinuteAgo);

    // Check if we're over the limit
    if (this.aiRequestTimestamps.length >= this.config.aiRequestRateLimit) {
      // Calculate how long to wait
      const oldestTimestamp = this.aiRequestTimestamps[0];
      const waitTime = Math.max(0, 60000 - (Date.now() - oldestTimestamp));

      if (waitTime > 0) {
        // [REMOVED] console.log(`[AutoThrottle] AI request rate limit reached. Waiting ${waitTime}ms`);
        await this.sleep(waitTime);
        // Clean up timestamps again after waiting
        this.aiRequestTimestamps = this.aiRequestTimestamps.filter(t => t > Date.now() - 60000);
      }
    }

    // Record this request
    this.aiRequestTimestamps.push(Date.now());

    // Execute the request
    return fn();
  }

  /**
   * Get AI request rate (requests per minute)
   */
  private getAIRequestRate(): number {
    const oneMinuteAgo = Date.now() - 60000;
    return this.aiRequestTimestamps.filter(t => t > oneMinuteAgo).length;
  }

  /**
   * Create a throttled version of a function
   */
  createThrottled<T extends ThrottledFunction>(
    fn: T,
    priority: number = 5
  ): T {
    return (async (...args: any[]) => {
      return this.throttle(() => fn(...args), priority);
    }) as T;
  }

  /**
   * Delay non-critical operation
   */
  async delayNonCritical<T>(
    fn: () => Promise<T>,
    minPriority: number = 7
  ): Promise<T> {
    return this.enqueue(fn, minPriority);
  }

  /**
   * Sleep for specified milliseconds
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Get throttle statistics
   */
  getStats(): ThrottleStats {
    return {
      totalThrottled: this.totalThrottled,
      currentDelayMs: this.currentDelayMs,
      aiRequestsLastMinute: this.getAIRequestRate(),
      throttleLevel: this.throttleLevel,
      isThrottling: this.currentDelayMs > 0 || this.operationQueue.length > 0,
    };
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<ThrottleConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Get current configuration
   */
  getConfig(): ThrottleConfig {
    return { ...this.config };
  }

  /**
   * Enable throttling
   */
  enable(): void {
    this.config.enabled = true;
    // [REMOVED] console.log('[AutoThrottle] Enabled');
  }

  /**
   * Disable throttling
   */
  disable(): void {
    this.config.enabled = false;
    // [REMOVED] console.log('[AutoThrottle] Disabled');
  }

  /**
   * Reset statistics
   */
  resetStats(): void {
    this.totalThrottled = 0;
    this.aiRequestTimestamps = [];
    this.throttleLevel = 'none';
    this.currentDelayMs = 0;
    // [REMOVED] console.log('[AutoThrottle] Statistics reset');
  }

  /**
   * Clear operation queue
   */
  clearQueue(): number {
    const count = this.operationQueue.length;
    this.operationQueue.forEach(op => {
      op.reject(new Error('Queue cleared'));
    });
    this.operationQueue = [];
    // [REMOVED] console.log(`[AutoThrottle] Cleared ${count} queued operations`);
    return count;
  }

  /**
   * Get queue length
   */
  getQueueLength(): number {
    return this.operationQueue.length;
  }

  /**
   * Get queued operations info
   */
  getQueuedOperations(): Array<{ id: string; priority: number; enqueuedAt: number }> {
    return this.operationQueue.map(op => ({
      id: op.id,
      priority: op.priority,
      enqueuedAt: op.enqueuedAt,
    }));
  }
}

// Export singleton instance
export const autoThrottle = AutoThrottle.getInstance();
