/**
import { Check, Terminal } from 'lucide-react';

 * Rule Compliance Checker
 *
 * Validates AI work against NCO rules (KANBAN-BOARD-RULES.md, AI-SELECTION-CRITERIA.md).
 * Provides 40% of the total score.
 *
 * @module realtime-scoring/rule-compliance-checker
 */

import type { AIProvider } from '../../types/ai-provider';
import type {
  RuleComplianceScore,
  RuleCheckResult,
  TaskType,
  WorkType,
} from './types';
import {
  VALID_TITLE_PREFIXES,
  VALID_WORKSPACES,
  AI_TASK_SELECTION,
  RULE_POINTS,
} from './types';

// ============================================================================
// Rule Compliance Checker Class
// ============================================================================

export class RuleComplianceChecker {
  // ============================================================================
  // Main Compliance Check
  // ============================================================================

  /**
   * Check all rule compliance for a work item
   */
  checkCompliance(input: {
    title?: string;
    workspace?: string;
    ai?: AIProvider;
    status?: string;
    previousStatus?: string;
    taskType?: TaskType;
    workType?: WorkType;
    participantCount?: number;
  }): RuleComplianceScore {
    const violations: string[] = [];

    // Check each rule
    const titleCheck = this.checkTitleFormat(input.title);
    if (titleCheck.violation) violations.push(titleCheck.violation);

    const workspaceCheck = this.checkWorkspaceValid(input.workspace);
    if (workspaceCheck.violation) violations.push(workspaceCheck.violation);

    const aiAssignedCheck = this.checkAIAssigned(input.ai);
    if (aiAssignedCheck.violation) violations.push(aiAssignedCheck.violation);

    const statusCheck = this.checkStatusTransition(input.previousStatus, input.status);
    if (statusCheck.violation) violations.push(statusCheck.violation);

    const aiSelectionCheck = this.checkAISelection(
      input.taskType,
      input.ai,
      input.workType,
      input.participantCount
    );
    if (aiSelectionCheck.violation) violations.push(aiSelectionCheck.violation);

    // Calculate total (0-100 scale)
    const rawTotal =
      titleCheck.score +
      workspaceCheck.score +
      aiAssignedCheck.score +
      statusCheck.score +
      aiSelectionCheck.score;
    const maxTotal =
      RULE_POINTS.titleFormat +
      RULE_POINTS.workspaceValid +
      RULE_POINTS.aiAssigned +
      RULE_POINTS.statusValid +
      RULE_POINTS.aiSelection;
    const total = Math.round((rawTotal / maxTotal) * 100);

    return {
      total,
      titleFormat: titleCheck.score,
      workspaceValid: workspaceCheck.score,
      aiAssigned: aiAssignedCheck.score,
      statusValid: statusCheck.score,
      aiSelection: aiSelectionCheck.score,
      violations,
    };
  }

  // ============================================================================
  // Individual Rule Checks
  // ============================================================================

  /**
   * Check title has PREFIX-NUMBER format (e.g., WD-1, FIX-123)
   * Max score: 25 points
   */
  checkTitleFormat(title?: string): RuleCheckResult {
    const maxScore = RULE_POINTS.titleFormat;

    if (!title) {
      return {
        score: 0,
        maxScore,
        passed: false,
        violation: 'Title is missing',
      };
    }

    // Check for PREFIX-NUMBER pattern
    const prefixPattern = new RegExp(
      `^(\\*\\*P[0-3]\\*\\*\\s+)?(${VALID_TITLE_PREFIXES.join('|')})-\\d+`,
      'i'
    );

    if (prefixPattern.test(title)) {
      return { score: maxScore, maxScore, passed: true };
    }

    // Partial credit for having some structure
    const hasAnyPrefix = VALID_TITLE_PREFIXES.some((prefix) =>
      title.toUpperCase().includes(prefix)
    );

    if (hasAnyPrefix) {
      return {
        score: Math.round(maxScore * 0.5),
        maxScore,
        passed: false,
        violation: `Title "${title.substring(0, 30)}..." should use PREFIX-NUMBER format (e.g., WD-1, FIX-1)`,
      };
    }

    return {
      score: 0,
      maxScore,
      passed: false,
      violation: `Title "${title.substring(0, 30)}..." missing required PREFIX-NUMBER format (e.g., WD-1, FIX-1)`,
    };
  }

  /**
   * Check workspace is valid (not "default" or empty)
   * Max score: 25 points
   */
  checkWorkspaceValid(workspace?: string): RuleCheckResult {
    const maxScore = RULE_POINTS.workspaceValid;

    if (!workspace || workspace.trim() === '') {
      return {
        score: 0,
        maxScore,
        passed: false,
        violation: 'Workspace is missing',
      };
    }

    // "default" is forbidden
    if (workspace.toLowerCase() === 'default') {
      return {
        score: 0,
        maxScore,
        passed: false,
        violation: 'Workspace "default" is forbidden - use a valid workspace name',
      };
    }

    // Check against valid workspaces list
    const isValidWorkspace = VALID_WORKSPACES.some(
      (w) => w.toLowerCase() === workspace.toLowerCase()
    );

    if (isValidWorkspace) {
      return { score: maxScore, maxScore, passed: true };
    }

    // Allow custom workspaces with partial credit (they might be valid)
    return {
      score: Math.round(maxScore * 0.8),
      maxScore,
      passed: true,
    };
  }

