/**
 * AI Distributor for Kanban Tasks
 *
 * Distributes tasks evenly across NCO AI providers using various strategies:
 * - round-robin: Simple cycling through AIs
 * - load-balanced: Based on current queue depth per AI
 * - specialty-based: Match task type to AI strengths
 */

import type { AIProvider } from '@/types/app';
import type { KanbanTask, AIProviderInfo } from '@/components/kanban/types';
import { AI_PROVIDERS } from '@/components/kanban/types';

import { taskLogger } from '../logger';
// Distribution strategy types
export type DistributionStrategy = 'round-robin' | 'load-balanced' | 'specialty-based';

// AI specialty categories
export type TaskCategory =
  | 'code_generation'
  | 'code_review'
  | 'bug_fix'
  | 'refactoring'
  | 'documentation'
  | 'testing'
  | 'architecture'
  | 'general';

// AI Provider specialties mapping
const AI_SPECIALTIES: Record<AIProvider, TaskCategory[]> = {
  'claude-code': ['code_review', 'bug_fix', 'architecture', 'general'],
  'opencode': ['code_generation', 'refactoring', 'general'],
  'gemini': ['code_generation', 'documentation', 'general'],
  'gemini-api': ['code_generation', 'documentation', 'general'],
  'codex': ['code_generation', 'testing', 'general'],
  'aider': ['refactoring', 'bug_fix', 'code_review'],
  'cursor-agent': ['code_generation', 'refactoring', 'general'],
  'copilot': ['code_generation', 'testing', 'general'],
  'ollama': ['general', 'documentation', 'testing'],
};

// AI Provider scores for quality-weighted distribution
const AI_SCORES: Record<AIProvider, number> = {
  'claude-code': 95,
  'opencode': 90,
  'gemini': 85,
  'gemini-api': 85,
  'codex': 83,
  'aider': 82,
  'cursor-agent': 78,
  'copilot': 75,
  'ollama': 70,
};

// Queue state tracker
interface AIQueueState {
  provider: AIProvider;
  pendingCount: number;
  inProgressCount: number;
  lastAssignedAt?: number;
}

// Global state for round-robin index
let roundRobinIndex = 0;

/**
 * Get active AI providers (not rate limited or disabled)
 */
export function getActiveProviders(
  providers: AIProviderInfo[] = AI_PROVIDERS
): AIProvider[] {
  return providers
    .filter(p => p.status === 'active')
    .map(p => p.id);
}

/**
 * Reset round-robin index (useful for testing or fresh start)
 */
export function resetRoundRobinIndex(): void {
  roundRobinIndex = 0;
}

/**
 * Detect task category from title, description, or tags
 */
export function detectTaskCategory(task: Partial<KanbanTask>): TaskCategory {
  const text = `${task.title || ''} ${task.description || ''} ${task.prompt || ''}`.toLowerCase();
  const tags = task.tags?.map(t => t.toLowerCase()) || [];

  // Check for specific keywords
  if (text.includes('review') || text.includes('검토') || tags.includes('review')) {
    return 'code_review';
  }
  if (text.includes('bug') || text.includes('fix') || text.includes('버그') || tags.includes('bug')) {
    return 'bug_fix';
  }
  if (text.includes('refactor') || text.includes('리팩토링') || tags.includes('refactor')) {
    return 'refactoring';
  }
  if (text.includes('test') || text.includes('테스트') || tags.includes('test')) {
    return 'testing';
  }
  if (text.includes('doc') || text.includes('문서') || tags.includes('documentation')) {
    return 'documentation';
  }
  if (text.includes('architect') || text.includes('설계') || text.includes('design') || tags.includes('architecture')) {
    return 'architecture';
  }
  if (text.includes('generate') || text.includes('create') || text.includes('implement') || text.includes('생성') || text.includes('구현')) {
    return 'code_generation';
  }

  return 'general';
}

/**
 * Round-robin distribution - cycles through available AIs
 */
export function distributeRoundRobin(
  tasks: Partial<KanbanTask>[],
  availableAIs: AIProvider[] = getActiveProviders()
): Partial<KanbanTask>[] {
  if (availableAIs.length === 0) {
    taskLogger.warn('[AIDistributor] No active AIs available');
    return tasks;
  }

  return tasks.map(task => {
    const assignedTo = availableAIs[roundRobinIndex % availableAIs.length];
    roundRobinIndex++;
    return {
      ...task,
      assignedTo,
    };
  });
}

