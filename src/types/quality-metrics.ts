/**
 * Quality Metrics Types
 *
 * Defines types for code quality indicators and metrics tracking
 */

export type QualityRating = 'excellent' | 'good' | 'fair' | 'poor';
export type QualityCategory = 'performance' | 'reliability' | 'maintainability' | 'security';

export interface QualityMetric {
  name: string;
  value: number;
  rating: QualityRating;
  category: QualityCategory;
  description: string;
  threshold: {
    excellent: number;
    good: number;
    fair: number;
  };
}

export interface QualityScore {
  overall: number;
  overallRating: QualityRating;
  categories: {
    performance: number;
    reliability: number;
    maintainability: number;
    security: number;
  };
  timestamp: number;
}

export interface QualityIndicatorData {
  score: QualityScore;
  metrics: QualityMetric[];
  trends: {
    lastHour: number;
    lastDay: number;
    lastWeek: number;
  };
  issues: QualityIssue[];
}

export interface QualityIssue {
  id: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  category: QualityCategory;
  message: string;
  timestamp: number;
  resolved: boolean;
}

export interface QualityHistory {
  timestamp: number;
  score: number;
  metrics: {
    [key: string]: number;
  };
}
