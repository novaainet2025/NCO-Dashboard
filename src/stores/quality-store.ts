/**
import { Group, Store } from 'lucide-react';

 * Quality Metrics Store
 *
 * Manages quality indicator state and provides real-time quality metrics
 */

import type {
  QualityIndicatorData,
  QualityScore,
  QualityMetric,
  QualityIssue,
  QualityHistory,
  QualityRating,
  QualityCategory,
} from '@/types/quality-metrics';

interface QualityStoreState {
  data: QualityIndicatorData | null;
  history: QualityHistory[];
  isLoading: boolean;
  lastUpdate: number;
}

class QualityStore {
  private state: QualityStoreState = {
    data: null,
    history: [],
    isLoading: false,
    lastUpdate: 0,
  };

  private listeners: Set<(state: QualityStoreState) => void> = new Set();
  private maxHistoryLength = 100;

  constructor() {
    this.initializeDefaultMetrics();
  }

  /**
   * Subscribe to store changes
   */
  subscribe(listener: (state: QualityStoreState) => void): () => void {
    this.listeners.add(listener);
    // Immediately call with current state
    listener(this.state);
    return () => this.listeners.delete(listener);
  }

  /**
   * Get current state
   */
  getState(): QualityStoreState {
    return this.state;
  }

  /**
   * Initialize with default metrics
   */
  private initializeDefaultMetrics(): void {
    const defaultMetrics: QualityMetric[] = [
      {
        name: 'Response Time',
        value: 150,
        rating: 'good',
        category: 'performance',
        description: 'Average API response time',
        threshold: { excellent: 100, good: 200, fair: 500 },
      },
      {
        name: 'Error Rate',
        value: 2.5,
        rating: 'good',
        category: 'reliability',
        description: 'Percentage of failed requests',
        threshold: { excellent: 1, good: 5, fair: 10 },
      },
      {
        name: 'Code Coverage',
        value: 85,
        rating: 'excellent',
        category: 'maintainability',
        description: 'Test code coverage percentage',
        threshold: { excellent: 80, good: 60, fair: 40 },
      },
      {
        name: 'Security Score',
        value: 92,
        rating: 'excellent',
        category: 'security',
        description: 'Overall security rating',
        threshold: { excellent: 90, good: 70, fair: 50 },
      },
      {
        name: 'Uptime',
        value: 99.8,
        rating: 'excellent',
        category: 'reliability',
        description: 'System uptime percentage',
        threshold: { excellent: 99.9, good: 99, fair: 95 },
      },
      {
        name: 'Build Time',
        value: 45,
        rating: 'good',
        category: 'performance',
        description: 'Average build time in seconds',
        threshold: { excellent: 30, good: 60, fair: 120 },
      },
    ];

    const score = this.calculateScore(defaultMetrics);

    this.state.data = {
      score,
      metrics: defaultMetrics,
      trends: {
        lastHour: 0,
        lastDay: 2.5,
        lastWeek: 5.2,
      },
      issues: [],
    };

    this.state.lastUpdate = Date.now();
    this.notifyListeners();
  }

  /**
   * Calculate overall quality score from metrics
   */
  private calculateScore(metrics: QualityMetric[]): QualityScore {
    const categoryScores: { [key in QualityCategory]: number[] } = {
      performance: [],
      reliability: [],
      maintainability: [],
      security: [],
    };

    // Group metrics by category
    metrics.forEach((metric) => {
      const normalizedScore = this.normalizeMetricValue(metric);
      categoryScores[metric.category].push(normalizedScore);
    });

    // Calculate category averages
    const categories = {
      performance: this.average(categoryScores.performance) || 0,
      reliability: this.average(categoryScores.reliability) || 0,
      maintainability: this.average(categoryScores.maintainability) || 0,
      security: this.average(categoryScores.security) || 0,
    };

    // Calculate overall score (weighted average)
    const overall =
      categories.performance * 0.3 +
      categories.reliability * 0.3 +
      categories.maintainability * 0.2 +
      categories.security * 0.2;

    return {
      overall: Math.round(overall * 10) / 10,
      overallRating: this.getRatingFromScore(overall),
      categories,
      timestamp: Date.now(),
    };
  }

  /**
   * Normalize metric value to 0-100 scale
   */
  private normalizeMetricValue(metric: QualityMetric): number {
    const { value, threshold, name } = metric;

    // For percentage-based metrics (higher is better)
    if (name.includes('Coverage') || name.includes('Uptime') || name.includes('Score')) {
      return value;
    }

    // For time/error-based metrics (lower is better)
    if (value <= threshold.excellent) return 100;
    if (value <= threshold.good) return 80;
    if (value <= threshold.fair) return 60;
    return 40;
  }

  /**
   * Get rating from numeric score
   */
  private getRatingFromScore(score: number): QualityRating {
    if (score >= 90) return 'excellent';
    if (score >= 75) return 'good';
    if (score >= 60) return 'fair';
    return 'poor';
  }

  /**
   * Calculate average of numbers
   */
  private average(numbers: number[]): number {
    if (numbers.length === 0) return 0;
    return numbers.reduce((sum, n) => sum + n, 0) / numbers.length;
  }

