/**
import { Check, Combine, Filter, Group, Save } from 'lucide-react';

 * NCO Learning System - Pattern Detector
 *
 * Detects error patterns from collected data using various algorithms:
 * - Frequency-based detection (repeated errors)
 * - Temporal clustering (errors occurring in same time windows)
 * - Category-based grouping (same error categories)
 * - Provider-specific analysis
 *
 * @module learning/pattern-detector
 * @version 1.0.0
 */

import type {
  AIProvider,
  ErrorCategory,
  PatternType,
  PatternCandidate,
  DetectedPatternResult,
  PatternDetectionOptions,
  ErrorCluster,
  ErrorRecordForClustering,
  PatternDetectionResult,
  PatternEvent,
  PatternEventType,
} from './types';
import {
  generateId,
  calculateFingerprintSimilarity,
  extractErrorKeywords,
} from './utils/fingerprint';

import { aiLogger } from '../logger';
// API endpoint for learning data
const LEARNING_API_BASE = '/api/learning';

/**
 * Default detection options
 */
const DEFAULT_DETECTION_OPTIONS: Required<PatternDetectionOptions> = {
  minFrequency: 3,
  minConfidence: 0.5,
  timeWindowMs: 3600000, // 1 hour
  providers: [],
  categories: [],
  includeResolved: false,
  limit: 100,
};

/**
 * Pattern event listener type
 */
export type PatternEventListener = (event: PatternEvent) => void;

/**
 * PatternDetector class
 *
 * Analyzes collected error data to detect patterns and clusters.
 */
export class PatternDetector {
  private listeners: Set<PatternEventListener> = new Set();
  private cachedPatterns: Map<string, DetectedPatternResult> = new Map();
  private lastDetectionTime: Date | null = null;

  constructor() {
    // Initialize with empty state
  }

