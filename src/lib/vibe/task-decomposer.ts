/**
 * Task Decomposer (awesome-vibe-coding pattern)
 *
 * Decomposes high-level descriptions into structured task lists
 * with dependencies, priorities, and estimated complexity.
 * Integrates with auto-planning as a new plan template type.
 */

// ============================================================================
// Types
// ============================================================================

export interface DecomposedTask {
  id: string;
  title: string;
  description: string;
  category: TaskCategory;
  priority: 'P0' | 'P1' | 'P2';
  complexity: 1 | 2 | 3 | 4 | 5;
  dependencies: string[];
  outputs: string[];
  suggestedAssignee?: string;
}

export type TaskCategory =
  | 'setup'
  | 'data-model'
  | 'ui-component'
  | 'api'
  | 'state-management'
  | 'integration'
  | 'testing'
  | 'styling'
  | 'deployment'
  | 'documentation';

export interface DecompositionResult {
  tasks: DecomposedTask[];
  summary: string;
  totalComplexity: number;
  suggestedOrder: string[];
  phases: Array<{ name: string; taskIds: string[] }>;
}

// ============================================================================
// Task Templates
// ============================================================================

interface TaskTemplate {
  category: TaskCategory;
  titlePattern: string;
  descriptionPattern: string;
  defaultPriority: DecomposedTask['priority'];
  defaultComplexity: DecomposedTask['complexity'];
}

const COMMON_TEMPLATES: TaskTemplate[] = [
  {
    category: 'setup',
    titlePattern: 'Project setup and configuration',
    descriptionPattern: 'Initialize project structure, install dependencies, configure build tools',
    defaultPriority: 'P0',
    defaultComplexity: 2,
  },
  {
    category: 'data-model',
    titlePattern: 'Define data models and types',
    descriptionPattern: 'Create TypeScript interfaces, database schemas, and API types',
    defaultPriority: 'P0',
    defaultComplexity: 3,
  },
  {
    category: 'ui-component',
    titlePattern: 'Build UI components',
    descriptionPattern: 'Create React components with Tailwind CSS styling',
    defaultPriority: 'P1',
    defaultComplexity: 3,
  },
  {
    category: 'api',
    titlePattern: 'Implement API endpoints',
    descriptionPattern: 'Create REST/GraphQL endpoints with request validation',
    defaultPriority: 'P1',
    defaultComplexity: 4,
  },
  {
    category: 'state-management',
    titlePattern: 'Set up state management',
    descriptionPattern: 'Configure Zustand stores or React context for application state',
    defaultPriority: 'P1',
    defaultComplexity: 3,
  },
  {
    category: 'integration',
    titlePattern: 'Connect frontend to backend',
    descriptionPattern: 'Wire UI components to API endpoints with error handling',
    defaultPriority: 'P1',
    defaultComplexity: 3,
  },
  {
    category: 'testing',
    titlePattern: 'Write tests',
    descriptionPattern: 'Unit tests, integration tests, and E2E tests',
    defaultPriority: 'P2',
    defaultComplexity: 3,
  },
  {
    category: 'styling',
    titlePattern: 'Polish styling and UX',
    descriptionPattern: 'Responsive design, animations, and visual refinements',
    defaultPriority: 'P2',
    defaultComplexity: 2,
  },
  {
    category: 'deployment',
    titlePattern: 'Configure deployment',
    descriptionPattern: 'Set up CI/CD, environment variables, and hosting',
    defaultPriority: 'P2',
    defaultComplexity: 2,
  },
];

// ============================================================================
// Pattern Detectors
// ============================================================================

interface FeatureDetector {
  pattern: RegExp;
  categories: TaskCategory[];
  extraTasks: Array<{
    title: string;
    category: TaskCategory;
    priority: DecomposedTask['priority'];
    complexity: DecomposedTask['complexity'];
  }>;
}

