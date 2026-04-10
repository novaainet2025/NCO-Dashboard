import { vibeLogger } from '../logger';
/**
 * Vibe Learning System - RLHF-Style Continuous Quality Improvement
 *
 * Features:
 * - Track success/failure patterns from user feedback
 * - Extract what makes a "good" vs "bad" generated page
 * - Auto-tune prompts based on learned patterns
 * - Learn from user corrections
 * - Dynamic prompt enhancement based on success rates
 *
 * Integration:
 * - Connects to vite-learning-plugin.ts for data persistence
 * - Uses existing SQLite infrastructure via db-manager
 *
 * @version 1.0.0
 */

// ============================================================================
// Types & Interfaces
// ============================================================================

export interface GenerationInput {
  id: string;
  prompt: string;
  intent: string;
  websiteType: string;
  requestedFeatures: string[];
  context: {
    sessionId?: string;
    previousGenerations?: string[];
    userPreferences?: Record<string, any>;
  };
  timestamp: number;
}

export interface GenerationOutput {
  id: string;
  generationId: string;
  success: boolean;
  filesGenerated: GeneratedFile[];
  sectionsCreated: string[];
  animationsUsed: string[];
  designPatterns: string[];
  colorScheme: string;
  executionTimeMs: number;
  tokenCount: number;
  aiProvider: string;
  rawResponse?: string;
  errorMessage?: string;
}

export interface GeneratedFile {
  path: string;
  type: 'component' | 'page' | 'style' | 'config' | 'other';
  lineCount: number;
  hasAnimations: boolean;
  hasResponsive: boolean;
}

export interface VibeFeedback {
  id: string;
  generationId: string;
  rating: number; // 1-5 scale
  categories: FeedbackCategory[];
  userComment?: string;
  corrections?: FeedbackCorrection[];
  timestamp: number;
  sessionId?: string;
}

export interface FeedbackCategory {
  category: 'design' | 'animation' | 'responsiveness' | 'content' | 'code_quality' | 'performance' | 'accessibility';
  rating: number; // 1-5 scale
  issues?: string[];
}

export interface FeedbackCorrection {
  type: 'style_change' | 'content_change' | 'structure_change' | 'animation_change';
  before: string;
  after: string;
  reason?: string;
}

export interface LearnedPattern {
  id: string;
  pattern: string;
  category: PatternCategory;
  successRate: number;
  sampleCount: number;
  recommendation: string;
  weight: number;
  lastUpdated: number;
  createdAt: number;
  decay: number; // 0-1, how much the pattern has decayed
  tags: string[];
}

export type PatternCategory =
  | 'animation'
  | 'design'
  | 'layout'
  | 'color'
  | 'typography'
  | 'interaction'
  | 'content'
  | 'performance'
  | 'accessibility';

export interface PromptContext {
  websiteType: string;
  requestedFeatures: string[];
  userPreferences?: Record<string, any>;
  previousFeedback?: VibeFeedback[];
  complexity: 'simple' | 'moderate' | 'complex';
}

export interface QualityTrend {
  date: string;
  avgRating: number;
  totalGenerations: number;
  successRate: number;
  topPatterns: string[];
  improvementAreas: string[];
}

export interface LearningRule {
  id: string;
  condition: RuleCondition;
  action: RuleAction;
  priority: number;
  isActive: boolean;
  triggerCount: number;
  successCount: number;
  lastTriggered?: number;
}

export interface RuleCondition {
  type: 'category_rating' | 'overall_rating' | 'pattern_match' | 'feedback_keyword';
  category?: string;
  threshold?: number;
  operator: '<' | '>' | '<=' | '>=' | '==' | 'contains';
  value: string | number;
}

export interface RuleAction {
  type: 'add_pattern' | 'boost_weight' | 'reduce_weight' | 'add_suggestion' | 'modify_prompt';
  patternId?: string;
  suggestion?: string;
  weightChange?: number;
  promptModification?: string;
}

export interface PromptEnhancement {
  basePrompt: string;
  additions: string[];
  patternWeights: Map<string, number>;
  totalBoost: number;
  appliedPatterns: string[];
}

// ============================================================================
// Learning Data Storage (In-Memory + API Sync)
// ============================================================================

interface LearningDataStore {
  generations: Map<string, { input: GenerationInput; output: GenerationOutput }>;
  feedbacks: Map<string, VibeFeedback>;
  patterns: Map<string, LearnedPattern>;
  rules: Map<string, LearningRule>;
  promptTemplates: Map<string, string>;
  lastSync: number;
}

const learningStore: LearningDataStore = {
  generations: new Map(),
  feedbacks: new Map(),
  patterns: new Map(),
  rules: new Map(),
  promptTemplates: new Map(),
  lastSync: 0,
};

// ============================================================================
// Default Learning Rules Engine
// ============================================================================

