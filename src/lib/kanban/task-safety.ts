/**
 * Task Safety Module
 *
 * 태스크 실행 전 안전성 검증을 담당합니다.
 * - 의존성 검증
 * - 실행 락 관리
 * - Rate limit 상태 확인
 * - AI 자동 전환 로직
 */

import type { KanbanTask } from '@/components/kanban/types';
import type { AIProvider } from '@/types/ai-provider';
import { PROVIDER_FALLBACK_MAP, AI_PROVIDER_PRIORITY } from '@/types/ai-provider';
import { canExecute, buildDependencyGraph } from './task-scheduler';

import { taskLogger } from '../logger';
// ============================================
// 1. 의존성 검증
// ============================================

export interface DependencyCheckResult {
  canExecute: boolean;
  blockedBy: string[];
  blockerTitles: string[];
  reason: string;
}

/**
 * 태스크 실행 전 의존성을 검증합니다.
 * @param task 실행하려는 태스크
 * @param allTasks 전체 태스크 목록
 * @returns 실행 가능 여부와 차단 정보
 */
export function checkDependencies(
  task: KanbanTask,
  allTasks: KanbanTask[]
): DependencyCheckResult {
  const completedIds = new Set(
    allTasks.filter(t => t.status === 'completed').map(t => t.id)
  );

  const graph = buildDependencyGraph(allTasks);
  const analysis = graph.get(task.id);

  if (!analysis) {
    return {
      canExecute: true,
      blockedBy: [],
      blockerTitles: [],
      reason: 'OK',
    };
  }

  const blockedBy = analysis.blockedBy.filter(id => !completedIds.has(id));
  const blockerTitles = blockedBy.map(id => {
    const blocker = allTasks.find(t => t.id === id);
    return blocker?.title || id.slice(0, 8);
  });

  if (blockedBy.length > 0) {
    return {
      canExecute: false,
      blockedBy,
      blockerTitles,
      reason: `의존성 미충족: ${blockerTitles.slice(0, 3).join(', ')}${blockedBy.length > 3 ? ` 외 ${blockedBy.length - 3}개` : ''}`,
    };
  }

  return {
    canExecute: true,
    blockedBy: [],
    blockerTitles: [],
    reason: 'OK',
  };
}

/**
 * 여러 태스크의 의존성을 한번에 검증합니다.
 */
export function checkMultipleDependencies(
  tasks: KanbanTask[],
  allTasks: KanbanTask[]
): Map<string, DependencyCheckResult> {
  const results = new Map<string, DependencyCheckResult>();

  for (const task of tasks) {
    results.set(task.id, checkDependencies(task, allTasks));
  }

  return results;
}

// ============================================
// 2. 실행 락 관리
// ============================================

// 전역 실행 락 (메모리 기반)
const executionLocks = new Map<string, {
  acquiredAt: number;
  acquiredBy: string;
  timeout: number;
}>();

// 락 기본 타임아웃 (3분)
const DEFAULT_LOCK_TIMEOUT_MS = 3 * 60 * 1000;

/**
 * 태스크 실행 락을 획득합니다.
 */
export function acquireExecutionLock(
  taskId: string,
  acquiredBy: string = 'system',
  timeout: number = DEFAULT_LOCK_TIMEOUT_MS
): boolean {
  const existing = executionLocks.get(taskId);
  const now = Date.now();

  // 기존 락이 있고 만료되지 않았으면 획득 실패
  if (existing && (now - existing.acquiredAt) < existing.timeout) {
    taskLogger.warn(`[TaskSafety] Lock acquisition failed for ${taskId}: held by ${existing.acquiredBy}`);
    return false;
  }

  // 만료된 락이 있으면 제거
  if (existing) {
    taskLogger.info(`[TaskSafety] Expired lock released for ${taskId}`);
  }

  // 새 락 획득
  executionLocks.set(taskId, {
    acquiredAt: now,
    acquiredBy,
    timeout,
  });

  taskLogger.info(`[TaskSafety] Lock acquired for ${taskId} by ${acquiredBy}`);
  return true;
}

/**
 * 태스크 실행 락을 해제합니다.
 */
export function releaseExecutionLock(taskId: string): void {
  if (executionLocks.has(taskId)) {
    executionLocks.delete(taskId);
    taskLogger.info(`[TaskSafety] Lock released for ${taskId}`);
  }
}

/**
 * 태스크가 현재 실행 중인지 확인합니다.
 */
export function isTaskLocked(taskId: string): boolean {
  const lock = executionLocks.get(taskId);
  if (!lock) return false;

  const now = Date.now();
  if ((now - lock.acquiredAt) >= lock.timeout) {
    // 만료된 락 자동 해제
    executionLocks.delete(taskId);
    return false;
  }

  return true;
}

