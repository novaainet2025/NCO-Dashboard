/**
 * UnifiedChatInterface - Main Chat Component with 5 Modes
 * Supports: Individual, Parallel, Discussion, Consensus, Delegation
 */

import React, { useState, useEffect, useCallback, useMemo, useRef, lazy, Suspense } from 'react';
import { X, Bot } from 'lucide-react';
import { ChatModeSelector, type ChatMode } from './ChatModeSelector';
import type { AIProvider } from '@/lib/nco-client';
import type { AIInfo } from '@/types/chat';

// Mode components - Lazy loaded for performance (P0 optimization)
const IndividualChat = lazy(() => import('./modes/IndividualChat').then(m => ({ default: m.IndividualChat })));
const ParallelChat = lazy(() => import('./modes/ParallelChat').then(m => ({ default: m.ParallelChat })));
const DiscussionChat = lazy(() => import('./modes/DiscussionChat').then(m => ({ default: m.DiscussionChat })));
const ConsensusChat = lazy(() => import('./modes/ConsensusChat').then(m => ({ default: m.ConsensusChat })));
const DelegationChat = lazy(() => import('./modes/DelegationChat').then(m => ({ default: m.DelegationChat })));
const AgentChat = lazy(() => import('./modes/AgentChat').then(m => ({ default: m.AgentChat })));
const UnifiedAgentMode = lazy(() => import('./modes/UnifiedAgentMode').then(m => ({ default: m.UnifiedAgentMode })));

// Loading fallback for chat modes
const ChatModeLoader = () => (
  <div className="flex items-center justify-center h-full">
    <div className="flex flex-col items-center gap-2">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      <span className="text-sm text-muted-foreground">Loading chat mode...</span>
    </div>
  </div>
);

interface UnifiedChatInterfaceProps {
  isOpen?: boolean;
  onClose?: () => void;
  initialMode?: ChatMode;
}

