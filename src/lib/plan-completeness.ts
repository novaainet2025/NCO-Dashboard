/**
 * Plan Completeness Scoring System
 *
 * Calculates completeness score for plans based on:
 * - Core (45%): Required fields (title, workspace, sessionId, spec)
 * - Content (35%): Quality of content fields (skills, aiPlan, taskPlan, artifacts, architecture)
 * - Collaboration (20%): Discussion setup (mode, participants, discussionId)
 *
 * NOTE: Execution (taskIds, taskSources) is NOT part of completeness.
 * Task creation happens AFTER Plan is 100% complete and saved.
 * Flow: Plan 100% → Save → Auto-generate Tasks from taskPlan
 */

import type { PlanItem } from '@/stores/plan-store';

export interface CompletenessBreakdown {
  core: number;         // 0-40
  content: number;      // 0-30
  collaboration: number;// 0-20
  execution: number;    // 0-10
}

export interface FieldStatus {
  field: string;
  label: string;
  filled: boolean;
  quality: 'empty' | 'minimal' | 'good' | 'excellent';
  suggestion?: string;
}

export interface CompletenessScore {
  total: number;          // 0-100
  grade: 'A' | 'B' | 'C' | 'D' | 'F';
  breakdown: CompletenessBreakdown;
  fieldStatuses: FieldStatus[];
  missing: string[];
  suggestions: string[];
  canExecute: boolean;
  qualityGatesPassed: boolean;
}

/** Minimum lengths for quality assessment (STRENGTHENED for 100% requirement) */
const QUALITY_THRESHOLDS = {
  minimal: 50,      // Increased from 10
  good: 100,        // Increased from 50
  excellent: 200,   // Increased from 150
} as const;

/** Minimum required lengths for 100% completeness (MANDATORY) */
const REQUIRED_LENGTHS = {
  title: 5,
  spec: 200,
  skills: 100,
  aiPlan: 150,
  taskPlan: 200,
  artifacts: 100,
  architecture: 100,
} as const;

/** Field weight definitions */
const FIELD_WEIGHTS = {
  // Core (45%) - Increased from 40%
  title: 9,
  workspace: 9,
  sessionId: 9,
  spec: 18,

  // Content (35%) - Increased from 30%
  skills: 6,
  aiPlan: 8,
  taskPlan: 12,
  artifacts: 5,
  architecture: 4,

  // Collaboration (20%) - Same
  collaborationMode: 6,
  collaborationParticipants: 7,
  collaborationDiscussionId: 7,

  // Execution (0%) - REMOVED from completeness calculation
  // Task creation happens AFTER Plan is saved
  // taskIds and taskSources are tracking fields, not completeness requirements
} as const;

function assessFieldQuality(value: string | undefined | null): 'empty' | 'minimal' | 'good' | 'excellent' {
  if (!value || value.trim().length === 0) return 'empty';
  const len = value.trim().length;
  if (len >= QUALITY_THRESHOLDS.excellent) return 'excellent';
  if (len >= QUALITY_THRESHOLDS.good) return 'good';
  if (len >= QUALITY_THRESHOLDS.minimal) return 'minimal';
  return 'empty';
}

function getFieldScore(value: string | undefined | null, maxScore: number): number {
  const quality = assessFieldQuality(value);
  switch (quality) {
    case 'excellent': return maxScore;
    case 'good': return maxScore * 0.8;
    case 'minimal': return maxScore * 0.5;
    default: return 0;
  }
}

function getGrade(total: number): 'A' | 'B' | 'C' | 'D' | 'F' {
  if (total >= 90) return 'A';
  if (total >= 75) return 'B';
  if (total >= 60) return 'C';
  if (total >= 40) return 'D';
  return 'F';
}

