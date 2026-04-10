/**
 * React Hook for NCO Task Management
 *
 * Rate Limit 감지 및 처리 통합
 * Tool Auto-Trigger 기능 통합
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { ncoClient, ncoWebSocket } from '../lib/nco-client';
import type { AIProvider, TaskInput, TaskResult } from '../lib/nco-client';
import { getRateLimitManager } from '../../.nco-workspace/plugins/rate-limits/lib/rate-limit-manager';
import { issueLogger } from '../lib/issue-logger';
import { parseRateLimitError } from '../lib/rate-limit-parser';
import { rateLimitChecker } from '../lib/rate-limit-checker';
import { getToolAutoTrigger, type ToolMatch } from '../lib/tool-auto-trigger';

/**
 * Extended TaskResult with nested result structure
 * API returns: {status, result: {response}} for some cases
 * Note: Using type instead of interface to avoid extends conflict
 */
type ExtendedTaskResult = Omit<TaskResult, 'result'> & {
  result?: {
    response?: string;
  } | TaskResult['result'];
};

/**
 * Task metadata with proper typing
 */
interface TaskMetadata {
  source?: string;
  [key: string]: unknown;
}

export interface UseNCOTaskOptions {
  taskId?: string;
  enableWebSocket?: boolean;
  pollInterval?: number;
  onProgress?: (result: TaskResult) => void;
  onComplete?: (result: TaskResult) => void;
  onError?: (error: Error) => void;
  onChunk?: (chunk: string) => void;
  /** 도구 자동 트리거 활성화 (기본값: true) */
  autoTriggerTools?: boolean;
  /** 필요 시 도구 자동 설치 (기본값: true) */
  autoInstallTools?: boolean;
  /** 도구 감지 콜백 */
  onToolsDetected?: (tools: ToolMatch[]) => void;
}

export interface UseNCOTaskReturn {
  submitTask: (input: Omit<TaskInput, 'ai'>, ai?: AIProvider) => Promise<void>;
  result: TaskResult | null;
  isLoading: boolean;
  error: Error | null;
  progress: number;
  chunks: string[];
  response: string;
  cancel: () => Promise<void>;
  /** 감지된 도구 목록 */
  detectedTools: ToolMatch[];
  /** 설치된 도구 목록 */
  installedTools: string[];
}

