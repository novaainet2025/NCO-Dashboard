/**
 * Circuit Breaker - Detect backend failures and prevent cascading failures
 * Implements the circuit breaker pattern for resilient API calls
 */

export enum CircuitState {
  CLOSED = 'closed', // Normal operation
  OPEN = 'open', // Failing, rejecting requests
  HALF_OPEN = 'half_open', // Testing if service recovered
}

export interface CircuitBreakerConfig {
  failureThreshold: number; // Number of failures to open circuit
  successThreshold: number; // Number of successes to close circuit (from half-open)
  timeout: number; // Time to wait before attempting half-open (ms)
  resetTimeout: number; // Time to wait before resetting failure count (ms)
  monitoringPeriod: number; // Period to track failures (ms)
}

export interface CircuitBreakerStats {
  state: CircuitState;
  failures: number;
  successes: number;
  totalRequests: number;
  rejectedRequests: number;
  lastFailureTime?: number;
  lastSuccessTime?: number;
  nextAttemptTime?: number;
}

type CircuitStateChangeCallback = (state: CircuitState, serviceName: string) => void;

class CircuitBreakerInstance {
  private state: CircuitState = CircuitState.CLOSED;
  private failures = 0;
  private successes = 0;
  private totalRequests = 0;
  private rejectedRequests = 0;
  private lastFailureTime?: number;
  private lastSuccessTime?: number;
  private nextAttemptTime?: number;
  private failureTimestamps: number[] = [];

  constructor(
    private serviceName: string,
    private config: CircuitBreakerConfig,
    private onStateChange?: CircuitStateChangeCallback
  ) {}

  /**
   * Execute a function with circuit breaker protection
   */
  async execute<T>(fn: () => Promise<T>): Promise<T> {
    this.totalRequests++;

    // Check circuit state
    if (this.state === CircuitState.OPEN) {
      // Check if we should try half-open
      if (Date.now() >= (this.nextAttemptTime || 0)) {
        this.setState(CircuitState.HALF_OPEN);
      } else {
        this.rejectedRequests++;
        throw new Error(`Circuit breaker is OPEN for ${this.serviceName}. Service unavailable.`);
      }
    }

    try {
      const result = await fn();
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      throw error;
    }
  }

  /**
   * Handle successful request
   */
  private onSuccess(): void {
    this.lastSuccessTime = Date.now();
    this.successes++;

    if (this.state === CircuitState.HALF_OPEN) {
      // Check if we have enough successes to close circuit
      if (this.successes >= this.config.successThreshold) {
        this.reset();
        this.setState(CircuitState.CLOSED);
      }
    } else if (this.state === CircuitState.CLOSED) {
      // Reset failure count on success
      if (Date.now() - (this.lastFailureTime || 0) > this.config.resetTimeout) {
        this.failures = 0;
        this.failureTimestamps = [];
      }
    }
  }

  /**
   * Handle failed request
   */
  private onFailure(): void {
    const now = Date.now();
    this.lastFailureTime = now;
    this.failures++;
    this.failureTimestamps.push(now);

    // Clean old failures outside monitoring period
    this.failureTimestamps = this.failureTimestamps.filter(
      timestamp => now - timestamp < this.config.monitoringPeriod
    );

    // Check if we should open circuit
    if (
      this.state === CircuitState.CLOSED &&
      this.failureTimestamps.length >= this.config.failureThreshold
    ) {
      this.openCircuit();
    } else if (this.state === CircuitState.HALF_OPEN) {
      // If any failure in half-open state, go back to open
      this.openCircuit();
    }
  }

  /**
   * Open the circuit
   */
  private openCircuit(): void {
    this.setState(CircuitState.OPEN);
    this.nextAttemptTime = Date.now() + this.config.timeout;
    this.successes = 0; // Reset success counter
    console.error(`[CircuitBreaker] Circuit OPENED for ${this.serviceName}`);
  }

  /**
   * Set circuit state and notify listeners
   */
  private setState(newState: CircuitState): void {
    const oldState = this.state;
    this.state = newState;

    if (oldState !== newState) {
      console.log(`[CircuitBreaker] ${this.serviceName}: ${oldState} -> ${newState}`);
      if (this.onStateChange) {
        this.onStateChange(newState, this.serviceName);
      }
    }
  }