/**
 * 모든 만료된 락을 정리합니다.
 */
export function cleanupExpiredLocks(): number {
  const now = Date.now();
  let cleaned = 0;

  for (const [taskId, lock] of executionLocks.entries()) {
    if ((now - lock.acquiredAt) >= lock.timeout) {
      executionLocks.delete(taskId);
      cleaned++;
    }
  }

  if (cleaned > 0) {
    taskLogger.info(`[TaskSafety] Cleaned up ${cleaned} expired locks`);
  }

  return cleaned;
}

// ============================================
// 3. Rate Limit 상태 확인 및 AI 전환
// ============================================

// Rate limit 캐시 (1분간 유효)
const rateLimitCache = new Map<AIProvider, {
  isLimited: boolean;
  checkedAt: number;
  retryAfter?: number;
}>();

const RATE_LIMIT_CACHE_TTL_MS = 60 * 1000; // 1분

let bulkRateLimitRequest: Promise<Record<string, any>> | null = null;

export async function checkRateLimit(provider: AIProvider): Promise<{
  isLimited: boolean;
  retryAfter?: number;
}> {
  const now = Date.now();
  const cached = rateLimitCache.get(provider);

  if (cached && (now - cached.checkedAt) < RATE_LIMIT_CACHE_TTL_MS) {
    return { isLimited: cached.isLimited, retryAfter: cached.retryAfter };
  }

  if (!bulkRateLimitRequest) {
    bulkRateLimitRequest = fetch('/api/rate-limits')
      .then(res => {
        if (!res.ok) throw new Error(`Status ${res.status}`);
        return res.json();
      })
      .catch(err => {
        taskLogger.warn('[TaskSafety] Failed to fetch rate limits:', err);
        return {}; 
      })
      .finally(() => {
        setTimeout(() => { bulkRateLimitRequest = null; }, 1000);
      });
  }

  try {
    const data = await bulkRateLimitRequest;
    
    const limits = data.limits || data;
    const providerLimit = limits[provider];

    const result = {
      isLimited: providerLimit?.isLimited || false,
      retryAfter: providerLimit?.retryAfter,
    };

    rateLimitCache.set(provider, {
      ...result,
      checkedAt: now,
    });
    
    if (limits && typeof limits === 'object') {
      Object.keys(limits).forEach(key => {
        if (key !== provider) {
          rateLimitCache.set(key as AIProvider, {
            isLimited: limits[key]?.isLimited || false,
            retryAfter: limits[key]?.retryAfter,
            checkedAt: now
          });
        }
      });
    }

    return result;
  } catch (error) {
    return { isLimited: false };
  }
}

/**
 * Rate limit 상태를 기록합니다.
 */
export function markRateLimited(provider: AIProvider, retryAfter?: number): void {
  rateLimitCache.set(provider, {
    isLimited: true,
    checkedAt: Date.now(),
    retryAfter,
  });
  taskLogger.info(`[TaskSafety] Marked ${provider} as rate limited${retryAfter ? ` (retry after ${retryAfter}s)` : ''}`);
}

/**
 * Rate limit 상태를 해제합니다.
 */
export function clearRateLimit(provider: AIProvider): void {
  rateLimitCache.delete(provider);
  taskLogger.info(`[TaskSafety] Cleared rate limit for ${provider}`);
}

// ============================================
// 4. AI 자동 전환 로직
// ============================================

/**
 * 사용 가능한 최적의 AI를 선택합니다.
 * Rate limit 상태와 우선순위를 고려합니다.
 */
export async function selectBestAvailableAI(
  preferredAI: AIProvider,
  taskCategory?: string
): Promise<AIProvider> {
  // 선호 AI의 rate limit 확인
  const primaryStatus = await checkRateLimit(preferredAI);

  if (!primaryStatus.isLimited) {
    return preferredAI;
  }

  taskLogger.info(`[TaskSafety] ${preferredAI} is rate limited, searching for fallback...`);

  // 1. 먼저 설정된 폴백 확인
  const configuredFallback = PROVIDER_FALLBACK_MAP[preferredAI];
  if (configuredFallback) {
    const fallbackStatus = await checkRateLimit(configuredFallback);
    if (!fallbackStatus.isLimited) {
      taskLogger.info(`[TaskSafety] Using configured fallback: ${configuredFallback}`);
      return configuredFallback;
    }
  }

  // 2. 우선순위별로 사용 가능한 AI 찾기
  const sortedProviders = Object.entries(AI_PROVIDER_PRIORITY)
    .sort((a, b) => (b[1] as number) - (a[1] as number))
    .map(([provider]) => provider as AIProvider);

  for (const provider of sortedProviders) {
    if (provider === preferredAI) continue;

    const status = await checkRateLimit(provider);
    if (!status.isLimited) {
      taskLogger.info(`[TaskSafety] Found available provider: ${provider}`);
      return provider;
    }
  }

  // 3. 모든 AI가 제한된 경우 원래 AI 반환 (재시도 대기)
  taskLogger.warn(`[TaskSafety] All providers rate limited, returning original: ${preferredAI}`);
  return preferredAI;
}

