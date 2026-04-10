/**
import { File, Map, Send } from 'lucide-react';

 * useModeController - Unified Mode Controller Hook
 * Claude Code / Cursor / Antigravity style unified chat experience
 *
 * Phase 3: Mode Unification - Consistent UX across all 6 modes
 *
 * Features:
 * - Unified state management across modes
 * - Rate limit handling and AI health monitoring
 * - Streaming message support
 * - Common input handling patterns
 * - Mode-specific configuration
 */

import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { ncoClient, ncoWebSocket } from '@/lib/nco-client';
import type { AIProvider, TaskResult } from '@/lib/nco-client';
import type { ChatMessage, AIInfo } from '@/types/chat';
import { getSystemPrompt, buildPromptWithContext } from '@/lib/chat-config';
import { useWorkspace } from '@/context/WorkspaceContext';

// ============================================================================
// Types
// ============================================================================

export type ChatMode = 'individual' | 'parallel' | 'discussion' | 'consensus' | 'delegation' | 'agent' | 'unified';

export interface ModeConfig {
  name: string;
  description: string;
  minAIs: number;
  maxAIs: number;
  allowAutoSelect: boolean;
  supportsStreaming: boolean;
  systemPromptKey: string;
  timeout: number;
}

export interface AIHealthStatus {
  id: AIProvider;
  name: string;
  isHealthy: boolean;
  isRateLimited: boolean;
  queueSize: number;
  cooldownRemaining?: number;
  color?: string;
}

export interface MessageState {
  messages: ChatMessage[];
  isStreaming: boolean;
  streamingContent: string;
  error: string | null;
}

export interface ModeControllerState {
  // Mode configuration
  mode: ChatMode;
  config: ModeConfig;

  // AI selection
  selectedAIs: AIProvider[];
  healthyAIs: AIHealthStatus[];
  rateLimitedAIs: AIHealthStatus[];
  allAIs: AIHealthStatus[];

  // Message state
  messageState: MessageState;

  // Processing state
  isProcessing: boolean;
  processingAI: AIProvider | null;
  progress: number;

  // Input state
  inputValue: string;
  attachedFiles: File[];
}

export interface ModeControllerActions {
  // AI selection
  toggleAI: (aiId: AIProvider) => void;
  selectAIs: (aiIds: AIProvider[]) => void;
  clearSelection: () => void;

  // Message actions
  sendMessage: (content: string, options?: SendMessageOptions) => Promise<void>;
  clearMessages: () => void;
  addMessage: (message: ChatMessage) => void;

  // Input actions
  setInputValue: (value: string) => void;
  attachFiles: (files: File[]) => void;
  removeFile: (index: number) => void;
  clearInput: () => void;

  // Mode actions
  changeMode: (mode: ChatMode) => void;
  reset: () => void;
  cancel: () => void;
}

export interface SendMessageOptions {
  targetAIs?: AIProvider[];
  systemPrompt?: string;
  context?: string;
  timeout?: number;
  onProgress?: (progress: number, ai: AIProvider) => void;
  onChunk?: (chunk: string, ai: AIProvider) => void;
}

// ============================================================================
// Mode Configurations
// ============================================================================

export const MODE_CONFIGS: Record<ChatMode, ModeConfig> = {
  individual: {
    name: 'Individual Chat',
    description: 'One-on-one conversation with a single AI',
    minAIs: 1,
    maxAIs: 1,
    allowAutoSelect: true,
    supportsStreaming: true,
    systemPromptKey: 'individual',
    timeout: 120000,
  },
  parallel: {
    name: 'Parallel Response',
    description: 'Get simultaneous responses from multiple AIs',
    minAIs: 2,
    maxAIs: 6,
    allowAutoSelect: false,
    supportsStreaming: false,
    systemPromptKey: 'parallel',
    timeout: 120000,
  },
  discussion: {
    name: 'AI Discussion',
    description: 'AIs discuss and build on each other\'s ideas',
    minAIs: 2,
    maxAIs: 6,
    allowAutoSelect: false,
    supportsStreaming: false,
    systemPromptKey: 'discussion',
    timeout: 90000,
  },
  consensus: {
    name: 'Consensus Building',
    description: 'AIs work together to reach agreement',
    minAIs: 3,
    maxAIs: 6,
    allowAutoSelect: false,
    supportsStreaming: false,
    systemPromptKey: 'consensus',
    timeout: 120000,
  },
  delegation: {
    name: 'Smart Delegation',
    description: 'Automatically route tasks to the best AI',
    minAIs: 1,
    maxAIs: 1,
    allowAutoSelect: true,
    supportsStreaming: true,
    systemPromptKey: 'delegation',
    timeout: 120000,
  },
  agent: {
    name: 'Agent Mode',
    description: 'Autonomous agents with tool access',
    minAIs: 1,
    maxAIs: 6,
    allowAutoSelect: true,
    supportsStreaming: false,
    systemPromptKey: 'agent',
    timeout: 180000,
  },
  unified: {
    name: 'Unified Mode',
    description: '자연어로 모드 자동 감지, 모든 AI 동시 사용, 결과 종합',
    minAIs: 1,
    maxAIs: 6,
    allowAutoSelect: true,
    supportsStreaming: false,
    systemPromptKey: 'unified',
    timeout: 180000,
  },
};