  /**
   * Reset circuit breaker
   */
  private reset(): void {
    this.failures = 0;
    this.successes = 0;
    this.failureTimestamps = [];
    this.nextAttemptTime = undefined;
    console.log(`[CircuitBreaker] Reset circuit for ${this.serviceName}`);
  }

  /**
   * Get current statistics
   */
  getStats(): CircuitBreakerStats {
    return {
      state: this.state,
      failures: this.failures,
      successes: this.successes,
      totalRequests: this.totalRequests,
      rejectedRequests: this.rejectedRequests,
      lastFailureTime: this.lastFailureTime,
      lastSuccessTime: this.lastSuccessTime,
      nextAttemptTime: this.nextAttemptTime,
    };
  }

  /**
   * Get current state
   */
  getState(): CircuitState {
    return this.state;
  }

  /**
   * Force circuit to closed state (manual reset)
   */
  forceClose(): void {
    this.reset();
    this.setState(CircuitState.CLOSED);
    console.log(`[CircuitBreaker] Manually closed circuit for ${this.serviceName}`);
  }

  /**
   * Force circuit to open state (manual trip)
   */
  forceOpen(): void {
    this.openCircuit();
    console.log(`[CircuitBreaker] Manually opened circuit for ${this.serviceName}`);
  }

  /**
   * Check if circuit is healthy
   */
  isHealthy(): boolean {
    return this.state === CircuitState.CLOSED;
  }
}

export class CircuitBreakerManager {
  private static instance: CircuitBreakerManager;
  private breakers: Map<string, CircuitBreakerInstance> = new Map();
  private stateChangeCallbacks: Set<CircuitStateChangeCallback> = new Set();

  private defaultConfig: CircuitBreakerConfig = {
    failureThreshold: 5,
    successThreshold: 2,
    timeout: 60000, // 1 minute
    resetTimeout: 30000, // 30 seconds
    monitoringPeriod: 120000, // 2 minutes
  };

  private constructor() {}

  static getInstance(): CircuitBreakerManager {
    if (!CircuitBreakerManager.instance) {
      CircuitBreakerManager.instance = new CircuitBreakerManager();
    }
    return CircuitBreakerManager.instance;
  }

  /**
   * Get or create a circuit breaker for a service
   */
  getBreaker(serviceName: string, config?: Partial<CircuitBreakerConfig>): CircuitBreakerInstance {
    if (!this.breakers.has(serviceName)) {
      const breakerConfig = { ...this.defaultConfig, ...config };
      const breaker = new CircuitBreakerInstance(
        serviceName,
        breakerConfig,
        (state, name) => this.notifyStateChange(state, name)
      );
      this.breakers.set(serviceName, breaker);
      console.log(`[CircuitBreakerManager] Created circuit breaker for ${serviceName}`);
    }

    return this.breakers.get(serviceName)!;
  }

  /**
   * Execute a function with circuit breaker protection
   */
  async execute<T>(
    serviceName: string,
    fn: () => Promise<T>,
    config?: Partial<CircuitBreakerConfig>
  ): Promise<T> {
    const breaker = this.getBreaker(serviceName, config);
    return breaker.execute(fn);
  }

  /**
   * Create a wrapped function with circuit breaker protection
   */
  wrap<T extends (...args: any[]) => Promise<any>>(
    serviceName: string,
    fn: T,
    config?: Partial<CircuitBreakerConfig>
  ): T {
    const breaker = this.getBreaker(serviceName, config);
    return ((...args: any[]) => {
      return breaker.execute(() => fn(...args));
    }) as T;
  }

  /**
   * Get statistics for a service
   */
  getStats(serviceName: string): CircuitBreakerStats | null {
    const breaker = this.breakers.get(serviceName);
    return breaker ? breaker.getStats() : null;
  }

  /**
   * Get statistics for all services
   */
  getAllStats(): Map<string, CircuitBreakerStats> {
    const stats = new Map<string, CircuitBreakerStats>();
    for (const [name, breaker] of this.breakers.entries()) {
      stats.set(name, breaker.getStats());
    }
    return stats;
  }

