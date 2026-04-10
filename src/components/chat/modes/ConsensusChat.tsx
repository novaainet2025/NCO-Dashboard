/**
 * ConsensusChat - Consensus Building Mode
 * AIs propose solutions and vote to reach consensus
 *
 * Rate Limited AI 제외 및 시각적 표시 통합
 */

import React, { useState, useRef, useEffect, useCallback, useMemo, memo } from 'react';
import { Send, Loader2, Target, AlertCircle, Clock, Wifi, WifiOff, FileText, CheckCircle2, BookOpen, Database } from 'lucide-react';
import { Link } from '@/components/common/Link';
import { VotingPanel } from '../shared/VotingPanel';
import { getSystemPrompt } from '@/lib/chat-config';
import type { AIProvider } from '@/lib/nco-client';
import type { AIInfo } from '@/types/chat';
import { useRateLimitStore } from '@/stores/rate-limit-store';
import { collaborationService } from '@/lib/collaboration-service';
import { useWorkspace } from '@/context/WorkspaceContext';
import { useRealtimeChatSession } from '@/hooks/useRealtimeChatSession';
import { convertSessionToPlan, savePlanToServer, type SessionData } from '@/lib/session-to-plan';
import type { ChatMessage } from '@/types/chat';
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

interface Proposal {
  id: string;
  content: string;
  proposedBy: string;
  votes: Array<{
    aiId: string;
    vote: 'approve' | 'reject';
    reason?: string;
  }>;
}

interface ConsensusChatProps {
  availableAIs: AIInfo[];
}

