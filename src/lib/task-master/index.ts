/**
 * Task Master Module
 * Exports all task master related functionality
 */

// Agent Personas
export {
  AGENT_PERSONAS,
  getAgentById,
  getAgentsByCategory,
  getAgentsByCapability,
  getAgentsByPrimaryAI,
  findBestAgentForTask,
  type AgentPersona,
  type AgentCategory,
} from './agent-personas';

// Task Decomposition
export {
  decomposeTask,
  findMatchingRule,
  getExecutableSubtasks,
  updateSubtaskStatus,
  getTaskProgress,
  getDecompositionRules,
  type TaskStatus,
  type SubtaskStatus,
  type SubtaskTemplate,
  type DecompositionRule,
  type Subtask,
  type MasterTask,
} from './task-decomposition';

// Task Master Engine (NEW)
export * from './types';
export { ALL_TASKS, TASKS_BY_CATEGORY, getTaskById, getTasksByCategory } from './task-definitions';
export { TaskMasterEngine, taskMaster } from './task-master-engine';
