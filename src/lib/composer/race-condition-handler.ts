/**
import { Check, Delete } from 'lucide-react';

 * Race Condition Handler
 * Prevents concurrent file modifications, queues conflicting operations,
 * detects deadlocks, and handles timeouts.
 */

export interface Operation {
  id: string;
  filePath: string;
  type: 'read' | 'write' | 'delete';
  priority: number;
  timestamp: number;
  execute: () => Promise<unknown>;
  timeout?: number;
}

export interface QueuedOperation extends Operation {
  status: 'pending' | 'running' | 'completed' | 'failed' | 'timeout';
  error?: Error;
  result?: unknown;
  startTime?: number;
  endTime?: number;
}

export interface DeadlockInfo {
  detected: boolean;
  cycle: string[];
  operations: QueuedOperation[];
}

export interface OperationResult {
  id: string;
  status: 'success' | 'failed' | 'timeout';
  result?: unknown;
  error?: Error;
  duration: number;
}

export class RaceConditionHandler {
  private operationQueues: Map<string, QueuedOperation[]>;
  private activeOperations: Map<string, QueuedOperation>;
  private waitingFor: Map<string, Set<string>>; // For deadlock detection
  private defaultTimeout: number;

  constructor(defaultTimeout: number = 30000) {
    this.operationQueues = new Map();
    this.activeOperations = new Map();
    this.waitingFor = new Map();
    this.defaultTimeout = defaultTimeout;
  }

  /**
   * Queue an operation for execution
   */
  async queueOperation(operation: Operation): Promise<OperationResult> {
    const queuedOp: QueuedOperation = {
      ...operation,
      status: 'pending',
      timeout: operation.timeout || this.defaultTimeout,
    };

    // Add to queue for the specific file
    if (!this.operationQueues.has(operation.filePath)) {
      this.operationQueues.set(operation.filePath, []);
    }

    const queue = this.operationQueues.get(operation.filePath)!;
    queue.push(queuedOp);

    // Sort by priority (higher first) and timestamp (older first)
    queue.sort((a, b) => {
      if (a.priority !== b.priority) {
        return b.priority - a.priority;
      }
      return a.timestamp - b.timestamp;
    });

    // Process the queue
    return this.processQueue(operation.filePath);
  }

  /**
   * Process the operation queue for a specific file
   */
  private async processQueue(filePath: string): Promise<OperationResult> {
    const queue = this.operationQueues.get(filePath);
    if (!queue || queue.length === 0) {
      throw new Error(`No operations queued for ${filePath}`);
    }

    // Check if there's already an active operation for this file
    const activeOp = this.activeOperations.get(filePath);
    if (activeOp) {
      // Wait for the active operation to complete
      return this.waitForOperation(filePath);
    }

    // Get the next operation from the queue
    const operation = queue[0];

    // Check for deadlock before starting
    const deadlock = this.detectDeadlock(operation);
    if (deadlock.detected) {
      operation.status = 'failed';
      operation.error = new Error(
        `Deadlock detected: ${deadlock.cycle.join(' -> ')}`
      );
      queue.shift(); // Remove from queue
      throw operation.error;
    }

    // Execute the operation
    return this.executeOperation(operation);
  }

  /**
   * Execute a single operation
   */
  private async executeOperation(
    operation: QueuedOperation
  ): Promise<OperationResult> {
    operation.status = 'running';
    operation.startTime = Date.now();

    // Mark as active
    this.activeOperations.set(operation.filePath, operation);

    try {
      // Execute with timeout
      const result = await this.executeWithTimeout(
        operation.execute,
        operation.timeout!
      );

      operation.status = 'completed';
      operation.result = result;
      operation.endTime = Date.now();

      return {
        id: operation.id,
        status: 'success',
        result,
        duration: operation.endTime - operation.startTime!,
      };
    } catch (error) {
      operation.status =
        error instanceof TimeoutError ? 'timeout' : 'failed';
      operation.error = error as Error;
      operation.endTime = Date.now();

      return {
        id: operation.id,
        status: operation.status === 'timeout' ? 'timeout' : 'failed',
        error: error as Error,
        duration: operation.endTime - operation.startTime!,
      };
    } finally {
      // Remove from active operations
      this.activeOperations.delete(operation.filePath);

      // Remove from queue
      const queue = this.operationQueues.get(operation.filePath);
      if (queue) {
        queue.shift();

        // Process next operation in queue if any
        if (queue.length > 0) {
          // Don't await - let it run asynchronously
          this.processQueue(operation.filePath).catch(() => {
            // Error processing queue - silently ignored
          });
        }
      }

      // Clean up waiting dependencies
      this.waitingFor.delete(operation.id);
    }
  }

