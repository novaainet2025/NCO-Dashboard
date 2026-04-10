/**
 * DelegationChat - Task Delegation Mode
 * Automatically delegates tasks to the most suitable AI
 *
 * Rate Limited AI 제외 및 시각적 표시 통합
 */

import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { Send, Loader2, GitBranch, CheckCircle, AlertCircle, Clock, BookOpen, Database } from 'lucide-react';
import { MessageBubble } from '../shared/MessageBubble';
import { AIAvatar } from '../shared/AIAvatar';
import type { AIProvider } from '@/lib/nco-client';
import type { ChatMessage, AIInfo } from '@/types/chat';
import { useRateLimitStore } from '@/stores/rate-limit-store';
import { useWorkspace } from '@/context/WorkspaceContext';
import { enhancePromptWithRAG, checkRAGAvailability } from '@/lib/chat-rag-enhancer';
import { useChatMemory } from '@/hooks/useChatMemory';
import { chatLogger } from '@/lib/logger';

// Chat API client with workspace support
const chatAPI = {
  async sendMessage(message: string, ai: string, workspace = 'NCO-Dashboard'): Promise<{ id: string; response: string; latency: number }> {
    const res = await fetch('/api/chat/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspace, message, ai }),
    });
    if (!res.ok) throw new Error(`Chat API error: ${res.status}`);
    return res.json();
  },
};

interface TaskDelegation {
  taskId: string;
  description: string;
  assignedTo: AIProvider;
  status: 'pending' | 'processing' | 'completed' | 'error';
  result?: string;
  reason?: string;
  startTime: number;
  endTime?: number;
}

interface DelegationChatProps {
  availableAIs: AIInfo[];
}

const AI_CAPABILITIES: Record<string, string[]> = {
  'gemini': ['general', 'analysis', 'creative', 'multilingual'],
  'codex': ['coding', 'technical', 'debugging', 'architecture'],
  'ollama': ['general', 'local', 'privacy-focused'],
  'claude-code': ['coding', 'analysis', 'reasoning', 'writing'],
  'copilot': ['coding', 'suggestions', 'completion'],
  'cursor-agent': ['coding', 'refactoring', 'project-wide']
};

