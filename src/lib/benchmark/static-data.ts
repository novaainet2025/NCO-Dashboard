/**
 * Static Benchmark Data
 *
 * Pre-computed benchmark rankings based on AI provider analysis.
 * Used as fallback when API is unavailable or for initial display.
 *
 * Data Source: AI-SELECTION-CRITERIA.md analysis
 * Last Updated: 2026-01-08
 */

import type { AIProvider } from '@/types/ai-provider';
import type {
  LeaderboardEntry,
  BenchmarkCategory,
  CollaborationMatrix,
  CollaborationMode,
} from './types';

// ============================================================================
// Static Leaderboard Data
// ============================================================================

export const STATIC_LEADERBOARD: LeaderboardEntry[] = [
  {
    providerId: 'claude-code',
    overallScore: 95,
    overallRank: 1,
    codeGenerationScore: 92,
    reasoningScore: 98,
    collaborationScore: 95,
    successRate: 94,
    totalBenchmarks: 100,
    bestCategory: 'reasoning',
    worstCategory: 'documentation',
  },
  {
    providerId: 'gemini',
    overallScore: 85,
    overallRank: 2,
    codeGenerationScore: 88,
    reasoningScore: 82,
    collaborationScore: 85,
    successRate: 92,
    totalBenchmarks: 100,
    bestCategory: 'code_generation',
    worstCategory: 'reasoning',
  },
  {
    providerId: 'gemini-api',
    overallScore: 85,
    overallRank: 2,
    codeGenerationScore: 88,
    reasoningScore: 82,
    collaborationScore: 84,
    successRate: 91,
    totalBenchmarks: 100,
    bestCategory: 'code_generation',
    worstCategory: 'reasoning',
  },
  {
    providerId: 'codex',
    overallScore: 83,
    overallRank: 3,
    codeGenerationScore: 90,
    reasoningScore: 75,
    collaborationScore: 72,
    successRate: 78,
    totalBenchmarks: 100,
    bestCategory: 'code_generation',
    worstCategory: 'collaboration',
  },
  {
    providerId: 'aider',
    overallScore: 82,
    overallRank: 4,
    codeGenerationScore: 85,
    reasoningScore: 78,
    collaborationScore: 80,
    successRate: 88,
    totalBenchmarks: 100,
    bestCategory: 'refactoring',
    worstCategory: 'documentation',
  },
  {
    providerId: 'cursor-agent',
    overallScore: 78,
    overallRank: 5,
    codeGenerationScore: 80,
    reasoningScore: 75,
    collaborationScore: 76,
    successRate: 82,
    totalBenchmarks: 100,
    bestCategory: 'code_review',
    worstCategory: 'reasoning',
  },
  {
    providerId: 'copilot',
    overallScore: 75,
    overallRank: 6,
    codeGenerationScore: 82,
    reasoningScore: 65,
    collaborationScore: 70,
    successRate: 90,
    totalBenchmarks: 100,
    bestCategory: 'code_generation',
    worstCategory: 'reasoning',
  },
  {
    providerId: 'ollama',
    overallScore: 70,
    overallRank: 7,
    codeGenerationScore: 72,
    reasoningScore: 68,
    collaborationScore: 65,
    successRate: 95,
    totalBenchmarks: 100,
    bestCategory: 'general',
    worstCategory: 'collaboration',
  },
  {
    providerId: 'opencode',
    overallScore: 90,
    overallRank: 2,
    codeGenerationScore: 90,
    reasoningScore: 88,
    collaborationScore: 92,
    successRate: 95,
    totalBenchmarks: 100,
    bestCategory: 'collaboration',
    worstCategory: 'documentation',
  },
];

// ============================================================================
// Static Category Stats
// ============================================================================

export const STATIC_CATEGORY_STATS: Record<
  BenchmarkCategory,
  { provider: AIProvider; score: number; count: number }
> = {
  code_generation: { provider: 'gemini', score: 88, count: 50 },
  code_review: { provider: 'claude-code', score: 95, count: 40 },
  bug_fix: { provider: 'claude-code', score: 94, count: 35 },
  refactoring: { provider: 'aider', score: 87, count: 30 },
  documentation: { provider: 'gemini', score: 85, count: 25 },
  testing: { provider: 'claude-code', score: 90, count: 30 },
  reasoning: { provider: 'claude-code', score: 98, count: 45 },
  general: { provider: 'gemini', score: 86, count: 60 },
  collaboration: { provider: 'claude-code', score: 95, count: 40 },
};

// ============================================================================
// Static Collaboration Matrix
// ============================================================================

