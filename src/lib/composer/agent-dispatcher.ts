/**
import { Check, Filter, Send } from 'lucide-react';

 * Agent Dispatcher
 *
 * Dispatches file generation tasks to AI agents with load balancing,
 * availability tracking, and result aggregation.
 *
 * Part of the Composer Orchestrator (AG-06) - TASK-P4-002
 */

import type { AIName } from '@/types/app';
import type { Result } from '../types/result';
import { Result as R } from '../types/result';
import type { FilePlan, FilePlanItem, ExecutionPhase } from './file-planner';
import type { GeneratedFile } from './workflow';

/**
 * Agent status
 */
export type AgentStatus = 'available' | 'busy' | 'error' | 'offline';

/**
 * Agent info
 */
export interface AgentInfo {
  name: AIName;
  status: AgentStatus;
  currentTask?: string;
  queueLength: number;
  completedTasks: number;
  failedTasks: number;
  averageResponseTime: number; // milliseconds
  lastActivity: number;
  capabilities: AgentCapability[];
  maxConcurrentTasks: number;
  priority: number; // 1-10, higher = preferred
}

/**
 * Agent capabilities
 */
export type AgentCapability =
  | 'typescript'
  | 'javascript'
  | 'react'
  | 'python'
  | 'rust'
  | 'go'
  | 'documentation'
  | 'testing'
  | 'refactoring'
  | 'architecture';

/**
 * Dispatch task
 */
export interface DispatchTask {
  id: string;
  planItem: FilePlanItem;
  assignedAgent?: AIName;
  status: 'pending' | 'assigned' | 'in-progress' | 'completed' | 'failed' | 'retrying';
  priority: number;
  attempts: number;
  maxAttempts: number;
  createdAt: number;
  assignedAt?: number;
  completedAt?: number;
  result?: GeneratedFile;
  error?: Error;
}

/**
 * Dispatch strategy
 */
export type DispatchStrategy =
  | 'round-robin'      // Distribute evenly
  | 'least-loaded'     // Send to agent with smallest queue
  | 'fastest-response' // Send to fastest agent
  | 'capability-match' // Match task to agent capabilities
  | 'priority-based';  // Use agent priority

/**
 * Dispatch options
 */
export interface DispatchOptions {
  strategy: DispatchStrategy;
  maxConcurrentTasks: number;
  enableLoadBalancing: boolean;
  enableRetry: boolean;
  maxRetries: number;
  timeoutSeconds: number;
  preferredAgents?: AIName[];
}

/**
 * Dispatch result
 */
export interface DispatchResult {
  totalTasks: number;
  completedTasks: number;
  failedTasks: number;
  duration: number; // milliseconds
  tasks: DispatchTask[];
  agentStats: Map<AIName, AgentStats>;
}

/**
 * Agent statistics
 */
export interface AgentStats {
  agent: AIName;
  tasksAssigned: number;
  tasksCompleted: number;
  tasksFailed: number;
  averageTime: number;
  totalTime: number;
}

/**
 * Agent Dispatcher Class
 */
export class AgentDispatcher {
  private agents: Map<AIName, AgentInfo> = new Map();
  private tasks: Map<string, DispatchTask> = new Map();
  private options: DispatchOptions;
  private roundRobinIndex = 0;

  constructor(options: Partial<DispatchOptions> = {}) {
    this.options = {
      strategy: options.strategy || 'capability-match',
      maxConcurrentTasks: options.maxConcurrentTasks || 5,
      enableLoadBalancing: options.enableLoadBalancing ?? true,
      enableRetry: options.enableRetry ?? true,
      maxRetries: options.maxRetries || 3,
      timeoutSeconds: options.timeoutSeconds || 300, // 5 minutes
      preferredAgents: options.preferredAgents || ['claude-code', 'cursor-agent', 'gemini'],
    };

    this.initializeAgents();
  }

