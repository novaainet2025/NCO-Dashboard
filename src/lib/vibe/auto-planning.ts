/**
 * Auto-Planning Engine v1.0
 *
 * Intelligent plan generation and management:
 * - Prompt analysis for template detection
 * - TDD/PRD/MVP/Architecture workflow support
 * - Auto-plan generation with AI
 * - Plan execution orchestration
 * - Kanban integration
 */

import type { AIProvider } from '@/types/ai-provider';
import { taskDecomposer, type DecompositionResult } from './task-decomposer';

// ============================================
// Types
// ============================================

export type PlanTemplateType =
  | 'tdd'           // Test-Driven Development
  | 'prd'           // Product Requirements Document
  | 'mvp'           // Minimum Viable Product
  | 'architecture'  // System Architecture
  | 'feature'       // New Feature
  | 'bugfix'        // Bug Fix
  | 'refactor'      // Code Refactoring
  | 'workflow'      // Workflow Automation
  | 'website'       // Website Development
  | 'api'           // API Development
  | 'decompose'     // Task Decomposition (awesome-vibe-coding)
  | 'auto';         // Auto-detect

export type PlanPhaseStatus = 'pending' | 'in_progress' | 'completed' | 'failed' | 'skipped';

export interface PlanPhase {
  id: string;
  name: string;
  description: string;
  status: PlanPhaseStatus;
  tasks: PlanTask[];
  order: number;
  dependencies: string[];
  estimatedDuration?: string;
  actualDuration?: number;
  startedAt?: number;
  completedAt?: number;
}

export interface PlanTask {
  id: string;
  title: string;
  description: string;
  status: PlanPhaseStatus;
  priority: 'P0' | 'P1' | 'P2';
  assignedTo?: AIProvider;
  kanbanTaskId?: string;
  subtasks?: PlanTask[];
  dependencies: string[];
  outputs?: string[];
  completedAt?: number;
}

export interface AutoPlan {
  id: string;
  title: string;
  description: string;
  template: PlanTemplateType;
  phases: PlanPhase[];
  metadata: {
    createdAt: number;
    updatedAt: number;
    createdBy: string;
    workspace: string;
    sessionId?: string;
    discussionId?: string;
  };
  config: AutoPlanConfig;
  progress: {
    completedPhases: number;
    totalPhases: number;
    completedTasks: number;
    totalTasks: number;
    percentage: number;
  };
  artifacts: PlanArtifact[];
  status: 'draft' | 'active' | 'paused' | 'completed' | 'failed';
}

export interface AutoPlanConfig {
  autoProgress: boolean;
  parallelExecution: boolean;
  maxParallelTasks: number;
  collaborationMode: 'discussion' | 'parallel' | 'consensus';
  participants: AIProvider[];
  enableTests: boolean;
  enableDocs: boolean;
  linkToKanban: boolean;
}

export interface PlanArtifact {
  id: string;
  type: 'file' | 'test' | 'doc' | 'diagram' | 'report';
  name: string;
  path?: string;
  content?: string;
  taskId: string;
  createdAt: number;
}

export interface TemplateRecommendation {
  template: PlanTemplateType;
  confidence: number;
  reasons: string[];
  alternativeTemplates: { template: PlanTemplateType; confidence: number }[];
}

export interface ProgressCallback {
  onPhaseStart?: (phase: PlanPhase) => void;
  onPhaseComplete?: (phase: PlanPhase) => void;
  onTaskStart?: (task: PlanTask) => void;
  onTaskComplete?: (task: PlanTask) => void;
  onProgress?: (plan: AutoPlan) => void;
  onError?: (error: Error, context: { phase?: PlanPhase; task?: PlanTask }) => void;
  onComplete?: (plan: AutoPlan) => void;
}

// ============================================
// Template Definitions
// ============================================

interface TemplateDefinition {
  type: PlanTemplateType;
  name: string;
  description: string;
  keywords: string[];
  phases: Omit<PlanPhase, 'id' | 'status' | 'actualDuration' | 'startedAt' | 'completedAt'>[];
  defaultConfig: Partial<AutoPlanConfig>;
}