export function calculateCompleteness(plan: PlanItem): CompletenessScore {
  const fieldStatuses: FieldStatus[] = [];
  const missing: string[] = [];
  const suggestions: string[] = [];

  // === Core Fields (40%) ===
  let core = 0;

  // Title (8%)
  const titleFilled = !!plan.title?.trim();
  core += titleFilled ? FIELD_WEIGHTS.title : 0;
  fieldStatuses.push({
    field: 'title',
    label: 'Title',
    filled: titleFilled,
    quality: titleFilled ? 'good' : 'empty',
    suggestion: titleFilled ? undefined : 'Add a descriptive title (5-15 words)',
  });
  if (!titleFilled) missing.push('title');

  // Workspace (8%)
  const workspaceFilled = !!plan.workspace?.trim() && plan.workspace !== 'default';
  core += workspaceFilled ? FIELD_WEIGHTS.workspace : 0;
  fieldStatuses.push({
    field: 'workspace',
    label: 'Workspace',
    filled: workspaceFilled,
    quality: workspaceFilled ? 'good' : 'empty',
    suggestion: workspaceFilled ? undefined : 'Select a valid NCO workspace',
  });
  if (!workspaceFilled) missing.push('workspace');

  // SessionId (8%)
  const sessionFilled = !!plan.sessionId?.trim();
  core += sessionFilled ? FIELD_WEIGHTS.sessionId : 0;
  fieldStatuses.push({
    field: 'sessionId',
    label: 'Session ID',
    filled: sessionFilled,
    quality: sessionFilled ? 'good' : 'empty',
    suggestion: sessionFilled ? undefined : 'Link to a session for tracking',
  });
  if (!sessionFilled) missing.push('sessionId');

  // Spec (16%)
  const specQuality = assessFieldQuality(plan.spec);
  const specScore = getFieldScore(plan.spec, FIELD_WEIGHTS.spec);
  core += specScore;
  fieldStatuses.push({
    field: 'spec',
    label: 'Specification',
    filled: specQuality !== 'empty',
    quality: specQuality,
    suggestion: specQuality === 'empty'
      ? 'Add objectives, requirements, and acceptance criteria'
      : specQuality === 'minimal'
        ? 'Expand spec with more details (scope, non-functional requirements)'
        : undefined,
  });
  if (specQuality === 'empty') missing.push('spec');
  if (specQuality === 'minimal') suggestions.push('Spec could be more detailed');

  // === Content Fields (30%) ===
  let content = 0;

  // Skills (5%)
  const skillsQuality = assessFieldQuality(plan.skills);
  content += getFieldScore(plan.skills, FIELD_WEIGHTS.skills);
  fieldStatuses.push({
    field: 'skills',
    label: 'Skills',
    filled: skillsQuality !== 'empty',
    quality: skillsQuality,
    suggestion: skillsQuality === 'empty'
      ? 'List required technologies and frameworks'
      : undefined,
  });
  if (skillsQuality === 'empty') missing.push('skills');

  // AI Plan (7%)
  const aiPlanQuality = assessFieldQuality(plan.aiPlan);
  content += getFieldScore(plan.aiPlan, FIELD_WEIGHTS.aiPlan);
  fieldStatuses.push({
    field: 'aiPlan',
    label: 'AI Plan',
    filled: aiPlanQuality !== 'empty',
    quality: aiPlanQuality,
    suggestion: aiPlanQuality === 'empty'
      ? 'Define AI distribution: which AI handles what tasks'
      : undefined,
  });
  if (aiPlanQuality === 'empty') missing.push('aiPlan');

  // Task Plan (10%)
  const taskPlanQuality = assessFieldQuality(plan.taskPlan);
  content += getFieldScore(plan.taskPlan, FIELD_WEIGHTS.taskPlan);
  fieldStatuses.push({
    field: 'taskPlan',
    label: 'Task Plan',
    filled: taskPlanQuality !== 'empty',
    quality: taskPlanQuality,
    suggestion: taskPlanQuality === 'empty'
      ? 'Break down work into numbered tasks with priorities'
      : taskPlanQuality === 'minimal'
        ? 'Add more task details with AI assignments'
        : undefined,
  });
  if (taskPlanQuality === 'empty') missing.push('taskPlan');

  // Artifacts (4%)
  const artifactsQuality = assessFieldQuality(plan.artifacts);
  content += getFieldScore(plan.artifacts, FIELD_WEIGHTS.artifacts);
  fieldStatuses.push({
    field: 'artifacts',
    label: 'Artifacts',
    filled: artifactsQuality !== 'empty',
    quality: artifactsQuality,
    suggestion: artifactsQuality === 'empty'
      ? 'List expected deliverables and outputs'
      : undefined,
  });

  // Architecture (4%)
  const archQuality = assessFieldQuality(plan.architecture);
  content += getFieldScore(plan.architecture, FIELD_WEIGHTS.architecture);
  fieldStatuses.push({
    field: 'architecture',
    label: 'Architecture',
    filled: archQuality !== 'empty',
    quality: archQuality,
    suggestion: archQuality === 'empty'
      ? 'Add system design diagrams (Mermaid supported)'
      : undefined,
  });

  // === Collaboration Fields (20%) ===
  let collaboration = 0;

  // Mode (6%)
  const modeFilled = !!plan.collaboration?.mode;
  collaboration += modeFilled ? FIELD_WEIGHTS.collaborationMode : 0;
  fieldStatuses.push({
    field: 'collaboration.mode',
    label: 'Collaboration Mode',
    filled: modeFilled,
    quality: modeFilled ? 'good' : 'empty',
    suggestion: modeFilled ? undefined : 'Select collaboration mode (discussion/parallel/consensus)',
  });
  if (!modeFilled) missing.push('collaboration.mode');

  // Participants (7%)
  const participantsFilled = (plan.collaboration?.participants?.length ?? 0) >= 2;
  collaboration += participantsFilled ? FIELD_WEIGHTS.collaborationParticipants : 0;
  fieldStatuses.push({
    field: 'collaboration.participants',
    label: 'AI Participants',
    filled: participantsFilled,
    quality: participantsFilled ? 'good' : 'empty',
    suggestion: participantsFilled ? undefined : 'Add at least 2 AI participants for collaboration',
  });
  if (!participantsFilled) suggestions.push('Add more AI participants for better collaboration');

  // Discussion ID (7%)
  const discussionFilled = !!plan.collaboration?.discussionId;
  collaboration += discussionFilled ? FIELD_WEIGHTS.collaborationDiscussionId : 0;
  fieldStatuses.push({
    field: 'collaboration.discussionId',
    label: 'Discussion Started',
    filled: discussionFilled,
    quality: discussionFilled ? 'excellent' : 'empty',
    suggestion: discussionFilled ? undefined : 'Start an NCO discussion before execution (required)',
  });
  if (!discussionFilled) suggestions.push('Start NCO discussion for plan review');

  // === Execution Fields (NOT part of completeness) ===
  // Task linkage is tracked separately - created AFTER Plan is saved
  const hasTaskIds = (plan.taskIds?.length ?? 0) > 0;
  const hasTaskSources = (plan.taskSources?.length ?? 0) > 0;

  // Track execution status for display (not scoring)
  fieldStatuses.push({
    field: 'taskIds',
    label: 'Linked Tasks',
    filled: hasTaskIds,
    quality: hasTaskIds ? 'good' : 'empty',
    suggestion: hasTaskIds ? undefined : 'Save plan first, then tasks will be auto-generated',
  });
  fieldStatuses.push({
    field: 'taskSources',
    label: 'Task Sources',
    filled: hasTaskSources,
    quality: hasTaskSources ? 'good' : 'empty',
    suggestion: hasTaskSources ? undefined : 'Tasks will be created from Task Plan after save',
  });

  // Calculate totals (execution NOT included - only Core + Content + Collaboration = 100%)
  const execution = 0; // Execution is tracked separately, not part of completeness
  const total = Math.round(core + content + collaboration);
  const grade = getGrade(total);

  // Quality gates check (100% required for save/execution)
  const coreFieldsFilled = titleFilled && workspaceFilled && sessionFilled && specQuality !== 'empty';
  const contentFieldsFilled = skillsQuality !== 'empty' && aiPlanQuality !== 'empty' &&
                              taskPlanQuality !== 'empty' && artifactsQuality !== 'empty' &&
                              archQuality !== 'empty';
  const collaborationFilled = modeFilled && participantsFilled && discussionFilled;

  // All fields must be filled for quality gates to pass (execution NOT required)
  const allFieldsFilled = coreFieldsFilled && contentFieldsFilled && collaborationFilled;
  const qualityGatesPassed = total >= 95 && allFieldsFilled;

  // canExecute: Plan is 100% → can save → tasks will be auto-generated
  // Execution fields (taskIds, taskSources) are populated AFTER save
  const canExecute = total === 100 || (qualityGatesPassed && allFieldsFilled);

  // Generate final suggestions (100% completeness required for save)
  if (total < 100) {
    suggestions.unshift(`Completeness is ${total}%, 100% required to save`);
  }
  if (!coreFieldsFilled) {
    suggestions.unshift('Fill all core fields (title, workspace, sessionId, spec)');
  }
  if (!contentFieldsFilled) {
    suggestions.unshift('Fill all content fields (skills, aiPlan, taskPlan, artifacts, architecture)');
  }
  if (!collaborationFilled) {
    suggestions.unshift('Set up collaboration (mode, participants, start discussion)');
  }
  // Note: No execution suggestion - tasks are auto-created after save

  return {
    total,
    grade,
    breakdown: {
      core: Math.round(core),
      content: Math.round(content),
      collaboration: Math.round(collaboration),
      execution: Math.round(execution),
    },
    fieldStatuses,
    missing,
    suggestions,
    canExecute,
    qualityGatesPassed,
  };
}

