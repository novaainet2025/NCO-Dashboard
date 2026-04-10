/**
 * Kanban Library Exports
 *
 * Provides AI distribution and task scheduling utilities
 * for the Kanban board system.
 */

// AI Distributor
export {
  type DistributionStrategy,
  type TaskCategory,
  getActiveProviders,
  resetRoundRobinIndex,
  detectTaskCategory,
  distributeRoundRobin,
  distributeLoadBalanced,
  distributeBySpecialty,
  distributeAIsEvenly,
  assignMultipleAIs,
  assignMultipleAIsBatch,
  getDistributionStats,
  isDistributionBalanced,
  calculateQueueDepth,
  getBestAIForCategory,
} from './ai-distributor';

// Task Scheduler
export {
  type TaskBatch,
  type DependencyAnalysis,
  type ExecutionPlan,
  buildDependencyGraph,
  canExecute,
  getNextBatch,
  createExecutionPlan,
  resolveDependencies,
  detectCircularDependencies,
  getExecutionStatus,
  analyzeReadyTasks,
} from './task-scheduler';

// Task Safety (안전한 실행 검증)
export {
  type DependencyCheckResult,
  type SafetyCheckResult,
  checkDependencies,
  checkMultipleDependencies,
  acquireExecutionLock,
  releaseExecutionLock,
  isTaskLocked,
  cleanupExpiredLocks,
  checkRateLimit,
  markRateLimited,
  clearRateLimit,
  selectBestAvailableAI,
  performSafetyCheck,
  performBatchSafetyCheck,
  initializeSafetyModule,
  shutdownSafetyModule,
} from './task-safety';

// Task State Machine (상태 머신, 하트비트, 에러 분류, 적응형 임계값)
export {
  // State Machine
  VALID_TRANSITIONS,
  type TransitionReason,
  isValidTransition,
  validateTransition,
  createTransitionMetadata,
  // Heartbeat System
  type HeartbeatConfig,
  type TaskHeartbeat,
  DEFAULT_HEARTBEAT_CONFIG,
  heartbeatRegistry,
  // Error Classification
  type ErrorCategory,
  type ClassifiedError,
  classifyError,
  calculateBackoffDelay,
  // Adaptive Thresholds
  type TaskTypeThresholds,
  inferTaskType,
  getAdaptiveThresholds,
  isTaskStuck,
  // Recovery
  type RecoveryStrategy,
  getRecoveryStrategy,
} from './task-state-machine';
