/**
import { Component } from 'lucide-react';

 * Task Decomposition Engine
 * Breaks down complex tasks into subtasks and assigns appropriate agents
 */

import { getAgentById, findBestAgentForTask, type AgentPersona } from './agent-personas';

export type TaskStatus = 'pending' | 'analyzing' | 'decomposing' | 'running' | 'success' | 'partial' | 'failed' | 'retry';
export type SubtaskStatus = 'pending' | 'running' | 'completed' | 'failed' | 'skipped';

export interface SubtaskTemplate {
  agentId: string;
  action: string;
  description?: string;
  dependsOn?: string[];
  optional?: boolean;
}

export interface DecompositionRule {
  id: string;
  name: string;
  pattern: RegExp;
  subtasks: SubtaskTemplate[];
  priority: 'high' | 'medium' | 'low';
  estimatedComplexity: number; // 1-10
}

export interface Subtask {
  id: string;
  parentTaskId: string;
  agent: AgentPersona;
  action: string;
  description: string;
  status: SubtaskStatus;
  input?: string;
  output?: string;
  error?: string;
  startedAt?: number;
  completedAt?: number;
  dependsOn: string[];
  optional: boolean;
}

export interface MasterTask {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: 'high' | 'medium' | 'low';
  complexity: number;
  subtasks: Subtask[];
  currentPhase: number;
  totalPhases: number;
  createdAt: number;
  updatedAt: number;
  completedAt?: number;
  matchedRule?: string;
  originalPrompt: string;
  result?: string;
  error?: string;
}