const TEMPLATE_DEFINITIONS: Record<PlanTemplateType, TemplateDefinition> = {
  tdd: {
    type: 'tdd',
    name: 'Test-Driven Development',
    description: 'Red-Green-Refactor cycle for quality-first development',
    keywords: ['tdd', 'test', 'testing', 'unit test', 'test first', 'test driven', 'coverage'],
    phases: [
      {
        name: 'Red Phase',
        description: 'Write failing tests first',
        tasks: [
          { id: '', title: 'Analyze requirements', description: 'Understand what needs to be built', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'claude-code' },
          { id: '', title: 'Design test cases', description: 'Identify all test scenarios', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'claude-code' },
          { id: '', title: 'Write failing tests', description: 'Implement tests that fail initially', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'cursor-agent' },
          { id: '', title: 'Verify tests fail', description: 'Confirm all tests fail as expected', status: 'pending', priority: 'P1', dependencies: [], assignedTo: 'cursor-agent' },
        ],
        order: 1,
        dependencies: [],
        estimatedDuration: '30min',
      },
      {
        name: 'Green Phase',
        description: 'Implement minimum code to pass tests',
        tasks: [
          { id: '', title: 'Implement minimal solution', description: 'Write just enough code to pass tests', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'gemini' },
          { id: '', title: 'Run tests', description: 'Verify all tests pass', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'cursor-agent' },
          { id: '', title: 'Fix any failures', description: 'Debug and fix until green', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'gemini' },
        ],
        order: 2,
        dependencies: ['phase-1'],
        estimatedDuration: '1h',
      },
      {
        name: 'Refactor Phase',
        description: 'Improve code quality while keeping tests green',
        tasks: [
          { id: '', title: 'Identify refactoring opportunities', description: 'Find code smells and improvements', status: 'pending', priority: 'P1', dependencies: [], assignedTo: 'claude-code' },
          { id: '', title: 'Refactor code', description: 'Improve without changing behavior', status: 'pending', priority: 'P1', dependencies: [], assignedTo: 'aider' },
          { id: '', title: 'Verify tests still pass', description: 'Ensure no regressions', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'cursor-agent' },
          { id: '', title: 'Update documentation', description: 'Document the implementation', status: 'pending', priority: 'P2', dependencies: [], assignedTo: 'gemini' },
        ],
        order: 3,
        dependencies: ['phase-2'],
        estimatedDuration: '45min',
      },
    ],
    defaultConfig: {
      enableTests: true,
      collaborationMode: 'discussion',
      participants: ['claude-code', 'gemini', 'cursor-agent'],
    },
  },

  prd: {
    type: 'prd',
    name: 'Product Requirements Document',
    description: 'Comprehensive product specification and planning',
    keywords: ['prd', 'product', 'requirements', 'specification', 'features', 'user stories', 'acceptance'],
    phases: [
      {
        name: 'Requirements Analysis',
        description: 'Gather and analyze all requirements',
        tasks: [
          { id: '', title: 'Stakeholder analysis', description: 'Identify all stakeholders and their needs', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'claude-code' },
          { id: '', title: 'User story mapping', description: 'Create user stories and acceptance criteria', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'claude-code' },
          { id: '', title: 'Requirements documentation', description: 'Document functional and non-functional requirements', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'gemini' },
          { id: '', title: 'Scope definition', description: 'Define in-scope and out-of-scope items', status: 'pending', priority: 'P1', dependencies: [], assignedTo: 'claude-code' },
        ],
        order: 1,
        dependencies: [],
        estimatedDuration: '2h',
      },
      {
        name: 'Technical Design',
        description: 'Design the technical solution',
        tasks: [
          { id: '', title: 'Architecture design', description: 'Design system architecture', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'claude-code' },
          { id: '', title: 'API design', description: 'Define API contracts', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'gemini' },
          { id: '', title: 'Database design', description: 'Design data models', status: 'pending', priority: 'P1', dependencies: [], assignedTo: 'gemini' },
          { id: '', title: 'UI/UX wireframes', description: 'Create interface designs', status: 'pending', priority: 'P1', dependencies: [], assignedTo: 'cursor-agent' },
        ],
        order: 2,
        dependencies: ['phase-1'],
        estimatedDuration: '3h',
      },
      {
        name: 'Implementation',
        description: 'Build the product',
        tasks: [
          { id: '', title: 'Setup project structure', description: 'Initialize project and dependencies', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'gemini' },
          { id: '', title: 'Core implementation', description: 'Build core functionality', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'gemini' },
          { id: '', title: 'Feature implementation', description: 'Build all features', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'aider' },
          { id: '', title: 'Integration', description: 'Integrate all components', status: 'pending', priority: 'P1', dependencies: [], assignedTo: 'claude-code' },
        ],
        order: 3,
        dependencies: ['phase-2'],
        estimatedDuration: '8h',
      },
      {
        name: 'Testing & QA',
        description: 'Comprehensive testing',
        tasks: [
          { id: '', title: 'Unit testing', description: 'Write and run unit tests', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'cursor-agent' },
          { id: '', title: 'Integration testing', description: 'Test component integration', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'cursor-agent' },
          { id: '', title: 'E2E testing', description: 'End-to-end user flow tests', status: 'pending', priority: 'P1', dependencies: [], assignedTo: 'cursor-agent' },
          { id: '', title: 'Performance testing', description: 'Load and performance tests', status: 'pending', priority: 'P2', dependencies: [], assignedTo: 'gemini' },
        ],
        order: 4,
        dependencies: ['phase-3'],
        estimatedDuration: '4h',
      },
      {
        name: 'Documentation',
        description: 'Complete all documentation',
        tasks: [
          { id: '', title: 'API documentation', description: 'Document all APIs', status: 'pending', priority: 'P1', dependencies: [], assignedTo: 'gemini' },
          { id: '', title: 'User documentation', description: 'Create user guides', status: 'pending', priority: 'P1', dependencies: [], assignedTo: 'gemini' },
          { id: '', title: 'Developer documentation', description: 'Technical documentation', status: 'pending', priority: 'P2', dependencies: [], assignedTo: 'claude-code' },
        ],
        order: 5,
        dependencies: ['phase-4'],
        estimatedDuration: '2h',
      },
      {
        name: 'Deployment',
        description: 'Deploy and release',
        tasks: [
          { id: '', title: 'Staging deployment', description: 'Deploy to staging environment', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'claude-code' },
          { id: '', title: 'Final review', description: 'Complete final review', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'claude-code' },
          { id: '', title: 'Production deployment', description: 'Deploy to production', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'claude-code' },
          { id: '', title: 'Post-deployment verification', description: 'Verify production deployment', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'cursor-agent' },
        ],
        order: 6,
        dependencies: ['phase-5'],
        estimatedDuration: '1h',
      },
    ],
    defaultConfig: {
      enableTests: true,
      enableDocs: true,
      collaborationMode: 'discussion',
      participants: ['claude-code', 'gemini', 'cursor-agent', 'aider'],
    },
  },

  mvp: {
    type: 'mvp',
    name: 'Minimum Viable Product',
    description: 'Rapid prototyping with core features only',
    keywords: ['mvp', 'prototype', 'rapid', 'minimum', 'viable', 'quick', 'fast', 'lean'],
    phases: [
      {
        name: 'Core Feature Identification',
        description: 'Identify the absolute minimum features',
        tasks: [
          { id: '', title: 'Define core value proposition', description: 'What is the main problem being solved?', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'claude-code' },
          { id: '', title: 'Identify must-have features', description: 'List features that cannot be cut', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'claude-code' },
          { id: '', title: 'Cut non-essential features', description: 'Remove nice-to-haves', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'claude-code' },
        ],
        order: 1,
        dependencies: [],
        estimatedDuration: '30min',
      },
      {
        name: 'Rapid Prototyping',
        description: 'Build working prototype quickly',
        tasks: [
          { id: '', title: 'Setup minimal structure', description: 'Create bare minimum project structure', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'gemini' },
          { id: '', title: 'Build core feature', description: 'Implement the main feature', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'gemini' },
          { id: '', title: 'Basic UI', description: 'Create functional (not polished) UI', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'aider' },
        ],
        order: 2,
        dependencies: ['phase-1'],
        estimatedDuration: '2h',
      },
      {
        name: 'User Flow Implementation',
        description: 'Complete the main user journey',
        tasks: [
          { id: '', title: 'Primary user flow', description: 'Implement main user journey', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'gemini' },
          { id: '', title: 'Error handling', description: 'Basic error states', status: 'pending', priority: 'P1', dependencies: [], assignedTo: 'aider' },
          { id: '', title: 'Quick polish', description: 'Minimal UX improvements', status: 'pending', priority: 'P2', dependencies: [], assignedTo: 'cursor-agent' },
        ],
        order: 3,
        dependencies: ['phase-2'],
        estimatedDuration: '1h',
      },
      {
        name: 'Basic Validation',
        description: 'Ensure MVP works correctly',
        tasks: [
          { id: '', title: 'Smoke testing', description: 'Basic functionality check', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'cursor-agent' },
          { id: '', title: 'Fix critical bugs', description: 'Address showstoppers only', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'gemini' },
          { id: '', title: 'Demo preparation', description: 'Prepare for demonstration', status: 'pending', priority: 'P1', dependencies: [], assignedTo: 'claude-code' },
        ],
        order: 4,
        dependencies: ['phase-3'],
        estimatedDuration: '30min',
      },
    ],
    defaultConfig: {
      enableTests: false, // MVP = speed over coverage
      enableDocs: false,
      parallelExecution: true,
      collaborationMode: 'parallel',
      participants: ['gemini', 'aider'],
    },
  },

  architecture: {
    type: 'architecture',
    name: 'System Architecture',
    description: 'Design and implement system architecture',
    keywords: ['architecture', 'design', 'system', 'structure', 'diagram', 'components', 'integration'],
    phases: [
      {
        name: 'Current State Analysis',
        description: 'Understand existing system',
        tasks: [
          { id: '', title: 'Document current architecture', description: 'Map existing components', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'claude-code' },
          { id: '', title: 'Identify pain points', description: 'Find architectural issues', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'claude-code' },
          { id: '', title: 'Gather requirements', description: 'Collect architectural requirements', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'claude-code' },
        ],
        order: 1,
        dependencies: [],
        estimatedDuration: '1h',
      },
      {
        name: 'Target Architecture Design',
        description: 'Design the new architecture',
        tasks: [
          { id: '', title: 'High-level design', description: 'Create system overview', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'claude-code' },
          { id: '', title: 'Component design', description: 'Design individual components', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'gemini' },
          { id: '', title: 'Interface design', description: 'Define component interfaces', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'gemini' },
          { id: '', title: 'Create diagrams', description: 'Document with Mermaid/diagrams', status: 'pending', priority: 'P1', dependencies: [], assignedTo: 'claude-code' },
        ],
        order: 2,
        dependencies: ['phase-1'],
        estimatedDuration: '2h',
      },
      {
        name: 'Migration Planning',
        description: 'Plan the migration path',
        tasks: [
          { id: '', title: 'Gap analysis', description: 'Identify changes needed', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'claude-code' },
          { id: '', title: 'Migration strategy', description: 'Define migration approach', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'claude-code' },
          { id: '', title: 'Risk assessment', description: 'Identify and mitigate risks', status: 'pending', priority: 'P1', dependencies: [], assignedTo: 'claude-code' },
          { id: '', title: 'Create migration tasks', description: 'Break down into tasks', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'gemini' },
        ],
        order: 3,
        dependencies: ['phase-2'],
        estimatedDuration: '1h',
      },
      {
        name: 'Implementation',
        description: 'Implement architectural changes',
        tasks: [
          { id: '', title: 'Setup new structure', description: 'Create new component structure', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'gemini' },
          { id: '', title: 'Migrate components', description: 'Move and refactor components', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'aider' },
          { id: '', title: 'Integration testing', description: 'Test component integration', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'cursor-agent' },
          { id: '', title: 'Documentation', description: 'Update architecture docs', status: 'pending', priority: 'P1', dependencies: [], assignedTo: 'gemini' },
        ],
        order: 4,
        dependencies: ['phase-3'],
        estimatedDuration: '4h',
      },
    ],
    defaultConfig: {
      enableTests: true,
      enableDocs: true,
      collaborationMode: 'consensus',
      participants: ['claude-code', 'gemini', 'cursor-agent'],
    },
  },

  feature: {
    type: 'feature',
    name: 'New Feature',
    description: 'Standard feature development workflow',
    keywords: ['feature', 'new', 'add', 'implement', 'create', 'build'],
    phases: [
      {
        name: 'Planning',
        description: 'Plan the feature implementation',
        tasks: [
          { id: '', title: 'Analyze requirements', description: 'Understand feature requirements', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'claude-code' },
          { id: '', title: 'Design approach', description: 'Design implementation approach', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'claude-code' },
        ],
        order: 1,
        dependencies: [],
        estimatedDuration: '30min',
      },
      {
        name: 'Implementation',
        description: 'Build the feature',
        tasks: [
          { id: '', title: 'Implement core logic', description: 'Build main functionality', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'gemini' },
          { id: '', title: 'Build UI components', description: 'Create user interface', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'aider' },
          { id: '', title: 'Integration', description: 'Integrate with existing code', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'gemini' },
        ],
        order: 2,
        dependencies: ['phase-1'],
        estimatedDuration: '2h',
      },
      {
        name: 'Testing',
        description: 'Test the feature',
        tasks: [
          { id: '', title: 'Write tests', description: 'Create unit and integration tests', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'cursor-agent' },
          { id: '', title: 'Manual testing', description: 'Test user flows', status: 'pending', priority: 'P1', dependencies: [], assignedTo: 'cursor-agent' },
        ],
        order: 3,
        dependencies: ['phase-2'],
        estimatedDuration: '1h',
      },
    ],
    defaultConfig: {
      enableTests: true,
      collaborationMode: 'discussion',
      participants: ['claude-code', 'gemini'],
    },
  },

  bugfix: {
    type: 'bugfix',
    name: 'Bug Fix',
    description: 'Systematic bug investigation and fix',
    keywords: ['bug', 'fix', 'error', 'issue', 'problem', 'broken', 'not working', 'crash'],
    phases: [
      {
        name: 'Investigation',
        description: 'Investigate the bug',
        tasks: [
          { id: '', title: 'Reproduce bug', description: 'Create reliable reproduction steps', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'claude-code' },
          { id: '', title: 'Root cause analysis', description: 'Identify the root cause', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'claude-code' },
        ],
        order: 1,
        dependencies: [],
        estimatedDuration: '30min',
      },
      {
        name: 'Fix',
        description: 'Implement the fix',
        tasks: [
          { id: '', title: 'Implement fix', description: 'Fix the root cause', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'gemini' },
          { id: '', title: 'Add regression test', description: 'Prevent future recurrence', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'cursor-agent' },
        ],
        order: 2,
        dependencies: ['phase-1'],
        estimatedDuration: '1h',
      },
      {
        name: 'Validation',
        description: 'Verify the fix',
        tasks: [
          { id: '', title: 'Verify fix', description: 'Confirm bug is fixed', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'cursor-agent' },
          { id: '', title: 'Regression testing', description: 'Ensure no new bugs', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'cursor-agent' },
        ],
        order: 3,
        dependencies: ['phase-2'],
        estimatedDuration: '30min',
      },
    ],
    defaultConfig: {
      enableTests: true,
      collaborationMode: 'discussion',
      participants: ['claude-code', 'gemini', 'cursor-agent'],
    },
  },

  refactor: {
    type: 'refactor',
    name: 'Code Refactoring',
    description: 'Improve code quality without changing behavior',
    keywords: ['refactor', 'improve', 'clean', 'optimize', 'restructure', 'quality'],
    phases: [
      {
        name: 'Analysis',
        description: 'Analyze code for improvements',
        tasks: [
          { id: '', title: 'Code review', description: 'Review code for issues', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'claude-code' },
          { id: '', title: 'Identify improvements', description: 'List refactoring opportunities', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'claude-code' },
        ],
        order: 1,
        dependencies: [],
        estimatedDuration: '30min',
      },
      {
        name: 'Refactoring',
        description: 'Apply refactoring changes',
        tasks: [
          { id: '', title: 'Refactor code', description: 'Apply improvements', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'aider' },
          { id: '', title: 'Update tests', description: 'Adjust tests if needed', status: 'pending', priority: 'P1', dependencies: [], assignedTo: 'cursor-agent' },
        ],
        order: 2,
        dependencies: ['phase-1'],
        estimatedDuration: '1h',
      },
      {
        name: 'Verification',
        description: 'Verify no regressions',
        tasks: [
          { id: '', title: 'Run all tests', description: 'Ensure tests pass', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'cursor-agent' },
          { id: '', title: 'Code review', description: 'Review refactored code', status: 'pending', priority: 'P1', dependencies: [], assignedTo: 'claude-code' },
        ],
        order: 3,
        dependencies: ['phase-2'],
        estimatedDuration: '30min',
      },
    ],
    defaultConfig: {
      enableTests: true,
      collaborationMode: 'consensus',
      participants: ['claude-code', 'aider', 'cursor-agent'],
    },
  },

  workflow: {
    type: 'workflow',
    name: 'Workflow Automation',
    description: 'Create automated workflows',
    keywords: ['workflow', 'automation', 'pipeline', 'automate', 'process'],
    phases: [
      {
        name: 'Workflow Design',
        description: 'Design the workflow',
        tasks: [
          { id: '', title: 'Map current process', description: 'Document existing process', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'claude-code' },
          { id: '', title: 'Design automation', description: 'Design automated workflow', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'claude-code' },
        ],
        order: 1,
        dependencies: [],
        estimatedDuration: '30min',
      },
      {
        name: 'Implementation',
        description: 'Build the workflow',
        tasks: [
          { id: '', title: 'Create workflow', description: 'Build workflow in code', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'gemini' },
          { id: '', title: 'Add error handling', description: 'Handle edge cases', status: 'pending', priority: 'P1', dependencies: [], assignedTo: 'gemini' },
        ],
        order: 2,
        dependencies: ['phase-1'],
        estimatedDuration: '1h',
      },
      {
        name: 'Testing',
        description: 'Test the workflow',
        tasks: [
          { id: '', title: 'Test workflow', description: 'Run through scenarios', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'cursor-agent' },
          { id: '', title: 'Document', description: 'Document usage', status: 'pending', priority: 'P2', dependencies: [], assignedTo: 'gemini' },
        ],
        order: 3,
        dependencies: ['phase-2'],
        estimatedDuration: '30min',
      },
    ],
    defaultConfig: {
      enableTests: true,
      collaborationMode: 'discussion',
      participants: ['claude-code', 'gemini'],
    },
  },

  website: {
    type: 'website',
    name: 'Website Development',
    description: 'Build a complete website',
    keywords: ['website', 'web', 'site', 'page', 'landing', 'frontend', 'ui', 'ux'],
    phases: [
      {
        name: 'Design',
        description: 'Design the website',
        tasks: [
          { id: '', title: 'Define structure', description: 'Plan pages and navigation', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'claude-code' },
          { id: '', title: 'Design UI', description: 'Create visual design', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'cursor-agent' },
        ],
        order: 1,
        dependencies: [],
        estimatedDuration: '1h',
      },
      {
        name: 'Development',
        description: 'Build the website',
        tasks: [
          { id: '', title: 'Setup project', description: 'Initialize project', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'gemini' },
          { id: '', title: 'Build components', description: 'Create UI components', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'gemini' },
          { id: '', title: 'Add interactivity', description: 'JavaScript/React logic', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'aider' },
          { id: '', title: 'Responsive design', description: 'Mobile compatibility', status: 'pending', priority: 'P1', dependencies: [], assignedTo: 'aider' },
        ],
        order: 2,
        dependencies: ['phase-1'],
        estimatedDuration: '3h',
      },
      {
        name: 'Polish',
        description: 'Final polish and deploy',
        tasks: [
          { id: '', title: 'Cross-browser testing', description: 'Test on browsers', status: 'pending', priority: 'P1', dependencies: [], assignedTo: 'cursor-agent' },
          { id: '', title: 'Performance optimization', description: 'Optimize loading', status: 'pending', priority: 'P1', dependencies: [], assignedTo: 'gemini' },
          { id: '', title: 'SEO', description: 'Search optimization', status: 'pending', priority: 'P2', dependencies: [], assignedTo: 'gemini' },
        ],
        order: 3,
        dependencies: ['phase-2'],
        estimatedDuration: '1h',
      },
    ],
    defaultConfig: {
      enableTests: true,
      parallelExecution: true,
      collaborationMode: 'parallel',
      participants: ['gemini', 'aider', 'cursor-agent'],
    },
  },

  api: {
    type: 'api',
    name: 'API Development',
    description: 'Build REST/GraphQL APIs',
    keywords: ['api', 'rest', 'graphql', 'endpoint', 'backend', 'server', 'route'],
    phases: [
      {
        name: 'Design',
        description: 'Design the API',
        tasks: [
          { id: '', title: 'Define endpoints', description: 'List all API endpoints', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'claude-code' },
          { id: '', title: 'Design schemas', description: 'Define request/response schemas', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'claude-code' },
        ],
        order: 1,
        dependencies: [],
        estimatedDuration: '30min',
      },
      {
        name: 'Implementation',
        description: 'Build the API',
        tasks: [
          { id: '', title: 'Setup routes', description: 'Create route handlers', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'gemini' },
          { id: '', title: 'Implement logic', description: 'Business logic', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'gemini' },
          { id: '', title: 'Add validation', description: 'Input validation', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'aider' },
          { id: '', title: 'Error handling', description: 'Proper error responses', status: 'pending', priority: 'P1', dependencies: [], assignedTo: 'aider' },
        ],
        order: 2,
        dependencies: ['phase-1'],
        estimatedDuration: '2h',
      },
      {
        name: 'Testing',
        description: 'Test the API',
        tasks: [
          { id: '', title: 'Write API tests', description: 'Create test suite', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'cursor-agent' },
          { id: '', title: 'Generate docs', description: 'API documentation', status: 'pending', priority: 'P1', dependencies: [], assignedTo: 'gemini' },
        ],
        order: 3,
        dependencies: ['phase-2'],
        estimatedDuration: '1h',
      },
    ],
    defaultConfig: {
      enableTests: true,
      enableDocs: true,
      collaborationMode: 'discussion',
      participants: ['claude-code', 'gemini', 'cursor-agent'],
    },
  },

  decompose: {
    type: 'decompose',
    name: 'Task Decomposition',
    description: 'Decompose high-level description into structured tasks with dependencies (awesome-vibe-coding pattern)',
    keywords: ['decompose', 'break down', 'split tasks', 'task list', 'subtasks', 'dependencies', 'phased', 'incremental'],
    phases: [
      {
        name: 'Decomposition',
        description: 'Analyze description and decompose into tasks with dependencies',
        tasks: [
          { id: '', title: 'Analyze project description', description: 'Parse and understand the high-level requirements', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'claude-code' },
          { id: '', title: 'Detect features and patterns', description: 'Identify auth, dashboard, e-commerce, real-time patterns', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'claude-code' },
          { id: '', title: 'Generate structured task list', description: 'Create tasks with categories, priorities, and dependencies', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'claude-code' },
        ],
        order: 1,
        dependencies: [],
        estimatedDuration: '10min',
      },
      {
        name: 'Foundation',
        description: 'Setup and data model tasks',
        tasks: [
          { id: '', title: 'Project setup', description: 'Initialize project with dependencies', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'codex' },
          { id: '', title: 'Define data models', description: 'Create TypeScript types and schemas', status: 'pending', priority: 'P0', dependencies: [], assignedTo: 'gemini' },
        ],
        order: 2,
        dependencies: ['phase-1'],
        estimatedDuration: '30min',
      },
      {
        name: 'Core Implementation',
        description: 'Build UI components, APIs, and state management',
        tasks: [
          { id: '', title: 'Build core components', description: 'Implement main UI components', status: 'pending', priority: 'P1', dependencies: [], assignedTo: 'codex' },
          { id: '', title: 'Implement APIs', description: 'Create backend endpoints', status: 'pending', priority: 'P1', dependencies: [], assignedTo: 'aider' },
          { id: '', title: 'Wire state management', description: 'Connect stores to components', status: 'pending', priority: 'P1', dependencies: [], assignedTo: 'gemini' },
        ],
        order: 3,
        dependencies: ['phase-2'],
        estimatedDuration: '2h',
      },
      {
        name: 'Quality & Deploy',
        description: 'Testing, styling polish, and deployment',
        tasks: [
          { id: '', title: 'Write tests', description: 'Unit and integration tests', status: 'pending', priority: 'P2', dependencies: [], assignedTo: 'cursor-agent' },
          { id: '', title: 'Polish styling', description: 'Responsive design and animations', status: 'pending', priority: 'P2', dependencies: [], assignedTo: 'copilot' },
          { id: '', title: 'Configure deployment', description: 'Build pipeline and hosting', status: 'pending', priority: 'P2', dependencies: [], assignedTo: 'codex' },
        ],
        order: 4,
        dependencies: ['phase-3'],
        estimatedDuration: '1h',
      },
    ],
    defaultConfig: {
      enableTests: true,
      enableDocs: false,
      collaborationMode: 'parallel',
      participants: ['claude-code', 'gemini', 'codex'],
    },
  },

  auto: {
    type: 'auto',
    name: 'Auto-Detect',
    description: 'Automatically detect the best template',
    keywords: [],
    phases: [],
    defaultConfig: {
      collaborationMode: 'discussion',
      participants: ['claude-code', 'gemini'],
    },
  },
};

