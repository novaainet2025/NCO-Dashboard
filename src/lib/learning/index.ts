/**
import { Check, Merge, Type } from 'lucide-react';

 * NCO Auto-Learning System
 *
 * This module provides the foundation for NCO's auto-learning and error
 * prevention system. It collects task results, errors, and user feedback
 * to detect patterns and generate prevention rules.
 *
 * Phase 1 Implementation:
 * - SQLite schema extensions (learning_* tables)
 * - DataCollector for task/error/issue collection
 * - Issue Logger integration
 *
 * @module learning
 * @version 1.0.0
 */

// ============================================================================
// Type Exports
// ============================================================================

export * from './types';

// ============================================================================
// Utility Exports
// ============================================================================

export {
  generateErrorFingerprint,
  generatePromptFingerprint,
  generateId,
  classifyError,
  extractErrorKeywords,
  calculateFingerprintSimilarity,
} from './utils/fingerprint';

// ============================================================================
// Data Collector
// ============================================================================

export {
  DataCollector,
  getDataCollector,
  dataCollector,
  type DataCollectorConfig,
  type CollectionEventListener,
} from './data-collector';

// ============================================================================
// Issue Logger Integration
// ============================================================================

export {
  getIssueLoggerIntegration,
  initIssueLoggerIntegration,
  disposeIssueLoggerIntegration,
  collectIssueForLearning,
  issueLoggerLearningIntegration,
  type IssueLoggerIntegrationConfig,
} from './issue-logger-integration';

// ============================================================================
// Pattern Detector (Phase 2)
// ============================================================================

export {
  PatternDetector,
  getPatternDetector,
  patternDetector,
  type PatternEventListener,
} from './pattern-detector';

// ============================================================================
// Rule Engine (Phase 3)
// ============================================================================

export {
  RuleEngine,
  getRuleEngine,
  ruleEngine,
  type RuleEventType,
  type RuleEvent,
  type RuleEventListener,
  type GenerationOptions,
  type RuleFilter,
} from './rule-engine';

// ============================================================================
// Feedback Analyzer (Phase 4)
// ============================================================================

export {
  FeedbackAnalyzer,
  getFeedbackAnalyzer,
  feedbackAnalyzer,
  type TaskFeedback,
  type LearningSystemMetrics,
  type RuleSuggestionItem,
  type FailurePattern,
  type TrendData,
  type LearningInsightItem,
  type RuleRecommendation,
  type FeedbackEventType,
  type FeedbackEvent,
  type FeedbackEventListener,
} from './feedback-analyzer';

// ============================================================================
// Self-Learning System Extensions (Phase 5)
// ============================================================================

export {
  calculateConfidence,
  calculateSemanticConfidence,
  matchCorrectionPatterns,
  isLikelyCorrection,
  getConfidenceLevel,
  THRESHOLDS as CONFIDENCE_THRESHOLDS,
  type ConfidenceScore,
  type CorrectionMatch,
} from './confidence-scorer';

export {
  clusterErrorPatterns,
  getClustersForRuleGeneration,
  mergeClusters,
  getClusterStats,
  type ErrorCapture,
  type PatternCluster,
  type ClusterStats,
} from './pattern-cluster';

export {
  generateRuleFromCluster,
  generateRulesFromClusters,
  generateRuleFromCorrection,
  validateRule,
  mergeRules,
  type GeneratedRule,
} from './rule-generator';

export {
  discoverSkillCandidates,
  generateSkillFile,
  type UserIntent,
  type SkillCandidate,
} from './skill-discoverer';

// ============================================================================
// Learning System Initialization
// ============================================================================

import { initIssueLoggerIntegration, disposeIssueLoggerIntegration } from './issue-logger-integration';
import { getDataCollector } from './data-collector';
import { getPatternDetector } from './pattern-detector';
import { getRuleEngine } from './rule-engine';
import { getFeedbackAnalyzer } from './feedback-analyzer';
import type { LearningConfig } from './types';

import { aiLogger } from '../logger';
/**
 * Learning system state
 */
interface LearningSystemState {
  initialized: boolean;
  config: LearningConfig;
}

const state: LearningSystemState = {
  initialized: false,
  config: {
    autoPatternDetection: true,
    autoRuleGeneration: true,
    patternThreshold: 5,
    minRuleEffectiveness: 0.5,
    enableRealtime: false,
    feedbackBatchSize: 50,
    analysisInterval: 15,
    evaluationInterval: 60,
    dataRetentionDays: 90,
  },
};

/**
 * Initialize the NCO Learning System
 *
 * This sets up all learning system components:
 * - DataCollector
 * - Issue Logger integration
 * - (Future) Pattern Detector
 * - (Future) Rule Engine
 *
 * @param config - Optional configuration overrides
 */
export function initLearningSystem(config?: Partial<LearningConfig>): void {
  if (state.initialized) {
    aiLogger.info('[LearningSystem] Already initialized');
    return;
  }

  // Merge configuration
  if (config) {
    state.config = { ...state.config, ...config };
  }

  aiLogger.info('[LearningSystem] Initializing...');

  // Initialize DataCollector
  const collector = getDataCollector();
  collector.updateConfig({
    enabled: true,
    debug: false,
  });

  // Initialize Issue Logger integration
  initIssueLoggerIntegration({
    enabled: true,
    debug: false,
  });

  state.initialized = true;
  aiLogger.info('[LearningSystem] Initialized successfully');
}

/**
 * Dispose the NCO Learning System
 *
 * Cleans up all learning system components.
 */
export function disposeLearningSystem(): void {
  if (!state.initialized) {
    return;
  }

  aiLogger.info('[LearningSystem] Disposing...');

  // Dispose Issue Logger integration
  disposeIssueLoggerIntegration();

  // Process any pending batch items
  const collector = getDataCollector();
  collector.processBatch().catch(() => {
    // Ignore errors during disposal
  });

  state.initialized = false;
  aiLogger.info('[LearningSystem] Disposed');
}

/**
 * Get learning system configuration
 */
export function getLearningConfig(): LearningConfig {
  return { ...state.config };
}

/**
 * Update learning system configuration
 */
export function updateLearningConfig(config: Partial<LearningConfig>): void {
  state.config = { ...state.config, ...config };
}

/**
 * Check if learning system is initialized
 */
export function isLearningSystemInitialized(): boolean {
  return state.initialized;
}

/**
 * Learning system convenience object
 */
export const learningSystem = {
  /**
   * Initialize the learning system
   */
  init: initLearningSystem,

  /**
   * Dispose the learning system
   */
  dispose: disposeLearningSystem,

  /**
   * Get configuration
   */
  getConfig: getLearningConfig,

  /**
   * Update configuration
   */
  updateConfig: updateLearningConfig,

  /**
   * Check if initialized
   */
  isInitialized: isLearningSystemInitialized,

  /**
   * Get the data collector instance
   */
  get collector() {
    return getDataCollector();
  },

  /**
   * Get the pattern detector instance
   */
  get patternDetector() {
    return getPatternDetector();
  },

  /**
   * Get the rule engine instance
   */
  get ruleEngine() {
    return getRuleEngine();
  },

  /**
   * Get the feedback analyzer instance
   */
  get feedbackAnalyzer() {
    return getFeedbackAnalyzer();
  },
};

export default learningSystem;
