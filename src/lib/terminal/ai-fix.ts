/**
import { Code, Map, Send } from 'lucide-react';

 * AI-Powered Fix Generation via NCO
 * Sends error context to AI and parses fix suggestions
 */

import { ncoClient, type AIProvider, type TaskInput } from '../nco-client';
import type { ErrorContext, FixSuggestion, Fix, FixStep } from './fix-generator';

export interface AIFixRequest {
  errorContext: ErrorContext;
  maxSuggestions?: number;
  ai?: AIProvider;
  timeout?: number;
}

export interface AIFixResponse {
  suggestions: FixSuggestion[];
  explanation?: string;
  estimatedTime?: number;
  metadata?: Record<string, unknown>;
}

export interface AIFixResult {
  success: boolean;
  response?: AIFixResponse;
  error?: string;
  taskId?: string;
  executionTime?: number;
}

/**
 * Request AI-powered fix suggestions from NCO
 */
export async function requestAIFix(request: AIFixRequest): Promise<AIFixResult> {
  const startTime = Date.now();

  try {
    // Build AI prompt
    const prompt = buildFixPrompt(request.errorContext, request.maxSuggestions);

    // Submit task to NCO
    const taskInput: TaskInput = {
      ai: request.ai || 'gemini',
      prompt,
      timeout: request.timeout || 30000,
      task_name: `AI Fix: ${request.errorContext.message.substring(0, 40)}`,
      metadata: {
        source: 'Terminal AI Fix',
        type: 'fix-suggestion',
        errorMessage: request.errorContext.message,
        filePath: request.errorContext.filePath,
        line: request.errorContext.line,
        timestamp: Date.now(),
      },
    };

    const submitResponse = await ncoClient.submitTask(taskInput);

    // Wait for completion
    const result = await ncoClient.waitForTask(submitResponse.taskId, taskInput.ai, {
      pollInterval: 500,
      maxWaitTime: request.timeout || 30000,
    });

    if (result.status === 'failed') {
      return {
        success: false,
        error: result.error || 'AI task failed',
        taskId: submitResponse.taskId,
        executionTime: Date.now() - startTime,
      };
    }

    // Parse AI response
    const aiResponse = parseAIResponse(result.response || '');

    return {
      success: true,
      response: aiResponse,
      taskId: submitResponse.taskId,
      executionTime: Date.now() - startTime,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      executionTime: Date.now() - startTime,
    };
  }
}

/**
 * Build prompt for AI to generate fix suggestions
 */
function buildFixPrompt(context: ErrorContext, maxSuggestions: number = 3): string {
  const parts: string[] = [
    'You are an expert developer assistant. Analyze the following error and provide fix suggestions.',
    '',
    '# Error Details',
    `Message: ${context.message}`,
  ];

  if (context.filePath) {
    parts.push(`File: ${context.filePath}`);
  }

  if (context.line !== undefined) {
    parts.push(`Line: ${context.line}`);
  }

  if (context.column !== undefined) {
    parts.push(`Column: ${context.column}`);
  }

  if (context.code) {
    parts.push('', '# Code Context', '```', context.code, '```');
  }

  if (context.stderr) {
    parts.push('', '# stderr', '```', context.stderr, '```');
  }

  if (context.stdout) {
    parts.push('', '# stdout', '```', context.stdout, '```');
  }

  if (context.stack) {
    parts.push('', '# Stack Trace', '```', context.stack, '```');
  }

  parts.push(
    '',
    '# Instructions',
    `Provide up to ${maxSuggestions} fix suggestions in JSON format.`,
    'Each suggestion should include:',
    '- id: unique identifier',
    '- type: error type (missing-import, type-error, etc.)',
    '- title: short title',
    '- description: detailed explanation',
    '- confidence: 0-100 score',
    '- fix: { type, steps[] }',
    '',
    'Example format:',
    '```json',
    '{',
    '  "suggestions": [',
    '    {',
    '      "id": "fix-1",',
    '      "type": "missing-import",',
    '      "title": "Install missing module",',
    '      "description": "Install the required module using npm",',
    '      "confidence": 90,',
    '      "fix": {',
    '        "type": "command",',
    '        "steps": [',
    '          {',
    '            "action": "run-command",',
    '            "command": "npm install module-name",',
    '            "description": "Install module"',
    '          }',
    '        ]',
    '      }',
    '    }',
    '  ],',
    '  "explanation": "Brief explanation of the error and fixes"',
    '}',
    '```',
    '',
    'Respond ONLY with valid JSON. No additional text.'
  );

  return parts.join('\n');
}

/**
 * Parse AI response into structured fix suggestions
 */
function parseAIResponse(response: string): AIFixResponse {
  try {
    // Extract JSON from markdown code blocks if present
    const jsonMatch = response.match(/```(?:json)?\s*(\{[\s\S]*?\})\s*```/);
    const jsonStr = jsonMatch ? jsonMatch[1] : response;

    // Parse JSON
    const parsed = JSON.parse(jsonStr.trim());

    // Validate structure
    if (!parsed.suggestions || !Array.isArray(parsed.suggestions)) {
      throw new Error('Invalid response: missing suggestions array');
    }

    // Normalize suggestions
    const suggestions: FixSuggestion[] = parsed.suggestions.map(
      (s: any, index: number): FixSuggestion => ({
        id: s.id || `ai-fix-${Date.now()}-${index}`,
        type: s.type || 'unknown',
        title: s.title || 'AI-generated fix',
        description: s.description || '',
        confidence: validateConfidence(s.confidence),
        fix: normalizeFix(s.fix),
        metadata: {
          ...s.metadata,
          source: 'ai',
        },
      })
    );

    return {
      suggestions,
      explanation: parsed.explanation,
      estimatedTime: parsed.estimatedTime,
      metadata: parsed.metadata,
    };
  } catch (error) {
    // Fallback: try to extract useful information from free-form text
    // [REMOVED] console.warn('[AIFix] Failed to parse JSON response, using fallback:', error);
    return parseFallbackResponse(response);
  }
}