// Decomposition rules
const DECOMPOSITION_RULES: DecompositionRule[] = [
  {
    id: 'feature-development',
    name: 'Feature Development',
    pattern: /implement.*feature|add.*feature|create.*feature|build.*feature/i,
    subtasks: [
      { agentId: 'DEV-001', action: 'design_architecture', description: 'Design feature architecture' },
      { agentId: 'DES-002', action: 'design_ux', description: 'Design user experience flow', optional: true },
      { agentId: 'DEV-002', action: 'implement_frontend', description: 'Implement frontend components', dependsOn: ['design_architecture'] },
      { agentId: 'DEV-003', action: 'implement_backend', description: 'Implement backend services', dependsOn: ['design_architecture'] },
      { agentId: 'DEV-004', action: 'setup_database', description: 'Setup database schema', dependsOn: ['design_architecture'], optional: true },
      { agentId: 'DEV-006', action: 'write_tests', description: 'Write unit and integration tests', dependsOn: ['implement_frontend', 'implement_backend'] },
      { agentId: 'ANA-001', action: 'code_review', description: 'Review code quality', dependsOn: ['write_tests'] },
      { agentId: 'DOC-001', action: 'document', description: 'Write documentation', dependsOn: ['code_review'] },
    ],
    priority: 'high',
    estimatedComplexity: 8,
  },
  {
    id: 'bug-fix',
    name: 'Bug Fix',
    pattern: /fix.*bug|bug.*fix|resolve.*issue|fix.*issue/i,
    subtasks: [
      { agentId: 'ANA-002', action: 'identify_cause', description: 'Identify root cause' },
      { agentId: 'DEV-002', action: 'implement_fix', description: 'Implement the fix', dependsOn: ['identify_cause'] },
      { agentId: 'DEV-006', action: 'add_regression_test', description: 'Add regression test', dependsOn: ['implement_fix'] },
      { agentId: 'ANA-001', action: 'verify_fix', description: 'Verify fix works', dependsOn: ['add_regression_test'] },
      { agentId: 'DOC-003', action: 'update_changelog', description: 'Update changelog', dependsOn: ['verify_fix'] },
    ],
    priority: 'high',
    estimatedComplexity: 3,
  },
  {
    id: 'refactoring',
    name: 'Code Refactoring',
    pattern: /refactor|clean.*code|improve.*code|restructure/i,
    subtasks: [
      { agentId: 'ANA-006', action: 'analyze_code', description: 'Analyze code for improvements' },
      { agentId: 'ANA-003', action: 'measure_complexity', description: 'Measure code complexity', optional: true },
      { agentId: 'DEV-001', action: 'design_changes', description: 'Design refactoring approach', dependsOn: ['analyze_code'] },
      { agentId: 'DEV-002', action: 'implement_refactor', description: 'Implement refactoring', dependsOn: ['design_changes'] },
      { agentId: 'ANA-005', action: 'verify_coverage', description: 'Verify test coverage', dependsOn: ['implement_refactor'] },
      { agentId: 'ANA-008', action: 'check_performance', description: 'Check performance impact', dependsOn: ['verify_coverage'] },
    ],
    priority: 'medium',
    estimatedComplexity: 5,
  },
  {
    id: 'security-audit',
    name: 'Security Audit',
    pattern: /security.*audit|audit.*security|check.*security|vulnerability/i,
    subtasks: [
      { agentId: 'DEV-007', action: 'scan_code', description: 'Scan code for vulnerabilities' },
      { agentId: 'ANA-004', action: 'audit_dependencies', description: 'Audit dependencies', dependsOn: ['scan_code'] },
      { agentId: 'ANA-009', action: 'check_compliance', description: 'Check compliance requirements', optional: true },
      { agentId: 'DOC-006', action: 'write_report', description: 'Write security report', dependsOn: ['audit_dependencies'] },
      { agentId: 'DEV-007', action: 'fix_vulnerabilities', description: 'Fix identified vulnerabilities', dependsOn: ['write_report'] },
      { agentId: 'OPS-007', action: 'validate_compliance', description: 'Validate compliance', dependsOn: ['fix_vulnerabilities'] },
    ],
    priority: 'high',
    estimatedComplexity: 6,
  },
  {
    id: 'performance-optimization',
    name: 'Performance Optimization',
    pattern: /optimize.*performance|improve.*performance|speed.*up|make.*faster/i,
    subtasks: [
      { agentId: 'ANA-008', action: 'identify_bottlenecks', description: 'Identify performance bottlenecks' },
      { agentId: 'DEV-008', action: 'profile_code', description: 'Profile code execution', dependsOn: ['identify_bottlenecks'] },
      { agentId: 'DEV-008', action: 'implement_optimizations', description: 'Implement optimizations', dependsOn: ['profile_code'] },
      { agentId: 'ANA-008', action: 'measure_improvement', description: 'Measure performance improvement', dependsOn: ['implement_optimizations'] },
      { agentId: 'DOC-001', action: 'document_changes', description: 'Document optimization changes', dependsOn: ['measure_improvement'] },
    ],
    priority: 'medium',
    estimatedComplexity: 5,
  },
  {
    id: 'api-development',
    name: 'API Development',
    pattern: /create.*api|build.*api|implement.*endpoint|add.*endpoint/i,
    subtasks: [
      { agentId: 'DEV-005', action: 'design_api', description: 'Design API endpoints' },
      { agentId: 'DEV-003', action: 'implement_endpoints', description: 'Implement API endpoints', dependsOn: ['design_api'] },
      { agentId: 'DEV-004', action: 'setup_data_layer', description: 'Setup data layer', dependsOn: ['design_api'] },
      { agentId: 'DEV-006', action: 'write_api_tests', description: 'Write API tests', dependsOn: ['implement_endpoints'] },
      { agentId: 'DOC-001', action: 'write_api_docs', description: 'Write API documentation', dependsOn: ['write_api_tests'] },
    ],
    priority: 'high',
    estimatedComplexity: 6,
  },
  {
    id: 'ui-component',
    name: 'UI Component Development',
    pattern: /create.*component|build.*component|add.*ui|design.*ui/i,
    subtasks: [
      { agentId: 'DES-001', action: 'design_ui', description: 'Design UI component' },
      { agentId: 'DES-003', action: 'design_system_check', description: 'Check design system compatibility', optional: true },
      { agentId: 'DEV-002', action: 'implement_component', description: 'Implement React component', dependsOn: ['design_ui'] },
      { agentId: 'DES-005', action: 'add_animations', description: 'Add animations', dependsOn: ['implement_component'], optional: true },
      { agentId: 'DES-004', action: 'check_accessibility', description: 'Check accessibility', dependsOn: ['implement_component'] },
      { agentId: 'DEV-006', action: 'write_tests', description: 'Write component tests', dependsOn: ['implement_component'] },
    ],
    priority: 'medium',
    estimatedComplexity: 4,
  },
  {
    id: 'database-migration',
    name: 'Database Migration',
    pattern: /migrate.*database|database.*migration|update.*schema|change.*schema/i,
    subtasks: [
      { agentId: 'DEV-004', action: 'analyze_changes', description: 'Analyze required schema changes' },
      { agentId: 'DEV-004', action: 'write_migration', description: 'Write migration script', dependsOn: ['analyze_changes'] },
      { agentId: 'OPS-004', action: 'backup_data', description: 'Backup existing data', dependsOn: ['write_migration'] },
      { agentId: 'DEV-004', action: 'run_migration', description: 'Execute migration', dependsOn: ['backup_data'] },
      { agentId: 'DEV-006', action: 'verify_migration', description: 'Verify migration success', dependsOn: ['run_migration'] },
    ],
    priority: 'high',
    estimatedComplexity: 5,
  },
  {
    id: 'testing',
    name: 'Testing',
    pattern: /write.*test|add.*test|test.*coverage|testing/i,
    subtasks: [
      { agentId: 'ANA-005', action: 'analyze_coverage', description: 'Analyze current test coverage' },
      { agentId: 'DEV-006', action: 'write_unit_tests', description: 'Write unit tests', dependsOn: ['analyze_coverage'] },
      { agentId: 'DEV-006', action: 'write_integration_tests', description: 'Write integration tests', dependsOn: ['write_unit_tests'] },
      { agentId: 'DEV-006', action: 'write_e2e_tests', description: 'Write E2E tests', dependsOn: ['write_integration_tests'], optional: true },
      { agentId: 'ANA-005', action: 'verify_coverage', description: 'Verify improved coverage', dependsOn: ['write_integration_tests'] },
    ],
    priority: 'medium',
    estimatedComplexity: 4,
  },
  {
    id: 'documentation',
    name: 'Documentation',
    pattern: /write.*doc|add.*doc|document|update.*readme/i,
    subtasks: [
      { agentId: 'DOC-001', action: 'analyze_scope', description: 'Analyze documentation scope' },
      { agentId: 'DOC-005', action: 'update_readme', description: 'Update README', dependsOn: ['analyze_scope'] },
      { agentId: 'DOC-001', action: 'write_api_docs', description: 'Write API documentation', dependsOn: ['analyze_scope'], optional: true },
      { agentId: 'DOC-002', action: 'write_tutorials', description: 'Write tutorials', dependsOn: ['analyze_scope'], optional: true },
      { agentId: 'DOC-007', action: 'create_diagrams', description: 'Create architecture diagrams', dependsOn: ['analyze_scope'], optional: true },
    ],
    priority: 'low',
    estimatedComplexity: 3,
  },
];

