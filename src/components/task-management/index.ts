/**
 * Task Management Components
 *
 * Consolidated task management module for NCO Dashboard
 * Previously split across: task-master, taskmaster, taskmaster-v2, tasks
 */

// Core
export { TaskDetailModal } from './core/TaskDetailModal';
export { TaskDetailModalV2 } from './core/TaskDetailModalV2';

// Dashboards
export { TaskMasterDashboard } from './dashboards/TaskMasterDashboard';
export { default as TaskMasterStats } from './dashboards/TaskMasterStats';
export { default as AIDistributionChart } from './dashboards/AIDistributionChart';

// Components
export { default as TaskCard } from './components/TaskCard';
export { SubtaskList } from './components/SubtaskList';
export { SubtaskProgressBar } from './components/SubtaskProgressBar';
export { TagSelector } from './components/TagSelector';
export { ExpandTaskButton } from './components/ExpandTaskButton';
export { default as TaskHierarchyView } from './components/TaskHierarchyView';
export { TaskProgressTimeline } from './components/TaskProgressTimeline';
export type { TimelineEvent } from './components/TaskProgressTimeline';
export { TaskMasterProjectList } from './components/TaskMasterProjectList';
export { default as AutoDelegationSettings } from './components/AutoDelegationSettings';
export { default as IssueLogPanel } from './components/IssueLogPanel';
export { default as TaskMasterDocViewer } from './components/TaskMasterDocViewer';

// Modals
export { CreateTaskModal } from './modals/CreateTaskModal';
export { CreateProjectModal } from './modals/CreateProjectModal';

// Utilities
export { StuckTaskCleanup } from './utilities/StuckTaskCleanup';
export { TaskMonitor } from './utilities/TaskMonitor';
export { default as ReportGenerator } from './utilities/ReportGenerator';
