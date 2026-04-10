/**
 * OpenVibe Studio - Core Library Exports
 * v4.0: Complete Vibe Coding Platform
 *
 * Includes:
 * - Spec Agent: Socratic PRD generation
 * - Architect Agent: .cursorrules & architecture
 * - Context Engineer: Token optimization & meta-prompting
 * - Cognitive Loop: OODAR pattern execution
 * - Auto-Planning: TDD/PRD/MVP templates
 * - Plan Executor: Phase-based execution
 */

// Core cognitive loop
export * from './nco-cognitive-loop';

// Streaming action parser (bolt.diy pattern)
export {
  StreamingActionParser,
  createActionExecutor,
  type StreamingAction,
  type ActionType,
  type StreamingParserCallbacks
} from './streaming-action-parser';

// Auto-continuation system for handling truncated responses
export {
  AutoContinuationEngine,
  getAutoContinuation,
  resetAutoContinuation,
  validateCompleteness,
  isResponseComplete,
  estimateCompleteness,
  needsContinuation,
  type ContinuationConfig,
  type CompletenessResult,
  type TruncationType,
  type ContinuationChunk,
  type GenerationSession,
} from './auto-continuation';

// Vibe Coding Agents
export * from './spec-agent';
export * from './architect-agent';
export * from './context-engineer';

// Auto-planning system (exclude conflicting names)
export {
  autoPlanningEngine,
  AutoPlanningEngine,
  type AutoPlan,
  type AutoPlanConfig,
  type PlanArtifact,
  type PlanPhaseStatus,
  type PlanTask,
  type PlanTemplateType,
  type TemplateRecommendation,
} from './auto-planning';

export {
  planExecutor,
  PlanExecutor,
  planToKanbanTasks,
  syncFromKanban,
  simulatedExecutor,
  createAIExecutor,
  type ExecutionContext,
  type ExecutionError,
  type ExecutionOptions,
  type KanbanTask,
  type TaskExecutionResult,
  type TaskExecutor,
} from './plan-executor';

// Premium Design System
export * from './premium-design-system';
export * from './premium-page-templates';

// Webflow-Grade Design System (v1.0)
export * from './webflow-design-system';

// Code Quality & Auto-Fix
export * from './code-quality-fixer';

// Multi-AI Cross-Validation System
export * from './multi-ai-validator';

// Generation Pipeline with Multi-AI Validation (v1.0)
export {
  GenerationPipeline,
  generationPipeline,
  generateCode,
  generateLandingPage,
  generateComponent,
  validateGeneratedCode,
  type GenerationOptions,
  type GenerationContext,
  type GenerationResult,
  type GeneratedFile,
  type QualityScore,
  type IntentAnalysis,
  type PipelineEvent,
  type PipelineEventType,
  type ProjectType,
} from './generation-pipeline';

// Template Evolution System
export {
  getTemplateEvolution,
  createTemplateEvolution,
  createTemplateFromDesignSystem,
  seedFromPremiumTemplates,
  type TemplateEvolution,
  type EvolvableTemplate,
  type EvolutionResult,
  type EvolutionGeneration,
  type EvolutionConfig,
  type AnimationConfigEvolution,
} from './template-evolution';

// Free Image Loader (Unsplash, Pexels, Pixabay)
export {
  FreeImageLoaderService,
  getFreeImageLoader,
  initFreeImageLoader,
  generateImageFilename,
  generateAttribution,
  getConfigFromEnv,
  type FreeImageLoader,
  type ImageResult,
  type ImageSearchOptions,
  type RateLimitInfo,
  type ImageProviderConfig,
} from './free-image-loader';

// Code Parsing & Dependency Extraction
export {
  extractDependencies,
  extractDependenciesFromMultipleFiles,
  isMarkdownDocument,
  isValidCodeBlock,
  extractCodeFromMarkdown,
  ensureFramerMotionImports as ensureFramerMotionImportsWithPath,
  type ExtractedDependency,
} from './code-parsing-utils';

// Utilities
export * from './search-replace-parser';
export * from './webcontainer-hooks';
export * from './mcp-client';
export * from './e2b-runtime';
export * from './project-utils';
export * from './vibe-editor-bridge';

// RLHF-Style Learning System (v1.0)
export {
  vibeLearningSystem,
  getEnhancedVibePrompt,
  createGenerationInput,
  createGenerationOutput,
  createVibeFeedback,
  type VibeLearningSystem,
  type GenerationInput,
  type GenerationOutput,
  type VibeFeedback,
  type LearnedPattern,
  type FeedbackCategory,
  type FeedbackCorrection,
  type PromptContext,
  type PromptEnhancement,
  type QualityTrend,
  type LearningRule,
  type PatternCategory,
} from './vibe-learning-system';

// A/B Testing Framework (v1.0)
export {
  abTestFramework,
  createABTestFramework,
  getVibeVariantConfig,
  recordVibeResult,
  applyVariantStyles,
  getDesignStyleClasses,
  AB_TEST_PRESETS,
  type ABTestFramework,
  type ABTestConfig,
  type ABTest,
  type ABVariant,
  type ABMetrics,
  type ABConversion,
  type ABTestResults,
  type VariantStats,
} from './ab-test-framework';

// Animation Enhancement System (v1.0) - Webflow/Framer Quality Animations
export {
  // Main functions
  enhanceAnimations,
  calculateAnimationScore,
  postProcessAnimations,
  validateAnimationRequirements,

  // Individual enhancers
  addHeroAnimations,
  addCardAnimations,
  addScrollAnimations,
  addHoverEffects,
  addStaggerEffects,
  addMicroInteractions,
  addLoadingStates,
  addParallaxEffects,

  // Import handler
  ensureFramerMotionImports,

  // Service
  AnimationInjectorService,
  getAnimationInjector,
  createAnimationInjector,

  // Templates & Requirements
  ANIMATION_TEMPLATES,
  MINIMUM_REQUIREMENTS,

  // Types
  type AnimationScore,
  type AnimationInjector,
  type EnhanceOptions,
  type EnhanceResult,
  type AnimationType,
  type PageType,
} from './animation-injector';

// Error Recovery System (v2.0) - NEVER FAIL, ALWAYS RETURN CODE
export {
  // Main functions
  selfHealingGenerate,
  generateBulletproofLandingPage,
  parseIntent as parseRecoveryIntent,
  validateGeneratedCode as validateRecoveryCode,
  detectErrorType,
  getErrorSeverity,

  // Engine
  ErrorRecoveryEngine,
  getErrorRecoveryEngine,
  resetErrorRecoveryEngine,

  // Types
  type ErrorType,
  type ErrorSeverity,
  type RecoveryResult,
  type FallbackResult,
  type ErrorRecoveryStrategy,
  type GeneratedCode as RecoveryGeneratedCode,
  type GeneratedFile as RecoveryGeneratedFile,
  type RecoveryContext,
  type ParsedIntent as RecoveryParsedIntent,
  type ValidationResult as RecoveryValidationResult,
  type ErrorRecoveryConfig,
  type SelfHealingOptions,
} from './error-recovery-system';

export const VIBE_VERSION = '0.4.5-error-recovery';
