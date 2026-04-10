/**
 * NCO API Contracts
 *
 * 백엔드/프론트엔드 간 API 계약 정의 (Zod 스키마)
 *
 * @module contracts/api-contracts
 * @version 1.0.0
 */

import { z } from 'zod';

// ============================================================================
// AI Provider Types
// ============================================================================

export const AIProviderSchema = z.enum([
  'gemini',
  'gemini-api',
  'codex',
  'ollama',
  'claude-code',
  'copilot',
  'cursor-agent',
  'aider',
  'opencode',
]);

export type AIProvider = z.infer<typeof AIProviderSchema>;

// ============================================================================
// Common Schemas
// ============================================================================

export const PaginationSchema = z.object({
  page: z.number().int().min(1).default(1),
  limit: z.number().int().min(1).max(100).default(20),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const PaginatedResponseSchema = <T extends z.ZodType>(itemSchema: T) =>
  z.object({
    items: z.array(itemSchema),
    total: z.number().int().min(0),
    page: z.number().int().min(1),
    limit: z.number().int().min(1),
    totalPages: z.number().int().min(0),
  });

export const ErrorResponseSchema = z.object({
  error: z.string(),
  code: z.string().optional(),
  details: z.record(z.string(), z.unknown()).optional(),
  timestamp: z.string().datetime(),
});

export const SuccessResponseSchema = z.object({
  success: z.literal(true),
  message: z.string().optional(),
});

// ============================================================================
// Task Contracts
// ============================================================================

export const TaskStatusSchema = z.enum([
  'pending',
  'in_progress',
  'completed',
  'failed',
  'blocked',
  'cancelled',
]);

export const TaskSchema = z.object({
  id: z.string().uuid(),
  title: z.string().min(1).max(500),
  description: z.string().optional(),
  status: TaskStatusSchema,
  priority: z.number().int().min(1).max(5).default(3),
  assignedTo: AIProviderSchema.optional(),
  workspace: z.string().min(1),
  sessionId: z.string().optional(),
  parentId: z.string().uuid().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  completedAt: z.string().datetime().optional(),
});

export type Task = z.infer<typeof TaskSchema>;

// Task API Contracts
export const CreateTaskRequestSchema = z.object({
  title: z.string().min(1).max(500),
  description: z.string().optional(),
  priority: z.number().int().min(1).max(5).default(3),
  assignedTo: AIProviderSchema.optional(),
  workspace: z.string().min(1),
  sessionId: z.string().optional(),
  parentId: z.string().uuid().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export const UpdateTaskRequestSchema = z.object({
  title: z.string().min(1).max(500).optional(),
  description: z.string().optional(),
  status: TaskStatusSchema.optional(),
  priority: z.number().int().min(1).max(5).optional(),
  assignedTo: AIProviderSchema.optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export const TaskFilterSchema = z.object({
  status: TaskStatusSchema.optional(),
  assignedTo: AIProviderSchema.optional(),
  workspace: z.string().optional(),
  sessionId: z.string().optional(),
  parentId: z.string().uuid().optional(),
});

// ============================================================================
// Discussion Contracts
// ============================================================================

export const DiscussionStatusSchema = z.enum([
  'active',
  'paused',
  'completed',
  'cancelled',
]);

export const DiscussionMessageSchema = z.object({
  id: z.string().uuid(),
  discussionId: z.string().uuid(),
  sender: z.union([AIProviderSchema, z.literal('user'), z.literal('system')]),
  content: z.string().min(1),
  role: z.enum(['participant', 'moderator', 'observer']).default('participant'),
  replyTo: z.string().uuid().optional(),
  sentiment: z
    .object({
      score: z.number().min(-1).max(1),
      label: z.enum(['positive', 'neutral', 'negative']),
    })
    .optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
  timestamp: z.string().datetime(),
});

export const DiscussionSchema = z.object({
  id: z.string().uuid(),
  topic: z.string().min(1).max(1000),
  participants: z.array(AIProviderSchema).min(1),
  status: DiscussionStatusSchema,
  workspace: z.string().min(1),
  sessionId: z.string().optional(),
  mode: z.enum(['discussion', 'consensus', 'parallel', 'delegation']).default('discussion'),
  rounds: z.number().int().min(1).default(3),
  currentRound: z.number().int().min(0).default(0),
  messages: z.array(DiscussionMessageSchema).default([]),
  summary: z.string().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  completedAt: z.string().datetime().optional(),
});

export type Discussion = z.infer<typeof DiscussionSchema>;
export type DiscussionMessage = z.infer<typeof DiscussionMessageSchema>;

// Discussion API Contracts
export const CreateDiscussionRequestSchema = z.object({
  topic: z.string().min(1).max(1000),
  participants: z.array(AIProviderSchema).min(1).max(9),
  workspace: z.string().min(1),
  sessionId: z.string().optional(),
  mode: z.enum(['discussion', 'consensus', 'parallel', 'delegation']).default('discussion'),
  rounds: z.number().int().min(1).max(10).default(3),
  enableRealtimeInteraction: z.boolean().default(true),
  enableSentimentAnalysis: z.boolean().default(true),
  enableTopicTracking: z.boolean().default(true),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export const AddDiscussionMessageRequestSchema = z.object({
  content: z.string().min(1),
  sender: z.union([AIProviderSchema, z.literal('user')]),
  replyTo: z.string().uuid().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

// ============================================================================
// Plan Contracts
// ============================================================================

export const PlanPhaseStatusSchema = z.enum([
  'pending',
  'in_progress',
  'completed',
  'blocked',
]);

export const PlanPhaseSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1),
  description: z.string().optional(),
  status: PlanPhaseStatusSchema,
  order: z.number().int().min(0),
  tasks: z.array(z.string().uuid()).default([]),
  dependencies: z.array(z.string().uuid()).default([]),
  startedAt: z.string().datetime().optional(),
  completedAt: z.string().datetime().optional(),
});

export const PlanCollaborationSchema = z.object({
  mode: z.enum(['discussion', 'consensus', 'parallel']),
  participants: z.array(AIProviderSchema).min(2),
  discussionId: z.string().uuid().optional(),
});

export const PlanSchema = z.object({
  id: z.string().uuid(),
  title: z.string().min(5).max(200),
  workspace: z.string().min(1),
  sessionId: z.string(),
  spec: z.string().min(200),
  skills: z.string().min(100),
  aiPlan: z.string().min(150),
  taskPlan: z.string().min(200),
  artifacts: z.string().min(100),
  architecture: z.string().min(100),
  collaboration: PlanCollaborationSchema,
  phases: z.array(PlanPhaseSchema).min(3),
  taskIds: z.array(z.string().uuid()).min(1),
  assignedAIs: z.array(AIProviderSchema).min(1),
  completeness: z.number().min(0).max(100),
  status: z.enum(['draft', 'active', 'completed', 'archived']),
  metadata: z.record(z.string(), z.unknown()).optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  completedAt: z.string().datetime().optional(),
});

export type Plan = z.infer<typeof PlanSchema>;
export type PlanPhase = z.infer<typeof PlanPhaseSchema>;

// Plan API Contracts
export const CreatePlanRequestSchema = z.object({
  title: z.string().min(5).max(200),
  workspace: z.string().min(1),
  sessionId: z.string(),
  spec: z.string().min(200),
  skills: z.string().min(100),
  aiPlan: z.string().min(150),
  taskPlan: z.string().min(200),
  artifacts: z.string().min(100),
  architecture: z.string().min(100),
  collaboration: PlanCollaborationSchema,
  phases: z.array(PlanPhaseSchema.omit({ id: true })).min(3),
  taskIds: z.array(z.string().uuid()).min(1),
  assignedAIs: z.array(AIProviderSchema).min(1),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

// ============================================================================
// AI Provider Contracts
// ============================================================================

export const ProviderStatusSchema = z.object({
  provider: AIProviderSchema,
  available: z.boolean(),
  healthy: z.boolean(),
  lastSeen: z.string().datetime().optional(),
  errorCount: z.number().int().min(0),
  successRate: z.number().min(0).max(100),
  avgResponseTime: z.number().min(0).optional(),
  rateLimit: z
    .object({
      remaining: z.number().int().min(0),
      limit: z.number().int().min(0),
      resetAt: z.string().datetime(),
    })
    .optional(),
});

export type ProviderStatus = z.infer<typeof ProviderStatusSchema>;

export const ProviderListResponseSchema = z.object({
  providers: z.array(ProviderStatusSchema),
  activeCount: z.number().int().min(0),
  totalCount: z.number().int().min(0),
});

// ============================================================================
// WebSocket Contracts
// ============================================================================

export const WebSocketMessageTypeSchema = z.enum([
  // Discussion events
  'discussion:start',
  'discussion:message',
  'discussion:message_chunk',
  'discussion:message_complete',
  'discussion:end',
  'discussion:error',

  // Sentiment events
  'sentiment:update',

  // Topic events
  'topic:shift',
  'topic:detected',

  // Participant events
  'participant:joined',
  'participant:left',
  'participant:typing',

  // Task events
  'task:created',
  'task:updated',
  'task:completed',
  'task:failed',

  // System events
  'system:error',
  'system:ping',
  'system:pong',
]);

export const WebSocketMessageSchema = z.object({
  type: WebSocketMessageTypeSchema,
  sessionId: z.string(),
  timestamp: z.string().datetime(),
  data: z.unknown(),
});

export type WebSocketMessage = z.infer<typeof WebSocketMessageSchema>;

// ============================================================================
// Health Check Contracts
// ============================================================================

export const HealthStatusSchema = z.enum(['healthy', 'degraded', 'unhealthy']);

export const HealthCheckResponseSchema = z.object({
  status: HealthStatusSchema,
  version: z.string(),
  uptime: z.number().min(0),
  timestamp: z.string().datetime(),
  services: z.record(
    z.string(),
    z.object({
      status: HealthStatusSchema,
      latency: z.number().min(0).optional(),
      message: z.string().optional(),
    })
  ),
});

export type HealthCheckResponse = z.infer<typeof HealthCheckResponseSchema>;

// ============================================================================
// Rate Limit Contracts
// ============================================================================

export const RateLimitStatusSchema = z.object({
  provider: AIProviderSchema,
  isLimited: z.boolean(),
  remaining: z.number().int().min(0),
  limit: z.number().int().min(0),
  resetAt: z.string().datetime().optional(),
  cooldownEndAt: z.string().datetime().optional(),
  reason: z.string().optional(),
});

export type RateLimitStatus = z.infer<typeof RateLimitStatusSchema>;

// ============================================================================
// Learning System Contracts
// ============================================================================

export const ErrorPatternSchema = z.object({
  id: z.string().uuid(),
  fingerprint: z.string(),
  errorType: z.string(),
  message: z.string(),
  provider: AIProviderSchema.optional(),
  occurrences: z.number().int().min(1),
  firstSeen: z.string().datetime(),
  lastSeen: z.string().datetime(),
  resolution: z.string().optional(),
  autoFixed: z.boolean().default(false),
});

export const PreventionRuleSchema = z.object({
  id: z.string().uuid(),
  patternId: z.string().uuid(),
  condition: z.string(),
  action: z.enum(['warn', 'block', 'auto-fix', 'escalate']),
  enabled: z.boolean().default(true),
  effectiveness: z.number().min(0).max(100),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type ErrorPattern = z.infer<typeof ErrorPatternSchema>;
export type PreventionRule = z.infer<typeof PreventionRuleSchema>;

// ============================================================================
// API Route Contracts
// ============================================================================

/**
 * API 라우트 정의
 */
export const API_ROUTES = {
  // Health
  HEALTH: '/api/health',

  // Tasks
  TASKS: '/api/tasks',
  TASK_BY_ID: '/api/tasks/:id',
  TASK_EXECUTE: '/api/tasks/:id/execute',

  // Discussions
  DISCUSSIONS: '/api/chat/discussion',
  DISCUSSION_SESSIONS: '/api/chat/discussion/sessions',
  DISCUSSION_SESSION_BY_ID: '/api/chat/discussion/sessions/:id',
  DISCUSSION_MESSAGES: '/api/chat/discussion/sessions/:id/messages',

  // Plans
  PLANS: '/api/plans',
  PLAN_BY_ID: '/api/plans/:id',
  PLAN_PHASES: '/api/plans/:id/phases',

  // AI Providers
  PROVIDERS: '/api/ai-providers',
  PROVIDERS_ENABLED: '/api/ai-providers/enabled',
  PROVIDER_STATUS: '/api/ai-providers/:provider/status',

  // Rate Limits
  RATE_LIMITS: '/api/rate-limits',
  RATE_LIMIT_STATUS: '/api/rate-limits/status',
  RATE_LIMIT_BY_PROVIDER: '/api/rate-limits/:provider',

  // Learning
  LEARNING_OVERVIEW: '/api/learning/overview',
  LEARNING_PATTERNS: '/api/learning/patterns',
  LEARNING_RULES: '/api/learning/rules',
  LEARNING_STATS: '/api/learning/stats',

  // WebSocket
  WS_DISCUSSION: '/discussion/:sessionId',
  WS_STREAM: '/stream/:taskId',
} as const;

export type APIRoute = (typeof API_ROUTES)[keyof typeof API_ROUTES];
