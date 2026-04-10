/**
 * RealtimeQuickStart - Quick start component for realtime discussion
 *
 * Features:
 * - One-click discussion start
 * - Auto-select default AI participants
 * - Quick configuration presets
 * - Fast entry to realtime discussion
 */

import React, { useState, useEffect } from 'react';
import { Play, Sparkles, Users, Zap, Target, Settings, MessageSquare } from 'lucide-react';
import { REALTIME_CONFIG } from '@/lib/constants';
import type { AIProvider } from '@/types/ai-provider';
import type { AIInfo } from '@/types/chat';
import { useNavigation } from '@/context/NavigationContext';

import { componentLogger } from '@/lib/logger';
interface QuickStartPreset {
  name: string;
  icon: React.ReactNode;
  description: string;
  participants: AIProvider[];
  topic: string;
}

const QUICK_START_PRESETS: QuickStartPreset[] = [
  // 1. 개발/엔지니어링
  {
    name: '코드 리뷰',
    icon: <Sparkles className="w-5 h-5" />,
    description: '작성한 코드의 품질과 패턴 개선',
    participants: ['claude-code', 'gemini', 'aider'],
    topic: '현재 작성된 코드의 가독성, 성능, 유지보수성을 검토하고 개선안을 제안해줘.',
  },
  {
    name: '시스템 아키텍처',
    icon: <Zap className="w-5 h-5" />,
    description: '대규모 시스템 설계 및 구조',
    participants: ['claude-code', 'gemini', 'codex'],
    topic: '확장성 있고 장애 허용(Fault-tolerant)이 가능한 마이크로서비스 아키텍처를 설계해줘.',
  },
  {
    name: '디버깅 세션',
    icon: <Users className="w-5 h-5" />,
    description: '복잡한 버그 원인 분석',
    participants: ['gemini', 'claude-code', 'cursor-agent'],
    topic: '발생하고 있는 레이스 컨디션(Race Condition) 문제의 원인을 분석하고 해결책을 찾아줘.',
  },
  {
    name: 'API 설계',
    icon: <Target className="w-5 h-5" />,
    description: 'RESTful/GraphQL API 명세',
    participants: ['claude-code', 'copilot', 'gemini'],
    topic: '사용자 관리 및 인증을 위한 RESTful API 엔드포인트를 설계하고 명세해줘.',
  },
  {
    name: '리팩토링 제안',
    icon: <Zap className="w-5 h-5" />,
    description: '레거시 코드 개선',
    participants: ['opencode', 'aider', 'cursor-agent'],
    topic: '복잡한 조건문과 중복 로직이 많은 레거시 코드를 모던한 패턴으로 리팩토링해줘.',
  },

  // 2. 기획/브레인스토밍
  {
    name: '아이디어 발상',
    icon: <Sparkles className="w-5 h-5" />,
    description: '새로운 서비스/기능 아이디어',
    participants: ['gemini', 'claude-code', 'ollama'],
    topic: 'AI를 활용한 개인화된 학습 보조 서비스의 핵심 기능 아이디어를 10가지 제안해줘.',
  },
  {
    name: '사용자 시나리오',
    icon: <Users className="w-5 h-5" />,
    description: 'UX/UI 흐름 설계',
    participants: ['claude-code', 'gemini', 'copilot'],
    topic: '쇼핑몰 앱에서 사용자가 상품을 검색하고 결제하기까지의 이상적인 사용자 시나리오를 작성해줘.',
  },
  {
    name: '페르소나 정의',
    icon: <Users className="w-5 h-5" />,
    description: '타겟 사용자 분석',
    participants: ['gemini', 'claude-code', 'ollama'],
    topic: '30대 직장인을 타겟으로 한 생산성 앱의 주요 사용자 페르소나 3가지를 정의해줘.',
  },
  {
    name: '기능 명세서',
    icon: <Target className="w-5 h-5" />,
    description: '구체적인 기능 요구사항',
    participants: ['claude-code', 'opencode', 'gemini'],
    topic: '실시간 채팅 기능의 MVP(Minimum Viable Product) 기능 명세서를 작성해줘.',
  },
  {
    name: '시장 분석',
    icon: <Target className="w-5 h-5" />,
    description: '경쟁사 및 트렌드 분석',
    participants: ['gemini', 'ollama', 'claude-code'],
    topic: '현재 생성형 AI 시장의 주요 트렌드와 경쟁 서비스들의 특징을 분석해줘.',
  },

  // 3. 보안/인프라
  {
    name: '보안 취약점 점검',
    icon: <Settings className="w-5 h-5" />,
    description: '코드 및 인프라 보안 진단',
    participants: ['claude-code', 'gemini', 'aider'],
    topic: '웹 애플리케이션의 주요 보안 취약점(OWASP Top 10)을 점검하고 대응 방안을 마련해줘.',
  },
  {
    name: '클라우드 인프라',
    icon: <Zap className="w-5 h-5" />,
    description: 'AWS/GCP/Azure 구성',
    participants: ['gemini', 'codex', 'opencode'],
    topic: '고가용성을 보장하는 AWS 기반의 웹 서비스 인프라 구성을 제안해줘.',
  },
  {
    name: 'CI/CD 파이프라인',
    icon: <Settings className="w-5 h-5" />,
    description: '배포 자동화 프로세스',
    participants: ['opencode', 'aider', 'cursor-agent'],
    topic: 'GitHub Actions를 활용한 효율적인 CI/CD 파이프라인 구축 방안을 설계해줘.',
  },
  {
    name: 'DB 모델링',
    icon: <Target className="w-5 h-5" />,
    description: 'ERD 및 데이터 구조',
    participants: ['claude-code', 'gemini', 'copilot'],
    topic: '이커머스 서비스의 주문, 결제, 배송 처리를 위한 데이터베이스 모델링(ERD)을 해줘.',
  },
  {
    name: '도커/쿠버네티스',
    icon: <Zap className="w-5 h-5" />,
    description: '컨테이너 오케스트레이션',
    participants: ['gemini', 'opencode', 'codex'],
    topic: '마이크로서비스들을 쿠버네티스 환경에서 효율적으로 배포하고 관리하기 위한 전략을 세워줘.',
  },

  // 4. 데이터/AI
  {
    name: '데이터 전처리',
    icon: <Sparkles className="w-5 h-5" />,
    description: '머신러닝 학습 데이터 준비',
    participants: ['gemini', 'claude-code', 'ollama'],
    topic: '자연어 처리 모델 학습을 위한 텍스트 데이터 전처리 및 정제 파이프라인을 설계해줘.',
  },
  {
    name: '프롬프트 엔지니어링',
    icon: <MessageSquare className="w-5 h-5" />,
    description: '최적의 프롬프트 작성',
    participants: ['claude-code', 'gemini', 'opencode'],
    topic: 'LLM이 정확하고 창의적인 마케팅 문구를 생성하도록 유도하는 프롬프트 엔지니어링 전략을 제안해줘.',
  },
  {
    name: 'RAG 시스템 구축',
    icon: <Zap className="w-5 h-5" />,
    description: '문서 기반 질의응답 시스템',
    participants: ['gemini', 'opencode', 'claude-code'],
    topic: '사내 위키 문서를 기반으로 정확한 답변을 제공하는 RAG(Retrieval-Augmented Generation) 시스템을 설계해줘.',
  },
  {
    name: 'AI 윤리 가이드',
    icon: <Users className="w-5 h-5" />,
    description: 'AI 서비스 윤리 정책',
    participants: ['claude-code', 'gemini', 'ollama'],
    topic: 'AI 서비스 개발 시 고려해야 할 편향성 방지 및 윤리적 가이드라인을 수립해줘.',
  },
  {
    name: '데이터 시각화',
    icon: <Target className="w-5 h-5" />,
    description: '인사이트 도출을 위한 시각화',
    participants: ['gemini', 'codex', 'copilot'],
    topic: '매출 데이터를 분석하여 비즈니스 인사이트를 효과적으로 전달할 수 있는 대시보드 시각화 방안을 제안해줘.',
  },

  // 5. 학습/멘토링
  {
    name: '기술 면접 준비',
    icon: <Users className="w-5 h-5" />,
    description: '모의 면접 및 피드백',
    participants: ['claude-code', 'gemini', 'ollama'],
    topic: '프론트엔드 개발자 기술 면접 대비를 위한 주요 질문 리스트와 모범 답안을 준비해줘.',
  },
  {
    name: '알고리즘 학습',
    icon: <Zap className="w-5 h-5" />,
    description: '자료구조 및 알고리즘 풀이',
    participants: ['codex', 'opencode', 'gemini'],
    topic: '동적 계획법(Dynamic Programming)의 개념을 설명하고 대표적인 예제 문제 풀이를 도와줘.',
  },
  {
    name: '로드맵 설계',
    icon: <Target className="w-5 h-5" />,
    description: '커리어 및 학습 계획',
    participants: ['gemini', 'claude-code', 'ollama'],
    topic: '풀스택 개발자가 되기 위한 6개월 학습 로드맵과 추천 학습 자료를 정리해줘.',
  },
  {
    name: '최신 트렌드',
    icon: <Sparkles className="w-5 h-5" />,
    description: 'IT 기술 동향 파악',
    participants: ['gemini', 'claude-code', 'ollama'],
    topic: '2025년 주목해야 할 웹 개발 기술 트렌드와 도입 시 고려사항을 정리해줘.',
  },
  {
    name: '기술 블로그',
    icon: <MessageSquare className="w-5 h-5" />,
    description: '기술 아티클 작성',
    participants: ['claude-code', 'gemini', 'copilot'],
    topic: 'React의 동작 원리와 가상 돔(Virtual DOM)에 대해 설명하는 기술 블로그 글의 개요를 작성해줘.',
  },

  // 6. 비즈니스/마케팅
  {
    name: '사업계획서',
    icon: <Target className="w-5 h-5" />,
    description: '비즈니스 모델 및 전략',
    participants: ['claude-code', 'gemini', 'ollama'],
    topic: '구독형 SW 서비스(SaaS) 런칭을 위한 초기 사업계획서의 핵심 목차와 내용을 구성해줘.',
  },
  {
    name: '마케팅 전략',
    icon: <Users className="w-5 h-5" />,
    description: '브랜드 및 홍보 전략',
    participants: ['gemini', 'claude-code', 'copilot'],
    topic: '2030 세대를 타겟으로 한 신규 모바일 앱의 디지털 마케팅 전략을 수립해줘.',
  },
  {
    name: '회의록 요약',
    icon: <MessageSquare className="w-5 h-5" />,
    description: '미팅 내용 정리',
    participants: ['claude-code', 'gemini', 'ollama'],
    topic: '긴 전략 회의 녹취록을 바탕으로 핵심 안건, 결정 사항, 향후 실행 계획(Action Item)을 요약해줘.',
  },
  {
    name: '이메일 작성',
    icon: <MessageSquare className="w-5 h-5" />,
    description: '비즈니스 커뮤니케이션',
    participants: ['claude-code', 'gemini', 'copilot'],
    topic: '해외 파트너사에게 프로젝트 제휴를 제안하는 정중하고 설득력 있는 비즈니스 이메일 초안을 작성해줘.',
  },
  {
    name: '고객 응대',
    icon: <Users className="w-5 h-5" />,
    description: 'CS 매뉴얼 및 스크립트',
    participants: ['gemini', 'claude-code', 'ollama'],
    topic: '서비스 장애 발생 시 고객 불만을 완화하고 신뢰를 회복할 수 있는 CS 응대 스크립트를 작성해줘.',
  },
];

