/**
 * Multipass Pipeline (openv0 + open-lovable pattern)
 *
 * Generate → Validate → Fix → Refine cycle.
 * Each pass improves the code quality until it meets quality thresholds.
 *
 * Flow:
 *   Prompt → Pass 1 (Generate) → Validate → Pass 2 (Fix) → Validate → Pass 3 (Refine) → Done
 */

// ============================================================================
// Types
// ============================================================================

export type PassType = 'generate' | 'validate' | 'fix' | 'refine';

export interface PassResult {
  pass: number;
  type: PassType;
  code: string;
  issues: CodeIssue[];
  score: number;
  duration: number;
  timestamp: number;
}

export interface CodeIssue {
  type: 'error' | 'warning' | 'suggestion';
  message: string;
  line?: number;
  fixable: boolean;
}

export interface MultipassConfig {
  /** Maximum number of passes (default: 4) */
  maxPasses: number;
  /** Minimum quality score to accept (default: 7) */
  minQualityScore: number;
  /** Enable auto-fix pass (default: true) */
  enableAutoFix: boolean;
  /** Enable refine pass (default: true) */
  enableRefine: boolean;
  /** Callback for progress updates */
  onProgress?: (pass: number, type: PassType, message: string) => void;
}

export interface MultipassResult {
  finalCode: string;
  passes: PassResult[];
  totalPasses: number;
  finalScore: number;
  duration: number;
  improved: boolean;
}

// ============================================================================
// Validation
// ============================================================================

/**
 * Basic code validation (runs without AI)
 */
function validateCode(code: string): { issues: CodeIssue[]; score: number } {
  const issues: CodeIssue[] = [];
  let score = 10;

  // Check for common issues
  if (code.includes('TODO') || code.includes('FIXME')) {
    issues.push({ type: 'warning', message: 'Contains TODO/FIXME comments', fixable: true });
    score -= 1;
  }

  if (code.includes('console.log')) {
    issues.push({ type: 'suggestion', message: 'Contains console.log statements', fixable: true });
    score -= 0.5;
  }

  // Check for missing export default
  if (!code.includes('export default') && !code.includes('export {')) {
    issues.push({ type: 'error', message: 'Missing export default', fixable: true });
    score -= 2;
  }

  // Check for basic syntax issues
  const openBraces = (code.match(/{/g) || []).length;
  const closeBraces = (code.match(/}/g) || []).length;
  if (openBraces !== closeBraces) {
    issues.push({ type: 'error', message: `Mismatched braces: ${openBraces} open vs ${closeBraces} close`, fixable: false });
    score -= 3;
  }

  // Check for import completeness
  const importedNames = new Set<string>();
  const importPattern = /import\s+(?:{([^}]+)}|(\w+))/g;
  let match;
  while ((match = importPattern.exec(code)) !== null) {
    const names = (match[1] || match[2] || '').split(',').map(s => s.trim().split(/\s+as\s+/).pop()?.trim());
    for (const name of names) {
      if (name) importedNames.add(name);
    }
  }

  // Check for JSX without React import (if using JSX)
  if (/<\w+/.test(code) && !code.includes("from 'react'") && !code.includes('from "react"')) {
    issues.push({ type: 'warning', message: 'JSX detected but no React import', fixable: true });
    score -= 1;
  }

  // Check for empty functions/components
  if (/function\s+\w+\s*\([^)]*\)\s*{\s*}/g.test(code)) {
    issues.push({ type: 'warning', message: 'Empty function body detected', fixable: false });
    score -= 1;
  }

  // Bonus for good patterns
  if (code.includes('useState') || code.includes('useEffect')) score += 0.5;
  if (code.includes('className=')) score += 0.5;
  if (code.includes('aria-') || code.includes('role=')) score += 0.5;

  return { issues, score: Math.max(0, Math.min(10, score)) };
}

// ============================================================================
// Multipass Pipeline
// ============================================================================

const DEFAULT_CONFIG: MultipassConfig = {
  maxPasses: 4,
  minQualityScore: 7,
  enableAutoFix: true,
  enableRefine: true,
};

export class MultipassPipeline {
  private config: MultipassConfig;

  constructor(config: Partial<MultipassConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Run the multipass pipeline
   */
  async run(
    generateFn: (prompt: string, previousCode?: string, issues?: CodeIssue[]) => Promise<string>,
    prompt: string,
    initialCode?: string
  ): Promise<MultipassResult> {
    const startTime = Date.now();
    const passes: PassResult[] = [];
    let currentCode = initialCode || '';
    let currentScore = 0;

    // Pass 1: Generate (or use initial code)
    if (!currentCode) {
      const passStart = Date.now();
      this.config.onProgress?.(1, 'generate', 'Generating initial code...');

      currentCode = await generateFn(prompt);
      const validation = validateCode(currentCode);
      currentScore = validation.score;

      passes.push({
        pass: 1,
        type: 'generate',
        code: currentCode,
        issues: validation.issues,
        score: validation.score,
        duration: Date.now() - passStart,
        timestamp: Date.now(),
      });
    } else {
      const validation = validateCode(currentCode);
      currentScore = validation.score;
      passes.push({
        pass: 1,
        type: 'generate',
        code: currentCode,
        issues: validation.issues,
        score: validation.score,
        duration: 0,
        timestamp: Date.now(),
      });
    }

    // Pass 2+: Fix and Refine
    for (let pass = 2; pass <= this.config.maxPasses; pass++) {
      // Check if quality is good enough
      if (currentScore >= this.config.minQualityScore) {
        break;
      }

      const lastPass = passes[passes.length - 1];
      const fixableIssues = lastPass.issues.filter(i => i.fixable);

      if (fixableIssues.length === 0 && currentScore >= this.config.minQualityScore - 1) {
        break; // No fixable issues and close enough to threshold
      }

      const passType: PassType = pass === 2 ? 'fix' : 'refine';
      const passStart = Date.now();

      if (passType === 'fix' && !this.config.enableAutoFix) continue;
      if (passType === 'refine' && !this.config.enableRefine) continue;

      this.config.onProgress?.(pass, passType, `Pass ${pass}: ${passType}ing code...`);

      const fixPrompt = passType === 'fix'
        ? `Fix the following issues in this code:\n${fixableIssues.map(i => `- ${i.message}`).join('\n')}\n\nOriginal prompt: ${prompt}\n\nCode to fix:\n${currentCode}`
        : `Refine and improve this code. Make it production-ready.\n\nOriginal prompt: ${prompt}\n\nCode to refine:\n${currentCode}`;

      try {
        const improved = await generateFn(fixPrompt, currentCode, lastPass.issues);
        if (improved && improved.length > currentCode.length * 0.5) {
          currentCode = improved;
        }
      } catch {
        // If AI fails, keep current code
      }

      const validation = validateCode(currentCode);
      currentScore = validation.score;

      passes.push({
        pass,
        type: passType,
        code: currentCode,
        issues: validation.issues,
        score: validation.score,
        duration: Date.now() - passStart,
        timestamp: Date.now(),
      });
    }

    return {
      finalCode: currentCode,
      passes,
      totalPasses: passes.length,
      finalScore: currentScore,
      duration: Date.now() - startTime,
      improved: passes.length > 1 && currentScore > (passes[0]?.score || 0),
    };
  }

  /**
   * Update configuration
   */
  setConfig(config: Partial<MultipassConfig>): void {
    this.config = { ...this.config, ...config };
  }
}

// ============================================================================
// Singleton
// ============================================================================

export const multipassPipeline = new MultipassPipeline();
export default multipassPipeline;
