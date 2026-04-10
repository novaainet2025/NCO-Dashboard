/**
 * NCO Self-Learning System - Self Modifier
 * Darwin Gödel Machine inspired self-improvement loop
 */

import type { GeneratedRule } from './rule-generator';
import type { ValidationResult } from './rule-validator';

export interface CodeModification {
  id: string;
  file: string;
  originalCode: string;
  modifiedCode: string;
  reason: string;
  status: 'proposed' | 'applied' | 'rolled_back' | 'archived';
  benchmarkBefore: number;
  benchmarkAfter: number | null;
  appliedAt: number | null;
  createdAt: number;
}

export interface EvolutionArchive {
  id: string;
  version: string;
  rules: GeneratedRule[];
  performance: {
    successRate: number;
    avgDuration: number;
    errorPreventionRate: number;
    totalTriggers: number;
  };
  parentArchiveId: string | null;
  createdAt: number;
  isActive: boolean;
}

export interface ImprovementSuggestion {
  type: 'rule_modification' | 'rule_combination' | 'new_rule' | 'rule_removal';
  targetRuleIds: string[];
  description: string;
  expectedImprovement: number;
  confidence: number;
  suggestedChanges: Record<string, unknown>;
}

/**
 * Generate improvement suggestions based on validation results
 */
export function generateImprovementSuggestions(
  rules: GeneratedRule[],
  validationResults: ValidationResult[]
): ImprovementSuggestion[] {
  const suggestions: ImprovementSuggestion[] = [];

  // Find rules that need improvement
  const rulesToImprove = validationResults.filter(r => r.recommendation === 'improve');

  for (const result of rulesToImprove) {
    const rule = rules.find(r => r.id === result.ruleId);
    if (!rule) continue;

    // Suggest condition refinement for low effectiveness
    if (result.effectivenessScore < 0.5) {
      suggestions.push({
        type: 'rule_modification',
        targetRuleIds: [rule.id],
        description: `Refine conditions for rule "${rule.name}" - currently ${(result.effectivenessScore * 100).toFixed(0)}% effective`,
        expectedImprovement: 0.2,
        confidence: 0.6,
        suggestedChanges: {
          action: 'narrow_conditions',
          reason: 'Too many false positives'
        }
      });
    }
  }

  // Find similar rules that could be combined
  const rulesByType = new Map<string, GeneratedRule[]>();
  for (const rule of rules) {
    const existing = rulesByType.get(rule.type) || [];
    existing.push(rule);
    rulesByType.set(rule.type, existing);
  }

  for (const [type, typeRules] of rulesByType) {
    if (typeRules.length >= 3) {
      // Check if rules have similar conditions
      const similarRules = findSimilarRules(typeRules);
      if (similarRules.length >= 2) {
        suggestions.push({
          type: 'rule_combination',
          targetRuleIds: similarRules.map(r => r.id),
          description: `Combine ${similarRules.length} similar ${type} rules for efficiency`,
          expectedImprovement: 0.15,
          confidence: 0.7,
          suggestedChanges: {
            action: 'merge_rules',
            newRuleName: `Combined ${type} prevention`
          }
        });
      }
    }
  }

  // Suggest removal of consistently ineffective rules
  const rulesToRemove = validationResults.filter(r => r.recommendation === 'deactivate');
  for (const result of rulesToRemove) {
    suggestions.push({
      type: 'rule_removal',
      targetRuleIds: [result.ruleId],
      description: `Remove ineffective rule (${(result.effectivenessScore * 100).toFixed(0)}% effective)`,
      expectedImprovement: 0.05,
      confidence: 0.9,
      suggestedChanges: {
        action: 'deactivate',
        reason: result.reasons.join(', ')
      }
    });
  }

  return suggestions.sort((a, b) => b.expectedImprovement - a.expectedImprovement);
}

/**
 * Find rules with similar conditions
 */
function findSimilarRules(rules: GeneratedRule[]): GeneratedRule[] {
  const similar: GeneratedRule[] = [];

  for (let i = 0; i < rules.length; i++) {
    for (let j = i + 1; j < rules.length; j++) {
      if (areConditionsSimilar(rules[i].condition, rules[j].condition)) {
        if (!similar.includes(rules[i])) similar.push(rules[i]);
        if (!similar.includes(rules[j])) similar.push(rules[j]);
      }
    }
  }

  return similar;
}

function areConditionsSimilar(
  cond1: GeneratedRule['condition'],
  cond2: GeneratedRule['condition']
): boolean {
  // Compare providers
  const providers1 = new Set(cond1.providers || []);
  const providers2 = new Set(cond2.providers || []);
  const providerOverlap = [...providers1].filter(p => providers2.has(p)).length;

  // Compare task types
  const types1 = new Set(cond1.taskTypes || []);
  const types2 = new Set(cond2.taskTypes || []);
  const typeOverlap = [...types1].filter(t => types2.has(t)).length;

  // Consider similar if significant overlap
  const totalProviders = Math.max(providers1.size, providers2.size);
  const totalTypes = Math.max(types1.size, types2.size);

  const providerSimilarity = totalProviders > 0 ? providerOverlap / totalProviders : 1;
  const typeSimilarity = totalTypes > 0 ? typeOverlap / totalTypes : 1;

  return (providerSimilarity + typeSimilarity) / 2 >= 0.7;
}

