/**
 * Real-Time AI Work Scoring System
 *
 * Provides scoring for all AI work based on:
 * - Rule Compliance (40%): KANBAN-BOARD-RULES.md, AI-SELECTION-CRITERIA.md
 * - Work Quality (60%): quality, accuracy, completeness, format, speed
 *
 * @module realtime-scoring
 */

// Types
export * from './types';

// Core classes
export { RuleComplianceChecker, ruleComplianceChecker } from './rule-compliance-checker';
export { QualityScorer, qualityScorer } from './quality-scorer';
export { ScoreAggregator, scoreAggregator } from './score-aggregator';
export { ScoreCollector, scoreCollector } from './score-collector';