const ConsensusChatComponent: React.FC<ConsensusChatProps> = ({ availableAIs }) => {
  // 🔥 워크스페이스 연동
  const { currentWorkspace } = useWorkspace();
  const workspaceId = currentWorkspace?.name || 'NCO-Dashboard';

  const [selectedAIs, setSelectedAIs] = useState<AIProvider[]>([]);
  const [question, setQuestion] = useState('');
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [stage, setStage] = useState<'input' | 'proposing' | 'voting' | 'completed'>('input');
  const [threshold, setThreshold] = useState(1.0);
  const [canRevote, setCanRevote] = useState(false);
  const [lastAgreementPercent, setLastAgreementPercent] = useState(0);
  const [useRealtimeMode, setUseRealtimeMode] = useState(true); // 🔥 Real-time mode toggle
  const [createdPlanId, setCreatedPlanId] = useState<string | null>(null);
  const [isCreatingPlan, setIsCreatingPlan] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // 🔥 RAG Context Enhancement
  const [useRAG, setUseRAG] = useState(true);
  const [isRAGAvailable, setIsRAGAvailable] = useState(true);

  // Check RAG availability on mount
  useEffect(() => {
    checkRAGAvailability().then(setIsRAGAvailable);
  }, []);

  // 🔥 Session Memory Integration
  const sessionId = useMemo(
    () => `consensus_${workspaceId}_${selectedAIs.sort().join('_') || 'none'}`,
    [workspaceId, selectedAIs]
  );
  const lastSavedQuestionRef = useRef<string | null>(null);

  const {
    addUserMessage: saveUserMessageToMemory,
    addAssistantMessage: saveAssistantMessageToMemory,
    stats: memoryStats,
  } = useChatMemory(sessionId, { autoLoad: true, maxMessages: 100 });

  // 🔥 Auto-save consensus results to memory when completed
  useEffect(() => {
    if (stage === 'completed' && question && question !== lastSavedQuestionRef.current) {
      lastSavedQuestionRef.current = question;
      // Save user question
      saveUserMessageToMemory(question, {
        mode: 'consensus',
        participantCount: selectedAIs.length,
        threshold,
      }).catch(() => {});
      // Save final consensus result
      const approvedProposal = proposals.find(p => {
        const approveCount = p.votes.filter(v => v.vote === 'approve').length;
        return approveCount / p.votes.length >= threshold;
      });
      if (approvedProposal) {
        saveAssistantMessageToMemory(
          `[합의 도달] ${approvedProposal.content}`,
          approvedProposal.proposedBy as any,
          {
            mode: 'consensus',
            approvalRate: lastAgreementPercent,
            proposalCount: proposals.length,
          }
        ).catch(() => {});
      }
    }
  }, [stage, question, proposals, selectedAIs, threshold, lastAgreementPercent, saveUserMessageToMemory, saveAssistantMessageToMemory]);

  // 🔥 WebSocket Real-time Session Hook
  const {
    isConnected: wsConnected,
    isConnecting: wsConnecting,
    connectionError: wsError,
    sessionId: wsSessionId,
    streamingContent,
    streamingAI,
    createSession,
    startSession: startWsSession,
    endSession: endWsSession,
  } = useRealtimeChatSession({
    onMessage: (msg) => {
      // Real-time message received - update proposals
      if (msg.ai && msg.content) {
        setProposals(prev => {
          const existingIdx = prev.findIndex(p => p.proposedBy === msg.ai);
          if (existingIdx >= 0) {
            // Update existing proposal
            const updated = [...prev];
            updated[existingIdx] = {
              ...updated[existingIdx],
              content: msg.content,
            };
            return updated;
          } else {
            // Add new proposal
            return [...prev, {
              id: msg.id,
              content: msg.content,
              proposedBy: msg.ai as string,
              votes: [],
            }];
          }
        });
      }
    },
    onSessionComplete: () => {
      setIsProcessing(false);
      if (proposals.length > 0 && stage === 'proposing') {
        setStage('voting');
      } else if (stage === 'voting') {
        setStage('completed');
      }
    },
    onError: (error) => {
      chatLogger.error('[ConsensusChat] WebSocket error:', error);
    },
  });

  // 중앙화된 rate limit 체크
  const { isProviderLimited } = useRateLimitStore();

  // Memoize AI filtering to prevent unnecessary recalculations
  const { allRunningAIs, runningAIs, rateLimitedAIs } = useMemo(() => {
    const allRunning = availableAIs.filter(ai => ai.isRunning && ai.id !== 'auto');
    const running = allRunning.filter(ai => {
      const providerId = ai.id as AIProvider;
      return !ai.isRateLimited && !isProviderLimited(providerId);
    });
    const rateLimited = allRunning.filter(ai => {
      const providerId = ai.id as AIProvider;
      return ai.isRateLimited || isProviderLimited(providerId);
    });
    return { allRunningAIs: allRunning, runningAIs: running, rateLimitedAIs: rateLimited };
  }, [availableAIs, isProviderLimited]);

  // Rate limit 쿨다운 시간 포맷 - memoized
  const formatCooldown = useCallback((info: AIInfo['rateLimitInfo']) => {
    if (!info) return '';
    const seconds = info.resetIn ?? (info.resetTime ? Math.ceil((info.resetTime - Date.now()) / 1000) : 0);
    if (seconds <= 0) return 'soon';
    if (seconds < 60) return `${seconds}s`;
    const minutes = Math.ceil(seconds / 60);
    return `${minutes}m`;
  }, []);

  // Memoize running AI IDs to prevent infinite loops
  const runningAIIds = runningAIs.map(ai => ai.id).join(',');
  const runningAICount = runningAIs.length;

  // Auto-select AIs when component mounts
  useEffect(() => {
    if (selectedAIs.length === 0 && runningAICount >= 3) {
      const ids = runningAIIds.split(',').filter(Boolean);
      setSelectedAIs([
        ids[0] as AIProvider,
        ids[1] as AIProvider,
        ids[2] as AIProvider
      ]);
    }
     
  }, [runningAICount]); // Only run when count changes, not selectedAIs

  // Remove rate limited AIs from selection (separate effect)
  useEffect(() => {
    if (selectedAIs.length === 0) return;
    const validIds = new Set(runningAIIds.split(',').filter(Boolean));
    const validSelected = selectedAIs.filter(aiId => validIds.has(aiId));
    if (validSelected.length !== selectedAIs.length) {
      // [REMOVED] chatLogger.debug(`[ConsensusChat] Filtered out rate-limited AIs: ${selectedAIs.length} → ${validSelected.length}`);
      if (validSelected.length >= 3) {
        setSelectedAIs(validSelected);
      } else if (runningAICount >= 3) {
        // If filtered selection is less than 3, auto-select first 3-6 available AIs
        const defaultAIs = runningAIs.slice(0, Math.min(6, runningAIs.length));
        setSelectedAIs(defaultAIs.map(ai => ai.id as AIProvider));
      } else {
        // Keep valid selection even if less than 3 (will show warning)
        setSelectedAIs(validSelected);
      }
    }
     
  }, [runningAIIds]); // Only run when runningAIIds changes

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [proposals]);

  const toggleAI = useCallback((aiId: AIProvider) => {
    setSelectedAIs(prev => {
      if (prev.includes(aiId)) {
        return prev.filter(id => id !== aiId);
      }
      if (prev.length >= 6) {
        return prev;
      }
      return [...prev, aiId];
    });
  }, []);

  const startConsensus = async () => {
    if (!question.trim() || isProcessing || selectedAIs.length < 3) return;

    setIsProcessing(true);
    setStage('proposing');
    setProposals([]);

    // 🔥 RAG Enhancement: Enhance question with knowledge base context
    let enhancedQuestion = question.trim();
    if (useRAG && isRAGAvailable) {
      try {
        const { enhanced, ragUsed, sources } = await enhancePromptWithRAG(question.trim());
        if (ragUsed) {
          enhancedQuestion = enhanced;
          chatLogger.debug('[ConsensusChat] RAG context added from sources:', sources);
        }
      } catch (error) {
        chatLogger.warn('[ConsensusChat] RAG enhancement failed:', error);
      }
    }

    // 협업 세션 시작
    collaborationService.startSession('consensus', selectedAIs, `합의 도출: ${question.substring(0, 50)}...`).catch(() => {});

    // 🔥 Try WebSocket real-time mode first if enabled and connected
    if (useRealtimeMode && wsConnected) {
      try {
        const wsSessionIdNew = await createSession({
          topic: enhancedQuestion,
          participants: selectedAIs,
          mode: 'consensus',
          workspaceId,
          maxRounds: 2, // Proposal phase + Voting phase
        });

        if (wsSessionIdNew) {
          chatLogger.debug('[ConsensusChat] WebSocket session created:', wsSessionIdNew);
          // Start the real-time consensus session via WebSocket
          startWsSession();
          return; // Exit - WebSocket callbacks will handle the rest
        }
      } catch (error) {
        chatLogger.warn('[ConsensusChat] WebSocket session failed, falling back to HTTP:', error);
        // Fall through to HTTP-based consensus
      }
    }

    // Get consensus mode system prompt
    const systemPrompt = getSystemPrompt('consensus');

    // 🚀 Phase 1: Collect proposals IN PARALLEL
    const proposalPromises = selectedAIs.map(async (aiId) => {
      try {
        const fullPrompt = `${systemPrompt}

[합의 단계]
1단계: 제안(Proposal) - 문제에 대한 해결책을 제안합니다.

[요청사항]
${enhancedQuestion}

[지침]
- 명확하고 구체적인 해결책을 제시하세요.
- 실행 가능한(actionable) 제안을 작성하세요.
- 제안의 장단점을 간략히 설명하세요.
- 한글로 응답하세요.`;

        const result = await chatAPI.sendMessage(fullPrompt, aiId, workspaceId);
        const responseText = result.response || '';

        if (responseText.trim()) {
          collaborationService.addMessage(aiId, 'consensus', responseText.substring(0, 300), 'response').catch(() => {});
          return {
            id: `proposal_${Date.now()}_${aiId}`,
            content: responseText,
            proposedBy: aiId,
            votes: [] as Proposal['votes']
          };
        }
        return null;
      } catch {
        return null;
      }
    });

    // Wait for all proposals in parallel
    const proposalResults = await Promise.allSettled(proposalPromises);
    const newProposals: Proposal[] = [];
    for (const result of proposalResults) {
      if (result.status === 'fulfilled' && result.value !== null) {
        newProposals.push(result.value);
      }
    }

    setProposals(newProposals);

    // Only proceed to voting if we have proposals
    if (newProposals.length === 0) {
      setStage('completed');
      setIsProcessing(false);
      return;
    }

    setStage('voting');

    // 🚀 Phase 2: Voting - ALL VOTES IN PARALLEL (O(1) instead of O(N²))
    // Create all vote promises at once
    const allVotePromises = newProposals.flatMap((proposal) =>
      selectedAIs.map(async (aiId) => {
        try {
          const votingPrompt = `${systemPrompt}

[합의 단계]
2단계: 투표(Voting) - 제안된 해결책을 평가하고 투표합니다.

[원본 질문]
${question}

[제안자]
${proposal.proposedBy}

[제안 내용]
${proposal.content}

[투표 지침]
이 제안을 평가하고 "승인(APPROVE)" 또는 "거부(REJECT)" 중 하나로 투표하세요.
응답 형식:
- 첫 줄: APPROVE 또는 REJECT
- 이유: 투표 이유를 간단히 설명하세요 (2-3줄)

⚠️ 명시적 동의 요청: 이 제안에 동의하시나요? APPROVE (동의) 또는 REJECT (거부)로 명확히 답변해주세요.`;

          const result = await chatAPI.sendMessage(votingPrompt, aiId, workspaceId);
          const responseText = result.response || '';
          const vote = responseText.toUpperCase().includes('APPROVE') ? 'approve' as const : 'reject' as const;

          return { proposalId: proposal.id, aiId, vote, reason: responseText, success: true };
        } catch {
          return { proposalId: proposal.id, aiId, vote: 'reject' as const, reason: 'Error', success: false };
        }
      })
    );

    // Wait for all votes in parallel
    const voteResults = await Promise.allSettled(allVotePromises);

    // Aggregate votes by proposal
    const votesByProposal = new Map<string, Array<{ aiId: string; vote: 'approve' | 'reject'; reason?: string }>>();
    for (const result of voteResults) {
      if (result.status === 'fulfilled' && result.value.success) {
        const { proposalId, aiId, vote, reason } = result.value;
        if (!votesByProposal.has(proposalId)) {
          votesByProposal.set(proposalId, []);
        }
        votesByProposal.get(proposalId)!.push({ aiId, vote, reason });
      }
    }

    // Update proposals with votes in a single state update
    const finalProposals = newProposals.map(p => ({
      ...p,
      votes: votesByProposal.get(p.id) || []
    }));
    setProposals(finalProposals);

    setStage('completed');
    setIsProcessing(false);

    // 협업 세션 완료
    const approvedCount = finalProposals.filter(p => {
      const approves = p.votes.filter(v => v.vote === 'approve').length;
      return approves / selectedAIs.length >= threshold;
    }).length;

    // Calculate maximum agreement percentage across all proposals
    const maxAgreementPercent = Math.max(
      ...finalProposals.map(p => {
        const approves = p.votes.filter(v => v.vote === 'approve').length;
        return (approves / selectedAIs.length) * 100;
      }),
      0
    );
    setLastAgreementPercent(maxAgreementPercent);

    // Enable re-vote if threshold not met
    setCanRevote(maxAgreementPercent < threshold * 100);

    collaborationService.completeSession(
      `${selectedAIs.length}개 AI 합의 도출 완료 - ${finalProposals.length}개 제안 중 ${approvedCount}개 승인`
    ).catch(() => {});
  };

  const startRevote = async () => {
    if (proposals.length === 0 || isProcessing) return;

    setIsProcessing(true);
    setStage('voting');
    setCanRevote(false);

    // Clear existing votes
    const proposalsToRevote: Proposal[] = proposals.map(p => ({ ...p, votes: [] as Proposal['votes'] }));
    setProposals(proposalsToRevote);

    const systemPrompt = getSystemPrompt('consensus');

    // 🚀 PARALLEL Re-voting: ALL VOTES AT ONCE
    const allRevotePromises = proposalsToRevote.flatMap((proposal) =>
      selectedAIs.map(async (aiId) => {
        try {
          const votingPrompt = `${systemPrompt}

[합의 단계]
2단계: 재투표(Re-Voting) - 이전 투표에서 합의에 도달하지 못했습니다. 다시 투표해주세요.

[원본 질문]
${question}

[제안자]
${proposal.proposedBy}

[제안 내용]
${proposal.content}

[투표 지침]
이 제안을 평가하고 "승인(APPROVE)" 또는 "거부(REJECT)" 중 하나로 투표하세요.
응답 형식:
- 첫 줄: APPROVE 또는 REJECT
- 이유: 투표 이유를 간단히 설명하세요 (2-3줄)

⚠️ 명시적 동의 요청: 이 제안에 동의하시나요? APPROVE (동의) 또는 REJECT (거부)로 명확히 답변해주세요.`;

          const result = await chatAPI.sendMessage(votingPrompt, aiId, workspaceId);
          const responseText = result.response || '';
          const vote = responseText.toUpperCase().includes('APPROVE') ? 'approve' as const : 'reject' as const;

          return { proposalId: proposal.id, aiId, vote, reason: responseText, success: true };
        } catch {
          return { proposalId: proposal.id, aiId, vote: 'reject' as const, reason: 'Error', success: false };
        }
      })
    );

    // Wait for all votes in parallel
    const voteResults = await Promise.allSettled(allRevotePromises);

    // Aggregate votes by proposal
    const votesByProposal = new Map<string, Array<{ aiId: string; vote: 'approve' | 'reject'; reason?: string }>>();
    for (const result of voteResults) {
      if (result.status === 'fulfilled' && result.value.success) {
        const { proposalId, aiId, vote, reason } = result.value;
        if (!votesByProposal.has(proposalId)) {
          votesByProposal.set(proposalId, []);
        }
        votesByProposal.get(proposalId)!.push({ aiId, vote, reason });
      }
    }

    // Update proposals with new votes
    const finalProposals = proposalsToRevote.map(p => ({
      ...p,
      votes: votesByProposal.get(p.id) || []
    }));
    setProposals(finalProposals);

    // Recalculate agreement
    const maxAgreementPercent = Math.max(
      ...finalProposals.map(p => {
        const approves = p.votes.filter(v => v.vote === 'approve').length;
        return (approves / selectedAIs.length) * 100;
      }),
      0
    );
    setLastAgreementPercent(maxAgreementPercent);
    setCanRevote(maxAgreementPercent < threshold * 100);

    setStage('completed');
    setIsProcessing(false);
  };

  const reset = useCallback(() => {
    setStage('input');
    setProposals([]);
    setQuestion('');
    setCanRevote(false);
    setLastAgreementPercent(0);
    setCreatedPlanId(null);
    setPlanError(null);
  }, []);

  // Create Plan from consensus session
  const createPlanFromConsensusSession = useCallback(async () => {
    if (proposals.length === 0 || !question) {
      setPlanError('No proposals available to create a plan');
      return;
    }

    setIsCreatingPlan(true);
    setPlanError(null);

    try {
      // Convert proposals to messages
      const consensusMessages: ChatMessage[] = proposals.map(proposal => ({
        id: proposal.id,
        workspaceId,
        role: 'assistant' as const,
        content: proposal.content,
        timestamp: Date.now(),
        ai: proposal.proposedBy,
      }));

      if (consensusMessages.length === 0) {
        throw new Error('No proposals to create a plan from');
      }

      // Build session data for conversion
      const sessionData: SessionData = {
        id: `consensus_${Date.now()}`,
        topic: question,
        mode: 'consensus',
        participants: selectedAIs,
        messages: consensusMessages,
        workspaceId,
        consensusReached: lastAgreementPercent >= threshold * 100,
        qualityScore: lastAgreementPercent / 100,
      };

      // Convert session to plan
      const { plan, completenessScore, warnings } = convertSessionToPlan(sessionData, {
        includeMessages: true,
      });

      if (warnings.length > 0) {
        chatLogger.warn('[ConsensusChat] Plan creation warnings:', warnings);
      }

      chatLogger.debug(`[ConsensusChat] Plan generated with ${completenessScore}% completeness`);

      // Save to server
      const result = await savePlanToServer(plan);

      if (result.success && result.planId) {
        setCreatedPlanId(result.planId);
        chatLogger.debug('[ConsensusChat] Plan saved:', result.planId);
      } else {
        throw new Error(result.error || 'Failed to save plan');
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';
      chatLogger.error('[ConsensusChat] Failed to create plan:', errorMsg);
      setPlanError(errorMsg);
    } finally {
      setIsCreatingPlan(false);
    }
  }, [proposals, question, selectedAIs, workspaceId, lastAgreementPercent, threshold]);

  // Memoize participants for VotingPanel
  const participants = useMemo(() => {
    return selectedAIs.map(aiId => availableAIs.find(ai => ai.id === aiId) || aiId);
  }, [selectedAIs, availableAIs]);

  return (
    <div className="flex flex-col h-full">
      {/* Configuration Panel */}
      <div className="p-3 border-b bg-muted/20 space-y-3">
        {/* AI Selection */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Participants (3-6)
            </span>
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">
                {selectedAIs.length} selected
              </span>
              {rateLimitedAIs.length > 0 && (
                <span className="text-xs text-amber-500 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" />
                  {rateLimitedAIs.length} limited
                </span>
              )}
            </div>
          </div>

          {/* Available AIs */}
          <div className="flex gap-2 flex-wrap">
            {runningAIs.map(ai => (
              <button
                key={ai.id}
                onClick={() => toggleAI(ai.id as AIProvider)}
                disabled={stage !== 'input'}
                className={`px-3 py-1.5 rounded-full text-sm font-medium transition-all ${
                  selectedAIs.includes(ai.id as AIProvider)
                    ? `${ai.color} text-white shadow-md`
                    : 'bg-muted hover:bg-muted/80'
                } ${stage !== 'input' ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                {selectedAIs.includes(ai.id as AIProvider) ? '✓ ' : ''}{ai.name}
              </button>
            ))}
          </div>

          {/* Rate Limited AIs */}
          {rateLimitedAIs.length > 0 && (
            <div className="flex gap-2 flex-wrap mt-2 pt-2 border-t border-border/50">
              <span className="text-xs text-muted-foreground w-full mb-1">
                Rate Limited (excluded from consensus):
              </span>
              {rateLimitedAIs.map(ai => (
                <div
                  key={ai.id}
                  className="px-3 py-1.5 rounded-full text-sm font-medium bg-red-500/20 text-red-400 cursor-not-allowed flex items-center gap-1"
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

          {/* Warnings */}
          {runningAIs.length < 3 && (
            <div className="mt-2 p-2 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4" />
              <span>
                {runningAIs.length === 0
                  ? 'All AIs are rate limited. Please wait.'
                  : `Need at least 3 available AIs for consensus. Currently ${runningAIs.length} available.`}
              </span>
            </div>
          )}
        </div>

        {/* Threshold & Real-time Mode */}
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Approval Threshold:
            </span>
            <input
              type="number"
              min="0.5"
              max="1"
              step="0.1"
              value={threshold}
              onChange={(e) => setThreshold(parseFloat(e.target.value) || 1.0)}
              disabled={stage !== 'input'}
              className="w-16 px-2 py-1 rounded text-sm bg-background border"
            />
            <span className={`text-xs ${threshold === 1.0 ? 'text-orange-500 font-medium' : 'text-muted-foreground'}`}>
              {threshold === 1.0 ? '100% Agreement Required' : `(${(threshold * 100).toFixed(0)}%)`}
            </span>
          </div>
          {/* 🔥 Real-time Mode Toggle */}
          <button
            onClick={() => setUseRealtimeMode(!useRealtimeMode)}
            disabled={stage !== 'input'}
            className={`flex items-center gap-1 px-2 py-1 rounded text-xs transition-colors ${
              useRealtimeMode
                ? wsConnected
                  ? 'bg-green-500/20 text-green-500 border border-green-500/30'
                  : 'bg-yellow-500/20 text-yellow-500 border border-yellow-500/30'
                : 'bg-muted text-muted-foreground hover:bg-muted/80'
            } ${stage !== 'input' ? 'opacity-50 cursor-not-allowed' : ''}`}
            title={useRealtimeMode
              ? wsConnected
                ? 'Real-time WebSocket mode enabled'
                : 'WebSocket connecting...'
              : 'Real-time mode disabled (using HTTP fallback)'}
          >
            {wsConnected ? <Wifi className="w-3 h-3" /> : wsConnecting ? <Loader2 className="w-3 h-3 animate-spin" /> : <WifiOff className="w-3 h-3" />}
            {useRealtimeMode ? 'Real-time' : 'HTTP'}
          </button>
          {/* 🔥 RAG Context Toggle */}
          <button
            onClick={() => setUseRAG(!useRAG)}
            disabled={stage !== 'input' || !isRAGAvailable}
            className={`flex items-center gap-1 px-2 py-1 rounded text-xs transition-colors ${
              useRAG && isRAGAvailable
                ? 'bg-green-500/20 text-green-400 border border-green-500/30'
                : 'bg-muted text-muted-foreground hover:bg-muted/80'
            } ${stage !== 'input' || !isRAGAvailable ? 'opacity-50 cursor-not-allowed' : ''}`}
            title={isRAGAvailable ? (useRAG ? 'RAG 지식 기반 컨텍스트 사용' : 'RAG 컨텍스트 비활성화') : 'RAG 서비스 연결 안됨'}
          >
            <BookOpen className="w-3 h-3" />
            RAG {useRAG && isRAGAvailable ? 'ON' : 'OFF'}
          </button>
        </div>

        {/* Question Input */}
        {stage === 'input' && (
          <div className="space-y-2">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={
                runningAIs.length < 3
                  ? 'Need at least 3 available AIs'
                  : 'Enter question or problem to solve...'
              }
              disabled={runningAIs.length < 3}
              className="w-full px-3 py-2 rounded-lg text-sm bg-background border border-border disabled:opacity-50 disabled:cursor-not-allowed"
              autoFocus
              data-testid="chat-input"
              aria-label="Consensus question input"
            />
            <button
              onClick={startConsensus}
              disabled={!question.trim() || selectedAIs.length < 3}
              className="w-full bg-orange-600 hover:bg-orange-700 disabled:bg-muted disabled:text-muted-foreground text-white rounded-lg px-4 py-2 flex items-center justify-center gap-2 transition-colors"
              data-testid="chat-send-button"
              aria-label="Start consensus process"
            >
              <Send className="w-4 h-4" />
              <span>Start Consensus Process</span>
            </button>
          </div>
        )}

        {/* Status */}
        {stage !== 'input' && (
          <div className="space-y-2">
            <div className="text-xs text-center">
              {stage === 'proposing' && (
                <div className="flex items-center justify-center gap-2 text-blue-600">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  Collecting proposals...
                </div>
              )}
              {stage === 'voting' && (
                <div className="flex items-center justify-center gap-2 text-purple-600">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  Voting in progress...
                </div>
              )}
              {stage === 'completed' && (
                <div className="space-y-1">
                  {lastAgreementPercent >= threshold * 100 ? (
                    <div className="text-green-600 font-medium">
                      ✅ 100% 합의 도달!
                    </div>
                  ) : (
                    <div className="text-amber-500 font-medium">
                      ⚠️ 합의 미달 ({lastAgreementPercent.toFixed(0)}%) - 재투표 가능
                    </div>
                  )}
                </div>
              )}
            </div>
            {stage === 'completed' && (
              <div className="space-y-2">
                <div className="flex gap-2">
                  {canRevote && (
                    <button
                      onClick={startRevote}
                      disabled={isProcessing}
                      className="flex-1 bg-orange-600 hover:bg-orange-700 disabled:bg-muted disabled:text-muted-foreground text-white rounded-lg px-4 py-2 text-sm transition-colors"
                    >
                      Try Again (재투표)
                    </button>
                  )}
                  {/* Create Plan Button */}
                  {!createdPlanId && proposals.length > 0 && (
                    <button
                      onClick={createPlanFromConsensusSession}
                      disabled={isCreatingPlan}
                      className="flex-1 bg-purple-600 hover:bg-purple-700 disabled:bg-muted disabled:text-muted-foreground text-white rounded-lg px-4 py-2 text-sm flex items-center justify-center gap-2 transition-colors"
                    >
                      {isCreatingPlan ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Creating...
                        </>
                      ) : (
                        <>
                          <FileText className="w-4 h-4" />
                          Create Plan
                        </>
                      )}
                    </button>
                  )}
                  <button
                    onClick={reset}
                    className="flex-1 bg-muted hover:bg-muted/80 text-foreground rounded-lg px-4 py-2 text-sm transition-colors"
                  >
                    New Consensus
                  </button>
                </div>

                {/* Plan Created */}
                {createdPlanId && (
                  <div className="flex items-center justify-center gap-2 p-2 bg-purple-500/20 border border-purple-500/30 rounded-lg">
                    <CheckCircle2 className="w-4 h-4 text-purple-400" />
                    <span className="text-sm text-purple-300">Plan Created</span>
                    <Link
                      to={`/plan?id=${createdPlanId}`}
                      className="text-sm text-purple-400 hover:text-purple-300"
                    >
                      View Plan →
                    </Link>
                  </div>
                )}

                {/* Plan Error */}
                {planError && (
                  <div className="flex items-center gap-2 p-2 bg-red-500/20 border border-red-500/30 rounded-lg text-xs text-red-400">
                    <AlertCircle className="w-4 h-4" />
                    {planError}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Voting Panel */}
      <div className="flex-1 overflow-y-auto p-4">
        {proposals.length > 0 ? (
          <VotingPanel
            proposals={proposals}
            participants={participants}
            threshold={threshold}
          />
        ) : (
          <div className="flex items-center justify-center h-full text-muted-foreground">
            <div className="text-center">
              <Target className="h-12 w-12 mx-auto mb-2 opacity-50" />
              <p className="text-sm">Enter a question to start the consensus process</p>
              <p className="text-xs mt-1">AIs will propose solutions and vote</p>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>
    </div>
  );
};

// React.memo with custom comparison for ConsensusChat
export const ConsensusChat = memo(ConsensusChatComponent, (prevProps, nextProps) => {
  // Only re-render if the list of available AIs changes meaningfully
  if (prevProps.availableAIs.length !== nextProps.availableAIs.length) return false;

  // Check if any AI's running or rate-limited status changed
  for (let i = 0; i < prevProps.availableAIs.length; i++) {
    const prev = prevProps.availableAIs[i];
    const next = nextProps.availableAIs[i];
    if (
      prev.id !== next.id ||
      prev.isRunning !== next.isRunning ||
      prev.isRateLimited !== next.isRateLimited
    ) {
      return false;
    }
  }

  return true;
});
