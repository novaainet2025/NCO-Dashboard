/**
 * NCO Self-Learning System - Pattern Clustering
 * Groups similar error patterns for rule generation
 */

export interface ErrorCapture {
  id: string;
  tool: string;
  exitCode: number;
  errorType: string;
  errorMessage: string;
  fingerprint: string;
  timestamp: number;
  context?: {
    file?: string;
    line?: number;
  };
}

export interface PatternCluster {
  id: string;
  fingerprint: string;
  patterns: ErrorCapture[];
  errorType: string;
  affectedTools: string[];
  occurrenceCount: number;
  resolution: 'unresolved' | 'has_rule' | 'auto_fixed' | 'wontfix';
  firstSeen: number;
  lastSeen: number;
  frequencyLevel: 'high' | 'medium' | 'low';
}

/**
 * Calculate Jaccard similarity between two strings
 */
function jaccardSimilarity(a: string, b: string): number {
  const wordsA = new Set(a.toLowerCase().split(/\s+/).filter(w => w.length > 2));
  const wordsB = new Set(b.toLowerCase().split(/\s+/).filter(w => w.length > 2));

  const intersection = [...wordsA].filter(w => wordsB.has(w));
  const union = new Set([...wordsA, ...wordsB]);

  return union.size > 0 ? intersection.length / union.size : 0;
}

/**
 * Normalize error message for comparison
 */
function normalizeError(message: string): string {
  return message
    .replace(/\d+/g, 'N')           // Numbers
    .replace(/['"`]/g, '')          // Quotes
    .replace(/\s+/g, ' ')           // Whitespace
    .replace(/0x[a-f0-9]+/gi, 'HEX') // Hex values
    .replace(/\/[^\s]+/g, 'PATH')   // File paths
    .slice(0, 300)
    .trim();
}

/**
 * Group similar error patterns into clusters
 */
export function clusterErrorPatterns(
  errors: ErrorCapture[],
  threshold: number = 0.5
): PatternCluster[] {
  const clusters: PatternCluster[] = [];

  for (const error of errors) {
    const normalized = normalizeError(error.errorMessage);
    let foundCluster = false;

    // Try to find an existing cluster
    for (const cluster of clusters) {
      // First check fingerprint match
      if (cluster.fingerprint === error.fingerprint) {
        cluster.patterns.push(error);
        cluster.occurrenceCount++;
        cluster.lastSeen = Math.max(cluster.lastSeen, error.timestamp);
        if (!cluster.affectedTools.includes(error.tool)) {
          cluster.affectedTools.push(error.tool);
        }
        foundCluster = true;
        break;
      }

      // Then check semantic similarity
      const clusterNormalized = normalizeError(cluster.patterns[0].errorMessage);
      const similarity = jaccardSimilarity(normalized, clusterNormalized);

      if (similarity >= threshold && cluster.errorType === error.errorType) {
        cluster.patterns.push(error);
        cluster.occurrenceCount++;
        cluster.lastSeen = Math.max(cluster.lastSeen, error.timestamp);
        if (!cluster.affectedTools.includes(error.tool)) {
          cluster.affectedTools.push(error.tool);
        }
        foundCluster = true;
        break;
      }
    }

    // Create new cluster if no match found
    if (!foundCluster) {
      clusters.push({
        id: `cluster-${Date.now()}-${clusters.length}`,
        fingerprint: error.fingerprint,
        patterns: [error],
        errorType: error.errorType,
        affectedTools: [error.tool],
        occurrenceCount: 1,
        resolution: 'unresolved',
        firstSeen: error.timestamp,
        lastSeen: error.timestamp,
        frequencyLevel: 'low'
      });
    }
  }

  // Update frequency levels
  for (const cluster of clusters) {
    if (cluster.occurrenceCount >= 10) {
      cluster.frequencyLevel = 'high';
    } else if (cluster.occurrenceCount >= 5) {
      cluster.frequencyLevel = 'medium';
    } else {
      cluster.frequencyLevel = 'low';
    }
  }

  return clusters;
}

/**
 * Filter clusters that meet the threshold for rule generation
 */
export function getClustersForRuleGeneration(
  clusters: PatternCluster[],
  minOccurrences: number = 3
): PatternCluster[] {
  return clusters.filter(c =>
    c.occurrenceCount >= minOccurrences &&
    c.resolution === 'unresolved'
  );
}

/**
 * Merge overlapping clusters
 */
export function mergeClusters(clusters: PatternCluster[]): PatternCluster[] {
  const merged: PatternCluster[] = [];

  for (const cluster of clusters) {
    let foundMerge = false;

    for (const existing of merged) {
      // Check if error types match and there's significant overlap
      if (existing.errorType === cluster.errorType) {
        const similarity = jaccardSimilarity(
          existing.patterns[0].errorMessage,
          cluster.patterns[0].errorMessage
        );

        if (similarity >= 0.7) {
          // Merge clusters
          existing.patterns.push(...cluster.patterns);
          existing.occurrenceCount += cluster.occurrenceCount;
          existing.firstSeen = Math.min(existing.firstSeen, cluster.firstSeen);
          existing.lastSeen = Math.max(existing.lastSeen, cluster.lastSeen);
          existing.affectedTools = [...new Set([...existing.affectedTools, ...cluster.affectedTools])];
          foundMerge = true;
          break;
        }
      }
    }

    if (!foundMerge) {
      merged.push({ ...cluster });
    }
  }

  return merged;
}

/**
 * Generate cluster statistics
 */
export interface ClusterStats {
  totalClusters: number;
  unresolvedClusters: number;
  highFrequency: number;
  mediumFrequency: number;
  lowFrequency: number;
  topErrorTypes: Array<{ type: string; count: number }>;
}

export function getClusterStats(clusters: PatternCluster[]): ClusterStats {
  const errorTypeCounts: Record<string, number> = {};

  for (const cluster of clusters) {
    errorTypeCounts[cluster.errorType] = (errorTypeCounts[cluster.errorType] || 0) + cluster.occurrenceCount;
  }

  const topErrorTypes = Object.entries(errorTypeCounts)
    .map(([type, count]) => ({ type, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  return {
    totalClusters: clusters.length,
    unresolvedClusters: clusters.filter(c => c.resolution === 'unresolved').length,
    highFrequency: clusters.filter(c => c.frequencyLevel === 'high').length,
    mediumFrequency: clusters.filter(c => c.frequencyLevel === 'medium').length,
    lowFrequency: clusters.filter(c => c.frequencyLevel === 'low').length,
    topErrorTypes
  };
}