// Helper functions
function generateTaskId(): string {
  return `task-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

function generateSubtaskId(taskId: string, action: string): string {
  return `${taskId}-${action}-${Math.random().toString(36).substr(2, 5)}`;
}

// Find matching rule for a task description
export function findMatchingRule(description: string): DecompositionRule | undefined {
  for (const rule of DECOMPOSITION_RULES) {
    if (rule.pattern.test(description)) {
      return rule;
    }
  }
  return undefined;
}

// Decompose a task into subtasks
export function decomposeTask(description: string, title?: string): MasterTask {
  const taskId = generateTaskId();
  const now = Date.now();

  const matchedRule = findMatchingRule(description);

  if (matchedRule) {
    // Use rule-based decomposition
    const subtasks: Subtask[] = matchedRule.subtasks.map((template) => {
      const agent = getAgentById(template.agentId);
      if (!agent) {
        throw new Error(`Agent not found: ${template.agentId}`);
      }

      return {
        id: generateSubtaskId(taskId, template.action),
        parentTaskId: taskId,
        agent,
        action: template.action,
        description: template.description || template.action,
        status: 'pending',
        dependsOn: template.dependsOn || [],
        optional: template.optional || false,
      };
    });

    // Calculate phases based on dependencies
    const phases = calculatePhases(subtasks);

    return {
      id: taskId,
      title: title || matchedRule.name,
      description,
      status: 'pending',
      priority: matchedRule.priority,
      complexity: matchedRule.estimatedComplexity,
      subtasks,
      currentPhase: 0,
      totalPhases: phases,
      createdAt: now,
      updatedAt: now,
      matchedRule: matchedRule.id,
      originalPrompt: description,
    };
  }

  // Fallback: single agent task
  const agent = findBestAgentForTask(description);
  if (!agent) {
    throw new Error('Could not find suitable agent for task');
  }

  const subtask: Subtask = {
    id: generateSubtaskId(taskId, 'execute'),
    parentTaskId: taskId,
    agent,
    action: 'execute',
    description: description,
    status: 'pending',
    dependsOn: [],
    optional: false,
  };

  return {
    id: taskId,
    title: title || 'Custom Task',
    description,
    status: 'pending',
    priority: 'medium',
    complexity: 5,
    subtasks: [subtask],
    currentPhase: 0,
    totalPhases: 1,
    createdAt: now,
    updatedAt: now,
    originalPrompt: description,
  };
}

// Calculate number of phases based on dependencies
function calculatePhases(subtasks: Subtask[]): number {
  const completed = new Set<string>();
  let phases = 0;

  while (completed.size < subtasks.length) {
    const canExecute = subtasks.filter(
      (st) => !completed.has(st.action) && st.dependsOn.every((dep) => completed.has(dep))
    );

    if (canExecute.length === 0) {
      // Prevent infinite loop
      break;
    }

    canExecute.forEach((st) => completed.add(st.action));
    phases++;
  }

  return phases;
}

// Get subtasks that can be executed (no pending dependencies)
export function getExecutableSubtasks(task: MasterTask): Subtask[] {
  const completedActions = new Set(
    task.subtasks.filter((st) => st.status === 'completed').map((st) => st.action)
  );

  return task.subtasks.filter(
    (st) =>
      st.status === 'pending' &&
      st.dependsOn.every((dep) => completedActions.has(dep))
  );
}

// Update subtask status
export function updateSubtaskStatus(
  task: MasterTask,
  subtaskId: string,
  status: SubtaskStatus,
  output?: string,
  error?: string
): MasterTask {
  const now = Date.now();
  const subtasks = task.subtasks.map((st) => {
    if (st.id === subtaskId) {
      return {
        ...st,
        status,
        output,
        error,
        completedAt: status === 'completed' || status === 'failed' ? now : st.completedAt,
      };
    }
    return st;
  });

  // Calculate task status
  const allCompleted = subtasks.every((st) => st.status === 'completed' || (st.optional && st.status === 'skipped'));
  const anyFailed = subtasks.some((st) => st.status === 'failed' && !st.optional);
  const anyRunning = subtasks.some((st) => st.status === 'running');

  let taskStatus: TaskStatus = task.status;
  if (allCompleted) {
    taskStatus = 'success';
  } else if (anyFailed) {
    taskStatus = 'failed';
  } else if (anyRunning) {
    taskStatus = 'running';
  }

  // Calculate current phase
  const completedActions = new Set(
    subtasks.filter((st) => st.status === 'completed').map((st) => st.action)
  );
  let currentPhase = 0;
  for (const st of subtasks) {
    if (st.status === 'completed') {
      const phaseNum = st.dependsOn.length + 1;
      currentPhase = Math.max(currentPhase, phaseNum);
    }
  }

  return {
    ...task,
    subtasks,
    status: taskStatus,
    currentPhase,
    updatedAt: now,
    completedAt: taskStatus === 'success' || taskStatus === 'failed' ? now : task.completedAt,
  };
}

// Get task progress percentage
export function getTaskProgress(task: MasterTask): number {
  const total = task.subtasks.filter((st) => !st.optional).length;
  const completed = task.subtasks.filter((st) => st.status === 'completed').length;
  return total > 0 ? Math.round((completed / total) * 100) : 0;
}

// Export rules for inspection
export function getDecompositionRules(): DecompositionRule[] {
  return DECOMPOSITION_RULES;
}

export default {
  decomposeTask,
  findMatchingRule,
  getExecutableSubtasks,
  updateSubtaskStatus,
  getTaskProgress,
  getDecompositionRules,
};