const DEFAULT_LEARNING_RULES: LearningRule[] = [
  // Animation Rules
  {
    id: 'rule-anim-low',
    condition: { type: 'category_rating', category: 'animation', threshold: 3, operator: '<', value: 3 },
    action: { type: 'add_suggestion', suggestion: 'Add more GSAP/Framer Motion animations to hero sections and cards. Include stagger effects and scroll-triggered animations.' },
    priority: 10,
    isActive: true,
    triggerCount: 0,
    successCount: 0,
  },
  {
    id: 'rule-anim-high',
    condition: { type: 'category_rating', category: 'animation', threshold: 4, operator: '>=', value: 4 },
    action: { type: 'boost_weight', patternId: 'pattern-animations', weightChange: 0.1 },
    priority: 5,
    isActive: true,
    triggerCount: 0,
    successCount: 0,
  },

  // Design Rules
  {
    id: 'rule-design-low',
    condition: { type: 'category_rating', category: 'design', threshold: 3, operator: '<', value: 3 },
    action: { type: 'add_suggestion', suggestion: 'Enhance visual design with glassmorphism effects (backdrop-blur, semi-transparent backgrounds), neumorphism shadows, and premium gradient backgrounds.' },
    priority: 10,
    isActive: true,
    triggerCount: 0,
    successCount: 0,
  },
  {
    id: 'rule-design-high',
    condition: { type: 'category_rating', category: 'design', threshold: 4, operator: '>=', value: 4 },
    action: { type: 'boost_weight', patternId: 'pattern-glassmorphism', weightChange: 0.1 },
    priority: 5,
    isActive: true,
    triggerCount: 0,
    successCount: 0,
  },

  // Responsiveness Rules
  {
    id: 'rule-responsive-low',
    condition: { type: 'category_rating', category: 'responsiveness', threshold: 3, operator: '<', value: 3 },
    action: { type: 'add_suggestion', suggestion: 'Improve responsive design with mobile-first approach. Add proper breakpoints (sm:, md:, lg:, xl:) for all sections. Ensure touch-friendly interactions.' },
    priority: 10,
    isActive: true,
    triggerCount: 0,
    successCount: 0,
  },

  // Content Rules
  {
    id: 'rule-content-low',
    condition: { type: 'category_rating', category: 'content', threshold: 3, operator: '<', value: 3 },
    action: { type: 'add_suggestion', suggestion: 'Generate more contextual, industry-specific content. Avoid generic placeholder text. Include realistic business information, testimonials, and CTAs.' },
    priority: 10,
    isActive: true,
    triggerCount: 0,
    successCount: 0,
  },

  // Code Quality Rules
  {
    id: 'rule-code-low',
    condition: { type: 'category_rating', category: 'code_quality', threshold: 3, operator: '<', value: 3 },
    action: { type: 'add_suggestion', suggestion: 'Improve code organization with proper component separation. Use TypeScript types, add comments, and follow React best practices.' },
    priority: 8,
    isActive: true,
    triggerCount: 0,
    successCount: 0,
  },

  // Overall Rating Rules
  {
    id: 'rule-overall-excellent',
    condition: { type: 'overall_rating', threshold: 4.5, operator: '>=', value: 4.5 },
    action: { type: 'add_pattern', patternId: 'extract-success-pattern' },
    priority: 15,
    isActive: true,
    triggerCount: 0,
    successCount: 0,
  },
  {
    id: 'rule-overall-poor',
    condition: { type: 'overall_rating', threshold: 2, operator: '<', value: 2 },
    action: { type: 'reduce_weight', patternId: 'current-approach', weightChange: -0.2 },
    priority: 15,
    isActive: true,
    triggerCount: 0,
    successCount: 0,
  },

  // Performance Rules
  {
    id: 'rule-perf-low',
    condition: { type: 'category_rating', category: 'performance', threshold: 3, operator: '<', value: 3 },
    action: { type: 'add_suggestion', suggestion: 'Optimize performance: lazy load images, minimize re-renders, use React.memo for expensive components, add loading states.' },
    priority: 7,
    isActive: true,
    triggerCount: 0,
    successCount: 0,
  },

  // Accessibility Rules
  {
    id: 'rule-a11y-low',
    condition: { type: 'category_rating', category: 'accessibility', threshold: 3, operator: '<', value: 3 },
    action: { type: 'add_suggestion', suggestion: 'Improve accessibility: add aria-labels, ensure keyboard navigation, use semantic HTML, maintain color contrast ratios.' },
    priority: 7,
    isActive: true,
    triggerCount: 0,
    successCount: 0,
  },
];

// ============================================================================
// Default Patterns (Initial Seed)
// ============================================================================

const DEFAULT_PATTERNS: LearnedPattern[] = [
  {
    id: 'pattern-animations',
    pattern: 'Use Framer Motion with staggerChildren, whileInView, and smooth easing',
    category: 'animation',
    successRate: 0.75,
    sampleCount: 10,
    recommendation: 'Add entrance animations with staggerChildren: 0.1, use whileInView for scroll-triggered effects',
    weight: 0.8,
    lastUpdated: Date.now(),
    createdAt: Date.now(),
    decay: 0,
    tags: ['framer-motion', 'scroll', 'stagger'],
  },
  {
    id: 'pattern-glassmorphism',
    pattern: 'Apply glassmorphism with backdrop-blur and semi-transparent backgrounds',
    category: 'design',
    successRate: 0.82,
    sampleCount: 15,
    recommendation: 'Use bg-white/10 backdrop-blur-xl border border-white/20 for glass effects',
    weight: 0.85,
    lastUpdated: Date.now(),
    createdAt: Date.now(),
    decay: 0,
    tags: ['glass', 'blur', 'modern'],
  },
  {
    id: 'pattern-gradients',
    pattern: 'Use gradient backgrounds and text for visual interest',
    category: 'color',
    successRate: 0.78,
    sampleCount: 12,
    recommendation: 'Apply bg-gradient-to-r for backgrounds, bg-clip-text text-transparent for gradient text',
    weight: 0.75,
    lastUpdated: Date.now(),
    createdAt: Date.now(),
    decay: 0,
    tags: ['gradient', 'color', 'text'],
  },
  {
    id: 'pattern-hover-effects',
    pattern: 'Add hover effects to interactive elements',
    category: 'interaction',
    successRate: 0.85,
    sampleCount: 20,
    recommendation: 'Use whileHover={{ scale: 1.05, y: -5 }} and shadow transitions on cards and buttons',
    weight: 0.9,
    lastUpdated: Date.now(),
    createdAt: Date.now(),
    decay: 0,
    tags: ['hover', 'scale', 'shadow'],
  },
  {
    id: 'pattern-responsive-grid',
    pattern: 'Use responsive grid layouts with proper breakpoints',
    category: 'layout',
    successRate: 0.88,
    sampleCount: 25,
    recommendation: 'Use grid-cols-1 md:grid-cols-2 lg:grid-cols-3 for responsive grids',
    weight: 0.92,
    lastUpdated: Date.now(),
    createdAt: Date.now(),
    decay: 0,
    tags: ['grid', 'responsive', 'breakpoints'],
  },
  {
    id: 'pattern-hero-section',
    pattern: 'Full-height hero with animated background elements',
    category: 'layout',
    successRate: 0.80,
    sampleCount: 18,
    recommendation: 'Create min-h-screen hero with floating orbs (absolute positioned, blur-3xl) and centered content',
    weight: 0.85,
    lastUpdated: Date.now(),
    createdAt: Date.now(),
    decay: 0,
    tags: ['hero', 'full-screen', 'orbs'],
  },
  {
    id: 'pattern-typography-hierarchy',
    pattern: 'Clear typography hierarchy with size and weight variations',
    category: 'typography',
    successRate: 0.76,
    sampleCount: 14,
    recommendation: 'Use text-5xl font-bold for headings, text-xl text-gray-600 for subheadings, consistent spacing',
    weight: 0.78,
    lastUpdated: Date.now(),
    createdAt: Date.now(),
    decay: 0,
    tags: ['typography', 'hierarchy', 'fonts'],
  },
  {
    id: 'pattern-cta-buttons',
    pattern: 'Prominent CTA buttons with animation and contrast',
    category: 'interaction',
    successRate: 0.83,
    sampleCount: 22,
    recommendation: 'Use gradient backgrounds, rounded-full, hover scale, and shadow-lg for CTAs',
    weight: 0.87,
    lastUpdated: Date.now(),
    createdAt: Date.now(),
    decay: 0,
    tags: ['cta', 'button', 'conversion'],
  },
];