// ============================================
// AutoPlanningEngine Class
// ============================================

export class AutoPlanningEngine {
  private plans: Map<string, AutoPlan> = new Map();

  /**
   * Analyze prompt to determine the best template
   */
  analyzePrompt(prompt: string): TemplateRecommendation {
    const lowercasePrompt = prompt.toLowerCase();
    const scores: { template: PlanTemplateType; score: number; reasons: string[] }[] = [];

    // Score each template based on keyword matches
    for (const [type, definition] of Object.entries(TEMPLATE_DEFINITIONS)) {
      if (type === 'auto') continue;

      let score = 0;
      const reasons: string[] = [];

      for (const keyword of definition.keywords) {
        if (lowercasePrompt.includes(keyword)) {
          score += 10;
          reasons.push(`Contains keyword: "${keyword}"`);
        }
      }

      // Boost score for exact template type mentions
      if (lowercasePrompt.includes(type)) {
        score += 20;
        reasons.push(`Exact template mention: "${type}"`);
      }

      if (score > 0) {
        scores.push({ template: type as PlanTemplateType, score, reasons });
      }
    }

    // Sort by score descending
    scores.sort((a, b) => b.score - a.score);

    // Default to feature if no matches
    if (scores.length === 0) {
      return {
        template: 'feature',
        confidence: 0.5,
        reasons: ['Default template (no specific keywords matched)'],
        alternativeTemplates: [],
      };
    }

    const best = scores[0];
    const maxPossibleScore = best.reasons.length * 10 + 20;
    const confidence = Math.min(best.score / maxPossibleScore, 1);

    return {
      template: best.template,
      confidence,
      reasons: best.reasons,
      alternativeTemplates: scores.slice(1, 4).map(s => ({
        template: s.template,
        confidence: Math.min(s.score / maxPossibleScore, 1),
      })),
    };
  }

