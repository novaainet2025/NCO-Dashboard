/**
 * URL-to-Code Clone Pipeline (open-lovable pattern)
 *
 * Full pipeline: URL → analyze → generate React → WebContainer
 * Orchestrates the web-clone-engine with AI refinement.
 */

import type { CloneAnalysis, ColorPalette, SectionType } from './web-clone-engine';

// ============================================================================
// Types
// ============================================================================

export type CloneStage =
  | 'idle'
  | 'fetching'
  | 'analyzing'
  | 'generating'
  | 'refining'
  | 'installing'
  | 'done'
  | 'error';

export interface ClonePipelineState {
  stage: CloneStage;
  progress: number; // 0-100
  message: string;
  url: string;
  analysis: CloneAnalysis | null;
  generatedCode: { appJsx: string; indexCss: string } | null;
  similarity: number;
  error: string | null;
  startedAt: number;
  completedAt: number | null;
}

export interface CloneOptions {
  /** Target framework (default: react) */
  framework: 'react' | 'vue' | 'svelte';
  /** Include GSAP animations (default: true) */
  includeAnimations: boolean;
  /** Include responsive design (default: true) */
  includeResponsive: boolean;
  /** Sections to include (default: all) */
  sections?: SectionType[];
  /** Custom color overrides */
  colorOverrides?: Partial<ColorPalette>;
  /** Rolling context for iterative refinement */
  refinementContext?: string[];
}

export interface ClonePreview {
  url: string;
  siteType: string;
  sectionCount: number;
  hasAnimations: boolean;
  colorPalette: ColorPalette;
  fontFamily: string;
  estimatedSimilarity: number;
  sections: Array<{ type: SectionType; order: number }>;
}

// ============================================================================
// Rolling Context Window
// ============================================================================

const MAX_CONTEXT_TOKENS = 2000;

/**
 * Maintain a rolling context window for clone refinement.
 * Keeps the most recent context within the token limit.
 */
export class RollingContextWindow {
  private entries: Array<{ text: string; tokens: number; timestamp: number }> = [];
  private maxTokens: number;

  constructor(maxTokens = MAX_CONTEXT_TOKENS) {
    this.maxTokens = maxTokens;
  }

  /** Add context entry, evicting oldest if over limit */
  add(text: string): void {
    const tokens = Math.ceil(text.length / 4);
    this.entries.push({ text, tokens, timestamp: Date.now() });

    // Evict oldest entries until under limit
    while (this.getTotalTokens() > this.maxTokens && this.entries.length > 1) {
      this.entries.shift();
    }
  }

  /** Get combined context string */
  getContext(): string {
    return this.entries.map(e => e.text).join('\n\n');
  }

  /** Get total estimated tokens */
  getTotalTokens(): number {
    return this.entries.reduce((sum, e) => sum + e.tokens, 0);
  }

  /** Clear all entries */
  clear(): void {
    this.entries = [];
  }

  /** Get entry count */
  get size(): number {
    return this.entries.length;
  }
}

// ============================================================================
// Clone Pipeline
// ============================================================================

const DEFAULT_OPTIONS: CloneOptions = {
  framework: 'react',
  includeAnimations: true,
  includeResponsive: true,
};

export class URLClonePipeline {
  private state: ClonePipelineState;
  private context: RollingContextWindow;
  private onStateChange?: (state: ClonePipelineState) => void;

  constructor(onStateChange?: (state: ClonePipelineState) => void) {
    this.context = new RollingContextWindow();
    this.onStateChange = onStateChange;
    this.state = this.createInitialState();
  }

  private createInitialState(): ClonePipelineState {
    return {
      stage: 'idle',
      progress: 0,
      message: '',
      url: '',
      analysis: null,
      generatedCode: null,
      similarity: 0,
      error: null,
      startedAt: 0,
      completedAt: null,
    };
  }

  private updateState(updates: Partial<ClonePipelineState>): void {
    this.state = { ...this.state, ...updates };
    this.onStateChange?.(this.state);
  }