// Initialize default patterns and rules
function initializeDefaults(): void {
  if (learningStore.patterns.size === 0) {
    DEFAULT_PATTERNS.forEach(p => learningStore.patterns.set(p.id, { ...p }));
  }
  if (learningStore.rules.size === 0) {
    DEFAULT_LEARNING_RULES.forEach(r => learningStore.rules.set(r.id, { ...r }));
  }
}

// ============================================================================
// Vibe Learning System Implementation
// ============================================================================

export interface VibeLearningSystem {
  // Record generation attempt
  recordGeneration(input: GenerationInput, output: GenerationOutput): Promise<void>;

  // Record user feedback
  recordFeedback(generationId: string, feedback: VibeFeedback): Promise<void>;

  // Get optimized prompt based on learnings
  getOptimizedPrompt(basePrompt: string, context: PromptContext): Promise<PromptEnhancement>;

  // Get learned patterns
  getLearnedPatterns(): LearnedPattern[];

  // Get quality score trend
  getQualityTrend(days: number): Promise<QualityTrend[]>;

  // Sync with backend
  syncWithBackend(): Promise<void>;

  // Analyze patterns (called by scheduler)
  analyzePatterns(): Promise<void>;

  // Get learning rules
  getLearningRules(): LearningRule[];

  // Update rule
  updateRule(ruleId: string, updates: Partial<LearningRule>): void;
}

class VibeLearningSystemImpl implements VibeLearningSystem {
  private initialized = false;
  private analysisInterval: ReturnType<typeof setInterval> | null = null;
  private readonly API_BASE = '/api/learning';

  constructor() {
    this.initialize();
  }

  private async initialize(): Promise<void> {
    if (this.initialized) return;

    initializeDefaults();
    await this.loadFromBackend();
    this.initialized = true;

    vibeLogger.info('[VibeLearning] System initialized with', learningStore.patterns.size, 'patterns');
  }

  private async loadFromBackend(): Promise<void> {
    try {
      // Load vibe-specific patterns from SQLite via API
      const response = await fetch(`${this.API_BASE}/vibe/patterns`);
      if (response.ok) {
        const data = await response.json();
        if (data.patterns) {
          data.patterns.forEach((p: LearnedPattern) => {
            if (!learningStore.patterns.has(p.id)) {
              learningStore.patterns.set(p.id, p);
            }
          });
        }
      }
    } catch (error) {
      vibeLogger.warn('[VibeLearning] Could not load from backend, using defaults:', error);
    }
  }

