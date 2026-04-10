/**
 * ChatSidebarV2 - Modular Chat Sidebar Component
 * Uses new modular components: MessageList, ChatInput, ContextIndicator
 * Features: Full-height sidebar, keyboard shortcuts, SSE streaming, file drop support
 * Supports: Individual, Parallel, Discussion modes (compact sidebar-friendly versions)
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { X, Bot, Trash2, Settings, Loader2, FileText, User, Zap, MessageSquare, Lightbulb, History, PanelLeft, Bookmark, Target, GitBranch } from 'lucide-react';
import type { SSEEvent, AIInfo } from '@/types/chat';
import MessageList from './MessageList';
import ChatInput from './ChatInput';
import ContextIndicator, { type FileContext } from './ContextIndicator';
import StreamingMessage from './StreamingMessage';
import { useChatStore } from '@/stores/chat-store';
import { useStreamingMessage } from '@/hooks/useStreamingMessage';
import type { ToolCall, CodeBlock } from '@/lib/streaming-engine';
import { DiscussionChat } from './modes/DiscussionChat';
import { ParallelChat } from './modes/ParallelChat';
import { AgentChat } from './modes/AgentChat';
import { ConsensusChat } from './modes/ConsensusChat';
import { DelegationChat } from './modes/DelegationChat';
import { chatManager, type ChatMode, type SupervisorDecision } from '@/lib/chat-manager';
import { chatSupervisor } from '@/lib/chat-supervisor';
import type { AIProvider } from '@/lib/nco-client';
import { getSystemPrompt, buildPromptWithContext } from '@/lib/chat-config';
import SessionSidebar from './SessionSidebar';
import CheckpointTimeline from './CheckpointTimeline';
import { useActiveSession, useCheckpoints, type SessionMode } from '@/lib/chat-session-manager';
import { saveModeMessages, loadModeMessages, type ChatMode as StorageChatMode } from '@/lib/mode-chat-storage';
// Use centralized AI provider context for real-time sync
import { useAIProvidersAsAIInfo, type AIInfoFromContext } from '@/context/AIProviderContext';

type SidebarChatMode = 'individual' | 'parallel' | 'discussion' | 'consensus' | 'delegation' | 'agent';

const SIDEBAR_MODES: Array<{
  id: SidebarChatMode;
  name: string;
  icon: React.ReactNode;
  description: string;
}> = [
  { id: 'individual', name: 'Chat', icon: <User className="h-3 w-3" />, description: '1:1 chat' },
  { id: 'parallel', name: 'Parallel', icon: <Zap className="h-3 w-3" />, description: 'Multi-AI' },
  { id: 'discussion', name: 'Discuss', icon: <MessageSquare className="h-3 w-3" />, description: 'AI debate' },
  { id: 'consensus', name: 'Consensus', icon: <Target className="h-3 w-3" />, description: 'AI voting' },
  { id: 'delegation', name: 'Delegate', icon: <GitBranch className="h-3 w-3" />, description: 'Auto assign' },
  { id: 'agent', name: 'Agent', icon: <Bot className="h-3 w-3" />, description: 'Code Agent' },
];

interface ChatSidebarV2Props {
  workspaceId?: string;
  isOpen: boolean;
  onClose: () => void;
  onWidthChange?: (width: number) => void;
  initialContext?: FileContext | null;
}

export default function ChatSidebarV2({
  workspaceId = 'default',
  isOpen,
  onClose,
  onWidthChange,
  initialContext = null,
}: ChatSidebarV2Props) {
  // Store hooks
  const {
    messages,
    addMessage,
    clearMessages,
    setMessages,
    currentContext,
    setContext,
    clearContext,
    selectedAI,
    setSelectedAI,
    isConnected,
    setIsConnected,
    pendingMessages,
    addPendingMessage,
    removePendingMessage,
    sessionTitle,
  } = useChatStore();

  // Get AIs from centralized context (real-time sync with AISettingsPage)
  const {
    availableAIs: contextAIs,
    isLoading: isLoadingAIs,
    refreshProviders,
  } = useAIProvidersAsAIInfo();

  // Convert to AIInfo type for compatibility (cast is safe since AIInfoFromContext matches AIInfo)
  const availableAIs = contextAIs as unknown as AIInfo[];

  // Local state
  const [inputValue, setInputValue] = useState('');
  const [attachedFiles, setAttachedFiles] = useState<File[]>([]);
  const [sidebarWidth, setSidebarWidth] = useState(384);
  const [isResizing, setIsResizing] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);

  // Streaming message hook (Claude Code style)
  const {
    isStreaming: streamingIsActive,
    content: streamingContent,
    displayContent: streamingDisplayContent,
    toolCalls: streamingToolCalls,
    codeBlocks: streamingCodeBlocks,
    thinkingContent,
    ttft,
    error: streamingError,
    isConnected: streamingConnected,
    sendMessage: sendStreamingMessage,
    reset: resetStreaming,
  } = useStreamingMessage({
    workspaceId,
    autoConnect: true,
    typingSpeed: 8, // Faster typing for better UX
    onMessage: useCallback((content: string, messageId: string | null) => {
      // Add streamed message to store when complete
      if (content && !streamingIsActive) {
        addMessage({
          id: messageId || `ai_${Date.now()}`,
          workspaceId,
          role: 'assistant',
          content,
          timestamp: Date.now(),
          metadata: { ai: selectedAI, streaming: true },
        });
      }
    }, [addMessage, workspaceId, selectedAI]),
    onError: useCallback((error: string) => {
      console.error('[ChatV2 Streaming] Error:', error);
      addMessage({
        id: `error_${Date.now()}`,
        workspaceId,
        role: 'assistant',
        content: `Error: ${error}`,
        timestamp: Date.now(),
        metadata: { error: true },
      });
    }, [addMessage, workspaceId]),
  });
  const [chatMode, setChatMode] = useState<SidebarChatMode>(() => {
    const saved = localStorage.getItem('chat_sidebar_mode');
    return (saved as SidebarChatMode) || 'individual';
  });
  const [modeRecommendation, setModeRecommendation] = useState<SupervisorDecision | null>(null);
  const [showRecommendation, setShowRecommendation] = useState(false);
  const [showSessionSidebar, setShowSessionSidebar] = useState(false);
  const [showCheckpoints, setShowCheckpoints] = useState(false);

  const eventSourceRef = useRef<EventSource | null>(null);
  const dropZoneRef = useRef<HTMLDivElement>(null);
  const previousModeRef = useRef<SidebarChatMode>(chatMode);
  const isInitialLoadRef = useRef(true);

  // Session management hooks
  const {
    session: activeSession,
    createSession,
    createCheckpoint,
    rewind,
  } = useActiveSession();
  const checkpoints = useCheckpoints(activeSession?.id || null);

  // Create checkpoint on significant message
  const handleCreateCheckpoint = useCallback((label?: string) => {
    const checkpointLabel = label || `Checkpoint ${new Date().toLocaleTimeString('ko-KR')}`;
    const summary = messages.length > 0
      ? `${messages.length} messages - Last: ${messages[messages.length - 1]?.content?.slice(0, 50)}...`
      : '';
    createCheckpoint({
      type: 'manual',
      label: `${checkpointLabel}${summary ? ` - ${summary}` : ''}`,
    });
  }, [createCheckpoint, messages]);

  // Rewind to checkpoint
  const handleRewindToCheckpoint = useCallback((checkpointId: string, options?: { restoreCode?: boolean; restoreConversation?: boolean }) => {
    rewind(checkpointId, options);
    // After rewinding, we need to sync messages with restored session
    if (activeSession?.messages) {
      setMessages(activeSession.messages);
    }
  }, [rewind, activeSession, setMessages]);

  // Create session for new mode
  const handleCreateSession = useCallback((mode: SessionMode) => {
    createSession({
      mode,
      title: `New ${mode} session`,
    });
    setChatMode(mode as SidebarChatMode);
  }, [createSession]);

  // Initialize context from props
  useEffect(() => {
    if (initialContext) {
      setContext(initialContext);
    }
  }, [initialContext, setContext]);

  // Load persisted width
  useEffect(() => {
    const savedWidth = localStorage.getItem('chat_sidebar_width');
    if (savedWidth) {
      const width = parseInt(savedWidth);
      if (width >= 320 && width <= 800) {
        setSidebarWidth(width);
      }
    }
  }, []);

  // Save width and notify parent
  useEffect(() => {
    localStorage.setItem('chat_sidebar_width', sidebarWidth.toString());
    onWidthChange?.(sidebarWidth);
  }, [sidebarWidth, onWidthChange]);

  // Save chat mode and persist messages when switching modes
  useEffect(() => {
    localStorage.setItem('chat_sidebar_mode', chatMode);
    // Also sync with chatManager
    chatManager.setMode(chatMode as ChatMode);

    // Handle mode switching - save previous mode's messages, load new mode's messages
    if (!isInitialLoadRef.current && previousModeRef.current !== chatMode) {
      // Save current messages to previous mode (using ref to avoid dependency on messages)
      const currentMessages = messages;
      if (currentMessages.length > 0) {
        saveModeMessages(workspaceId, previousModeRef.current as StorageChatMode, currentMessages);
        console.log(`[ChatSidebar] Saved ${currentMessages.length} messages to ${previousModeRef.current} mode`);
      }

      // Load messages for new mode
      const newModeMessages = loadModeMessages(workspaceId, chatMode as StorageChatMode);
      setMessages(newModeMessages);
      console.log(`[ChatSidebar] Loaded ${newModeMessages.length} messages for ${chatMode} mode`);
    }

    previousModeRef.current = chatMode;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatMode, workspaceId]); // Removed messages from deps to prevent infinite loop

  // Load messages on initial mount
  useEffect(() => {
    if (isInitialLoadRef.current) {
      const savedMessages = loadModeMessages(workspaceId, chatMode as StorageChatMode);
      if (savedMessages.length > 0) {
        setMessages(savedMessages);
        console.log(`[ChatSidebar] Initial load: ${savedMessages.length} messages for ${chatMode} mode`);
      }
      isInitialLoadRef.current = false;
    }
  }, [workspaceId, chatMode, setMessages]);

  // Ref to track messages for auto-save without causing re-renders
  const messagesRef = useRef(messages);
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  // Auto-save messages periodically and on unmount (using ref to avoid infinite loops)
  useEffect(() => {
    const saveInterval = setInterval(() => {
      if (messagesRef.current.length > 0) {
        saveModeMessages(workspaceId, chatMode as StorageChatMode, messagesRef.current);
      }
    }, 30000); // Save every 30 seconds

    // Save on unmount
    return () => {
      clearInterval(saveInterval);
      if (messagesRef.current.length > 0) {
        saveModeMessages(workspaceId, chatMode as StorageChatMode, messagesRef.current);
      }
    };
  }, [workspaceId, chatMode]); // Removed messages from deps - using ref instead

  // Memoize AI IDs to prevent unnecessary re-renders
  const availableAIIds = availableAIs.map(ai => ai.id).join(',');
  const healthyAICount = availableAIs.filter(ai => ai.isRunning && !ai.isRateLimited && ai.id !== 'auto').length;

  // Auto-recommend mode based on input (debounced)
  useEffect(() => {
    if (!inputValue.trim() || inputValue.length < 10) {
      setModeRecommendation(null);
      setShowRecommendation(false);
      return;
    }

    const timeoutId = setTimeout(() => {
      const healthyAIs = availableAIs
        .filter(ai => ai.isRunning && !ai.isRateLimited && ai.id !== 'auto')
        .map(ai => ai.id as AIProvider);
      const rateLimitedAIsList = availableAIs
        .filter(ai => ai.isRateLimited)
        .map(ai => ai.id as AIProvider);

      const recommendation = chatSupervisor.analyzePrompt(inputValue, {
        prompt: inputValue,
        availableAIs: healthyAIs,
        rateLimitedAIs: rateLimitedAIsList,
        workspace: workspaceId,
        selectedFile: currentContext?.filePath,
        messageCount: messages.length,
      });

      // Only show if different from current mode and confidence is high
      if (recommendation.recommendedMode !== chatMode && recommendation.confidence >= 0.7) {
        setModeRecommendation(recommendation);
        setShowRecommendation(true);
      } else {
        setModeRecommendation(null);
        setShowRecommendation(false);
      }
    }, 500); // Debounce 500ms

    return () => clearTimeout(timeoutId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inputValue, availableAIIds, healthyAICount, chatMode, workspaceId, currentContext?.filePath, messages.length]);

  // Apply recommended mode
  const applyRecommendedMode = useCallback(() => {
    if (modeRecommendation) {
      setChatMode(modeRecommendation.recommendedMode as SidebarChatMode);
      setShowRecommendation(false);
    }
  }, [modeRecommendation]);

  // Keyboard shortcuts
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Cmd/Ctrl + L to toggle sidebar
      if ((e.metaKey || e.ctrlKey) && e.key === 'l') {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Resize handling
  const handleMouseDown = (e: React.MouseEvent) => {
    setIsResizing(true);
    e.preventDefault();
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing) return;
      const newWidth = window.innerWidth - e.clientX;
      if (newWidth >= 320 && newWidth <= 800) {
        setSidebarWidth(newWidth);
      }
    };

    const handleMouseUp = () => {
      setIsResizing(false);
    };

    if (isResizing) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = 'ew-resize';
      document.body.style.userSelect = 'none';
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, [isResizing]);

  // AIs are now loaded from AIProviderContext - no local loadAIs needed
  // refreshProviders() can be called to trigger a refresh from the context

  // Load messages
  const loadMessages = useCallback(async () => {
    try {
      const response = await fetch(`/api/chat/messages?workspace=${workspaceId}&limit=50`);
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setMessages(data.messages);
        }
      }
    } catch (error) {
      console.error('[ChatV2] Failed to load messages:', error);
    }
  }, [workspaceId, setMessages]);

  // Setup SSE connection
  useEffect(() => {
    if (!isOpen) return;

    loadMessages();
    // AIs are now loaded from AIProviderContext automatically

    const eventSource = new EventSource(`/api/chat/stream?workspace=${workspaceId}`);
    eventSourceRef.current = eventSource;

    eventSource.onopen = () => {
      console.log('[ChatV2 SSE] Connected');
      setIsConnected(true);
    };

    eventSource.onmessage = (event) => {
      try {
        const data: SSEEvent = JSON.parse(event.data);

        switch (data.type) {
          case 'message':
            if (data.message) {
              addMessage(data.message);
              // Remove from pending if matches
              if (data.message.metadata?.taskId) {
                removePendingMessage(data.message.metadata.taskId);
              }
              // Reset streaming state handled by useStreamingMessage hook
              resetStreaming();
            }
            break;

          case 'cleared':
            clearMessages();
            break;

          case 'error':
            console.error('[ChatV2 SSE] Error:', data.error);
            break;
        }
      } catch (error) {
        console.error('[ChatV2 SSE] Failed to parse message:', error);
      }
    };

    eventSource.onerror = () => {
      console.error('[ChatV2 SSE] Connection error');
      setIsConnected(false);
    };

    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
        eventSourceRef.current = null;
      }
      setIsConnected(false);
    };
  }, [isOpen, workspaceId, loadMessages, addMessage, clearMessages, removePendingMessage, setIsConnected, resetStreaming]);

  // AIs are now refreshed automatically by AIProviderContext (every 30s)
  // No local periodic refresh needed

  // Send message
  const handleSend = async () => {
    if (!inputValue.trim() && attachedFiles.length === 0) return;

    const content = inputValue.trim();
    setInputValue('');
    setAttachedFiles([]);

    // Add user message immediately BEFORE API call
    addMessage({
      id: `user_${Date.now()}`,
      workspaceId,
      role: 'user',
      content: content,
      timestamp: Date.now(),
    });

    // Build message with Korean system prompt and context
    const previousMessages = messages.slice(-10).map(m => ({
      role: m.role,
      content: m.content,
    }));
    const fullMessage = buildPromptWithContext(content, 'individual', previousMessages);

    try {
      const response = await fetch('/api/chat/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspace: workspaceId,
          message: fullMessage,
          ai: selectedAI,
          metadata: { language: 'ko', originalMessage: content },
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to send message');
      }

      // NCO Gateway returns {id, response, latency} - add the AI response
      if (data.response) {
        addMessage({
          id: data.id || `ai_${Date.now()}`,
          workspaceId,
          role: 'assistant',
          content: data.response,
          timestamp: Date.now(),
          metadata: { ai: selectedAI, latency: data.latency },
        });
      }
    } catch (error) {
      console.error('[ChatV2] Failed to send message:', error);
      addMessage({
        id: `error_${Date.now()}`,
        workspaceId,
        role: 'assistant',
        content: `Error: ${error instanceof Error ? error.message : 'Failed to send message'}`,
        timestamp: Date.now(),
        metadata: { error: true },
      });
    }
  };

  // Clear chat
  const handleClear = async () => {
    if (!confirm('Clear all messages? This cannot be undone.')) return;

    try {
      const response = await fetch(`/api/chat/messages?workspace=${workspaceId}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        clearMessages();
      }
    } catch (error) {
      console.error('[ChatV2] Failed to clear messages:', error);
    }
  };

  // Apply code to editor (placeholder)
  const handleApplyCode = useCallback((code: string, language: string) => {
    console.log('[ChatV2] Apply code:', { code, language });
    // TODO: Implement editor integration
    alert(`Apply code feature coming soon!\nLanguage: ${language}\nCode length: ${code.length}`);
  }, []);

  // File attachments
  const handleFileAttach = (files: File[]) => {
    setAttachedFiles((prev) => [...prev, ...files]);
  };

  const handleRemoveFile = (index: number) => {
    setAttachedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  // Get mention options from available AIs
  const mentionOptions = availableAIs
    .filter((ai) => ai.isRunning)
    .map((ai) => ({
      id: ai.id,
      name: ai.name,
      color: ai.color,
    }));

  // Handle file drop from FileTree
  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();

    // Check if this is a file-tree-item
    const hasFileTreeItem = e.dataTransfer.types.includes('application/json');
    if (hasFileTreeItem) {
      e.dataTransfer.dropEffect = 'copy';
      setIsDragOver(true);
    }
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();

    // Only set to false if leaving the drop zone entirely
    const rect = dropZoneRef.current?.getBoundingClientRect();
    if (rect) {
      const x = e.clientX;
      const y = e.clientY;
      if (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) {
        setIsDragOver(false);
      }
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    try {
      const jsonData = e.dataTransfer.getData('application/json');
      if (jsonData) {
        const data = JSON.parse(jsonData);
        if (data.type === 'file-tree-item') {
          // Set context for the dropped file
          const fileContext: FileContext = {
            filePath: data.path,
            fileName: data.name,
            language: getLanguageFromPath(data.path),
          };
          setContext(fileContext);

          // Optionally add file path to input
          const currentValue = inputValue.trim();
          const newValue = currentValue
            ? `${currentValue}\n\nFile: ${data.path}`
            : `File: ${data.path}`;
          setInputValue(newValue);
        }
      }
    } catch (error) {
      console.error('[ChatSidebarV2] Failed to process dropped file:', error);
    }
  }, [inputValue, setContext]);

  // Helper to get language from file path
  const getLanguageFromPath = (path: string): string | undefined => {
    const ext = path.split('.').pop()?.toLowerCase();
    const languageMap: Record<string, string> = {
      ts: 'typescript',
      tsx: 'typescript',
      js: 'javascript',
      jsx: 'javascript',
      py: 'python',
      go: 'go',
      rs: 'rust',
      java: 'java',
      json: 'json',
      md: 'markdown',
      css: 'css',
      html: 'html',
      yml: 'yaml',
      yaml: 'yaml',
      sh: 'shell',
      bash: 'shell',
    };
    return ext ? languageMap[ext] : undefined;
  };

  if (!isOpen) return null;

  return (
    <div
      ref={dropZoneRef}
      className={`fixed inset-y-0 right-0 bg-background border-l shadow-2xl z-50 flex flex-col transition-all overflow-hidden ${
        isDragOver ? 'ring-2 ring-primary ring-inset' : ''
      }`}
      style={{ width: `${sidebarWidth}px` }}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Drop overlay */}
      {isDragOver && (
        <div className="absolute inset-0 bg-primary/10 z-50 flex items-center justify-center pointer-events-none">
          <div className="bg-background border-2 border-dashed border-primary rounded-lg p-6 text-center">
            <FileText className="h-12 w-12 mx-auto mb-2 text-primary" />
            <p className="font-medium text-primary">Drop file to add context</p>
            <p className="text-sm text-muted-foreground mt-1">File reference will be added to chat</p>
          </div>
        </div>
      )}

      {/* Resize handle */}
      <div
        className="absolute left-0 top-0 bottom-0 w-1 hover:w-1.5 bg-border hover:bg-primary cursor-ew-resize transition-all"
        onMouseDown={handleMouseDown}
      />

      {/* Header */}
      <div className="flex items-center justify-between p-3 border-b bg-muted/50">
        <div className="flex items-center gap-2">
          <Bot className="h-5 w-5 text-primary" />
          <div className="flex flex-col">
            <h2 className="font-semibold text-sm">{sessionTitle}</h2>
            {isConnected && (
              <span className="flex items-center gap-1 text-xs text-green-600 dark:text-green-400">
                <span className="h-1.5 w-1.5 bg-green-500 rounded-full animate-pulse" />
                Connected
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setShowSessionSidebar(!showSessionSidebar)}
            className={`p-1.5 hover:bg-muted rounded-md transition-colors ${showSessionSidebar ? 'bg-primary/10 text-primary' : ''}`}
            title="Session history"
          >
            <PanelLeft className="h-4 w-4" />
          </button>
          <button
            onClick={() => setShowCheckpoints(!showCheckpoints)}
            className={`p-1.5 hover:bg-muted rounded-md transition-colors ${showCheckpoints ? 'bg-primary/10 text-primary' : ''}`}
            title="Checkpoints"
          >
            <History className="h-4 w-4" />
          </button>
          <button
            onClick={() => handleCreateCheckpoint()}
            className="p-1.5 hover:bg-muted rounded-md transition-colors"
            title="Create checkpoint"
          >
            <Bookmark className="h-4 w-4" />
          </button>
          <button
            onClick={() => alert('Settings coming soon!')}
            className="p-1.5 hover:bg-muted rounded-md transition-colors"
            title="Settings"
          >
            <Settings className="h-4 w-4" />
          </button>
          <button
            onClick={handleClear}
            className="p-1.5 hover:bg-destructive/10 text-destructive rounded-md transition-colors"
            title="Clear chat"
          >
            <Trash2 className="h-4 w-4" />
          </button>
          <button
            onClick={onClose}
            className="p-1.5 hover:bg-muted rounded-md transition-colors"
            title="Close (Cmd/Ctrl+L)"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Mode Selector - Compact tabs */}
      <div className="flex border-b bg-muted/20">
        {SIDEBAR_MODES.map((mode) => (
          <button
            key={mode.id}
            onClick={() => setChatMode(mode.id)}
            className={`flex-1 flex items-center justify-center gap-1.5 px-2 py-2 text-xs font-medium transition-all ${
              chatMode === mode.id
                ? 'bg-primary text-primary-foreground'
                : 'hover:bg-muted text-muted-foreground'
            }`}
            title={mode.description}
          >
            {mode.icon}
            <span>{mode.name}</span>
          </button>
        ))}
      </div>

      {/* Mode Recommendation Banner */}
      {showRecommendation && modeRecommendation && (
        <div className="mx-3 mt-2 p-2 bg-gradient-to-r from-purple-500/20 to-blue-500/20 border border-purple-500/30 rounded-lg animate-in slide-in-from-top-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <Lightbulb className="w-4 h-4 text-purple-400 shrink-0" />
              <p className="text-xs text-purple-200 truncate">
                Try <span className="font-semibold">{modeRecommendation.recommendedMode}</span> mode
              </p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                onClick={applyRecommendedMode}
                className="px-2 py-0.5 text-xs bg-purple-600 hover:bg-purple-700 text-white rounded transition-colors"
              >
                Switch
              </button>
              <button
                onClick={() => setShowRecommendation(false)}
                className="p-0.5 hover:bg-white/10 rounded"
              >
                <X className="w-3 h-3 text-muted-foreground" />
              </button>
            </div>
          </div>
          <p className="text-xs text-muted-foreground mt-1 pl-6 truncate">
            {modeRecommendation.reasoning}
          </p>
        </div>
      )}

      {/* Mode-specific content - flex-1 min-h-0 for proper scrolling */}
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      {chatMode === 'individual' ? (
        <>
          {/* AI Selector - Only for Individual mode */}
          <div className="p-3 border-b bg-muted/30">
            <div className="mb-2">
              <span className="text-xs font-medium text-muted-foreground">AI Model</span>
            </div>
            {isLoadingAIs ? (
              <div className="flex items-center justify-center py-2">
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <select
                value={selectedAI}
                onChange={(e) => setSelectedAI(e.target.value)}
                className="w-full px-3 py-2 rounded-lg text-sm bg-background border border-border hover:border-primary/50 transition-colors"
              >
                <option value="auto">Auto (Smart Selection)</option>
                {availableAIs
                  .filter((ai) => ai.isRunning)
                  .map((ai) => (
                    <option key={ai.id} value={ai.id}>
                      {ai.name} {ai.queueSize > 0 ? `(Queue: ${ai.queueSize})` : ''}
                    </option>
                  ))}
              </select>
            )}
          </div>

          {/* Context Indicator */}
          {currentContext && (
            <div className="px-4 pt-3">
              <ContextIndicator
                context={currentContext}
                onClear={clearContext}
                onChange={() => alert('Change context coming soon!')}
              />
            </div>
          )}

          {/* Messages */}
          <MessageList
            messages={messages}
            isStreaming={streamingIsActive}
            streamingContent={streamingDisplayContent}
            onApplyCode={handleApplyCode}
            className="flex-1"
          />

          {/* Active Streaming Message (Claude Code style) */}
          {streamingIsActive && (
            <div className="px-4 pb-2">
              <StreamingMessage
                content={streamingContent}
                displayContent={streamingDisplayContent}
                isStreaming={streamingIsActive}
                toolCalls={streamingToolCalls}
                codeBlocks={streamingCodeBlocks}
                thinkingContent={thinkingContent}
                ai={selectedAI}
                ttft={ttft}
                error={streamingError}
                onApplyCode={handleApplyCode}
                onDiffCode={(code, language, filePath) => {
                  console.log('[ChatV2] Diff code:', { code, language, filePath });
                  // TODO: Implement diff view
                }}
              />
            </div>
          )}

          {/* Input */}
          <div className="p-4 border-t bg-muted/30">
            <ChatInput
              value={inputValue}
              onChange={setInputValue}
              onSend={handleSend}
              onFileAttach={handleFileAttach}
              disabled={!isConnected || pendingMessages.size > 0}
              placeholder={`Message ${selectedAI}...`}
              attachedFiles={attachedFiles}
              onRemoveFile={handleRemoveFile}
              availableMentions={mentionOptions}
            />
          </div>
        </>
      ) : chatMode === 'parallel' ? (
        <ParallelChat availableAIs={availableAIs} />
      ) : chatMode === 'discussion' ? (
        <DiscussionChat availableAIs={availableAIs} />
      ) : chatMode === 'consensus' ? (
        <ConsensusChat availableAIs={availableAIs} />
      ) : chatMode === 'delegation' ? (
        <DelegationChat availableAIs={availableAIs} />
      ) : chatMode === 'agent' ? (
        <AgentChat availableAIs={availableAIs} />
      ) : null}
      </div>

      {/* Checkpoint Timeline Panel */}
      {showCheckpoints && (
        <div className="absolute right-full top-0 bottom-0 w-72 bg-background border-r shadow-lg overflow-y-auto">
          <div className="p-3 border-b flex items-center justify-between">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <History className="h-4 w-4" />
              Checkpoints
            </h3>
            <button
              onClick={() => setShowCheckpoints(false)}
              className="p-1 hover:bg-muted rounded"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="p-3">
            <CheckpointTimeline
              checkpoints={checkpoints}
              currentMessageIndex={messages.length}
              onRewind={handleRewindToCheckpoint}
              compact
            />
          </div>
        </div>
      )}

      {/* Session Sidebar Panel */}
      {showSessionSidebar && (
        <div className="absolute right-full top-0 bottom-0">
          <SessionSidebar
            onSessionSelect={(sessionId) => {
              console.log('Session selected:', sessionId);
              setShowSessionSidebar(false);
            }}
            onCreateSession={handleCreateSession}
          />
        </div>
      )}
    </div>
  );
}
