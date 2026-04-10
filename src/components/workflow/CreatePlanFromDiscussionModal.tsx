/**
 * CreatePlanFromDiscussionModal
 *
 * Discussion 완료 시 Plan 자동 생성을 제안하는 모달
 * - Discussion 결론 요약 표시
 * - Plan 기본 정보 입력
 * - 자동 Task 생성 옵션
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  FileText,
  Users,
  Layers,
  CheckCircle2,
  X,
  Sparkles,
  ArrowRight,
  ListTodo,
  Zap,
} from 'lucide-react';
import { usePlanStore } from '@/stores/plan-store';
import { parseTaskPlan, createTasksFromPlan } from '@/lib/workflow/utils/taskplan-parser';
import type { AIProvider } from '@/types/ai-provider';
import { useNavigation } from '@/context/NavigationContext';

import { componentLogger } from '@/lib/logger';
interface DiscussionConclusion {
  sessionId: string;
  topic: string;
  participants: AIProvider[];
  conclusions: string[];
  suggestedPlan?: {
    title: string;
    phases: string[];
    tasks: string[];
  };
}

interface CreatePlanFromDiscussionModalProps {
  isOpen: boolean;
  onClose: () => void;
  discussion: DiscussionConclusion;
  workspaceId?: string;
}

export function CreatePlanFromDiscussionModal({
  isOpen,
  onClose,
  discussion,
  workspaceId = 'NCO-Dashboard',
}: CreatePlanFromDiscussionModalProps) {
  const { createPlanFromDiscussion, linkToDiscussion } = usePlanStore();
  const { navigate } = useNavigation();

  const [step, setStep] = useState<'review' | 'customize' | 'creating' | 'complete'>('review');
  const [planTitle, setPlanTitle] = useState('');
  const [autoCreateTasks, setAutoCreateTasks] = useState(true);
  const [createdPlanId, setCreatedPlanId] = useState<string | null>(null);
  const [createdTaskCount, setCreatedTaskCount] = useState(0);
  const [error, setError] = useState<string | null>(null);

  // Initialize plan title from discussion
  useEffect(() => {
    if (discussion.suggestedPlan?.title) {
      setPlanTitle(discussion.suggestedPlan.title);
    } else {
      setPlanTitle(`Plan: ${discussion.topic.slice(0, 50)}...`);
    }
  }, [discussion]);

  // Generate taskPlan text from conclusions (with defensive null checks)
  const generateTaskPlanText = useCallback((): string => {
    const participants = discussion.participants ?? [];
    const conclusions = discussion.conclusions ?? [];
    const getAI = (idx: number) => participants.length > 0 ? participants[idx % participants.length] : 'claude-code';

    if (discussion.suggestedPlan) {
      const lines: string[] = ['## Task Plan\n'];
      const phases = discussion.suggestedPlan.phases ?? [];
      const tasks = discussion.suggestedPlan.tasks ?? [];

      phases.forEach((phase, idx) => {
        lines.push(`### Phase ${idx + 1}: ${phase}`);

        const phaseTasks = tasks.slice(idx * 3, (idx + 1) * 3);
        phaseTasks.forEach((task, taskIdx) => {
          lines.push(`- [ ] **P${idx}** Task-${idx + 1}${taskIdx + 1}: ${task} (${getAI(taskIdx)})`);
        });

        lines.push('');
      });

      return lines.join('\n');
    }

    // Fallback: generate from conclusions
    const lines: string[] = ['## Task Plan\n'];
    const phases = ['분석', '구현', '검증'];

    phases.forEach((phase, idx) => {
      lines.push(`### Phase ${idx + 1}: ${phase}`);
      lines.push(`- [ ] **P${idx}** Task-${idx + 1}1: ${phase} 작업 (${getAI(idx)})`);

      if (conclusions[idx]) {
        lines.push(`- [ ] **P${idx}** Task-${idx + 1}2: ${conclusions[idx].slice(0, 50)} (${getAI(idx)})`);
      }

      lines.push('');
    });

    return lines.join('\n');
  }, [discussion]);

  // Double-click guard
  const [isCreating, setIsCreating] = useState(false);

  const handleCreatePlan = async () => {
    // Prevent double-clicks
    if (isCreating) return;
    setIsCreating(true);
    setStep('creating');
    setError(null);

    try {
      // Validate inputs before calling store
      const participants = discussion.participants ?? [];
      const conclusions = discussion.conclusions ?? [];
      const conclusionText = conclusions.length > 0
        ? conclusions.join('\n\n')
        : discussion.topic; // Fallback to topic if no conclusions

      if (!discussion.sessionId) {
        throw new Error('Discussion session ID is missing');
      }

      // Create plan using store function
      const plan = await createPlanFromDiscussion(
        discussion.sessionId,
        discussion.topic || 'Untitled Discussion',
        conclusionText,
        participants
      );

      if (!plan?.id) {
        throw new Error('Plan was created but no ID was returned');
      }

      setCreatedPlanId(plan.id);

      // Link discussion to plan (bidirectional)
      linkToDiscussion(plan.id, discussion.sessionId);

      // Auto-create tasks if enabled
      if (autoCreateTasks) {
        try {
          const taskPlanText = generateTaskPlanText();
          const result = await createTasksFromPlan(
            plan.id,
            taskPlanText,
            workspaceId,
            discussion.sessionId,
            participants
          );
          setCreatedTaskCount(result?.created?.length ?? 0);
        } catch (taskErr) {
          // Plan created successfully but task creation failed - still show success
          componentLogger.warn('[CreatePlanModal] Plan created but task creation failed:', taskErr);
          setCreatedTaskCount(0);
        }
      }

      setStep('complete');
    } catch (err) {
      componentLogger.error('[CreatePlanModal] Failed to create plan:', err);
      setError(err instanceof Error ? err.message : 'Failed to create plan');
      setStep('customize');
    } finally {
      setIsCreating(false);
    }
  };

  const handleViewPlan = () => {
    if (createdPlanId) {
      navigate(`/plan?id=${createdPlanId}`);
    }
  };

  const handleViewKanban = () => {
    navigate('/kanban');
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-2xl mx-4 bg-card border border-border rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-primary/10 to-purple-500/10 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary/20 rounded-lg">
              <Sparkles className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h2 className="text-lg font-semibold">Create Plan from Discussion</h2>
              <p className="text-sm text-muted-foreground">
                Discussion 결과를 Plan으로 변환합니다
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-muted rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          {step === 'review' && (
            <div className="space-y-6">
              {/* Discussion Summary */}
              <div className="p-4 bg-muted/30 rounded-xl space-y-4">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <FileText className="w-4 h-4 text-primary" />
                  Discussion Summary
                </div>

                <div className="space-y-3">
                  <div>
                    <span className="text-xs text-muted-foreground">Topic</span>
                    <p className="font-medium">{discussion.topic}</p>
                  </div>

                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-muted-foreground" />
                    <span className="text-sm">
                      {(discussion.participants ?? []).length} AI participants:{' '}
                      {(discussion.participants ?? []).join(', ')}
                    </span>
                  </div>

                  {(discussion.conclusions ?? []).length > 0 && (
                    <div>
                      <span className="text-xs text-muted-foreground">Key Conclusions</span>
                      <ul className="mt-1 space-y-1">
                        {(discussion.conclusions ?? []).slice(0, 3).map((conclusion, idx) => (
                          <li key={idx} className="text-sm flex items-start gap-2">
                            <CheckCircle2 className="w-4 h-4 text-green-500 mt-0.5 shrink-0" />
                            <span className="line-clamp-2">{conclusion}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>

              {/* Suggested Plan Preview */}
              {discussion.suggestedPlan && (
                <div className="p-4 bg-primary/5 border border-primary/20 rounded-xl space-y-3">
                  <div className="flex items-center gap-2 text-sm font-medium text-primary">
                    <Layers className="w-4 h-4" />
                    Suggested Plan Structure
                  </div>

                  <div className="space-y-2">
                    {discussion.suggestedPlan.phases.map((phase, idx) => (
                      <div key={idx} className="flex items-center gap-2 text-sm">
                        <span className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center text-xs font-medium">
                          {idx + 1}
                        </span>
                        <span>{phase}</span>
                      </div>
                    ))}
                  </div>

                  <div className="text-xs text-muted-foreground">
                    {discussion.suggestedPlan.tasks.length} tasks will be auto-generated
                  </div>
                </div>
              )}

              <button
                onClick={() => setStep('customize')}
                className="w-full py-3 bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg font-medium flex items-center justify-center gap-2 transition-colors"
              >
                Continue to Customize
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {step === 'customize' && (
            <div className="space-y-6">
              {/* Plan Title */}
              <div>
                <label className="block text-sm font-medium mb-2">Plan Title</label>
                <input
                  type="text"
                  value={planTitle}
                  onChange={(e) => setPlanTitle(e.target.value)}
                  className="w-full px-4 py-3 bg-background border border-border rounded-lg focus:ring-2 focus:ring-primary/50"
                  placeholder="Enter plan title..."
                />
              </div>

              {/* Auto-create tasks option */}
              <div className="p-4 bg-muted/30 rounded-xl">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoCreateTasks}
                    onChange={(e) => setAutoCreateTasks(e.target.checked)}
                    className="mt-1 w-5 h-5 rounded border-border"
                  />
                  <div>
                    <div className="flex items-center gap-2 font-medium">
                      <ListTodo className="w-4 h-4 text-primary" />
                      Auto-create Kanban Tasks
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">
                      Automatically parse taskPlan and create Kanban cards with AI assignments
                    </p>
                  </div>
                </label>
              </div>

              {error && (
                <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-sm">
                  {error}
                </div>
              )}

              <div className="flex gap-3">
                <button
                  onClick={() => setStep('review')}
                  className="flex-1 py-3 bg-muted hover:bg-muted/80 rounded-lg font-medium transition-colors"
                >
                  Back
                </button>
                <button
                  onClick={handleCreatePlan}
                  disabled={!planTitle.trim() || isCreating}
                  className="flex-1 py-3 bg-primary hover:bg-primary/90 disabled:bg-muted disabled:text-muted-foreground text-primary-foreground rounded-lg font-medium flex items-center justify-center gap-2 transition-colors"
                >
                  <Zap className="w-4 h-4" />
                  Create Plan
                </button>
              </div>
            </div>
          )}

          {step === 'creating' && (
            <div className="py-12 flex flex-col items-center gap-4">
              <div className="w-12 h-12 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
              <p className="text-muted-foreground">Creating plan and tasks...</p>
            </div>
          )}

          {step === 'complete' && (
            <div className="py-8 space-y-6">
              <div className="flex flex-col items-center gap-4">
                <div className="w-16 h-16 bg-green-500/20 rounded-full flex items-center justify-center">
                  <CheckCircle2 className="w-8 h-8 text-green-500" />
                </div>
                <div className="text-center">
                  <h3 className="text-lg font-semibold">Plan Created Successfully!</h3>
                  <p className="text-muted-foreground mt-1">
                    {autoCreateTasks && createdTaskCount > 0
                      ? `${createdTaskCount} Kanban tasks were also created`
                      : 'Your plan is ready for execution'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={handleViewPlan}
                  className="py-3 bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg font-medium flex items-center justify-center gap-2 transition-colors"
                >
                  <FileText className="w-4 h-4" />
                  View Plan
                </button>
                <button
                  onClick={handleViewKanban}
                  className="py-3 bg-muted hover:bg-muted/80 rounded-lg font-medium flex items-center justify-center gap-2 transition-colors"
                >
                  <ListTodo className="w-4 h-4" />
                  View Kanban
                </button>
              </div>

              <button
                onClick={onClose}
                className="w-full py-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
              >
                Close
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default CreatePlanFromDiscussionModal;
