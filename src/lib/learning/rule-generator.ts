/**
 * NCO Self-Learning System - Rule Generator
 * Automatically generates prevention rules from patterns
 */

import type { PatternCluster } from './pattern-cluster';

export interface GeneratedRule {
  id: string;
  name: string;
  description: string;
  type: 'pre_check' | 'prompt_enhance' | 'provider_skip' | 'retry_strategy' | 'fallback' | 'warn';
  condition: {
    providers?: string[];
    taskTypes?: string[];
    errorPatterns?: string[];
    expression?: string;
  };
  action: {
    type: string;
    config: Record<string, unknown>;
  };
  source: 'auto' | 'ai_suggested' | 'manual' | 'evolved';
  confidence: number;
  priority: number;
  isActive: boolean;
  createdAt: number;
}

// Rule generation templates based on error types
const RULE_TEMPLATES: Record<string, Partial<GeneratedRule>> = {
  syntax: {
    type: 'warn',
    action: {
      type: 'warn',
      config: {
        message: 'Syntax error detected. Check for typos and proper syntax.'
      }
    }
  },
  type: {
    type: 'prompt_enhance',
    action: {
      type: 'prompt_enhance',
      config: {
        suffix: '\n\nNote: Ensure all types are correctly defined and imported.'
      }
    }
  },
  lint: {
    type: 'pre_check',
    action: {
      type: 'warn',
      config: {
        message: 'This code pattern has caused lint errors before.'
      }
    }
  },
  test: {
    type: 'retry_strategy',
    action: {
      type: 'retry',
      config: {
        maxRetries: 2,
        backoffMs: 1000
      }
    }
  },
  build: {
    type: 'warn',
    action: {
      type: 'warn',
      config: {
        message: 'Build errors have occurred with similar code. Review carefully.'
      }
    }
  },
  runtime: {
    type: 'prompt_enhance',
    action: {
      type: 'prompt_enhance',
      config: {
        suffix: '\n\nNote: Add proper error handling for edge cases.'
      }
    }
  },
  timeout: {
    type: 'retry_strategy',
    action: {
      type: 'retry',
      config: {
        maxRetries: 3,
        backoffMs: 2000,
        timeoutMs: 60000
      }
    }
  },
  network: {
    type: 'fallback',
    action: {
      type: 'fallback',
      config: {
        fallbackProvider: 'ollama',
        message: 'Network error detected. Consider local processing.'
      }
    }
  }
};

/**
 * Generate a rule from an error pattern cluster
 */
export function generateRuleFromCluster(cluster: PatternCluster): GeneratedRule {
  const template = RULE_TEMPLATES[cluster.errorType] || RULE_TEMPLATES.runtime;
  const timestamp = Date.now();

  // Extract common patterns from error messages
  const sampleErrors = cluster.patterns.slice(0, 3).map(p => p.errorMessage.slice(0, 100));

  // Generate descriptive name
  const name = `Auto: ${cluster.errorType} prevention (${cluster.affectedTools.join(', ')})`;

  // Generate description
  const description = `Automatically generated rule to prevent ${cluster.errorType} errors. ` +
    `This pattern occurred ${cluster.occurrenceCount} times across ${cluster.affectedTools.length} tool(s). ` +
    `Sample: "${sampleErrors[0]?.slice(0, 50)}..."`;

  // Calculate confidence based on occurrence count and consistency
  const confidence = Math.min(cluster.occurrenceCount / 10, 1.0);

  // Calculate priority based on frequency and impact
  const priority = cluster.frequencyLevel === 'high' ? 80 :
                   cluster.frequencyLevel === 'medium' ? 50 : 20;

  return {
    id: `rule-auto-${cluster.fingerprint}-${timestamp}`,
    name,
    description,
    type: template.type as GeneratedRule['type'],
    condition: {
      providers: cluster.affectedTools,
      errorPatterns: [cluster.fingerprint],
    },
    action: template.action as GeneratedRule['action'],
    source: 'auto',
    confidence,
    priority,
    isActive: confidence >= 0.5, // Only auto-activate high-confidence rules
    createdAt: timestamp
  };
}

