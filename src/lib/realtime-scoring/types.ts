/**
import { List } from 'lucide-react';

 * Real-Time AI Work Scoring System Types
 *
 * Defines types for the real-time scoring system that evaluates
 * AI work based on rule compliance (40%) and work quality (60%).
 *
 * @module realtime-scoring/types
 */

import type { AIProvider } from '../../types/ai-provider';

// ============================================================================
// Work Types
// ============================================================================

/** Types of AI work that can be scored */
export type WorkType = 'task' | 'chat' | 'parallel' | 'discussion' | 'consensus';

/** Task types for AI selection validation */
export type TaskType =
  | 'code_review'
  | 'code_generation'
  | 'bug_fix'
  | 'refactoring'
  | 'documentation'
  | 'testing'
  | 'reasoning'
  | 'general'
  | 'collaboration';

/** Valid title prefixes from KANBAN-BOARD-RULES.md */
export const VALID_TITLE_PREFIXES = ['WD', 'KP', 'UI', 'FIX', 'FEAT', 'TEST', 'PERF', 'SEC'] as const;
export type TitlePrefix = (typeof VALID_TITLE_PREFIXES)[number];

/** Valid workspaces from KANBAN-BOARD-RULES.md */
export const VALID_WORKSPACES = [
  'NCO-Dashboard',
  'nova-web',
  'Computer-Use',
  'test-global',
  'test-global-nco',
] as const;
export type ValidWorkspace = (typeof VALID_WORKSPACES)[number];

/** AI selection criteria from AI-SELECTION-CRITERIA.md */
export const AI_TASK_SELECTION: Record<TaskType, AIProvider[]> = {
  code_review: ['claude-code', 'gemini', 'cursor-agent', 'opencode'],
  code_generation: ['gemini', 'claude-code', 'codex', 'opencode'],
  bug_fix: ['claude-code', 'aider', 'gemini', 'opencode'],
  refactoring: ['claude-code', 'aider', 'gemini', 'opencode'],
  documentation: ['gemini', 'claude-code', 'copilot', 'opencode'],
  testing: ['claude-code', 'codex', 'gemini', 'opencode'],
  reasoning: ['claude-code', 'gemini', 'gemini-api', 'opencode'],
  general: ['gemini', 'claude-code', 'ollama', 'opencode'],
  collaboration: ['claude-code', 'gemini', 'aider', 'opencode'],
};

// ============================================================================
// Rule Compliance Types (40% of total score)
// ============================================================================

/** Individual rule check result */
export interface RuleCheckResult {
  score: number;
  maxScore: number;
  passed: boolean;
  violation?: string;
}

/** Rule compliance score breakdown */
export interface RuleComplianceScore {
  /** Total rule compliance score (0-100) */
  total: number;
  /** Title PREFIX-NUMBER format check (0-25) */
  titleFormat: number;
  /** Valid workspace check (0-25) */
  workspaceValid: number;
  /** AI provider assigned check (0-25) */
  aiAssigned: number;
  /** Valid status transition check (0-15) */
  statusValid: number;
  /** AI selection appropriateness check (0-10) */
  aiSelection: number;
  /** List of violation messages */
  violations: string[];
}

/** Point allocation for rule compliance */
export const RULE_POINTS = {
  titleFormat: 25,
  workspaceValid: 25,
  aiAssigned: 25,
  statusValid: 15,
  aiSelection: 10,
} as const;

// ============================================================================
// Work Quality Types (60% of total score)
// ============================================================================

/** Work quality score breakdown */
export interface WorkQualityScore {
  /** Total quality score (0-100) */
  total: number;
  /** Output quality and coherence (30% weight) */
  quality: number;
  /** Correctness and accuracy (20% weight) */
  accuracy: number;
  /** Coverage of requirements (20% weight) */
  completeness: number;
  /** Format adherence (10% weight) */
  format: number;
  /** Normalized latency score (20% weight) */
  speed: number;
}

/** Quality score weights */
export const QUALITY_WEIGHTS = {
  quality: 0.3,
  accuracy: 0.2,
  completeness: 0.2,
  format: 0.1,
  speed: 0.2,
} as const;

