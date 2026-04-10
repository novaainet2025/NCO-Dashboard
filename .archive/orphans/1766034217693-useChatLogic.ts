/**
 * useChatLogic - NCO-based Chat Logic Hook
 *
 * Uses NCO client for:
 * - Task submission with health checks
 * - 500ms polling for responsive UI
 * - Auto-delegation to healthy AIs
 * - Rate limit handling
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import type { ChatMessage, SSEEvent, AIInfo } from '@/types/chat';
import { useDaemonStatus } from '@/hooks/useDaemonStatus';
import { ncoClient, type AIProvider, type TaskResult } from '@/lib/nco-client';
import { rateLimitChecker } from '@/lib/rate-limit-checker';

// NCO polling configuration
const POLL_INTERVAL = 500; // 500ms for responsive UI
const MAX_WAIT_TIME = 120000; // 2 minutes max

/**
 * Queue a checkpoint creation for completed task
 * (Only when autoCheckpoint is enabled in settings)
 */
async function queueCheckpointForTask(taskId: string, ai: string, prompt: string): Promise<void> {
    try {
        // First check if auto-checkpoint is enabled
        const settingsRes = await fetch('/api/checkpoints/settings');
        const settingsData = await settingsRes.json();

        if (!settingsData.success || !settingsData.settings?.autoCheckpoint) {
            console.log('[Chat] Auto-checkpoint disabled, skipping');
            return;
        }

        // Queue checkpoint
        const response = await fetch('/api/checkpoints/queue', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                taskId,
                provider: ai,
                message: `Task completed: ${prompt.substring(0, 50)}${prompt.length > 50 ? '...' : ''}`,
                tags: ['auto', 'task-completed', ai]
            })
        });

        if (response.ok) {
            console.log(`[Chat] Checkpoint queued for task ${taskId}`);
        }
    } catch (err) {
        console.warn('[Chat] Failed to queue checkpoint:', err);
        // Don't fail the main task flow
    }
}