/**
 * Fallback parser for non-JSON AI responses
 */
function parseFallbackResponse(response: string): AIFixResponse {
  const suggestions: FixSuggestion[] = [];

  // Try to extract commands
  const commandMatches = response.matchAll(/(?:run|execute|install):\s*`([^`]+)`/gi);
  for (const match of commandMatches) {
    const command = match[1];
    suggestions.push({
      id: `fallback-${Date.now()}-${suggestions.length}`,
      type: 'unknown',
      title: `Run: ${command}`,
      description: `Execute command: ${command}`,
      confidence: 60,
      fix: {
        type: 'command',
        steps: [
          {
            action: 'run-command',
            command,
            description: `Run ${command}`,
          },
        ],
      },
      metadata: { source: 'ai-fallback' },
    });
  }

  // If no suggestions found, create a generic one
  if (suggestions.length === 0) {
    suggestions.push({
      id: `fallback-${Date.now()}`,
      type: 'unknown',
      title: 'AI Analysis',
      description: response.slice(0, 500),
      confidence: 40,
      fix: {
        type: 'file-edit',
        steps: [
          {
            action: 'replace',
            description: 'Review AI suggestions manually',
          },
        ],
      },
      metadata: { source: 'ai-fallback' },
    });
  }

  return {
    suggestions,
    explanation: response,
  };
}

/**
 * Normalize fix object from AI response
 */
function normalizeFix(fix: any): Fix {
  if (!fix || !fix.steps) {
    return {
      type: 'file-edit',
      steps: [],
    };
  }

  const steps: FixStep[] = (fix.steps || []).map((step: any): FixStep => ({
    action: step.action || 'replace',
    filePath: step.filePath,
    line: step.line,
    column: step.column,
    oldText: step.oldText,
    newText: step.newText,
    command: step.command,
    description: step.description || 'AI-generated fix step',
  }));

  return {
    type: fix.type || 'file-edit',
    steps,
  };
}

/**
 * Validate and normalize confidence score
 */
function validateConfidence(confidence: any): number {
  const num = Number(confidence);
  if (isNaN(num)) return 50;
  return Math.min(100, Math.max(0, Math.round(num)));
}

/**
 * Validate AI-generated fix suggestions
 */
export function validateAIFixSuggestions(suggestions: FixSuggestion[]): {
  valid: FixSuggestion[];
  invalid: Array<{ suggestion: FixSuggestion; errors: string[] }>;
} {
  const valid: FixSuggestion[] = [];
  const invalid: Array<{ suggestion: FixSuggestion; errors: string[] }> = [];

  for (const suggestion of suggestions) {
    const errors: string[] = [];

    if (!suggestion.id) {
      errors.push('Missing ID');
    }

    if (!suggestion.title) {
      errors.push('Missing title');
    }

    if (suggestion.confidence < 0 || suggestion.confidence > 100) {
      errors.push('Invalid confidence score');
    }

    if (!suggestion.fix || !suggestion.fix.steps || suggestion.fix.steps.length === 0) {
      errors.push('Missing fix steps');
    }

    if (errors.length > 0) {
      invalid.push({ suggestion, errors });
    } else {
      valid.push(suggestion);
    }
  }

  return { valid, invalid };
}

/**
 * Send error context to AI and get streaming response
 */
export async function* streamAIFix(request: AIFixRequest): AsyncGenerator<string, void, unknown> {
  const prompt = buildFixPrompt(request.errorContext, request.maxSuggestions);

  // Note: Streaming support depends on NCO backend capabilities
  // For now, we'll yield the final response
  const result = await requestAIFix(request);

  if (result.success && result.response) {
    yield JSON.stringify(result.response, null, 2);
  } else {
    yield JSON.stringify({ error: result.error }, null, 2);
  }
}

/**
 * Batch process multiple errors with AI
 */
export async function requestBatchAIFix(
  contexts: ErrorContext[],
  options?: {
    ai?: AIProvider;
    timeout?: number;
    maxConcurrent?: number;
  }
): Promise<Map<string, AIFixResult>> {
  const results = new Map<string, AIFixResult>();
  const maxConcurrent = options?.maxConcurrent || 3;

  // Process in batches
  for (let i = 0; i < contexts.length; i += maxConcurrent) {
    const batch = contexts.slice(i, i + maxConcurrent);
    const promises = batch.map((context, index) =>
      requestAIFix({
        errorContext: context,
        ai: options?.ai,
        timeout: options?.timeout,
      }).then((result) => {
        const key = `error-${i + index}`;
        results.set(key, result);
      })
    );

    await Promise.allSettled(promises);
  }

  return results;
}

/**
 * Get AI fix with retry logic
 */
export async function requestAIFixWithRetry(
  request: AIFixRequest,
  maxRetries: number = 3
): Promise<AIFixResult> {
  let lastError: string | undefined;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    const result = await requestAIFix(request);

    if (result.success) {
      return result;
    }

    lastError = result.error;

    if (attempt < maxRetries) {
      // Wait before retry with exponential backoff
      await new Promise((resolve) => setTimeout(resolve, 1000 * Math.pow(2, attempt - 1)));
    }
  }

  return {
    success: false,
    error: `Failed after ${maxRetries} retries. Last error: ${lastError}`,
  };
}