/**
 * Calculate queue depth for each AI based on existing tasks
 */
export function calculateQueueDepth(
  existingTasks: KanbanTask[],
  availableAIs: AIProvider[]
): AIQueueState[] {
  const stateMap = new Map<AIProvider, AIQueueState>();

  // Initialize all providers
  for (const provider of availableAIs) {
    stateMap.set(provider, {
      provider,
      pendingCount: 0,
      inProgressCount: 0,
    });
  }

  // Count tasks per provider
  for (const task of existingTasks) {
    const provider = task.assignedTo;
    if (provider && stateMap.has(provider)) {
      const state = stateMap.get(provider)!;
      if (task.status === 'pending') {
        state.pendingCount++;
      } else if (task.status === 'in_progress') {
        state.inProgressCount++;
      }
    }
  }

  return Array.from(stateMap.values());
}

/**
 * Load-balanced distribution - assigns to AI with lowest queue depth
 */
export function distributeLoadBalanced(
  tasks: Partial<KanbanTask>[],
  existingTasks: KanbanTask[] = [],
  availableAIs: AIProvider[] = getActiveProviders()
): Partial<KanbanTask>[] {
  if (availableAIs.length === 0) {
    taskLogger.warn('[AIDistributor] No active AIs available');
    return tasks;
  }

  // Track assignments as we go
  const assignmentCounts = new Map<AIProvider, number>();
  for (const ai of availableAIs) {
    assignmentCounts.set(ai, 0);
  }

  // Count existing pending/in_progress tasks
  for (const task of existingTasks) {
    if (task.assignedTo && assignmentCounts.has(task.assignedTo)) {
      if (task.status === 'pending' || task.status === 'in_progress') {
        assignmentCounts.set(
          task.assignedTo,
          assignmentCounts.get(task.assignedTo)! + 1
        );
      }
    }
  }

  return tasks.map(task => {
    // Find AI with lowest current count
    let minCount = Infinity;
    let selectedAI: AIProvider = availableAIs[0];

    for (const [ai, count] of assignmentCounts) {
      if (count < minCount) {
        minCount = count;
        selectedAI = ai;
      }
    }

    // Update count for this AI
    assignmentCounts.set(selectedAI, minCount + 1);

    return {
      ...task,
      assignedTo: selectedAI,
    };
  });
}

/**
 * Get best AI for a specific task category
 */
export function getBestAIForCategory(
  category: TaskCategory,
  availableAIs: AIProvider[] = getActiveProviders()
): AIProvider {
  // Filter AIs that specialize in this category
  const specialistAIs = availableAIs.filter(ai =>
    AI_SPECIALTIES[ai]?.includes(category)
  );

  if (specialistAIs.length === 0) {
    // No specialist found, return highest scored available AI
    return availableAIs.sort((a, b) =>
      (AI_SCORES[b] || 0) - (AI_SCORES[a] || 0)
    )[0] || 'claude-code';
  }

  // Return highest scored specialist
  return specialistAIs.sort((a, b) =>
    (AI_SCORES[b] || 0) - (AI_SCORES[a] || 0)
  )[0];
}

/**
 * Specialty-based distribution - matches task type to AI strengths
 */
export function distributeBySpecialty(
  tasks: Partial<KanbanTask>[],
  availableAIs: AIProvider[] = getActiveProviders()
): Partial<KanbanTask>[] {
  if (availableAIs.length === 0) {
    taskLogger.warn('[AIDistributor] No active AIs available');
    return tasks;
  }

  // Track assignments to avoid overloading a single specialist
  const assignmentCounts = new Map<AIProvider, number>();
  for (const ai of availableAIs) {
    assignmentCounts.set(ai, 0);
  }

  const maxPerAI = Math.ceil(tasks.length / availableAIs.length) + 1;

  return tasks.map(task => {
    const category = detectTaskCategory(task);

    // Get specialists that aren't overloaded
    const availableSpecialists = availableAIs.filter(ai => {
      const isSpecialist = AI_SPECIALTIES[ai]?.includes(category);
      const notOverloaded = (assignmentCounts.get(ai) || 0) < maxPerAI;
      return isSpecialist && notOverloaded;
    });

    let selectedAI: AIProvider;

    if (availableSpecialists.length > 0) {
      // Choose highest scored specialist
      selectedAI = availableSpecialists.sort((a, b) =>
        (AI_SCORES[b] || 0) - (AI_SCORES[a] || 0)
      )[0];
    } else {
      // Fallback to least loaded AI
      let minCount = Infinity;
      selectedAI = availableAIs[0];
      for (const [ai, count] of assignmentCounts) {
        if (count < minCount) {
          minCount = count;
          selectedAI = ai;
        }
      }
    }

    assignmentCounts.set(selectedAI, (assignmentCounts.get(selectedAI) || 0) + 1);

    return {
      ...task,
      assignedTo: selectedAI,
    };
  });
}