  /**
   * Preview a URL before full cloning
   */
  async preview(url: string): Promise<ClonePreview> {
    try {
      // Fetch analysis from API
      const response = await fetch('/api/website/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
      });

      if (!response.ok) {
        throw new Error('Failed to analyze URL');
      }

      const data = await response.json();

      return {
        url,
        siteType: data.stack?.platform || 'custom',
        sectionCount: data.sections?.length || 0,
        hasAnimations: data.animations?.type !== 'none',
        colorPalette: {
          primary: data.design?.colors?.primary?.[0] || '#0a0a0a',
          secondary: data.design?.colors?.primary?.[1] || '#1a1a1a',
          accent: data.design?.colors?.accent?.[0] || '#3b82f6',
          background: data.design?.colors?.background?.[0] || '#ffffff',
          text: data.design?.colors?.text?.[0] || '#000000',
          muted: data.design?.colors?.background?.[1] || '#f5f5f5',
          border: data.design?.colors?.text?.[1] || '#e5e5e5',
        },
        fontFamily: data.stack?.fonts?.[0]?.family || 'system-ui',
        estimatedSimilarity: 75,
        sections: (data.sections || []).map((s: { type: string; order: number }) => ({
          type: s.type as SectionType,
          order: s.order,
        })),
      };
    } catch {
      // Fallback: basic preview from URL alone
      return {
        url,
        siteType: 'custom',
        sectionCount: 0,
        hasAnimations: false,
        colorPalette: {
          primary: '#0a0a0a',
          secondary: '#1a1a1a',
          accent: '#3b82f6',
          background: '#ffffff',
          text: '#000000',
          muted: '#f5f5f5',
          border: '#e5e5e5',
        },
        fontFamily: 'system-ui',
        estimatedSimilarity: 50,
        sections: [],
      };
    }
  }

  /**
   * Run the full clone pipeline
   */
  async clone(
    url: string,
    options: Partial<CloneOptions> = {},
    generateFn?: (prompt: string) => Promise<string>
  ): Promise<ClonePipelineState> {
    const opts = { ...DEFAULT_OPTIONS, ...options };
    this.state = this.createInitialState();
    this.updateState({ url, stage: 'fetching', progress: 5, message: 'Fetching website...', startedAt: Date.now() });

    try {
      // Stage 1: Fetch & Analyze
      this.updateState({ stage: 'analyzing', progress: 15, message: 'Analyzing website structure...' });

      const { webCloneEngine } = await import('./web-clone-engine');
      const analysis = await webCloneEngine.analyzeUrl(url);

      // Apply color overrides
      if (opts.colorOverrides) {
        Object.assign(analysis.colorPalette, opts.colorOverrides);
      }

      // Filter sections if specified
      if (opts.sections) {
        analysis.sections = analysis.sections.filter(
          s => opts.sections!.includes(s.type)
        );
      }

      this.updateState({ analysis, progress: 40, message: 'Website analyzed successfully' });

      // Add analysis to rolling context
      this.context.add(`Cloning ${url}. Site type: ${analysis.siteType}. Sections: ${analysis.sections.map(s => s.type).join(', ')}`);

      // Stage 2: Generate Code
      this.updateState({ stage: 'generating', progress: 50, message: 'Generating React code...' });

      let generatedCode: { appJsx: string; indexCss: string };

      if (generateFn) {
        // AI-powered generation with context
        const prompt = this.buildClonePrompt(analysis, opts);
        const aiCode = await generateFn(prompt);
        generatedCode = {
          appJsx: aiCode,
          indexCss: webCloneEngine.generateReactCode().indexCss,
        };
      } else {
        // Template-based generation
        generatedCode = webCloneEngine.generateReactCode();
      }

      this.updateState({ generatedCode, progress: 75, message: 'Code generated' });

      // Stage 3: Refine (if AI available and context exists)
      if (generateFn && this.context.size > 1) {
        this.updateState({ stage: 'refining', progress: 80, message: 'Refining code quality...' });

        const refinePrompt = `Improve this React component. Context:\n${this.context.getContext()}\n\nCode:\n${generatedCode.appJsx}`;
        try {
          const refined = await generateFn(refinePrompt);
          if (refined && refined.length > generatedCode.appJsx.length * 0.5) {
            generatedCode = { ...generatedCode, appJsx: refined };
            this.updateState({ generatedCode });
          }
        } catch {
          // Refinement failed, keep original
        }
      }

      // Stage 4: Calculate similarity
      const similarity = webCloneEngine.getSimilarityScore();

      this.updateState({
        stage: 'done',
        progress: 100,
        message: `Clone complete (${similarity}% similarity)`,
        similarity,
        generatedCode,
        completedAt: Date.now(),
      });

      // Add result to context for future refinements
      this.context.add(`Generated ${analysis.sections.length} sections. Similarity: ${similarity}%`);

      return this.state;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Clone failed';
      this.updateState({
        stage: 'error',
        progress: 0,
        message: errorMessage,
        error: errorMessage,
        completedAt: Date.now(),
      });
      return this.state;
    }
  }

  /**
   * Build the AI prompt for clone generation
   */
  private buildClonePrompt(analysis: CloneAnalysis, options: CloneOptions): string {
    const lines: string[] = [];

    lines.push(`Clone the website at ${analysis.url} as a React component.`);
    lines.push('');
    lines.push(`Site Type: ${analysis.siteType}`);
    lines.push(`Font: ${analysis.typography.fontFamily}`);
    lines.push(`Color Palette:`);
    lines.push(`  Primary: ${analysis.colorPalette.primary}`);
    lines.push(`  Accent: ${analysis.colorPalette.accent}`);
    lines.push(`  Background: ${analysis.colorPalette.background}`);
    lines.push(`  Text: ${analysis.colorPalette.text}`);
    lines.push('');
    lines.push('Sections (in order):');
    for (const section of analysis.sections) {
      const animInfo = section.animations.length > 0
        ? ` [animations: ${section.animations.map(a => a.type).join(', ')}]`
        : '';
      lines.push(`  ${section.order}. ${section.type}${animInfo}`);
    }
    lines.push('');
    lines.push('Requirements:');
    lines.push('- Single App.tsx component');
    lines.push('- Tailwind CSS for styling');
    lines.push('- TypeScript');
    if (options.includeAnimations) {
      lines.push('- GSAP animations with ScrollTrigger');
    }
    if (options.includeResponsive) {
      lines.push('- Mobile-first responsive design');
    }
    lines.push('- No external images (use gradient placeholders)');
    lines.push('- Export default function App()');

    // Add rolling context
    const context = this.context.getContext();
    if (context) {
      lines.push('');
      lines.push('Previous context:');
      lines.push(context);
    }

    return lines.join('\n');
  }

  /**
   * Refine the current clone with additional instructions
   */
  async refine(
    instruction: string,
    generateFn: (prompt: string) => Promise<string>
  ): Promise<ClonePipelineState> {
    if (!this.state.generatedCode) {
      throw new Error('No code to refine. Run clone() first.');
    }

    this.context.add(`User refinement: ${instruction}`);

    this.updateState({ stage: 'refining', progress: 50, message: 'Refining...' });

    const prompt = `Modify this React component based on the instruction.

Instruction: ${instruction}

Context:
${this.context.getContext()}

Current code:
${this.state.generatedCode.appJsx}`;

    try {
      const refined = await generateFn(prompt);
      if (refined && refined.length > 100) {
        const generatedCode = { ...this.state.generatedCode, appJsx: refined };
        this.updateState({
          stage: 'done',
          progress: 100,
          message: 'Refinement complete',
          generatedCode,
          completedAt: Date.now(),
        });
        this.context.add(`Refinement applied: ${instruction.slice(0, 100)}`);
      }
    } catch (error) {
      this.updateState({
        stage: 'error',
        message: error instanceof Error ? error.message : 'Refinement failed',
        error: error instanceof Error ? error.message : 'Refinement failed',
      });
    }

    return this.state;
  }

  /** Get current pipeline state */
  getState(): ClonePipelineState {
    return { ...this.state };
  }

  /** Get rolling context */
  getRollingContext(): RollingContextWindow {
    return this.context;
  }

  /** Reset pipeline */
  reset(): void {
    this.state = this.createInitialState();
    this.context.clear();
    this.onStateChange?.(this.state);
  }
}

// ============================================================================
// Singleton
// ============================================================================

let pipelineInstance: URLClonePipeline | null = null;

export function getClonePipeline(onStateChange?: (state: ClonePipelineState) => void): URLClonePipeline {
  if (!pipelineInstance) {
    pipelineInstance = new URLClonePipeline(onStateChange);
  }
  return pipelineInstance;
}

export default getClonePipeline;