  /**
   * Execute a function with a timeout
   */
  private async executeWithTimeout<T>(
    fn: () => Promise<T>,
    timeout: number
  ): Promise<T> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new TimeoutError(`Operation timed out after ${timeout}ms`));
      }, timeout);

      fn()
        .then(result => {
          clearTimeout(timer);
          resolve(result);
        })
        .catch(error => {
          clearTimeout(timer);
          reject(error);
        });
    });
  }

  /**
   * Wait for the current operation on a file to complete
   */
  private async waitForOperation(filePath: string): Promise<OperationResult> {
    return new Promise((resolve, reject) => {
      const checkInterval = setInterval(() => {
        const queue = this.operationQueues.get(filePath);
        if (!queue || queue.length === 0) {
          clearInterval(checkInterval);
          reject(new Error('Operation queue became empty while waiting'));
          return;
        }

        const operation = queue[0];
        if (operation.status === 'completed') {
          clearInterval(checkInterval);
          resolve({
            id: operation.id,
            status: 'success',
            result: operation.result,
            duration: operation.endTime! - operation.startTime!,
          });
        } else if (operation.status === 'failed' || operation.status === 'timeout') {
          clearInterval(checkInterval);
          resolve({
            id: operation.id,
            status: operation.status === 'timeout' ? 'timeout' : 'failed',
            error: operation.error,
            duration: operation.endTime! - operation.startTime!,
          });
        }
      }, 100);

      // Set a maximum wait time
      setTimeout(() => {
        clearInterval(checkInterval);
        reject(new Error('Timeout waiting for operation to complete'));
      }, this.defaultTimeout);
    });
  }

  /**
   * Detect deadlocks using cycle detection in wait-for graph
   */
  detectDeadlock(operation: QueuedOperation): DeadlockInfo {
    // Build wait-for graph
    const waitForGraph = new Map<string, Set<string>>();

    for (const [opId, dependencies] of this.waitingFor) {
      waitForGraph.set(opId, dependencies);
    }

    // Check if this operation would create a cycle
    const visited = new Set<string>();
    const recStack = new Set<string>();
    const cycle: string[] = [];

    const hasCycle = (node: string, path: string[]): boolean => {
      visited.add(node);
      recStack.add(node);
      path.push(node);

      const neighbors = waitForGraph.get(node) || new Set();
      for (const neighbor of neighbors) {
        if (!visited.has(neighbor)) {
          if (hasCycle(neighbor, [...path])) {
            return true;
          }
        } else if (recStack.has(neighbor)) {
          // Cycle detected
          const cycleStart = path.indexOf(neighbor);
          cycle.push(...path.slice(cycleStart), neighbor);
          return true;
        }
      }

      recStack.delete(node);
      return false;
    };

    const detected = hasCycle(operation.id, []);

    if (detected) {
      const operations = cycle
        .map(id => this.findOperationById(id))
        .filter(op => op !== null) as QueuedOperation[];

      return {
        detected: true,
        cycle,
        operations,
      };
    }

    return {
      detected: false,
      cycle: [],
      operations: [],
    };
  }

  /**
   * Find operation by ID across all queues
   */
  private findOperationById(id: string): QueuedOperation | null {
    for (const queue of this.operationQueues.values()) {
      const op = queue.find(o => o.id === id);
      if (op) return op;
    }
    return null;
  }

  /**
   * Check if operations conflict (both write or one write + one read)
   */
  private operationsConflict(op1: Operation, op2: Operation): boolean {
    if (op1.filePath !== op2.filePath) {
      return false;
    }

    // Write operations always conflict with each other
    if (op1.type === 'write' || op2.type === 'write') {
      return true;
    }

    // Delete operations conflict with everything
    if (op1.type === 'delete' || op2.type === 'delete') {
      return true;
    }

    // Read operations don't conflict with each other
    return false;
  }

  /**
   * Cancel a pending operation
   */
  cancelOperation(operationId: string): boolean {
    for (const [filePath, queue] of this.operationQueues) {
      const index = queue.findIndex(op => op.id === operationId);
      if (index !== -1) {
        const operation = queue[index];
        if (operation.status === 'pending') {
          queue.splice(index, 1);
          return true;
        }
      }
    }
    return false;
  }

  /**
   * Get the status of an operation
   */
  getOperationStatus(operationId: string): QueuedOperation | null {
    return this.findOperationById(operationId);
  }

  /**
   * Get all pending operations
   */
  getPendingOperations(): QueuedOperation[] {
    const pending: QueuedOperation[] = [];
    for (const queue of this.operationQueues.values()) {
      pending.push(...queue.filter(op => op.status === 'pending'));
    }
    return pending;
  }

  /**
   * Get all active operations
   */
  getActiveOperations(): QueuedOperation[] {
    return Array.from(this.activeOperations.values());
  }

  /**
   * Get queue status for a specific file
   */
  getFileQueueStatus(filePath: string): {
    active: QueuedOperation | null;
    pending: QueuedOperation[];
    queueLength: number;
  } {
    const queue = this.operationQueues.get(filePath) || [];
    const active = this.activeOperations.get(filePath) || null;
    const pending = queue.filter(op => op.status === 'pending');

    return {
      active,
      pending,
      queueLength: queue.length,
    };
  }

  /**
   * Clear all operations for a specific file
   */
  clearFileQueue(filePath: string): void {
    this.operationQueues.delete(filePath);
    this.activeOperations.delete(filePath);
  }

  /**
   * Clear all queues
   */
  clearAll(): void {
    this.operationQueues.clear();
    this.activeOperations.clear();
    this.waitingFor.clear();
  }

  /**
   * Get statistics
   */
  getStatistics(): {
    totalQueues: number;
    totalPending: number;
    totalActive: number;
    filesWithQueues: string[];
  } {
    const filesWithQueues = Array.from(this.operationQueues.keys());
    const totalPending = this.getPendingOperations().length;
    const totalActive = this.activeOperations.size;

    return {
      totalQueues: this.operationQueues.size,
      totalPending,
      totalActive,
      filesWithQueues,
    };
  }

  /**
   * Set the default timeout
   */
  setDefaultTimeout(timeout: number): void {
    this.defaultTimeout = timeout;
  }

  /**
   * Get the default timeout
   */
  getDefaultTimeout(): number {
    return this.defaultTimeout;
  }
}

/**
 * Custom timeout error
 */
export class TimeoutError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TimeoutError';
  }
}

/**
 * Create a race condition handler instance
 */
export function createRaceConditionHandler(
  defaultTimeout?: number
): RaceConditionHandler {
  return new RaceConditionHandler(defaultTimeout);
}