/**
 * Generate rules from multiple clusters
 */
export function generateRulesFromClusters(
  clusters: PatternCluster[],
  minConfidence: number = 0.3
): GeneratedRule[] {
  return clusters
    .map(generateRuleFromCluster)
    .filter(rule => rule.confidence >= minConfidence)
    .sort((a, b) => b.priority - a.priority);
}

/**
 * Generate a rule from user correction
 */
export function generateRuleFromCorrection(
  correction: {
    text: string;
    confidence: number;
    type: string;
  }
): GeneratedRule | null {
  // Only generate rules from high-confidence corrections
  if (correction.confidence < 0.7) {
    return null;
  }

  const timestamp = Date.now();

  // Parse the correction to extract action
  const action = parseCorrection(correction.text);
  if (!action) {
    return null;
  }

  return {
    id: `rule-correction-${timestamp}`,
    name: `User correction: ${correction.text.slice(0, 50)}`,
    description: `Rule generated from user correction: "${correction.text}"`,
    type: action.type as GeneratedRule['type'],
    condition: {},
    action: action,
    source: 'manual',
    confidence: correction.confidence,
    priority: 70, // User corrections get high priority
    isActive: true,
    createdAt: timestamp
  };
}

/**
 * Parse correction text to extract actionable rule
 */
function parseCorrection(text: string): GeneratedRule['action'] | null {
  const lower = text.toLowerCase();

  // "Use X instead of Y"
  const insteadMatch = text.match(/use\s+(.+?)\s+instead\s+of\s+(.+)/i);
  if (insteadMatch) {
    return {
      type: 'prompt_enhance',
      config: {
        replace: { from: insteadMatch[2], to: insteadMatch[1] },
        message: text
      }
    };
  }

  // "Don't use X"
  const dontMatch = text.match(/don'?t\s+(use|do)\s+(.+)/i);
  if (dontMatch) {
    return {
      type: 'warn',
      config: {
        pattern: dontMatch[2],
        message: text
      }
    };
  }

  // "Always use X"
  const alwaysMatch = text.match(/always\s+(use|do|prefer)\s+(.+)/i);
  if (alwaysMatch) {
    return {
      type: 'prompt_enhance',
      config: {
        suffix: `\n\nRemember: ${text}`,
        message: text
      }
    };
  }

  // "Remember: X"
  const rememberMatch = text.match(/remember[:\s]+(.+)/i);
  if (rememberMatch) {
    return {
      type: 'prompt_enhance',
      config: {
        suffix: `\n\nNote: ${rememberMatch[1]}`,
        message: text
      }
    };
  }

  return null;
}

/**
 * Validate a generated rule
 */
export function validateRule(rule: GeneratedRule): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (!rule.id) errors.push('Rule must have an ID');
  if (!rule.name) errors.push('Rule must have a name');
  if (!rule.type) errors.push('Rule must have a type');
  if (!rule.action) errors.push('Rule must have an action');
  if (rule.confidence < 0 || rule.confidence > 1) errors.push('Confidence must be between 0 and 1');
  if (rule.priority < 0 || rule.priority > 100) errors.push('Priority must be between 0 and 100');

  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * Merge similar rules
 */
export function mergeRules(rules: GeneratedRule[]): GeneratedRule[] {
  const merged: GeneratedRule[] = [];

  for (const rule of rules) {
    const similar = merged.find(r =>
      r.type === rule.type &&
      JSON.stringify(r.condition) === JSON.stringify(rule.condition)
    );

    if (similar) {
      // Keep the higher confidence one
      if (rule.confidence > similar.confidence) {
        const index = merged.indexOf(similar);
        merged[index] = rule;
      }
    } else {
      merged.push(rule);
    }
  }

  return merged;
}
