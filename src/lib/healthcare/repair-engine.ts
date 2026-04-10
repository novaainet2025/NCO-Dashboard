/**
import { Command, Import, Send } from 'lucide-react';

 * NCO Auto Healthcare System - Repair Engine
 * Handles automatic repair actions for detected issues
 */

import { ncoClient } from '../nco-client';
import { toast } from '../toast';
import type {
  RepairAction,
  RepairResult,
  RepairStatus,
  HealthIssue,
  ComponentType,
} from './types';

// Generate unique ID
const generateId = () => `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

/**
 * Repair handlers for different action types
 */
type RepairHandler = (action: RepairAction) => Promise<RepairResult>;

/**
 * Repair Engine Class
 */
export class RepairEngine {
  private handlers: Map<string, RepairHandler> = new Map();
  private repairHistory: RepairResult[] = [];
  private maxHistorySize = 100;
  private onRepairComplete?: (result: RepairResult) => void;

  constructor() {
    this.registerDefaultHandlers();
  }

  /**
   * Register callback for repair completion
   */
  onComplete(callback: (result: RepairResult) => void) {
    this.onRepairComplete = callback;
  }

  /**
   * Register default repair handlers
   */
  private registerDefaultHandlers() {
    // Reconnect handler
    this.handlers.set('reconnect', async (action) => {
      const logs: string[] = [];
      logs.push(`[${new Date().toISOString()}] Starting reconnection...`);

      try {
        // For NCO Gateway - just verify connection
        if (action.parameters?.component === 'nco-gateway') {
          const health = await ncoClient.healthCheck();
          logs.push(`[${new Date().toISOString()}] Gateway status: ${health.status}`);
          return this.createResult(action.id, 'completed', logs, 'Reconnection successful');
        }

        // For WebSocket - attempt reconnect
        if (action.parameters?.component === 'nco-websocket') {
          // Import and use websocket reconnect
          const { ncoWebSocket } = await import('../nco-websocket');
          ncoWebSocket.disconnect();
          await new Promise(resolve => setTimeout(resolve, 1000));
          ncoWebSocket.connect();
          logs.push(`[${new Date().toISOString()}] WebSocket reconnection initiated`);
          return this.createResult(action.id, 'completed', logs, 'WebSocket reconnected');
        }

        // Default reconnect - verify gateway
        await ncoClient.healthCheck();
        logs.push(`[${new Date().toISOString()}] Connection verified`);
        return this.createResult(action.id, 'completed', logs, 'Reconnection successful');
      } catch (error) {
        logs.push(`[${new Date().toISOString()}] Reconnection failed: ${error}`);
        return this.createResult(action.id, 'failed', logs, `Reconnection failed: ${error}`);
      }
    });

    // Restart service handler
    this.handlers.set('restart-service', async (action) => {
      const logs: string[] = [];
      logs.push(`[${new Date().toISOString()}] Initiating service restart...`);

      try {
        const ai = action.parameters?.ai as string;
        if (ai) {
          // Send restart command to NCO backend
          const response = await fetch(`/api/admin/restart-worker`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ai }),
          });

          if (response.ok) {
            logs.push(`[${new Date().toISOString()}] Restart command sent for ${ai}`);
            // Wait for restart
            await new Promise(resolve => setTimeout(resolve, 5000));
            logs.push(`[${new Date().toISOString()}] Service restart initiated`);
            return this.createResult(action.id, 'completed', logs, `${ai} worker restart initiated`);
          }
        }

        logs.push(`[${new Date().toISOString()}] Restart not supported in this context`);
        return this.createResult(action.id, 'skipped', logs, 'Service restart requires backend support');
      } catch (error) {
        logs.push(`[${new Date().toISOString()}] Restart failed: ${error}`);
        return this.createResult(action.id, 'failed', logs, `Restart failed: ${error}`);
      }
    });

    // Clear cache handler
    this.handlers.set('clear-cache', async (action) => {
      const logs: string[] = [];
      logs.push(`[${new Date().toISOString()}] Clearing cache...`);

      try {
        // Clear localStorage cache items
        const keysToRemove: string[] = [];
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key && (key.startsWith('cache_') || key.startsWith('_cache_'))) {
            keysToRemove.push(key);
          }
        }

        keysToRemove.forEach(key => {
          localStorage.removeItem(key);
          logs.push(`[${new Date().toISOString()}] Removed: ${key}`);
        });

        // Clear sessionStorage
        sessionStorage.clear();
        logs.push(`[${new Date().toISOString()}] Session storage cleared`);

        // Request backend cache clear if available
        try {
          await fetch('/api/admin/clear-cache', { method: 'POST' });
          logs.push(`[${new Date().toISOString()}] Backend cache clear requested`);
        } catch {
          // Backend might not support this
        }

        return this.createResult(action.id, 'completed', logs, `Cleared ${keysToRemove.length} cache items`);
      } catch (error) {
        logs.push(`[${new Date().toISOString()}] Cache clear failed: ${error}`);
        return this.createResult(action.id, 'failed', logs, `Cache clear failed: ${error}`);
      }
    });

    // Flush queue handler
    this.handlers.set('flush-queue', async (action) => {
      const logs: string[] = [];
      logs.push(`[${new Date().toISOString()}] Flushing queue...`);

      try {
        const ai = action.parameters?.ai as string;
        if (ai) {
          // Request queue flush from backend
          const response = await fetch(`/api/admin/flush-queue`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ai, olderThan: 3600000 }), // Flush tasks older than 1 hour
          });

          if (response.ok) {
            const data = await response.json();
            logs.push(`[${new Date().toISOString()}] Flushed ${data.count || 0} stale tasks`);
            return this.createResult(action.id, 'completed', logs, `Queue flushed for ${ai}`);
          }
        }

        logs.push(`[${new Date().toISOString()}] Queue flush not supported`);
        return this.createResult(action.id, 'skipped', logs, 'Queue flush requires backend support');
      } catch (error) {
        logs.push(`[${new Date().toISOString()}] Queue flush failed: ${error}`);
        return this.createResult(action.id, 'failed', logs, `Queue flush failed: ${error}`);
      }
    });

    // Reset config handler
    this.handlers.set('reset-config', async (action) => {
      const logs: string[] = [];
      logs.push(`[${new Date().toISOString()}] Resetting configuration...`);

      try {
        const configKey = action.parameters?.configKey as string;
        if (configKey) {
          localStorage.removeItem(configKey);
          logs.push(`[${new Date().toISOString()}] Reset: ${configKey}`);
        } else {
          // Reset all NCO config
          const keysToReset: string[] = [];
          for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (key && key.startsWith('nco_')) {
              keysToReset.push(key);
            }
          }
          keysToReset.forEach(key => {
            localStorage.removeItem(key);
            logs.push(`[${new Date().toISOString()}] Reset: ${key}`);
          });
        }

        return this.createResult(action.id, 'completed', logs, 'Configuration reset successful');
      } catch (error) {
        logs.push(`[${new Date().toISOString()}] Config reset failed: ${error}`);
        return this.createResult(action.id, 'failed', logs, `Config reset failed: ${error}`);
      }
    });

    // Run command handler (for backend commands)
    this.handlers.set('run-command', async (action) => {
      const logs: string[] = [];
      logs.push(`[${new Date().toISOString()}] Executing command...`);

      try {
        const command = action.parameters?.command as string;
        if (!command) {
          return this.createResult(action.id, 'failed', logs, 'No command specified');
        }

        // Execute via terminal WebSocket
        const response = await fetch('/api/admin/execute', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ command }),
        });

        if (response.ok) {
          const data = await response.json();
          logs.push(`[${new Date().toISOString()}] Command output: ${data.output || 'Success'}`);
          return this.createResult(action.id, 'completed', logs, 'Command executed successfully');
        }

        logs.push(`[${new Date().toISOString()}] Command execution not supported`);
        return this.createResult(action.id, 'skipped', logs, 'Command execution requires backend support');
      } catch (error) {
        logs.push(`[${new Date().toISOString()}] Command failed: ${error}`);
        return this.createResult(action.id, 'failed', logs, `Command failed: ${error}`);
      }
    });
  }

  /**
   * Execute a repair action
   */
  async executeRepair(action: RepairAction): Promise<RepairResult> {
    // [REMOVED] console.log(`[RepairEngine] Executing repair: ${action.type}`, action);

    const handler = this.handlers.get(action.type);
    if (!handler) {
      const result = this.createResult(
        action.id,
        'failed',
        [`No handler for repair type: ${action.type}`],
        `Repair type not supported: ${action.type}`
      );
      this.addToHistory(result);
      return result;
    }

    try {
      const result = await handler(action);
      this.addToHistory(result);

      // Notify completion
      if (this.onRepairComplete) {
        this.onRepairComplete(result);
      }

      // Show toast notification
      if (result.status === 'completed') {
        toast.success(`Repair completed: ${result.message}`);
      } else if (result.status === 'failed') {
        toast.error(`Repair failed: ${result.message}`);
      }

      return result;
    } catch (error) {
      const result = this.createResult(
        action.id,
        'failed',
        [`Repair execution error: ${error}`],
        `Unexpected error: ${error instanceof Error ? error.message : 'Unknown'}`
      );
      this.addToHistory(result);
      return result;
    }
  }

  /**
   * Execute repairs for multiple issues
   */
  async executeRepairsForIssues(issues: HealthIssue[]): Promise<RepairResult[]> {
    const results: RepairResult[] = [];

    for (const issue of issues) {
      if (issue.autoRepairAvailable && issue.repairAction) {
        // Skip if requires confirmation
        if (issue.repairAction.requiresConfirmation) {
          // [REMOVED] console.log(`[RepairEngine] Skipping repair for ${issue.title} - requires confirmation`);
          continue;
        }

        const result = await this.executeRepair(issue.repairAction);
        results.push(result);

        // Wait between repairs to avoid overwhelming the system
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }

    return results;
  }

  /**
   * Register a custom repair handler
   */
  registerHandler(type: string, handler: RepairHandler) {
    this.handlers.set(type, handler);
  }

  /**
   * Get repair history
   */
  getHistory(): RepairResult[] {
    return [...this.repairHistory];
  }

  /**
   * Clear repair history
   */
  clearHistory() {
    this.repairHistory = [];
  }

  /**
   * Create a repair result
   */
  private createResult(
    actionId: string,
    status: RepairStatus,
    logs: string[],
    message: string
  ): RepairResult {
    return {
      actionId,
      status,
      startedAt: Date.now() - 1000, // Approximate
      completedAt: Date.now(),
      message,
      logs,
    };
  }

  /**
   * Add result to history
   */
  private addToHistory(result: RepairResult) {
    this.repairHistory.unshift(result);
    if (this.repairHistory.length > this.maxHistorySize) {
      this.repairHistory = this.repairHistory.slice(0, this.maxHistorySize);
    }
  }
}

/**
 * Singleton instance
 */
export const repairEngine = new RepairEngine();