export const STATIC_COLLABORATION_MATRIX: CollaborationMatrix = {
  pairs: [
    // Parallel mode pairs
    {
      providerA: 'claude-code',
      providerB: 'gemini',
      mode: 'parallel' as CollaborationMode,
      sampleCount: 50,
      synergyScore: 92,
      responseQualityAvg: 90,
      agreementRate: 85,
      completionRate: 95,
      avgCombinedLatencyMs: 3500,
      recommendedFor: ['code_review', 'bug_analysis'],
      avoidFor: [],
    },
    {
      providerA: 'claude-code',
      providerB: 'aider',
      mode: 'parallel' as CollaborationMode,
      sampleCount: 40,
      synergyScore: 88,
      responseQualityAvg: 87,
      agreementRate: 82,
      completionRate: 92,
      avgCombinedLatencyMs: 4000,
      recommendedFor: ['refactoring', 'bug_fix'],
      avoidFor: [],
    },
    {
      providerA: 'gemini',
      providerB: 'codex',
      mode: 'parallel' as CollaborationMode,
      sampleCount: 35,
      synergyScore: 78,
      responseQualityAvg: 82,
      agreementRate: 75,
      completionRate: 85,
      avgCombinedLatencyMs: 2800,
      recommendedFor: ['code_generation'],
      avoidFor: ['complex_reasoning'],
    },
    {
      providerA: 'gemini',
      providerB: 'aider',
      mode: 'parallel' as CollaborationMode,
      sampleCount: 30,
      synergyScore: 80,
      responseQualityAvg: 84,
      agreementRate: 78,
      completionRate: 88,
      avgCombinedLatencyMs: 3200,
      recommendedFor: ['refactoring'],
      avoidFor: [],
    },
    // Discussion mode pairs
    {
      providerA: 'claude-code',
      providerB: 'gemini',
      mode: 'discussion' as CollaborationMode,
      sampleCount: 45,
      synergyScore: 90,
      responseQualityAvg: 92,
      agreementRate: 88,
      completionRate: 94,
      avgCombinedLatencyMs: 8000,
      recommendedFor: ['architecture', 'design'],
      avoidFor: [],
    },
    {
      providerA: 'claude-code',
      providerB: 'cursor-agent',
      mode: 'discussion' as CollaborationMode,
      sampleCount: 30,
      synergyScore: 82,
      responseQualityAvg: 85,
      agreementRate: 80,
      completionRate: 90,
      avgCombinedLatencyMs: 6500,
      recommendedFor: ['code_review'],
      avoidFor: [],
    },
    {
      providerA: 'gemini',
      providerB: 'cursor-agent',
      mode: 'discussion' as CollaborationMode,
      sampleCount: 25,
      synergyScore: 75,
      responseQualityAvg: 80,
      agreementRate: 72,
      completionRate: 85,
      avgCombinedLatencyMs: 5500,
      recommendedFor: ['documentation'],
      avoidFor: ['complex_reasoning'],
    },
    // Parallel mode - with opencode
    {
      providerA: 'claude-code',
      providerB: 'opencode',
      mode: 'parallel' as CollaborationMode,
      sampleCount: 45,
      synergyScore: 91,
      responseQualityAvg: 89,
      agreementRate: 86,
      completionRate: 94,
      avgCombinedLatencyMs: 3800,
      recommendedFor: ['parallel_tasks', 'fallback_operations'],
      avoidFor: [],
    },
    {
      providerA: 'gemini',
      providerB: 'opencode',
      mode: 'parallel' as CollaborationMode,
      sampleCount: 35,
      synergyScore: 85,
      responseQualityAvg: 84,
      agreementRate: 80,
      completionRate: 92,
      avgCombinedLatencyMs: 3200,
      recommendedFor: ['high_volume', 'rapid_iteration'],
      avoidFor: [],
    },
    // Discussion mode - with opencode
    {
      providerA: 'claude-code',
      providerB: 'opencode',
      mode: 'discussion' as CollaborationMode,
      sampleCount: 40,
      synergyScore: 88,
      responseQualityAvg: 90,
      agreementRate: 84,
      completionRate: 92,
      avgCombinedLatencyMs: 7500,
      recommendedFor: ['complex_reasoning', 'multi_model'],
      avoidFor: [],
    },
    // Consensus mode pairs
    {
      providerA: 'claude-code',
      providerB: 'gemini',
      mode: 'consensus' as CollaborationMode,
      sampleCount: 40,
      synergyScore: 88,
      responseQualityAvg: 90,
      agreementRate: 85,
      completionRate: 92,
      avgCombinedLatencyMs: 12000,
      recommendedFor: ['architecture_decisions', 'tech_stack'],
      avoidFor: [],
    },
    {
      providerA: 'claude-code',
      providerB: 'codex',
      mode: 'consensus' as CollaborationMode,
      sampleCount: 30,
      synergyScore: 80,
      responseQualityAvg: 85,
      agreementRate: 78,
      completionRate: 88,
      avgCombinedLatencyMs: 10000,
      recommendedFor: ['code_standards'],
      avoidFor: [],
    },
    {
      providerA: 'gemini',
      providerB: 'codex',
      mode: 'consensus' as CollaborationMode,
      sampleCount: 25,
      synergyScore: 72,
      responseQualityAvg: 78,
      agreementRate: 70,
      completionRate: 82,
      avgCombinedLatencyMs: 8500,
      recommendedFor: ['quick_decisions'],
      avoidFor: ['complex_architecture'],
    },
  ],
  bestPairs: {
    parallel: ['claude-code', 'gemini'],
    discussion: ['claude-code', 'gemini'],
    consensus: ['claude-code', 'gemini'],
  },
  lastUpdated: new Date('2026-01-08'),
};

