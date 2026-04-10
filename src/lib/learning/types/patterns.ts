/**
import { Filter } from 'lucide-react';

 * Error Pattern Types for Learning System
 *
 * @module learning/types/patterns
 */

import type { AIProvider, PatternResolutionStatus } from './index';

/**
 * Detected error pattern
 */
export interface DetectedPattern {
  id: string;
  signature: string;
  type: 'error' | 'failure' | 'timeout' | 'quality';

  /** Pattern matching criteria */
  matcher: {
    regex: string | null;
    keywords: string[];
    errorCodes: string[];
    providers: AIProvider[];
    taskTypes: string[];
  };

  /** Statistics */
  stats: {
    occurrenceCount: number;
    firstSeen: Date;
    lastSeen: Date;
    frequency: number;  // occurrences per day
    trend: 'increasing' | 'stable' | 'decreasing';
  };

  /** Sample instances */
  samples: PatternSample[];

  /** Resolution status */
  resolution: {
    status: PatternResolutionStatus;
    ruleId: string | null;
    resolvedAt: Date | null;
  };

  /** Confidence score 0-1 */
  confidence: number;
}

/**
 * Pattern sample instance
 */
export interface PatternSample {
  errorMessage: string;
  provider: AIProvider;
  taskType: string;
  timestamp: Date;
  taskId: string | null;
}

/**
 * Pattern detection options
 */
export interface DetectionOptions {
  /** Time range for analysis */
  since?: Date;
  until?: Date;
  /** Minimum occurrences */
  minOccurrences?: number;
  /** Filter by provider */
  providers?: AIProvider[];
  /** Filter by task type */
  taskTypes?: string[];
  /** Include resolved patterns */
  includeResolved?: boolean;
}

/**
 * Similar pattern match
 */
export interface SimilarPattern {
  pattern: DetectedPattern;
  similarity: number;  // 0-1
  matchedKeywords: string[];
}

/**
 * Provider-specific pattern
 */
export interface ProviderPattern {
  provider: AIProvider;
  patterns: DetectedPattern[];
  totalErrors: number;
  uniquePatterns: number;
  topPatternId: string | null;
}

/**
 * Pattern analysis result
 */
export interface PatternAnalysisResult {
  analyzedRecords: number;
  newPatterns: DetectedPattern[];
  updatedPatterns: DetectedPattern[];
  resolvedPatterns: string[];  // pattern IDs
  duration: number;  // ms
  timestamp: Date;
}

/**
 * Error pattern row from database
 */
export interface ErrorPatternRow {
  id: string;
  pattern_signature: string;
  error_type: string;
  pattern_regex: string | null;
  pattern_keywords: string | null;  // JSON
  sample_errors: string | null;     // JSON
  occurrence_count: number;
  affected_providers: string | null;  // JSON
  affected_task_types: string | null; // JSON
  first_seen_at: string;
  last_seen_at: string;
  resolution_status: string;
  resolution_rule_id: string | null;
}

// ============================================================================
// Pattern Detector Types (Phase 2)
// ============================================================================

/**
 * Pattern type classification for detection
 */
export type PatternType = 'frequency' | 'sequence' | 'correlation' | 'anomaly';

/**
 * Pattern candidate before validation
 */
export interface PatternCandidate {
  fingerprint: string;
  patternType: PatternType;
  errorCategory: import('./index').ErrorCategory;
  provider?: AIProvider;
  occurrences: number;
  samples: string[];
  metadata: Record<string, unknown>;
  firstSeen: Date;
  lastSeen: Date;
}

/**
 * Detected pattern from pattern detector (Phase 2)
 * Different from existing DetectedPattern - used specifically for pattern detection results
 */
export interface DetectedPatternResult {
  id: string;
  fingerprint: string;
  patternType: PatternType;
  errorCategory: import('./index').ErrorCategory;
  provider?: AIProvider;
  frequency: number;
  confidence: number;
  samples: string[];  // Sample error IDs
  metadata: Record<string, unknown>;
  detectedAt: Date;
}

/**
 * Detection options for pattern detector (Phase 2)
 * Extended options for the pattern detection process
 */
export interface PatternDetectionOptions {
  /** Minimum number of occurrences to consider a pattern */
  minFrequency?: number;
  /** Minimum confidence score (0-1) */
  minConfidence?: number;
  /** Time window in milliseconds for temporal clustering */
  timeWindowMs?: number;
  /** Filter by specific providers */
  providers?: AIProvider[];
  /** Filter by specific error categories */
  categories?: import('./index').ErrorCategory[];
  /** Include already resolved patterns */
  includeResolved?: boolean;
  /** Maximum number of patterns to return */
  limit?: number;
}

/**
 * Error cluster from clustering algorithm
 */
export interface ErrorCluster {
  /** Representative error fingerprint (centroid) */
  centroid: string;
  /** Member fingerprints in this cluster */
  members: string[];
  /** Average similarity within cluster (0-1) */
  similarity: number;
  /** Error category of the cluster */
  category?: import('./index').ErrorCategory;
  /** Providers affected by errors in this cluster */
  providers?: AIProvider[];
  /** Cluster size */
  size: number;
}

/**
 * Error record for clustering input
 */
export interface ErrorRecordForClustering {
  id: string;
  fingerprint: string;
  message: string;
  category: import('./index').ErrorCategory;
  provider: AIProvider;
  taskType: string;
  timestamp: Date;
}

/**
 * Pattern detection result summary
 */
export interface PatternDetectionResult {
  /** Detected patterns */
  patterns: DetectedPatternResult[];
  /** Error clusters */
  clusters: ErrorCluster[];
  /** Number of records analyzed */
  analyzedCount: number;
  /** Detection duration in ms */
  durationMs: number;
  /** Timestamp of detection */
  timestamp: Date;
}

/**
 * Pattern event types for event emission
 */
export type PatternEventType = 'pattern_detected' | 'pattern_updated' | 'cluster_formed';

/**
 * Pattern event payload
 */
export interface PatternEvent {
  type: PatternEventType;
  pattern?: DetectedPatternResult;
  cluster?: ErrorCluster;
  timestamp: Date;
}