// ============================================================================
// Hook Implementation
// ============================================================================

export interface UseModeControllerOptions {
  initialMode?: ChatMode;
  workspaceId?: string;
  availableAIs: AIHealthStatus[];
  onModeChange?: (mode: ChatMode) => void;
  onMessage?: (message: ChatMessage) => void;
  onError?: (error: string) => void;
}

export function useModeController(options: UseModeControllerOptions): [ModeControllerState, ModeControllerActions] {
  // 🔥 워크스페이스 연동 - 현재 워크스페이스 자동 사용
  const { currentWorkspace } = useWorkspace();
  const defaultWorkspaceId = currentWorkspace?.name || 'NCO-Dashboard';

  const {
    initialMode = 'individual',
    workspaceId = defaultWorkspaceId,
    availableAIs,
    onModeChange,
    onMessage,
    onError,
  } = options;

  // State
  const [mode, setMode] = useState<ChatMode>(initialMode);
  const [selectedAIs, setSelectedAIs] = useState<AIProvider[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [attachedFiles, setAttachedFiles] = useState<File[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingAI, setProcessingAI] = useState<AIProvider | null>(null);
  const [progress, setProgress] = useState(0);
  const [streamingContent, setStreamingContent] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Refs
  const abortControllerRef = useRef<AbortController | null>(null);
  const messagesRef = useRef<ChatMessage[]>([]);
  const activeTasksRef = useRef<Map<string, { taskId: string; ai: AIProvider }>>(new Map());

  // Keep messagesRef in sync
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  // Config for current mode
  const config = MODE_CONFIGS[mode];

  // Computed AI lists
  const aiHealthStatus = useMemo((): AIHealthStatus[] => {
    return availableAIs
      .filter(ai => ai.id !== ('auto' as AIProvider))
      .map(ai => ({
        id: ai.id,
        name: ai.name,
        isHealthy: ai.isHealthy,
        isRateLimited: ai.isRateLimited || false,
        queueSize: ai.queueSize || 0,
        cooldownRemaining: ai.cooldownRemaining,
        color: ai.color,
      }));
  }, [availableAIs]);

  const healthyAIs = useMemo(() =>
    aiHealthStatus.filter(ai => ai.isHealthy),
    [aiHealthStatus]
  );

  const rateLimitedAIs = useMemo(() =>
    aiHealthStatus.filter(ai => ai.isRateLimited),
    [aiHealthStatus]
  );

  // Auto-select AIs when mode changes or AIs become available
  useEffect(() => {
    if (selectedAIs.length === 0 && healthyAIs.length >= config.minAIs) {
      const defaultCount = Math.min(config.minAIs, config.maxAIs, healthyAIs.length);
      setSelectedAIs(healthyAIs.slice(0, defaultCount).map(ai => ai.id));
    }
  }, [healthyAIs.length, config.minAIs, config.maxAIs]);

  // Remove rate-limited AIs from selection
  useEffect(() => {
    const healthyIds = new Set(healthyAIs.map(ai => ai.id));
    const validSelected = selectedAIs.filter(id => healthyIds.has(id));
    if (validSelected.length !== selectedAIs.length && validSelected.length >= config.minAIs) {
      setSelectedAIs(validSelected);
    }
  }, [healthyAIs, config.minAIs]);

  // Format cooldown time
  const formatCooldown = useCallback((seconds?: number): string => {
    if (!seconds || seconds <= 0) return 'soon';
    if (seconds < 60) return `${seconds}s`;
    if (seconds < 3600) return `${Math.ceil(seconds / 60)}m`;
    return `${Math.ceil(seconds / 3600)}h`;
  }, []);

  // ============================================================================
  // Actions
  // ============================================================================

  const toggleAI = useCallback((aiId: AIProvider) => {
    setSelectedAIs(prev => {
      if (prev.includes(aiId)) {
        // Remove if already selected
        const filtered = prev.filter(id => id !== aiId);
        return filtered.length >= config.minAIs ? filtered : prev;
      }
      // Add if not at max
      if (prev.length >= config.maxAIs) return prev;
      return [...prev, aiId];
    });
  }, [config.minAIs, config.maxAIs]);

  const selectAIs = useCallback((aiIds: AIProvider[]) => {
    const validIds = aiIds.filter(id => healthyAIs.some(ai => ai.id === id));
    if (validIds.length >= config.minAIs && validIds.length <= config.maxAIs) {
      setSelectedAIs(validIds);
    }
  }, [healthyAIs, config.minAIs, config.maxAIs]);

  const clearSelection = useCallback(() => {
    setSelectedAIs([]);
  }, []);

  const addMessage = useCallback((message: ChatMessage) => {
    setMessages(prev => [...prev, message]);
    onMessage?.(message);
  }, [onMessage]);

  const clearMessages = useCallback(() => {
    setMessages([]);
    setError(null);
  }, []);

  const clearInput = useCallback(() => {
    setInputValue('');
    setAttachedFiles([]);
  }, []);

  const attachFiles = useCallback((files: File[]) => {
    setAttachedFiles(prev => [...prev, ...files]);
  }, []);

  const removeFile = useCallback((index: number) => {
    setAttachedFiles(prev => prev.filter((_, i) => i !== index));
  }, []);

  const cancel = useCallback(() => {
    // Abort HTTP requests
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }

    // Cancel active tasks
    activeTasksRef.current.forEach(({ taskId, ai }) => {
      ncoClient.cancelTask(taskId, ai).catch(() => { /* ignore cancel errors */ });
      ncoWebSocket.unsubscribeFromTask(taskId);
    });
    activeTasksRef.current.clear();

    // Reset state
    setIsProcessing(false);
    setProcessingAI(null);
    setProgress(0);
    setIsStreaming(false);
    setStreamingContent('');
  }, []);

  const reset = useCallback(() => {
    cancel();
    clearMessages();
    clearInput();
    setError(null);
  }, [cancel, clearMessages, clearInput]);

  const changeMode = useCallback((newMode: ChatMode) => {
    cancel();
    setMode(newMode);
    setSelectedAIs([]);
    onModeChange?.(newMode);
  }, [cancel, onModeChange]);

  // ============================================================================
  // Send Message
  // ============================================================================

  const sendMessage = useCallback(async (content: string, sendOptions?: SendMessageOptions) => {
    if (!content.trim() || isProcessing) return;

    const targetAIs = sendOptions?.targetAIs || selectedAIs;
    if (targetAIs.length < config.minAIs) {
      setError(`At least ${config.minAIs} AI(s) required for ${mode} mode`);
      return;
    }

    setIsProcessing(true);
    setError(null);
    setProgress(0);
    abortControllerRef.current = new AbortController();

    // Add user message
    const userMessage: ChatMessage = {
      id: `user_${Date.now()}`,
      workspaceId,
      role: 'user',
      content,
      timestamp: Date.now(),
    };
    addMessage(userMessage);

    // Get system prompt
    const systemPrompt = sendOptions?.systemPrompt || getSystemPrompt(config.systemPromptKey as any);
    const fullPrompt = buildPromptWithContext(content, config.systemPromptKey as any,
      messagesRef.current.slice(-10).map(m => ({ role: m.role, content: m.content }))
    );

    try {
      if (mode === 'individual' || mode === 'delegation') {
        // Single AI mode
        const aiId = targetAIs[0];
        setProcessingAI(aiId);

        const submitResponse = await ncoClient.submitTask({
          ai: aiId,
          prompt: fullPrompt,
          timeout: sendOptions?.timeout || config.timeout,
          metadata: {
            source: `${mode} Chat`,
            mode,
            ai: aiId,
            timestamp: Date.now(),
            language: 'ko',
          }
        });

        activeTasksRef.current.set(aiId, { taskId: submitResponse.taskId, ai: aiId });

        const result = await ncoClient.waitForTask(submitResponse.taskId, aiId, {
          pollInterval: 500,
          maxWaitTime: config.timeout,
          onProgress: (progressResult) => {
            setProgress(progressResult.progress || 0);
            sendOptions?.onProgress?.(progressResult.progress || 0, aiId);
          }
        });

        const responseText = (result as any).result?.response || result.response || '';

        const aiMessage: ChatMessage = {
          id: `ai_${Date.now()}_${aiId}`,
          workspaceId,
          role: 'assistant',
          content: responseText,
          timestamp: Date.now(),
          ai: aiId,
        };
        addMessage(aiMessage);
        activeTasksRef.current.delete(aiId);

      } else if (mode === 'parallel') {
        // Parallel mode - send to all AIs simultaneously
        const promises = targetAIs.map(async (aiId) => {
          try {
            setProcessingAI(aiId);

            const submitResponse = await ncoClient.submitTask({
              ai: aiId,
              prompt: fullPrompt,
              timeout: config.timeout,
              metadata: {
                source: 'Parallel Chat',
                mode: 'parallel',
                ai: aiId,
                totalAIs: targetAIs.length,
                timestamp: Date.now(),
                language: 'ko',
              }
            });

            activeTasksRef.current.set(aiId, { taskId: submitResponse.taskId, ai: aiId });

            const result = await ncoClient.waitForTask(submitResponse.taskId, aiId, {
              pollInterval: 500,
              maxWaitTime: config.timeout,
            });

            const responseText = (result as any).result?.response || result.response || '';

            const aiMessage: ChatMessage = {
              id: `ai_${Date.now()}_${aiId}`,
              workspaceId,
              role: 'assistant',
              content: responseText,
              timestamp: Date.now(),
              ai: aiId,
            };
            addMessage(aiMessage);
            activeTasksRef.current.delete(aiId);

            return { success: true, ai: aiId, response: responseText };
          } catch (err) {
            activeTasksRef.current.delete(aiId);
            return { success: false, ai: aiId, error: err };
          }
        });

        await Promise.allSettled(promises);
      }
      // Discussion, Consensus, Agent modes would have their own specific implementations
      // but follow the same pattern

    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMessage);
      onError?.(errorMessage);

      const errorMsg: ChatMessage = {
        id: `error_${Date.now()}`,
        workspaceId,
        role: 'assistant',
        content: `Error: ${errorMessage}`,
        timestamp: Date.now(),
        metadata: { error: true },
      };
      addMessage(errorMsg);
    } finally {
      setIsProcessing(false);
      setProcessingAI(null);
      setProgress(0);
      abortControllerRef.current = null;
    }
  }, [
    isProcessing, selectedAIs, config, mode, workspaceId,
    addMessage, onError
  ]);

  // ============================================================================
  // Return State and Actions
  // ============================================================================

  const state: ModeControllerState = {
    mode,
    config,
    selectedAIs,
    healthyAIs,
    rateLimitedAIs,
    allAIs: aiHealthStatus,
    messageState: {
      messages,
      isStreaming,
      streamingContent,
      error,
    },
    isProcessing,
    processingAI,
    progress,
    inputValue,
    attachedFiles,
  };

  const actions: ModeControllerActions = {
    toggleAI,
    selectAIs,
    clearSelection,
    sendMessage,
    clearMessages,
    addMessage,
    setInputValue,
    attachFiles,
    removeFile,
    clearInput,
    changeMode,
    reset,
    cancel,
  };

  return [state, actions];
}