  /**
   * Update a specific metric value
   */
  updateMetric(name: string, value: number): void {
    if (!this.state.data) return;

    const metricIndex = this.state.data.metrics.findIndex((m) => m.name === name);
    if (metricIndex === -1) return;

    const metric = this.state.data.metrics[metricIndex];
    const updatedMetric = {
      ...metric,
      value,
      rating: this.getMetricRating(metric, value),
    };

    const updatedMetrics = [...this.state.data.metrics];
    updatedMetrics[metricIndex] = updatedMetric;

    const newScore = this.calculateScore(updatedMetrics);

    this.state.data = {
      ...this.state.data,
      metrics: updatedMetrics,
      score: newScore,
    };

    this.addToHistory(newScore, updatedMetrics);
    this.state.lastUpdate = Date.now();
    this.notifyListeners();
  }

  /**
   * Get metric rating based on thresholds
   */
  private getMetricRating(metric: QualityMetric, value: number): QualityRating {
    const { threshold, name } = metric;

    // For percentage-based metrics (higher is better)
    if (name.includes('Coverage') || name.includes('Uptime') || name.includes('Score')) {
      if (value >= threshold.excellent) return 'excellent';
      if (value >= threshold.good) return 'good';
      if (value >= threshold.fair) return 'fair';
      return 'poor';
    }

    // For time/error-based metrics (lower is better)
    if (value <= threshold.excellent) return 'excellent';
    if (value <= threshold.good) return 'good';
    if (value <= threshold.fair) return 'fair';
    return 'poor';
  }

  /**
   * Add quality issue
   */
  addIssue(issue: Omit<QualityIssue, 'id' | 'timestamp' | 'resolved'>): void {
    if (!this.state.data) return;

    const newIssue: QualityIssue = {
      ...issue,
      id: `issue-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      timestamp: Date.now(),
      resolved: false,
    };

    this.state.data = {
      ...this.state.data,
      issues: [...this.state.data.issues, newIssue],
    };

    this.notifyListeners();
  }

  /**
   * Resolve a quality issue
   */
  resolveIssue(issueId: string): void {
    if (!this.state.data) return;

    this.state.data = {
      ...this.state.data,
      issues: this.state.data.issues.map((issue) =>
        issue.id === issueId ? { ...issue, resolved: true } : issue
      ),
    };

    this.notifyListeners();
  }

  /**
   * Add to history
   */
  private addToHistory(score: QualityScore, metrics: QualityMetric[]): void {
    const historyEntry: QualityHistory = {
      timestamp: Date.now(),
      score: score.overall,
      metrics: metrics.reduce((acc, m) => {
        acc[m.name] = m.value;
        return acc;
      }, {} as { [key: string]: number }),
    };

    this.state.history = [...this.state.history, historyEntry].slice(-this.maxHistoryLength);
  }

  /**
   * Update trends based on history
   */
  updateTrends(): void {
    if (!this.state.data || this.state.history.length < 2) return;

    const now = Date.now();
    const oneHourAgo = now - 60 * 60 * 1000;
    const oneDayAgo = now - 24 * 60 * 60 * 1000;
    const oneWeekAgo = now - 7 * 24 * 60 * 60 * 1000;

    const lastHourScores = this.state.history
      .filter((h) => h.timestamp >= oneHourAgo)
      .map((h) => h.score);

    const lastDayScores = this.state.history
      .filter((h) => h.timestamp >= oneDayAgo)
      .map((h) => h.score);

    const lastWeekScores = this.state.history
      .filter((h) => h.timestamp >= oneWeekAgo)
      .map((h) => h.score);

    const currentScore = this.state.data.score.overall;

    this.state.data = {
      ...this.state.data,
      trends: {
        lastHour: this.calculateTrend(currentScore, lastHourScores),
        lastDay: this.calculateTrend(currentScore, lastDayScores),
        lastWeek: this.calculateTrend(currentScore, lastWeekScores),
      },
    };

    this.notifyListeners();
  }

  /**
   * Calculate trend percentage
   */
  private calculateTrend(current: number, historical: number[]): number {
    if (historical.length === 0) return 0;
    const avg = this.average(historical);
    if (avg === 0) return 0;
    return Math.round(((current - avg) / avg) * 100 * 10) / 10;
  }

  /**
   * Simulate metric updates (for demo purposes)
   */
  simulateUpdates(): void {
    if (!this.state.data) return;

    const metrics = this.state.data.metrics;
    const randomMetric = metrics[Math.floor(Math.random() * metrics.length)];

    // Generate slight variation in value
    const variation = (Math.random() - 0.5) * 0.1; // ±5%
    const newValue = randomMetric.value * (1 + variation);

    this.updateMetric(randomMetric.name, Math.round(newValue * 10) / 10);
    this.updateTrends();
  }

  /**
   * Notify all listeners of state changes
   */
  private notifyListeners(): void {
    this.listeners.forEach((listener) => listener(this.state));
  }
}

// Export singleton instance
export const qualityStore = new QualityStore();
