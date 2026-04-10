import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Bot,
  Send,
  MessageSquarePlus,
  ChevronDown,
  ChevronUp,
  Loader2,
  CheckCircle2,
  XCircle,
  User,
  Trash2,
  Zap,
  WifiOff,
  AlertTriangle,
  Database,
  Minimize2
} from 'lucide-react';
import { LoadingIndicator, type LoadingStatus } from './LoadingIndicator';
import { useDaemonStatus } from '../hooks/useDaemonStatus';
import { useRateLimits, type AIProvider } from '@/plugins/rate-limits';
import { toast } from '@/lib/toast';
import { ncoClient } from '@/lib/nco-client';
import {
  buildPromptWithContext,
  getContextStats,
  compressMessages,
  autoCompress,
  sanitizeForNCO,
  type ChatMessage as ContextMessage,
  type CompressionResult
} from '@/lib/context-manager';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  taskId?: string;
  status?: 'pending' | 'processing' | 'completed' | 'error';
  steps?: TaskStep[];
  error?: string;
  // Broadcast-specific fields
  broadcastId?: string;
  tasks?: Array<{ ai: string; taskId: string; status: string }>;
}

interface TaskStep {
  id: string;
  description: string;
  status: 'pending' | 'processing' | 'completed' | 'error';
  detail?: string;
  expanded?: boolean;
}

interface ChatSession {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: number;
  aiModel: string;
}

interface AIAssistantChatProps {
  selectedAI: string;
  aiOptions: Array<{ id: string; name: string; color: string }>;
  onAIChange: (ai: string) => void;
  selectedFile?: string;
  selectedWorkspace: string;
  workspacePath?: string;  // Full path to workspace (e.g., /mnt/d/NCO-Dashboard)
}

