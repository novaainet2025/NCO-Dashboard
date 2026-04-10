/**
 * MigrationPanel Component
 *
 * UI for managing Next.js migration from downloaded sites
 * AI 병렬 마이그레이션 지원 (NCO 통합)
 */

import React, { useState, useCallback, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Play,
  Pause,
  CheckCircle2,
  XCircle,
  Clock,
  FileCode,
  Image,
  Palette,
  Zap,
  TestTube,
  Rocket,
  ChevronRight,
  ChevronDown,
  RefreshCw,
  Eye,
  Download,
  Settings,
  AlertTriangle,
  Bot,
  Cpu,
  Sparkles,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { ALL_AI_PROVIDERS } from '@/types/ai-provider';

// AI 프로바이더 아이콘 및 색상
const AI_PROVIDER_CONFIG: Record<string, { color: string; icon: string }> = {
  gemini: { color: 'bg-blue-500', icon: '✦' },
  ollama: { color: 'bg-green-500', icon: '🦙' },
  codex: { color: 'bg-purple-500', icon: '⚡' },
  'claude-code': { color: 'bg-orange-500', icon: '🤖' },
  pipeline: { color: 'bg-cyan-500', icon: '⚙️' },
};

interface MigrationStep {
  id: string;
  phase: number;
  name: string;
  description: string;
  status: 'pending' | 'in_progress' | 'completed' | 'skipped' | 'failed';
  progress?: number;
  duration?: number;
  error?: string;
  ai?: string; // AI 프로바이더 (gemini, ollama, codex, claude-code, pipeline)
}

interface MigrationStats {
  totalAssets: number;
  migratedAssets: number;
  totalComponents: number;
  convertedComponents: number;
  animationsDetected: number;
  animationsConverted: number;
  visualTestsPassed: boolean;
}

interface MigrationPanelProps {
  downloadDir: string;
  siteName: string;
  sourceUrl: string;
  taskId: string; // 다운로드 태스크 ID
  onMigrationComplete?: (result: { success: boolean; outputDir: string }) => void;
  className?: string;
  useAI?: boolean; // AI 병렬 마이그레이션 사용 여부 (기본: true)
}

const PHASE_ICONS: Record<number, React.ReactNode> = {
  1: <Settings className="w-4 h-4" />,
  2: <Eye className="w-4 h-4" />,
  3: <Image className="w-4 h-4" />,
  4: <FileCode className="w-4 h-4" />,
  5: <Zap className="w-4 h-4" />,
  6: <TestTube className="w-4 h-4" />,
};

const PHASE_NAMES: Record<number, string> = {
  1: '프로젝트 설정',
  2: '베이스라인 캡처',
  3: '에셋 마이그레이션',
  4: '컴포넌트 변환',
  5: '애니메이션 마이그레이션',
  6: '검증 테스트',
};

export function MigrationPanel({
  downloadDir,
  siteName,
  sourceUrl,
  taskId,
  onMigrationComplete,
  className,
  useAI = true,
}: MigrationPanelProps) {
  const [isRunning, setIsRunning] = useState(false);
  const [currentPhase, setCurrentPhase] = useState(0);
  const [steps, setSteps] = useState<MigrationStep[]>([]);
  const [expandedPhases, setExpandedPhases] = useState<Set<number>>(new Set([1]));
  const [stats, setStats] = useState<MigrationStats>({
    totalAssets: 0,
    migratedAssets: 0,
    totalComponents: 0,
    convertedComponents: 0,
    animationsDetected: 0,
    animationsConverted: 0,
    visualTestsPassed: false,
  });
  const [error, setError] = useState<string | null>(null);
  const [aiProgress, setAiProgress] = useState(0);
  const [currentAI, setCurrentAI] = useState<string | null>(null);
  const [migrationId, setMigrationId] = useState<string | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);

  // SSE 연결 설정 (AI 마이그레이션 진행 상황 수신)
  useEffect(() => {
    if (!useAI || !isRunning) return;

    const eventSource = new EventSource('/api/downloader/events');
    eventSourceRef.current = eventSource;

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);

        if (data.type === 'ai-migration' && data.taskId === taskId) {
          // AI 마이그레이션 진행 상황 업데이트
          setAiProgress(data.progress || 0);
          setCurrentAI(data.ai || null);

          // 페이즈별 상태 업데이트
          const phaseMap: Record<string, number> = {
            'init': 0,
            'analysis': 1,
            'css-planning': 2,
            'component-conversion': 3,
            'migration': 4,
            'verification': 5,
            'complete': 6,
          };

          const phaseNum = phaseMap[data.phase];
          if (phaseNum !== undefined) {
            setCurrentPhase(phaseNum);
            setExpandedPhases((prev) => new Set([...prev, phaseNum]));

            // 스텝 상태 업데이트
            if (data.status === 'in_progress') {
              setSteps((prev) =>
                prev.map((step) =>
                  step.phase === phaseNum && step.status === 'pending'
                    ? { ...step, status: 'in_progress', ai: data.ai }
                    : step
                )
              );
            } else if (data.status === 'completed') {
              setSteps((prev) =>
                prev.map((step) =>
                  step.phase === phaseNum
                    ? { ...step, status: 'completed', ai: data.ai }
                    : step
                )
              );

              // 통계 업데이트
              if (data.stats) {
                setStats((prev) => ({
                  ...prev,
                  migratedAssets: data.stats.totalAssets || prev.migratedAssets,
                  totalAssets: data.stats.totalAssets || prev.totalAssets,
                  convertedComponents: data.stats.components || prev.convertedComponents,
                  totalComponents: data.stats.components || prev.totalComponents,
                  animationsDetected: data.stats.animations || prev.animationsDetected,
                  animationsConverted: data.stats.animations || prev.animationsConverted,
                }));
              }
            }
          }

          // 완료 처리
          if (data.phase === 'complete' && data.status === 'success') {
            setIsRunning(false);
            setStats((prev) => ({ ...prev, visualTestsPassed: true }));
            onMigrationComplete?.({
              success: true,
              outputDir: data.outputDir || `./nextjs-${siteName}`,
            });
          }

          // 에러 처리
          if (data.phase === 'error' || data.status === 'failed') {
            setError(data.error || 'Migration failed');
            setIsRunning(false);
          }
        }
      } catch (e) {
        // JSON 파싱 에러 무시
      }
    };

    eventSource.onerror = () => {
      // 에러 시 재연결 시도
      setTimeout(() => {
        if (isRunning && eventSourceRef.current === eventSource) {
          eventSource.close();
          eventSourceRef.current = new EventSource('/api/downloader/events');
        }
      }, 1000);
    };

    return () => {
      eventSource.close();
      eventSourceRef.current = null;
    };
  }, [useAI, isRunning, taskId, siteName, onMigrationComplete]);

  // Initialize migration steps
  const initializeSteps = useCallback(() => {
    const initialSteps: MigrationStep[] = [
      {
        id: '1-1',
        phase: 1,
        name: 'Next.js 프로젝트 생성',
        description: 'TypeScript, Tailwind, App Router',
        status: 'pending',
      },
      {
        id: '1-2',
        phase: 1,
        name: '의존성 설치',
        description: 'Framer Motion, 유틸리티',
        status: 'pending',
      },
      {
        id: '2-1',
        phase: 2,
        name: '베이스라인 스크린샷',
        description: '4개 브레이크포인트 캡처',
        status: 'pending',
      },
      {
        id: '2-2',
        phase: 2,
        name: 'CSS 변수 추출',
        description: '디자인 토큰 분석',
        status: 'pending',
      },
      {
        id: '3-1',
        phase: 3,
        name: '이미지 복사',
        description: 'public/images로 이동',
        status: 'pending',
      },
      {
        id: '3-2',
        phase: 3,
        name: '폰트 설정',
        description: 'next/font 구성',
        status: 'pending',
      },
      {
        id: '4-1',
        phase: 4,
        name: 'HTML 파싱',
        description: 'AST 생성 및 분석',
        status: 'pending',
      },
      {
        id: '4-2',
        phase: 4,
        name: 'React 컴포넌트 생성',
        description: 'JSX 변환',
        status: 'pending',
      },
      {
        id: '4-3',
        phase: 4,
        name: 'Tailwind 스타일 적용',
        description: '클래스 매핑',
        status: 'pending',
      },
      {
        id: '5-1',
        phase: 5,
        name: '애니메이션 감지',
        description: 'GSAP, Lottie, CSS',
        status: 'pending',
      },
      {
        id: '5-2',
        phase: 5,
        name: 'Framer Motion 변환',
        description: '변환 가능한 애니메이션',
        status: 'pending',
      },
      {
        id: '5-3',
        phase: 5,
        name: 'Legacy Island 생성',
        description: '변환 불가 애니메이션',
        status: 'pending',
      },
      {
        id: '6-1',
        phase: 6,
        name: '시각적 비교',
        description: '픽셀 단위 검증',
        status: 'pending',
      },
      {
        id: '6-2',
        phase: 6,
        name: 'Lighthouse 감사',
        description: '성능, 접근성, SEO',
        status: 'pending',
      },
    ];
    setSteps(initialSteps);
    setCurrentPhase(0);
  }, []);

  // Start migration (AI 병렬 또는 기존 방식)
  const startMigration = useCallback(async () => {
    setIsRunning(true);
    setError(null);
    initializeSteps();
    setCurrentPhase(1);
    setAiProgress(0);
    setCurrentAI(null);

    if (useAI) {
      // AI 병렬 마이그레이션 API 호출
      try {
        const response = await fetch('/api/downloader/migrate-ai-parallel', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            taskId,
            projectName: siteName,
            aiProviders: ALL_AI_PROVIDERS.filter(p => p !== 'gemini-api' && p !== 'copilot' && p !== 'cursor-agent' && p !== 'aider'),
            parallelPhases: true,
          }),
        });

        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.error || 'Migration failed');
        }

        setMigrationId(result.migrationId);

        // 결과는 SSE를 통해 실시간으로 수신됨
        // API 호출 자체가 완료되면 마이그레이션도 완료됨
        if (result.success) {
          setIsRunning(false);
          setStats((prev) => ({
            ...prev,
            migratedAssets: result.stats?.totalAssets || 0,
            totalAssets: result.stats?.totalAssets || 0,
            convertedComponents: result.stats?.components || 0,
            totalComponents: result.stats?.components || 0,
            animationsDetected: result.stats?.animations || 0,
            animationsConverted: result.stats?.animations || 0,
            visualTestsPassed: true,
          }));

          // 모든 스텝을 완료 상태로 업데이트
          setSteps((prev) =>
            prev.map((step) => ({
              ...step,
              status: 'completed' as const,
            }))
          );

          onMigrationComplete?.({
            success: true,
            outputDir: result.outputDir,
          });
        }
      } catch (err) {
        setError((err as Error).message);
        setIsRunning(false);
      }
    } else {
      // 기존 마이그레이션 방식 (시뮬레이션)
      try {
        for (let phase = 1; phase <= 6; phase++) {
          setCurrentPhase(phase);
          setExpandedPhases((prev) => new Set([...prev, phase]));

          setSteps((prev) =>
            prev.map((step) =>
              step.phase === phase && step.status === 'pending'
                ? { ...step, status: 'in_progress' }
                : step
            )
          );

          await new Promise((resolve) => setTimeout(resolve, 1500));

          setSteps((prev) =>
            prev.map((step) =>
              step.phase === phase
                ? {
                    ...step,
                    status: 'completed',
                    duration: Math.random() * 5000 + 1000,
                  }
                : step
            )
          );

          setStats((prev) => ({
            ...prev,
            migratedAssets: phase >= 3 ? 45 : prev.migratedAssets,
            totalAssets: 45,
            convertedComponents: phase >= 4 ? 12 : prev.convertedComponents,
            totalComponents: 12,
            animationsDetected: phase >= 5 ? 8 : prev.animationsDetected,
            animationsConverted: phase >= 5 ? 6 : prev.animationsConverted,
            visualTestsPassed: phase >= 6,
          }));
        }

        onMigrationComplete?.({
          success: true,
          outputDir: `./nextjs-${siteName}`,
        });
      } catch (err) {
        setError((err as Error).message);
        setSteps((prev) =>
          prev.map((step) =>
            step.status === 'in_progress'
              ? { ...step, status: 'failed', error: (err as Error).message }
              : step
          )
        );
      } finally {
        setIsRunning(false);
      }
    }
  }, [siteName, taskId, useAI, initializeSteps, onMigrationComplete]);

  // Toggle phase expansion
  const togglePhase = (phase: number) => {
    setExpandedPhases((prev) => {
      const next = new Set(prev);
      if (next.has(phase)) {
        next.delete(phase);
      } else {
        next.add(phase);
      }
      return next;
    });
  };

  // Group steps by phase
  const stepsByPhase = steps.reduce(
    (acc, step) => {
      if (!acc[step.phase]) acc[step.phase] = [];
      acc[step.phase].push(step);
      return acc;
    },
    {} as Record<number, MigrationStep[]>
  );

  // Calculate overall progress
  const completedSteps = steps.filter((s) => s.status === 'completed').length;
  const totalSteps = steps.length;
  const overallProgress = totalSteps > 0 ? (completedSteps / totalSteps) * 100 : 0;

  return (
    <div className={cn('flex flex-col gap-4', className)}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold flex items-center gap-2">
            Next.js 마이그레이션
            {useAI && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs bg-gradient-to-r from-blue-500 to-purple-500 text-white rounded-full">
                <Sparkles className="w-3 h-3" />
                AI 병렬
              </span>
            )}
          </h3>
          <p className="text-sm text-muted-foreground">
            {siteName} → nextjs-{siteName}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {!isRunning ? (
            <button
              onClick={startMigration}
              className={cn(
                "flex items-center gap-2 px-4 py-2 rounded-lg transition-all",
                useAI
                  ? "bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white"
                  : "bg-primary text-primary-foreground hover:bg-primary/90"
              )}
            >
              {useAI ? <Bot className="w-4 h-4" /> : <Rocket className="w-4 h-4" />}
              {useAI ? 'AI 마이그레이션 시작' : '마이그레이션 시작'}
            </button>
          ) : (
            <button
              onClick={() => setIsRunning(false)}
              className="flex items-center gap-2 px-4 py-2 bg-yellow-500 text-white rounded-lg hover:bg-yellow-600"
            >
              <Pause className="w-4 h-4" />
              일시 정지
            </button>
          )}
        </div>
      </div>

      {/* AI Progress (AI 모드에서만 표시) */}
      {useAI && isRunning && (
        <div className="p-4 bg-gradient-to-r from-blue-500/10 to-purple-500/10 border border-blue-500/20 rounded-lg">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <Bot className="w-4 h-4 text-blue-500 animate-pulse" />
              <span className="text-sm font-medium">AI 병렬 처리 중</span>
            </div>
            <div className="flex items-center gap-2">
              {currentAI && AI_PROVIDER_CONFIG[currentAI] && (
                <span className={cn(
                  "inline-flex items-center gap-1 px-2 py-0.5 text-xs text-white rounded-full",
                  AI_PROVIDER_CONFIG[currentAI].color
                )}>
                  {AI_PROVIDER_CONFIG[currentAI].icon} {currentAI}
                </span>
              )}
              <span className="text-sm text-muted-foreground">{aiProgress}%</span>
            </div>
          </div>
          <div className="h-2 bg-muted rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-gradient-to-r from-blue-500 to-purple-500"
              initial={{ width: 0 }}
              animate={{ width: `${aiProgress}%` }}
              transition={{ duration: 0.3 }}
            />
          </div>
          <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
            <span>사용 중인 AI:</span>
            {ALL_AI_PROVIDERS.filter(p => p !== 'gemini-api' && p !== 'copilot' && p !== 'cursor-agent' && p !== 'aider').map((ai) => (
              <span
                key={ai}
                className={cn(
                  "inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded",
                  currentAI === ai
                    ? `${AI_PROVIDER_CONFIG[ai]?.color} text-white`
                    : "bg-muted text-muted-foreground"
                )}
              >
                {AI_PROVIDER_CONFIG[ai]?.icon} {ai}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Progress Overview */}
      <div className="p-4 bg-muted/50 rounded-lg">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium">전체 진행률</span>
          <span className="text-sm text-muted-foreground">
            {completedSteps}/{totalSteps} 단계
          </span>
        </div>
        <div className="h-2 bg-muted rounded-full overflow-hidden">
          <motion.div
            className="h-full bg-primary"
            initial={{ width: 0 }}
            animate={{ width: `${useAI ? aiProgress : overallProgress}%` }}
            transition={{ duration: 0.3 }}
          />
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-4 gap-3">
        <div className="p-3 bg-card border rounded-lg">
          <div className="flex items-center gap-2 text-muted-foreground mb-1">
            <Image className="w-4 h-4" />
            <span className="text-xs">에셋</span>
          </div>
          <div className="text-lg font-semibold">
            {stats.migratedAssets}/{stats.totalAssets}
          </div>
        </div>
        <div className="p-3 bg-card border rounded-lg">
          <div className="flex items-center gap-2 text-muted-foreground mb-1">
            <FileCode className="w-4 h-4" />
            <span className="text-xs">컴포넌트</span>
          </div>
          <div className="text-lg font-semibold">
            {stats.convertedComponents}/{stats.totalComponents}
          </div>
        </div>
        <div className="p-3 bg-card border rounded-lg">
          <div className="flex items-center gap-2 text-muted-foreground mb-1">
            <Zap className="w-4 h-4" />
            <span className="text-xs">애니메이션</span>
          </div>
          <div className="text-lg font-semibold">
            {stats.animationsConverted}/{stats.animationsDetected}
          </div>
        </div>
        <div className="p-3 bg-card border rounded-lg">
          <div className="flex items-center gap-2 text-muted-foreground mb-1">
            <TestTube className="w-4 h-4" />
            <span className="text-xs">시각 테스트</span>
          </div>
          <div className="text-lg font-semibold">
            {stats.visualTestsPassed ? (
              <CheckCircle2 className="w-5 h-5 text-green-500" />
            ) : (
              <Clock className="w-5 h-5 text-muted-foreground" />
            )}
          </div>
        </div>
      </div>

      {/* Phase Steps */}
      <div className="space-y-2">
        {Object.entries(stepsByPhase).map(([phaseNum, phaseSteps]) => {
          const phase = parseInt(phaseNum);
          const isExpanded = expandedPhases.has(phase);
          const phaseCompleted = phaseSteps.every((s) => s.status === 'completed');
          const phaseInProgress = phaseSteps.some((s) => s.status === 'in_progress');
          const phaseFailed = phaseSteps.some((s) => s.status === 'failed');

          return (
            <div key={phase} className="border rounded-lg overflow-hidden">
              {/* Phase Header */}
              <button
                onClick={() => togglePhase(phase)}
                className={cn(
                  'w-full flex items-center justify-between p-3 hover:bg-muted/50 transition-colors',
                  phaseInProgress && 'bg-primary/5',
                  phaseCompleted && 'bg-green-500/5',
                  phaseFailed && 'bg-red-500/5'
                )}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={cn(
                      'w-8 h-8 rounded-full flex items-center justify-center',
                      phaseCompleted && 'bg-green-500 text-white',
                      phaseInProgress && 'bg-primary text-primary-foreground',
                      phaseFailed && 'bg-red-500 text-white',
                      !phaseCompleted && !phaseInProgress && !phaseFailed && 'bg-muted'
                    )}
                  >
                    {phaseCompleted ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : phaseFailed ? (
                      <XCircle className="w-4 h-4" />
                    ) : phaseInProgress ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      PHASE_ICONS[phase]
                    )}
                  </div>
                  <div className="text-left">
                    <div className="font-medium">
                      Phase {phase}: {PHASE_NAMES[phase]}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {phaseSteps.filter((s) => s.status === 'completed').length}/
                      {phaseSteps.length} 완료
                    </div>
                  </div>
                </div>
                {isExpanded ? (
                  <ChevronDown className="w-4 h-4 text-muted-foreground" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-muted-foreground" />
                )}
              </button>

              {/* Phase Steps */}
              <AnimatePresence>
                {isExpanded && (
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: 'auto' }}
                    exit={{ height: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="border-t">
                      {phaseSteps.map((step) => (
                        <div
                          key={step.id}
                          className={cn(
                            'flex items-center gap-3 px-4 py-2 text-sm',
                            step.status === 'in_progress' && 'bg-primary/5'
                          )}
                        >
                          <div className="w-5 h-5 flex items-center justify-center">
                            {step.status === 'completed' && (
                              <CheckCircle2 className="w-4 h-4 text-green-500" />
                            )}
                            {step.status === 'in_progress' && (
                              <RefreshCw className="w-4 h-4 text-primary animate-spin" />
                            )}
                            {step.status === 'failed' && (
                              <XCircle className="w-4 h-4 text-red-500" />
                            )}
                            {step.status === 'pending' && (
                              <div className="w-2 h-2 rounded-full bg-muted-foreground/30" />
                            )}
                            {step.status === 'skipped' && (
                              <div className="w-2 h-2 rounded-full bg-yellow-500" />
                            )}
                          </div>
                          <div className="flex-1">
                            <div className="font-medium">{step.name}</div>
                            <div className="text-xs text-muted-foreground">{step.description}</div>
                          </div>
                          {step.duration && (
                            <div className="text-xs text-muted-foreground">
                              {(step.duration / 1000).toFixed(1)}s
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>

      {/* Error Display */}
      {error && (
        <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-lg">
          <div className="flex items-center gap-2 text-red-600">
            <AlertTriangle className="w-4 h-4" />
            <span className="font-medium">마이그레이션 오류</span>
          </div>
          <p className="mt-1 text-sm text-red-500">{error}</p>
        </div>
      )}

      {/* Completion Actions */}
      {overallProgress === 100 && (
        <div className="p-4 bg-green-500/10 border border-green-500/20 rounded-lg">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-green-600">
              <CheckCircle2 className="w-5 h-5" />
              <span className="font-medium">마이그레이션 완료!</span>
            </div>
            <div className="flex items-center gap-2">
              <button className="flex items-center gap-1 px-3 py-1.5 text-sm bg-white border rounded-lg hover:bg-gray-50">
                <Eye className="w-4 h-4" />
                미리보기
              </button>
              <button className="flex items-center gap-1 px-3 py-1.5 text-sm bg-primary text-primary-foreground rounded-lg hover:bg-primary/90">
                <Download className="w-4 h-4" />
                다운로드
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default MigrationPanel;
