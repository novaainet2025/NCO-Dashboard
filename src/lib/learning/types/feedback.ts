/**
import { User } from 'lucide-react';

 * Feedback Types for Learning System
 *
 * @module learning/types/feedback
 */

import type { AIProvider, FeedbackType, FeedbackReferenceType } from './index';
import type { PreventionRule } from './rules';

/**
 * User feedback record
 */
export interface UserFeedback {
  id: string;
  referenceType: FeedbackReferenceType;
  referenceId: string | null;

  feedbackType: FeedbackType;

  /** 1-5 rating */
  rating: number | null;

  /** User comment */
  comment: string | null;

  /** Correction data for 'correction' type */
  correction: {
    original: string;
    corrected: string;
    reason?: string;
  } | null;

  /** Suggested rule for 'suggest_rule' type */
  suggestedRule: Partial<PreventionRule> | null;

  /** Context */
  context: {
    aiProvider: AIProvider | null;
    taskType: string | null;
    sessionId: string | null;
  };

  /** Processing status */
  processed: boolean;
  processedAt: Date | null;
  resultedInRule: boolean;
  resultRuleId: string | null;

  createdAt: Date;
}

/**
 * Feedback input for recording
 */
export interface FeedbackInput {
  referenceType: FeedbackReferenceType;
  referenceId?: string;
  feedbackType: FeedbackType;
  rating?: number;
  comment?: string;
  correction?: {
    original: string;
    corrected: string;
    reason?: string;
  };
  suggestedRule?: Partial<PreventionRule>;
  aiProvider?: AIProvider;
  taskType?: string;
  sessionId?: string;
}

/**
 * Feedback analysis options
 */
export interface FeedbackAnalysisOptions {
  since?: Date;
  until?: Date;
  feedbackTypes?: FeedbackType[];
  providers?: AIProvider[];
  includeProcessed?: boolean;
}

/**
 * Feedback pattern detected from analysis
 */
export interface FeedbackPattern {
  type: string;
  description: string;

  /** How often this pattern occurs */
  frequency: number;

  /** Associated providers */
  providers: AIProvider[];

  /** Associated task types */
  taskTypes: string[];

  /** Sample feedback entries */
  samples: UserFeedback[];

  /** Suggested action */
  suggestedAction: string | null;
}

/**
 * Rule suggestion from feedback
 */
export interface RuleSuggestion {
  /** Suggested rule */
  rule: Partial<PreventionRule>;

  /** Confidence in the suggestion 0-1 */
  confidence: number;

  /** Reasoning */
  reasoning: string;

  /** Supporting evidence */
  evidence: {
    feedbackCount: number;
    errorPatternId: string | null;
    userSuggestions: number;
  };
}

/**
 * Provider feedback score
 */
export interface ProviderFeedbackScore {
  provider: AIProvider;
  avgRating: number;
  totalFeedback: number;
  positiveRatio: number;
  negativeRatio: number;
  commonComplaints: string[];
  trend: 'improving' | 'stable' | 'declining';
}

/**
 * Feedback processing result
 */
export interface FeedbackProcessingResult {
  processed: number;
  rulesGenerated: number;
  patternsDetected: number;
  duration: number;
  timestamp: Date;
}

/**
 * Feedback summary
 */
export interface FeedbackSummary {
  totalFeedback: number;
  averageRating: number;
  byType: Record<FeedbackType, number>;
  byProvider: Record<string, number>;
  unprocessedCount: number;
  rulesGeneratedCount: number;
  dateRange: {
    start: Date;
    end: Date;
  };
}

/**
 * Feedback row from database
 */
export interface FeedbackRow {
  id: string;
  reference_type: string;
  reference_id: string | null;
  feedback_type: string;
  rating: number | null;
  comment: string | null;
  correction_data: string | null;  // JSON
  suggested_rule: string | null;   // JSON
  ai_provider: string | null;
  task_type: string | null;
  session_id: string | null;
  processed: number;  // SQLite boolean
  processed_at: string | null;
  resulted_in_rule: number;  // SQLite boolean
  result_rule_id: string | null;
  created_at: string;
}