/**
 * Get color class based on completeness score
 */
export function getCompletenessColor(score: number): string {
  if (score >= 80) return 'text-green-600 dark:text-green-400';
  if (score >= 60) return 'text-yellow-600 dark:text-yellow-400';
  if (score >= 40) return 'text-orange-600 dark:text-orange-400';
  return 'text-red-600 dark:text-red-400';
}

/**
 * Get background color class based on completeness score
 */
export function getCompletenessBgColor(score: number): string {
  if (score >= 80) return 'bg-green-100 dark:bg-green-900/30';
  if (score >= 60) return 'bg-yellow-100 dark:bg-yellow-900/30';
  if (score >= 40) return 'bg-orange-100 dark:bg-orange-900/30';
  return 'bg-red-100 dark:bg-red-900/30';
}

/**
 * Get grade color
 */
export function getGradeColor(grade: string): string {
  switch (grade) {
    case 'A': return 'text-green-600 bg-green-100 dark:text-green-400 dark:bg-green-900/30';
    case 'B': return 'text-blue-600 bg-blue-100 dark:text-blue-400 dark:bg-blue-900/30';
    case 'C': return 'text-yellow-600 bg-yellow-100 dark:text-yellow-400 dark:bg-yellow-900/30';
    case 'D': return 'text-orange-600 bg-orange-100 dark:text-orange-400 dark:bg-orange-900/30';
    default: return 'text-red-600 bg-red-100 dark:text-red-400 dark:bg-red-900/30';
  }
}

