/**
import { Filter, Import, Save } from 'lucide-react';

import { systemLogger } from '../logger';
 * NCO Reinforcement Learning UI System
 *
 * Implements a phased RL approach for UI knowledge accumulation:
 * Phase 1: Data Collection - Anonymous interaction logging
 * Phase 2: Pattern Mining - Offline analysis of successful patterns
 * Phase 3: Policy Learning - Contextual Bandit for A/B testing
 * Phase 4: RLHF - Human feedback for fine-tuning
 */

// Types
export interface UIInteraction {
  id: string;
  timestamp: number;
  sessionId: string;
  componentType: string;
  action: 'view' | 'click' | 'modify' | 'export' | 'delete' | 'rate';
  context: {
    page: string;
    viewport: 'desktop' | 'tablet' | 'mobile';
    darkMode: boolean;
  };
  metadata: {
    duration?: number;
    previousAction?: string;
    success?: boolean;
    rating?: number;
    feedback?: string;
  };
}

export interface UIPattern {
  id: string;
  name: string;
  componentType: string;
  frequency: number;
  successRate: number;
  averageRating: number;
  context: {
    preferredViewport: 'desktop' | 'tablet' | 'mobile';
    preferredMode: 'dark' | 'light';
    commonActions: string[];
  };
  template: {
    html: string;
    css: string;
    props: Record<string, unknown>;
  };
  lastUpdated: number;
}

export interface PolicyRecommendation {
  componentType: string;
  score: number;
  reason: string;
  template?: UIPattern;
  confidence: number;
}

export interface LearningInsights {
  totalInteractions: number;
  uniqueComponents: number;
  topPatterns: UIPattern[];
  recentTrends: {
    period: string;
    popularComponents: string[];
    improvedComponents: string[];
  };
  recommendations: PolicyRecommendation[];
}

// Storage keys
const STORAGE_KEYS = {
  interactions: 'nco-rl-interactions',
  patterns: 'nco-rl-patterns',
  policy: 'nco-rl-policy',
  settings: 'nco-rl-settings',
};

// In-memory state
let interactions: UIInteraction[] = [];
let patterns: Map<string, UIPattern> = new Map();
let sessionId = generateSessionId();

