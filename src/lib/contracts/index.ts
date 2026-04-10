/**
 * NCO API Contracts
 *
 * 백엔드/프론트엔드 간 API 계약 모듈
 *
 * @module contracts
 * @version 1.0.0
 */

// Schema exports
export {
  // AI Provider
  AIProviderSchema,
  type AIProvider,

  // Common
  PaginationSchema,
  PaginatedResponseSchema,
  ErrorResponseSchema,
  SuccessResponseSchema,

  // Task
  TaskStatusSchema,
  TaskSchema,
  CreateTaskRequestSchema,
  UpdateTaskRequestSchema,
  TaskFilterSchema,
  type Task,

  // Discussion
  DiscussionStatusSchema,
  DiscussionMessageSchema,
  DiscussionSchema,
  CreateDiscussionRequestSchema,
  AddDiscussionMessageRequestSchema,
  type Discussion,
  type DiscussionMessage,

  // Plan
  PlanPhaseStatusSchema,
  PlanPhaseSchema,
  PlanCollaborationSchema,
  PlanSchema,
  CreatePlanRequestSchema,
  type Plan,
  type PlanPhase,

  // AI Provider Status
  ProviderStatusSchema,
  ProviderListResponseSchema,
  type ProviderStatus,

  // WebSocket
  WebSocketMessageTypeSchema,
  WebSocketMessageSchema,
  type WebSocketMessage,

  // Health Check
  HealthStatusSchema,
  HealthCheckResponseSchema,
  type HealthCheckResponse,

  // Rate Limit
  RateLimitStatusSchema,
  type RateLimitStatus,

  // Learning System
  ErrorPatternSchema,
  PreventionRuleSchema,
  type ErrorPattern,
  type PreventionRule,

  // API Routes
  API_ROUTES,
  type APIRoute,
} from './api-contracts';

// Validation exports
export {
  // Core validation
  validate,
  validateSafe,
  validateAsync,

  // Request validators
  validateCreateTaskRequest,
  validateUpdateTaskRequest,
  validateCreateDiscussionRequest,
  validateCreatePlanRequest,

  // Response validators
  validateTaskResponse,
  validateDiscussionResponse,
  validatePlanResponse,
  validateHealthCheckResponse,
  validateRateLimitStatus,
  validateErrorResponse,
  validateWebSocketMessage,

  // Type guards
  isTask,
  isDiscussion,
  isPlan,
  isWebSocketMessage,

  // Transform utilities
  transformApiResponse,
  parseDateString,
  paginateArray,

  // Error helpers
  toApiError,
  exceptionToApiError,

  // Types
  type ValidationResult,
  type ValidationSuccess,
  type ValidationError,
  type ValidationErrorDetail,
} from './validation';
