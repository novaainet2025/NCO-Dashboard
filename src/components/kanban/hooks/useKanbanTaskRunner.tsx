import { useRef, useEffect, useCallback, useState } from 'react';
import { useKanbanStore } from './useKanbanStore';
import { useNCOTask } from '@/hooks/useNCOTask';
import { KanbanTask } from '../types';
import { eventBus } from '@/lib/workflow/event-bus';
import type { TaskCompletedPayload, TaskStatusChangedPayload } from '@/lib/workflow/types';
import type { AIProvider } from '@/types/ai-provider';
import { PROVIDER_FALLBACK_MAP } from '@/types/ai-provider';
import { parseAutoTaskCommands, canAutoGenerate } from '@/lib/kanban/auto-task-parser';
import { executeAutoTaskCommands } from '@/lib/kanban/auto-task-creator';
import { releaseExecutionLock, markRateLimited, selectBestAvailableAI } from '@/lib/kanban/task-safety';
import { heartbeatRegistry, classifyError, getRecoveryStrategy } from '@/lib/kanban/task-state-machine';
import { waitForExecutionSlot, releaseExecutionSlot } from '@/lib/kanban/execution-gate';
import { systemLogger } from '@/lib/logger';

const log = systemLogger.child('KanbanTaskRunner');

// Global set to track tasks currently being executed (prevents duplicate submissions)
const executingTasks = new Set<string>();

// Task execution timeout (2 minutes) - after this, task is considered failed
const TASK_EXECUTION_TIMEOUT_MS = 2 * 60 * 1000;

// Clear a task from executingTasks set (for retry scenarios)
export function clearExecutingTask(taskId: string): void {
  executingTasks.delete(taskId);
  log.debug('[KanbanTaskRunner] Cleared task from executing set:', taskId);
  heartbeatRegistry.unregister(taskId);
}

// Clear all executing tasks (for recovery scenarios)
export function clearAllExecutingTasks(): void {
  const count = executingTasks.size;
  executingTasks.clear();
  log.debug('[KanbanTaskRunner] Cleared all executing tasks:', count);
}

// NCO Gateway health check
async function isGatewayOnline(): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2000);
    const response = await fetch('http://localhost:6200/health', {
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    return response.ok;
  } catch {
    return false;
  }
}

// Local API fallback for task execution
async function executeViaLocalAPI(
  task: KanbanTask,
  aiOverride: AIProvider | undefined,
  onChunk: (chunk: string) => void,
  onComplete: (response: string) => void,
  onError: (error: string) => void
): Promise<void> {
  try {
    log.debug('[KanbanTaskRunner] Using local API fallback for task:', task.id);

    const response = await fetch('/api/chat/stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ai: aiOverride || (task.assignedTo as AIProvider) || 'gemini',
        message: task.prompt,
        workspace: task.workspace || 'NCO-Dashboard',
      }),
    });

    if (!response.ok) {
      throw new Error(`Local API error: ${response.status} ${response.statusText}`);
    }

    const reader = response.body?.getReader();
    if (!reader) {
      throw new Error('No response body');
    }

    const decoder = new TextDecoder();
    let fullResponse = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value, { stream: true });
      // Parse SSE events
      const lines = chunk.split('\n');
      for (const line of lines) {
        if (line.startsWith('data: ')) {
          try {
            const data = JSON.parse(line.slice(6));
            const content = data.content || data.chunk || '';
            if (content) {
              fullResponse += content;
              onChunk(content);
            }
          } catch {
            // Not JSON, might be raw text
            const text = line.slice(6);
            if (text && text !== '[DONE]') {
              fullResponse += text;
              onChunk(text);
            }
          }
        }
      }
    }

    onComplete(fullResponse);
  } catch (error) {
    onError(error instanceof Error ? error.message : 'Local API execution failed');
  }
}

export interface TaskToRun extends KanbanTask {
  executionKey: string; // Unique key for React reconciliation
}