export const AIAssistantChat: React.FC<AIAssistantChatProps> = ({
  selectedAI,
  aiOptions,
  onAIChange,
  selectedFile,
  selectedWorkspace,
  workspacePath
}) => {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [inputMessage, setInputMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [broadcastMode, setBroadcastMode] = useState(false);
  const [discussionMode, setDiscussionMode] = useState(false);
  const [discussionRounds, setDiscussionRounds] = useState(2);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Real-time daemon status monitoring
  const { daemons, isConnected, realtimeStatus, lastEventUpdate } = useDaemonStatus();

  // Rate limit status monitoring
  const { isAvailable, getProviderInfo, availableProviders } = useRateLimits();

  const currentSession = sessions.find(s => s.id === currentSessionId);

  // Check if selected AI is rate limited
  const isSelectedAIRateLimited = !isAvailable(selectedAI as AIProvider);
  const selectedAIRateLimitInfo = getProviderInfo(selectedAI as AIProvider);

  // Context stats for UI display
  const contextStats = useMemo(() => {
    if (!currentSession?.messages) return null;
    const contextMessages: ContextMessage[] = currentSession.messages.map(m => ({
      id: m.id,
      role: m.role,
      content: m.content,
      timestamp: m.timestamp
    }));
    return getContextStats(contextMessages, selectedAI);
  }, [currentSession?.messages, selectedAI]);

  // Manual compress handler
  const handleCompressContext = () => {
    if (!currentSession || currentSession.messages.length < 3) {
      toast.info('Not enough messages to compress');
      return;
    }

    const contextMessages: ContextMessage[] = currentSession.messages.map(m => ({
      id: m.id,
      role: m.role,
      content: m.content,
      timestamp: m.timestamp
    }));

    const result = compressMessages(contextMessages, selectedAI);

    if (result.tokensSaved <= 0) {
      toast.info('Context already optimized');
      return;
    }

    // Update session with compressed messages
    const compressedChatMessages: ChatMessage[] = result.compressedMessages.map(m => ({
      id: m.id,
      role: m.role as 'user' | 'assistant',
      content: m.content,
      timestamp: m.timestamp
    }));

    setSessions(sessions.map(s =>
      s.id === currentSessionId
        ? { ...s, messages: compressedChatMessages }
        : s
    ));

    toast.success(`Compressed: ${result.originalCount} → ${result.compressedCount} messages, saved ${result.tokensSaved} tokens`);
  };

  // Auto-compress effect (when threshold exceeded)
  useEffect(() => {
    if (!currentSession || !contextStats?.needsCompression) return;
    if (currentSession.messages.length < 10) return; // Don't auto-compress small conversations

    const contextMessages: ContextMessage[] = currentSession.messages.map(m => ({
      id: m.id,
      role: m.role,
      content: m.content,
      timestamp: m.timestamp
    }));

    const { wasCompressed, result } = autoCompress(contextMessages, selectedAI);

    if (wasCompressed && result) {
      const compressedChatMessages: ChatMessage[] = result.compressedMessages.map(m => ({
        id: m.id,
        role: m.role as 'user' | 'assistant',
        content: m.content,
        timestamp: m.timestamp
      }));

      setSessions(sessions.map(s =>
        s.id === currentSessionId
          ? { ...s, messages: compressedChatMessages }
          : s
      ));

      toast.info(`Auto-compressed: saved ${result.tokensSaved} tokens (${Math.round((1 - result.compressionRatio) * 100)}% reduction)`);
    }
  }, [contextStats?.needsCompression]);

  useEffect(() => {
    // Create initial session
    if (sessions.length === 0) {
      createNewSession();
    }
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [currentSession?.messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const createNewSession = () => {
    const newSession: ChatSession = {
      id: `session_${Date.now()}`,
      title: `Chat ${sessions.length + 1}`,
      messages: [],
      createdAt: Date.now(),
      aiModel: selectedAI
    };
    setSessions([...sessions, newSession]);
    setCurrentSessionId(newSession.id);
  };

  const deleteSession = (sessionId: string) => {
    const filteredSessions = sessions.filter(s => s.id !== sessionId);
    setSessions(filteredSessions);
    if (currentSessionId === sessionId) {
      setCurrentSessionId(filteredSessions[0]?.id || null);
    }
  };

  const toggleStepExpansion = (messageId: string, stepId: string) => {
    if (!currentSession) return;

    const updatedMessages = currentSession.messages.map(msg => {
      if (msg.id === messageId && msg.steps) {
        return {
          ...msg,
          steps: msg.steps.map(step =>
            step.id === stepId ? { ...step, expanded: !step.expanded } : step
          )
        };
      }
      return msg;
    });

    setSessions(sessions.map(s =>
      s.id === currentSessionId ? { ...s, messages: updatedMessages } : s
    ));
  };

  // Parallel chat with multiple AIs (excluding copilot) using NCO Task API
  const streamBroadcastResponse = async (content: string) => {
    try {
      const parallelAIs = ['gemini', 'codex', 'ollama', 'claude-code', 'copilot', 'cursor-agent'];

      // Show processing message
      const processingMsgId = `msg_${Date.now()}_processing`;
      const processingMessage: ChatMessage = {
        id: processingMsgId,
        role: 'assistant',
        content: `Sending to ${parallelAIs.length} AI providers: ${parallelAIs.join(', ')}...`,
        timestamp: Date.now(),
        status: 'processing'
      };

      if (currentSession) {
        setSessions(sessions.map(s =>
          s.id === currentSessionId
            ? { ...s, messages: [...s.messages, processingMessage] }
            : s
        ));
      }

      const startTime = Date.now();

      // Build prompt with conversation context for broadcast
      const contextMessages: ContextMessage[] = currentSession?.messages.map(m => ({
        id: m.id,
        role: m.role,
        content: m.content,
        timestamp: m.timestamp
      })) || [];

      // Submit tasks to all AIs in parallel (with conversation context)
      const taskPromises = parallelAIs.map(async (ai) => {
        try {
          const promptWithContext = sanitizeForNCO(buildPromptWithContext(
            content,
            contextMessages,
            workspacePath,
            selectedFile,
            ai
          ));

          const submitResult = await ncoClient.submitTask({
            ai: ai as AIProvider,
            prompt: promptWithContext,
            metadata: {
              workspace: selectedWorkspace,
              workspacePath: workspacePath,
              selectedFile: selectedFile,
              sessionId: currentSessionId || undefined,
              messageCount: contextMessages.length
            }
          });

          return { ai, taskId: submitResult.taskId, status: 'queued' };
        } catch (error) {
          return { ai, taskId: null, status: 'error', error: String(error) };
        }
      });

      const tasks = await Promise.all(taskPromises);
      console.log('[Broadcast] Tasks submitted:', tasks);

      // Poll for all task completions
      const results: Array<{ ai: string; response?: string; latency?: number; status: string; error?: string }> = [];

      for (const task of tasks) {
        if (task.status === 'error' || !task.taskId) {
          results.push({ ai: task.ai, status: 'error', error: task.error || 'Failed to submit' });
          continue;
        }

        // Poll this task
        let isComplete = false;
        let pollCount = 0;
        const maxPolls = 30;

        while (!isComplete && pollCount < maxPolls) {
          await new Promise(resolve => setTimeout(resolve, 2000));
          pollCount++;

          try {
            const statusData = await ncoClient.getTaskResult(task.taskId, task.ai as AIProvider);

            if (statusData.status === 'completed') {
              isComplete = true;
              results.push({
                ai: task.ai,
                response: statusData.result?.response || 'No response',
                latency: statusData.result?.executionTime || (Date.now() - startTime),
                status: 'success'
              });
            } else if (statusData.status === 'failed') {
              isComplete = true;
              results.push({ ai: task.ai, status: 'error', error: statusData.error || 'Task failed' });
            }
          } catch {
            // Continue polling
          }
        }

        if (!isComplete) {
          results.push({ ai: task.ai, status: 'error', error: 'Timeout' });
        }
      }

      // Remove processing message and add individual AI responses
      if (currentSession) {
        const newMessages: ChatMessage[] = [];

        for (const result of results) {
          const aiMessage: ChatMessage = {
            id: `msg_${Date.now()}_${result.ai}`,
            role: 'assistant',
            content: result.status === 'success'
              ? `**${result.ai}** (${result.latency}ms):\n\n${result.response}`
              : `**${result.ai}**: Error - ${result.error}`,
            timestamp: Date.now(),
            status: result.status === 'success' ? 'completed' : 'error',
            error: result.status === 'error' ? result.error : undefined
          };
          newMessages.push(aiMessage);
        }

        setSessions(sessions.map(s =>
          s.id === currentSessionId
            ? {
              ...s,
              messages: [
                ...s.messages.filter(m => m.id !== processingMsgId),
                ...newMessages
              ]
            }
            : s
        ));
      }

      console.log('[Broadcast] Complete:', results.length, 'responses');
    } catch (error) {
      console.error('[Broadcast] Error:', error);
      throw error;
    }
  };

  // AI Discussion mode - AIs discuss a topic in rounds using NCO Task API
  const streamDiscussionResponse = async (topic: string) => {
    try {
      const discussionAIs = ['gemini', 'codex', 'ollama', 'claude-code', 'copilot', 'cursor-agent'];

      // Show processing message
      const processingMsgId = `msg_${Date.now()}_discussion`;
      const processingMessage: ChatMessage = {
        id: processingMsgId,
        role: 'assistant',
        content: `**AI Discussion: ${topic}**\nParticipants: ${discussionAIs.join(', ')}\nRounds: ${discussionRounds}\n\nStarting discussion...`,
        timestamp: Date.now(),
        status: 'processing'
      };

      if (currentSession) {
        setSessions(sessions.map(s =>
          s.id === currentSessionId
            ? { ...s, messages: [...s.messages, processingMessage] }
            : s
        ));
      }

      // Build conversation context for discussion
      const contextMessages: ContextMessage[] = currentSession?.messages.map(m => ({
        id: m.id,
        role: m.role,
        content: m.content,
        timestamp: m.timestamp
      })) || [];

      // Discussion turns accumulator
      const turns: Array<{ ai: string; response: string; round: number }> = [];
      let discussionContent = `**AI Discussion: ${topic}**\nParticipants: ${discussionAIs.join(', ')}\nRounds: ${discussionRounds}\n\n`;

      // Helper to update the discussion message
      const updateDiscussionMessage = (content: string, status: 'processing' | 'completed') => {
        setSessions(prev => prev.map(s =>
          s.id === currentSessionId
            ? {
              ...s,
              messages: s.messages.map(m =>
                m.id === processingMsgId ? { ...m, content, status } : m
              )
            }
            : s
        ));
      };

      // Helper to submit task and wait for result (with conversation context)
      const askAI = async (ai: string, prompt: string): Promise<string> => {
        const promptWithContext = sanitizeForNCO(buildPromptWithContext(
          prompt,
          contextMessages,
          workspacePath,
          selectedFile,
          ai
        ));

        const submitResult = await ncoClient.submitTask({
          ai: ai as AIProvider,
          prompt: promptWithContext,
          metadata: {
            workspace: selectedWorkspace,
            workspacePath: workspacePath,
            selectedFile: selectedFile,
            sessionId: currentSessionId || undefined,
            messageCount: contextMessages.length
          }
        });

        const { taskId } = submitResult;

        // Poll for completion
        for (let i = 0; i < 30; i++) {
          await new Promise(resolve => setTimeout(resolve, 2000));

          const statusData = await ncoClient.getTaskResult(taskId, ai as AIProvider);
          if (statusData.status === 'completed') {
            return statusData.result?.response || 'No response';
          } else if (statusData.status === 'failed') {
            throw new Error(statusData.error || 'Task failed');
          }
        }
        throw new Error('Task timeout');
      };

      // Run discussion rounds
      for (let round = 1; round <= discussionRounds; round++) {
        discussionContent += `---\n### Round ${round}\n\n`;
        updateDiscussionMessage(discussionContent + `\n*Starting round ${round}...*`, 'processing');

        for (const ai of discussionAIs) {
          // Build context from previous turns
          let context = `Topic: ${topic}\n\n`;
          if (turns.length > 0) {
            context += `Previous responses:\n`;
            for (const turn of turns) {
              context += `- ${turn.ai} (Round ${turn.round}): ${turn.response.substring(0, 200)}...\n`;
            }
            context += `\nNow it's your turn. Please share your perspective on this topic, considering what others have said. Be concise (2-3 sentences).`;
          } else {
            context += `You are the first to respond. Please share your perspective on this topic. Be concise (2-3 sentences).`;
          }

          discussionContent += `**${ai}**: *(thinking...)*\n\n`;
          updateDiscussionMessage(discussionContent, 'processing');

          try {
            const response = await askAI(ai, context);
            turns.push({ ai, response, round });

            // Update with actual response
            discussionContent = discussionContent.replace(
              `**${ai}**: *(thinking...)*`,
              `**${ai}**: ${response}`
            );
            updateDiscussionMessage(discussionContent, 'processing');
          } catch (error) {
            const errorMsg = error instanceof Error ? error.message : 'Unknown error';
            turns.push({ ai, response: `Error: ${errorMsg}`, round });
            discussionContent = discussionContent.replace(
              `**${ai}**: *(thinking...)*`,
              `**${ai}**: *Error: ${errorMsg}*`
            );
            updateDiscussionMessage(discussionContent, 'processing');
          }
        }
      }

      // Final update
      discussionContent += `\n---\n*Discussion completed with ${turns.length} responses.*`;
      updateDiscussionMessage(discussionContent, 'completed');

      console.log('[Discussion] Complete:', turns.length, 'turns');
    } catch (error) {
      console.error('[Discussion] Error:', error);
      throw error;
    }
  };

  // Send message to single AI using NCO Task API
  const streamAIResponse = async (content: string, targetAI: string) => {
    try {
      // Show processing message
      const processingMsgId = `msg_${Date.now()}_processing`;
      const processingMessage: ChatMessage = {
        id: processingMsgId,
        role: 'assistant',
        content: `Processing with ${targetAI}...`,
        timestamp: Date.now(),
        status: 'processing'
      };

      if (currentSession) {
        setSessions(sessions.map(s =>
          s.id === currentSessionId
            ? { ...s, messages: [...s.messages, processingMessage] }
            : s
        ));
      }

      const startTime = Date.now();

      // Build prompt with conversation context (session history)
      const contextMessages: ContextMessage[] = currentSession?.messages.map(m => ({
        id: m.id,
        role: m.role,
        content: m.content,
        timestamp: m.timestamp,
        ai: m.role === 'assistant' ? targetAI : undefined
      })) || [];

      // Build full prompt with context and sanitize for NCO API
      const promptWithContext = sanitizeForNCO(buildPromptWithContext(
        content,
        contextMessages,
        workspacePath,
        selectedFile,
        targetAI
      ));

      // Submit task to NCO with conversation context
      const submitResult = await ncoClient.submitTask({
        ai: targetAI as AIProvider,
        prompt: promptWithContext,
        metadata: {
          workspace: selectedWorkspace,
          workspacePath: workspacePath,
          selectedFile: selectedFile,
          sessionId: currentSessionId || undefined,
          messageCount: contextMessages.length
        }
      });

      const taskId = submitResult.taskId;

      console.log('[Chat] Task submitted:', taskId);

      // Poll for task completion
      let isComplete = false;
      let pollCount = 0;
      const maxPolls = 60; // 2 minute timeout (2s intervals)
      let result: { response?: string; executionTime?: number; status?: string } | null | undefined = null;

      while (!isComplete && pollCount < maxPolls) {
        await new Promise(resolve => setTimeout(resolve, 2000));
        pollCount++;

        try {
          const statusData = await ncoClient.getTaskResult(taskId, targetAI as AIProvider);

          if (statusData.status === 'completed') {
            isComplete = true;
            result = statusData.result;
          } else if (statusData.status === 'failed') {
            throw new Error(statusData.error || 'Task failed');
          }

          // Update processing message with progress
          if (currentSession && !isComplete) {
            setSessions(prev => prev.map(s =>
              s.id === currentSessionId
                ? {
                  ...s,
                  messages: s.messages.map(m =>
                    m.id === processingMsgId
                      ? { ...m, content: `Processing with ${targetAI}... (${Math.round(pollCount * 2)}s)` }
                      : m
                  )
                }
                : s
            ));
          }
        } catch (error) {
          console.error('[Chat] Failed to get task status:', error);
          // Continue polling on error
        }
      }

      if (!isComplete) {
        throw new Error('Task timeout - took too long to complete');
      }

      const latency = result?.executionTime || (Date.now() - startTime);

      // Update message with response
      if (currentSession) {
        const responseMessage: ChatMessage = {
          id: `msg_${Date.now()}_${targetAI}`,
          role: 'assistant',
          content: `**${targetAI}** (${latency}ms):\n\n${result?.response || 'No response'}`,
          timestamp: Date.now(),
          status: 'completed'
        };

        setSessions(sessions.map(s =>
          s.id === currentSessionId
            ? {
              ...s,
              messages: [
                ...s.messages.filter(m => m.id !== processingMsgId),
                responseMessage
              ]
            }
            : s
        ));
      }

      console.log('[Chat] Complete:', targetAI, 'responded in', latency, 'ms');
    } catch (error) {
      console.error('[Chat] Error:', error);
      // Clean up processing message on error
      if (currentSession) {
        setSessions(prev => prev.map(s =>
          s.id === currentSessionId
            ? {
              ...s,
              messages: s.messages.filter(m => !m.id.endsWith('_processing'))
            }
            : s
        ));
      }
      throw error;
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'copy';
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    const filePath = e.dataTransfer.getData('application/x-file-path');
    const workspace = e.dataTransfer.getData('application/x-workspace');

    if (filePath) {
      setInputMessage((prev) => {
        const prefix = prev ? prev + '\n\n' : '';
        return prefix + `@file:${filePath}`;
      });
    }
  };

  const sendMessage = async () => {
    if (!inputMessage.trim() || sending) return;

    // Rate Limit enforcement - block sending to rate limited AI (skip for broadcast/discussion)
    if (!broadcastMode && !discussionMode && isSelectedAIRateLimited) {
      const cooldownSeconds = Math.ceil(selectedAIRateLimitInfo.remainingCooldown / 1000);
      const minutes = Math.floor(cooldownSeconds / 60);
      const seconds = cooldownSeconds % 60;
      const timeText = minutes > 0 ? `${minutes}m ${seconds}s` : `${seconds}s`;

      toast.error(
        `${selectedAI} is currently rate limited. Available in ${timeText}.`,
        5000
      );
      return;
    }

    const userMessage: ChatMessage = {
      id: `msg_${Date.now()}`,
      role: 'user',
      content: inputMessage.trim(),
      timestamp: Date.now()
    };

    // Add user message to current session
    if (currentSession) {
      const updatedMessages = [...currentSession.messages, userMessage];
      setSessions(sessions.map(s =>
        s.id === currentSessionId ? { ...s, messages: updatedMessages } : s
      ));
    }

    setInputMessage('');
    setSending(true);

    try {
      if (discussionMode) {
        // Discussion mode - AIs discuss the topic in rounds
        await streamDiscussionResponse(userMessage.content);
      } else if (broadcastMode) {
        // Broadcast mode with real-time streaming
        await streamBroadcastResponse(userMessage.content);
      } else {
        // Single AI mode with streaming
        await streamAIResponse(userMessage.content, selectedAI);
      }
    } catch (error) {
      console.error('Error sending message:', error);

      // Show error message
      const errorMessage: ChatMessage = {
        id: `msg_${Date.now()}_error`,
        role: 'assistant',
        content: `Failed to send message: ${error instanceof Error ? error.message : 'Unknown error'}`,
        timestamp: Date.now(),
        status: 'error',
        error: error instanceof Error ? error.message : 'Unknown error'
      };

      if (currentSession) {
        const updatedMessages = [...currentSession.messages, errorMessage];
        setSessions(sessions.map(s =>
          s.id === currentSessionId ? { ...s, messages: updatedMessages } : s
        ));
      }
    } finally {
      setSending(false);
    }
  };

  const simulateTaskProgress = (messageId: string, taskId: string) => {
    if (!currentSession) return;

    // Update step 2 to completed
    setTimeout(() => {
      const updatedMessages = currentSession.messages.map(msg => {
        if (msg.id === messageId && msg.steps) {
          return {
            ...msg,
            steps: msg.steps.map(step =>
              step.id === 'step2' ? { ...step, status: 'completed' as const, detail: 'Request analyzed successfully' } :
                step.id === 'step3' ? { ...step, status: 'processing' as const, detail: 'AI is generating response...' } :
                  step
            )
          };
        }
        return msg;
      });

      setSessions(sessions.map(s =>
        s.id === currentSessionId ? { ...s, messages: updatedMessages } : s
      ));
    }, 3000);

    // Update step 3 to completed (mock completion)
    setTimeout(() => {
      const updatedMessages = currentSession.messages.map(msg => {
        if (msg.id === messageId) {
          return {
            ...msg,
            content: `Response from ${selectedAI}:\n\nTask has been processed. You can check the task result in the Task Master or Dashboard.`,
            status: 'completed' as const,
            steps: msg.steps?.map(step =>
              step.id === 'step3' ? { ...step, status: 'completed' as const, detail: 'Response generated successfully' } : step
            )
          };
        }
        return msg;
      });

      setSessions(sessions.map(s =>
        s.id === currentSessionId ? { ...s, messages: updatedMessages } : s
      ));
    }, 6000);
  };

  const renderMessage = (message: ChatMessage) => {
    const isUser = message.role === 'user';

    return (
      <div
        key={message.id}
        className={`flex gap-3 mb-4 ${isUser ? 'justify-end' : 'justify-start'}`}
      >
        {!isUser && (
          <div className="flex-shrink-0">
            <div className="w-8 h-8 rounded-full bg-purple-600 flex items-center justify-center">
              <Bot className="w-5 h-5 text-white" />
            </div>
          </div>
        )}

        <div className={`flex-1 max-w-[80%] ${isUser ? 'text-right' : 'text-left'}`}>
          <div
            className={`inline-block px-4 py-2 rounded-lg ${isUser
                ? 'bg-blue-600 text-white'
                : message.status === 'error'
                  ? 'bg-red-900/30 border border-red-700 text-red-100'
                  : 'bg-gray-700 text-gray-100'
              }`}
          >
            <div className="text-sm whitespace-pre-wrap">{message.content}</div>
            {message.error && (
              <div className="text-xs text-red-300 mt-2">{message.error}</div>
            )}
          </div>

          {/* Loading Indicator for AI Messages */}
          {!isUser && message.status && message.status !== 'completed' && (
            <div className="mt-2 px-4 py-2 bg-gray-800 rounded-lg">
              <LoadingIndicator
                status={message.status as LoadingStatus}
                message={
                  message.status === 'pending' ? 'Waiting for AI...' :
                    message.status === 'processing' ? 'AI is processing...' :
                      message.status === 'error' ? 'Error occurred' :
                        'Processing...'
                }
                progress={
                  message.status === 'pending' ? 0 :
                    message.status === 'processing' ? 50 :
                      message.status === 'error' ? 100 :
                        undefined
                }
                size="sm"
              />
            </div>
          )}

          {/* Task Steps */}
          {message.steps && message.steps.length > 0 && (
            <div className="mt-2 space-y-1">
              {message.steps.map(step => (
                <div key={step.id} className="bg-gray-800 rounded p-2 text-xs">
                  <button
                    className="flex items-center gap-2 w-full text-left"
                    onClick={() => toggleStepExpansion(message.id, step.id)}
                  >
                    {step.status === 'completed' && <CheckCircle2 className="w-4 h-4 text-green-400" />}
                    {step.status === 'processing' && <Loader2 className="w-4 h-4 text-blue-400 animate-spin" />}
                    {step.status === 'pending' && <div className="w-4 h-4 rounded-full border-2 border-gray-600" />}
                    {step.status === 'error' && <XCircle className="w-4 h-4 text-red-400" />}
                    <span className="flex-1 text-gray-300">{step.description}</span>
                    {step.detail && (
                      step.expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />
                    )}
                  </button>
                  {step.expanded && step.detail && (
                    <div className="mt-2 pl-6 text-gray-400 text-xs">{step.detail}</div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Broadcast Task List */}
          {message.broadcastId && message.tasks && (
            <div className="mt-2 space-y-1">
              <div className="text-xs text-gray-400 mb-1">
                Broadcasting to {message.tasks.length} AIs:
              </div>
              {message.tasks.map(task => (
                <div key={task.taskId} className="bg-gray-800 rounded p-2 flex items-center gap-2">
                  <div className={`w-2 h-2 rounded-full ${task.status === 'completed' ? 'bg-green-400' :
                      task.status === 'processing' ? 'bg-blue-400 animate-pulse' :
                        task.status === 'error' ? 'bg-red-400' :
                          'bg-gray-500'
                    }`} />
                  <span className="text-xs font-medium text-gray-300">{task.ai}</span>
                  <span className="text-xs text-gray-400 flex-1">{task.status}</span>
                </div>
              ))}
            </div>
          )}

          <div className="text-xs text-gray-500 mt-1">
            {new Date(message.timestamp).toLocaleTimeString()}
          </div>
        </div>

        {isUser && (
          <div className="flex-shrink-0">
            <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center">
              <User className="w-5 h-5 text-white" />
            </div>
          </div>
        )}
      </div>
    );
  };

  // Get status for selected AI
  const selectedAIStatus = daemons.find(d => d.ai === selectedAI);
  const isSelectedAIOnline = selectedAIStatus?.status === 'online';

  return (
    <div className="flex flex-col h-full">
      {/* Real-time Connection Status Bar */}
      <div className="px-3 py-2 bg-gray-800 border-b border-gray-700 flex items-center justify-between text-xs">
        <div className="flex items-center gap-3">
          {/* Real-time Events Connection */}
          <div className="flex items-center gap-1">
            {realtimeStatus === 'connected' ? (
              <>
                <Zap className="w-3 h-3 text-green-400" />
                <span className="text-green-400">Real-time</span>
              </>
            ) : realtimeStatus === 'connecting' ? (
              <>
                <Loader2 className="w-3 h-3 text-yellow-400 animate-spin" />
                <span className="text-yellow-400">Connecting...</span>
              </>
            ) : (
              <>
                <WifiOff className="w-3 h-3 text-gray-500" />
                <span className="text-gray-500">Offline (polling)</span>
              </>
            )}
          </div>

          {/* Selected AI Status */}
          {selectedAIStatus && (
            <div className="flex items-center gap-1">
              <div className={`w-2 h-2 rounded-full ${selectedAIStatus.status === 'online' ? 'bg-green-400' :
                  selectedAIStatus.status === 'offline' ? 'bg-gray-400' :
                    selectedAIStatus.status === 'rate_limited' ? 'bg-yellow-400' :
                      'bg-red-400'
                }`} />
              <span className="text-gray-400">
                {selectedAIStatus.ai}: {selectedAIStatus.status}
              </span>
              {selectedAIStatus.queueLength > 0 && (
                <span className="text-gray-500">({selectedAIStatus.queueLength} in queue)</span>
              )}
            </div>
          )}

          {/* Context Memory Indicator with Compress Button */}
          {contextStats && (
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1" title={`Context: ${contextStats.tokenCount}/${contextStats.maxTokens} tokens`}>
                <Database className={`w-3 h-3 ${contextStats.percentage > 80 ? 'text-red-400' :
                    contextStats.percentage > 50 ? 'text-yellow-400' :
                      'text-blue-400'
                  }`} />
                <span className={`${contextStats.percentage > 80 ? 'text-red-400' :
                    contextStats.percentage > 50 ? 'text-yellow-400' :
                      'text-blue-400'
                  }`}>
                  {contextStats.percentage}%
                </span>
                {currentSession?.messages && currentSession.messages.length > 0 && (
                  <span className="text-gray-500">({currentSession.messages.length} msgs)</span>
                )}
              </div>
              {/* Manual Compress Button */}
              {currentSession?.messages && currentSession.messages.length >= 3 && (
                <button
                  onClick={handleCompressContext}
                  className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-xs transition-colors ${contextStats.percentage > 50
                      ? 'bg-yellow-600/20 hover:bg-yellow-600/30 text-yellow-400'
                      : 'bg-gray-700 hover:bg-gray-600 text-gray-400'
                    }`}
                  title="Compress context (summarize older messages)"
                >
                  <Minimize2 className="w-3 h-3" />
                  <span>Compress</span>
                </button>
              )}
            </div>
          )}

          {/* Last Update Time */}
          {lastEventUpdate && (
            <div className="text-gray-500">
              Last event: {new Date(lastEventUpdate).toLocaleTimeString()}
            </div>
          )}
        </div>
      </div>

      {/* Session Tabs */}
      <div className="flex items-center gap-2 px-3 py-2 border-b border-gray-700 bg-gray-750 overflow-x-auto">
        {sessions.map(session => (
          <div
            key={session.id}
            className={`flex items-center gap-2 px-3 py-1 rounded text-xs whitespace-nowrap ${currentSessionId === session.id
                ? 'bg-gray-600 text-white'
                : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
              }`}
          >
            <button
              onClick={() => setCurrentSessionId(session.id)}
              className="flex-1"
            >
              {session.title}
            </button>
            {sessions.length > 1 && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  deleteSession(session.id);
                }}
                className="text-gray-400 hover:text-white"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            )}
          </div>
        ))}
        <button
          onClick={createNewSession}
          className="px-2 py-1 bg-gray-700 hover:bg-gray-600 rounded text-xs flex items-center gap-1"
        >
          <MessageSquarePlus className="w-3 h-3" />
          New
        </button>
      </div>

      {/* Mode Selection */}
      <div className="px-3 py-2 border-b border-gray-700 space-y-2">
        {/* Broadcast Mode */}
        <label className="flex items-center gap-2 text-sm text-gray-300 cursor-pointer">
          <input
            type="checkbox"
            checked={broadcastMode}
            onChange={(e) => {
              setBroadcastMode(e.target.checked);
              if (e.target.checked) setDiscussionMode(false);
            }}
            className="w-4 h-4 rounded"
          />
          <span>Broadcast Mode (Send to All AIs)</span>
        </label>
        {broadcastMode && (
          <div className="text-xs text-blue-400 ml-6">
            Sends message to 5 AIs simultaneously (excludes Copilot)
          </div>
        )}

        {/* Discussion Mode */}
        <label className="flex items-center gap-2 text-sm text-gray-300 cursor-pointer">
          <input
            type="checkbox"
            checked={discussionMode}
            onChange={(e) => {
              setDiscussionMode(e.target.checked);
              if (e.target.checked) setBroadcastMode(false);
            }}
            className="w-4 h-4 rounded"
          />
          <span>Discussion Mode (AI Collaboration)</span>
        </label>
        {discussionMode && (
          <div className="ml-6 space-y-2">
            <div className="text-xs text-purple-400">
              AIs will discuss and debate the topic in rounds
            </div>
            <div className="flex items-center gap-2">
              <label className="text-xs text-gray-400">Rounds:</label>
              <select
                value={discussionRounds}
                onChange={(e) => setDiscussionRounds(Number(e.target.value))}
                className="bg-gray-700 text-white text-xs px-2 py-1 rounded border border-gray-600"
              >
                <option value={1}>1 round</option>
                <option value={2}>2 rounds</option>
                <option value={3}>3 rounds</option>
              </select>
              <span className="text-xs text-gray-500">
                (5 AIs × {discussionRounds} = {5 * discussionRounds} responses)
              </span>
            </div>
          </div>
        )}
      </div>

      {/* AI Model Selector */}
      {!broadcastMode && !discussionMode && (
        <div className="px-3 py-2 border-b border-gray-700">
          <label className="text-xs text-gray-400 mb-2 block">Select AI</label>
          <div className="grid grid-cols-3 gap-1">
            {aiOptions.map(ai => {
              const aiIsRateLimited = !isAvailable(ai.id as AIProvider);
              const aiInfo = getProviderInfo(ai.id as AIProvider);

              return (
                <button
                  key={ai.id}
                  className={`px-2 py-1 rounded text-xs font-medium transition-all relative ${aiIsRateLimited
                      ? 'bg-yellow-600/50 text-yellow-200 cursor-not-allowed opacity-70'
                      : selectedAI === ai.id
                        ? `${ai.color} text-white shadow-md`
                        : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                    }`}
                  onClick={() => !aiIsRateLimited && onAIChange(ai.id)}
                  title={aiIsRateLimited ? `Rate limited - ${aiInfo.lastError || 'Retry later'}` : ai.name}
                >
                  {ai.name}
                  {aiIsRateLimited && (
                    <AlertTriangle className="w-3 h-3 absolute -top-1 -right-1 text-yellow-400" />
                  )}
                </button>
              );
            })}
          </div>
          {/* Rate limit warning for selected AI */}
          {isSelectedAIRateLimited && (
            <div className="mt-2 p-2 bg-yellow-900/30 border border-yellow-700 rounded text-xs text-yellow-300 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              <span>
                {selectedAI} is rate limited.{' '}
                {selectedAIRateLimitInfo.remainingCooldown > 0 && (
                  <>Available in {Math.ceil(selectedAIRateLimitInfo.remainingCooldown / 1000)}s</>
                )}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-4">
        {currentSession && currentSession.messages.length === 0 && (
          <div className="text-center text-gray-400 mt-8">
            <Bot className="w-12 h-12 mx-auto mb-4 opacity-50" />
            {discussionMode ? (
              <>
                <p className="text-sm">Discussion Mode Active</p>
                <p className="text-xs mt-2">Enter a topic for 5 AIs to discuss and debate</p>
                <p className="text-xs text-purple-400 mt-1">AIs: gemini, ollama, codex, claude-code, cursor-agent</p>
              </>
            ) : broadcastMode ? (
              <>
                <p className="text-sm">Broadcast Mode Active</p>
                <p className="text-xs mt-2">Messages will be sent to 5 AIs simultaneously (excludes Copilot)</p>
              </>
            ) : (
              <>
                <p className="text-sm">Start a conversation with {aiOptions.find(a => a.id === selectedAI)?.name || 'AI'}</p>
                <p className="text-xs mt-2">You can ask questions without selecting a file</p>
              </>
            )}
          </div>
        )}

        {currentSession?.messages.map(renderMessage)}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div
        className={`border-t border-gray-700 p-3 ${isDragOver ? "bg-blue-900/20 border-blue-500" : ""}`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        {selectedFile && (
          <div className="text-xs text-gray-400 mb-2 flex items-center gap-2">
            <span className="bg-gray-700 px-2 py-1 rounded">Context: {selectedFile}</span>
          </div>
        )}
        {isDragOver && (
          <div className="mb-2 p-3 bg-blue-600/20 border-2 border-dashed border-blue-400 rounded text-center text-sm text-blue-300">
            Drop file here to add to message
          </div>
        )}
        <div className="flex gap-2">
          <input
            type="text"
            className="flex-1 bg-gray-700 text-white px-3 py-2 rounded border border-gray-600 focus:outline-none focus:border-blue-500 text-sm"
            placeholder="Ask AI anything..."
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            onKeyPress={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
              }
            }}
            disabled={sending}
          />
          <button
            className={`px-4 py-2 rounded transition-colors disabled:opacity-50 flex items-center gap-2 ${discussionMode
                ? 'bg-purple-600 hover:bg-purple-700'
                : broadcastMode
                  ? 'bg-blue-600 hover:bg-blue-700'
                  : isSelectedAIRateLimited
                    ? 'bg-yellow-600 hover:bg-yellow-700'
                    : 'bg-purple-600 hover:bg-purple-700'
              }`}
            onClick={sendMessage}
            disabled={sending || !inputMessage.trim() || (isSelectedAIRateLimited && !broadcastMode && !discussionMode)}
            title={discussionMode ? 'Start AI discussion' : broadcastMode ? 'Send to all AIs' : isSelectedAIRateLimited ? `${selectedAI} is rate limited` : 'Send message'}
          >
            {sending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
          </button>
        </div>
        <div className="text-xs text-gray-500 mt-2">
          • Chat history preserved per session
          • Task progress tracking with expandable steps
          • Works with or without file context
        </div>
      </div>
    </div>
  );
};
