/**
 * Merge Discussion Modal
 *
 * 여러 세션을 선택하여 통합 토론을 시작하는 모달
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Play,
  MessageSquare,
  Users,
  Zap,
  Bot,
  FileText,
  ListEnd,
  Info,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import type { SessionListItem, SessionMode } from '@/lib/chat-session-manager';
import type { AIProvider } from '@/types/ai-provider';
import {
  buildMergedContext,
  type ContextMode,
  type MergedContext,
} from '@/lib/session-context-builder';
import { chatLogger } from '@/lib/logger';

// ============================================================================
// Types
// ============================================================================

interface MergeDiscussionModalProps {
  selectedSessions: SessionListItem[];
  onStart: (config: MergeDiscussionConfig) => void;
  onClose: () => void;
}

export interface MergeDiscussionConfig {
  topic: string;
  participants: AIProvider[];
  contextMode: ContextMode;
  lastNCount: number;
  mergedContext: MergedContext;
  sessionIds: string[];
}

// ============================================================================
// Constants
// ============================================================================

// Default mode config for fallback
const DEFAULT_MODE: { icon: React.ReactNode; color: string; label: string } = {
  icon: <Users className="h-3.5 w-3.5" />,
  color: 'text-green-500',
  label: '토론',
};

const MODE_CONFIG: Record<string, { icon: React.ReactNode; color: string; label: string }> = {
  individual: { icon: <MessageSquare className="h-3.5 w-3.5" />, color: 'text-blue-500', label: '채팅' },
  parallel: { icon: <Zap className="h-3.5 w-3.5" />, color: 'text-yellow-500', label: '병렬' },
  discussion: { icon: <Users className="h-3.5 w-3.5" />, color: 'text-green-500', label: '토론' },
  agent: { icon: <Bot className="h-3.5 w-3.5" />, color: 'text-purple-500', label: '에이전트' },
  consensus: { icon: <Users className="h-3.5 w-3.5" />, color: 'text-orange-500', label: '합의' },
  delegation: { icon: <Users className="h-3.5 w-3.5" />, color: 'text-cyan-500', label: '위임' },
  collaboration: { icon: <Users className="h-3.5 w-3.5" />, color: 'text-pink-500', label: '협업' },
  workflow: { icon: <Zap className="h-3.5 w-3.5" />, color: 'text-indigo-500', label: '워크플로우' },
};

// Helper to safely get mode config
function getModeConfig(mode: string | undefined | null): { icon: React.ReactNode; color: string; label: string } {
  if (!mode) return DEFAULT_MODE;
  return MODE_CONFIG[mode] || DEFAULT_MODE;
}

const DEFAULT_AIS: AIProvider[] = ['claude-code', 'gemini', 'codex'];

const AI_OPTIONS: { id: AIProvider; name: string; color: string }[] = [
  { id: 'claude-code', name: 'Claude Code', color: 'bg-orange-500' },
  { id: 'gemini', name: 'Gemini', color: 'bg-blue-500' },
  { id: 'gemini-api', name: 'Gemini API', color: 'bg-blue-400' },
  { id: 'codex', name: 'Codex', color: 'bg-green-500' },
  { id: 'ollama', name: 'Ollama', color: 'bg-purple-500' },
  { id: 'copilot', name: 'Copilot', color: 'bg-gray-500' },
  { id: 'cursor-agent', name: 'Cursor', color: 'bg-cyan-500' },
  { id: 'aider', name: 'Aider', color: 'bg-pink-500' },
  { id: 'opencode', name: 'OpenCode', color: 'bg-yellow-500' },
];

const CONTEXT_MODES: { id: ContextMode; label: string; description: string; icon: React.ReactNode }[] = [
  {
    id: 'full',
    label: '전체 메시지',
    description: '모든 대화 내용 포함',
    icon: <FileText className="h-4 w-4" />,
  },
  {
    id: 'summary',
    label: '요약',
    description: '각 세션의 요약만 포함',
    icon: <Info className="h-4 w-4" />,
  },
  {
    id: 'lastN',
    label: '최근 메시지',
    description: '각 세션의 최근 N개 메시지',
    icon: <ListEnd className="h-4 w-4" />,
  },
];

// ============================================================================
// Component
// ============================================================================

export default function MergeDiscussionModal({
  selectedSessions,
  onStart,
  onClose,
}: MergeDiscussionModalProps) {
  // Debug logging
  chatLogger.debug('[MergeDiscussionModal] Received selectedSessions:', selectedSessions);

  // Ensure selectedSessions is always an array
  const validSessions = useMemo(() => {
    chatLogger.debug('[MergeDiscussionModal] Processing sessions...');
    if (!selectedSessions || !Array.isArray(selectedSessions)) {
      chatLogger.debug('[MergeDiscussionModal] Invalid selectedSessions, returning empty');
      return [];
    }
    const filtered = selectedSessions.filter((s) => {
      const isValid = s && typeof s === 'object' && s.id;
      if (!isValid) {
        chatLogger.debug('[MergeDiscussionModal] Filtered out invalid session:', s);
      }
      return isValid;
    });
    chatLogger.debug('[MergeDiscussionModal] Valid sessions:', filtered);
    return filtered;
  }, [selectedSessions]);

  // State
  const [topic, setTopic] = useState('');
  const [participants, setParticipants] = useState<AIProvider[]>(DEFAULT_AIS);
  const [contextMode, setContextMode] = useState<ContextMode>('lastN');
  const [lastNCount, setLastNCount] = useState(10);
  const [isBuilding, setIsBuilding] = useState(false);
  const [mergedContext, setMergedContext] = useState<MergedContext | null>(null);
  const [error, setError] = useState<string | null>(null);

  // 자동 주제 생성
  const autoTopic = useMemo(() => {
    if (validSessions.length === 0) return '새 토론';
    if (validSessions.length === 1) {
      const firstSession = validSessions[0];
      const title = firstSession?.title || `세션 ${firstSession?.id?.slice(0, 8) || 'unknown'}`;
      return `${title} 기반 토론`;
    }
    return `${validSessions.length}개 세션 통합 토론`;
  }, [validSessions]);

  // 컨텍스트 미리보기 빌드
  useEffect(() => {
    const buildContext = async () => {
      if (validSessions.length === 0) return;

      setIsBuilding(true);
      setError(null);

      try {
        const sessionIds = validSessions.map((s) => s.id).filter(Boolean);
        if (sessionIds.length === 0) {
          setError('유효한 세션이 없습니다');
          return;
        }
        const context = await buildMergedContext({
          sessionIds,
          contextMode,
          lastNCount,
        });
        setMergedContext(context);
      } catch (err) {
        chatLogger.error('[MergeDiscussionModal] Context build error:', err);
        setError(err instanceof Error ? err.message : '컨텍스트 빌드 실패');
      } finally {
        setIsBuilding(false);
      }
    };

    buildContext();
  }, [validSessions, contextMode, lastNCount]);

  // AI 토글
  const toggleAI = (aiId: AIProvider) => {
    setParticipants((prev) =>
      prev.includes(aiId) ? prev.filter((id) => id !== aiId) : [...prev, aiId]
    );
  };

  // 시작
  const handleStart = () => {
    if (!mergedContext || participants.length < 2) return;

    const sessionIds = validSessions.map((s) => s.id).filter(Boolean);
    if (sessionIds.length === 0) {
      setError('유효한 세션이 없습니다');
      return;
    }

    onStart({
      topic: topic || autoTopic,
      participants,
      contextMode,
      lastNCount,
      mergedContext,
      sessionIds,
    });
  };

  const isValid = participants.length >= 2 && mergedContext && !isBuilding && validSessions.length > 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />

      {/* Modal */}
      <div className="relative w-full max-w-2xl max-h-[90vh] bg-background border border-border rounded-xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-muted/30">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <Users className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h2 className="text-lg font-semibold">통합 토론 시작</h2>
              <p className="text-sm text-muted-foreground">
                {validSessions.length}개 세션 선택됨
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-muted rounded-lg transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* 선택된 세션 */}
          <div>
            <h3 className="text-sm font-medium mb-3">선택된 세션</h3>
            <div className="flex flex-wrap gap-2">
              {validSessions.length === 0 ? (
                <p className="text-sm text-muted-foreground">선택된 세션이 없습니다</p>
              ) : (
                validSessions.map((session) => {
                  if (!session) return null;
                  const modeConfig = getModeConfig(session.mode);
                  const sessionTitle = session.title || `세션 ${session.id?.slice(0, 8) || 'unknown'}`;
                  const messageCount = session.messageCount ?? 0;
                  return (
                    <div
                      key={session.id || Math.random()}
                      className="flex items-center gap-2 px-3 py-1.5 bg-muted rounded-lg text-sm"
                    >
                      <span className={modeConfig.color}>{modeConfig.icon}</span>
                      <span className="truncate max-w-[150px]">{sessionTitle}</span>
                      <span className="text-muted-foreground">({messageCount})</span>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* 토론 주제 */}
          <div>
            <label className="block text-sm font-medium mb-2">토론 주제</label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder={autoTopic}
              className="w-full px-4 py-2.5 bg-muted/50 border border-border rounded-lg focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all"
            />
          </div>

          {/* AI 참여자 선택 */}
          <div>
            <label className="block text-sm font-medium mb-2">
              AI 참여자 선택 (최소 2명)
            </label>
            <div className="flex flex-wrap gap-2">
              {AI_OPTIONS.map((ai) => (
                <button
                  key={ai.id}
                  onClick={() => toggleAI(ai.id)}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                    participants.includes(ai.id)
                      ? `${ai.color} text-white shadow-md`
                      : 'bg-muted hover:bg-muted/80'
                  }`}
                >
                  {participants.includes(ai.id) && '✓ '}
                  {ai.name}
                </button>
              ))}
            </div>
            {participants.length < 2 && (
              <p className="mt-2 text-sm text-destructive flex items-center gap-1">
                <AlertCircle className="h-3.5 w-3.5" />
                최소 2개 이상의 AI를 선택해주세요
              </p>
            )}
          </div>

          {/* 컨텍스트 모드 */}
          <div>
            <label className="block text-sm font-medium mb-2">컨텍스트 포함 방식</label>
            <div className="grid grid-cols-3 gap-2">
              {CONTEXT_MODES.map((mode) => (
                <button
                  key={mode.id}
                  onClick={() => setContextMode(mode.id)}
                  className={`flex flex-col items-center gap-1 p-3 rounded-lg border transition-all ${
                    contextMode === mode.id
                      ? 'border-primary bg-primary/10'
                      : 'border-border hover:border-muted-foreground'
                  }`}
                >
                  <span className={contextMode === mode.id ? 'text-primary' : 'text-muted-foreground'}>
                    {mode.icon}
                  </span>
                  <span className="text-sm font-medium">{mode.label}</span>
                  <span className="text-xs text-muted-foreground text-center">
                    {mode.description}
                  </span>
                </button>
              ))}
            </div>

            {/* lastN 개수 설정 */}
            {contextMode === 'lastN' && (
              <div className="mt-3 flex items-center gap-3">
                <label className="text-sm text-muted-foreground">최근 메시지 수:</label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={lastNCount}
                  onChange={(e) => setLastNCount(parseInt(e.target.value) || 10)}
                  className="w-20 px-3 py-1.5 bg-muted/50 border border-border rounded-lg text-center"
                />
              </div>
            )}
          </div>

          {/* 컨텍스트 미리보기 */}
          <div>
            <label className="block text-sm font-medium mb-2">컨텍스트 미리보기</label>
            <div className="p-4 bg-muted/30 border border-border rounded-lg">
              {isBuilding ? (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  컨텍스트 빌드 중...
                </div>
              ) : error ? (
                <div className="text-destructive flex items-center gap-2">
                  <AlertCircle className="h-4 w-4" />
                  {error}
                </div>
              ) : mergedContext ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-4 text-sm">
                    <span className="flex items-center gap-1 text-green-500">
                      <CheckCircle2 className="h-4 w-4" />
                      세션: {mergedContext.sessions.length}개
                    </span>
                    <span className="text-muted-foreground">
                      메시지: {mergedContext.totalMessages}개
                    </span>
                    <span className="text-muted-foreground">
                      ~{mergedContext.estimatedTokens.toLocaleString()} 토큰
                    </span>
                  </div>

                  <div className="max-h-32 overflow-y-auto text-xs text-muted-foreground bg-background/50 p-2 rounded border">
                    <pre className="whitespace-pre-wrap">
                      {mergedContext.text.slice(0, 500)}
                      {mergedContext.text.length > 500 && '...'}
                    </pre>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-border bg-muted/30 flex items-center justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium hover:bg-muted rounded-lg transition-colors"
          >
            취소
          </button>
          <button
            onClick={handleStart}
            disabled={!isValid}
            className="flex items-center gap-2 px-5 py-2 bg-primary hover:bg-primary/90 disabled:bg-muted disabled:text-muted-foreground text-primary-foreground rounded-lg font-medium transition-all disabled:cursor-not-allowed"
          >
            <Play className="h-4 w-4" />
            통합 토론 시작
          </button>
        </div>
      </div>
    </div>
  );
}