  /**
   * Get state of a circuit breaker
   */
  getState(serviceName: string): CircuitState | null {
    const breaker = this.breakers.get(serviceName);
    return breaker ? breaker.getState() : null;
  }

  /**
   * Check if a service is healthy
   */
  isHealthy(serviceName: string): boolean {
    const breaker = this.breakers.get(serviceName);
    return breaker ? breaker.isHealthy() : true;
  }

  /**
   * Force close a circuit breaker
   */
  forceClose(serviceName: string): boolean {
    const breaker = this.breakers.get(serviceName);
    if (breaker) {
      breaker.forceClose();
      return true;
    }
    return false;
  }

  /**
   * Force open a circuit breaker
   */
  forceOpen(serviceName: string): boolean {
    const breaker = this.breakers.get(serviceName);
    if (breaker) {
      breaker.forceOpen();
      return true;
    }
    return false;
  }

  /**
   * Reset all circuit breakers
   */
  resetAll(): void {
    for (const breaker of this.breakers.values()) {
      breaker.forceClose();
    }
    console.log('[CircuitBreakerManager] Reset all circuit breakers');
  }

  /**
   * Subscribe to state change events
   */
  onStateChange(callback: CircuitStateChangeCallback): () => void {
    this.stateChangeCallbacks.add(callback);
    return () => {
      this.stateChangeCallbacks.delete(callback);
    };
  }

  /**
   * Notify state change callbacks
   */
  private notifyStateChange(state: CircuitState, serviceName: string): void {
    this.stateChangeCallbacks.forEach(callback => {
      try {
        callback(state, serviceName);
      } catch (error) {
        console.error('[CircuitBreakerManager] Error in state change callback:', error);
      }
    });
  }

  /**
   * Get list of all services
   */
  getServices(): string[] {
    return Array.from(this.breakers.keys());
  }

  /**
   * Get health summary
   */
  getHealthSummary(): {
    total: number;
    healthy: number;
    unhealthy: number;
    open: number;
    halfOpen: number;
  } {
    let healthy = 0;
    let unhealthy = 0;
    let open = 0;
    let halfOpen = 0;

    for (const breaker of this.breakers.values()) {
      const state = breaker.getState();
      if (state === CircuitState.CLOSED) {
        healthy++;
      } else {
        unhealthy++;
        if (state === CircuitState.OPEN) {
          open++;
        } else if (state === CircuitState.HALF_OPEN) {
          halfOpen++;
        }
      }
    }

    return {
      total: this.breakers.size,
      healthy,
      unhealthy,
      open,
      halfOpen,
    };
  }

  /**
   * Update default configuration
   */
  setDefaultConfig(config: Partial<CircuitBreakerConfig>): void {
    this.defaultConfig = { ...this.defaultConfig, ...config };
    console.log('[CircuitBreakerManager] Updated default configuration');
  }

  /**
   * Remove a circuit breaker
   */
  removeBreaker(serviceName: string): boolean {
    const result = this.breakers.delete(serviceName);
    if (result) {
      console.log(`[CircuitBreakerManager] Removed circuit breaker for ${serviceName}`);
    }
    return result;
  }

  /**
   * Clear all circuit breakers
   */
  clear(): void {
    this.breakers.clear();
    console.log('[CircuitBreakerManager] Cleared all circuit breakers');
  }
}

// Export singleton instance
export const circuitBreakerManager = CircuitBreakerManager.getInstance();

// Export convenience function for common use case
export function withCircuitBreaker<T extends (...args: any[]) => Promise<any>>(
  serviceName: string,
  fn: T,
  config?: Partial<CircuitBreakerConfig>
): T {
  return circuitBreakerManager.wrap(serviceName, fn, config);
}

// Export convenience function for single execution
export async function executeWithCircuitBreaker<T>(
  serviceName: string,
  fn: () => Promise<T>,
  config?: Partial<CircuitBreakerConfig>
): Promise<T> {
  return circuitBreakerManager.execute(serviceName, fn, config);
}