export function useKanbanTaskRunner(): TaskToRun[] {
  const { tasks } = useKanbanStore();

  const inProgressTasks = tasks.filter((t) => t.status === 'in_progress');

  // Debug: Log why tasks are being filtered out
  const filteredOut = inProgressTasks.filter(
    (t) => t.result || t.error || t.metadata?._needsReview
  );
  if (filteredOut.length > 0) {
    log.debug('[KanbanTaskRunner] Filtered out tasks:', filteredOut.map(t => ({
      id: t.id.slice(0, 8),
      hasResult: !!t.result,
      hasError: !!t.error,
      needsReview: !!t.metadata?._needsReview,
      autoAttempted: !!t.metadata?._autoExecuteAttempted,
    })));
  }

  const tasksToRun = inProgressTasks.filter(
    (t) => !t.result && !t.error && !t.metadata?._needsReview
  );

  // Log tasks that are ready to run
  if (tasksToRun.length > 0) {
    log.debug('[KanbanTaskRunner] Tasks ready to run:', tasksToRun.length, tasksToRun.map(t => ({
      id: t.id.slice(0, 8),
      title: t.title?.slice(0, 30),
      retryCount: (t.metadata as any)?._retryCount || 0,
    })));
  }

  // Generate unique execution key for each task based on retry count
  // This ensures React creates a new component instance for each execution attempt
  return tasksToRun.map((t) => ({
    ...t,
    executionKey: `${t.id}_${(t.metadata as any)?._retryCount || 0}_${(t.metadata as any)?._executionStartedAt || 'init'}`,
  }));
}

