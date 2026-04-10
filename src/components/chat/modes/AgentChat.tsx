/**
 * AgentChat - Cursor/Antigravity 스타일의 코드 분석 에이전트 모드
 *
 * 워크플로우:
 * 1. 사용자 입력 분류 (의도, 복잡도 분석)
 * 2. 적합한 AI 에이전트 자동 할당
 * 3. 분석/토론 수행
 * 4. 해결책 제안
 * 5. 사용자 승인 후 실행
 *
 * API Communication:
 * - Uses NCO Client (ncoClient) for task submission
 * - POST /api/tasks via ncoClient.submitTask()
 * - Proper error handling and rate limit support
 * - Orchestrated through code-agent.ts AgentOrchestrator
 */

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  Brain,
  Users,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Loader2,
  ChevronDown,
  ChevronRight,
  FileCode,
  MessageSquare,
  Wand2,
  Clock,
  Shield,
  ArrowRight,
  RefreshCw,
  Eye,
  ThumbsUp,
  ThumbsDown,
  Edit3,
  BookOpen,
  Database,
} from 'lucide-react';
import { enhancePromptWithRAG, checkRAGAvailability } from '@/lib/chat-rag-enhancer';
import { useChatMemory } from '@/hooks/useChatMemory';
import type { AIInfo } from '@/types/chat';
import type { AIProvider } from '@/lib/nco-client';
import {
  agentOrchestrator,
  classifyInput,
  type WorkflowState,
  type WorkflowStatus,
  type IntentType,
  type ComplexityLevel,
  type ClassifiedInput,
  type ProposedSolution,
} from '@/lib/code-agent';
import { useRateLimitStore } from '@/stores/rate-limit-store';

// ============================================================================
// Sub-components
// ============================================================================

interface WorkflowStepProps {
  step: string;
  status: 'pending' | 'active' | 'completed' | 'error';
  children?: React.ReactNode;
}

const WorkflowStep: React.FC<WorkflowStepProps> = ({ step, status, children }) => {
  const statusIcon = {
    pending: <div className="w-4 h-4 rounded-full border-2 border-muted-foreground/30" />,
    active: <Loader2 className="w-4 h-4 animate-spin text-primary" />,
    completed: <CheckCircle2 className="w-4 h-4 text-green-500" />,
    error: <XCircle className="w-4 h-4 text-red-500" />,
  };

  return (
    <div className={`flex items-start gap-3 py-2 ${status === 'active' ? 'opacity-100' : status === 'pending' ? 'opacity-40' : 'opacity-80'}`}>
      <div className="flex-shrink-0 mt-0.5">{statusIcon[status]}</div>
      <div className="flex-1 min-w-0">
        <div className="font-medium text-sm">{step}</div>
        {children && <div className="mt-1 text-xs text-muted-foreground">{children}</div>}
      </div>
    </div>
  );
};

interface ClassificationBadgeProps {
  classification: ClassifiedInput;
}

const ClassificationBadge: React.FC<ClassificationBadgeProps> = ({ classification }) => {
  const intentColors: Record<IntentType, string> = {
    code_review: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
    bug_fix: 'bg-red-500/20 text-red-400 border-red-500/30',
    feature_impl: 'bg-green-500/20 text-green-400 border-green-500/30',
    refactor: 'bg-purple-500/20 text-purple-400 border-purple-500/30',
    explain: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
    optimize: 'bg-orange-500/20 text-orange-400 border-orange-500/30',
    test: 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30',
    document: 'bg-pink-500/20 text-pink-400 border-pink-500/30',
    general: 'bg-gray-500/20 text-gray-400 border-gray-500/30',
  };

  const complexityColors: Record<ComplexityLevel, string> = {
    simple: 'bg-green-500/10 text-green-400',
    moderate: 'bg-yellow-500/10 text-yellow-400',
    complex: 'bg-orange-500/10 text-orange-400',
    critical: 'bg-red-500/10 text-red-400',
  };

  const intentLabels: Record<IntentType, string> = {
    code_review: '코드 리뷰',
    bug_fix: '버그 수정',
    feature_impl: '기능 구현',
    refactor: '리팩토링',
    explain: '설명',
    optimize: '최적화',
    test: '테스트',
    document: '문서화',
    general: '일반',
  };

  return (
    <div className="flex flex-wrap gap-2">
      <span className={`px-2 py-0.5 rounded-full text-xs border ${intentColors[classification.intent]}`}>
        {intentLabels[classification.intent]}
      </span>
      <span className={`px-2 py-0.5 rounded-full text-xs ${complexityColors[classification.complexity]}`}>
        {classification.complexity}
      </span>
      <span className="px-2 py-0.5 rounded-full text-xs bg-primary/10 text-primary">
        {Math.round(classification.confidence * 100)}% 신뢰도
      </span>
    </div>
  );
};