const FEATURE_DETECTORS: FeatureDetector[] = [
  {
    pattern: /(?:login|auth|sign[\s-]?(?:in|up)|register|oauth)/i,
    categories: ['api', 'ui-component', 'state-management'],
    extraTasks: [
      { title: 'Implement authentication flow', category: 'api', priority: 'P0', complexity: 4 },
      { title: 'Create login/signup forms', category: 'ui-component', priority: 'P0', complexity: 3 },
      { title: 'Set up auth state management', category: 'state-management', priority: 'P0', complexity: 3 },
    ],
  },
  {
    pattern: /(?:dashboard|admin[\s-]?panel|analytics)/i,
    categories: ['ui-component', 'data-model'],
    extraTasks: [
      { title: 'Build dashboard layout with sidebar', category: 'ui-component', priority: 'P1', complexity: 4 },
      { title: 'Create chart/graph components', category: 'ui-component', priority: 'P1', complexity: 3 },
      { title: 'Define dashboard data models', category: 'data-model', priority: 'P0', complexity: 2 },
    ],
  },
  {
    pattern: /(?:e-?commerce|shop|cart|checkout|payment)/i,
    categories: ['api', 'ui-component', 'state-management'],
    extraTasks: [
      { title: 'Create product listing components', category: 'ui-component', priority: 'P0', complexity: 3 },
      { title: 'Implement shopping cart', category: 'state-management', priority: 'P0', complexity: 4 },
      { title: 'Build checkout flow', category: 'ui-component', priority: 'P1', complexity: 5 },
      { title: 'Integrate payment provider', category: 'integration', priority: 'P1', complexity: 4 },
    ],
  },
  {
    pattern: /(?:form|survey|wizard|multi[\s-]?step)/i,
    categories: ['ui-component', 'state-management'],
    extraTasks: [
      { title: 'Build form components with validation', category: 'ui-component', priority: 'P1', complexity: 3 },
      { title: 'Implement form state and submission', category: 'state-management', priority: 'P1', complexity: 3 },
    ],
  },
  {
    pattern: /(?:real[\s-]?time|websocket|live|streaming|chat)/i,
    categories: ['api', 'integration'],
    extraTasks: [
      { title: 'Set up WebSocket connection', category: 'api', priority: 'P1', complexity: 4 },
      { title: 'Build real-time UI components', category: 'ui-component', priority: 'P1', complexity: 3 },
    ],
  },
  {
    pattern: /(?:responsive|mobile|tablet)/i,
    categories: ['styling'],
    extraTasks: [
      { title: 'Implement responsive breakpoints', category: 'styling', priority: 'P1', complexity: 3 },
    ],
  },
  {
    pattern: /(?:animation|motion|transition|gsap|framer)/i,
    categories: ['styling'],
    extraTasks: [
      { title: 'Add animations and transitions', category: 'styling', priority: 'P2', complexity: 3 },
    ],
  },
];

// ============================================================================
// Task Decomposer
// ============================================================================

export class TaskDecomposer {
  private idCounter = 0;

  private nextId(): string {
    return `task-${++this.idCounter}`;
  }

