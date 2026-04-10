/**
 * PlanEditorModal Component
 * Modal for creating and editing plans with collaboration features
 *
 * v2.0: Added AI-assisted content generation for each field
 */

import { memo, useCallback, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CheckCircle2,
  ChevronDown,
  FileText,
  Layers,
  Link2,
  ListTodo,
  Loader2,
  RotateCcw,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import { useNCOTask } from '@/hooks/useNCOTask';
import { cn } from '@/lib/utils';
import type { PlanItem, PlanStatus } from '@/stores/plan-store';
import { StatusBadge } from './StatusBadge';
import { PLAN_TEMPLATES, getTemplateById } from '@/lib/plan-templates';
import { CircularProgress } from './CircularProgress';
import { calculateCompleteness } from '@/lib/plan-completeness';

import { componentLogger } from '@/lib/logger';
export interface PlanTask {
  id: string;
  title: string;
  status: PlanStatus;
  workspace: string;
}

export const TASK_SOURCES = [
  'kanban',
  'task-master',
  'ai-collaboration',
  'chat',
  'web-downloader',
  'nco-automation',
  'custom',
] as const;

export type TaskSource = (typeof TASK_SOURCES)[number];

interface PlanEditorModalProps {
  plan: PlanItem | null;
  tasks: PlanTask[];
  workspaceOptions: string[];
  defaultWorkspace: string;
  onClose: () => void;
  onCreate: (data: Omit<PlanItem, 'id' | 'createdAt' | 'updatedAt' | 'status'>) => void;
  onUpdate: (id: string, updates: Partial<PlanItem>) => void;
}

function PlanEditorModalComponent({
  plan,
  tasks,
  workspaceOptions,
  defaultWorkspace,
  onClose,
  onCreate,
  onUpdate,
}: PlanEditorModalProps) {
  const [title, setTitle] = useState(plan?.title || '');
  // 'default' 워크스페이스 금지 - NCO 중앙화된 워크스페이스만 허용
  const safeDefaultWorkspace = defaultWorkspace && defaultWorkspace !== 'default' ? defaultWorkspace : workspaceOptions[0] || '';
  const [workspace, setWorkspace] = useState(plan?.workspace && plan.workspace !== 'NCO-Dashboard' ? plan.workspace : safeDefaultWorkspace);
  const [sessionId, setSessionId] = useState(plan?.sessionId || '');
  const [sessionName, setSessionName] = useState(plan?.sessionName || '');
  const [spec, setSpec] = useState(plan?.spec || '');
  const [skills, setSkills] = useState(plan?.skills || '');
  const [aiPlan, setAiPlan] = useState(plan?.aiPlan || '');
  const [artifacts, setArtifacts] = useState(plan?.artifacts || '');
  const [taskPlan, setTaskPlan] = useState(plan?.taskPlan || '');
  const [architecture, setArchitecture] = useState(plan?.architecture || '');
  const [taskSources, setTaskSources] = useState<string[]>(plan?.taskSources || []);
  const [taskIds, setTaskIds] = useState<string[]>(plan?.taskIds || []);
  const [taskSearch, setTaskSearch] = useState('');
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);

  // AI generation state
  const [generatingField, setGeneratingField] = useState<string | null>(null);
  const [showTemplates, setShowTemplates] = useState(false);

  // Robust system fields
  const [collaboration, setCollaboration] = useState(plan?.collaboration || {
    mode: 'discussion' as const,
    participants: ['claude-code', 'gemini'],
    phase: 'planning' as const,
  });

  const { submitTask } = useNCOTask('claude-code');

  // Calculate current completeness
  const currentCompleteness = useMemo(() => {
    const mockPlan: PlanItem = {
      id: plan?.id || 'temp',
      title,
      workspace,
      sessionId,
      sessionName,
      spec,
      skills,
      aiPlan,
      artifacts,
      taskPlan,
      architecture,
      taskSources,
      taskIds,
      status: plan?.status || 'pending',
      createdAt: plan?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      collaboration,
    };
    return calculateCompleteness(mockPlan);
  }, [title, workspace, sessionId, spec, skills, aiPlan, artifacts, taskPlan, architecture, taskSources, taskIds, collaboration, plan]);

  // AI content generation
  const generateField = useCallback(async (field: string) => {
    if (!title.trim()) {
      alert('Please enter a title first');
      return;
    }

    setGeneratingField(field);

    try {
      const response = await fetch('/api/plans/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          field,
          title,
          context: {
            spec,
            skills,
            aiPlan,
            taskPlan,
          },
          provider: 'claude-code',
        }),
      });

      const data = await response.json();

      if (data.success && data.generated) {
        switch (field) {
          case 'spec': setSpec(data.generated); break;
          case 'skills': setSkills(data.generated); break;
          case 'aiPlan': setAiPlan(data.generated); break;
          case 'taskPlan': setTaskPlan(data.generated); break;
          case 'artifacts': setArtifacts(data.generated); break;
          case 'architecture': setArchitecture(data.generated); break;
        }
      } else {
        componentLogger.error('Generation failed:', data.error);
      }
    } catch (error) {
      componentLogger.error('Generation error:', error);
    } finally {
      setGeneratingField(null);
    }
  }, [title, spec, skills, aiPlan, taskPlan]);

  // Apply template
  const applyTemplate = useCallback((templateId: string) => {
    const template = getTemplateById(templateId);
    if (!template) return;

    if (template.fields.spec && !spec) setSpec(template.fields.spec);
    if (template.fields.skills && !skills) setSkills(template.fields.skills);
    if (template.fields.aiPlan && !aiPlan) setAiPlan(template.fields.aiPlan);
    if (template.fields.taskPlan && !taskPlan) setTaskPlan(template.fields.taskPlan);
    if (template.fields.artifacts && !artifacts) setArtifacts(template.fields.artifacts);
    if (template.fields.architecture && !architecture) setArchitecture(template.fields.architecture);

    setShowTemplates(false);
  }, [spec, skills, aiPlan, taskPlan, artifacts, architecture]);

  const handleStartDiscussion = async () => {
    const discussionId = `disc-${Date.now()}`;
    const topic = `Plan Discussion: ${title || 'Untitled'}\n\nSpec: ${spec}\n\nParticipants: ${collaboration.participants.join(', ')}`;

    setCollaboration(prev => ({ ...prev, discussionId, phase: 'planning' }));

    // Trigger NCO discussion via chat
    await submitTask({
      prompt: `/nco-discussion --topic "${topic}" --participants ${collaboration.participants.join(',')}`,
      task_name: `Discussion: ${title}`,
    });

    // In a real app, we would wait for the result and update the discussion history
    // For now, we just mark it as started
  };

  const filteredTasks = useMemo(() => {
    if (!taskSearch) return tasks;
    const keyword = taskSearch.toLowerCase();
    return tasks.filter((task) =>
      task.title.toLowerCase().includes(keyword) || task.id.toLowerCase().includes(keyword)
    );
  }, [tasks, taskSearch]);

  const toggleTaskId = (id: string) => {
    setTaskIds((prev) => (prev.includes(id) ? prev.filter((taskId) => taskId !== id) : [...prev, id]));
  };

  const toggleTaskSource = (source: string) => {
    setTaskSources((prev) => (prev.includes(source) ? prev.filter((item) => item !== source) : [...prev, source]));
  };

  const [completenessWarning, setCompletenessWarning] = useState<string | null>(null);
  const [isAutoCompleting, setIsAutoCompleting] = useState(false);

  // Auto-complete missing fields to achieve 100% completeness AND save
  const handleAutoComplete = async () => {
    setIsAutoCompleting(true);
    try {
      const response = await fetch('/api/plans/auto-complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: plan?.id, // Include plan ID for sessionId generation
          sessionId, // Include existing sessionId if any
          title,
          spec,
          skills,
          aiPlan,
          taskPlan,
          artifacts,
          architecture,
          collaboration,
        }),
      });
      const data = await response.json();
      if (data.success && data.enriched) {
        // CRITICAL FIX: Set sessionId FIRST for 100% completeness (9% weight)
        // Generate fallback sessionId if API didn't return one
        const enrichedSessionId = data.enriched.sessionId || `sess_${(plan?.id || crypto.randomUUID()).slice(0, 12)}`;

        // Build the complete payload with enriched data for immediate save
        const enrichedPayload = {
          title: title.trim() || 'Untitled Plan',
          workspace: workspace.trim() || workspaceOptions[0] || 'NCO-Dashboard',
          sessionId: enrichedSessionId,
          sessionName: sessionName.trim() || undefined,
          spec: data.enriched.spec || spec,
          skills: data.enriched.skills || skills,
          aiPlan: data.enriched.aiPlan || aiPlan,
          taskPlan: data.enriched.taskPlan || taskPlan,
          artifacts: data.enriched.artifacts || artifacts,
          architecture: data.enriched.architecture || architecture,
          collaboration: data.enriched.collaboration || collaboration,
          taskSources,
          taskIds,
        };

        // Update local state for display
        setSessionId(enrichedSessionId);
        if (data.enriched.spec) setSpec(data.enriched.spec);
        if (data.enriched.skills) setSkills(data.enriched.skills);
        if (data.enriched.aiPlan) setAiPlan(data.enriched.aiPlan);
        if (data.enriched.taskPlan) setTaskPlan(data.enriched.taskPlan);
        if (data.enriched.artifacts) setArtifacts(data.enriched.artifacts);
        if (data.enriched.architecture) setArchitecture(data.enriched.architecture);
        if (data.enriched.collaboration) setCollaboration(data.enriched.collaboration);
        setCompletenessWarning(null);

        // AUTO-SAVE: Immediately save after auto-completing (HMR v2)
        componentLogger.info('[PlanEditorModal] Auto-save triggered:', plan?.id ? 'update' : 'create');
        if (plan) {
          onUpdate(plan.id, enrichedPayload);
        } else {
          onCreate(enrichedPayload);
        }

        // Close modal after successful auto-complete and save
        componentLogger.info('[PlanEditorModal] Closing modal after auto-save');
        onClose();
      }
    } catch (error) {
      componentLogger.error('Auto-complete failed:', error);
    } finally {
      setIsAutoCompleting(false);
    }
  };

  const handleSave = () => {
    if (!title.trim()) return;
    const trimmedWorkspace = workspace.trim();
    // 'default' 워크스페이스 금지 - NCO 중앙화된 워크스페이스만 허용
    if (!trimmedWorkspace || trimmedWorkspace === 'default') {
      setWorkspaceError('워크스페이스를 선택하세요. (default는 사용 불가)');
      return;
    }
    if (!workspaceOptions.includes(trimmedWorkspace)) {
      setWorkspaceError('NCO 중앙화된 워크스페이스 목록에서 선택하세요.');
      return;
    }

    // 100% Completeness Check (MANDATORY)
    if (currentCompleteness.total < 100) {
      const missingFields = currentCompleteness.missing.join(', ');
      setCompletenessWarning(
        `완성도가 ${currentCompleteness.total}%입니다. 100% 필수입니다.\n` +
        `누락된 필드: ${missingFields}\n` +
        `"Auto-Complete" 버튼을 클릭하여 자동 완성하세요.`
      );
      return;
    }

    const payload = {
      title: title.trim(),
      workspace: trimmedWorkspace,
      sessionId: sessionId.trim() || undefined,
      sessionName: sessionName.trim() || undefined,
      spec: spec.trim() || undefined,
      skills: skills.trim() || undefined,
      aiPlan: aiPlan.trim() || undefined,
      artifacts: artifacts.trim() || undefined,
      taskPlan: taskPlan.trim() || undefined,
      architecture: architecture.trim() || undefined,
      taskSources,
      taskIds,
      collaboration,
    };
    if (plan) {
      onUpdate(plan.id, payload);
    } else {
      onCreate(payload);
    }
    setCompletenessWarning(null);
    onClose();
  };

  return (
    <motion.div
      className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <motion.div
        className="bg-card w-[95vw] h-[95vh] rounded-xl border shadow-xl overflow-hidden flex flex-col"
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
      >
        <div className="flex items-center justify-between p-4 border-b">
          <div className="flex items-center gap-4">
            <h2 className="text-lg font-semibold">{plan ? 'Edit Plan' : 'New Plan'}</h2>
            {/* Completeness indicator */}
            <div className="flex items-center gap-2">
              <CircularProgress
                value={currentCompleteness.total}
                size="sm"
                grade={currentCompleteness.grade}
                colorScheme="grade"
              />
              <span className="text-xs text-muted-foreground">
                {currentCompleteness.total}% Complete
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {/* Template picker */}
            <div className="relative">
              <button
                onClick={() => setShowTemplates(!showTemplates)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs border rounded-lg hover:bg-accent"
              >
                <FileText className="h-3.5 w-3.5" />
                Templates
              </button>
              <AnimatePresence>
                {showTemplates && (
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="absolute right-0 mt-1 w-64 bg-card border rounded-lg shadow-lg z-50 p-2"
                  >
                    <div className="text-xs text-muted-foreground mb-2 px-2">Apply Template</div>
                    {PLAN_TEMPLATES.map(template => (
                      <button
                        key={template.id}
                        onClick={() => applyTemplate(template.id)}
                        className="w-full text-left px-2 py-1.5 text-sm rounded hover:bg-accent flex flex-col"
                      >
                        <span className="font-medium">{template.name}</span>
                        <span className="text-xs text-muted-foreground">{template.description}</span>
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            <button onClick={onClose} className="p-1.5 rounded hover:bg-accent">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="p-4 flex-1 overflow-y-auto grid gap-4 content-start">
          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <label className="text-sm font-medium">Title</label>
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                className="mt-1 w-full border rounded-lg px-3 py-2 text-sm bg-card"
                aria-label="Title"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Workspace</label>
              <select
                value={workspace}
                onChange={(event) => setWorkspace(event.target.value)}
                className="mt-1 w-full border rounded-lg px-3 py-2 text-sm bg-card"
                aria-label="Workspace"
              >
                {workspaceOptions.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
              {workspaceError && (
                <p className="mt-1 text-xs text-red-500">{workspaceError}</p>
              )}
            </div>
            <div>
              <label className="text-sm font-medium">Session ID</label>
              <input
                value={sessionId}
                onChange={(event) => setSessionId(event.target.value)}
                className="mt-1 w-full border rounded-lg px-3 py-2 text-sm bg-card"
                aria-label="Session ID"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Session Name</label>
              <input
                value={sessionName}
                onChange={(event) => setSessionName(event.target.value)}
                className="mt-1 w-full border rounded-lg px-3 py-2 text-sm bg-card"
                aria-label="Session Name"
              />
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-sm font-medium">Spec</label>
                <button
                  onClick={() => generateField('spec')}
                  disabled={generatingField === 'spec' || !title.trim()}
                  className="flex items-center gap-1 px-2 py-0.5 text-xs rounded bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400 hover:bg-purple-200 dark:hover:bg-purple-900/50 disabled:opacity-50"
                >
                  {generatingField === 'spec' ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Wand2 className="h-3 w-3" />
                  )}
                  AI Generate
                </button>
              </div>
              <textarea
                value={spec}
                onChange={(event) => setSpec(event.target.value)}
                placeholder="Objectives, requirements, scope, acceptance criteria..."
                className="mt-1 w-full border rounded-lg px-3 py-2 text-sm bg-card min-h-[180px]"
                aria-label="Spec"
              />
            </div>

            {/* Collaboration & Discussion Section */}
            <div className="border rounded-lg p-3 bg-accent/10">
              <div className="flex items-center justify-between mb-2">
                <label className="text-sm font-medium">Collaboration Strategy</label>
                {collaboration.discussionId ? (
                  <span className="text-xs px-2 py-0.5 bg-green-100 text-green-700 rounded-full flex items-center gap-1">
                    <CheckCircle2 className="h-3 w-3" /> Discussed
                  </span>
                ) : (
                  <span className="text-xs px-2 py-0.5 bg-orange-100 text-orange-700 rounded-full flex items-center gap-1">
                    <RotateCcw className="h-3 w-3" /> Required
                  </span>
                )}
              </div>

              <div className="space-y-2 text-sm">
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Mode:</span>
                  <select
                    value={collaboration.mode}
                    onChange={(e) => setCollaboration(p => ({...p, mode: e.target.value as 'discussion' | 'parallel' | 'consensus'}))}
                    className="bg-background border rounded px-1 py-0.5"
                  >
                    <option value="discussion">Discussion</option>
                    <option value="parallel">Parallel</option>
                    <option value="consensus">Consensus</option>
                  </select>
                </div>

                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Participants:</span>
                  <span className="font-mono text-xs">{collaboration.participants.join(', ')}</span>
                </div>

                {!collaboration.discussionId && (
                  <button
                    onClick={handleStartDiscussion}
                    className="w-full mt-2 flex items-center justify-center gap-2 px-3 py-1.5 bg-blue-600 text-white text-xs rounded hover:bg-blue-700 transition-colors"
                  >
                    <Layers className="h-3 w-3" />
                    Start NCO Discussion
                  </button>
                )}

                {collaboration.discussionId && (
                  <div className="mt-2 text-xs text-muted-foreground border-t pt-2">
                    ID: {collaboration.discussionId}
                  </div>
                )}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-sm font-medium">Skills</label>
                <button
                  onClick={() => generateField('skills')}
                  disabled={generatingField === 'skills' || !title.trim()}
                  className="flex items-center gap-1 px-2 py-0.5 text-xs rounded bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400 hover:bg-purple-200 dark:hover:bg-purple-900/50 disabled:opacity-50"
                >
                  {generatingField === 'skills' ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Wand2 className="h-3 w-3" />
                  )}
                  AI Generate
                </button>
              </div>
              <textarea
                value={skills}
                onChange={(event) => setSkills(event.target.value)}
                placeholder="Required technologies, frameworks, tools..."
                className="mt-1 w-full border rounded-lg px-3 py-2 text-sm bg-card min-h-[180px]"
                aria-label="Skills"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-sm font-medium">AI Plan / Distribution</label>
                <button
                  onClick={() => generateField('aiPlan')}
                  disabled={generatingField === 'aiPlan' || !title.trim()}
                  className="flex items-center gap-1 px-2 py-0.5 text-xs rounded bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400 hover:bg-purple-200 dark:hover:bg-purple-900/50 disabled:opacity-50"
                >
                  {generatingField === 'aiPlan' ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Wand2 className="h-3 w-3" />
                  )}
                  AI Generate
                </button>
              </div>
              <textarea
                value={aiPlan}
                onChange={(event) => setAiPlan(event.target.value)}
                placeholder="AI role distribution: Lead, Support, Review..."
                className="mt-1 w-full border rounded-lg px-3 py-2 text-sm bg-card min-h-[180px]"
                aria-label="AI Plan / Distribution"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-sm font-medium">Artifacts</label>
                <button
                  onClick={() => generateField('artifacts')}
                  disabled={generatingField === 'artifacts' || !title.trim()}
                  className="flex items-center gap-1 px-2 py-0.5 text-xs rounded bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400 hover:bg-purple-200 dark:hover:bg-purple-900/50 disabled:opacity-50"
                >
                  {generatingField === 'artifacts' ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Wand2 className="h-3 w-3" />
                  )}
                  AI Generate
                </button>
              </div>
              <textarea
                value={artifacts}
                onChange={(event) => setArtifacts(event.target.value)}
                placeholder="Expected deliverables and outputs..."
                className="mt-1 w-full border rounded-lg px-3 py-2 text-sm bg-card min-h-[180px]"
                aria-label="Artifacts"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-sm font-medium">Architecture</label>
              <button
                onClick={() => generateField('architecture')}
                disabled={generatingField === 'architecture' || !title.trim()}
                className="flex items-center gap-1 px-2 py-0.5 text-xs rounded bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400 hover:bg-purple-200 dark:hover:bg-purple-900/50 disabled:opacity-50"
              >
                {generatingField === 'architecture' ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Wand2 className="h-3 w-3" />
                )}
                AI Generate
              </button>
            </div>
            <textarea
              value={architecture}
              onChange={(event) => setArchitecture(event.target.value)}
              placeholder="System architecture diagrams (Mermaid supported)..."
              className="mt-1 w-full border rounded-lg px-3 py-2 text-sm bg-card min-h-[180px] font-mono"
              aria-label="Architecture"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-sm font-medium">Task Plan</label>
              <button
                onClick={() => generateField('taskPlan')}
                disabled={generatingField === 'taskPlan' || !title.trim()}
                className="flex items-center gap-1 px-2 py-0.5 text-xs rounded bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400 hover:bg-purple-200 dark:hover:bg-purple-900/50 disabled:opacity-50"
              >
                {generatingField === 'taskPlan' ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Wand2 className="h-3 w-3" />
                )}
                AI Generate
              </button>
            </div>
            <textarea
              value={taskPlan}
              onChange={(event) => setTaskPlan(event.target.value)}
              placeholder="Phased task breakdown with priorities (P0/P1/P2)..."
              className="mt-1 w-full border rounded-lg px-3 py-2 text-sm bg-card min-h-[180px]"
              aria-label="Task Plan"
            />
          </div>

          {/* Task Registration Section - Shows where tasks will be/have been created */}
          <div className="border rounded-lg p-4 bg-muted/30">
            <div className="flex items-center justify-between mb-3">
              <label className="text-sm font-medium flex items-center gap-2">
                <ListTodo className="h-4 w-4" />
                Task Registration
              </label>
              <span className="text-xs text-muted-foreground">
                {taskIds.length > 0 ? `${taskIds.length} tasks created` : 'No tasks yet'}
              </span>
            </div>

            {/* Registered Sources (Read-only status) */}
            {taskSources.length > 0 && (
              <div className="mb-3">
                <span className="text-xs text-muted-foreground">Registered to:</span>
                <div className="mt-1 flex flex-wrap gap-1">
                  {taskSources.map((source) => (
                    <span
                      key={source}
                      className="px-2 py-0.5 text-xs rounded-full bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                    >
                      {source}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Registration Buttons */}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={!taskPlan?.trim()}
                className="px-3 py-1.5 text-xs rounded-lg border border-blue-300 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
                title={taskPlan?.trim() ? 'Parse taskPlan and create Kanban tasks' : 'Write taskPlan first'}
                onClick={() => {
                  if (plan?.id) {
                    // Will trigger registration after save
                    alert('Save the plan first, then use "To Kanban" button on the plan card');
                  }
                }}
              >
                <ListTodo className="h-3 w-3" />
                Register to Kanban
              </button>
              <button
                type="button"
                disabled={!taskPlan?.trim()}
                className="px-3 py-1.5 text-xs rounded-lg border border-purple-300 text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-900/20 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
                title={taskPlan?.trim() ? 'Parse taskPlan and create Task Master tasks' : 'Write taskPlan first'}
                onClick={() => {
                  if (plan?.id) {
                    alert('Save the plan first, then use "To Task Master" button on the plan card');
                  }
                }}
              >
                <Layers className="h-3 w-3" />
                Register to Task Master
              </button>
            </div>

            {!taskPlan?.trim() && (
              <p className="mt-2 text-xs text-yellow-600 dark:text-yellow-400">
                Fill in the Task Plan field above to enable task registration.
              </p>
            )}
          </div>

          {/* Created Tasks List (from this plan) */}
          {taskIds.length > 0 && (
            <div>
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium">Created Tasks</label>
                <span className="text-xs text-muted-foreground">{taskIds.length} tasks</span>
              </div>
              <div className="mt-2 border rounded-lg max-h-[200px] overflow-y-auto divide-y">
                {filteredTasks
                  .filter((task) => taskIds.includes(task.id))
                  .map((task) => (
                    <div
                      key={task.id}
                      className="flex items-center gap-3 px-3 py-2 text-sm"
                    >
                      <span className="flex-1">{task.title}</span>
                      <StatusBadge status={task.status} />
                    </div>
                  ))}
                {filteredTasks.filter((task) => taskIds.includes(task.id)).length === 0 && (
                  <div className="px-3 py-4 text-sm text-muted-foreground text-center">
                    Tasks not found in current list. IDs: {taskIds.slice(0, 3).join(', ')}...
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Link Existing Tasks (Optional - for advanced use) */}
          <details className="text-sm">
            <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
              Link existing tasks manually (advanced)
            </summary>
            <div className="mt-2">
              <input
                value={taskSearch}
                onChange={(event) => setTaskSearch(event.target.value)}
                placeholder="Search tasks..."
                className="w-full border rounded-lg px-3 py-2 text-sm bg-card"
                aria-label="Search tasks"
              />
              <div className="mt-2 border rounded-lg max-h-[160px] overflow-y-auto divide-y">
                {filteredTasks.slice(0, 20).map((task) => (
                  <label
                    key={task.id}
                    className="flex items-center gap-3 px-3 py-2 text-sm cursor-pointer hover:bg-accent/50"
                  >
                    <input
                      type="checkbox"
                      checked={taskIds.includes(task.id)}
                      onChange={() => toggleTaskId(task.id)}
                    />
                    <span className="flex-1 truncate">{task.title}</span>
                    <StatusBadge status={task.status} />
                  </label>
                ))}
              </div>
            </div>
          </details>
        </div>

        <div className="p-4 border-t bg-muted/30 space-y-3">
          {/* Completeness Warning */}
          {completenessWarning && (
            <div className="bg-red-100 dark:bg-red-900/30 border border-red-300 dark:border-red-700 rounded-lg p-3 text-sm">
              <div className="font-medium text-red-700 dark:text-red-300 mb-1">완성도 부족</div>
              <div className="text-red-600 dark:text-red-400 whitespace-pre-line">{completenessWarning}</div>
            </div>
          )}

          <div className="flex justify-between items-center">
            <div className="flex items-center gap-4">
              <div className="text-sm text-muted-foreground">
                Press <kbd className="px-1.5 py-0.5 bg-muted rounded text-xs font-mono">Esc</kbd> to close
              </div>
              {/* Completeness indicator */}
              <div className={cn(
                'text-xs px-2 py-1 rounded-full',
                currentCompleteness.total >= 100
                  ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300'
                  : 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300'
              )}>
                {currentCompleteness.total}% Complete
              </div>
            </div>
            <div className="flex gap-2">
              {/* Auto-Complete Button (shown when < 100%) */}
              {currentCompleteness.total < 100 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    handleAutoComplete();
                  }}
                  disabled={isAutoCompleting}
                  className="px-4 py-2 bg-yellow-500 text-white rounded-lg font-medium hover:bg-yellow-600 disabled:opacity-50 flex items-center gap-2"
                >
                  {isAutoCompleting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Auto-Completing...
                    </>
                  ) : (
                    <>
                      <Wand2 className="h-4 w-4" />
                      Auto-Complete ({100 - currentCompleteness.total}%)
                    </>
                  )}
                </button>
              )}
              <button onClick={onClose} className="px-4 py-2 border rounded-lg hover:bg-accent">
                Cancel
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  handleSave();
                }}
                disabled={currentCompleteness.total < 100}
                className={cn(
                  'px-4 py-2 rounded-lg font-medium flex items-center gap-2',
                  currentCompleteness.total >= 100
                    ? 'bg-primary text-primary-foreground hover:bg-primary/90'
                    : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                )}
              >
                {currentCompleteness.total >= 100 && <CheckCircle2 className="h-4 w-4" />}
                Save Plan
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

export const PlanEditorModal = memo(PlanEditorModalComponent);
export default PlanEditorModal;
