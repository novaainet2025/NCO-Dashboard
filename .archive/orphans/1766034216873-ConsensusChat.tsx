/**
 * ConsensusChat - Consensus Building Mode
 * AIs propose solutions and vote to reach consensus
 *
 * Rate Limited AI 제외 및 시각적 표시 통합
 */

import React, { useState, useRef, useEffect } from 'react';
import { Send, Loader2, Target, AlertCircle, Clock } from 'lucide-react';
import { VotingPanel } from '../shared/VotingPanel';
import { getSystemPrompt } from '@/lib/chat-config';
import type { AIProvider } from '@/lib/nco-client';
import type { AIInfo } from '@/types/chat';
import { useRateLimitStore } from '@/stores/rate-limit-store';

// Mock Chat API client for development
const mockChatAPI = {
  async sendMessage(message: string, ai: string): Promise<{ id: string; response: string; latency: number }> {
    const res = await fetch('/api/chat/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspace: 'default', message, ai }),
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

export const ConsensusChat: React.FC<ConsensusChatProps> = ({ availableAIs }) => {
  const [selectedAIs, setSelectedAIs] = useState<AIProvider[]>([]);
  const [question, setQuestion] = useState('');
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [stage, setStage] = useState<'input' | 'proposing' | 'voting' | 'completed'>('input');
  const [threshold, setThreshold] = useState(0.6);
  const messagesEndRef = useRef<HTMLDivElement>(null);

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runningAICount]); // Only run when count changes, not selectedAIs

  // Remove rate limited AIs from selection (separate effect)
  useEffect(() => {
    if (selectedAIs.length === 0) return;
    const validIds = new Set(runningAIIds.split(',').filter(Boolean));
    const validSelected = selectedAIs.filter(aiId => validIds.has(aiId));
    if (validSelected.length !== selectedAIs.length) {
      console.log(`[ConsensusChat] Filtered out rate-limited AIs: ${selectedAIs.length} → ${validSelected.length}`);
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runningAIIds]); // Only run when runningAIIds changes

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [proposals]);

  const toggleAI = (aiId: AIProvider) => {
    setSelectedAIs(prev => {
      if (prev.includes(aiId)) {
        return prev.filter(id => id !== aiId);
      }
      if (prev.length >= 6) {
        return prev;
      }
      return [...prev, aiId];
    });
  };

  const startConsensus = async () => {
    if (!question.trim() || isProcessing || selectedAIs.length < 3) return;

    setIsProcessing(true);
    setStage('proposing');
    setProposals([]);

    // Get consensus mode system prompt
    const systemPrompt = getSystemPrompt('consensus');

    // Phase 1: Collect proposals
    const newProposals: Proposal[] = [];

    for (const aiId of selectedAIs) {
      try {
        // Build full prompt with system instructions and Korean formatting
        const fullPrompt = `${systemPrompt}

[합의 단계]
1단계: 제안(Proposal) - 문제에 대한 해결책을 제안합니다.

[요청사항]
${question}

[지침]
- 명확하고 구체적인 해결책을 제시하세요.
- 실행 가능한(actionable) 제안을 작성하세요.
- 제안의 장단점을 간략히 설명하세요.
- 한글로 응답하세요.`;

        // Use mock API for development
        const result = await mockChatAPI.sendMessage(fullPrompt, aiId);
        const responseText = result.response || '';

        if (responseText.trim()) {
          newProposals.push({
            id: `proposal_${Date.now()}_${aiId}`,
            content: responseText,
            proposedBy: aiId,
            votes: []
          });
        } else {
          console.warn(`[ConsensusChat] Empty response from ${aiId} during proposal phase`);
        }

      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        console.error(`[ConsensusChat] Proposal error from ${aiId}:`, errorMessage);

        // Check if it's a rate limit error
        if (errorMessage.toLowerCase().includes('rate limit') ||
            errorMessage.toLowerCase().includes('429') ||
            errorMessage.toLowerCase().includes('quota')) {
          console.warn(`[ConsensusChat] ${aiId} hit rate limit during proposal phase`);
        }
      }
    }

    setProposals(newProposals);

    // Only proceed to voting if we have proposals
    if (newProposals.length === 0) {
      console.error('[ConsensusChat] No proposals collected. Cannot proceed to voting.');
      setStage('completed');
      setIsProcessing(false);
      return;
    }

    setStage('voting');

    // Phase 2: Voting
    for (const proposal of newProposals) {
      for (const aiId of selectedAIs) {
        try {
          // Build voting prompt with system instructions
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

예시:
APPROVE
이 제안은 문제의 핵심을 잘 해결하며 실행 가능성이 높습니다.`;

          // Use mock API for development
          const result = await mockChatAPI.sendMessage(votingPrompt, aiId);
          const responseText = result.response || '';

          // Parse vote - check for APPROVE/REJECT in response
          const vote = responseText.toUpperCase().includes('APPROVE') ? 'approve' : 'reject';

          setProposals(prev => prev.map(p =>
            p.id === proposal.id
              ? {
                  ...p,
                  votes: [...p.votes, { aiId, vote, reason: responseText }]
                }
              : p
          ));

        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : String(error);
          console.error(`[ConsensusChat] Voting error from ${aiId} on proposal ${proposal.id}:`, errorMessage);

          // Check if it's a rate limit error
          if (errorMessage.toLowerCase().includes('rate limit') ||
              errorMessage.toLowerCase().includes('429') ||
              errorMessage.toLowerCase().includes('quota')) {
            console.warn(`[ConsensusChat] ${aiId} hit rate limit during voting phase`);
          }
        }
      }
    }

    setStage('completed');
    setIsProcessing(false);
  };

  const reset = () => {
    setStage('input');
    setProposals([]);
    setQuestion('');
  };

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

        {/* Threshold */}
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
            onChange={(e) => setThreshold(parseFloat(e.target.value) || 0.6)}
            disabled={stage !== 'input'}
            className="w-16 px-2 py-1 rounded text-sm bg-background border"
          />
          <span className="text-xs text-muted-foreground">
            ({(threshold * 100).toFixed(0)}%)
          </span>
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
            />
            <button
              onClick={startConsensus}
              disabled={!question.trim() || selectedAIs.length < 3}
              className="w-full bg-orange-600 hover:bg-orange-700 disabled:bg-muted disabled:text-muted-foreground text-white rounded-lg px-4 py-2 flex items-center justify-center gap-2 transition-colors"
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
                <div className="text-green-600 font-medium">
                  ✅ Consensus process completed
                </div>
              )}
            </div>
            {stage === 'completed' && (
              <button
                onClick={reset}
                className="w-full bg-muted hover:bg-muted/80 text-foreground rounded-lg px-4 py-2 text-sm transition-colors"
              >
                Start New Consensus
              </button>
            )}
          </div>
        )}
      </div>

      {/* Voting Panel */}
      <div className="flex-1 overflow-y-auto p-4">
        {proposals.length > 0 ? (
          <VotingPanel
            proposals={proposals}
            participants={selectedAIs.map(aiId =>
              availableAIs.find(ai => ai.id === aiId) || aiId
            )}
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