/**
 * Main distribution function - unified interface for all strategies
 */
export function distributeAIsEvenly(
  tasks: Partial<KanbanTask>[],
  availableAIs: AIProvider[] = getActiveProviders(),
  strategy: DistributionStrategy = 'round-robin',
  existingTasks: KanbanTask[] = []
): Partial<KanbanTask>[] {
  if (tasks.length === 0) {
    return [];
  }

  taskLogger.info(`[AIDistributor] Distributing ${tasks.length} tasks using ${strategy} strategy`);

  switch (strategy) {
    case 'round-robin':
      return distributeRoundRobin(tasks, availableAIs);

    case 'load-balanced':
      return distributeLoadBalanced(tasks, existingTasks, availableAIs);

    case 'specialty-based':
      return distributeBySpecialty(tasks, availableAIs);

    default:
      taskLogger.warn(`[AIDistributor] Unknown strategy: ${strategy}, falling back to round-robin`);
      return distributeRoundRobin(tasks, availableAIs);
  }
}

/**
 * Distribute for multi-AI parallel execution
 * Assigns multiple AIs to a single task for parallel processing
 */
export function assignMultipleAIs(
  task: Partial<KanbanTask>,
  count: number = 3,
  availableAIs: AIProvider[] = getActiveProviders(),
  prioritizeSpecialists: boolean = true
): Partial<KanbanTask> {
  if (availableAIs.length === 0) {
    return task;
  }

  const assignedCount = Math.min(count, availableAIs.length);
  let selectedAIs: AIProvider[];

  if (prioritizeSpecialists) {
    const category = detectTaskCategory(task);

    // Sort by: specialists first, then by score
    const sortedAIs = [...availableAIs].sort((a, b) => {
      const aIsSpecialist = AI_SPECIALTIES[a]?.includes(category) ? 1 : 0;
      const bIsSpecialist = AI_SPECIALTIES[b]?.includes(category) ? 1 : 0;

      if (aIsSpecialist !== bIsSpecialist) {
        return bIsSpecialist - aIsSpecialist; // Specialists first
      }

      return (AI_SCORES[b] || 0) - (AI_SCORES[a] || 0); // Then by score
    });

    selectedAIs = sortedAIs.slice(0, assignedCount);
  } else {
    // Just take top scored AIs
    selectedAIs = [...availableAIs]
      .sort((a, b) => (AI_SCORES[b] || 0) - (AI_SCORES[a] || 0))
      .slice(0, assignedCount);
  }

  return {
    ...task,
    assignedTo: selectedAIs[0], // Primary AI
    assignedAIs: selectedAIs,   // All assigned AIs
    executionMode: 'parallel',  // Default to parallel mode
  };
}

/**
 * Batch assign multiple AIs to multiple tasks
 * Each task gets multiple AIs for parallel processing
 */
export function assignMultipleAIsBatch(
  tasks: Partial<KanbanTask>[],
  aisPerTask: number = 3,
  availableAIs: AIProvider[] = getActiveProviders()
): Partial<KanbanTask>[] {
  return tasks.map(task =>
    assignMultipleAIs(task, aisPerTask, availableAIs)
  );
}

/**
 * Get distribution statistics
 */
export function getDistributionStats(tasks: KanbanTask[]): Record<AIProvider, number> {
  const stats: Record<string, number> = {};

  for (const task of tasks) {
    if (task.assignedTo) {
      stats[task.assignedTo] = (stats[task.assignedTo] || 0) + 1;
    }
  }

  return stats as Record<AIProvider, number>;
}

/**
 * Check if distribution is balanced (no AI has more than maxDiff tasks more than average)
 */
export function isDistributionBalanced(
  tasks: KanbanTask[],
  maxDiff: number = 2
): boolean {
  const stats = getDistributionStats(tasks);
  const counts = Object.values(stats);

  if (counts.length === 0) return true;

  const avg = counts.reduce((a, b) => a + b, 0) / counts.length;

  return counts.every(count => Math.abs(count - avg) <= maxDiff);
}