export function KanbanTaskRunner({ task }: { task: KanbanTask }) {
  const { updateTask } = useKanbanStore();
  const hasStartedRef = useRef(false);
  const resultRef = useRef('');
  const lastUpdateRef = useRef(0);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [useLocalAPI, setUseLocalAPI] = useState(false);

  // Cleanup on unmount - remove from executing set to allow retry
  useEffect(() => {
    return () => {
      // Clear timeout if component unmounts
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      
      heartbeatRegistry.unregister(task.id);
      releaseExecutionSlot(task.id, task.assignedTo as AIProvider);
    };
  }, [task.id, task.assignedTo]);

  // Helper to extract metadata fields
  const getMetadataField = (field: string): string | undefined => {
    if (typeof task.metadata === 'object' && task.metadata !== null) {
      return (task.metadata as Record<string, unknown>)[field] as string | undefined;
    }
    return undefined;
  };

  // Completion handler (shared between NCO and local API)
  const handleComplete = useCallback(async (finalResult: string) => {
    // Clear execution timeout
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }

    // Remove from executing set to allow future re-runs
    executingTasks.delete(task.id);
    
    heartbeatRegistry.unregister(task.id);
    releaseExecutionSlot(task.id, task.assignedTo as AIProvider);

    // Release safety lock
    releaseExecutionLock(task.id);

    // 🔴 AI Live Status Update: Task End (success)
    const provider = task.assignedTo || 'claude-code';
    try {
      await fetch('/api/ai-live-status/task-end', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider, taskId: task.id }),
      });
      log.debug('[KanbanTaskRunner] AI status updated: task-end (success) for', provider);
    } catch (e) {
      log.warn('[KanbanTaskRunner] Failed to update AI status:', e);
    }

    // 🤖 Auto-Task Generation: Parse AI response for creation commands
    let resultToStore = finalResult;
    const taskMetadata = typeof task.metadata === 'object' ? task.metadata as Record<string, unknown> : {};

    const verificationCommand = taskMetadata.verificationCommand as string | undefined;
    const isVerificationPhase = taskMetadata._phase === 'verification';
    
    if (verificationCommand && !isVerificationPhase) {
      log.debug('[KanbanTaskRunner] Transitioning to Verification Phase for task:', task.id);
      
      const updatedMetadata = {
        ...taskMetadata,
        _phase: 'verification',
        _workResult: finalResult,
        _workCompletedAt: new Date().toISOString(),
        _streamingStats: {
          chunkCount: 0,
          responseLength: 0,
          elapsedSeconds: 0,
          startedAt: new Date().toISOString(),
          lastChunkAt: new Date().toISOString(),
        }
      };

      updateTask(task.id, {
        result: '', 
        progress: 10,
        metadata: updatedMetadata
      });

      clearExecutingTask(task.id);
      
      return; 
    }

    if (isVerificationPhase) {
      log.debug('[KanbanTaskRunner] Verification Phase Complete');
      
      const workResult = taskMetadata._workResult as string || '';
      resultToStore = `## 🏗️ Implementation\n\n${workResult}\n\n---\n\n## 🛡️ Verification\n\n${finalResult}`;
      
      const isVerified = finalResult.toLowerCase().includes('pass') || 
                         finalResult.toLowerCase().includes('success') ||
                         finalResult.toLowerCase().includes('verified');
                         
      if (!isVerified) {
        log.warn('[KanbanTaskRunner] Verification potentially failed');
        if (finalResult.toLowerCase().includes('fail')) {
           await handleError(`Verification Failed: ${finalResult.slice(0, 100)}...`);
           return;
        }
      }
    }

    if (canAutoGenerate(taskMetadata)) {
      const parseResult = parseAutoTaskCommands(finalResult);

      if (parseResult.hasAutoTasks) {
        log.debug('[KanbanTaskRunner] Auto-task commands detected:', parseResult.commands.length);

        // Execute auto-task creation
        const creationResults = await executeAutoTaskCommands(parseResult.commands, {
          workspace: task.workspace || 'NCO-Dashboard',
          sourceTaskId: task.id,
          sourceTaskTitle: task.title,
          sourceMetadata: taskMetadata,
          requireConfirmation: false, // Set true to require manual start
          onTaskCreated: (taskId, type) => {
            log.debug(`[KanbanTaskRunner] Auto-created ${type}: ${taskId}`);
          },
          onError: (error) => {
            log.error('[KanbanTaskRunner] Auto-task creation error:', error);
          },
        });

        // Store cleaned response (without command blocks)
        resultToStore = parseResult.cleanedResponse;

        // Add creation summary to result
        const successCount = creationResults.filter(r => r.success).length;
        if (successCount > 0) {
          resultToStore += `\n\n---\n🤖 자동 생성됨: ${successCount}개 항목 (Discussion/Plan/Kanban)`;
        }
      }
    }

    updateTask(task.id, {
      status: 'completed',
      result: resultToStore,
      progress: 100,
    });

    // Update server
    await fetch(`/api/tasks/${task.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: 'completed',
        result: resultToStore,
        progress: 100
      }),
    }).catch(e => systemLogger.error('Task update failed', e));

    // Emit TASK_COMPLETED event for workflow sync
    const planId = getMetadataField('planId');
    const sourceDiscussionId = getMetadataField('sourceDiscussionId');

    await eventBus.emit<TaskCompletedPayload>('TASK_COMPLETED', {
      taskId: task.id,
      result: resultToStore,
      completedBy: task.assignedTo || 'system',
      sourceDiscussionId,
    }, {
      workspaceId: task.workspace || 'NCO-Dashboard',
      planId,
      sessionId: sourceDiscussionId,
      taskId: task.id,
    });
  }, [task.id, task.workspace, task.assignedTo, task.title, task.metadata, updateTask]);

  // Final error handler: mark task as blocked and emit workflow events
  const handleError = useCallback(
    async (errorMessage: string) => {
      // Clear execution timeout
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }

      // Remove from executing set to allow retry
      executingTasks.delete(task.id);
      
      heartbeatRegistry.unregister(task.id);
      releaseExecutionSlot(task.id, task.assignedTo as AIProvider);

      // Release safety lock
      releaseExecutionLock(task.id);

      const classified = classifyError(errorMessage);
      log.debug(`[KanbanTaskRunner] Error classified as ${classified.category} (retry: ${classified.shouldRetry})`);

      const retryCount = ((task.metadata as any)?._retryCount || 0) + 1;
      const shouldRetry = classified.shouldRetry && retryCount <= classified.maxRetries;

      if (shouldRetry) {
        const delay = classified.retryDelay || 1000;
        log.debug(`[KanbanTaskRunner] Auto-retrying task ${task.id} in ${delay}ms (Attempt ${retryCount}/${classified.maxRetries})`);
        
        updateTask(task.id, {
          error: undefined,
          metadata: {
            ...task.metadata,
            _autoExecuteAttempted: false,
            _retryCount: retryCount,
            _lastError: errorMessage,
            _retryScheduledAt: new Date(Date.now() + delay).toISOString()
          }
        });

        setTimeout(() => {
           clearExecutingTask(task.id);
        }, delay);
        
        return;
      }

      const needsReview = classified.requiresUserAction || retryCount > classified.maxRetries;

      updateTask(task.id, {
        status: 'blocked',
        error: errorMessage,
        metadata: {
          ...task.metadata,
          _autoExecuteAttempted: false,
          _errorAt: new Date().toISOString(),
          _errorCategory: classified.category,
          _needsReview: needsReview,
          _retryCount: retryCount,
        },
      });

      await fetch(`/api/tasks/${task.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          status: 'blocked', 
          error: errorMessage,
          metadata: {
            _errorCategory: classified.category,
            _needsReview: needsReview
          }
        }),
      }).catch(e => systemLogger.error('Task update failed', e));

      // Emit TASK_STATUS_CHANGED event for workflow sync
      const planId = getMetadataField('planId');
      const sourceDiscussionId = getMetadataField('sourceDiscussionId');

      await eventBus.emit<TaskStatusChangedPayload>(
        'TASK_STATUS_CHANGED',
        {
          taskId: task.id,
          previousStatus: 'in_progress',
          newStatus: 'blocked',
          reason: errorMessage,
          updatedBy: 'system',
        },
        {
          workspaceId: task.workspace || 'NCO-Dashboard',
          planId,
          sessionId: sourceDiscussionId,
          taskId: task.id,
        }
      );
    },
    [task.id, task.workspace, task.metadata, updateTask]
  );

  // Track chunk count for progress calculation
  const chunkCountRef = useRef(0);
  const startTimeRef = useRef<number>(Date.now());

  // Chunk handler (shared) - calculates real progress based on response
  const handleChunk = useCallback((chunk: string) => {
    resultRef.current += chunk;
    chunkCountRef.current += 1;
    
    // Heartbeat pulse
    heartbeatRegistry.pulse(task.id);

    // Throttle updates to avoid freezing the UI (update every 300ms)
    const now = Date.now();
    if (now - lastUpdateRef.current > 300) {
      const responseLength = resultRef.current.length;
      const chunkCount = chunkCountRef.current;
      const elapsedSec = Math.round((now - startTimeRef.current) / 1000);

      // Calculate progress based on response length (estimated max ~4000 chars)
      // Progress: 15% base + up to 80% based on length (capped at 95% until complete)
      const lengthProgress = Math.min(responseLength / 4000, 1) * 80;
      const calculatedProgress = Math.min(15 + lengthProgress, 95);

      updateTask(task.id, {
        result: resultRef.current,
        progress: Math.round(calculatedProgress),
        metadata: {
          ...task.metadata,
          _streamingStats: {
            chunkCount,
            responseLength,
            elapsedSeconds: elapsedSec,
            lastChunkAt: new Date().toISOString(),
          },
        },
      });
      lastUpdateRef.current = now;
    }
  }, [task.id, task.metadata, updateTask]);

  const { submitTask } = useNCOTask(task.assignedTo || 'claude-code', {
    taskId: task.id,
    enableWebSocket: true,
    onChunk: handleChunk,
    onComplete: async (result) => {
      let responseText = '';
      if (typeof result.result === 'object' && result.result && 'response' in result.result) {
        responseText = result.result.response || '';
      } else if (result.response) {
        responseText = result.response;
      }
      const finalResult = responseText || resultRef.current;
      await handleComplete(finalResult);
    },
    onError: async (error) => {
      const primaryProvider = (task.assignedTo as AIProvider) || 'claude-code';
      const fallbackProvider = PROVIDER_FALLBACK_MAP[primaryProvider];

      // If we have a configured fallback (ex: codex -> opencode), try once via local API
      if (fallbackProvider) {
        log.warn(
          '[KanbanTaskRunner] Primary AI failed, delegating to fallback provider:',
          primaryProvider,
          '->',
          fallbackProvider
        );

        try {
          await executeViaLocalAPI(
            task,
            fallbackProvider,
            handleChunk,
            handleComplete,
            async (fallbackError) => {
              // Fallback also failed – mark as blocked with combined error message
              const combinedMessage = [
                error.message || 'Primary AI execution failed',
                `Fallback ${fallbackProvider} failed: ${fallbackError}`,
              ].join(' | ');
              await handleError(combinedMessage);
            }
          );
          return;
        } catch (fallbackException) {
          const message =
            fallbackException instanceof Error
              ? fallbackException.message
              : 'Fallback execution threw unexpectedly';
          await handleError(
            `${error.message || 'Primary AI execution failed'} | Fallback ${fallbackProvider} threw: ${message}`
          );
          return;
        }
      }

      // No fallback configured – mark as blocked normally
      await handleError(error.message || 'Task execution failed');
    },
  });

  // Auto-submit task when component mounts
  useEffect(() => {
    log.debug('[KanbanTaskRunner] useEffect triggered for task:', task.id.slice(0, 8), {
      _autoExecuteAttempted: task.metadata?._autoExecuteAttempted,
      _retryCount: (task.metadata as any)?._retryCount,
      hasPrompt: !!task.prompt,
      hasStarted: hasStartedRef.current,
      inExecutingSet: executingTasks.has(task.id),
    });

    // 이미 자동 실행 시도된 태스크는 재실행하지 않음 (WebSocket 구독만 유지)
    if (task.metadata?._autoExecuteAttempted) {
      log.debug('[KanbanTaskRunner] Skipping - already attempted:', task.id.slice(0, 8));
      return;
    }

    // Check global set to prevent duplicate execution from multiple mounts
    if (executingTasks.has(task.id)) {
      log.debug('[KanbanTaskRunner] Task already executing (global check):', task.id);
      return;
    }

    if (!hasStartedRef.current && task.prompt) {
      hasStartedRef.current = true;
      executingTasks.add(task.id);

      const provider = (task.assignedTo as AIProvider) || 'claude-code';

      waitForExecutionSlot(task.id, provider).then(async () => {
        if (!executingTasks.has(task.id)) return;

        heartbeatRegistry.register(task.id);

        let taskPrompt = task.prompt || '';
        
        const taskMetadata = typeof task.metadata === 'object' ? task.metadata as Record<string, unknown> : {};
        if (taskMetadata._phase === 'verification') {
          const verificationCommand = taskMetadata.verificationCommand as string;
          const workResult = taskMetadata._workResult as string;
          
          taskPrompt = `
You are now in the VERIFICATION PHASE.
The following work has been completed:

---
${workResult.slice(0, 2000)}... (truncated)
---

YOUR TASK:
1. Verify the work by running this command: \`${verificationCommand}\`
2. Analyze the output.
3. If it fails, explain why.
4. If it passes, confirm success.

Return a report starting with "VERIFICATION PASSED" or "VERIFICATION FAILED".
`;
          log.debug('[KanbanTaskRunner] Using Verification Prompt for task:', task.id);
        }

        const startTime = new Date().toISOString();
        updateTask(task.id, {
          progress: 10,
          metadata: {
            ...task.metadata,
            _autoExecuteAttempted: true,
            _executionStartedAt: startTime,
            _streamingStats: {
              chunkCount: 0,
              responseLength: 0,
              elapsedSeconds: 0,
              startedAt: startTime,
              lastChunkAt: startTime, 
            },
          }
        });

        timeoutRef.current = setTimeout(() => {
          if (executingTasks.has(task.id)) {
            log.warn('[KanbanTaskRunner] Task execution timeout:', task.id);
            executingTasks.delete(task.id);
            heartbeatRegistry.unregister(task.id);
            releaseExecutionSlot(task.id, provider);
            releaseExecutionLock(task.id); 
            const partialResult = resultRef.current;
            
            updateTask(task.id, {
              status: 'blocked',
              error: 'Task execution timeout (2 minutes). Try again or use a different AI.',
              result: partialResult || undefined,
              metadata: {
                ...task.metadata,
                _timeoutAt: new Date().toISOString(),
                _autoExecuteAttempted: false, 
                _needsReview: true, 
              },
            });
          }
        }, TASK_EXECUTION_TIMEOUT_MS);

        const gatewayOnline = await isGatewayOnline();

        try {
          await fetch('/api/ai-live-status/task-start', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              provider,
              taskId: task.id,
              prompt: taskPrompt.substring(0, 100),
            }),
          });
          log.debug('[KanbanTaskRunner] AI status updated: task-start for', provider);
        } catch (e) {
          log.warn('[KanbanTaskRunner] Failed to update AI status:', e);
        }

        if (gatewayOnline) {
          log.debug('[KanbanTaskRunner] Gateway online, using NCO API for task:', task.id);
          submitTask({
            prompt: taskPrompt,
            task_name: task.title,
            timeout: 120000,
            metadata: {
              source: 'kanban',
              taskId: task.id,
              workspaceId: task.workspace || 'NCO-Dashboard',
              workspace: task.workspace,
            }
          }).catch((err) => {
            log.debug('[KanbanTaskRunner] NCO API failed, trying local API fallback:', err.message);
            setUseLocalAPI(true);
            executeViaLocalAPI(task, task.assignedTo as AIProvider, handleChunk, handleComplete, handleError);
          });
        } else {
          log.debug('[KanbanTaskRunner] Gateway offline, using local API for task:', task.id);
          setUseLocalAPI(true);
          executeViaLocalAPI(task, task.assignedTo as AIProvider, handleChunk, handleComplete, handleError);
        }
      });
    }
  }, [task.id, task.prompt, task.title, task.workspace, task.metadata, task.assignedTo, submitTask, updateTask, handleChunk, handleComplete, handleError]);

  return null;
}
