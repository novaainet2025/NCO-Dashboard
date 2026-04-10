/**
 * Agent Session Pool
 *
 * Manages concurrent agent sessions with a configurable maximum limit.
 * Prevents resource exhaustion by limiting how many agents can run simultaneously.
 * Design Reference: docs/02-design/cline-nco-integration-design.md Section 13.1
 */

import type { AgentConfig, AgentState } from './types';
import { AgentLoopController, type LLMAdapter } from './AgentLoopController';
import { ToolRegistry } from '../agent-tools/ToolRegistry';

export interface SessionPoolConfig {
  maxConcurrent: number;  // default: 3
}

const DEFAULT_POOL_CONFIG: SessionPoolConfig = {
  maxConcurrent: 3,
};

export class AgentSessionPool {
  private sessions = new Map<string, AgentLoopController>();
  private config: SessionPoolConfig;

  constructor(config: Partial<SessionPoolConfig> = {}) {
    this.config = { ...DEFAULT_POOL_CONFIG, ...config };
  }

  /**
   * Check if a new session can be started.
   */
  canStart(): boolean {
    const active = this.getActiveSessions();
    return active.length < this.config.maxConcurrent;
  }

  /**
   * Get count of active (non-completed) sessions.
   */
  getActiveCount(): number {
    return this.getActiveSessions().length;
  }

  /**
   * Acquire a new agent session. Throws if pool is full.
   */
  acquire(
    agentConfig: AgentConfig,
    toolRegistry: any,
    llmAdapter: LLMAdapter,
  ): AgentLoopController {
    if (!this.canStart()) {
      throw new Error(
        `Session pool full: ${this.getActiveCount()}/${this.config.maxConcurrent} active sessions. ` +
        'Abort an existing session before starting a new one.',
      );
    }

    const controller = new AgentLoopController(agentConfig, toolRegistry, llmAdapter);
    const sessionId = controller.getSessionId();
    this.sessions.set(sessionId, controller);

    return controller;
  }

  /**
   * Release a session by ID (mark as available for cleanup).
   */
  release(sessionId: string): void {
    // Keep session in map for state queries, but it won't count as active
    // if its status is completed/error/aborted
  }

  /**
   * Remove a session completely.
   */
  remove(sessionId: string): boolean {
    return this.sessions.delete(sessionId);
  }

  /**
   * Abort all active sessions.
   */
  async abortAll(): Promise<void> {
    const active = this.getActiveSessions();
    await Promise.allSettled(
      active.map(([, controller]) => controller.abort()),
    );
  }

  /**
   * Get a session by ID.
   */
  get(sessionId: string): AgentLoopController | undefined {
    return this.sessions.get(sessionId);
  }

  /**
   * Get all sessions (active and completed).
   */
  getAll(): Map<string, AgentLoopController> {
    return this.sessions;
  }

  /**
   * Get all session states.
   */
  getAllStates(): AgentState[] {
    return Array.from(this.sessions.values()).map(c => ({ ...c.getState() }));
  }

  /**
   * Get active (running) sessions.
   */
  private getActiveSessions(): [string, AgentLoopController][] {
    const activeStatuses = new Set(['thinking', 'tool_executing', 'waiting_approval']);
    return Array.from(this.sessions.entries()).filter(
      ([, controller]) => activeStatuses.has(controller.getState().status),
    );
  }
}