  async recordGeneration(input: GenerationInput, output: GenerationOutput): Promise<void> {
    const key = input.id;
    learningStore.generations.set(key, { input, output });

    // Send to backend for persistence
    try {
      await fetch(`${this.API_BASE}/vibe/generation`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: input.id,
          input,
          output,
          timestamp: Date.now(),
        }),
      });
    } catch (error) {
      vibeLogger.warn('[VibeLearning] Failed to persist generation:', error);
    }

    // Extract initial patterns from successful generations
    if (output.success) {
      await this.extractPatternsFromGeneration(input, output);
    }
  }

  async recordFeedback(generationId: string, feedback: VibeFeedback): Promise<void> {
    learningStore.feedbacks.set(feedback.id, feedback);

    // Apply learning rules based on feedback
    await this.applyLearningRules(feedback);

    // Extract patterns from corrections
    if (feedback.corrections && feedback.corrections.length > 0) {
      await this.learnFromCorrections(generationId, feedback.corrections);
    }

    // Send to backend
    try {
      await fetch(`${this.API_BASE}/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reference_type: 'vibe_generation',
          reference_id: generationId,
          feedback_type: 'rating',
          rating: feedback.rating,
          comment: feedback.userComment,
          correction_data: feedback.corrections,
          session_id: feedback.sessionId,
        }),
      });
    } catch (error) {
      vibeLogger.warn('[VibeLearning] Failed to persist feedback:', error);
    }

    // Update pattern weights based on feedback
    await this.updatePatternWeights(generationId, feedback);
  }

  async getOptimizedPrompt(basePrompt: string, context: PromptContext): Promise<PromptEnhancement> {
    const enhancement: PromptEnhancement = {
      basePrompt,
      additions: [],
      patternWeights: new Map(),
      totalBoost: 0,
      appliedPatterns: [],
    };

    // Get relevant patterns sorted by weight
    const relevantPatterns = this.getRelevantPatterns(context);

    // Apply patterns with decay
    for (const pattern of relevantPatterns) {
      const effectiveWeight = pattern.weight * (1 - pattern.decay);

      if (effectiveWeight > 0.5) { // Only apply patterns with significant weight
        enhancement.additions.push(pattern.recommendation);
        enhancement.patternWeights.set(pattern.id, effectiveWeight);
        enhancement.appliedPatterns.push(pattern.id);
        enhancement.totalBoost += effectiveWeight;
      }
    }

    // Apply triggered rules
    const suggestions = this.getActiveSuggestions(context);
    enhancement.additions.push(...suggestions);

    return enhancement;
  }

  getLearnedPatterns(): LearnedPattern[] {
    return Array.from(learningStore.patterns.values())
      .sort((a, b) => b.successRate - a.successRate);
  }

  async getQualityTrend(days: number): Promise<QualityTrend[]> {
    const trends: QualityTrend[] = [];
    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;

    for (let i = days - 1; i >= 0; i--) {
      const dayStart = now - (i + 1) * dayMs;
      const dayEnd = now - i * dayMs;
      const dateStr = new Date(dayStart).toISOString().split('T')[0];

      // Filter feedbacks for this day
      const dayFeedbacks = Array.from(learningStore.feedbacks.values())
        .filter(f => f.timestamp >= dayStart && f.timestamp < dayEnd);

      // Filter generations for this day
      const dayGenerations = Array.from(learningStore.generations.values())
        .filter(g => g.input.timestamp >= dayStart && g.input.timestamp < dayEnd);

      const avgRating = dayFeedbacks.length > 0
        ? dayFeedbacks.reduce((sum, f) => sum + f.rating, 0) / dayFeedbacks.length
        : 0;

      const successfulGens = dayGenerations.filter(g => g.output.success).length;
      const successRate = dayGenerations.length > 0
        ? successfulGens / dayGenerations.length
        : 0;

      // Identify top patterns and improvement areas
      const categoryRatings = this.aggregateCategoryRatings(dayFeedbacks);
      const topPatterns = this.identifyTopPatterns(dayFeedbacks);
      const improvementAreas = this.identifyImprovementAreas(categoryRatings);

      trends.push({
        date: dateStr,
        avgRating,
        totalGenerations: dayGenerations.length,
        successRate,
        topPatterns,
        improvementAreas,
      });
    }

    return trends;
  }

  async syncWithBackend(): Promise<void> {
    const patternsToSync = Array.from(learningStore.patterns.values())
      .filter(p => p.lastUpdated > learningStore.lastSync);

    if (patternsToSync.length > 0) {
      try {
        await fetch(`${this.API_BASE}/vibe/patterns/sync`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ patterns: patternsToSync }),
        });
      } catch (error) {
        vibeLogger.warn('[VibeLearning] Failed to sync patterns:', error);
      }
    }

    learningStore.lastSync = Date.now();
  }

  async analyzePatterns(): Promise<void> {
    vibeLogger.info('[VibeLearning] Running pattern analysis...');

    // 1. Apply decay to old patterns
    this.applyPatternDecay();

    // 2. Aggregate feedback and update success rates
    await this.updatePatternSuccessRates();

    // 3. Identify new patterns from recent successful generations
    await this.identifyNewPatterns();

    // 4. Clean up low-performing patterns
    this.cleanupLowPerformingPatterns();

    // 5. Sync with backend
    await this.syncWithBackend();

    vibeLogger.info('[VibeLearning] Pattern analysis complete. Active patterns:', learningStore.patterns.size);
  }

  getLearningRules(): LearningRule[] {
    return Array.from(learningStore.rules.values())
      .sort((a, b) => b.priority - a.priority);
  }

  updateRule(ruleId: string, updates: Partial<LearningRule>): void {
    const rule = learningStore.rules.get(ruleId);
    if (rule) {
      learningStore.rules.set(ruleId, { ...rule, ...updates });
    }
  }

  // ============================================================================
  // Private Helper Methods
  // ============================================================================

  private async extractPatternsFromGeneration(input: GenerationInput, output: GenerationOutput): Promise<void> {
    // Extract animation patterns
    if (output.animationsUsed.length > 0) {
      const animPattern = this.findOrCreatePattern('animation', output.animationsUsed);
      animPattern.sampleCount++;
      animPattern.lastUpdated = Date.now();
    }

    // Extract design patterns
    if (output.designPatterns.length > 0) {
      const designPattern = this.findOrCreatePattern('design', output.designPatterns);
      designPattern.sampleCount++;
      designPattern.lastUpdated = Date.now();
    }

    // Extract section combinations
    if (output.sectionsCreated.length >= 3) {
      const layoutPattern = this.findOrCreatePattern('layout', output.sectionsCreated);
      layoutPattern.sampleCount++;
      layoutPattern.lastUpdated = Date.now();
    }
  }

  private findOrCreatePattern(category: PatternCategory, features: string[]): LearnedPattern {
    const signature = `${category}-${features.sort().join('-').slice(0, 50)}`;
    const existingId = `pattern-${signature.replace(/[^a-z0-9-]/gi, '')}`;

    let pattern = learningStore.patterns.get(existingId);
    if (!pattern) {
      pattern = {
        id: existingId,
        pattern: features.join(', '),
        category,
        successRate: 0.5, // Start neutral
        sampleCount: 0,
        recommendation: `Consider using: ${features.slice(0, 3).join(', ')}`,
        weight: 0.5,
        lastUpdated: Date.now(),
        createdAt: Date.now(),
        decay: 0,
        tags: features.slice(0, 5),
      };
      learningStore.patterns.set(existingId, pattern);
    }

    return pattern;
  }

  private async applyLearningRules(feedback: VibeFeedback): Promise<void> {
    const rules = this.getLearningRules().filter(r => r.isActive);

    for (const rule of rules) {
      if (this.evaluateCondition(rule.condition, feedback)) {
        rule.triggerCount++;
        rule.lastTriggered = Date.now();

        // Execute action
        this.executeRuleAction(rule.action, feedback);

        // Track success (if rating improved in subsequent feedback)
        // This is a simplified version - full implementation would track across sessions
      }
    }
  }

  private evaluateCondition(condition: RuleCondition, feedback: VibeFeedback): boolean {
    let value: number;

    switch (condition.type) {
      case 'overall_rating':
        value = feedback.rating;
        break;
      case 'category_rating':
        const catFeedback = feedback.categories.find(c => c.category === condition.category);
        value = catFeedback?.rating ?? 0;
        break;
      case 'feedback_keyword':
        return feedback.userComment?.toLowerCase().includes(String(condition.value).toLowerCase()) ?? false;
      default:
        return false;
    }

    const threshold = condition.threshold ?? Number(condition.value);
    switch (condition.operator) {
      case '<': return value < threshold;
      case '>': return value > threshold;
      case '<=': return value <= threshold;
      case '>=': return value >= threshold;
      case '==': return value === threshold;
      default: return false;
    }
  }

  private executeRuleAction(action: RuleAction, feedback: VibeFeedback): void {
    switch (action.type) {
      case 'boost_weight':
        if (action.patternId) {
          const pattern = learningStore.patterns.get(action.patternId);
          if (pattern) {
            pattern.weight = Math.min(1, pattern.weight + (action.weightChange ?? 0.1));
            pattern.successRate = Math.min(1, pattern.successRate + 0.05);
            pattern.lastUpdated = Date.now();
          }
        }
        break;

      case 'reduce_weight':
        if (action.patternId) {
          const pattern = learningStore.patterns.get(action.patternId);
          if (pattern) {
            pattern.weight = Math.max(0, pattern.weight + (action.weightChange ?? -0.1));
            pattern.successRate = Math.max(0, pattern.successRate - 0.05);
            pattern.lastUpdated = Date.now();
          }
        }
        break;

      case 'add_suggestion':
        // Suggestions are dynamically retrieved in getOptimizedPrompt
        break;

      case 'add_pattern':
        // Extract successful pattern from the generation
        const generation = learningStore.generations.get(feedback.generationId);
        if (generation && action.patternId === 'extract-success-pattern') {
          this.extractSuccessPattern(generation, feedback);
        }
        break;
    }
  }

  private extractSuccessPattern(
    generation: { input: GenerationInput; output: GenerationOutput },
    feedback: VibeFeedback
  ): void {
    const { output } = generation;

    // Create a new high-success pattern from this generation
    const patternId = `pattern-success-${Date.now()}`;
    const features = [
      ...output.animationsUsed.slice(0, 3),
      ...output.designPatterns.slice(0, 3),
    ];

    if (features.length > 0) {
      const pattern: LearnedPattern = {
        id: patternId,
        pattern: `High-rated generation: ${features.join(', ')}`,
        category: 'design',
        successRate: feedback.rating / 5,
        sampleCount: 1,
        recommendation: `Replicate success pattern: ${features.join(', ')}`,
        weight: 0.8,
        lastUpdated: Date.now(),
        createdAt: Date.now(),
        decay: 0,
        tags: features,
      };

      learningStore.patterns.set(patternId, pattern);
    }
  }

  private async learnFromCorrections(
    generationId: string,
    corrections: FeedbackCorrection[]
  ): Promise<void> {
    for (const correction of corrections) {
      // Create a pattern to avoid the "before" state
      const avoidPatternId = `pattern-avoid-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

      const avoidPattern: LearnedPattern = {
        id: avoidPatternId,
        pattern: `Avoid: ${correction.before.slice(0, 100)}`,
        category: this.categorizeCorrection(correction.type),
        successRate: 0.2, // Low success rate = avoid this
        sampleCount: 1,
        recommendation: `Instead of "${correction.before.slice(0, 50)}", use "${correction.after.slice(0, 50)}"`,
        weight: 0.3,
        lastUpdated: Date.now(),
        createdAt: Date.now(),
        decay: 0,
        tags: ['correction', correction.type],
      };

      learningStore.patterns.set(avoidPatternId, avoidPattern);

      // Create a pattern to prefer the "after" state
      const preferPatternId = `pattern-prefer-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

      const preferPattern: LearnedPattern = {
        id: preferPatternId,
        pattern: `Prefer: ${correction.after.slice(0, 100)}`,
        category: this.categorizeCorrection(correction.type),
        successRate: 0.8, // High success rate = use this
        sampleCount: 1,
        recommendation: `Use this approach: ${correction.after.slice(0, 100)}`,
        weight: 0.7,
        lastUpdated: Date.now(),
        createdAt: Date.now(),
        decay: 0,
        tags: ['learned', correction.type],
      };

      learningStore.patterns.set(preferPatternId, preferPattern);
    }
  }

  private categorizeCorrection(type: FeedbackCorrection['type']): PatternCategory {
    switch (type) {
      case 'style_change': return 'design';
      case 'animation_change': return 'animation';
      case 'structure_change': return 'layout';
      case 'content_change': return 'content';
      default: return 'design';
    }
  }

  private async updatePatternWeights(generationId: string, feedback: VibeFeedback): Promise<void> {
    const generation = learningStore.generations.get(generationId);
    if (!generation) return;

    // Update weights for patterns used in this generation
    const usedPatterns = new Set([
      ...generation.output.animationsUsed,
      ...generation.output.designPatterns,
    ]);

    for (const pattern of Array.from(learningStore.patterns.values())) {
      const wasUsed = pattern.tags.some(tag => usedPatterns.has(tag));

      if (wasUsed) {
        // Adjust weight based on feedback
        const adjustment = (feedback.rating - 3) * 0.05; // -0.1 to +0.1
        pattern.weight = Math.max(0, Math.min(1, pattern.weight + adjustment));
        pattern.sampleCount++;

        // Update success rate with exponential moving average
        const alpha = 0.2;
        const newSuccessRate = feedback.rating >= 4 ? 1 : (feedback.rating >= 3 ? 0.5 : 0);
        pattern.successRate = pattern.successRate * (1 - alpha) + newSuccessRate * alpha;

        pattern.lastUpdated = Date.now();
      }
    }
  }

  private getRelevantPatterns(context: PromptContext): LearnedPattern[] {
    const patterns = Array.from(learningStore.patterns.values());

    // Filter patterns based on context
    return patterns
      .filter(p => {
        // Include patterns with reasonable success rate
        if (p.successRate < 0.3) return false;

        // Include patterns with reasonable weight
        if (p.weight < 0.4) return false;

        // Prefer patterns matching requested features
        if (context.requestedFeatures.length > 0) {
          const hasRelevantTag = p.tags.some(tag =>
            context.requestedFeatures.some(f =>
              f.toLowerCase().includes(tag.toLowerCase()) ||
              tag.toLowerCase().includes(f.toLowerCase())
            )
          );
          if (hasRelevantTag) return true;
        }

        // Include general high-success patterns
        return p.successRate >= 0.6;
      })
      .sort((a, b) => {
        // Sort by effective weight (weight * success * (1 - decay))
        const aScore = a.weight * a.successRate * (1 - a.decay);
        const bScore = b.weight * b.successRate * (1 - b.decay);
        return bScore - aScore;
      })
      .slice(0, 10); // Limit to top 10 patterns
  }

  private getActiveSuggestions(context: PromptContext): string[] {
    const suggestions: string[] = [];
    const rules = this.getLearningRules().filter(r => r.isActive);

    // Add suggestions from rules that have been triggered recently
    for (const rule of rules) {
      if (rule.action.type === 'add_suggestion' && rule.action.suggestion) {
        // Check if this rule applies to the context
        if (rule.triggerCount > 0) {
          // Scale suggestion importance by trigger count
          if (rule.triggerCount >= 3) {
            suggestions.push(`[IMPORTANT] ${rule.action.suggestion}`);
          } else {
            suggestions.push(rule.action.suggestion);
          }
        }
      }
    }

    // Add context-specific suggestions based on previous feedback
    if (context.previousFeedback) {
      const recentIssues = context.previousFeedback
        .flatMap(f => f.categories)
        .filter(c => c.rating < 3)
        .map(c => c.category);

      const uniqueIssues = Array.from(new Set(recentIssues));
      for (const issue of uniqueIssues) {
        const issueRule = rules.find(r =>
          r.condition.category === issue && r.action.suggestion
        );
        if (issueRule?.action.suggestion && !suggestions.includes(issueRule.action.suggestion)) {
          suggestions.push(issueRule.action.suggestion);
        }
      }
    }

    return suggestions.slice(0, 5); // Limit suggestions
  }

  private aggregateCategoryRatings(feedbacks: VibeFeedback[]): Map<string, number> {
    const ratings = new Map<string, { sum: number; count: number }>();

    for (const feedback of feedbacks) {
      for (const cat of feedback.categories) {
        const existing = ratings.get(cat.category) ?? { sum: 0, count: 0 };
        existing.sum += cat.rating;
        existing.count++;
        ratings.set(cat.category, existing);
      }
    }

    const avgRatings = new Map<string, number>();
    for (const [category, data] of Array.from(ratings.entries())) {
      avgRatings.set(category, data.sum / data.count);
    }

    return avgRatings;
  }

  private identifyTopPatterns(feedbacks: VibeFeedback[]): string[] {
    const highRatedFeedbacks = feedbacks.filter(f => f.rating >= 4);
    const generationIds = highRatedFeedbacks.map(f => f.generationId);

    const patternCounts = new Map<string, number>();
    for (const genId of generationIds) {
      const gen = learningStore.generations.get(genId);
      if (gen) {
        for (const pattern of [...gen.output.animationsUsed, ...gen.output.designPatterns]) {
          patternCounts.set(pattern, (patternCounts.get(pattern) ?? 0) + 1);
        }
      }
    }

    return Array.from(patternCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([pattern]) => pattern);
  }

  private identifyImprovementAreas(categoryRatings: Map<string, number>): string[] {
    return Array.from(categoryRatings.entries())
      .filter(([_, rating]) => rating < 3.5)
      .sort((a, b) => a[1] - b[1])
      .slice(0, 3)
      .map(([category]) => category);
  }

  private applyPatternDecay(): void {
    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;
    const decayRate = 0.02; // 2% decay per day

    for (const pattern of Array.from(learningStore.patterns.values())) {
      const daysSinceUpdate = (now - pattern.lastUpdated) / dayMs;
      pattern.decay = Math.min(0.8, decayRate * daysSinceUpdate); // Max 80% decay
    }
  }

  private async updatePatternSuccessRates(): Promise<void> {
    // Aggregate recent feedback (last 7 days)
    const now = Date.now();
    const weekAgo = now - 7 * 24 * 60 * 60 * 1000;

    const recentFeedbacks = Array.from(learningStore.feedbacks.values())
      .filter(f => f.timestamp >= weekAgo);

    // Update pattern success rates based on feedback
    for (const feedback of recentFeedbacks) {
      const generation = learningStore.generations.get(feedback.generationId);
      if (!generation) continue;

      const usedFeatures = new Set([
        ...generation.output.animationsUsed,
        ...generation.output.designPatterns,
      ]);

      for (const pattern of Array.from(learningStore.patterns.values())) {
        const wasUsed = pattern.tags.some(tag => usedFeatures.has(tag));
        if (wasUsed) {
          // Update with exponential moving average
          const alpha = 0.1;
          const newRate = feedback.rating >= 4 ? 1 : (feedback.rating >= 3 ? 0.6 : 0.2);
          pattern.successRate = pattern.successRate * (1 - alpha) + newRate * alpha;
        }
      }
    }
  }

  private async identifyNewPatterns(): Promise<void> {
    // Get high-rated generations from last 7 days
    const now = Date.now();
    const weekAgo = now - 7 * 24 * 60 * 60 * 1000;

    const highRatedGenerations = Array.from(learningStore.generations.values())
      .filter(g => {
        const feedback = Array.from(learningStore.feedbacks.values())
          .find(f => f.generationId === g.input.id);
        return feedback && feedback.rating >= 4 && g.input.timestamp >= weekAgo;
      });

    // Extract common features from high-rated generations
    const featureCounts = new Map<string, number>();

    for (const gen of highRatedGenerations) {
      const features = [
        ...gen.output.animationsUsed,
        ...gen.output.designPatterns,
        ...gen.output.sectionsCreated,
      ];

      for (const feature of features) {
        featureCounts.set(feature, (featureCounts.get(feature) ?? 0) + 1);
      }
    }

    // Create patterns for frequently successful features
    const minOccurrences = Math.max(2, Math.floor(highRatedGenerations.length * 0.3));

    for (const [feature, count] of Array.from(featureCounts.entries())) {
      if (count >= minOccurrences) {
        const patternId = `pattern-discovered-${feature.replace(/[^a-z0-9]/gi, '-')}`;

        if (!learningStore.patterns.has(patternId)) {
          const newPattern: LearnedPattern = {
            id: patternId,
            pattern: `Successful feature: ${feature}`,
            category: this.categorizeFeature(feature),
            successRate: count / highRatedGenerations.length,
            sampleCount: count,
            recommendation: `Include ${feature} in generation`,
            weight: 0.6,
            lastUpdated: now,
            createdAt: now,
            decay: 0,
            tags: [feature],
          };

          learningStore.patterns.set(patternId, newPattern);
          vibeLogger.info(`[VibeLearning] Discovered new pattern: ${feature}`);
        }
      }
    }
  }

  private categorizeFeature(feature: string): PatternCategory {
    const lower = feature.toLowerCase();

    if (lower.includes('animation') || lower.includes('motion') || lower.includes('gsap')) {
      return 'animation';
    }
    if (lower.includes('glass') || lower.includes('gradient') || lower.includes('shadow')) {
      return 'design';
    }
    if (lower.includes('grid') || lower.includes('flex') || lower.includes('section')) {
      return 'layout';
    }
    if (lower.includes('color') || lower.includes('theme')) {
      return 'color';
    }
    if (lower.includes('font') || lower.includes('text') || lower.includes('heading')) {
      return 'typography';
    }
    if (lower.includes('hover') || lower.includes('click') || lower.includes('button')) {
      return 'interaction';
    }

    return 'design';
  }

  private cleanupLowPerformingPatterns(): void {
    const now = Date.now();
    const monthAgo = now - 30 * 24 * 60 * 60 * 1000;

    const toRemove: string[] = [];

    for (const [id, pattern] of Array.from(learningStore.patterns.entries())) {
      // Remove patterns that:
      // 1. Have very low success rate and enough samples
      // 2. Haven't been updated in a month
      // 3. Have high decay

      const shouldRemove = (
        (pattern.successRate < 0.2 && pattern.sampleCount >= 5) ||
        (pattern.lastUpdated < monthAgo && pattern.sampleCount < 3) ||
        (pattern.decay >= 0.7 && pattern.successRate < 0.4)
      );

      // Don't remove default patterns
      if (shouldRemove && !DEFAULT_PATTERNS.some(p => p.id === id)) {
        toRemove.push(id);
      }
    }

    for (const id of toRemove) {
      learningStore.patterns.delete(id);
      vibeLogger.info(`[VibeLearning] Removed low-performing pattern: ${id}`);
    }
  }
}

// ============================================================================
// Singleton Export
// ============================================================================

export const vibeLearningSystem: VibeLearningSystem = new VibeLearningSystemImpl();

// ============================================================================
// Helper Functions for Integration
// ============================================================================

/**
 * Generate an enhanced prompt using the learning system
 */
export async function getEnhancedVibePrompt(
  basePrompt: string,
  websiteType: string,
  features: string[]
): Promise<string> {
  const context: PromptContext = {
    websiteType,
    requestedFeatures: features,
    complexity: features.length > 5 ? 'complex' : features.length > 2 ? 'moderate' : 'simple',
  };

  const enhancement = await vibeLearningSystem.getOptimizedPrompt(basePrompt, context);

  // Build enhanced prompt
  let enhancedPrompt = basePrompt;

  if (enhancement.additions.length > 0) {
    enhancedPrompt += '\n\n## LEARNED BEST PRACTICES (from user feedback):\n';
    enhancedPrompt += enhancement.additions.map((a, i) => `${i + 1}. ${a}`).join('\n');
  }

  if (enhancement.appliedPatterns.length > 0) {
    enhancedPrompt += '\n\n## SUCCESS PATTERNS TO APPLY:\n';

    for (const patternId of enhancement.appliedPatterns) {
      const patterns = vibeLearningSystem.getLearnedPatterns();
      const pattern = patterns.find(p => p.id === patternId);
      if (pattern) {
        enhancedPrompt += `- ${pattern.recommendation} (${Math.round(pattern.successRate * 100)}% success rate)\n`;
      }
    }
  }

  return enhancedPrompt;
}

/**
 * Create a generation input from a user prompt
 */
export function createGenerationInput(
  prompt: string,
  websiteType: string,
  sessionId?: string
): GenerationInput {
  return {
    id: `gen-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    prompt,
    intent: prompt,
    websiteType,
    requestedFeatures: extractFeatures(prompt),
    context: {
      sessionId,
    },
    timestamp: Date.now(),
  };
}

/**
 * Create a generation output from AI response
 */
export function createGenerationOutput(
  generationId: string,
  success: boolean,
  files: Array<{ path: string; content: string }>,
  executionTimeMs: number,
  aiProvider: string,
  errorMessage?: string
): GenerationOutput {
  return {
    id: `out-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    generationId,
    success,
    filesGenerated: files.map(f => ({
      path: f.path,
      type: categorizeFileType(f.path),
      lineCount: f.content.split('\n').length,
      hasAnimations: f.content.includes('motion') || f.content.includes('animate'),
      hasResponsive: f.content.includes('sm:') || f.content.includes('md:') || f.content.includes('lg:'),
    })),
    sectionsCreated: extractSections(files),
    animationsUsed: extractAnimations(files),
    designPatterns: extractDesignPatterns(files),
    colorScheme: extractColorScheme(files),
    executionTimeMs,
    tokenCount: files.reduce((sum, f) => sum + f.content.length / 4, 0), // Rough estimate
    aiProvider,
    errorMessage,
  };
}

/**
 * Create a feedback object
 */
export function createVibeFeedback(
  generationId: string,
  rating: number,
  categories: Array<{ category: FeedbackCategory['category']; rating: number; issues?: string[] }>,
  comment?: string,
  corrections?: FeedbackCorrection[],
  sessionId?: string
): VibeFeedback {
  return {
    id: `fb-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    generationId,
    rating,
    categories,
    userComment: comment,
    corrections,
    timestamp: Date.now(),
    sessionId,
  };
}

// ============================================================================
// Utility Functions
// ============================================================================

function extractFeatures(prompt: string): string[] {
  const features: string[] = [];
  const lower = prompt.toLowerCase();

  // Animation features
  if (lower.includes('animation') || lower.includes('animated')) features.push('animations');
  if (lower.includes('scroll') && lower.includes('effect')) features.push('scroll-effects');
  if (lower.includes('hover')) features.push('hover-effects');

  // Design features
  if (lower.includes('glass') || lower.includes('blur')) features.push('glassmorphism');
  if (lower.includes('gradient')) features.push('gradients');
  if (lower.includes('modern')) features.push('modern-design');
  if (lower.includes('minimal')) features.push('minimalist');

  // Section features
  if (lower.includes('hero')) features.push('hero-section');
  if (lower.includes('testimonial')) features.push('testimonials');
  if (lower.includes('pricing')) features.push('pricing');
  if (lower.includes('gallery') || lower.includes('portfolio')) features.push('gallery');
  if (lower.includes('contact')) features.push('contact-form');

  // Functionality
  if (lower.includes('responsive')) features.push('responsive');
  if (lower.includes('dark') && lower.includes('mode')) features.push('dark-mode');

  return features;
}

function categorizeFileType(path: string): GeneratedFile['type'] {
  if (path.includes('/components/')) return 'component';
  if (path.includes('/pages/')) return 'page';
  if (path.endsWith('.css') || path.endsWith('.scss')) return 'style';
  if (path.includes('config') || path.endsWith('.json')) return 'config';
  return 'other';
}

function extractSections(files: Array<{ path: string; content: string }>): string[] {
  const sections: string[] = [];
  const sectionPatterns = [
    /hero/i, /features?/i, /about/i, /services?/i, /testimonials?/i,
    /pricing/i, /contact/i, /footer/i, /cta/i, /gallery/i, /faq/i, /stats?/i,
  ];

  for (const file of files) {
    for (const pattern of sectionPatterns) {
      if (pattern.test(file.content) || pattern.test(file.path)) {
        const match = file.content.match(pattern) || file.path.match(pattern);
        if (match && !sections.includes(match[0].toLowerCase())) {
          sections.push(match[0].toLowerCase());
        }
      }
    }
  }

  return sections;
}

function extractAnimations(files: Array<{ path: string; content: string }>): string[] {
  const animations: string[] = [];
  const animPatterns = [
    { pattern: /framer-motion|motion\./i, name: 'framer-motion' },
    { pattern: /gsap|gsap\./i, name: 'gsap' },
    { pattern: /whileInView/i, name: 'scroll-animation' },
    { pattern: /whileHover/i, name: 'hover-animation' },
    { pattern: /staggerChildren/i, name: 'stagger-animation' },
    { pattern: /animate-/i, name: 'css-animation' },
    { pattern: /transition-/i, name: 'css-transition' },
    { pattern: /fadeIn|fade-in/i, name: 'fade-in' },
    { pattern: /slideIn|slide-in/i, name: 'slide-in' },
  ];

  for (const file of files) {
    for (const { pattern, name } of animPatterns) {
      if (pattern.test(file.content) && !animations.includes(name)) {
        animations.push(name);
      }
    }
  }

  return animations;
}

function extractDesignPatterns(files: Array<{ path: string; content: string }>): string[] {
  const patterns: string[] = [];
  const designPatterns = [
    { pattern: /backdrop-blur/i, name: 'glassmorphism' },
    { pattern: /bg-gradient-to/i, name: 'gradient-background' },
    { pattern: /bg-clip-text.*text-transparent/i, name: 'gradient-text' },
    { pattern: /shadow-lg|shadow-xl|shadow-2xl/i, name: 'drop-shadow' },
    { pattern: /rounded-full|rounded-xl|rounded-2xl/i, name: 'rounded-corners' },
    { pattern: /grid-cols-/i, name: 'css-grid' },
    { pattern: /flex.*flex-col|flex-row/i, name: 'flexbox' },
    { pattern: /min-h-screen/i, name: 'full-height-sections' },
    { pattern: /dark:/i, name: 'dark-mode' },
    { pattern: /sm:|md:|lg:|xl:/i, name: 'responsive-breakpoints' },
  ];

  for (const file of files) {
    for (const { pattern, name } of designPatterns) {
      if (pattern.test(file.content) && !patterns.includes(name)) {
        patterns.push(name);
      }
    }
  }

  return patterns;
}

function extractColorScheme(files: Array<{ path: string; content: string }>): string {
  const colorPatterns = [
    { pattern: /bg-(blue|sky|cyan)-/i, name: 'blue' },
    { pattern: /bg-(green|emerald|teal)-/i, name: 'green' },
    { pattern: /bg-(purple|violet|indigo)-/i, name: 'purple' },
    { pattern: /bg-(red|rose|pink)-/i, name: 'red' },
    { pattern: /bg-(orange|amber|yellow)-/i, name: 'orange' },
    { pattern: /bg-(gray|slate|zinc)-/i, name: 'neutral' },
  ];

  const colorCounts = new Map<string, number>();

  for (const file of files) {
    for (const { pattern, name } of colorPatterns) {
      const matches = file.content.match(new RegExp(pattern.source, 'gi'));
      if (matches) {
        colorCounts.set(name, (colorCounts.get(name) ?? 0) + matches.length);
      }
    }
  }

  // Return the most common color scheme
  let maxColor = 'neutral';
  let maxCount = 0;

  for (const [color, count] of Array.from(colorCounts.entries())) {
    if (count > maxCount) {
      maxCount = count;
      maxColor = color;
    }
  }

  return maxColor;
}

export default vibeLearningSystem;