/**
 * Create an archive of the current system state
 */
export function createArchive(
  rules: GeneratedRule[],
  performance: EvolutionArchive['performance'],
  parentArchiveId: string | null = null
): EvolutionArchive {
  const version = generateVersion();

  return {
    id: `archive-${Date.now()}`,
    version,
    rules: rules.map(r => ({ ...r })), // Deep copy
    performance,
    parentArchiveId,
    createdAt: Date.now(),
    isActive: true
  };
}

function generateVersion(): string {
  const date = new Date();
  return `v${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, '0')}.${String(date.getDate()).padStart(2, '0')}-${Date.now().toString(36).slice(-4)}`;
}

/**
 * Compare two archives to determine if improvement occurred
 */
export function compareArchives(
  current: EvolutionArchive,
  previous: EvolutionArchive
): {
  improved: boolean;
  metrics: {
    successRateDelta: number;
    durationDelta: number;
    preventionRateDelta: number;
  };
  summary: string;
} {
  const successRateDelta = current.performance.successRate - previous.performance.successRate;
  const durationDelta = previous.performance.avgDuration - current.performance.avgDuration; // Lower is better
  const preventionRateDelta = current.performance.errorPreventionRate - previous.performance.errorPreventionRate;

  // Consider improved if any significant positive change
  const improved = successRateDelta > 0.05 || durationDelta > 100 || preventionRateDelta > 0.05;

  let summary = '';
  if (successRateDelta > 0) {
    summary += `Success rate improved by ${(successRateDelta * 100).toFixed(1)}%. `;
  } else if (successRateDelta < 0) {
    summary += `Success rate decreased by ${(Math.abs(successRateDelta) * 100).toFixed(1)}%. `;
  }

  if (durationDelta > 0) {
    summary += `Response time improved by ${durationDelta.toFixed(0)}ms. `;
  }

  if (preventionRateDelta > 0) {
    summary += `Error prevention improved by ${(preventionRateDelta * 100).toFixed(1)}%.`;
  }

  return {
    improved,
    metrics: { successRateDelta, durationDelta, preventionRateDelta },
    summary: summary.trim() || 'No significant changes detected.'
  };
}

/**
 * Select diverse archives to maintain (avoid local optima)
 */
export function selectDiverseArchives(
  archives: EvolutionArchive[],
  maxToKeep: number = 15
): EvolutionArchive[] {
  if (archives.length <= maxToKeep) {
    return archives;
  }

  // Sort by performance
  const sorted = [...archives].sort(
    (a, b) => b.performance.successRate - a.performance.successRate
  );

  // Keep top 10 by performance
  const topPerformers = sorted.slice(0, 10);

  // Keep some diverse ones (different rule counts, older versions)
  const remaining = sorted.slice(10);
  const diverse: EvolutionArchive[] = [];

  // Add one with fewest rules
  const minRules = remaining.reduce((min, a) =>
    a.rules.length < min.rules.length ? a : min, remaining[0]);
  if (minRules) diverse.push(minRules);

  // Add one with most rules
  const maxRules = remaining.reduce((max, a) =>
    a.rules.length > max.rules.length ? a : max, remaining[0]);
  if (maxRules && maxRules !== minRules) diverse.push(maxRules);

  // Add oldest (for historical reference)
  const oldest = remaining.reduce((old, a) =>
    a.createdAt < old.createdAt ? a : old, remaining[0]);
  if (oldest && !diverse.includes(oldest)) diverse.push(oldest);

  // Fill remaining slots
  const selected = [...topPerformers, ...diverse];
  const needed = maxToKeep - selected.length;

  if (needed > 0) {
    const unselected = remaining.filter(a => !selected.includes(a));
    selected.push(...unselected.slice(0, needed));
  }

  return selected.slice(0, maxToKeep);
}

/**
 * Self-modification loop (one iteration)
 */
export async function runSelfModificationCycle(
  currentRules: GeneratedRule[],
  validationResults: ValidationResult[],
  getCurrentPerformance: () => Promise<EvolutionArchive['performance']>
): Promise<{
  suggestions: ImprovementSuggestion[];
  archive: EvolutionArchive;
  shouldContinue: boolean;
}> {
  // 1. Generate improvement suggestions
  const suggestions = generateImprovementSuggestions(currentRules, validationResults);

  // 2. Get current performance
  const performance = await getCurrentPerformance();

  // 3. Create archive
  const archive = createArchive(currentRules, performance);

  // 4. Determine if we should continue improving
  const shouldContinue = suggestions.length > 0 &&
    suggestions.some(s => s.expectedImprovement > 0.1 && s.confidence > 0.5);

  return {
    suggestions,
    archive,
    shouldContinue
  };
}