export function useNCOTask(
  defaultAI: AIProvider,
  options: UseNCOTaskOptions = {}
): UseNCOTaskReturn {
  const [result, setResult] = useState<TaskResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [progress, setProgress] = useState(0);
  const [chunks, setChunks] = useState<string[]>([]);
  const [response, setResponse] = useState('');
  const [detectedTools, setDetectedTools] = useState<ToolMatch[]>([]);
  const [installedTools, setInstalledTools] = useState<string[]>([]);

  const currentTaskIdRef = useRef<string | null>(options.taskId || null);
  const currentAIRef = useRef<AIProvider>(defaultAI);
  const wsConnectedRef = useRef(false);
  const hasReceivedWsProgressRef = useRef(false);
  const isLoadingRef = useRef(false);
  const toolTrigger = getToolAutoTrigger();

  useEffect(() => {
    if (options.taskId) {
      currentTaskIdRef.current = options.taskId;
    }
  }, [options.taskId]);

  // WebSocket connection
  useEffect(() => {
    if (options.enableWebSocket && !wsConnectedRef.current) {
      ncoWebSocket.connect();
      wsConnectedRef.current = true;

      // Subscribe when connection is actually established
      const unsubConnect = ncoWebSocket.on('connected', () => {
        if (options.taskId) {
          ncoWebSocket.subscribeToTask(options.taskId, defaultAI);
        }
      });

      // If already connected, subscribe immediately
      if (ncoWebSocket.isConnected() && options.taskId) {
        ncoWebSocket.subscribeToTask(options.taskId, defaultAI);
      }

      return () => {
        unsubConnect();
        if (currentTaskIdRef.current) {
          ncoWebSocket.unsubscribeFromTask(currentTaskIdRef.current);
        }
      };
    }
  }, [options.enableWebSocket, options.taskId, defaultAI]);

  // WebSocket event handlers
  useEffect(() => {
    if (!options.enableWebSocket) return;

    const unsubscribers = [
      ncoWebSocket.on('task_progress', (event) => {
        if (event.taskId === currentTaskIdRef.current && event.progress !== undefined) {
          hasReceivedWsProgressRef.current = true;
          setProgress(event.progress);
          if (options.onProgress && event.result) {
            options.onProgress(event.result);
          }
        }
      }),

      ncoWebSocket.on('task_chunk', (event) => {
        if (event.taskId === currentTaskIdRef.current && event.chunk) {
          setChunks(prev => [...prev, event.chunk!]);
          setResponse(prev => prev + event.chunk);
          if (options.onChunk) {
            options.onChunk(event.chunk);
          }
        }
      }),

      ncoWebSocket.on('task_complete', (event) => {
        if (event.taskId === currentTaskIdRef.current && event.result) {
          hasReceivedWsProgressRef.current = true;
          setResult(event.result);
          // Extract response text from result - handle both nested and flat structures
          const extendedResult = event.result as ExtendedTaskResult;
          const responseText = extendedResult.result?.response || event.result.response || '';
          setResponse(responseText);
          setIsLoading(false);
          isLoadingRef.current = false;
          setProgress(100);
          if (options.onComplete) {
            options.onComplete(event.result);
          }
        }
      }),

      ncoWebSocket.on('task_failed', (event) => {
        if (event.taskId === currentTaskIdRef.current) {
          const err = new Error(event.error || 'Task failed');
          setError(err);
          setIsLoading(false);

          // WebSocket을 통한 실패도 자동 이슈 로깅
          issueLogger.logTaskFailure(
            `WebSocket Task ${event.taskId?.substring(0, 8) || 'Unknown'}`,
            event.error || 'Task failed via WebSocket',
            {
              ai: currentAIRef.current,
              source: 'WebSocket',
              taskId: event.taskId,
            }
          );

          if (options.onError) {
            options.onError(err);
          }
        }
      }),
    ];

    return () => {
      unsubscribers.forEach(unsub => unsub());
    };
  }, [options.enableWebSocket, options.onProgress, options.onComplete, options.onError, options.onChunk]);

  const submitTask = useCallback(
    async (input: Omit<TaskInput, 'ai'>, ai: AIProvider = defaultAI) => {
      // 중앙화된 Rate Limit 체크 (모든 소스 통합)
      if (!rateLimitChecker.isAvailable(ai)) {
        const info = rateLimitChecker.getInfo(ai);
        const err = new Error(
          `${ai} is rate limited. ${info.reason || 'Rate limited'} (retry in ${info.retryAfterFormatted})`
        );
        setError(err);
        if (options.onError) {
          options.onError(err);
        }
        return;
      }

      try {
        setIsLoading(true);
        isLoadingRef.current = true;
        hasReceivedWsProgressRef.current = false;
        setError(null);
        setProgress(0);
        setChunks([]);
        setResponse('');
        setResult(null);
        setDetectedTools([]);
        setInstalledTools([]);
        currentAIRef.current = ai;

        // Tool Auto-Trigger: 필요한 도구 감지 및 자동 설치
        if (options.autoTriggerTools !== false && input.prompt) {
          // [REMOVED] console.log(`[useNCOTask] Detecting required tools for ${ai}...`);
          const toolPreparation = await toolTrigger.prepareToolsForTask(input.prompt, ai);

          setDetectedTools(toolPreparation.detectedTools);
          setInstalledTools(toolPreparation.installedTools);

          // 콜백 호출
          if (options.onToolsDetected && toolPreparation.detectedTools.length > 0) {
            options.onToolsDetected(toolPreparation.detectedTools);
          }

          // 도구 정보를 메타데이터에 추가
          if (toolPreparation.detectedTools.length > 0) {
            input = {
              ...input,
              metadata: {
                ...input.metadata,
                detectedTools: toolPreparation.detectedTools.map(t => `${t.type}:${t.name}`),
                toolsEnabled: toolPreparation.enabledTools,
                toolsInstalled: toolPreparation.installedTools,
              },
            };
            // [REMOVED] console.log(`[useNCOTask] Detected ${toolPreparation.detectedTools.length} tools, ${toolPreparation.installedTools.length} newly installed`);
          }
        }

        // Submit task
        const submitResponse = await ncoClient.submitTask({
          ...input,
          ai,
        });

        currentTaskIdRef.current = submitResponse.taskId;

        // Subscribe via WebSocket if enabled and actually connected
        if (options.enableWebSocket && ncoWebSocket.isConnected()) {
          ncoWebSocket.subscribeToTask(submitResponse.taskId, ai);

          // Set a timeout to fall back to polling if no WebSocket progress after 5s
          const wsTimeoutId = setTimeout(() => {
            // Check if still loading with no WebSocket progress - use refs for current values
            if (!hasReceivedWsProgressRef.current && isLoadingRef.current && currentTaskIdRef.current === submitResponse.taskId) {
              // Fall back to polling
              ncoClient.waitForTask(
                submitResponse.taskId,
                ai,
                {
                  pollInterval: options.pollInterval || 1000,
                  maxWaitTime: input.timeout || 120000,
                  onProgress: (result) => {
                    setProgress(result.progress || 0);
                    if (options.onProgress) {
                      options.onProgress(result);
                    }
                  },
                }
              ).then((taskResult) => {
                if (currentTaskIdRef.current === submitResponse.taskId) {
                  setResult(taskResult);
                  setProgress(100);
                  const extendedResult = taskResult as ExtendedTaskResult;
                  const responseText = extendedResult.result?.response || taskResult.response || '';
                  setResponse(responseText);
                  setIsLoading(false);
                  if (taskResult.status === 'completed' && options.onComplete) {
                    options.onComplete(taskResult);
                  }
                }
              }).catch(() => {
                // Polling also failed - error already handled by WebSocket or will timeout
              });
            }
          }, 5000);

          // Clean up timeout on unmount or completion
          const cleanup = ncoWebSocket.on('task_complete', (event) => {
            if (event.taskId === submitResponse.taskId) {
              clearTimeout(wsTimeoutId);
              cleanup();
            }
          });
        } else if (options.enableWebSocket && !ncoWebSocket.isConnected()) {
          // WebSocket not connected yet - wait for connection or fall back to polling
          const connectTimeout = setTimeout(() => {
            // Still not connected after 3s - fall back to polling
            if (!ncoWebSocket.isConnected()) {
              ncoClient.waitForTask(
                submitResponse.taskId,
                ai,
                {
                  pollInterval: options.pollInterval || 500,
                  maxWaitTime: input.timeout || 120000,
                  onProgress: (result) => {
                    setProgress(result.progress || 0);
                    if (options.onProgress) {
                      options.onProgress(result);
                    }
                  },
                }
              ).then((taskResult) => {
                if (currentTaskIdRef.current === submitResponse.taskId) {
                  setResult(taskResult);
                  setProgress(100);
                  const extendedResult = taskResult as ExtendedTaskResult;
                  const responseText = extendedResult.result?.response || taskResult.response || '';
                  setResponse(responseText);
                  setIsLoading(false);
                  if (taskResult.status === 'completed' && options.onComplete) {
                    options.onComplete(taskResult);
                  } else if (taskResult.status === 'failed' && options.onError) {
                    options.onError(new Error(taskResult.error || 'Task failed'));
                  }
                }
              }).catch((err) => {
                setError(err instanceof Error ? err : new Error(String(err)));
                setIsLoading(false);
              });
            }
          }, 3000);

          // Subscribe when connected
          const unsubConnect = ncoWebSocket.on('connected', () => {
            clearTimeout(connectTimeout);
            unsubConnect();
            ncoWebSocket.subscribeToTask(submitResponse.taskId, ai);
          });
        } else {
          // Fallback to polling
          const taskResult = await ncoClient.waitForTask(
            submitResponse.taskId,
            ai,
            {
              pollInterval: options.pollInterval || 500,
              maxWaitTime: input.timeout || 120000,
              onProgress: (result) => {
                setProgress(result.progress || 0);
                if (options.onProgress) {
                  options.onProgress(result);
                }
              },
            }
          );

          setResult(taskResult);
          setProgress(100);

          if (taskResult.status === 'completed') {
            // API returns nested structure: {status, result: {response}}
            const extendedResult = taskResult as ExtendedTaskResult;
            const responseText = extendedResult.result?.response || taskResult.response || '';
            setResponse(responseText);

            // 완료 시 도구 사용 자동 기록
            if (options.autoTriggerTools !== false && input.prompt) {
              toolTrigger.recordToolsUsedInTask(
                input.prompt,
                ai,
                submitResponse.taskId,
                responseText
              ).catch(() => { /* tool usage recording error ignored */ });
            }

            if (options.onComplete) {
              options.onComplete(taskResult);
            }
          } else if (taskResult.status === 'failed') {
            const err = new Error(taskResult.error || 'Task failed');
            setError(err);

            // 태스크 실패 시 이슈 로그 기록
            const taskName = input.task_name || input.prompt?.substring(0, 50) || 'Unknown task';
            const metadata = input.metadata as TaskMetadata | undefined;
            issueLogger.logTaskFailure(taskName, taskResult.error || 'Task failed', {
              ai,
              source: metadata?.source || 'Dashboard',
              taskId: submitResponse.taskId,
            });

            if (options.onError) {
              options.onError(err);
            }
          }

          setIsLoading(false);
        }
      } catch (err) {
        const error = err instanceof Error ? err : new Error(String(err));
      const errorMessage = error.message;

      // 새로운 파서 사용 - 자동으로 retry time 추출
      const parsed = parseRateLimitError(errorMessage);

      if (parsed.isRateLimit) {
        // Rate Limit Manager에 알림 - 파싱된 시간으로 쿨다운
        const rateLimitManager = getRateLimitManager();
        rateLimitManager.handleError(ai, error);

        // Rate Limit 자동 이슈 로깅
        issueLogger.logRateLimit(ai, {
          retryAfter: Math.round((parsed.retryAfterMs || 60000) / 1000),
          reason: parsed.originalMessage || 'API rate limit exceeded',
        });
      } else {
        // 일반 에러도 자동 로깅 (Rate Limit 제외)
        const taskName = input.task_name || input.prompt?.substring(0, 50) || 'Unknown task';
        const metadata = input.metadata as TaskMetadata | undefined;
        issueLogger.logTaskFailure(taskName, errorMessage, {
          ai,
          source: metadata?.source || 'Dashboard',
          taskId: currentTaskIdRef.current || undefined,
        });
      }

      setError(error);
      setIsLoading(false);
      if (options.onError) {
        options.onError(error);
      }
    }
  }, [defaultAI, options]);

  const cancel = useCallback(async () => {
    if (currentTaskIdRef.current && currentAIRef.current) {
      try {
        await ncoClient.cancelTask(currentTaskIdRef.current, currentAIRef.current);
        setIsLoading(false);
        setError(new Error('Task cancelled by user'));
      } catch (err) {
        // [REMOVED] console.error('Failed to cancel task:', err);
      }
    }
  }, []);

  return {
    submitTask,
    result,
    isLoading,
    error,
    progress,
    chunks,
    response,
    cancel,
    detectedTools,
    installedTools,
  };
}
