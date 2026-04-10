/**
 * Prompt Enhancer v2.0 (bolt.diy + context-engineering-intro pattern)
 *
 * Enhanced prompt optimization that goes beyond the existing enhancePrompt():
 * - PRP (Product Requirements Prompt) integration for comprehensive blueprints
 * - Power keywords injection (context-engineering-intro pattern)
 * - Confidence pre-scoring before AI call
 * - Diff preview showing what was enhanced
 * - Multi-strategy enhancement (quick, detailed, prp)
 */

import type { VibePhase } from './context-engineer';

// ============================================================================
// Types
// ============================================================================

export type EnhancementStrategy = 'quick' | 'detailed' | 'prp';

export interface PromptEnhancement {
  original: string;
  enhanced: string;
  strategy: EnhancementStrategy;
  changes: PromptChange[];
  confidenceScore: number;
  powerKeywords: string[];
  timestamp: number;
}

export interface PromptChange {
  type: 'added' | 'modified' | 'expanded';
  description: string;
  before?: string;
  after: string;
}

export interface EnhancerConfig {
  /** Enable power keywords from context-engineering-intro */
  enablePowerKeywords: boolean;
  /** Enable PRP generation for complex prompts */
  enablePRP: boolean;
  /** Minimum confidence score to auto-send (1-10) */
  autoSendThreshold: number;
  /** Default strategy */
  defaultStrategy: EnhancementStrategy;
}

// ============================================================================
// Power Keywords (context-engineering-intro pattern)
// ============================================================================

/**
 * Power keywords that significantly improve AI code generation quality.
 * Based on context-engineering-intro research.
 */
const POWER_KEYWORDS: Record<string, string[]> = {
  quality: [
    'production-ready',
    'complete implementation',
    'no placeholders',
    'no TODOs',
    'handle edge cases',
    'proper error handling',
  ],
  design: [
    'responsive design',
    'mobile-first',
    'accessible (WCAG 2.1)',
    'semantic HTML',
    'consistent spacing',
    'visual hierarchy',
  ],
  animation: [
    'smooth transitions',
    'Framer Motion animations',
    'staggered reveal',
    'hover interactions',
    'loading states',
  ],
  architecture: [
    'component composition',
    'separation of concerns',
    'reusable components',
    'TypeScript types',
    'clean imports',
  ],
  performance: [
    'lazy loading',
    'optimized renders',
    'minimal re-renders',
    'code splitting',
  ],
  responsive: [
    'mobile-first layout',
    'breakpoint testing at 320/768/1024/1440px',
    'fluid typography',
    'responsive images',
    'container queries where appropriate',
  ],
  webflow: [
    'Webflow-quality design',
    'premium visual polish',
    'consistent design system',
    'pixel-perfect alignment',
    'professional typography',
  ],
};

/**
 * Phase-specific keywords to inject based on current vibe phase
 */
const PHASE_KEYWORDS: Record<VibePhase, string[]> = {
  spec: ['clear requirements', 'user stories', 'acceptance criteria', 'measurable outcomes'],
  architect: ['scalable design', 'clean architecture', 'dependency graph', 'module boundaries'],
  scaffold: ['project structure', 'configuration files', 'directory layout', 'boilerplate'],
  implement: ['working code', 'complete functions', 'proper imports', 'type safety'],
  test: ['edge cases', 'error scenarios', 'mock data', 'assertion coverage'],
  review: ['code quality', 'best practices', 'security', 'performance'],
  refactor: ['reduce complexity', 'extract patterns', 'eliminate duplication', 'readability'],
  deploy: ['build configuration', 'environment variables', 'health checks', 'rollback plan'],
  holistic: ['comprehensive analysis', 'all aspects', 'structured requirements', 'quality checklist'],
};

// ============================================================================
// Prompt Enhancer
// ============================================================================

const DEFAULT_CONFIG: EnhancerConfig = {
  enablePowerKeywords: true,
  enablePRP: true,
  autoSendThreshold: 7,
  defaultStrategy: 'detailed',
};