/** Speed scoring thresholds */
export const SPEED_THRESHOLDS = {
  /** Below this = 100 points */
  fastMs: 5000,
  /** Above this = 0 points */
  slowMs: 60000,
} as const;

// ============================================================================
// Combined Score Types
// ============================================================================

/** Score weights for final calculation */
export const SCORE_WEIGHTS = {
  rules: 0.4,
  quality: 0.6,
} as const;

/** Complete AI work score record */
export interface AIWorkScore {
  id: string;
  /** Reference to task_id or message_id */
  workId: string;
  workType: WorkType;
  providerId: AIProvider;
  /** Rule compliance breakdown (40% weight) */
  ruleCompliance: RuleComplianceScore;
  /** Work quality breakdown (60% weight) */
  workQuality: WorkQualityScore;
  /** Final combined score (0-100) */
  totalScore: number;
  /** Score timestamp */
  timestamp: Date;
  /** Additional metadata */
  metadata: WorkMetadata;
}

/** Work metadata for context */
export interface WorkMetadata {
  sessionId?: string;
  workspace?: string;
  taskType?: TaskType;
  latencyMs?: number;
  tokenCount?: number;
  promptPreview?: string;
  responsePreview?: string;
}

// ============================================================================
// Input Types
// ============================================================================

/** Input for scoring a task */
export interface TaskScoreInput {
  taskId: string;
  title?: string;
  workspace?: string;
  ai?: AIProvider;
  prompt?: string;
  response?: string;
  status?: string;
  previousStatus?: string;
  latencyMs?: number;
  tokenCount?: number;
  sessionId?: string;
}

/** Input for scoring a chat message */
export interface ChatScoreInput {
  messageId: string;
  providerId: AIProvider;
  prompt: string;
  response?: string;
  mode: WorkType;
  latencyMs?: number;
  tokenCount?: number;
  sessionId?: string;
  workspace?: string;
}

/** Input for updating an existing score */
export interface ScoreUpdateInput {
  workId: string;
  response?: string;
  latencyMs?: number;
  tokenCount?: number;
  status?: string;
}

// ============================================================================
// Aggregation Types
// ============================================================================

/** Provider ranking entry */
export interface ProviderRanking {
  providerId: AIProvider;
  rank: number;
  totalWorks: number;
  avgTotalScore: number;
  avgRuleScore: number;
  avgQualityScore: number;
  successRate: number;
  violationRate: number;
  bestTaskType?: TaskType;
  lastWorkAt?: Date;
  violations24h: number;
}

/** Provider summary statistics */
export interface ProviderSummary {
  providerId: AIProvider;
  totalWorks: number;
  avgTotalScore: number;
  avgRuleScore: number;
  avgQualityScore: number;
  successRate: number;
  violationRate: number;
  currentRank: number;
  bestTaskType?: TaskType;
  worstTaskType?: TaskType;
  lastWorkAt?: Date;
}

/** Rule violation record */
export interface RuleViolation {
  id: string;
  workScoreId: string;
  providerId: AIProvider;
  violationType: string;
  violationMessage: string;
  severity: 'warning' | 'error';
  createdAt: Date;
}

// ============================================================================
// Event Types
// ============================================================================

/** Score event for real-time updates */
export interface ScoreEvent {
  type: 'score_created' | 'score_updated' | 'rankings_changed';
  score?: AIWorkScore;
  rankings?: ProviderRanking[];
  timestamp: Date;
}

/** Event listener type */
export type ScoreEventListener = (event: ScoreEvent) => void;

// ============================================================================
// API Response Types
// ============================================================================

/** Leaderboard API response */
export interface LeaderboardResponse {
  success: boolean;
  leaderboard: ProviderRanking[];
  lastUpdated: string;
}

/** Recent scores API response */
export interface RecentScoresResponse {
  success: boolean;
  scores: AIWorkScore[];
  total: number;
}

/** Provider scores API response */
export interface ProviderScoresResponse {
  success: boolean;
  providerId: AIProvider;
  summary: ProviderSummary;
  recentScores: AIWorkScore[];
}

/** Violations API response */
export interface ViolationsResponse {
  success: boolean;
  violations: RuleViolation[];
  total: number;
}
