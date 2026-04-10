/**
import { Index, Library } from 'lucide-react';

 * NCO AI Library - Index
 *
 * Export all AI-related modules for easy import
 */

// Main client
export {
  NCOIDEClient,
  ncoIDEClient,
  NCOIDEError,
  type NCOIDEConfig,
  type InlineEditRequest,
  type InlineEditResponse,
  type ChatMessage,
  type ChatRequest,
  type ChatResponse,
  type CodeCompleteRequest,
  type CodeCompleteSuggestion,
  type CodeCompleteResponse,
} from './nco-ide-client';

// Context builder
export {
  ContextBuilder,
  type CodeContext,
  type Position,
  type Range,
  type RelatedFile,
  type ProjectStructure,
  type PackageInfo,
  type DirectoryNode,
  type ContextBuildOptions,
} from './context-builder';

// Stream handler
export {
  StreamHandler,
  StreamHandlerError,
  handleStream,
  collectStream,
  getLastFromStream,
  createSSEReadableStream,
  type StreamOptions,
  type StreamProgress,
  type StreamEvent,
  type StreamData,
  type StreamCompleteResult,
  type SSEEvent,
} from './stream-handler';

// Agent selector
export {
  AgentSelector,
  agentSelector,
  type AgentMention,
  type AgentCapability,
  type TaskType,
} from './agent-selector';

// Response cache
export {
  ResponseCache,
  getResponseCache,
  resetResponseCache,
  type CacheEntry,
  type CacheOptions,
  type CacheStats,
} from './response-cache';

// Token counter
export {
  TokenCounter,
  tokenCounter,
  fastTokenCounter,
  accurateTokenCounter,
  countTokens,
  estimateTokens,
  fitsInContext,
  formatTokenCount,
  formatCost,
  MODEL_CONFIGS,
  type ModelType,
  type TokenCountOptions,
  type TokenCountResult,
  type ModelConfig,
} from './token-counter';

// Context pruner
export {
  ContextPruner,
  contextPruner,
  pruneContext,
  calculatePruneTargetTokens,
  type PruneStrategy,
  type PruneOptions,
  type PruneResult,
  type ContentPriority,
} from './context-pruner';

// Relevance scorer
export {
  RelevanceScorer,
  relevanceScorer,
  scoreRelevance,
  rankByRelevance,
  filterByRelevance,
  type RelevanceScore,
  type ScoringOptions,
  type ScoreWeights,
} from './relevance-scorer';

// Commander (AI hierarchy and collaboration control)
export {
  AICommander,
  getCommander,
  resetCommander,
  getCommanderHierarchy,
  DEFAULT_COMMANDER_CONFIG,
  type CommanderConfig,
  type CollaborationContext,
  type CommanderDirective,
  type CollaborationSummary,
  type CommanderStatus,
} from './commander';