interface RealtimeQuickStartProps {
  onStart?: (config: { topic: string; participants: AIProvider[] }) => void;
  onTopicSelect?: (config: { topic: string; participants: AIProvider[] }) => void;
}

export function RealtimeQuickStart({ onStart, onTopicSelect }: RealtimeQuickStartProps) {
  const [availableAIs, setAvailableAIs] = useState<AIInfo[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const { navigate } = useNavigation();

  // Load available AIs from live status API (has actual running state)
  useEffect(() => {
    const loadAIs = async () => {
      try {
        const response = await fetch('/api/ai-live-status');
        const data = await response.json();
        // Transform live status to AIInfo format
        const providers = (data.providers || []).map((p: any) => ({
          id: p.id,
          name: p.id.charAt(0).toUpperCase() + p.id.slice(1).replace(/-/g, ' '),
          isRunning: p.daemonRunning && p.enabled,
          isRateLimited: p.status === 'rateLimited',
          status: p.status,
        }));
        setAvailableAIs(providers);
      } catch (error) {
        componentLogger.error('Failed to load AI providers:', error);
      }
    };

    loadAIs();
    const interval = setInterval(loadAIs, 3000);
    return () => clearInterval(interval);
  }, []);

  const handleQuickStart = async (preset: QuickStartPreset) => {
    const runningAIs = availableAIs.filter(ai => ai.isRunning && !ai.isRateLimited);
    const availableParticipants = preset.participants.filter(p =>
      runningAIs.some(ai => ai.id === p)
    );

    const participants = availableParticipants.length >= REALTIME_CONFIG.minParticipants
      ? availableParticipants
      : REALTIME_CONFIG.defaultParticipants.filter(p =>
          runningAIs.some(ai => ai.id === p)
        );

    if (participants.length < REALTIME_CONFIG.minParticipants) {
      alert(`Need at least ${REALTIME_CONFIG.minParticipants} available AI providers`);
      return;
    }

    if (onTopicSelect) {
      onTopicSelect({ topic: preset.topic, participants });
      return;
    }
    
    setIsLoading(true);
    try {
      // Start real AI discussion on server (uses runRealDiscussion)
      const response = await fetch('/api/realtime/start-demo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: preset.topic,
          participants: participants,
          rounds: 3,
          workspaceId: 'NCO-Dashboard',
          workspaceName: 'NCO-Dashboard',
        }),
      });

      const data = await response.json();
      const sessionId = data.sessionId || data.session?.id || `discussion_${Date.now()}`;

      // Save to recent discussions
      const newDiscussion = {
        id: sessionId,
        topic: preset.topic,
        participants,
        startTime: Date.now(),
        status: 'active',
        messageCount: 0,
      };

      const stored = localStorage.getItem('nco_recent_discussions');
      const recentDiscussions = stored ? JSON.parse(stored) : [];
      const updated = [newDiscussion, ...recentDiscussions.slice(0, 9)];
      localStorage.setItem('nco_recent_discussions', JSON.stringify(updated));
      
      if (onStart) {
        onStart({ topic: preset.topic, participants });
      } else {
        // Navigate to dashboard which uses SSE for real-time updates
        navigate(`/dashboard?sessionId=${sessionId}`);
      }
    } catch (error) {
      componentLogger.error('Failed to start quick discussion:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const runningAIs = availableAIs.filter(ai => ai.isRunning && !ai.isRateLimited);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Zap className="w-5 h-5 text-primary" />
          Quick Start
        </h3>
        <div className="text-sm text-muted-foreground">
          {runningAIs.length} AIs available
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {QUICK_START_PRESETS.map((preset) => {
          const availableCount = preset.participants.filter(p =>
            runningAIs.some(ai => ai.id === p)
          ).length;

          const canStart = availableCount >= REALTIME_CONFIG.minParticipants;

          return (
            <button
              key={preset.name}
              onClick={() => handleQuickStart(preset)}
              disabled={!canStart || isLoading}
              className={`
                p-4 rounded-lg border transition-all text-left
                ${canStart
                  ? 'border-primary/30 hover:border-primary bg-primary/5 hover:bg-primary/10'
                  : 'border-border bg-muted/30 opacity-50 cursor-not-allowed'
                }
              `}
            >
              <div className="flex items-center gap-2 mb-2">
                <div className="text-primary">{preset.icon}</div>
                <h4 className="font-semibold">{preset.name}</h4>
              </div>

              <p className="text-sm text-muted-foreground mb-3">
                {preset.description}
              </p>

              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1 text-muted-foreground">
                  <Users className="w-3 h-3" />
                  {availableCount}/{preset.participants.length} AIs
                </span>
                {canStart && (
                  <span className="flex items-center gap-1 text-primary">
                    <Target className="w-3 h-3" />
                    Select
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {runningAIs.length < REALTIME_CONFIG.minParticipants && (
        <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-sm flex items-center gap-2">
          <Sparkles className="w-4 h-4" />
          Need at least {REALTIME_CONFIG.minParticipants} available AI providers. Please check AI status.
        </div>
      )}
    </div>
  );
}