  /**
   * Initialize available agents
   */
  private initializeAgents(): void {
    const agentConfigs: Array<{
      name: AIName;
      capabilities: AgentCapability[];
      priority: number;
      maxConcurrentTasks: number;
    }> = [
      {
        name: 'claude-code',
        capabilities: ['typescript', 'javascript', 'react', 'python', 'documentation', 'testing', 'refactoring', 'architecture'],
        priority: 10,
        maxConcurrentTasks: 3,
      },
      {
        name: 'cursor-agent',
        capabilities: ['typescript', 'javascript', 'react', 'refactoring', 'testing'],
        priority: 8,
        maxConcurrentTasks: 3,
      },
      {
        name: 'gemini',
        capabilities: ['typescript', 'javascript', 'python', 'documentation'],
        priority: 7,
        maxConcurrentTasks: 5,
      },
      {
        name: 'codex',
        capabilities: ['typescript', 'javascript', 'python', 'react'],
        priority: 6,
        maxConcurrentTasks: 3,
      },
      {
        name: 'copilot',
        capabilities: ['typescript', 'javascript', 'react'],
        priority: 5,
        maxConcurrentTasks: 2,
      },
    ];

    for (const config of agentConfigs) {
      this.agents.set(config.name, {
        name: config.name,
        status: 'available',
        queueLength: 0,
        completedTasks: 0,
        failedTasks: 0,
        averageResponseTime: 0,
        lastActivity: Date.now(),
        capabilities: config.capabilities,
        maxConcurrentTasks: config.maxConcurrentTasks,
        priority: config.priority,
      });
    }
  }

  /**
   * Dispatch tasks from a file plan
   */
  public async dispatch(filePlan: FilePlan): Promise<Result<DispatchResult, Error>> {
    try {
      const startTime = Date.now();

      // Create tasks from plan items
      const tasks = this.createTasksFromPlan(filePlan);

      // Execute tasks by phase
      if (filePlan.executionStrategy === 'phased') {
        await this.executePhased(filePlan.phases);
      } else if (filePlan.executionStrategy === 'parallel') {
        await this.executeParallel(tasks);
      } else {
        await this.executeSequential(tasks);
      }

      const endTime = Date.now();

      // Collect results
      const result = this.collectResults(tasks, startTime, endTime);

      return R.ok(result);
    } catch (error) {
      return R.err(error instanceof Error ? error : new Error('Dispatch failed'));
    }
  }

  /**
   * Create dispatch tasks from file plan
   */
  private createTasksFromPlan(filePlan: FilePlan): DispatchTask[] {
    const tasks: DispatchTask[] = [];

    for (const planItem of filePlan.files) {
      const task: DispatchTask = {
        id: planItem.id,
        planItem,
        status: 'pending',
        priority: planItem.priority,
        attempts: 0,
        maxAttempts: this.options.maxRetries,
        createdAt: Date.now(),
      };

      tasks.push(task);
      this.tasks.set(task.id, task);
    }

    return tasks;
  }

  /**
   * Execute tasks in phases
   */
  private async executePhased(phases: ExecutionPhase[]): Promise<void> {
    for (const phase of phases) {
      const phaseTasks = phase.files.map(f => this.tasks.get(f.id)!);

      if (phase.parallelizable) {
        await this.executeParallel(phaseTasks);
      } else {
        await this.executeSequential(phaseTasks);
      }

      // Check if any tasks failed
      const failedTasks = phaseTasks.filter(t => t.status === 'failed');
      if (failedTasks.length > 0) {
        throw new Error(`Phase ${phase.phase} failed: ${failedTasks.length} tasks failed`);
      }
    }
  }

  /**
   * Execute tasks in parallel
   */
  private async executeParallel(tasks: DispatchTask[]): Promise<void> {
    const concurrentLimit = this.options.maxConcurrentTasks;
    const batches: DispatchTask[][] = [];

    // Create batches
    for (let i = 0; i < tasks.length; i += concurrentLimit) {
      batches.push(tasks.slice(i, i + concurrentLimit));
    }

    // Execute batches
    for (const batch of batches) {
      await Promise.all(batch.map(task => this.executeTask(task)));
    }
  }

  /**
   * Execute tasks sequentially
   */
  private async executeSequential(tasks: DispatchTask[]): Promise<void> {
    for (const task of tasks) {
      await this.executeTask(task);
    }
  }