/**
 * Calculate analytics for multiple plans
 */
export interface PlanAnalytics {
  totalPlans: number;
  byStatus: Record<string, number>;
  byWorkspace: Record<string, number>;
  averageCompleteness: number;
  completenessDistribution: {
    excellent: number; // 80-100
    good: number;      // 60-79
    fair: number;      // 40-59
    poor: number;      // 0-39
  };
  aiDistribution: Record<string, number>;
  canExecuteCount: number;
}

/**
 * Validate plan for 100% completeness (MANDATORY)
 * Returns validation errors if plan is incomplete
 */
export interface PlanValidationResult {
  valid: boolean;
  score: number;
  errors: string[];
  missing: string[];
  canExecute: boolean;
}

export function validatePlan(plan: PlanItem): PlanValidationResult {
  const errors: string[] = [];
  const missing: string[] = [];

  // Core Fields (ALL required)
  if (!plan.title || plan.title.trim().length < REQUIRED_LENGTHS.title) {
    errors.push(`Title must be at least ${REQUIRED_LENGTHS.title} characters`);
    missing.push('title');
  }
  if (!plan.workspace || plan.workspace === 'default') {
    errors.push('Workspace must be set (not "default")');
    missing.push('workspace');
  }
  if (!plan.sessionId?.trim()) {
    errors.push('Session ID is required');
    missing.push('sessionId');
  }
  if (!plan.spec || plan.spec.trim().length < REQUIRED_LENGTHS.spec) {
    errors.push(`Spec must be at least ${REQUIRED_LENGTHS.spec} characters`);
    missing.push('spec');
  }

  // Content Fields (ALL required)
  if (!plan.skills || plan.skills.trim().length < REQUIRED_LENGTHS.skills) {
    errors.push(`Skills must be at least ${REQUIRED_LENGTHS.skills} characters`);
    missing.push('skills');
  }
  if (!plan.aiPlan || plan.aiPlan.trim().length < REQUIRED_LENGTHS.aiPlan) {
    errors.push(`AI Plan must be at least ${REQUIRED_LENGTHS.aiPlan} characters`);
    missing.push('aiPlan');
  }
  if (!plan.taskPlan || plan.taskPlan.trim().length < REQUIRED_LENGTHS.taskPlan) {
    errors.push(`Task Plan must be at least ${REQUIRED_LENGTHS.taskPlan} characters`);
    missing.push('taskPlan');
  }
  if (!plan.artifacts || plan.artifacts.trim().length < REQUIRED_LENGTHS.artifacts) {
    errors.push(`Artifacts must be at least ${REQUIRED_LENGTHS.artifacts} characters`);
    missing.push('artifacts');
  }
  if (!plan.architecture || plan.architecture.trim().length < REQUIRED_LENGTHS.architecture) {
    errors.push(`Architecture must be at least ${REQUIRED_LENGTHS.architecture} characters`);
    missing.push('architecture');
  }

  // Collaboration Fields (ALL required)
  if (!plan.collaboration?.mode) {
    errors.push('Collaboration mode is required (discussion/parallel/consensus)');
    missing.push('collaboration.mode');
  }
  if (!plan.collaboration?.participants || plan.collaboration.participants.length < 2) {
    errors.push('At least 2 AI participants required');
    missing.push('collaboration.participants');
  }
  if (!plan.collaboration?.discussionId) {
    errors.push('Discussion ID is required (start a discussion first)');
    missing.push('collaboration.discussionId');
  }

  // Execution Fields - NOT required for validation
  // Tasks are auto-generated AFTER Plan is saved
  // phases and taskIds are created during save process
  // if (!plan.phases || plan.phases.length < 3) { ... } - REMOVED
  // if (!plan.taskIds || plan.taskIds.length < 1) { ... } - REMOVED

  const score = errors.length === 0 ? 100 : Math.max(0, 100 - (errors.length * 7));
  const valid = errors.length === 0;

  return {
    valid,
    score,
    errors,
    missing,
    canExecute: valid,
  };
}