// Helper: Generate session ID
function generateSessionId(): string {
  return `session-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

// Helper: Generate interaction ID
function generateInteractionId(): string {
  return `int-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Initialize the RL system
 */
export async function initRLSystem(): Promise<void> {
  // Load from localStorage if available
  try {
    const storedInteractions = localStorage.getItem(STORAGE_KEYS.interactions);
    if (storedInteractions) {
      interactions = JSON.parse(storedInteractions);
    }

    const storedPatterns = localStorage.getItem(STORAGE_KEYS.patterns);
    if (storedPatterns) {
      patterns = new Map(JSON.parse(storedPatterns));
    }
  } catch (error) {
    systemLogger.warn('Failed to load RL data:', error);
  }

  // Start new session
  sessionId = generateSessionId();
  systemLogger.info(`[RL System] Initialized with session: ${sessionId}`);
}

/**
 * Log a UI interaction
 */
export function logInteraction(
  componentType: string,
  action: UIInteraction['action'],
  context: UIInteraction['context'],
  metadata: UIInteraction['metadata'] = {}
): UIInteraction {
  const interaction: UIInteraction = {
    id: generateInteractionId(),
    timestamp: Date.now(),
    sessionId,
    componentType,
    action,
    context,
    metadata,
  };

  interactions.push(interaction);

  // Persist (throttled in production)
  saveInteractions();

  // Update patterns if action indicates success
  if (action === 'export' || (action === 'rate' && (metadata.rating || 0) >= 4)) {
    updatePatternFromInteraction(interaction);
  }

  return interaction;
}

/**
 * Save interactions to storage
 */
function saveInteractions(): void {
  try {
    // Keep only last 1000 interactions
    const recentInteractions = interactions.slice(-1000);
    localStorage.setItem(STORAGE_KEYS.interactions, JSON.stringify(recentInteractions));
  } catch (error) {
    systemLogger.warn('Failed to save interactions:', error);
  }
}

/**
 * Update pattern from successful interaction
 */
function updatePatternFromInteraction(interaction: UIInteraction): void {
  const { componentType, context, metadata } = interaction;
  const patternId = `pattern-${componentType}`;

  const existing = patterns.get(patternId);

  if (existing) {
    // Update existing pattern
    existing.frequency += 1;
    existing.successRate =
      (existing.successRate * (existing.frequency - 1) + 1) / existing.frequency;
    if (metadata.rating) {
      existing.averageRating =
        (existing.averageRating * (existing.frequency - 1) + metadata.rating) / existing.frequency;
    }
    existing.context.commonActions = updateCommonActions(
      existing.context.commonActions,
      interaction.action
    );
    existing.lastUpdated = Date.now();
    patterns.set(patternId, existing);
  } else {
    // Create new pattern
    const newPattern: UIPattern = {
      id: patternId,
      name: `${componentType} Pattern`,
      componentType,
      frequency: 1,
      successRate: 1,
      averageRating: metadata.rating || 4,
      context: {
        preferredViewport: context.viewport,
        preferredMode: context.darkMode ? 'dark' : 'light',
        commonActions: [interaction.action],
      },
      template: {
        html: '',
        css: '',
        props: {},
      },
      lastUpdated: Date.now(),
    };
    patterns.set(patternId, newPattern);
  }

  savePatterns();
}

/**
 * Update common actions list
 */
function updateCommonActions(actions: string[], newAction: string): string[] {
  const actionCounts = new Map<string, number>();

  // Count existing actions
  for (const action of actions) {
    actionCounts.set(action, (actionCounts.get(action) || 0) + 1);
  }

  // Add new action
  actionCounts.set(newAction, (actionCounts.get(newAction) || 0) + 1);

  // Sort by count and return top 5
  return Array.from(actionCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([action]) => action);
}

/**
 * Save patterns to storage
 */
function savePatterns(): void {
  try {
    localStorage.setItem(STORAGE_KEYS.patterns, JSON.stringify(Array.from(patterns.entries())));
  } catch (error) {
    systemLogger.warn('Failed to save patterns:', error);
  }
}

/**
 * Get recommendations based on context
 */
export function getRecommendations(
  context: {
    page?: string;
    viewport?: 'desktop' | 'tablet' | 'mobile';
    recentComponents?: string[];
  } = {}
): PolicyRecommendation[] {
  const recommendations: PolicyRecommendation[] = [];

  // Get all patterns sorted by success rate and frequency
  const sortedPatterns = Array.from(patterns.values()).sort((a, b) => {
    const scoreA = a.successRate * 0.6 + (a.averageRating / 5) * 0.4;
    const scoreB = b.successRate * 0.6 + (b.averageRating / 5) * 0.4;
    return scoreB - scoreA;
  });

  // Filter and score based on context
  for (const pattern of sortedPatterns) {
    let score =
      pattern.successRate * 0.5 +
      (pattern.averageRating / 5) * 0.3 +
      (Math.log(pattern.frequency + 1) / 10) * 0.2;

    // Boost if viewport matches
    if (context.viewport && pattern.context.preferredViewport === context.viewport) {
      score *= 1.2;
    }

    // Penalty if recently used
    if (context.recentComponents?.includes(pattern.componentType)) {
      score *= 0.7;
    }

    const confidence = Math.min(pattern.frequency / 10, 1); // More data = more confidence

    recommendations.push({
      componentType: pattern.componentType,
      score: Math.min(score, 1),
      reason: generateRecommendationReason(pattern),
      template: pattern,
      confidence,
    });
  }

  return recommendations.sort((a, b) => b.score - a.score).slice(0, 5);
}

/**
 * Generate human-readable recommendation reason
 */
function generateRecommendationReason(pattern: UIPattern): string {
  const reasons: string[] = [];

  if (pattern.successRate > 0.8) {
    reasons.push('높은 성공률');
  }
  if (pattern.averageRating >= 4) {
    reasons.push('높은 평점');
  }
  if (pattern.frequency >= 10) {
    reasons.push('자주 사용됨');
  }
  if (pattern.context.commonActions.includes('export')) {
    reasons.push('자주 내보내기됨');
  }

  return reasons.length > 0 ? reasons.join(', ') : '추천 패턴';
}

/**
 * Get learning insights
 */
export function getLearningInsights(): LearningInsights {
  const now = Date.now();
  const dayAgo = now - 24 * 60 * 60 * 1000;
  const weekAgo = now - 7 * 24 * 60 * 60 * 1000;

  // Count unique components
  const componentTypes = new Set(interactions.map((i) => i.componentType));

  // Get top patterns
  const topPatterns = Array.from(patterns.values())
    .sort((a, b) => b.frequency - a.frequency)
    .slice(0, 5);

  // Analyze recent trends
  const recentInteractions = interactions.filter((i) => i.timestamp > dayAgo);
  const recentComponents = recentInteractions.map((i) => i.componentType);
  const componentCounts = new Map<string, number>();
  for (const comp of recentComponents) {
    componentCounts.set(comp, (componentCounts.get(comp) || 0) + 1);
  }
  const popularComponents = Array.from(componentCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([comp]) => comp);

  // Find improved components (higher ratings recently)
  const improvedComponents = Array.from(patterns.values())
    .filter((p) => p.lastUpdated > weekAgo && p.averageRating >= 4)
    .map((p) => p.componentType)
    .slice(0, 3);

  return {
    totalInteractions: interactions.length,
    uniqueComponents: componentTypes.size,
    topPatterns,
    recentTrends: {
      period: '24h',
      popularComponents,
      improvedComponents,
    },
    recommendations: getRecommendations(),
  };
}

/**
 * Submit user feedback (RLHF)
 */
export function submitFeedback(componentType: string, rating: number, feedback?: string): void {
  logInteraction(
    componentType,
    'rate',
    {
      page: 'feedback',
      viewport: 'desktop',
      darkMode: true,
    },
    { rating, feedback }
  );
}

/**
 * Register a component template for learning
 */
export function registerTemplate(
  componentType: string,
  template: {
    html: string;
    css: string;
    props: Record<string, unknown>;
  }
): void {
  const patternId = `pattern-${componentType}`;
  const existing = patterns.get(patternId);

  if (existing) {
    existing.template = template;
    existing.lastUpdated = Date.now();
  } else {
    patterns.set(patternId, {
      id: patternId,
      name: `${componentType} Pattern`,
      componentType,
      frequency: 0,
      successRate: 0.5,
      averageRating: 3,
      context: {
        preferredViewport: 'desktop',
        preferredMode: 'dark',
        commonActions: [],
      },
      template,
      lastUpdated: Date.now(),
    });
  }

  savePatterns();
}

/**
 * Get pattern by component type
 */
export function getPattern(componentType: string): UIPattern | null {
  return patterns.get(`pattern-${componentType}`) || null;
}

/**
 * Export all learning data (for backup/analysis)
 */
export function exportLearningData(): {
  interactions: UIInteraction[];
  patterns: UIPattern[];
  insights: LearningInsights;
} {
  return {
    interactions: [...interactions],
    patterns: Array.from(patterns.values()),
    insights: getLearningInsights(),
  };
}

/**
 * Import learning data (for restore/migration)
 */
export function importLearningData(data: {
  interactions?: UIInteraction[];
  patterns?: UIPattern[];
}): void {
  if (data.interactions) {
    interactions = [...interactions, ...data.interactions];
    saveInteractions();
  }

  if (data.patterns) {
    for (const pattern of data.patterns) {
      patterns.set(pattern.id, pattern);
    }
    savePatterns();
  }
}

/**
 * Clear all learning data
 */
export function clearLearningData(): void {
  interactions = [];
  patterns.clear();
  localStorage.removeItem(STORAGE_KEYS.interactions);
  localStorage.removeItem(STORAGE_KEYS.patterns);
}

/**
 * Get learning statistics
 */
export function getStatistics(): {
  totalInteractions: number;
  totalPatterns: number;
  averageSuccessRate: number;
  averageRating: number;
  topComponentTypes: Array<{ type: string; count: number }>;
} {
  const patternList = Array.from(patterns.values());

  const avgSuccessRate =
    patternList.length > 0
      ? patternList.reduce((sum, p) => sum + p.successRate, 0) / patternList.length
      : 0;

  const avgRating =
    patternList.length > 0
      ? patternList.reduce((sum, p) => sum + p.averageRating, 0) / patternList.length
      : 0;

  const typeCounts = new Map<string, number>();
  for (const interaction of interactions) {
    typeCounts.set(interaction.componentType, (typeCounts.get(interaction.componentType) || 0) + 1);
  }

  const topTypes = Array.from(typeCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([type, count]) => ({ type, count }));

  return {
    totalInteractions: interactions.length,
    totalPatterns: patterns.size,
    averageSuccessRate: avgSuccessRate,
    averageRating: avgRating,
    topComponentTypes: topTypes,
  };
}

// Auto-initialize on import
if (typeof window !== 'undefined') {
  initRLSystem().catch(e => systemLogger.error('RL init failed', e));
}

export default {
  initRLSystem,
  logInteraction,
  getRecommendations,
  getLearningInsights,
  submitFeedback,
  registerTemplate,
  getPattern,
  exportLearningData,
  importLearningData,
  clearLearningData,
  getStatistics,
};