  /**
   * Add event listener for pattern events
   */
  addEventListener(listener: PatternEventListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /**
   * Emit pattern event to all listeners
   */
  private emitEvent(type: PatternEventType, data: { pattern?: DetectedPatternResult; cluster?: ErrorCluster }): void {
    const event: PatternEvent = {
      type,
      pattern: data.pattern,
      cluster: data.cluster,
      timestamp: new Date(),
    };

    this.listeners.forEach((listener) => {
      try {
        listener(event);
      } catch {
        // Ignore listener errors
      }
    });
  }

  /**
   * Detect patterns from collected error data
   *
   * Analyzes task records and error patterns to identify recurring issues.
   */
  async detectPatterns(options?: PatternDetectionOptions): Promise<DetectedPatternResult[]> {
    const opts = { ...DEFAULT_DETECTION_OPTIONS, ...options };
    const startTime = Date.now();

    try {
      // Fetch error records from API
      const errorRecords = await this.fetchErrorRecords(opts);

      if (errorRecords.length === 0) {
        return [];
      }

      // Group errors by fingerprint for frequency analysis
      const frequencyMap = this.analyzeFrequency(errorRecords);

      // Cluster errors for similarity analysis
      const clusters = this.clusterErrors(errorRecords);

      // Detect patterns based on frequency
      const frequencyPatterns = this.detectFrequencyPatterns(frequencyMap, opts);

      // Detect patterns based on temporal correlation
      const temporalPatterns = this.detectTemporalPatterns(errorRecords, opts);

      // Detect patterns based on provider correlation
      const correlationPatterns = this.detectCorrelationPatterns(errorRecords, opts);

      // Combine and deduplicate patterns
      const allPatterns = [
        ...frequencyPatterns,
        ...temporalPatterns,
        ...correlationPatterns,
      ];

      // Filter by minimum confidence
      const validPatterns = allPatterns.filter(
        (p) => p.confidence >= opts.minConfidence
      );

      // Deduplicate by fingerprint
      const uniquePatterns = this.deduplicatePatterns(validPatterns);

      // Sort by confidence and frequency
      uniquePatterns.sort((a, b) => {
        const confidenceDiff = b.confidence - a.confidence;
        if (confidenceDiff !== 0) return confidenceDiff;
        return b.frequency - a.frequency;
      });

      // Apply limit
      const limitedPatterns = uniquePatterns.slice(0, opts.limit);

      // Update cache and emit events for new patterns
      for (const pattern of limitedPatterns) {
        const existing = this.cachedPatterns.get(pattern.fingerprint);
        if (!existing) {
          this.cachedPatterns.set(pattern.fingerprint, pattern);
          this.emitEvent('pattern_detected', { pattern });
        } else if (pattern.frequency > existing.frequency) {
          this.cachedPatterns.set(pattern.fingerprint, pattern);
          this.emitEvent('pattern_updated', { pattern });
        }
      }

      // Emit cluster events
      for (const cluster of clusters) {
        if (cluster.size >= opts.minFrequency) {
          this.emitEvent('cluster_formed', { cluster });
        }
      }

      this.lastDetectionTime = new Date();

      return limitedPatterns;
    } catch (error) {
      aiLogger.error('[PatternDetector] Detection failed:', error);
      throw error;
    }
  }

  /**
   * Cluster similar errors together
   * OPTIMIZED: Using Union-Find (Disjoint Set) for O(n α(n)) complexity
   * instead of O(n²) naive approach
   */
  clusterErrors(errors: ErrorRecordForClustering[]): ErrorCluster[] {
    if (errors.length === 0) {
      return [];
    }

    const similarityThreshold = 0.6;

    // ==========================================
    // Phase 1: Pre-group by fingerprint prefix (O(n))
    // ==========================================
    const prefixGroups = new Map<string, ErrorRecordForClustering[]>();
    for (const error of errors) {
      // Use first 8 chars of fingerprint as bucket key
      const prefix = error.fingerprint.substring(0, 8);
      const group = prefixGroups.get(prefix) || [];
      group.push(error);
      prefixGroups.set(prefix, group);
    }

    // ==========================================
    // Phase 2: Union-Find data structure
    // ==========================================
    const parent = new Map<string, string>();
    const rank = new Map<string, number>();

    const find = (id: string): string => {
      if (!parent.has(id)) {
        parent.set(id, id);
        rank.set(id, 0);
      }
      if (parent.get(id) !== id) {
        parent.set(id, find(parent.get(id)!)); // Path compression
      }
      return parent.get(id)!;
    };

    const union = (id1: string, id2: string): void => {
      const root1 = find(id1);
      const root2 = find(id2);
      if (root1 === root2) return;

      // Union by rank
      const rank1 = rank.get(root1) || 0;
      const rank2 = rank.get(root2) || 0;
      if (rank1 < rank2) {
        parent.set(root1, root2);
      } else if (rank1 > rank2) {
        parent.set(root2, root1);
      } else {
        parent.set(root2, root1);
        rank.set(root1, rank1 + 1);
      }
    };

    // ==========================================
    // Phase 3: Compare only within prefix groups (reduces comparisons)
    // ==========================================
    for (const [, group] of prefixGroups) {
      // Within each prefix group, compare all pairs
      for (let i = 0; i < group.length; i++) {
        for (let j = i + 1; j < group.length; j++) {
          const similarity = calculateFingerprintSimilarity(
            group[i].fingerprint,
            group[j].fingerprint
          );
          if (similarity >= similarityThreshold) {
            union(group[i].id, group[j].id);
          }
        }
      }
    }

    // Also compare adjacent prefix groups for edge cases
    const prefixList = Array.from(prefixGroups.keys()).sort();
    for (let i = 0; i < prefixList.length - 1; i++) {
      const group1 = prefixGroups.get(prefixList[i])!;
      const group2 = prefixGroups.get(prefixList[i + 1])!;
      // Only compare first few elements as representatives
      const limit = Math.min(3, group1.length, group2.length);
      for (let j = 0; j < limit; j++) {
        for (let k = 0; k < limit; k++) {
          const similarity = calculateFingerprintSimilarity(
            group1[j].fingerprint,
            group2[k].fingerprint
          );
          if (similarity >= similarityThreshold) {
            union(group1[j].id, group2[k].id);
          }
        }
      }
    }

    // ==========================================
    // Phase 4: Build clusters from Union-Find
    // ==========================================
    const clusterMap = new Map<string, {
      members: Set<string>;
      memberErrors: ErrorRecordForClustering[];
      providers: Set<AIProvider>;
    }>();

    for (const error of errors) {
      const root = find(error.id);
      if (!clusterMap.has(root)) {
        clusterMap.set(root, {
          members: new Set(),
          memberErrors: [],
          providers: new Set(),
        });
      }
      const cluster = clusterMap.get(root)!;
      cluster.members.add(error.fingerprint);
      cluster.memberErrors.push(error);
      cluster.providers.add(error.provider);
    }

    // ==========================================
    // Phase 5: Convert to ErrorCluster format
    // ==========================================
    const clusters: ErrorCluster[] = [];
    for (const [, data] of clusterMap) {
      if (data.members.size >= 2) {
        const centroid = data.memberErrors[0];
        // Calculate average similarity within cluster (sample-based for large clusters)
        let totalSimilarity = 0;
        let comparisons = 0;
        const sampleSize = Math.min(10, data.memberErrors.length);
        for (let i = 0; i < sampleSize && i < data.memberErrors.length - 1; i++) {
          const sim = calculateFingerprintSimilarity(
            data.memberErrors[i].fingerprint,
            data.memberErrors[i + 1].fingerprint
          );
          totalSimilarity += sim;
          comparisons++;
        }

        clusters.push({
          centroid: centroid.fingerprint,
          members: Array.from(data.members),
          similarity: comparisons > 0 ? totalSimilarity / comparisons : 1,
          category: centroid.category,
          providers: Array.from(data.providers),
          size: data.members.size,
        });
      }
    }

    return clusters;
  }

  /**
   * Calculate confidence score for a pattern candidate
   */
  calculateConfidence(pattern: PatternCandidate): number {
    let confidence = 0;

    // Base confidence from frequency (40% weight)
    const frequencyScore = Math.min(pattern.occurrences / 10, 1) * 0.4;
    confidence += frequencyScore;

    // Recency score (20% weight)
    const hoursSinceLastSeen = (Date.now() - pattern.lastSeen.getTime()) / (1000 * 60 * 60);
    const recencyScore = Math.max(0, 1 - hoursSinceLastSeen / 168) * 0.2; // 168 hours = 1 week
    confidence += recencyScore;

    // Persistence score (20% weight) - how long pattern has existed
    const daysActive = (pattern.lastSeen.getTime() - pattern.firstSeen.getTime()) / (1000 * 60 * 60 * 24);
    const persistenceScore = Math.min(daysActive / 7, 1) * 0.2;
    confidence += persistenceScore;

    // Sample diversity score (20% weight)
    const uniqueSamples = new Set(pattern.samples).size;
    const diversityScore = Math.min(uniqueSamples / 5, 1) * 0.2;
    confidence += diversityScore;

    return Math.min(confidence, 1);
  }

  /**
   * Save detected pattern to learning_error_patterns table
   */
  async savePattern(pattern: DetectedPatternResult): Promise<void> {
    // Check for duplicates first
    const isDuplicate = await this.isDuplicatePattern(pattern.fingerprint);
    if (isDuplicate) {
      // Update existing pattern instead
      await this.updateExistingPattern(pattern);
      return;
    }

    const response = await fetch(`${LEARNING_API_BASE}/patterns`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: pattern.id,
        pattern_signature: pattern.fingerprint,
        error_type: pattern.errorCategory,
        pattern_type: pattern.patternType,
        pattern_keywords: JSON.stringify(
          pattern.metadata.keywords ?? []
        ),
        sample_errors: JSON.stringify(pattern.samples.slice(0, 5)),
        occurrence_count: pattern.frequency,
        affected_providers: JSON.stringify(
          pattern.provider ? [pattern.provider] : []
        ),
        affected_task_types: JSON.stringify([]),
        confidence: pattern.confidence,
        first_seen_at: new Date().toISOString(),
        last_seen_at: pattern.detectedAt.toISOString(),
        resolution_status: 'unresolved',
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Failed to save pattern: ${text}`);
    }
  }

  /**
   * Check if pattern with given fingerprint already exists
   */
  async isDuplicatePattern(fingerprint: string): Promise<boolean> {
    try {
      const response = await fetch(
        `${LEARNING_API_BASE}/patterns/check?fingerprint=${encodeURIComponent(fingerprint)}`
      );

      if (!response.ok) {
        return false;
      }

      const data = await response.json();
      return data.exists === true;
    } catch {
      return false;
    }
  }

  /**
   * Get last detection time
   */
  getLastDetectionTime(): Date | null {
    return this.lastDetectionTime;
  }

  /**
   * Get cached patterns
   */
  getCachedPatterns(): DetectedPatternResult[] {
    return Array.from(this.cachedPatterns.values());
  }

  /**
   * Clear pattern cache
   */
  clearCache(): void {
    this.cachedPatterns.clear();
  }

  /**
   * Run full pattern detection and save results
   */
  async runDetection(options?: PatternDetectionOptions): Promise<PatternDetectionResult> {
    const startTime = Date.now();

    // Detect patterns
    const patterns = await this.detectPatterns(options);

    // Fetch errors for clustering
    const opts = { ...DEFAULT_DETECTION_OPTIONS, ...options };
    const errorRecords = await this.fetchErrorRecords(opts);
    const clusters = this.clusterErrors(errorRecords);

    // Save new patterns
    for (const pattern of patterns) {
      try {
        await this.savePattern(pattern);
      } catch (error) {
        aiLogger.error('[PatternDetector] Failed to save pattern:', error);
      }
    }

    return {
      patterns,
      clusters: clusters.filter((c) => c.size >= (options?.minFrequency ?? 3)),
      analyzedCount: errorRecords.length,
      durationMs: Date.now() - startTime,
      timestamp: new Date(),
    };
  }

  // ============================================================================
  // Private Methods
  // ============================================================================

  /**
   * Fetch error records from API
   */
  private async fetchErrorRecords(
    options: Required<PatternDetectionOptions>
  ): Promise<ErrorRecordForClustering[]> {
    const params = new URLSearchParams();

    if (options.providers.length > 0) {
      params.set('providers', options.providers.join(','));
    }
    if (options.categories.length > 0) {
      params.set('categories', options.categories.join(','));
    }
    if (!options.includeResolved) {
      params.set('status', 'failure');
    }
    params.set('limit', '1000');

    try {
      const response = await fetch(
        `${LEARNING_API_BASE}/task-records?${params.toString()}`
      );

      if (!response.ok) {
        throw new Error('Failed to fetch error records');
      }

      const data = await response.json();
      const records: ErrorRecordForClustering[] = [];

      for (const row of data.records ?? []) {
        if (row.error_fingerprint) {
          records.push({
            id: row.id,
            fingerprint: row.error_fingerprint,
            message: row.error_message ?? '',
            category: (row.error_type ?? 'unknown') as ErrorCategory,
            provider: row.ai_provider as AIProvider,
            taskType: row.task_type,
            timestamp: new Date(row.created_at),
          });
        }
      }

      return records;
    } catch (error) {
      aiLogger.error('[PatternDetector] Failed to fetch records:', error);
      return [];
    }
  }

  /**
   * Analyze error frequency by fingerprint
   */
  private analyzeFrequency(
    errors: ErrorRecordForClustering[]
  ): Map<string, { count: number; samples: ErrorRecordForClustering[] }> {
    const frequencyMap = new Map<
      string,
      { count: number; samples: ErrorRecordForClustering[] }
    >();

    for (const error of errors) {
      const existing = frequencyMap.get(error.fingerprint);
      if (existing) {
        existing.count++;
        if (existing.samples.length < 10) {
          existing.samples.push(error);
        }
      } else {
        frequencyMap.set(error.fingerprint, {
          count: 1,
          samples: [error],
        });
      }
    }

    return frequencyMap;
  }

  /**
   * Detect frequency-based patterns
   */
  private detectFrequencyPatterns(
    frequencyMap: Map<string, { count: number; samples: ErrorRecordForClustering[] }>,
    options: Required<PatternDetectionOptions>
  ): DetectedPatternResult[] {
    const patterns: DetectedPatternResult[] = [];

    for (const [fingerprint, data] of frequencyMap) {
      if (data.count < options.minFrequency) {
        continue;
      }

      const samples = data.samples;
      const firstSample = samples[0];
      const providers = new Set(samples.map((s) => s.provider));

      // Create pattern candidate for confidence calculation
      const candidate: PatternCandidate = {
        fingerprint,
        patternType: 'frequency',
        errorCategory: firstSample.category,
        provider: providers.size === 1 ? firstSample.provider : undefined,
        occurrences: data.count,
        samples: samples.map((s) => s.id),
        metadata: {
          keywords: extractErrorKeywords(firstSample.message),
          providers: Array.from(providers),
        },
        firstSeen: new Date(Math.min(...samples.map((s) => s.timestamp.getTime()))),
        lastSeen: new Date(Math.max(...samples.map((s) => s.timestamp.getTime()))),
      };

      const confidence = this.calculateConfidence(candidate);

      patterns.push({
        id: generateId('pat'),
        fingerprint,
        patternType: 'frequency',
        errorCategory: firstSample.category,
        provider: providers.size === 1 ? firstSample.provider : undefined,
        frequency: data.count,
        confidence,
        samples: samples.map((s) => s.id),
        metadata: candidate.metadata,
        detectedAt: new Date(),
      });
    }

    return patterns;
  }

  /**
   * Detect temporal patterns (errors occurring in time windows)
   */
  private detectTemporalPatterns(
    errors: ErrorRecordForClustering[],
    options: Required<PatternDetectionOptions>
  ): DetectedPatternResult[] {
    const patterns: DetectedPatternResult[] = [];
    const windowMs = options.timeWindowMs;

    // Group errors by time windows
    const timeWindows = new Map<number, ErrorRecordForClustering[]>();

    for (const error of errors) {
      const windowKey = Math.floor(error.timestamp.getTime() / windowMs);
      const existing = timeWindows.get(windowKey);
      if (existing) {
        existing.push(error);
      } else {
        timeWindows.set(windowKey, [error]);
      }
    }

    // Find windows with multiple distinct errors (sequence pattern)
    for (const [windowKey, windowErrors] of timeWindows) {
      if (windowErrors.length < options.minFrequency) {
        continue;
      }

      // Check for category concentration
      const categoryCount = new Map<ErrorCategory, number>();
      for (const error of windowErrors) {
        categoryCount.set(
          error.category,
          (categoryCount.get(error.category) ?? 0) + 1
        );
      }

      // Create sequence pattern if errors are concentrated
      for (const [category, count] of categoryCount) {
        if (count >= options.minFrequency) {
          const categoryErrors = windowErrors.filter((e) => e.category === category);
          const providers = new Set(categoryErrors.map((e) => e.provider));

          const fingerprint = `seq_${category}_${windowKey}`;

          const candidate: PatternCandidate = {
            fingerprint,
            patternType: 'sequence',
            errorCategory: category,
            provider: providers.size === 1 ? categoryErrors[0].provider : undefined,
            occurrences: count,
            samples: categoryErrors.map((e) => e.id),
            metadata: {
              timeWindow: windowKey,
              windowSizeMs: windowMs,
              providers: Array.from(providers),
            },
            firstSeen: new Date(windowKey * windowMs),
            lastSeen: new Date(windowKey * windowMs + windowMs),
          };

          const confidence = this.calculateConfidence(candidate);

          if (confidence >= options.minConfidence) {
            patterns.push({
              id: generateId('pat'),
              fingerprint,
              patternType: 'sequence',
              errorCategory: category,
              provider: providers.size === 1 ? categoryErrors[0].provider : undefined,
              frequency: count,
              confidence,
              samples: categoryErrors.map((e) => e.id),
              metadata: candidate.metadata,
              detectedAt: new Date(),
            });
          }
        }
      }
    }

    return patterns;
  }

  /**
   * Detect correlation patterns (errors correlated with providers)
   */
  private detectCorrelationPatterns(
    errors: ErrorRecordForClustering[],
    options: Required<PatternDetectionOptions>
  ): DetectedPatternResult[] {
    const patterns: DetectedPatternResult[] = [];

    // Group by provider
    const providerErrors = new Map<AIProvider, ErrorRecordForClustering[]>();
    for (const error of errors) {
      const existing = providerErrors.get(error.provider);
      if (existing) {
        existing.push(error);
      } else {
        providerErrors.set(error.provider, [error]);
      }
    }

    // Analyze each provider
    for (const [provider, providerData] of providerErrors) {
      if (providerData.length < options.minFrequency) {
        continue;
      }

      // Group by category within provider
      const categoryCount = new Map<ErrorCategory, ErrorRecordForClustering[]>();
      for (const error of providerData) {
        const existing = categoryCount.get(error.category);
        if (existing) {
          existing.push(error);
        } else {
          categoryCount.set(error.category, [error]);
        }
      }

      // Check for provider-specific patterns
      for (const [category, categoryErrors] of categoryCount) {
        if (categoryErrors.length < options.minFrequency) {
          continue;
        }

        // Check if this category is disproportionately high for this provider
        const totalCategoryErrors = errors.filter((e) => e.category === category).length;
        const ratio = categoryErrors.length / totalCategoryErrors;

        // If 50%+ of this category's errors come from one provider, it's a correlation
        if (ratio >= 0.5) {
          const fingerprint = `cor_${provider}_${category}`;

          const candidate: PatternCandidate = {
            fingerprint,
            patternType: 'correlation',
            errorCategory: category,
            provider,
            occurrences: categoryErrors.length,
            samples: categoryErrors.map((e) => e.id),
            metadata: {
              correlationRatio: ratio,
              totalCategoryErrors,
              keywords: extractErrorKeywords(categoryErrors[0].message),
            },
            firstSeen: new Date(Math.min(...categoryErrors.map((e) => e.timestamp.getTime()))),
            lastSeen: new Date(Math.max(...categoryErrors.map((e) => e.timestamp.getTime()))),
          };

          const confidence = this.calculateConfidence(candidate);

          if (confidence >= options.minConfidence) {
            patterns.push({
              id: generateId('pat'),
              fingerprint,
              patternType: 'correlation',
              errorCategory: category,
              provider,
              frequency: categoryErrors.length,
              confidence,
              samples: categoryErrors.map((e) => e.id),
              metadata: candidate.metadata,
              detectedAt: new Date(),
            });
          }
        }
      }
    }

    return patterns;
  }

  /**
   * Deduplicate patterns by fingerprint, keeping highest confidence
   */
  private deduplicatePatterns(patterns: DetectedPatternResult[]): DetectedPatternResult[] {
    const seen = new Map<string, DetectedPatternResult>();

    for (const pattern of patterns) {
      const existing = seen.get(pattern.fingerprint);
      if (!existing || pattern.confidence > existing.confidence) {
        seen.set(pattern.fingerprint, pattern);
      }
    }

    return Array.from(seen.values());
  }

  /**
   * Update existing pattern in database
   */
  private async updateExistingPattern(pattern: DetectedPatternResult): Promise<void> {
    try {
      await fetch(`${LEARNING_API_BASE}/patterns/${pattern.fingerprint}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          occurrence_count: pattern.frequency,
          last_seen_at: pattern.detectedAt.toISOString(),
          confidence: pattern.confidence,
        }),
      });
    } catch (error) {
      aiLogger.error('[PatternDetector] Failed to update pattern:', error);
    }
  }
}