// ============================================
// 5. 종합 안전 검사
// ============================================

export interface SafetyCheckResult {
  canExecute: boolean;
  warnings: string[];
  errors: string[];
  suggestedAI?: AIProvider;
  dependencyIssue?: DependencyCheckResult;
}

/**
 * 태스크 실행 전 종합 안전 검사를 수행합니다.
 */
export async function performSafetyCheck(
  task: KanbanTask,
  allTasks: KanbanTask[],
  options: {
    enforceDepencies?: boolean; // 의존성 강제 (기본: true)
    allowLocked?: boolean; // 락된 태스크 허용 (기본: false)
    autoSwitchAI?: boolean; // AI 자동 전환 (기본: true)
  } = {}
): Promise<SafetyCheckResult> {
  const {
    enforceDepencies = true,
    allowLocked = false,
    autoSwitchAI = true,
  } = options;

  const result: SafetyCheckResult = {
    canExecute: true,
    warnings: [],
    errors: [],
  };

  // 1. 락 확인
  if (!allowLocked && isTaskLocked(task.id)) {
    result.canExecute = false;
    result.errors.push('태스크가 이미 실행 중입니다.');
  }

  // 2. 의존성 확인
  const depCheck = checkDependencies(task, allTasks);
  result.dependencyIssue = depCheck;

  if (!depCheck.canExecute) {
    if (enforceDepencies) {
      result.canExecute = false;
      result.errors.push(depCheck.reason);
    } else {
      result.warnings.push(`의존성 미충족 (무시됨): ${depCheck.reason}`);
    }
  }

  // 3. AI 상태 확인 및 자동 전환
  const assignedAI = (task.assignedTo as AIProvider) || 'claude-code';
  const rateStatus = await checkRateLimit(assignedAI);

  if (rateStatus.isLimited) {
    result.warnings.push(`${assignedAI}가 rate limit 상태입니다.`);

    if (autoSwitchAI) {
      result.suggestedAI = await selectBestAvailableAI(assignedAI);
      if (result.suggestedAI !== assignedAI) {
        result.warnings.push(`AI를 ${result.suggestedAI}로 전환합니다.`);
      }
    }
  }

  return result;
}

/**
 * Batch safety check options
 */
interface BatchSafetyCheckOptions {
  checkDependencies?: boolean;
  checkRateLimits?: boolean;
  checkLocks?: boolean;
  allowPartialBatch?: boolean;
}

/**
 * 배치 실행 전 안전 검사를 수행합니다.
 */
export async function performBatchSafetyCheck(
  tasks: KanbanTask[],
  allTasks: KanbanTask[],
  options: BatchSafetyCheckOptions = {}
): Promise<Array<{ safe: boolean; task: KanbanTask; reason?: string; blockedByTasks?: string[] }>> {
  const {
    checkDependencies = true,
    checkRateLimits = true,
    checkLocks = true,
  } = options;

  const results: Array<{ safe: boolean; task: KanbanTask; reason?: string; blockedByTasks?: string[] }> = [];

  for (const task of tasks) {
    const check = await performSafetyCheck(task, allTasks, {
      enforceDepencies: checkDependencies,
      allowLocked: !checkLocks,
      autoSwitchAI: false,
    });

    if (check.canExecute) {
      results.push({ safe: true, task });
    } else {
      // Extract blocked task IDs from dependency issue if available
      const blockedByTasks = check.dependencyIssue?.blockedBy || [];
      results.push({
        safe: false,
        task,
        reason: check.errors.join(', ') || 'Unknown error',
        blockedByTasks,
      });
    }
  }

  return results;
}

// ============================================
// 6. 초기화 및 정리
// ============================================

// 주기적 락 정리 (5분마다)
let cleanupInterval: ReturnType<typeof setInterval> | null = null;

export function initializeSafetyModule(): void {
  if (cleanupInterval) return;

  cleanupInterval = setInterval(() => {
    cleanupExpiredLocks();
  }, 5 * 60 * 1000);

  taskLogger.info('[TaskSafety] Safety module initialized');
}

export function shutdownSafetyModule(): void {
  if (cleanupInterval) {
    clearInterval(cleanupInterval);
    cleanupInterval = null;
  }

  executionLocks.clear();
  rateLimitCache.clear();

  taskLogger.info('[TaskSafety] Safety module shutdown');
}