  /**
   * Decompose a high-level description into structured tasks
   */
  decompose(description: string): DecompositionResult {
    this.idCounter = 0;
    const tasks: DecomposedTask[] = [];

    // Always start with setup
    const setupId = this.nextId();
    tasks.push({
      id: setupId,
      title: 'Project setup and configuration',
      description: 'Initialize project, install dependencies, configure TypeScript and Tailwind',
      category: 'setup',
      priority: 'P0',
      complexity: 2,
      dependencies: [],
      outputs: ['package.json', 'tsconfig.json', 'tailwind.config.ts'],
    });

    // Detect features from description
    const detectedCategories = new Set<TaskCategory>();
    for (const detector of FEATURE_DETECTORS) {
      if (detector.pattern.test(description)) {
        for (const extra of detector.extraTasks) {
          const taskId = this.nextId();
          tasks.push({
            id: taskId,
            title: extra.title,
            description: `${extra.title} for the project`,
            category: extra.category,
            priority: extra.priority,
            complexity: extra.complexity,
            dependencies: extra.category === 'setup' ? [] : [setupId],
            outputs: [],
          });
          detectedCategories.add(extra.category);
        }
      }
    }

    // Add common tasks for categories not yet covered
    const alwaysNeeded: TaskCategory[] = ['data-model', 'ui-component', 'styling'];
    for (const cat of alwaysNeeded) {
      if (!detectedCategories.has(cat)) {
        const template = COMMON_TEMPLATES.find(t => t.category === cat);
        if (template) {
          tasks.push({
            id: this.nextId(),
            title: template.titlePattern,
            description: template.descriptionPattern,
            category: template.category,
            priority: template.defaultPriority,
            complexity: template.defaultComplexity,
            dependencies: [setupId],
            outputs: [],
          });
        }
      }
    }

    // Add testing and deployment as final tasks
    const allNonSetupIds = tasks.filter(t => t.category !== 'setup' && t.category !== 'testing' && t.category !== 'deployment').map(t => t.id);

    tasks.push({
      id: this.nextId(),
      title: 'Write tests',
      description: 'Unit and integration tests for all components',
      category: 'testing',
      priority: 'P2',
      complexity: 3,
      dependencies: allNonSetupIds.slice(0, 3), // Depend on first few tasks
      outputs: ['__tests__/'],
    });

    tasks.push({
      id: this.nextId(),
      title: 'Configure deployment',
      description: 'Set up build pipeline and deployment configuration',
      category: 'deployment',
      priority: 'P2',
      complexity: 2,
      dependencies: allNonSetupIds.slice(0, 3),
      outputs: ['Dockerfile', '.github/workflows/'],
    });

    // Resolve dependencies for ordering
    const suggestedOrder = this.topologicalSort(tasks);

    // Group into phases
    const phases = this.groupIntoPhases(tasks);

    // Calculate total complexity
    const totalComplexity = tasks.reduce((sum, t) => sum + t.complexity, 0);

    return {
      tasks,
      summary: `Decomposed into ${tasks.length} tasks across ${phases.length} phases (total complexity: ${totalComplexity})`,
      totalComplexity,
      suggestedOrder,
      phases,
    };
  }

  /**
   * Topological sort for dependency ordering
   */
  private topologicalSort(tasks: DecomposedTask[]): string[] {
    const visited = new Set<string>();
    const result: string[] = [];
    const taskMap = new Map(tasks.map(t => [t.id, t]));

    const visit = (id: string) => {
      if (visited.has(id)) return;
      visited.add(id);
      const task = taskMap.get(id);
      if (task) {
        for (const dep of task.dependencies) {
          visit(dep);
        }
      }
      result.push(id);
    };

    for (const task of tasks) {
      visit(task.id);
    }

    return result;
  }

  /**
   * Group tasks into execution phases
   */
  private groupIntoPhases(tasks: DecomposedTask[]): Array<{ name: string; taskIds: string[] }> {
    const phases: Array<{ name: string; taskIds: string[] }> = [
      { name: 'Foundation', taskIds: [] },
      { name: 'Core Features', taskIds: [] },
      { name: 'Integration & Polish', taskIds: [] },
      { name: 'Quality & Deploy', taskIds: [] },
    ];

    for (const task of tasks) {
      if (task.category === 'setup' || task.category === 'data-model') {
        phases[0].taskIds.push(task.id);
      } else if (task.category === 'ui-component' || task.category === 'api' || task.category === 'state-management') {
        phases[1].taskIds.push(task.id);
      } else if (task.category === 'integration' || task.category === 'styling') {
        phases[2].taskIds.push(task.id);
      } else {
        phases[3].taskIds.push(task.id);
      }
    }

    // Filter out empty phases
    return phases.filter(p => p.taskIds.length > 0);
  }
}

// ============================================================================
// Singleton
// ============================================================================

export const taskDecomposer = new TaskDecomposer();
export default taskDecomposer;
