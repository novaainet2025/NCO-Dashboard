/**
 * NCO API Contract Validation Utilities
 *
 * API 계약 검증 및 타입 변환 유틸리티
 *
 * @module contracts/validation
 * @version 1.0.0
 */

import { z, ZodError, ZodSchema } from 'zod';
import {
  ErrorResponseSchema,
  TaskSchema,
  CreateTaskRequestSchema,
  UpdateTaskRequestSchema,
  DiscussionSchema,
  CreateDiscussionRequestSchema,
  PlanSchema,
  CreatePlanRequestSchema,
  HealthCheckResponseSchema,
  RateLimitStatusSchema,
  WebSocketMessageSchema,
} from './api-contracts';

// ============================================================================
// Validation Result Types
// ============================================================================

export interface ValidationSuccess<T> {
  success: true;
  data: T;
}

export interface ValidationError {
  success: false;
  errors: ValidationErrorDetail[];
}

export interface ValidationErrorDetail {
  path: string;
  message: string;
  code: string;
}

export type ValidationResult<T> = ValidationSuccess<T> | ValidationError;

// ============================================================================
// Core Validation Functions
// ============================================================================

/**
 * Zod 스키마로 데이터 검증
 */
export function validate<T>(schema: ZodSchema<T>, data: unknown): ValidationResult<T> {
  try {
    const result = schema.parse(data);
    return { success: true, data: result };
  } catch (error) {
    if (error instanceof ZodError) {
      return {
        success: false,
        errors: formatZodErrors(error),
      };
    }
    throw error;
  }
}

/**
 * 안전한 검증 (에러 시 null 반환)
 */
export function validateSafe<T>(schema: ZodSchema<T>, data: unknown): T | null {
  const result = validate(schema, data);
  return result.success ? result.data : null;
}

/**
 * 비동기 검증
 */
export async function validateAsync<T>(
  schema: ZodSchema<T>,
  data: unknown
): Promise<ValidationResult<T>> {
  try {
    const result = await schema.parseAsync(data);
    return { success: true, data: result };
  } catch (error) {
    if (error instanceof ZodError) {
      return {
        success: false,
        errors: formatZodErrors(error),
      };
    }
    throw error;
  }
}

/**
 * Zod 에러 포맷팅
 */
function formatZodErrors(error: ZodError): ValidationErrorDetail[] {
  return error.issues.map((err) => ({
    path: err.path.join('.'),
    message: err.message,
    code: err.code,
  }));
}

// ============================================================================
// Request Validators
// ============================================================================

/**
 * Task 생성 요청 검증
 */
export function validateCreateTaskRequest(data: unknown): ValidationResult<z.infer<typeof CreateTaskRequestSchema>> {
  return validate(CreateTaskRequestSchema, data);
}

/**
 * Task 수정 요청 검증
 */
export function validateUpdateTaskRequest(data: unknown): ValidationResult<z.infer<typeof UpdateTaskRequestSchema>> {
  return validate(UpdateTaskRequestSchema, data);
}

/**
 * Discussion 생성 요청 검증
 */
export function validateCreateDiscussionRequest(data: unknown): ValidationResult<z.infer<typeof CreateDiscussionRequestSchema>> {
  return validate(CreateDiscussionRequestSchema, data);
}

/**
 * Plan 생성 요청 검증
 */
export function validateCreatePlanRequest(data: unknown): ValidationResult<z.infer<typeof CreatePlanRequestSchema>> {
  return validate(CreatePlanRequestSchema, data);
}

// ============================================================================
// Response Validators
// ============================================================================

/**
 * Task 응답 검증
 */
export function validateTaskResponse(data: unknown): ValidationResult<z.infer<typeof TaskSchema>> {
  return validate(TaskSchema, data);
}

/**
 * Discussion 응답 검증
 */
export function validateDiscussionResponse(data: unknown): ValidationResult<z.infer<typeof DiscussionSchema>> {
  return validate(DiscussionSchema, data);
}

/**
 * Plan 응답 검증
 */