  /**
   * Generate a complete plan from a prompt
   */
  generatePlan(
    prompt: string,
    config?: Partial<AutoPlanConfig>,
    overrideTemplate?: PlanTemplateType
  ): AutoPlan {
    // Detect template
    const recommendation = this.analyzePrompt(prompt);
    const templateType = overrideTemplate ||
      (recommendation.confidence > 0.3 ? recommendation.template : 'feature');

    const definition = TEMPLATE_DEFINITIONS[templateType];
    const planId = `plan_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    // Merge configs
    const finalConfig: AutoPlanConfig = {
      autoProgress: true,
      parallelExecution: false,
      maxParallelTasks: 3,
      collaborationMode: 'discussion',
      participants: ['claude-code', 'gemini'],
      enableTests: true,
      enableDocs: false,
      linkToKanban: true,
      ...definition.defaultConfig,
      ...config,
    };

    // Generate phases with IDs
    const phases: PlanPhase[] = definition.phases.map((phase, phaseIndex) => {
      const phaseId = `phase-${phaseIndex + 1}`;

      return {
        ...phase,
        id: phaseId,
        status: 'pending',
        tasks: phase.tasks.map((task, taskIndex) => ({
          ...task,
          id: `${phaseId}-task-${taskIndex + 1}`,
          status: 'pending',
        })),
        dependencies: phase.dependencies.map((dep, i) =>
          dep === `phase-${i + 1}` ? `phase-${phaseIndex}` : dep
        ),
      };
    });

    // Calculate totals
    const totalTasks = phases.reduce((sum, phase) => sum + phase.tasks.length, 0);

    const plan: AutoPlan = {
      id: planId,
      title: this.extractTitle(prompt),
      description: prompt,
      template: templateType,
      phases,
      metadata: {
        createdAt: Date.now(),
        updatedAt: Date.now(),
        createdBy: 'auto-planning-engine',
        workspace: 'NCO-Dashboard',
      },
      config: finalConfig,
      progress: {
        completedPhases: 0,
        totalPhases: phases.length,
        completedTasks: 0,
        totalTasks,
        percentage: 0,
      },
      artifacts: [],
      status: 'draft',
    };

    this.plans.set(planId, plan);
    return plan;
  }

  /**
   * Extract a title from the prompt
   */
  private extractTitle(prompt: string): string {
    // Try to extract first sentence or line
    const firstLine = prompt.split(/[.\n]/)[0].trim();

    // Limit length
    if (firstLine.length > 80) {
      return firstLine.substring(0, 77) + '...';
    }

    return firstLine || 'Untitled Plan';
  }

  /**
   * Get a plan by ID
   */
  getPlan(planId: string): AutoPlan | undefined {
    return this.plans.get(planId);
  }

  /**
   * Update plan status
   */
  updatePlanStatus(planId: string, status: AutoPlan['status']): void {
    const plan = this.plans.get(planId);
    if (plan) {
      plan.status = status;
      plan.metadata.updatedAt = Date.now();
    }
  }

  /**
   * Update phase status
   */
  updatePhaseStatus(planId: string, phaseId: string, status: PlanPhaseStatus): void {
    const plan = this.plans.get(planId);
    if (!plan) return;

    const phase = plan.phases.find(p => p.id === phaseId);
    if (!phase) return;

    phase.status = status;
    if (status === 'in_progress' && !phase.startedAt) {
      phase.startedAt = Date.now();
    }
    if (status === 'completed') {
      phase.completedAt = Date.now();
      if (phase.startedAt) {
        phase.actualDuration = phase.completedAt - phase.startedAt;
      }
    }

    this.recalculateProgress(plan);
  }

  /**
   * Update task status
   */
  updateTaskStatus(planId: string, taskId: string, status: PlanPhaseStatus): void {
    const plan = this.plans.get(planId);
    if (!plan) return;

    for (const phase of plan.phases) {
      const task = phase.tasks.find(t => t.id === taskId);
      if (task) {
        task.status = status;
        if (status === 'completed') {
          task.completedAt = Date.now();
        }
        break;
      }
    }

    this.recalculateProgress(plan);
  }

  /**
   * Recalculate plan progress
   */
  private recalculateProgress(plan: AutoPlan): void {
    let completedPhases = 0;
    let completedTasks = 0;

    for (const phase of plan.phases) {
      if (phase.status === 'completed') {
        completedPhases++;
      }
      for (const task of phase.tasks) {
        if (task.status === 'completed') {
          completedTasks++;
        }
      }
    }

    plan.progress = {
      completedPhases,
      totalPhases: plan.phases.length,
      completedTasks,
      totalTasks: plan.phases.reduce((sum, p) => sum + p.tasks.length, 0),
      percentage: plan.progress.totalTasks > 0
        ? Math.round((completedTasks / plan.progress.totalTasks) * 100)
        : 0,
    };

    plan.metadata.updatedAt = Date.now();

    // Auto-complete plan if all done
    if (plan.progress.percentage === 100 && plan.status === 'active') {
      plan.status = 'completed';
    }
  }

  /**
   * Add artifact to plan
   */
  addArtifact(planId: string, artifact: Omit<PlanArtifact, 'id' | 'createdAt'>): void {
    const plan = this.plans.get(planId);
    if (!plan) return;

    plan.artifacts.push({
      ...artifact,
      id: `artifact_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
      createdAt: Date.now(),
    });
  }

  /**
   * Get available templates
   */
  getTemplates(): { type: PlanTemplateType; name: string; description: string }[] {
    return Object.values(TEMPLATE_DEFINITIONS)
      .filter(d => d.type !== 'auto')
      .map(d => ({
        type: d.type,
        name: d.name,
        description: d.description,
      }));
  }

  /**
   * Get template definition
   */
  getTemplate(type: PlanTemplateType): TemplateDefinition | undefined {
    return TEMPLATE_DEFINITIONS[type];
  }

  /**
   * List all plans
   */
  listPlans(): AutoPlan[] {
    return Array.from(this.plans.values());
  }

  /**
   * Delete a plan
   */
  deletePlan(planId: string): boolean {
    return this.plans.delete(planId);
  }

  /**
   * Export plan to markdown
   */
  exportToMarkdown(planId: string): string {
    const plan = this.plans.get(planId);
    if (!plan) return '';

    let md = `# ${plan.title}\n\n`;
    md += `**Template:** ${plan.template}\n`;
    md += `**Status:** ${plan.status}\n`;
    md += `**Progress:** ${plan.progress.percentage}%\n\n`;
    md += `## Description\n${plan.description}\n\n`;
    md += `## Phases\n\n`;

    for (const phase of plan.phases) {
      const statusIcon = phase.status === 'completed' ? '✅' :
                         phase.status === 'in_progress' ? '🔄' : '⬜';
      md += `### ${statusIcon} ${phase.name}\n`;
      md += `${phase.description}\n\n`;

      for (const task of phase.tasks) {
        const taskIcon = task.status === 'completed' ? '✅' :
                         task.status === 'in_progress' ? '🔄' : '⬜';
        md += `- ${taskIcon} [${task.priority}] ${task.title}`;
        if (task.assignedTo) {
          md += ` (${task.assignedTo})`;
        }
        md += '\n';
      }
      md += '\n';
    }

    if (plan.artifacts.length > 0) {
      md += `## Artifacts\n\n`;
      for (const artifact of plan.artifacts) {
        md += `- [${artifact.type}] ${artifact.name}\n`;
      }
    }

    return md;
  }

  /**
   * Generate a plan using the task-decomposer (awesome-vibe-coding pattern).
   * Decomposes a high-level description into structured tasks with dependencies,
   * then converts them into an AutoPlan.
   */
  generateFromDecomposition(description: string, config?: Partial<AutoPlanConfig>): AutoPlan {
    const result: DecompositionResult = taskDecomposer.decompose(description);

    const planId = `plan_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const finalConfig: AutoPlanConfig = {
      autoProgress: true,
      parallelExecution: true,
      maxParallelTasks: 3,
      collaborationMode: 'parallel',
      participants: ['claude-code', 'gemini', 'codex'],
      enableTests: true,
      enableDocs: false,
      linkToKanban: true,
      ...config,
    };

    // Convert decomposition phases to AutoPlan phases
    const phases: PlanPhase[] = result.phases.map((phase, idx) => {
      const phaseTasks = phase.taskIds
        .map(id => result.tasks.find(t => t.id === id))
        .filter(Boolean)
        .map((task, taskIdx) => ({
          id: `task-${idx + 1}-${taskIdx + 1}`,
          title: task!.title,
          description: task!.description,
          status: 'pending' as PlanPhaseStatus,
          priority: task!.priority,
          dependencies: [],
          assignedTo: task!.suggestedAssignee as AIProvider | undefined,
          outputs: task!.outputs,
        }));

      return {
        id: `phase-${idx + 1}`,
        name: phase.name,
        description: `${phase.name} phase (${phaseTasks.length} tasks)`,
        status: 'pending' as PlanPhaseStatus,
        tasks: phaseTasks,
        order: idx + 1,
        dependencies: idx > 0 ? [`phase-${idx}`] : [],
      };
    });

    const totalTasks = phases.reduce((sum, p) => sum + p.tasks.length, 0);

    return {
      id: planId,
      title: `Decomposed: ${description.slice(0, 60)}${description.length > 60 ? '...' : ''}`,
      description: result.summary,
      template: 'decompose',
      phases,
      metadata: {
        createdAt: Date.now(),
        updatedAt: Date.now(),
        createdBy: 'task-decomposer',
        workspace: 'vibe',
      },
      config: finalConfig,
      progress: {
        completedPhases: 0,
        totalPhases: phases.length,
        completedTasks: 0,
        totalTasks,
        percentage: 0,
      },
      artifacts: [],
      status: 'draft',
    };
  }
}

// ============================================
// File Plan Generation (bolt.diy pattern)
// ============================================

export interface FilePlan {
  intent: string;
  websiteType: string;
  totalFiles: number;
  files: PlannedFile[];
  estimatedSections: number;
}

export interface PlannedFile {
  path: string;
  order: number;
  description: string;
  template: string;
}

/**
 * Generate a structured file plan for a new project.
 * bolt.diy pattern: plan -> create files in order -> start dev server
 */
export function generateFilePlan(intent: string, websiteType: string): FilePlan {
  const sections = detectRequiredSections(intent);

  const files: PlannedFile[] = [
    { path: 'package.json', order: 1, description: 'Dependencies', template: 'react-vite' },
    { path: 'vite.config.js', order: 2, description: 'Vite configuration', template: 'vite-react' },
    { path: 'tailwind.config.js', order: 3, description: 'Tailwind configuration', template: 'tailwind' },
    { path: 'postcss.config.js', order: 4, description: 'PostCSS configuration', template: 'postcss' },
    { path: 'index.html', order: 5, description: 'HTML entry point', template: 'html' },
    { path: 'src/main.jsx', order: 6, description: 'React entry point', template: 'react-main' },
    { path: 'src/index.css', order: 7, description: 'Global styles + Tailwind', template: 'tailwind-css' },
    { path: 'src/App.jsx', order: 8, description: 'Main App component with routing', template: 'app' },
    ...sections.map((section, i) => ({
      path: `src/components/${section.componentName}.jsx`,
      order: 9 + i,
      description: section.description,
      template: 'component',
    })),
  ];

  return {
    intent,
    websiteType,
    totalFiles: files.length,
    files,
    estimatedSections: sections.length,
  };
}

function detectRequiredSections(intent: string): Array<{ componentName: string; description: string }> {
  const lower = intent.toLowerCase();
  const sections: Array<{ componentName: string; description: string }> = [];

  // Always include
  sections.push({ componentName: 'Navbar', description: 'Responsive navigation bar' });
  sections.push({ componentName: 'Hero', description: 'Hero section with CTA' });

  // Conditional sections
  if (/feature|기능|특징/.test(lower)) sections.push({ componentName: 'Features', description: 'Feature cards grid' });
  if (/service|서비스/.test(lower)) sections.push({ componentName: 'Services', description: 'Services section' });
  if (/price|가격|pricing/.test(lower)) sections.push({ componentName: 'Pricing', description: 'Pricing cards' });
  if (/testimonial|후기|리뷰|review/.test(lower)) sections.push({ componentName: 'Testimonials', description: 'Customer testimonials' });
  if (/contact|연락|문의/.test(lower)) sections.push({ componentName: 'Contact', description: 'Contact form' });
  if (/faq|질문/.test(lower)) sections.push({ componentName: 'FAQ', description: 'FAQ accordion' });
  if (/gallery|갤러리|portfolio|포트폴리오/.test(lower)) sections.push({ componentName: 'Gallery', description: 'Image gallery' });
  if (/about|소개/.test(lower)) sections.push({ componentName: 'About', description: 'About section' });
  if (/stat|통계|숫자/.test(lower)) sections.push({ componentName: 'Stats', description: 'Statistics counters' });

  // Always include footer
  sections.push({ componentName: 'Footer', description: 'Multi-column footer' });

  // If no specific sections detected, add defaults
  if (sections.length <= 3) {
    sections.splice(2, 0,
      { componentName: 'Features', description: 'Feature cards grid' },
      { componentName: 'CTA', description: 'Call to action section' }
    );
  }

  return sections;
}

// ============================================
// Singleton Instance
// ============================================

export const autoPlanningEngine = new AutoPlanningEngine();

export default autoPlanningEngine;
