/**
 * Hooks Index - Centralized Hook Exports
 *
 * This file provides a single import point for all custom hooks.
 * Organized by domain for easier discovery.
 */

// ==================================================
// NCO Task Hooks
// ==================================================

export { useNCOTask } from './useNCOTask';
export type { UseNCOTaskOptions, UseNCOTaskReturn } from './useNCOTask';

// ==================================================
// AI Status Hooks (CENTRALIZED - v2.0)
// ==================================================

// PRIMARY: Single source of truth for all AI provider status
export {
  useNCOAIStatus,
  useProviderStatus,
  useWorkingProviders,
  useAIStatusSummary,
} from './useNCOAIStatus';
export type {
  AIProviderStatusInfo,
  AIStatusSummary,
  ActiveTaskInfo,
  AIProviderStatusType,
} from './useNCOAIStatus';

// ==================================================
// Daemon Status Hooks (Legacy - use useNCOAIStatus instead)
// ==================================================

// Primary: Centralized daemon store access
export { useDaemonStore } from './useDaemonStore';
export type { UseDaemonStoreReturn } from './useDaemonStore';

// Re-export types from daemon store
export type { DaemonInfo, WorkspaceWithDaemons, DaemonStoreState } from './useDaemonStore';

// ==================================================
// Chat Hooks
// ==================================================

// Phase 4: Session Management
export { useChatSession } from './useChatSession';
export type { ChatSession, UseChatSessionOptions, ChatSessionState, ChatSessionActions } from './useChatSession';
// Note: ChatMessage is exported from @/types/chat, not from useChatSession

// ==================================================
// Task Management Hooks
// ==================================================

export { useTaskMetadata } from './useTaskMetadata';

// ==================================================
// File & UI Hooks
// ==================================================

export { useDragFile, useDropZone, formatFilePath, extractFileReferences, isDraggableElement } from './useFileDragDrop';
export type { FileNode, FileDragData, FileDropCallback } from './useFileDragDrop';

// ==================================================
// System & Health Hooks
// ==================================================

export { useHealthcare } from './useHealthcare';

export { useProviderHealth, useProviderHealthStatus, useSystemHealth } from './useProviderHealth';
export type {
  UseProviderHealthOptions,
  ProviderHealthResult,
  AllProvidersHealthResult,
} from './useProviderHealth';

// ==================================================
// Rate Limit Hooks
// ==================================================

export { useRateLimitHistory, useProviderRateLimitHistory } from './useRateLimitHistory';
export type { UseRateLimitHistoryOptions, UseRateLimitHistoryReturn } from './useRateLimitHistory';

// Central rate limits for unified chat
export { useCentralRateLimits, formatTimeRemaining, getStatusColor, getStatusLabel } from './useCentralRateLimits';
export type { AIProviderStatus as RateLimitAIProviderStatus, CentralRateLimitsState, CentralRateLimitsActions, UseCentralRateLimitsReturn } from './useCentralRateLimits';

// ==================================================
// Performance Monitoring Hooks
// ==================================================

export { useComponentPerformance, getComponentMetrics, getAllComponentMetrics, clearComponentMetrics, getSlowestComponents, exportComponentMetrics } from './useComponentPerformance';
export type { RenderMetrics } from './useComponentPerformance';

// ==================================================
// Preview Sync Hooks
// ==================================================

export { usePreviewSync, usePreviewSyncWithDiff } from './usePreviewSync';
export type {
  PreviewContent,
  PreviewSyncState,
  PreviewSyncActions,
  UsePreviewSyncOptions,
  UsePreviewSyncReturn,
  DiffInfo,
  UsePreviewSyncWithDiffReturn,
} from './usePreviewSync';

// ==================================================
// Shared Hooks (from shared/ directory)
// ==================================================

export { useTaskStatus } from './shared/useTaskStatus';
export type { UseTaskStatusOptions, UseTaskStatusReturn } from './shared/useTaskStatus';

// ==================================================
// Benchmark Hooks
// ==================================================

export {
  useBenchmarkTestCases,
  useBenchmarkRuns,
  useBenchmarkRunDetail,
  useBenchmarkLeaderboard,
  useCollaborationMatrix,
  useProviderBenchmarkSummary,
  useBenchmarkCategoryStats,
  useStartBenchmark,
  useCancelBenchmark,
  useQuickTest,
  useCreateTestCase,
  useBenchmarkDashboard,
  getScoreColor,
  getRankColor,
  getRankMedal,
  formatCategoryName,
  formatCollaborationMode,
  formatBenchmarkMode,
  getSynergyColor,
  formatProviderName,
  getTimeSince,
} from './useBenchmark';

// ==================================================
// Auto-Collaboration Hooks
// ==================================================

export { useAutoCollaboration, useCollaborationWatcher } from './useAutoCollaboration';
export type {
  UseAutoCollaborationOptions,
  UseAutoCollaborationReturn,
} from './useAutoCollaboration';

// ==================================================
// Real-time Scoring Hooks
// ==================================================

export {
  useRealtimeScores,
  useProviderScores,
  useScoreLeaderboard,
} from './useRealtimeScores';
export type {
  ProviderRanking,
  RuleViolation,
  ScoringStats,
  RecentScore,
  UseRealtimeScoresOptions,
  UseRealtimeScoresResult,
  UseProviderScoresOptions,
} from './useRealtimeScores';

// ==================================================
// Real-time Discussion Hooks (Phase 4)
// ==================================================

export { useRealtimeDiscussion } from './useRealtimeDiscussion';
export type {
  UseRealtimeDiscussionOptions,
  UseRealtimeDiscussionReturn,
  ConnectionState,
} from './useRealtimeDiscussion';

// useDiscussionMetrics removed - metrics integrated into useRealtimeDiscussion

// ==================================================
// Learning WebSocket Hooks
// ==================================================