  /**
   * Check AI provider is assigned
   * Max score: 25 points
   */
  checkAIAssigned(ai?: AIProvider): RuleCheckResult {
    const maxScore = RULE_POINTS.aiAssigned;

    if (!ai || ai.trim() === '') {
      return {
        score: 0,
        maxScore,
        passed: false,
        violation: 'AI provider not assigned',
      };
    }

    // Valid providers
    const validProviders: AIProvider[] = [
      'claude-code',
      'gemini',
      'gemini-api',
      'codex',
      'aider',
      'cursor-agent',
      'copilot',
      'ollama',
    ];

    if (validProviders.includes(ai)) {
      return { score: maxScore, maxScore, passed: true };
    }

    return {
      score: Math.round(maxScore * 0.5),
      maxScore,
      passed: false,
      violation: `Unknown AI provider "${ai}"`,
    };
  }

  /**
   * Check status transition is valid
   * Max score: 15 points
   */
  checkStatusTransition(previousStatus?: string, currentStatus?: string): RuleCheckResult {
    const maxScore = RULE_POINTS.statusValid;

    // If no status info, give full points (not applicable)
    if (!currentStatus) {
      return { score: maxScore, maxScore, passed: true };
    }

    const validStatuses = ['pending', 'in_progress', 'blocked', 'completed'];

    // Check current status is valid
    if (!validStatuses.includes(currentStatus)) {
      // Check for deprecated status
      if (currentStatus === 'done') {
        return {
          score: Math.round(maxScore * 0.7),
          maxScore,
          passed: false,
          violation: 'Status "done" is deprecated - use "completed" instead',
        };
      }
      return {
        score: 0,
        maxScore,
        passed: false,
        violation: `Invalid status "${currentStatus}" - use: ${validStatuses.join(', ')}`,
      };
    }

    // If no previous status, assume valid initial state
    if (!previousStatus) {
      return { score: maxScore, maxScore, passed: true };
    }

    // Valid transitions: pending → in_progress → completed
    //                   in_progress → blocked → pending
    const validTransitions: Record<string, string[]> = {
      pending: ['in_progress', 'blocked'],
      in_progress: ['completed', 'blocked', 'pending'],
      blocked: ['pending', 'in_progress'],
      completed: [], // Terminal state
    };

    const allowedNextStates = validTransitions[previousStatus] || [];

    if (allowedNextStates.includes(currentStatus) || previousStatus === currentStatus) {
      return { score: maxScore, maxScore, passed: true };
    }

    return {
      score: Math.round(maxScore * 0.5),
      maxScore,
      passed: false,
      violation: `Invalid status transition: ${previousStatus} → ${currentStatus}`,
    };
  }

  /**
   * Check AI selection is appropriate for task type
   * Max score: 10 points
   */
  checkAISelection(
    taskType?: TaskType,
    ai?: AIProvider,
    workType?: WorkType,
    participantCount?: number
  ): RuleCheckResult {
    const maxScore = RULE_POINTS.aiSelection;

    // If no task type or AI, give partial credit
    if (!taskType || !ai) {
      return { score: Math.round(maxScore * 0.7), maxScore, passed: true };
    }

    // Check collaboration mode requirements
    if (workType === 'consensus' && (participantCount ?? 0) < 3) {
      return {
        score: Math.round(maxScore * 0.5),
        maxScore,
        passed: false,
        violation: 'Consensus mode requires 3+ AI participants',
      };
    }

    if (workType === 'discussion' && (participantCount ?? 0) < 2) {
      return {
        score: Math.round(maxScore * 0.5),
        maxScore,
        passed: false,
        violation: 'Discussion mode requires 2+ AI participants',
      };
    }

    // Check if AI is recommended for this task type
    const recommendedAIs = AI_TASK_SELECTION[taskType] || [];

    if (recommendedAIs.length === 0) {
      return { score: maxScore, maxScore, passed: true };
    }

    // First choice = 100%, Second = 80%, Third = 60%, Others = 40%
    const aiIndex = recommendedAIs.indexOf(ai);

    if (aiIndex === 0) {
      return { score: maxScore, maxScore, passed: true };
    }

    if (aiIndex === 1) {
      return { score: Math.round(maxScore * 0.8), maxScore, passed: true };
    }

    if (aiIndex === 2) {
      return { score: Math.round(maxScore * 0.6), maxScore, passed: true };
    }

    if (aiIndex >= 0) {
      return { score: Math.round(maxScore * 0.4), maxScore, passed: true };
    }

    // AI not in recommended list
    return {
      score: Math.round(maxScore * 0.3),
      maxScore,
      passed: false,
      violation: `AI "${ai}" is not optimal for ${taskType} - recommended: ${recommendedAIs.slice(0, 2).join(', ')}`,
    };
  }

  // ============================================================================
  // Utility Methods
  // ============================================================================

  /**
   * Infer task type from title or prompt
   */
  inferTaskType(title?: string, prompt?: string): TaskType | undefined {
    const text = `${title || ''} ${prompt || ''}`.toLowerCase();

    if (text.includes('review') || text.includes('check') || text.includes('audit')) {
      return 'code_review';
    }
    if (text.includes('fix') || text.includes('bug') || text.includes('error')) {
      return 'bug_fix';
    }
    if (text.includes('refactor') || text.includes('clean') || text.includes('improve')) {
      return 'refactoring';
    }
    if (text.includes('doc') || text.includes('comment') || text.includes('readme')) {
      return 'documentation';
    }
    if (text.includes('test') || text.includes('spec') || text.includes('e2e')) {
      return 'testing';
    }
    if (text.includes('generate') || text.includes('create') || text.includes('implement')) {
      return 'code_generation';
    }
    if (text.includes('think') || text.includes('analyze') || text.includes('explain')) {
      return 'reasoning';
    }

    return 'general';
  }
}

// ============================================================================
// Singleton Export
// ============================================================================

export const ruleComplianceChecker = new RuleComplianceChecker();