interface AgentListProps {
  agents: AIProvider[];
  activeAgent?: AIProvider;
}

const AgentList: React.FC<AgentListProps> = ({ agents, activeAgent }) => {
  const aiColors: Record<AIProvider, string> = {
    gemini: 'bg-blue-500',
    'gemini-api': 'bg-teal-500',
    codex: 'bg-green-500',
    'claude-code': 'bg-orange-500',
    copilot: 'bg-purple-500',
    'cursor-agent': 'bg-pink-500',
    ollama: 'bg-gray-500',
    aider: 'bg-indigo-500',
    opencode: 'bg-cyan-500',
  };

  return (
    <div className="flex gap-1.5">
      {agents.map((ai) => (
        <div
          key={ai}
          className={`flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs ${
            activeAgent === ai ? 'ring-2 ring-primary bg-primary/20' : 'bg-muted'
          }`}
        >
          <div className={`w-2 h-2 rounded-full ${aiColors[ai]}`} />
          <span className="capitalize">{ai.replace('-', ' ')}</span>
          {activeAgent === ai && <Loader2 className="w-3 h-3 animate-spin" />}
        </div>
      ))}
    </div>
  );
};

interface ProposalViewProps {
  proposal: ProposedSolution;
  onApprove: () => void;
  onReject: () => void;
  onModify: () => void;
  isExecuting: boolean;
}