// ============================================================================
// Provider Details (for detailed view)
// ============================================================================

export interface ProviderDetail {
  id: AIProvider;
  name: string;
  score: number;
  rank: number;
  strengths: string[];
  weaknesses: string[];
  bestFor: string[];
  avoidFor: string[];
  speedRating: 'Fast' | 'Medium' | 'Slow';
  reliabilityRating: 'High' | 'Medium' | 'Low';
  rateLimitRisk: 'Low' | 'Medium' | 'High';
}

export const PROVIDER_DETAILS: ProviderDetail[] = [
  {
    id: 'claude-code',
    name: 'Claude Code',
    score: 95,
    rank: 1,
    strengths: [
      'Complex multi-step tasks',
      'Architecture design',
      'Code review excellence',
      'Context retention',
      'Bug analysis accuracy',
    ],
    weaknesses: ['Slower response time', 'Rate limit potential'],
    bestFor: ['code_review', 'reasoning', 'bug_fix', 'refactoring'],
    avoidFor: ['Simple quick tasks', 'High-volume operations'],
    speedRating: 'Medium',
    reliabilityRating: 'High',
    rateLimitRisk: 'Medium',
  },
  {
    id: 'gemini',
    name: 'Gemini',
    score: 85,
    rank: 2,
    strengths: [
      'Fast response time',
      'High-volume processing',
      'Multimodal support',
      'Rate limit headroom',
    ],
    weaknesses: ['Less accurate on complex reasoning', 'May lack Retry-After header'],
    bestFor: ['code_generation', 'documentation', 'general'],
    avoidFor: ['Complex architecture decisions', 'Deep debugging'],
    speedRating: 'Fast',
    reliabilityRating: 'High',
    rateLimitRisk: 'Low',
  },
  {
    id: 'gemini-api',
    name: 'Gemini API',
    score: 85,
    rank: 2,
    strengths: [
      'Direct API access',
      'Fast response time',
      'High-volume processing',
    ],
    weaknesses: ['Less accurate on complex reasoning'],
    bestFor: ['code_generation', 'documentation', 'general'],
    avoidFor: ['Complex architecture decisions'],
    speedRating: 'Fast',
    reliabilityRating: 'High',
    rateLimitRisk: 'Low',
  },
  {
    id: 'codex',
    name: 'Codex',
    score: 83,
    rank: 3,
    strengths: [
      'OpenAI-based code generation',
      'JSON structured output',
      'Non-interactive mode support',
    ],
    weaknesses: ['Frequent rate limits (300s cooldown)', 'Limited context retention'],
    bestFor: ['code_generation', 'testing'],
    avoidFor: ['Long conversations', 'Complex multi-step tasks'],
    speedRating: 'Medium',
    reliabilityRating: 'Medium',
    rateLimitRisk: 'High',
  },
  {
    id: 'aider',
    name: 'Aider',
    score: 82,
    rank: 4,
    strengths: [
      'Git integration',
      'Code editing specialization',
      'File change tracking',
    ],
    weaknesses: ['Complex setup', 'Weak at general conversation'],
    bestFor: ['refactoring', 'bug_fix'],
    avoidFor: ['General Q&A', 'Non-code tasks'],
    speedRating: 'Medium',
    reliabilityRating: 'High',
    rateLimitRisk: 'Low',
  },
  {
    id: 'cursor-agent',
    name: 'Cursor Agent',
    score: 78,
    rank: 5,
    strengths: [
      'IDE context awareness',
      'Fast inline editing',
      'Project structure understanding',
    ],
    weaknesses: ['Difficult standalone execution', 'Weak at large changes'],
    bestFor: ['code_review', 'documentation'],
    avoidFor: ['Large refactoring', 'CLI-only environments'],
    speedRating: 'Fast',
    reliabilityRating: 'Medium',
    rateLimitRisk: 'Low',
  },
  {
    id: 'copilot',
    name: 'Copilot',
    score: 75,
    rank: 6,
    strengths: [
      'Fast auto-completion',
      'Short code snippets',
      'Typing-time suggestions',
    ],
    weaknesses: ['Weak at long responses', 'Limited context'],
    bestFor: ['code_generation (snippets)', 'auto-completion'],
    avoidFor: ['Long explanations', 'Complex reasoning'],
    speedRating: 'Fast',
    reliabilityRating: 'High',
    rateLimitRisk: 'Low',
  },
  {
    id: 'ollama',
    name: 'Ollama',
    score: 70,
    rank: 7,
    strengths: [
      'Fully local execution',
      'No rate limits',
      'Offline available',
      'Privacy',
    ],
    weaknesses: ['Quality below cloud providers', 'Hardware dependent'],
    bestFor: ['general (sensitive data)', 'offline environments'],
    avoidFor: ['Complex tasks', 'Quality-critical operations'],
    speedRating: 'Slow',
    reliabilityRating: 'High',
    rateLimitRisk: 'Low',
  },
  {
    id: 'opencode',
    name: 'OpenCode',
    score: 90,
    rank: 2,
    strengths: [
      '75+ LLM models available',
      'Antigravity quota rotation',
      'Sisyphus agents for complex tasks',
      'Fallback for all NCO providers',
      '36 free models available',
    ],
    weaknesses: ['Requires configuration setup', 'Model quality varies'],
    bestFor: ['fallback operations', 'collaboration', 'parallel tasks'],
    avoidFor: ['Simple quick tasks where Claude suffices'],
    speedRating: 'Medium',
    reliabilityRating: 'High',
    rateLimitRisk: 'Low',
  },
];

