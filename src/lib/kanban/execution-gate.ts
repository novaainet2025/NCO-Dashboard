
import { AIProvider } from '@/types/ai-provider';

import { taskLogger } from '../logger';
const CONFIG = {
  MAX_CONCURRENT_GLOBAL: 3,
  MAX_CONCURRENT_PER_PROVIDER: 2,
  START_DELAY_MS: 1500,
};

interface ExecutionState {
  runningTasks: Set<string>;
  runningByProvider: Map<AIProvider, Set<string>>;
  lastStartTime: number;
}

const state: ExecutionState = {
  runningTasks: new Set(),
  runningByProvider: new Map(),
  lastStartTime: 0,
};

const queue: Array<{
  taskId: string;
  provider: AIProvider;
  resolve: (value: boolean) => void;
}> = [];

function canStart(provider: AIProvider): boolean {
  if (state.runningTasks.size >= CONFIG.MAX_CONCURRENT_GLOBAL) {
    return false;
  }

  const providerCount = state.runningByProvider.get(provider)?.size || 0;
  if (providerCount >= CONFIG.MAX_CONCURRENT_PER_PROVIDER) {
    return false;
  }

  const now = Date.now();
  if (now - state.lastStartTime < CONFIG.START_DELAY_MS) {
    return false;
  }

  return true;
}

function processQueue() {
  if (queue.length === 0) return;

  const nextIdx = queue.findIndex(item => canStart(item.provider));
  
  if (nextIdx !== -1) {
    const [item] = queue.splice(nextIdx, 1);
    
    state.runningTasks.add(item.taskId);
    
    if (!state.runningByProvider.has(item.provider)) {
      state.runningByProvider.set(item.provider, new Set());
    }
    state.runningByProvider.get(item.provider)!.add(item.taskId);
    
    state.lastStartTime = Date.now();
    
    taskLogger.info(`[ExecutionGate] Starting task ${item.taskId} (Active: ${state.runningTasks.size})`);
    item.resolve(true);

    setTimeout(processQueue, CONFIG.START_DELAY_MS);
  }
}

export function waitForExecutionSlot(taskId: string, provider: AIProvider = 'claude-code'): Promise<boolean> {
  return new Promise((resolve) => {
    if (state.runningTasks.has(taskId)) {
      resolve(true);
      return;
    }

    queue.push({ taskId, provider, resolve });
    taskLogger.info(`[ExecutionGate] Task ${taskId} queued. Position: ${queue.length}`);
    
    processQueue();
  });
}

export function releaseExecutionSlot(taskId: string, provider: AIProvider = 'claude-code'): void {
  const wasRunning = state.runningTasks.delete(taskId);
  
  if (wasRunning) {
    const providerSet = state.runningByProvider.get(provider);
    if (providerSet) {
      providerSet.delete(taskId);
    }
    taskLogger.info(`[ExecutionGate] Task ${taskId} finished. Slot released. (Active: ${state.runningTasks.size})`);
    
    setTimeout(processQueue, 500);
  }
}

export function getExecutionStats() {
  return {
    active: state.runningTasks.size,
    queued: queue.length,
    byProvider: Object.fromEntries(
      Array.from(state.runningByProvider.entries()).map(([k, v]) => [k, v.size])
    )
  };
}