export const DelegationChat: React.FC<DelegationChatProps> = ({ availableAIs }) => {
  // 🔥 워크스페이스 연동
  const { currentWorkspace } = useWorkspace();
  const workspaceId = currentWorkspace?.name || 'NCO-Dashboard';

  const [taskDescription, setTaskDescription] = useState('');
  const [delegations, setDelegations] = useState<TaskDelegation[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [autoSelect, setAutoSelect] = useState(true);
  const [manualAI, setManualAI] = useState<AIProvider | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const lastSavedMessageIdRef = useRef<string | null>(null);

  // 🔥 RAG Context Enhancement
  const [useRAG, setUseRAG] = useState(true);
  const [isRAGAvailable, setIsRAGAvailable] = useState(true);

  // Check RAG availability on mount
  useEffect(() => {
    checkRAGAvailability().then(setIsRAGAvailable);
  }, []);

  // 🔥 Session Memory Integration
  const sessionId = useMemo(
    () => `delegation_${workspaceId}_${autoSelect ? 'auto' : manualAI || 'none'}`,
    [workspaceId, autoSelect, manualAI]
  );

  const {
    addUserMessage: saveUserMessageToMemory,
    addAssistantMessage: saveAssistantMessageToMemory,
    stats: memoryStats,
  } = useChatMemory(sessionId, { autoLoad: true, maxMessages: 50 });

  // 🔥 Auto-save messages to memory
  useEffect(() => {
    const lastMsg = messages[messages.length - 1];
    if (lastMsg && lastMsg.id !== lastSavedMessageIdRef.current) {
      lastSavedMessageIdRef.current = lastMsg.id;
      if (lastMsg.role === 'user') {
        saveUserMessageToMemory(lastMsg.content, { mode: 'delegation', autoSelect }).catch(() => {});
      } else if (lastMsg.role === 'assistant' && lastMsg.ai) {
        saveAssistantMessageToMemory(lastMsg.content, lastMsg.ai as AIProvider, { mode: 'delegation' }).catch(() => {});
      }
    }
  }, [messages, autoSelect, saveUserMessageToMemory, saveAssistantMessageToMemory]);

  // 중앙화된 rate limit 체크
  const { isProviderLimited } = useRateLimitStore();
  
  // 모든 실행 중인 AI (rate limited 포함)
  const allRunningAIs = availableAIs.filter(ai => ai.isRunning && ai.id !== 'auto');
  // Rate limited 제외한 사용 가능 AI (중앙화된 체크 포함)
  const runningAIs = allRunningAIs.filter(ai => {
    const providerId = ai.id as AIProvider;
    return !ai.isRateLimited && !isProviderLimited(providerId);
  });
  // Rate limited AI만 (중앙화된 체크 포함)
  const rateLimitedAIs = allRunningAIs.filter(ai => {
    const providerId = ai.id as AIProvider;
    return ai.isRateLimited || isProviderLimited(providerId);
  });

  // Rate limit 쿨다운 시간 포맷
  const formatCooldown = (info: AIInfo['rateLimitInfo']) => {
    if (!info) return '';
    const seconds = info.resetIn ?? (info.resetTime ? Math.ceil((info.resetTime - Date.now()) / 1000) : 0);
    if (seconds <= 0) return 'soon';
    if (seconds < 60) return `${seconds}s`;
    const minutes = Math.ceil(seconds / 60);
    return `${minutes}m`;
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, delegations]);

  // Memoize rate limited AI IDs to prevent infinite loops
  const rateLimitedAIIds = rateLimitedAIs.map(ai => ai.id).join(',');

  useEffect(() => {
    // 수동 선택된 AI가 rate limited되면 선택 해제
    if (manualAI && rateLimitedAIIds.split(',').includes(manualAI)) {
      setManualAI(null);
    }
     
  }, [manualAI, rateLimitedAIIds]);

  // Memoize running AI count
  const runningAICount = runningAIs.length;

  // Auto-focus input when processing completes
  useEffect(() => {
    if (!isProcessing && (autoSelect || manualAI) && runningAICount > 0) {
      inputRef.current?.focus();
    }
     
  }, [isProcessing, autoSelect, manualAI, runningAICount]);

  const selectBestAI = (task: string): { ai: AIProvider; reason: string } => {
    // Simple keyword-based selection
    const taskLower = task.toLowerCase();

    if (taskLower.includes('code') || taskLower.includes('program') || taskLower.includes('debug')) {
      const codeAI = runningAIs.find(ai => ['codex', 'claude-code', 'cursor-agent'].includes(ai.id));
      if (codeAI) {
        return { ai: codeAI.id as AIProvider, reason: 'Selected for coding expertise' };
      }
    }

    if (taskLower.includes('creative') || taskLower.includes('write') || taskLower.includes('story')) {
      const creativeAI = runningAIs.find(ai => ai.id === 'gemini');
      if (creativeAI) {
        return { ai: creativeAI.id as AIProvider, reason: 'Selected for creative tasks' };
      }
    }

    // Default to first available AI
    const defaultAI = runningAIs[0];
    return {
      ai: defaultAI.id as AIProvider,
      reason: 'Selected as default available AI'
    };
  };

  const delegateTask = async () => {
    if (!taskDescription.trim() || isProcessing) return;

    const task = taskDescription.trim();
    setTaskDescription('');
    setIsProcessing(true);

    // 🔥 RAG Enhancement: Enhance task with knowledge base context
    let enhancedTask = task;
    if (useRAG && isRAGAvailable) {
      try {
        const { enhanced, ragUsed, sources } = await enhancePromptWithRAG(task);
        if (ragUsed) {
          enhancedTask = enhanced;
          chatLogger.debug('[DelegationChat] RAG context added from sources:', sources);
        }
      } catch (error) {
        chatLogger.warn('[DelegationChat] RAG enhancement failed:', error);
      }
    }

    // Determine which AI to use
    let selectedAI: AIProvider;
    let reason: string;

    if (autoSelect) {
      const selection = selectBestAI(task);
      selectedAI = selection.ai;
      reason = selection.reason;
    } else {
      if (!manualAI) {
        setIsProcessing(false);
        return;
      }
      selectedAI = manualAI;
      reason = 'Manually selected by user';
    }

    // Create delegation entry
    const taskId = `task_${Date.now()}`;
    const delegation: TaskDelegation = {
      taskId,
      description: task,
      assignedTo: selectedAI,
      status: 'pending',
      reason,
      startTime: Date.now()
    };

    setDelegations(prev => [...prev, delegation]);

    // Add user message
    const userMsg: ChatMessage = {
      id: `msg_${Date.now()}_user`,
      workspaceId,
      role: 'user',
      content: task,
      timestamp: Date.now()
    };
    setMessages(prev => [...prev, userMsg]);

    // Add delegation notice
    const delegationMsg: ChatMessage = {
      id: `msg_${Date.now()}_delegation`,
      workspaceId,
      role: 'assistant',
      content: `🔄 Task delegated to ${selectedAI}\n${reason}`,
      timestamp: Date.now(),
      metadata: { isDelegation: true }
    };
    setMessages(prev => [...prev, delegationMsg]);

    try {
      // Update status to processing
      setDelegations(prev => prev.map(d =>
        d.taskId === taskId ? { ...d, status: 'processing' } : d
      ));

      // Use chat API with workspace (with RAG-enhanced task)
      const result = await chatAPI.sendMessage(enhancedTask, selectedAI, workspaceId);
      const responseText = result.response || '';

      // Update delegation
      setDelegations(prev => prev.map(d =>
        d.taskId === taskId
          ? { ...d, status: 'completed', result: responseText, endTime: Date.now() }
          : d
      ));

      // Add result message
      const resultMsg: ChatMessage = {
        id: `msg_${Date.now()}_result`,
        workspaceId,
        role: 'assistant',
        content: responseText,
        timestamp: Date.now(),
        ai: selectedAI
      };
      setMessages(prev => [...prev, resultMsg]);

    } catch (error) {
      // [REMOVED] console.error('[DelegationChat] Task error:', error);

      setDelegations(prev => prev.map(d =>
        d.taskId === taskId
          ? { ...d, status: 'error', endTime: Date.now() }
          : d
      ));

      const errorMsg: ChatMessage = {
        id: `msg_${Date.now()}_error`,
        workspaceId,
        role: 'assistant',
        content: `Error: ${error instanceof Error ? error.message : 'Task failed'}`,
        timestamp: Date.now(),
        ai: selectedAI
      };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Configuration Panel */}
      <div className="p-3 border-b bg-muted/20 space-y-3">
        {/* Mode Toggle */}
        <div className="flex gap-2">
          <button
            onClick={() => setAutoSelect(true)}
            className={`flex-1 px-3 py-2 rounded-lg text-sm font-medium transition-all ${
              autoSelect
                ? 'bg-pink-600 text-white'
                : 'bg-muted hover:bg-muted/80'
            }`}
          >
            🤖 Auto-Select AI
          </button>
          <button
            onClick={() => setAutoSelect(false)}
            className={`flex-1 px-3 py-2 rounded-lg text-sm font-medium transition-all ${
              !autoSelect
                ? 'bg-pink-600 text-white'
                : 'bg-muted hover:bg-muted/80'
            }`}
          >
            👆 Manual Select
          </button>
          {/* 🔥 RAG Context Toggle */}
          <button
            onClick={() => setUseRAG(!useRAG)}
            disabled={isProcessing || !isRAGAvailable}
            className={`px-3 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-1 ${
              useRAG && isRAGAvailable
                ? 'bg-green-600 text-white'
                : 'bg-muted hover:bg-muted/80'
            } ${!isRAGAvailable ? 'opacity-50 cursor-not-allowed' : ''}`}
            title={isRAGAvailable ? (useRAG ? 'RAG 지식 기반 컨텍스트 사용' : 'RAG 컨텍스트 비활성화') : 'RAG 서비스 연결 안됨'}
          >
            <BookOpen className="w-4 h-4" />
            RAG {useRAG && isRAGAvailable ? 'ON' : 'OFF'}
          </button>
        </div>

        {/* Manual AI Selection */}
        {!autoSelect && (
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-muted-foreground">
                Select AI
              </span>
              {rateLimitedAIs.length > 0 && (
                <span className="text-xs text-amber-500 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" />
                  {rateLimitedAIs.length} limited
                </span>
              )}
              {/* 🔥 Memory Stats */}
              {memoryStats.messageCount > 0 && (
                <span className="text-xs text-cyan-500 flex items-center gap-1">
                  <Database className="w-3 h-3" />
                  {memoryStats.messageCount} msgs
                </span>
              )}
            </div>

            {/* Available AIs */}
            <div className="flex flex-wrap gap-2">
              {runningAIs.map(ai => (
                <button
                  key={ai.id}
                  onClick={() => setManualAI(ai.id as AIProvider)}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                    manualAI === ai.id
                      ? `${ai.color} text-white shadow-md`
                      : 'bg-muted hover:bg-muted/80'
                  }`}
                >
                  {ai.name}
                </button>
              ))}
            </div>

            {/* Rate Limited AIs */}
            {rateLimitedAIs.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-2 pt-2 border-t border-border/50">
                <span className="text-xs text-muted-foreground w-full mb-1">
                  Rate Limited:
                </span>
                {rateLimitedAIs.map(ai => (
                  <div
                    key={ai.id}
                    className="px-3 py-1.5 rounded-lg text-sm font-medium bg-red-500/20 text-red-400 cursor-not-allowed flex items-center gap-1"
                    title={`Rate limited. Retry in ${formatCooldown(ai.rateLimitInfo)}`}
                  >
                    <Clock className="w-3 h-3" />
                    {ai.name}
                    <span className="text-xs opacity-75">
                      ({formatCooldown(ai.rateLimitInfo)})
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* No available AIs warning */}
        {runningAIs.length === 0 && (
          <div className="p-2 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4" />
            <span>All AIs are rate limited. Please wait for cooldown.</span>
          </div>
        )}

        {/* Task Statistics */}
        {delegations.length > 0 && (
          <div className="grid grid-cols-3 gap-2 text-xs">
            <div className="p-2 bg-blue-500/10 rounded text-center">
              <div className="font-medium text-blue-600">
                {delegations.filter(d => d.status === 'processing').length}
              </div>
              <div className="text-muted-foreground">Processing</div>
            </div>
            <div className="p-2 bg-green-500/10 rounded text-center">
              <div className="font-medium text-green-600">
                {delegations.filter(d => d.status === 'completed').length}
              </div>
              <div className="text-muted-foreground">Completed</div>
            </div>
            <div className="p-2 bg-red-500/10 rounded text-center">
              <div className="font-medium text-red-600">
                {delegations.filter(d => d.status === 'error').length}
              </div>
              <div className="text-muted-foreground">Failed</div>
            </div>
          </div>
        )}
      </div>

      {/* Messages and Delegations */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Delegation Cards */}
        {delegations.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-sm font-medium text-muted-foreground">Active Delegations</h3>
            {delegations.map((delegation) => (
              <div
                key={delegation.taskId}
                className="border rounded-lg p-3 bg-card"
              >
                <div className="flex items-start justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <AIAvatar ai={delegation.assignedTo} size="sm" />
                    <div>
                      <div className="text-sm font-medium">{delegation.assignedTo}</div>
                      <div className="text-xs text-muted-foreground">{delegation.reason}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 text-xs">
                    {delegation.status === 'pending' && (
                      <span className="text-gray-500">Pending</span>
                    )}
                    {delegation.status === 'processing' && (
                      <>
                        <Loader2 className="w-3 h-3 animate-spin text-blue-500" />
                        <span className="text-blue-500">Processing</span>
                      </>
                    )}
                    {delegation.status === 'completed' && (
                      <>
                        <CheckCircle className="w-3 h-3 text-green-500" />
                        <span className="text-green-500">Completed</span>
                      </>
                    )}
                    {delegation.status === 'error' && (
                      <span className="text-red-500">Failed</span>
                    )}
                  </div>
                </div>
                <div className="text-sm text-muted-foreground">
                  {delegation.description}
                </div>
                {delegation.endTime && (
                  <div className="text-xs text-muted-foreground mt-2">
                    Duration: {((delegation.endTime - delegation.startTime) / 1000).toFixed(1)}s
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Messages */}
        <div className="space-y-2">
          {messages.length === 0 && delegations.length === 0 ? (
            <div className="flex items-center justify-center h-full text-muted-foreground">
              <div className="text-center">
                <GitBranch className="h-12 w-12 mx-auto mb-2 opacity-50" />
                <p className="text-sm">Describe a task to delegate</p>
                <p className="text-xs mt-1">AI will be auto-selected based on task type</p>
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              if (msg.metadata?.isDelegation) {
                return (
                  <div key={msg.id} className="p-2 bg-pink-500/10 border border-pink-500/20 rounded-lg text-sm">
                    {msg.content}
                  </div>
                );
              }
              return <MessageBubble key={msg.id} message={msg} />;
            })
          )}
        </div>

        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="p-3 border-t bg-muted/30">
        <div className="flex gap-2 items-center">
          <input
            ref={inputRef}
            type="text"
            value={taskDescription}
            onChange={(e) => setTaskDescription(e.target.value)}
            onKeyPress={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                delegateTask();
              }
            }}
            placeholder={
              runningAIs.length === 0
                ? 'No AI available (all rate limited)'
                : autoSelect
                ? 'Describe task (AI will be auto-selected)...'
                : !manualAI
                ? 'Select an AI first'
                : 'Describe task...'
            }
            className="flex-1 min-w-0 px-3 py-2 rounded-lg border bg-background focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-50 disabled:cursor-not-allowed text-sm"
            disabled={isProcessing || (!autoSelect && !manualAI) || runningAIs.length === 0}
            autoFocus
            data-testid="chat-input"
            aria-label="Delegation task input"
          />
          <button
            onClick={delegateTask}
            disabled={isProcessing || !taskDescription.trim() || (!autoSelect && !manualAI)}
            className="bg-pink-600 hover:bg-pink-700 disabled:bg-muted disabled:text-muted-foreground text-white rounded-lg px-3 py-2 flex items-center gap-1.5 transition-colors shrink-0 text-sm"
            data-testid="chat-send-button"
            aria-label="Delegate task"
          >
            {isProcessing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <GitBranch className="w-4 h-4" />
            )}
            <span className="hidden sm:inline">Delegate</span>
          </button>
        </div>
      </div>
    </div>
  );
};