  /**
   * Execute a single task
   */
  private async executeTask(task: DispatchTask): Promise<void> {
    try {
      task.attempts++;
      task.status = 'assigned';

      // Select agent
      const agent = this.selectAgent(task);
      if (!agent) {
        throw new Error('No available agents');
      }

      task.assignedAgent = agent.name;
      task.assignedAt = Date.now();
      task.status = 'in-progress';

      // Update agent status
      agent.status = 'busy';
      agent.currentTask = task.id;
      agent.queueLength++;

      // Simulate task execution
      const result = await this.executeOnAgent(agent, task);

      // Update task
      task.result = result;
      task.status = 'completed';
      task.completedAt = Date.now();

      // Update agent stats
      agent.status = 'available';
      agent.currentTask = undefined;
      agent.queueLength--;
      agent.completedTasks++;
      agent.lastActivity = Date.now();

      const responseTime = task.completedAt - task.assignedAt!;
      agent.averageResponseTime = this.calculateNewAverage(
        agent.averageResponseTime,
        responseTime,
        agent.completedTasks
      );
    } catch (error) {
      task.error = error as Error;
      task.status = 'failed';

      if (task.assignedAgent) {
        const agent = this.agents.get(task.assignedAgent);
        if (agent) {
          agent.status = 'available';
          agent.currentTask = undefined;
          agent.queueLength--;
          agent.failedTasks++;
        }
      }

      // Retry if enabled
      if (this.options.enableRetry && task.attempts < task.maxAttempts) {
        task.status = 'retrying';
        await this.executeTask(task);
      }
    }
  }

  /**
   * Select the best agent for a task
   */
  private selectAgent(task: DispatchTask): AgentInfo | null {
    const availableAgents = Array.from(this.agents.values()).filter(
      a => a.status === 'available' && a.queueLength < a.maxConcurrentTasks
    );

    if (availableAgents.length === 0) {
      return null;
    }

    switch (this.options.strategy) {
      case 'round-robin':
        return this.selectRoundRobin(availableAgents);

      case 'least-loaded':
        return this.selectLeastLoaded(availableAgents);

      case 'fastest-response':
        return this.selectFastestResponse(availableAgents);

      case 'capability-match':
        return this.selectByCapability(availableAgents, task);

      case 'priority-based':
        return this.selectByPriority(availableAgents);

      default:
        return availableAgents[0];
    }
  }

  /**
   * Round-robin agent selection
   */
  private selectRoundRobin(agents: AgentInfo[]): AgentInfo {
    const agent = agents[this.roundRobinIndex % agents.length];
    this.roundRobinIndex++;
    return agent;
  }

  /**
   * Select least loaded agent
   */
  private selectLeastLoaded(agents: AgentInfo[]): AgentInfo {
    return agents.reduce((least, current) =>
      current.queueLength < least.queueLength ? current : least
    );
  }

  /**
   * Select fastest responding agent
   */
  private selectFastestResponse(agents: AgentInfo[]): AgentInfo {
    return agents.reduce((fastest, current) =>
      current.averageResponseTime < fastest.averageResponseTime ? current : fastest
    );
  }

  /**
   * Select agent by capability match
   */
  private selectByCapability(agents: AgentInfo[], task: DispatchTask): AgentInfo {
    const requiredCapability = this.inferRequiredCapability(task.planItem);

    // Filter agents with required capability
    const capableAgents = agents.filter(a =>
      a.capabilities.includes(requiredCapability)
    );

    if (capableAgents.length === 0) {
      // Fall back to priority-based
      return this.selectByPriority(agents);
    }

    // Among capable agents, select by priority
    return this.selectByPriority(capableAgents);
  }

  /**
   * Select agent by priority
   */
  private selectByPriority(agents: AgentInfo[]): AgentInfo {
    return agents.reduce((highest, current) =>
      current.priority > highest.priority ? current : highest
    );
  }

  /**
   * Infer required capability from plan item
   */
  private inferRequiredCapability(planItem: FilePlanItem): AgentCapability {
    const fileType = planItem.metadata.fileType;

    const capabilityMap: Record<string, AgentCapability> = {
      'typescript': 'typescript',
      'typescript-react': 'react',
      'javascript': 'javascript',
      'javascript-react': 'react',
      'python': 'python',
      'rust': 'rust',
      'go': 'go',
      'documentation': 'documentation',
    };

    return capabilityMap[fileType] || 'typescript';
  }