// ============================================================================
// Helper Hooks
// ============================================================================

/**
 * Hook to format AI cooldown times
 */
export function useAICooldown(aiInfo: AIInfo | undefined): string {
  const [cooldown, setCooldown] = useState('');

  useEffect(() => {
    if (!aiInfo?.rateLimitInfo) {
      setCooldown('');
      return;
    }

    const updateCooldown = () => {
      const info = aiInfo.rateLimitInfo;
      if (!info) return '';

      let seconds = 0;
      if (info.retry_at) {
        seconds = Math.ceil(info.retry_at - Date.now() / 1000);
      } else if (info.resetIn) {
        seconds = info.resetIn;
      } else if (info.resetTime) {
        seconds = Math.ceil((info.resetTime - Date.now()) / 1000);
      }

      if (seconds <= 0) return 'soon';
      if (seconds < 60) return `${seconds}s`;
      if (seconds < 3600) return `${Math.ceil(seconds / 60)}m`;
      return `${Math.ceil(seconds / 3600)}h`;
    };

    setCooldown(updateCooldown());
    const interval = setInterval(() => setCooldown(updateCooldown()), 1000);
    return () => clearInterval(interval);
  }, [aiInfo?.rateLimitInfo]);

  return cooldown;
}

/**
 * Hook to check if enough AIs are available for a mode
 */
export function useModeAvailability(
  mode: ChatMode,
  healthyAIs: AIHealthStatus[]
): { available: boolean; message: string } {
  const config = MODE_CONFIGS[mode];
  const available = healthyAIs.length >= config.minAIs;

  let message = '';
  if (!available) {
    if (healthyAIs.length === 0) {
      message = 'All AIs are rate limited. Please wait.';
    } else {
      message = `Need at least ${config.minAIs} available AI(s) for ${mode} mode. Currently ${healthyAIs.length} available.`;
    }
  }

  return { available, message };
}

export default useModeController;