export function validatePlanResponse(data: unknown): ValidationResult<z.infer<typeof PlanSchema>> {
  return validate(PlanSchema, data);
}

/**
 * Health Check 응답 검증
 */
export function validateHealthCheckResponse(data: unknown): ValidationResult<z.infer<typeof HealthCheckResponseSchema>> {
  return validate(HealthCheckResponseSchema, data);
}

/**
 * Rate Limit 상태 검증
 */
export function validateRateLimitStatus(data: unknown): ValidationResult<z.infer<typeof RateLimitStatusSchema>> {
  return validate(RateLimitStatusSchema, data);
}

/**
 * Error 응답 검증
 */
export function validateErrorResponse(data: unknown): ValidationResult<z.infer<typeof ErrorResponseSchema>> {
  return validate(ErrorResponseSchema, data);
}

/**
 * WebSocket 메시지 검증
 */
export function validateWebSocketMessage(data: unknown): ValidationResult<z.infer<typeof WebSocketMessageSchema>> {
  return validate(WebSocketMessageSchema, data);
}

// ============================================================================
// Type Guards
// ============================================================================

/**
 * Task 타입 가드
 */
export function isTask(data: unknown): data is z.infer<typeof TaskSchema> {
  return validateSafe(TaskSchema, data) !== null;
}

/**
 * Discussion 타입 가드
 */
export function isDiscussion(data: unknown): data is z.infer<typeof DiscussionSchema> {
  return validateSafe(DiscussionSchema, data) !== null;
}

/**
 * Plan 타입 가드
 */
export function isPlan(data: unknown): data is z.infer<typeof PlanSchema> {
  return validateSafe(PlanSchema, data) !== null;
}

/**
 * WebSocket 메시지 타입 가드
 */
export function isWebSocketMessage(data: unknown): data is z.infer<typeof WebSocketMessageSchema> {
  return validateSafe(WebSocketMessageSchema, data) !== null;
}

// ============================================================================
// Transform Utilities
// ============================================================================

/**
 * API 응답을 안전하게 변환
 */
export function transformApiResponse<T, R>(
  data: unknown,
  inputSchema: ZodSchema<T>,
  transformer: (input: T) => R
): ValidationResult<R> {
  const validation = validate(inputSchema, data);

  if (!validation.success) {
    return validation;
  }

  try {
    const transformed = transformer(validation.data);
    return { success: true, data: transformed };
  } catch (error) {
    return {
      success: false,
      errors: [{
        path: '',
        message: error instanceof Error ? error.message : 'Transform failed',
        code: 'transform_error',
      }],
    };
  }
}

/**
 * 날짜 문자열을 Date 객체로 변환
 */
export function parseDateString(dateString: string): Date | null {
  const date = new Date(dateString);
  return isNaN(date.getTime()) ? null : date;
}

/**
 * 배열을 페이지네이션된 응답으로 변환
 */
export function paginateArray<T>(
  items: T[],
  page: number,
  limit: number
): {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
} {
  const start = (page - 1) * limit;
  const paginatedItems = items.slice(start, start + limit);

  return {
    items: paginatedItems,
    total: items.length,
    page,
    limit,
    totalPages: Math.ceil(items.length / limit),
  };
}

// ============================================================================
// Error Helpers
// ============================================================================

/**
 * ValidationError를 API ErrorResponse로 변환
 */
export function toApiError(errors: ValidationErrorDetail[]): z.infer<typeof ErrorResponseSchema> {
  return {
    error: 'Validation failed',
    code: 'VALIDATION_ERROR',
    details: { errors },
    timestamp: new Date().toISOString(),
  };
}

/**
 * 예외를 API ErrorResponse로 변환
 */
export function exceptionToApiError(error: unknown): z.infer<typeof ErrorResponseSchema> {
  const message = error instanceof Error ? error.message : 'Unknown error';
  const code = error instanceof Error && 'code' in error ? String(error.code) : 'INTERNAL_ERROR';

  return {
    error: message,
    code,
    timestamp: new Date().toISOString(),
  };
}