// ============================================================================
// Recommended Combinations
// ============================================================================

export interface RecommendedCombination {
  mode: CollaborationMode;
  providers: AIProvider[];
  useCase: string;
  description: string;
  synergyScore: number;
}

export const RECOMMENDED_COMBINATIONS: RecommendedCombination[] = [
  {
    mode: 'parallel',
    providers: ['gemini', 'claude-code', 'aider', 'opencode'],
    useCase: 'Multi-perspective code review',
    description: 'Get diverse viewpoints on code quality, architecture, and git integration',
    synergyScore: 90,
  },
  {
    mode: 'discussion',
    providers: ['claude-code', 'gemini', 'cursor-agent'],
    useCase: 'Architecture decisions',
    description: 'Step-by-step discussion for complex design choices',
    synergyScore: 88,
  },
  {
    mode: 'consensus',
    providers: ['claude-code', 'gemini', 'codex'],
    useCase: 'Important decisions requiring vote',
    description: 'Reach agreement on critical technical decisions',
    synergyScore: 85,
  },
  {
    mode: 'parallel',
    providers: ['gemini', 'cursor-agent'],
    useCase: 'Security analysis',
    description: 'Fast parallel security review from multiple angles',
    synergyScore: 82,
  },
];

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Get static leaderboard data
 */
export function getStaticLeaderboard(): LeaderboardEntry[] {
  return STATIC_LEADERBOARD;
}

/**
 * Get static category stats
 */
export function getStaticCategoryStats(): Record<
  BenchmarkCategory,
  { provider: AIProvider; score: number; count: number }
> {
  return STATIC_CATEGORY_STATS;
}

/**
 * Get static collaboration matrix
 */
export function getStaticCollaborationMatrix(): CollaborationMatrix {
  return STATIC_COLLABORATION_MATRIX;
}

/**
 * Get provider detail by ID
 */
export function getProviderDetail(providerId: AIProvider): ProviderDetail | undefined {
  return PROVIDER_DETAILS.find((p) => p.id === providerId);
}

/**
 * Get best provider for a category
 */
export function getBestProviderForCategory(category: BenchmarkCategory): AIProvider {
  return STATIC_CATEGORY_STATS[category].provider;
}

/**
 * Get recommended combination for a use case
 */
export function getRecommendedCombination(
  mode: CollaborationMode
): RecommendedCombination | undefined {
  return RECOMMENDED_COMBINATIONS.find((c) => c.mode === mode);
}