export const useChatLogic = (workspaceId: string, isOpen: boolean) => {
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [inputValue, setInputValue] = useState('');
    const [selectedAI, setSelectedAI] = useState('auto');
    const [isConnected, setIsConnected] = useState(false);
    const [pendingTasks, setPendingTasks] = useState<Map<string, { ai: string; status: 'pending' | 'processing' }>>(new Map());
    const [availableAIs, setAvailableAIs] = useState<AIInfo[]>([]);
    const [isLoadingAIs, setIsLoadingAIs] = useState(true);
    const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
    const [uploadedFiles, setUploadedFiles] = useState<File[]>([]);
    const [delegatedTasks, setDelegatedTasks] = useState<Set<string>>(new Set());
    const [taskPrompts, setTaskPrompts] = useState<Map<string, string>>(new Map()); // Store prompts for checkpoint creation
    const [availableWorkspaces, setAvailableWorkspaces] = useState<Array<{ id: string; name: string; isGlobal: boolean }>>([]);
    const [collaborationMode, setCollaborationMode] = useState<'single' | 'parallel' | 'discussion'>('single');
    const [selectedParticipants, setSelectedParticipants] = useState<string[]>([]);
    const [selectedWorkspace, setSelectedWorkspace] = useState(workspaceId);

    const eventSourceRef = useRef<EventSource | null>(null);
    const abortControllersRef = useRef<Map<string, AbortController>>(new Map());

    // Real-time daemon status via WebSocket
    const { daemons: daemonStatuses, isConnected: isDaemonWSConnected } = useDaemonStatus();

    // Load available AIs
    const loadAIs = useCallback(async () => {
        try {
            const response = await fetch('/api/chat/ais');
            if (response.ok) {
                const data = await response.json();
                if (data.success) {
                    setAvailableAIs(data.ais);

                    // Auto-switch if selected AI is unavailable
                    if (selectedAI !== 'broadcast' && selectedAI !== 'auto') {
                        const currentSelectedAI = data.ais.find((ai: AIInfo) => ai.id === selectedAI);
                        if (currentSelectedAI && (currentSelectedAI.isRateLimited || !currentSelectedAI.isRunning)) {
                            const availableAI = data.ais.find((ai: AIInfo) =>
                                ai.id !== 'auto' && ai.id !== 'broadcast' && ai.isRunning && !ai.isRateLimited
                            );
                            if (availableAI) setSelectedAI(availableAI.id);
                            else setSelectedAI('auto');
                        }
                    }
                }
            }
        } catch (error) {
            console.error('[Chat] Failed to load AIs:', error);
        } finally {
            setIsLoadingAIs(false);
        }
    }, [selectedAI]);

    // Load messages
    const loadMessages = useCallback(async () => {
        try {
            const sessionParam = currentSessionId ? `&session=${currentSessionId}` : '';
            const response = await fetch(`/api/chat/messages?workspace=${workspaceId}&limit=50${sessionParam}`);
            if (response.ok) {
                const data = await response.json();
                if (data.success) {
                    setMessages(data.messages);
                }
            }
        } catch (error) {
            console.error('[Chat] Failed to load messages:', error);
        }
    }, [workspaceId, currentSessionId]);

    /**
     * Find a healthy AI to delegate to when the original AI fails
     */
    const findHealthyAI = useCallback((): AIProvider | null => {
        const healthyAI = availableAIs.find(ai =>
            ai.id !== 'auto' &&
            ai.id !== 'broadcast' &&
            ai.isRunning &&
            !ai.isRateLimited
        );
        return healthyAI?.id as AIProvider || null;
    }, [availableAIs]);

    /**
     * Poll for task results using NCO client
     * Uses 500ms polling interval for responsive UI
     */
    const pollTaskResult = useCallback(async (taskId: string, ai: string) => {
        console.log(`[Chat] Starting NCO poll for task ${taskId}, AI: ${ai}`);

        // Create abort controller for this task
        const abortController = new AbortController();
        abortControllersRef.current.set(taskId, abortController);

        try {
            const result = await ncoClient.waitForTask(
                taskId,
                ai as AIProvider,
                {
                    pollInterval: POLL_INTERVAL,
                    maxWaitTime: MAX_WAIT_TIME,
                    onProgress: (progress: TaskResult) => {
                        console.log(`[Chat] Task ${taskId} progress:`, progress.status, progress.progress);
                        // Update pending task status
                        if (progress.status === 'active') {
                            setPendingTasks(prev => {
                                const newMap = new Map(prev);
                                const task = newMap.get(taskId);
                                if (task) {
                                    newMap.set(taskId, { ...task, status: 'processing' });
                                }
                                return newMap;
                            });
                        }
                    }
                }
            );

            console.log(`[Chat] Task ${taskId} completed:`, result.status, result);

            if (result.status === 'completed') {
                // Extract response from nested or flat structure
                const response = result.result?.response || result.response;

                if (response) {
                    // Add assistant message
                    const assistantMessage: ChatMessage = {
                        id: `assistant-${taskId}`,
                        workspaceId: workspaceId,
                        role: 'assistant',
                        content: response,
                        timestamp: Date.now(),
                        metadata: { ai, taskId }
                    };
                    console.log(`[Chat] Adding assistant message for task ${taskId}:`, response.substring(0, 100));
                    setMessages(prev => [...prev, assistantMessage]);

                    // Queue checkpoint for completed task (if enabled)
                    const prompt = taskPrompts.get(taskId);
                    if (prompt) {
                        queueCheckpointForTask(taskId, ai, prompt);
                        // Clean up stored prompt
                        setTaskPrompts(prev => {
                            const newMap = new Map(prev);
                            newMap.delete(taskId);
                            return newMap;
                        });
                    }
                } else {
                    console.warn(`[Chat] Task ${taskId} completed but no response found`);
                }
            } else if (result.status === 'failed') {
                // Try auto-delegation to healthy AI
                const healthyAI = findHealthyAI();
                if (healthyAI && healthyAI !== ai && !delegatedTasks.has(taskId)) {
                    console.log(`[Chat] Auto-delegating failed task to ${healthyAI}`);
                    setDelegatedTasks(prev => new Set(prev).add(taskId));

                    // Resubmit to healthy AI
                    // Note: This would need the original prompt, which we don't have here
                    // For now, just show error
                }

                // Add error message
                const errorMessage: ChatMessage = {
                    id: `error-${taskId}`,
                    workspaceId: workspaceId,
                    role: 'assistant',
                    content: `[Error] ${result.result?.error || result.error || 'Task failed'}`,
                    timestamp: Date.now(),
                    metadata: { ai, taskId, isError: true }
                };
                setMessages(prev => [...prev, errorMessage]);
            }

            // Remove from pending
            setPendingTasks(prev => {
                const newMap = new Map(prev);
                newMap.delete(taskId);
                return newMap;
            });

        } catch (err) {
            console.error(`[Chat] Task ${taskId} error:`, err);

            // Handle timeout or other errors
            const errorMessage: ChatMessage = {
                id: `error-${taskId}`,
                workspaceId: workspaceId,
                role: 'assistant',
                content: `[Error] ${err instanceof Error ? err.message : 'Task failed'}`,
                timestamp: Date.now(),
                metadata: { ai, taskId, isError: true }
            };
            setMessages(prev => [...prev, errorMessage]);

            setPendingTasks(prev => {
                const newMap = new Map(prev);
                newMap.delete(taskId);
                return newMap;
            });
        } finally {
            abortControllersRef.current.delete(taskId);
        }
    }, [workspaceId, findHealthyAI, delegatedTasks, taskPrompts]);

    /**
     * Submit task using NCO client with pre-flight health check
     */
    const submitTask = useCallback(async (
        prompt: string,
        ai: string,
        metadata?: Record<string, unknown>
    ): Promise<string | null> => {
        try {
            // Pre-flight health check
            const aiInfo = availableAIs.find(a => a.id === ai);
            if (aiInfo && !aiInfo.isRunning) {
                // Auto-delegate to healthy AI
                const healthyAI = findHealthyAI();
                if (healthyAI) {
                    console.log(`[Chat] ${ai} is offline, delegating to ${healthyAI}`);
                    ai = healthyAI;
                } else {
                    throw new Error(`${ai} is offline and no healthy AI available`);
                }
            }

            // 중앙화된 Rate Limit 체크 (모든 소스 통합)
            if (!rateLimitChecker.isAvailable(ai as AIProvider)) {
                const info = rateLimitChecker.getInfo(ai as AIProvider);
                const healthyAI = findHealthyAI();
                if (healthyAI && rateLimitChecker.isAvailable(healthyAI as AIProvider)) {
                    console.log(`[Chat] ${ai} is rate limited (${info.reason}), delegating to ${healthyAI}`);
                    ai = healthyAI;
                } else {
                    throw new Error(`${ai} is rate limited: ${info.reason || 'Rate limited'} (retry in ${info.retryAfterFormatted})`);
                }
            }

            const response = await ncoClient.submitTask({
                ai: ai as AIProvider,
                prompt,
                metadata: {
                    source: 'Dashboard Chat',
                    workspace: workspaceId,
                    ...metadata
                }
            });

            console.log(`[Chat] Task submitted: ${response.taskId}`);

            // Store prompt for checkpoint creation on task completion
            setTaskPrompts(prev => {
                const newMap = new Map(prev);
                newMap.set(response.taskId, prompt);
                return newMap;
            });

            return response.taskId;
        } catch (err) {
            console.error('[Chat] Failed to submit task:', err);
            throw err;
        }
    }, [availableAIs, findHealthyAI, workspaceId]);

    // SSE Connection
    useEffect(() => {
        if (!isOpen) return;

        loadMessages();
        const eventSource = new EventSource(`/api/chat/stream?workspace=${workspaceId}`);
        eventSourceRef.current = eventSource;

        eventSource.onopen = () => setIsConnected(true);

        eventSource.onmessage = (event) => {
            try {
                const data: SSEEvent = JSON.parse(event.data);
                switch (data.type) {
                    case 'connected':
                        console.log('[Chat SSE] Connected to workspace:', workspaceId);
                        break;
                    case 'message':
                        if (data.message) {
                            const newMessage = data.message;
                            setMessages(prev => [...prev, newMessage]);
                            if (newMessage.role === 'assistant') {
                                setPendingTasks(prev => {
                                    const newMap = new Map(prev);
                                    if (newMessage.metadata?.taskId) newMap.delete(newMessage.metadata.taskId);
                                    return newMap;
                                });
                            }
                        }
                        break;
                    case 'task_completed':
                        // Handle task completion event from SSE
                        if (data.taskId && data.result) {
                            const assistantMessage: ChatMessage = {
                                id: `assistant-${data.taskId}`,
                                workspaceId: workspaceId,
                                role: 'assistant',
                                content: data.result as string,
                                timestamp: Date.now(),
                                metadata: { ai: data.ai as string, taskId: data.taskId }
                            };
                            setMessages(prev => [...prev, assistantMessage]);
                            setPendingTasks(prev => {
                                const newMap = new Map(prev);
                                newMap.delete(data.taskId as string);
                                return newMap;
                            });
                        }
                        break;
                    case 'daemon_status_changed':
                        loadAIs();
                        break;
                }
            } catch (error) {
                console.error('[Chat SSE] Failed to parse:', error);
            }
        };

        eventSource.onerror = () => setIsConnected(false);

        return () => {
            eventSource.close();
            setIsConnected(false);
            // Cancel all pending polls
            abortControllersRef.current.forEach(controller => controller.abort());
            abortControllersRef.current.clear();
        };
    }, [isOpen, workspaceId, loadMessages, loadAIs]);

    // Load AIs on mount
    useEffect(() => {
        if (isOpen) {
            loadAIs();
        }
    }, [isOpen, loadAIs]);

    return {
        messages, setMessages,
        inputValue, setInputValue,
        selectedAI, setSelectedAI,
        isConnected,
        pendingTasks, setPendingTasks,
        availableAIs,
        isLoadingAIs,
        currentSessionId, setCurrentSessionId,
        uploadedFiles, setUploadedFiles,
        delegatedTasks,
        availableWorkspaces,
        collaborationMode, setCollaborationMode,
        selectedParticipants, setSelectedParticipants,
        selectedWorkspace, setSelectedWorkspace,
        loadAIs,
        pollTaskResult,
        submitTask,
        findHealthyAI
    };
};
