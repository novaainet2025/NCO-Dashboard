import { logger } from '../logger';
/**
 * Circuit Breaker - Detect backend failures and prevent cascading failures
 */

export enum CircuitState {
  CLOSED = 'closed',
  OPEN = 'open',
  HALF_OPEN = 'half_open',
}

export interface CircuitBreakerConfig {
  failureThreshold: number;
  successThreshold: number;
  halfOpenMaxFailures: number;
  timeout: number;
  resetTimeout: number;
  monitoringPeriod: number;
}

export interface CircuitBreakerHealthSummary {
  total: number;
  healthy: number;
  unhealthy: number;
  open: number;
  halfOpen: number;
  closed: number;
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
  private halfOpenFailures = 0;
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

  async execute<T>(fn: () => Promise<T>): Promise<T> {
    this.totalRequests++;
    if (this.state === CircuitState.OPEN) {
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

  private onSuccess(): void {
    this.lastSuccessTime = Date.now();
    this.successes++;
    if (this.state === CircuitState.HALF_OPEN) {
      if (this.successes >= this.config.successThreshold) {
        this.reset();
        this.setState(CircuitState.CLOSED);
      }
    } else {
      this.failures = 0;
    }
  }

  private onFailure(): void {
    this.lastFailureTime = Date.now();
    this.failureTimestamps.push(Date.now());
    const now = Date.now();
    this.failureTimestamps = this.failureTimestamps.filter(
      t => now - t <= this.config.monitoringPeriod
    );
    if (this.state === CircuitState.HALF_OPEN) {
      this.halfOpenFailures++;
      if (this.halfOpenFailures >= this.config.halfOpenMaxFailures) {
        this.open();
      }
    } else if (this.state === CircuitState.CLOSED) {
      this.failures = this.failureTimestamps.length;
      if (this.failures >= this.config.failureThreshold) {
        this.open();
      }
    }
  }

  private open(): void {
    this.setState(CircuitState.OPEN);
    this.nextAttemptTime = Date.now() + this.config.timeout;
    this.failures = 0;
  }

  reset(): void {
    this.failures = 0;
    this.successes = 0;
    this.halfOpenFailures = 0;
    this.failureTimestamps = [];
    this.state = CircuitState.CLOSED;
  }

  private setState(state: CircuitState): void {
    if (this.state !== state) {
      this.state = state;
      if (this.onStateChange) {
        this.onStateChange(state, this.serviceName);
      }
    }
  }

  getState(): CircuitState { return this.state; }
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
}

export class CircuitBreakerManager {
  private static instance: CircuitBreakerManager;
  private breakers: Map<string, CircuitBreakerInstance> = new Map();
  private defaultConfig: CircuitBreakerConfig = {
    failureThreshold: 5,
    successThreshold: 2,
    halfOpenMaxFailures: 1,
    timeout: 30000,
    resetTimeout: 60000,
    monitoringPeriod: 60000,
  };

  private constructor() {}

  static getInstance(): CircuitBreakerManager {
    if (!CircuitBreakerManager.instance) {
      CircuitBreakerManager.instance = new CircuitBreakerManager();
    }
    return CircuitBreakerManager.instance;
  }

  wrap<T extends (...args: any[]) => Promise<any>>(
    serviceName: string,
    fn: T,
    config?: Partial<CircuitBreakerConfig>
  ): T {
    const breaker = this.getOrCreateBreaker(serviceName, config);
    return (async (...args: any[]) => {
      return breaker.execute(() => fn(...args));
    }) as unknown as T;
  }

  async execute<T>(
    serviceName: string,
    fn: () => Promise<T>,
    config?: Partial<CircuitBreakerConfig>
  ): Promise<T> {
    const breaker = this.getOrCreateBreaker(serviceName, config);
    return breaker.execute(fn);
  }

  getBreaker(serviceName: string): CircuitBreakerInstance | undefined {
    return this.breakers.get(serviceName);
  }

  getOrCreateBreaker(
    serviceName: string,
    config?: Partial<CircuitBreakerConfig>
  ): CircuitBreakerInstance {
    let breaker = this.breakers.get(serviceName);
    if (!breaker) {
      breaker = new CircuitBreakerInstance(
        serviceName,
        { ...this.defaultConfig, ...config },
        (state, service) => {
          logger.info(`[CircuitBreaker] ${service} changed to ${state}`);
        }
      );
      this.breakers.set(serviceName, breaker);
    }
    return breaker;
  }

  getState(serviceName: string): CircuitState {
    return this.getOrCreateBreaker(serviceName).getState();
  }

  getServices(): string[] {
    return Array.from(this.breakers.keys());
  }

  getHealthSummary(): CircuitBreakerHealthSummary {
    let healthy = 0;
    let unhealthy = 0;
    let open = 0;
    let halfOpen = 0;
    let closed = 0;

    for (const breaker of this.breakers.values()) {
      const state = breaker.getState();
      if (state === CircuitState.CLOSED) {
        healthy++;
        closed++;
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
      closed,
    };
  }

  setDefaultConfig(config: Partial<CircuitBreakerConfig>): void {
    this.defaultConfig = { ...this.defaultConfig, ...config };
  }

  removeBreaker(serviceName: string): boolean {
    return this.breakers.delete(serviceName);
  }

  resetAll(): void {
    for (const breaker of this.breakers.values()) {
      breaker.reset();
    }
  }

  clear(): void {
    this.breakers.clear();
  }
}

export const circuitBreakerManager = CircuitBreakerManager.getInstance();

export function withCircuitBreaker<T extends (...args: any[]) => Promise<any>>(
  serviceName: string,
  fn: T,
  config?: Partial<CircuitBreakerConfig>
): T {
  return circuitBreakerManager.wrap(serviceName, fn, config);
}

export async function executeWithCircuitBreaker<T>(
  serviceName: string,
  fn: () => Promise<T>,
  config?: Partial<CircuitBreakerConfig>
): Promise<T> {
  return circuitBreakerManager.execute(serviceName, fn, config);
}