  /**
   * Execute task on agent (simulated)
   */
  private async executeOnAgent(agent: AgentInfo, task: DispatchTask): Promise<GeneratedFile> {
    // Simulate API call to agent
    await this.sleep(Math.random() * 2000 + 1000); // 1-3 seconds

    // Generate mock result
    const result: GeneratedFile = {
      planItemId: task.planItem.id,
      filePath: task.planItem.filePath,
      content: `// Generated by ${agent.name}\n// TODO: Implement ${task.planItem.filePath}`,
      generatedBy: agent.name,
      generatedAt: Date.now(),
      metadata: {
        linesOfCode: task.planItem.estimatedLines,
        complexity: task.planItem.complexity,
        imports: task.planItem.metadata.requiresImports || [],
        exports: task.planItem.metadata.exports || [],
      },
    };

    return result;
  }

  /**
   * Sleep utility
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Calculate new average
   */
  private calculateNewAverage(oldAverage: number, newValue: number, count: number): number {
    return ((oldAverage * (count - 1)) + newValue) / count;
  }

  /**
   * Collect results from tasks
   */
  private collectResults(tasks: DispatchTask[], startTime: number, endTime: number): DispatchResult {
    const completedTasks = tasks.filter(t => t.status === 'completed');
    const failedTasks = tasks.filter(t => t.status === 'failed');

    // Calculate agent stats
    const agentStats = new Map<AIName, AgentStats>();

    for (const agent of this.agents.values()) {
      const assignedTasks = tasks.filter(t => t.assignedAgent === agent.name);
      const completed = assignedTasks.filter(t => t.status === 'completed');
      const failed = assignedTasks.filter(t => t.status === 'failed');

      const totalTime = completed.reduce((sum, t) => {
        if (t.completedAt && t.assignedAt) {
          return sum + (t.completedAt - t.assignedAt);
        }
        return sum;
      }, 0);

      agentStats.set(agent.name, {
        agent: agent.name,
        tasksAssigned: assignedTasks.length,
        tasksCompleted: completed.length,
        tasksFailed: failed.length,
        averageTime: completed.length > 0 ? totalTime / completed.length : 0,
        totalTime,
      });
    }

    return {
      totalTasks: tasks.length,
      completedTasks: completedTasks.length,
      failedTasks: failedTasks.length,
      duration: endTime - startTime,
      tasks,
      agentStats,
    };
  }

  /**
   * Get agent info
   */
  public getAgent(name: AIName): AgentInfo | undefined {
    return this.agents.get(name);
  }

  /**
   * Get all agents
   */
  public getAllAgents(): AgentInfo[] {
    return Array.from(this.agents.values());
  }

  /**
   * Get task by ID
   */
  public getTask(id: string): DispatchTask | undefined {
    return this.tasks.get(id);
  }

  /**
   * Get all tasks
   */
  public getAllTasks(): DispatchTask[] {
    return Array.from(this.tasks.values());
  }

  /**
   * Update agent status manually
   */
  public updateAgentStatus(name: AIName, status: AgentStatus): void {
    const agent = this.agents.get(name);
    if (agent) {
      agent.status = status;
      agent.lastActivity = Date.now();
    }
  }

  /**
   * Reset dispatcher state
   */
  public reset(): void {
    this.tasks.clear();
    this.roundRobinIndex = 0;

    for (const agent of this.agents.values()) {
      agent.status = 'available';
      agent.currentTask = undefined;
      agent.queueLength = 0;
      agent.completedTasks = 0;
      agent.failedTasks = 0;
      agent.averageResponseTime = 0;
      agent.lastActivity = Date.now();
    }
  }
}

/**
 * Convenience function to dispatch tasks
 */
export async function dispatchTasks(
  filePlan: FilePlan,
  options?: Partial<DispatchOptions>
): Promise<Result<DispatchResult, Error>> {
  const dispatcher = new AgentDispatcher(options);
  return dispatcher.dispatch(filePlan);
}