/**
 * Get required field lengths
 */
export function getRequiredLengths() {
  return REQUIRED_LENGTHS;
}

export function calculatePlanAnalytics(plans: PlanItem[]): PlanAnalytics {
  const byStatus: Record<string, number> = {};
  const byWorkspace: Record<string, number> = {};
  const aiDistribution: Record<string, number> = {};
  let totalCompleteness = 0;
  let canExecuteCount = 0;
  const distribution = { excellent: 0, good: 0, fair: 0, poor: 0 };

  for (const plan of plans) {
    // Status count
    byStatus[plan.status] = (byStatus[plan.status] || 0) + 1;

    // Workspace count
    const ws = plan.workspace || 'Unknown';
    byWorkspace[ws] = (byWorkspace[ws] || 0) + 1;

    // AI distribution
    const participants = plan.collaboration?.participants || [];
    for (const ai of participants) {
      aiDistribution[ai] = (aiDistribution[ai] || 0) + 1;
    }

    // Completeness
    const score = calculateCompleteness(plan);
    totalCompleteness += score.total;

    if (score.total >= 80) distribution.excellent++;
    else if (score.total >= 60) distribution.good++;
    else if (score.total >= 40) distribution.fair++;
    else distribution.poor++;

    if (score.canExecute) canExecuteCount++;
  }

  return {
    totalPlans: plans.length,
    byStatus,
    byWorkspace,
    averageCompleteness: plans.length > 0 ? Math.round(totalCompleteness / plans.length) : 0,
    completenessDistribution: distribution,
    aiDistribution,
    canExecuteCount,
  };
}
