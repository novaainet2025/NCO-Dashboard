/**
 * NCO Plugin System
 *
 * 모든 NCO 기능을 플러그인으로 구현하기 위한 핵심 시스템.
 *
 * ## 사용법
 *
 * ### 플러그인 등록
 * ```typescript
 * import { pluginManager, registerPlugin } from '../plugin-system';
 *
 * registerPlugin(myPlugin, { enabled: true });
 * await pluginManager.load('my-plugin');
 * ```
 *
 * ### 플러그인 생성
 * ```typescript
 * import { createPlugin } from '../plugin-system';
 *
 * const myPlugin = createPlugin({
 *   metadata: {
 *     id: 'my-plugin',
 *     name: 'My Plugin',
 *     version: '1.0.0',
 *     description: 'Description',
 *     category: 'utility',
 *   },
 *   onEnable: async (ctx) => {
 *     ctx.logger.info('Plugin enabled!');
 *   },
 * });
 * ```
 *
 * @module plugin-system
 * @version 1.0.0
 */

// Types
export * from './types';

// Plugin Manager
export {
  pluginManager,
  registerPlugin,
  getPluginAPI,
  getEnabledPlugins,
} from './plugin-manager';

// Plugin Helpers
export { createPlugin, definePlugin } from './plugin-helpers';

// Built-in Plugins
export { examplePlugin } from './plugins/example-plugin';
export { ncoCentralizationPlugin } from './plugins/nco-centralization';
export { cliAdapterPlugin } from './plugins/cli-adapter';
export { parallelOptimizerPlugin } from './plugins/parallel-optimizer';
export { workflowAutomationPlugin } from './plugins/workflow-automation';
export { autoFixPlugin } from './plugins/auto-fix';
export { bottleneckDetectorPlugin } from './plugins/bottleneck-detector';
export { selfHealingPlugin } from './plugins/self-healing';
export { knowledgeManagementPlugin } from './plugins/knowledge-management';
export { visualVerificationPlugin } from './plugins/visual-verification';
export { selfMonitoringPlugin } from './plugins/self-monitoring';

// Contracts (API 계약) - Exclude types already defined in ./types to avoid duplicates
export {
  // Schemas
  AIProviderSchema,
  PaginationSchema,
  PaginatedResponseSchema,
  ErrorResponseSchema,
  SuccessResponseSchema,
  TaskStatusSchema,
  TaskSchema,
  CreateTaskRequestSchema,
  UpdateTaskRequestSchema,
  TaskFilterSchema,
  DiscussionStatusSchema,
  DiscussionMessageSchema,
  DiscussionSchema,
  CreateDiscussionRequestSchema,
  AddDiscussionMessageRequestSchema,
  PlanPhaseStatusSchema,
  PlanPhaseSchema,
  PlanCollaborationSchema,
  PlanSchema,
  CreatePlanRequestSchema,
  ProviderStatusSchema,
  ProviderListResponseSchema,
  WebSocketMessageTypeSchema,
  WebSocketMessageSchema,
  HealthStatusSchema,
  HealthCheckResponseSchema,
  RateLimitStatusSchema,
  ErrorPatternSchema,
  PreventionRuleSchema,
  API_ROUTES,
  // Types that don't conflict (use contracts types where they are more detailed)
  type Plan,
  type PlanPhase,
  type ProviderStatus,
  type WebSocketMessage,
  type HealthCheckResponse,
  type RateLimitStatus,
  type PreventionRule,
  type APIRoute,
  // Validation functions
  validate,
  validateSafe,
  validateAsync,
  validateCreateTaskRequest,
  validateUpdateTaskRequest,
  validateCreateDiscussionRequest,
  validateCreatePlanRequest,
  validateTaskResponse,
  validateDiscussionResponse,
  validatePlanResponse,
  validateHealthCheckResponse,
  validateRateLimitStatus,
  validateErrorResponse,
  validateWebSocketMessage,
  isTask,
  isDiscussion,
  isPlan,
  isWebSocketMessage,
  transformApiResponse,
  parseDateString,
  paginateArray,
  toApiError,
  exceptionToApiError,
  type ValidationResult,
  type ValidationSuccess,
  type ValidationError,
  type ValidationErrorDetail,
} from '../contracts';