export const UnifiedChatInterface: React.FC<UnifiedChatInterfaceProps> = ({
  isOpen = true,
  onClose,
  initialMode = 'individual'
}) => {
  const [currentMode, setCurrentMode] = useState<ChatMode>(initialMode);
  // 🔥 sessionStorage에서 이전 선택 AI 복원
  const [selectedAI, setSelectedAI] = useState<AIProvider>(() => {
    try {
      const saved = sessionStorage.getItem('nco-selected-ai');
      return (saved as AIProvider) || 'gemini';
    } catch {
      return 'gemini';
    }
  });
  const [availableAIs, setAvailableAIs] = useState<AIInfo[]>([]);
  const [isLoadingAIs, setIsLoadingAIs] = useState(true);

  // 🔥 초기 AI 선택 완료 여부 추적 (sessionStorage에 저장된 경우 true)
  const hasInitialAISelection = useRef((() => {
    try {
      return !!sessionStorage.getItem('nco-selected-ai');
    } catch {
      return false;
    }
  })());

  // Load available AIs
  const loadAIs = useCallback(async () => {
    try {
      const response = await fetch('/api/chat/ais');
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setAvailableAIs(data.ais);

          // 🔥 최초 로드 시에만 AI 자동 선택 (사용자 선택 유지)
          if (!hasInitialAISelection.current && data.ais.length > 0) {
            const firstAvailable = data.ais.find((ai: AIInfo) =>
              ai.isRunning && !ai.isRateLimited && ai.id !== 'auto'
            );
            if (firstAvailable) {
              setSelectedAI(firstAvailable.id as AIProvider);
              hasInitialAISelection.current = true;
            }
          }

          // 🔥 선택된 AI가 rate limited이면 자동으로 사용 가능한 AI로 전환
          const currentSelectedAI = data.ais.find((ai: AIInfo) => ai.id === selectedAI);
          if (currentSelectedAI?.isRateLimited) {
            const firstAvailable = data.ais.find((ai: AIInfo) =>
              ai.isRunning && !ai.isRateLimited && ai.id !== 'auto'
            );
            if (firstAvailable) {
              // [REMOVED] console.log(`[UnifiedChat] ${selectedAI} is rate limited, switching to ${firstAvailable.id}`);
              setSelectedAI(firstAvailable.id as AIProvider);
            }
          }
        }
      }
    } catch (error) {
      // [REMOVED] console.error('[UnifiedChat] Failed to load AIs:', error);
    } finally {
      setIsLoadingAIs(false);
    }
  }, [selectedAI]);

  useEffect(() => {
    if (isOpen) {
      loadAIs();
      // 🔥 자동 새로고침 비활성화 - 채팅 내용 유지를 위해 초기 로드만 수행
      // const interval = setInterval(loadAIs, 10000);
      // return () => clearInterval(interval);
    }
  }, [isOpen, loadAIs]);

  // 🔥 선택된 AI를 sessionStorage에 저장
  useEffect(() => {
    try {
      sessionStorage.setItem('nco-selected-ai', selectedAI);
    } catch (e) {
      // [REMOVED] console.warn('[UnifiedChat] Failed to save selected AI:', e);
    }
  }, [selectedAI]);

  // Update URL query parameter when mode changes
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('mode', currentMode);
      window.history.replaceState({}, '', url.toString());
    }
  }, [currentMode]);

  // Read initial mode from URL
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const modeParam = params.get('mode') as ChatMode | null;
      if (modeParam && ['individual', 'parallel', 'discussion', 'consensus', 'delegation', 'agent', 'unified'].includes(modeParam)) {
        setCurrentMode(modeParam);
      }
    }
  }, []);

  // 활성화된 AI 목록 (unified 모드용)
  const enabledAIs = useMemo(() => {
    return availableAIs
      .filter(ai => ai.isRunning && !ai.isRateLimited && ai.id !== 'auto')
      .map(ai => ai.id as AIProvider);
  }, [availableAIs]);

  // 🔥 사용자가 수동으로 AI 변경 시 초기 선택 완료로 표시
  const handleAIChange = useCallback((ai: AIProvider) => {
    hasInitialAISelection.current = true;
    setSelectedAI(ai);
  }, []);

  const renderMode = () => {
    switch (currentMode) {
      case 'individual':
        return (
          <IndividualChat
            selectedAI={selectedAI}
            availableAIs={availableAIs}
            onAIChange={handleAIChange}
          />
        );

      case 'parallel':
        return <ParallelChat availableAIs={availableAIs} />;

      case 'discussion':
        return <DiscussionChat availableAIs={availableAIs} />;

      case 'consensus':
        return <ConsensusChat availableAIs={availableAIs} />;

      case 'delegation':
        return <DelegationChat availableAIs={availableAIs} />;

      case 'agent':
        return <AgentChat availableAIs={availableAIs} />;

      case 'unified':
        return (
          <UnifiedAgentMode
            enabledAIs={enabledAIs}
            onResult={(result) => {
              // [REMOVED] console.log('[Unified Mode] Result:', result);
            }}
          />
        );

      default:
        return null;
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-background z-50 flex flex-col" data-testid="unified-chat-interface">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b bg-muted/50" data-testid="chat-header">
        <div className="flex items-center gap-2">
          <Bot className="h-5 w-5 text-primary" />
          <h1 className="font-semibold text-lg">Unified Chat Interface</h1>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            className="p-2 hover:bg-muted rounded-md transition-colors"
            aria-label="Close chat"
            data-testid="chat-close-button"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Mode Selector */}
      <ChatModeSelector currentMode={currentMode} onModeChange={setCurrentMode} />

      {/* Chat Mode Content */}
      <div className="flex-1 overflow-hidden">
        {isLoadingAIs ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
              <p className="text-muted-foreground">Loading AI providers...</p>
            </div>
          </div>
        ) : availableAIs.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <Bot className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p className="text-muted-foreground">No AI providers available</p>
              <p className="text-sm text-muted-foreground mt-2">
                Please start at least one AI daemon
              </p>
            </div>
          </div>
        ) : (
          <Suspense fallback={<ChatModeLoader />}>
            {renderMode()}
          </Suspense>
        )}
      </div>
    </div>
  );
};