export class PromptEnhancer {
  private config: EnhancerConfig;
  private history: PromptEnhancement[] = [];

  constructor(config: Partial<EnhancerConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Enhance a prompt with the selected strategy
   */
  enhance(
    prompt: string,
    options?: {
      strategy?: EnhancementStrategy;
      phase?: VibePhase;
      existingFiles?: string[];
      framework?: string;
    }
  ): PromptEnhancement {
    const strategy = options?.strategy ?? this.config.defaultStrategy;
    const phase = options?.phase ?? 'implement';
    const changes: PromptChange[] = [];

    let enhanced = prompt.trim();

    // Step 1: Detect and add missing power keywords
    if (this.config.enablePowerKeywords) {
      const injected = this.injectPowerKeywords(enhanced, phase);
      if (injected.keywords.length > 0) {
        changes.push({
          type: 'added',
          description: `Added ${injected.keywords.length} power keywords`,
          after: injected.keywords.join(', '),
        });
        enhanced = injected.text;
      }
    }

    // Step 2: Add structural hints based on strategy
    if (strategy === 'detailed' || strategy === 'prp') {
      const structural = this.addStructuralHints(enhanced, options?.existingFiles);
      if (structural.added) {
        changes.push({
          type: 'expanded',
          description: 'Added structural guidance',
          after: structural.hint,
        });
        enhanced = structural.text;
      }
    }

    // Step 3: Add framework-specific context
    if (options?.framework) {
      const fwContext = this.addFrameworkContext(enhanced, options.framework);
      if (fwContext.added) {
        changes.push({
          type: 'added',
          description: `Added ${options.framework} best practices`,
          after: fwContext.hint,
        });
        enhanced = fwContext.text;
      }
    }

    // Step 4: Pre-score confidence
    const confidenceScore = this.scorePromptConfidence(enhanced);

    // Step 5: Collect power keywords found
    const powerKeywords = this.extractPowerKeywords(enhanced);

    const enhancement: PromptEnhancement = {
      original: prompt,
      enhanced,
      strategy,
      changes,
      confidenceScore,
      powerKeywords,
      timestamp: Date.now(),
    };

    this.history.push(enhancement);
    if (this.history.length > 50) {
      this.history = this.history.slice(-50);
    }

    return enhancement;
  }

  /**
   * Inject relevant power keywords that are missing from the prompt
   */
  private injectPowerKeywords(
    prompt: string,
    phase: VibePhase
  ): { text: string; keywords: string[] } {
    const lower = prompt.toLowerCase();
    const injected: string[] = [];

    // Always inject quality keywords if missing
    for (const kw of POWER_KEYWORDS.quality) {
      if (!lower.includes(kw.toLowerCase())) {
        injected.push(kw);
      }
    }

    // Inject phase-specific keywords
    const phaseKws = PHASE_KEYWORDS[phase] || [];
    for (const kw of phaseKws) {
      if (!lower.includes(kw.toLowerCase())) {
        injected.push(kw);
      }
    }

    // Limit injected keywords to most relevant 5
    const selected = injected.slice(0, 5);

    if (selected.length === 0) {
      return { text: prompt, keywords: [] };
    }

    const keywordBlock = `\n\nKey requirements: ${selected.join(', ')}.`;
    return { text: prompt + keywordBlock, keywords: selected };
  }

  /**
   * Add structural hints for better AI output
   */
  private addStructuralHints(
    prompt: string,
    existingFiles?: string[]
  ): { text: string; added: boolean; hint: string } {
    const lower = prompt.toLowerCase();

    // Skip if prompt already has structure
    if (lower.includes('section') && lower.includes('component')) {
      return { text: prompt, added: false, hint: '' };
    }

    const isNewProject = !existingFiles || existingFiles.length === 0;
    let hint = '';

    if (isNewProject) {
      hint = `\n\nOutput structure: Generate complete files with these quality requirements:
- App.jsx: Main component with React Router if multi-page, Framer Motion for all animations
- index.css: Tailwind directives (@tailwind base/components/utilities) + custom animations
- Each section as a separate component for maintainability
- ALL content must be relevant to the user's request - no Lorem ipsum
- Include mobile-first responsive classes on every element (sm:, md:, lg:)`;
    } else {
      hint = `\n\nContext: This is an existing project with ${existingFiles!.length} files. Only modify or create files relevant to the request. Use search_replace blocks for modifications.`;
    }

    return { text: prompt + hint, added: true, hint };
  }

  /**
   * Add framework-specific best practices
   */
  private addFrameworkContext(
    prompt: string,
    framework: string
  ): { text: string; added: boolean; hint: string } {
    const fw = framework.toLowerCase();
    let hint = '';

    if (fw.includes('react') || fw.includes('next')) {
      hint = '\n\nReact best practices: Use functional components with hooks. Avoid prop drilling (use context or state management). Memo components that receive stable props.';
    } else if (fw.includes('vue')) {
      hint = '\n\nVue best practices: Use Composition API with <script setup>. Use ref/reactive for state. Keep components single-responsibility.';
    } else if (fw.includes('svelte')) {
      hint = '\n\nSvelte best practices: Use reactive declarations ($:). Keep stores for shared state. Use slots for component composition.';
    }

    if (!hint) {
      return { text: prompt, added: false, hint: '' };
    }

    return { text: prompt + hint, added: true, hint };
  }

  /**
   * Score prompt confidence (1-10) based on completeness
   */
  scorePromptConfidence(prompt: string): number {
    let score = 5; // Base score
    const lower = prompt.toLowerCase();
    const wordCount = prompt.split(/\s+/).length;

    // Length bonus
    if (wordCount > 50) score += 1;
    if (wordCount > 100) score += 1;
    if (wordCount > 200) score += 0.5;

    // Specificity bonus
    if (lower.includes('component') || lower.includes('page') || lower.includes('function')) score += 0.5;
    if (lower.includes('button') || lower.includes('form') || lower.includes('list')) score += 0.5;
    if (/\d+px|\d+rem|#[0-9a-f]{3,6}/i.test(prompt)) score += 0.5; // Has specific values

    // Structure bonus
    if (lower.includes('section') || lower.includes('layout')) score += 0.5;
    if (lower.includes('responsive') || lower.includes('mobile')) score += 0.5;
    if (lower.includes('animation') || lower.includes('transition')) score += 0.5;

    // Quality keywords bonus
    const qualityCount = POWER_KEYWORDS.quality.filter(kw =>
      lower.includes(kw.toLowerCase())
    ).length;
    score += qualityCount * 0.3;

    return Math.min(10, Math.round(score * 10) / 10);
  }

  /**
   * Extract power keywords present in the prompt
   */
  private extractPowerKeywords(prompt: string): string[] {
    const lower = prompt.toLowerCase();
    const found: string[] = [];

    for (const category of Object.values(POWER_KEYWORDS)) {
      for (const kw of category) {
        if (lower.includes(kw.toLowerCase())) {
          found.push(kw);
        }
      }
    }

    return found;
  }

  /**
   * Get enhancement diff for UI display
   */
  getDiff(enhancement: PromptEnhancement): string {
    if (enhancement.changes.length === 0) return 'No changes made';

    return enhancement.changes
      .map(c => `[${c.type}] ${c.description}`)
      .join('\n');
  }

  /**
   * Check if prompt should be auto-sent (confidence above threshold)
   */
  shouldAutoSend(enhancement: PromptEnhancement): boolean {
    return enhancement.confidenceScore >= this.config.autoSendThreshold;
  }

  /**
   * Get enhancement history
   */
  getHistory(): PromptEnhancement[] {
    return [...this.history];
  }

  /**
   * Clear history
   */
  clearHistory(): void {
    this.history = [];
  }
}

// ============================================================================
// Singleton
// ============================================================================

export const promptEnhancer = new PromptEnhancer();
export default promptEnhancer;