// ============================================================================
// Singleton and Convenience Functions
// ============================================================================

let detectorInstance: PatternDetector | null = null;

/**
 * Get the PatternDetector singleton instance
 */
export function getPatternDetector(): PatternDetector {
  if (!detectorInstance) {
    detectorInstance = new PatternDetector();
  }
  return detectorInstance;
}

/**
 * Pattern detector convenience object
 */
export const patternDetector = {
  /**
   * Detect patterns
   */
  detect: (options?: PatternDetectionOptions) =>
    getPatternDetector().detectPatterns(options),

  /**
   * Cluster errors
   */
  cluster: (errors: ErrorRecordForClustering[]) =>
    getPatternDetector().clusterErrors(errors),

  /**
   * Calculate confidence
   */
  calculateConfidence: (pattern: PatternCandidate) =>
    getPatternDetector().calculateConfidence(pattern),

  /**
   * Save pattern
   */
  savePattern: (pattern: DetectedPatternResult) =>
    getPatternDetector().savePattern(pattern),

  /**
   * Check for duplicate pattern
   */
  isDuplicate: (fingerprint: string) =>
    getPatternDetector().isDuplicatePattern(fingerprint),

  /**
   * Run full detection
   */
  run: (options?: PatternDetectionOptions) =>
    getPatternDetector().runDetection(options),

  /**
   * Add event listener
   */
  addEventListener: (listener: PatternEventListener) =>
    getPatternDetector().addEventListener(listener),

  /**
   * Get cached patterns
   */
  getCached: () => getPatternDetector().getCachedPatterns(),

  /**
   * Clear cache
   */
  clearCache: () => getPatternDetector().clearCache(),

  /**
   * Get last detection time
   */
  getLastDetectionTime: () => getPatternDetector().getLastDetectionTime(),
};

export default patternDetector;