const ProposalView: React.FC<ProposalViewProps> = ({ proposal, onApprove, onReject, onModify, isExecuting }) => {
  const [expanded, setExpanded] = useState(true);

  const riskColors: Record<ComplexityLevel, string> = {
    simple: 'text-green-400',
    moderate: 'text-yellow-400',
    complex: 'text-orange-400',
    critical: 'text-red-400',
  };

  return (
    <div className="bg-gradient-to-br from-primary/5 to-primary/10 border border-primary/20 rounded-lg overflow-hidden">
      {/* Header */}
      <div
        className="flex items-center justify-between p-3 cursor-pointer hover:bg-primary/5"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex items-center gap-2">
          <Wand2 className="w-4 h-4 text-primary" />
          <span className="font-medium text-sm">{proposal.title}</span>
        </div>
        {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
      </div>

      {expanded && (
        <div className="p-3 pt-0 space-y-3">
          {/* Description */}
          <p className="text-sm text-muted-foreground">{proposal.description}</p>

          {/* Impact */}
          <div className="flex items-center gap-4 text-xs">
            <div className="flex items-center gap-1">
              <FileCode className="w-3.5 h-3.5" />
              <span>{proposal.impact.filesAffected} files</span>
            </div>
            <div className="flex items-center gap-1">
              <Edit3 className="w-3.5 h-3.5" />
              <span>{proposal.impact.linesChanged} lines</span>
            </div>
            <div className={`flex items-center gap-1 ${riskColors[proposal.impact.riskLevel]}`}>
              <Shield className="w-3.5 h-3.5" />
              <span>{proposal.impact.riskLevel} risk</span>
            </div>
          </div>

          {/* Changes */}
          {proposal.changes.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-medium text-muted-foreground">변경 사항:</div>
              {proposal.changes.map((change, idx) => (
                <div key={idx} className="flex items-center gap-2 text-xs bg-muted/50 p-2 rounded">
                  <span
                    className={`px-1.5 py-0.5 rounded text-xs ${
                      change.type === 'create' ? 'bg-green-500/20 text-green-400' :
                      change.type === 'delete' ? 'bg-red-500/20 text-red-400' :
                      'bg-yellow-500/20 text-yellow-400'
                    }`}
                  >
                    {change.type}
                  </span>
                  <code className="font-mono">{change.file}</code>
                </div>
              ))}
            </div>
          )}

          {/* Alternatives */}
          {proposal.alternatives && proposal.alternatives.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-medium text-muted-foreground">대안:</div>
              {proposal.alternatives.map((alt, idx) => (
                <div key={idx} className="text-xs bg-muted/30 p-2 rounded">
                  <div className="font-medium">{alt.title}</div>
                  <div className="text-muted-foreground mt-0.5">{alt.description}</div>
                </div>
              ))}
            </div>
          )}

          {/* Consensus */}
          {proposal.consensus && (
            <div className="flex items-center gap-3 text-xs">
              <div className="flex items-center gap-1 text-green-400">
                <ThumbsUp className="w-3 h-3" />
                <span>{proposal.consensus.approved.length} 승인</span>
              </div>
              {proposal.consensus.rejected.length > 0 && (
                <div className="flex items-center gap-1 text-red-400">
                  <ThumbsDown className="w-3 h-3" />
                  <span>{proposal.consensus.rejected.length} 반대</span>
                </div>
              )}
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex gap-2 pt-2 border-t border-border/50">
            <button
              onClick={onApprove}
              disabled={isExecuting}
              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm font-medium disabled:opacity-50 transition-colors"
            >
              {isExecuting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
              <span>{isExecuting ? '실행 중...' : '승인 및 실행'}</span>
            </button>
            <button
              onClick={onModify}
              disabled={isExecuting}
              className="px-3 py-2 bg-muted hover:bg-muted/80 rounded-lg text-sm font-medium disabled:opacity-50 transition-colors"
            >
              <Edit3 className="w-4 h-4" />
            </button>
            <button
              onClick={onReject}
              disabled={isExecuting}
              className="px-3 py-2 bg-red-600/20 hover:bg-red-600/30 text-red-400 rounded-lg text-sm font-medium disabled:opacity-50 transition-colors"
            >
              <XCircle className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Main Component
// ============================================================================

interface AgentChatProps {
  availableAIs: AIInfo[];
}

export const AgentChat: React.FC<AgentChatProps> = ({ availableAIs }) => {
  const [input, setInput] = useState('');
  const [liveClassification, setLiveClassification] = useState<ClassifiedInput | null>(null);
  const [workflowState, setWorkflowState] = useState<WorkflowState | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [history, setHistory] = useState<WorkflowState[]>([]);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const lastSavedWorkflowIdRef = useRef<string | null>(null);

  // RAG state
  const [useRAG, setUseRAG] = useState(true);
  const [isRAGAvailable, setIsRAGAvailable] = useState(true);

  // RAG availability check
  useEffect(() => {
    checkRAGAvailability().then(setIsRAGAvailable);
  }, []);

  // 🔥 Session Memory Integration
  const sessionId = useMemo(() => `agent_default_multi`, []);

  const {
    addUserMessage: saveUserMessageToMemory,
    addAssistantMessage: saveAssistantMessageToMemory,
    stats: memoryStats,
  } = useChatMemory(sessionId, { autoLoad: true, maxMessages: 100 });

  // 🔥 Auto-save workflow results to memory
  useEffect(() => {
    if (workflowState && workflowState.id !== lastSavedWorkflowIdRef.current) {
      if (workflowState.status === 'completed' || workflowState.status === 'failed') {
        lastSavedWorkflowIdRef.current = workflowState.id;
        // Save the input as user message
        saveUserMessageToMemory(workflowState.input, {
          mode: 'agent',
          intent: workflowState.classification?.intent,
          complexity: workflowState.classification?.complexity,
        }).catch(() => {});
        // Save the result as assistant message
        const resultSummary = workflowState.analysis?.summary || workflowState.status;
        saveAssistantMessageToMemory(resultSummary, 'claude-code', {
          mode: 'agent',
          workflowId: workflowState.id,
          status: workflowState.status,
        }).catch(() => {});
      }
    }
  }, [workflowState, saveUserMessageToMemory, saveAssistantMessageToMemory]);

  // 실시간 입력 분류
  useEffect(() => {
    if (input.trim().length < 5) {
      setLiveClassification(null);
      return;
    }

    const timeoutId = setTimeout(() => {
      const classification = classifyInput(input);
      setLiveClassification(classification);
    }, 300);

    return () => clearTimeout(timeoutId);
  }, [input]);

  // 워크플로우 상태 구독
  useEffect(() => {
    const unsubscribe = agentOrchestrator.subscribe((state) => {
      setWorkflowState({ ...state });
    });
    return unsubscribe;
  }, []);

  // 모든 사용 가능한 AI - Agent Mode는 항상 모든 AI 사용
  // 중앙화된 rate limit 체크
  const { isProviderLimited } = useRateLimitStore();
  
  // 8개 AI Provider (Commander + Supervisor + Workers)
  const allAvailableAIs: AIProvider[] = ['claude-code', 'gemini', 'gemini-api', 'codex', 'ollama', 'copilot', 'cursor-agent', 'aider', 'opencode'];

  // 건강한 AI 목록 (상태 표시용) - 중앙화된 rate limit 체크 포함
  const healthyAIs = availableAIs
    .filter(ai => {
      const providerId = ai.id as AIProvider;
      return ai.isRunning && !ai.isRateLimited && !isProviderLimited(providerId) && ai.id !== 'auto';
    })
    .map(ai => ai.id as AIProvider);

  // 워크플로우 시작
  const handleStart = async () => {
    if (!input.trim() || isRunning) return;

    setIsRunning(true);
    try {
      // RAG enhancement for agent input
      let enhancedInput = input;
      if (useRAG && isRAGAvailable) {
        const { enhanced, ragUsed } = await enhancePromptWithRAG(input);
        if (ragUsed) {
          enhancedInput = enhanced;
        }
      }

      // Agent Mode는 항상 모든 6개 AI를 사용
      // NCO가 실제로 실행 중인 AI에게만 요청을 전달함
      await agentOrchestrator.startWorkflow(enhancedInput, {
        forceAgents: allAvailableAIs,
      });
      setInput('');
    } catch (error) {
      // [REMOVED] console.error('[AgentChat] Workflow failed:', error);
    } finally {
      setIsRunning(false);
    }
  };

  // 승인
  const handleApprove = async () => {
    if (!workflowState) return;
    setIsRunning(true);
    try {
      const result = await agentOrchestrator.approve();
      setHistory(prev => [...prev, result]);
    } catch (error) {
      // [REMOVED] console.error('[AgentChat] Approval failed:', error);
    } finally {
      setIsRunning(false);
    }
  };

  // 거부
  const handleReject = () => {
    if (!workflowState) return;
    const result = agentOrchestrator.reject();
    setHistory(prev => [...prev, result]);
    setWorkflowState(null);
  };

  // 수정 (추가 입력 요청)
  const handleModify = () => {
    if (inputRef.current) {
      inputRef.current.focus();
    }
  };

  // 새 워크플로우
  const handleNew = () => {
    agentOrchestrator.abort();
    setWorkflowState(null);
    setInput('');
    inputRef.current?.focus();
  };

  // 워크플로우 단계 상태 계산
  const getStepStatus = (step: WorkflowStatus): 'pending' | 'active' | 'completed' | 'error' => {
    if (!workflowState) return 'pending';

    const stepOrder: WorkflowStatus[] = ['classifying', 'analyzing', 'discussing', 'proposing', 'awaiting_approval', 'executing', 'completed'];
    const currentIdx = stepOrder.indexOf(workflowState.status);
    const stepIdx = stepOrder.indexOf(step);

    if (workflowState.status === 'failed') {
      if (stepIdx <= currentIdx) return 'error';
      return 'pending';
    }

    // 'completed' 상태면 모든 단계가 완료
    if (workflowState.status === 'completed') {
      return 'completed';
    }

    // 'executing' 상태일 때 'completed' 단계는 active로 표시 (UI에서 executing 단계가 없음)
    if (workflowState.status === 'executing' && step === 'completed') {
      return 'active';
    }

    if (stepIdx < currentIdx) return 'completed';
    if (stepIdx === currentIdx) return 'active';
    return 'pending';
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="p-3 border-b bg-gradient-to-r from-purple-500/10 to-blue-500/10">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Brain className="w-5 h-5 text-purple-400" />
            <span className="font-semibold text-sm">Agent Mode</span>
          </div>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            {/* RAG Toggle */}
            <button
              onClick={() => setUseRAG(!useRAG)}
              disabled={!isRAGAvailable}
              className={`flex items-center gap-1 px-2 py-1 rounded text-xs ${
                useRAG && isRAGAvailable
                  ? 'bg-primary/20 text-primary'
                  : 'bg-muted text-muted-foreground'
              } disabled:opacity-50`}
              title={isRAGAvailable ? 'RAG 지식 베이스 사용' : 'RAG 서비스 불가'}
            >
              <BookOpen className="w-3.5 h-3.5" />
              RAG
            </button>
            {/* 🔥 Memory Stats */}
            {memoryStats.messageCount > 0 && (
              <div className="flex items-center gap-1 text-cyan-400">
                <Database className="w-3.5 h-3.5" />
                <span>{memoryStats.messageCount}</span>
              </div>
            )}
            <div className="flex items-center gap-1">
              <Users className="w-3.5 h-3.5" />
              <span>{allAvailableAIs.length} AIs ({healthyAIs.length} active)</span>
            </div>
          </div>
        </div>
        <p className="text-xs text-muted-foreground mt-1">
          AI 에이전트가 분석, 토론, 해결책 제안 후 승인을 받아 실행합니다
        </p>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* 워크플로우 진행 상태 */}
        {workflowState && (
          <div className="bg-muted/30 rounded-lg p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">워크플로우 진행</span>
              <button
                onClick={handleNew}
                className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"
              >
                <RefreshCw className="w-3 h-3" />
                새로 시작
              </button>
            </div>

            <WorkflowStep step="입력 분류" status={getStepStatus('classifying')}>
              {workflowState.classification && (
                <ClassificationBadge classification={workflowState.classification} />
              )}
            </WorkflowStep>

            <WorkflowStep step="분석 수행" status={getStepStatus('analyzing')}>
              {workflowState.assignments && (
                <AgentList
                  agents={workflowState.assignments.map(a => a.ai)}
                  activeAgent={workflowState.status === 'analyzing' ? workflowState.assignments[0]?.ai : undefined}
                />
              )}
            </WorkflowStep>

            {workflowState.classification?.complexity !== 'simple' && (
              <WorkflowStep step="AI 토론" status={getStepStatus('discussing')}>
                {workflowState.discussion && (
                  <div className="text-xs">
                    합의: {workflowState.discussion.consensusReached ? 'Yes' : 'No'} |
                    품질: {Math.round(workflowState.discussion.qualityScore * 100)}%
                  </div>
                )}
              </WorkflowStep>
            )}

            <WorkflowStep step="해결책 제안" status={getStepStatus('proposing')} />

            <WorkflowStep step="사용자 승인" status={getStepStatus('awaiting_approval')} />

            <WorkflowStep step="실행 완료" status={getStepStatus('completed')} />
          </div>
        )}

        {/* 분석 결과 */}
        {workflowState?.analysis && (
          <div className="bg-muted/30 rounded-lg p-3 space-y-2">
            <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <Eye className="w-3.5 h-3.5" />
              분석 결과
              {workflowState.status === 'completed' && (
                <span className="ml-auto text-green-400 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" />
                  완료
                </span>
              )}
            </div>
            <p className="text-sm">{workflowState.analysis.summary}</p>
            {workflowState.analysis.summary === 'Analysis completed with partial results' && (
              <div className="text-xs text-yellow-400 bg-yellow-500/10 p-2 rounded flex items-center gap-2">
                <AlertTriangle className="w-3.5 h-3.5" />
                NCO 엔진 연결을 확인해주세요. AI 분석이 제한적으로 수행되었습니다.
              </div>
            )}

            {workflowState.analysis.issues.length > 0 && (
              <div className="space-y-1 mt-2">
                {workflowState.analysis.issues.map((issue, idx) => (
                  <div
                    key={idx}
                    className={`flex items-start gap-2 text-xs p-2 rounded ${
                      issue.severity === 'error' || issue.severity === 'critical' ? 'bg-red-500/10' :
                      issue.severity === 'warning' ? 'bg-yellow-500/10' : 'bg-blue-500/10'
                    }`}
                  >
                    <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                    <div>
                      <div>{issue.message}</div>
                      {issue.suggestion && (
                        <div className="text-muted-foreground mt-0.5">{issue.suggestion}</div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {workflowState.analysis.recommendations.length > 0 && (
              <div className="mt-2">
                <div className="text-xs font-medium text-muted-foreground mb-1">권장 사항:</div>
                <ul className="list-disc list-inside text-xs space-y-0.5 text-muted-foreground">
                  {workflowState.analysis.recommendations.map((rec, idx) => (
                    <li key={idx}>{rec}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* 토론 결과 */}
        {workflowState?.discussion && (
          <div className="bg-muted/30 rounded-lg p-3 space-y-2">
            <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <MessageSquare className="w-3.5 h-3.5" />
              토론 결과
            </div>

            {workflowState.discussion.keyPoints.length > 0 && (
              <div>
                <div className="text-xs font-medium">핵심 포인트:</div>
                <ul className="list-disc list-inside text-xs space-y-0.5 text-muted-foreground">
                  {workflowState.discussion.keyPoints.map((point, idx) => (
                    <li key={idx}>{point}</li>
                  ))}
                </ul>
              </div>
            )}

            {workflowState.discussion.conclusion && (
              <div className="text-sm mt-2 p-2 bg-primary/5 rounded">
                <strong>결론:</strong> {workflowState.discussion.conclusion}
              </div>
            )}
          </div>
        )}

        {/* 제안 및 승인 */}
        {workflowState?.proposal && workflowState.status === 'awaiting_approval' && (
          <ProposalView
            proposal={workflowState.proposal}
            onApprove={handleApprove}
            onReject={handleReject}
            onModify={handleModify}
            isExecuting={isRunning}
          />
        )}

        {/* 실행 결과 */}
        {workflowState?.executionResult && (
          <div className={`p-3 rounded-lg ${
            workflowState.executionResult.success ? 'bg-green-500/10 border border-green-500/20' : 'bg-red-500/10 border border-red-500/20'
          }`}>
            <div className="flex items-center gap-2">
              {workflowState.executionResult.success ? (
                <CheckCircle2 className="w-5 h-5 text-green-500" />
              ) : (
                <XCircle className="w-5 h-5 text-red-500" />
              )}
              <span className="font-medium text-sm">{workflowState.executionResult.message}</span>
            </div>
            {workflowState.executionResult.appliedChanges && (
              <div className="mt-2 text-xs text-muted-foreground">
                변경된 파일: {workflowState.executionResult.appliedChanges.join(', ')}
              </div>
            )}
          </div>
        )}

        {/* 히스토리 */}
        {history.length > 0 && !workflowState && (
          <div className="space-y-2">
            <div className="text-xs font-medium text-muted-foreground">이전 워크플로우:</div>
            {history.slice(-3).reverse().map((h) => (
              <div key={h.id} className="text-xs bg-muted/20 p-2 rounded">
                <div className="flex items-center justify-between">
                  <span className="truncate flex-1">{h.input.substring(0, 50)}...</span>
                  <span className={h.status === 'completed' ? 'text-green-400' : 'text-red-400'}>
                    {h.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Input Area */}
      <div className="p-4 border-t bg-muted/20">
        {/* 실시간 분류 표시 */}
        {liveClassification && !workflowState && (
          <div className="mb-2 p-2 bg-muted/30 rounded-lg">
            <ClassificationBadge classification={liveClassification} />
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {liveClassification.suggestedAgents.map(ai => (
                <span key={ai} className="px-1.5 py-0.5 rounded text-xs bg-primary/10 text-primary">
                  {ai}
                </span>
              ))}
              {liveClassification.requiresApproval && (
                <span className="px-1.5 py-0.5 rounded text-xs bg-yellow-500/10 text-yellow-400 flex items-center gap-1">
                  <Shield className="w-3 h-3" />
                  승인 필요
                </span>
              )}
            </div>
          </div>
        )}

        <div className="relative">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleStart();
              }
            }}
            placeholder="분석할 코드나 요청을 입력하세요..."
            disabled={isRunning || (workflowState?.status === 'awaiting_approval')}
            className="w-full p-3 pr-12 bg-background border rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-primary/50 disabled:opacity-50 text-sm"
            rows={3}
            data-testid="chat-input"
            aria-label="Agent chat input"
          />
          <button
            onClick={handleStart}
            disabled={!input.trim() || isRunning || (workflowState?.status === 'awaiting_approval')}
            className="absolute right-2 bottom-2 p-2 bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg disabled:opacity-50 transition-colors"
            data-testid="chat-send-button"
            aria-label="Start agent analysis"
          >
            {isRunning ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <ArrowRight className="w-4 h-4" />
            )}
          </button>
        </div>

        <div className="flex items-center justify-between mt-2 text-xs text-muted-foreground">
          <span>Enter로 분석 시작</span>
          <div className="flex items-center gap-1">
            <Clock className="w-3 h-3" />
            <span>예상 {liveClassification?.estimatedSteps || 3}단계</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AgentChat;
