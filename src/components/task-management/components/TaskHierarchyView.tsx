import React from 'react';
import TaskCard from './TaskCard';

interface Task {
  id: string;
  title: string;
  description: string;
  status: 'pending' | 'in-progress' | 'delegated' | 'done' | 'blocked';
  assignedAI: string;
  priority: string;
  createdAt: number;
  updatedAt: number;
  parentTaskId?: string;
  subtasks?: string[];
  ipc_task_id?: string;  // NEW
  delegationHistory?: Array<{
    from: string;
    to: string;
    reason: string;
    timestamp: number;
  }>;
  children?: Task[];
}

interface TaskHierarchyViewProps {
  tasks: Task[];
  onDelegate?: (taskId: string, targetAI: string, reason: string) => void;
  onStatusChange?: (taskId: string, newStatus: string, note: string) => void;
  onSendToAI?: (taskId: string, aiName: string) => Promise<void>;  // NEW
  onCheckIPCStatus?: (taskId: string) => Promise<void>;  // NEW
  onCopyIPCResult?: (taskId: string) => Promise<void>;  // NEW
  onClick?: (task: Task) => void;
}

const TaskHierarchyView: React.FC<TaskHierarchyViewProps> = ({
  tasks,
  onDelegate,
  onStatusChange,
  onSendToAI,
  onCheckIPCStatus,
  onCopyIPCResult,
  onClick
}) => {
  const renderTask = (task: Task, depth: number = 0): React.ReactNode => {
    return (
      <div key={task.id} className="mb-3">
        <TaskCard
          task={task}
          onDelegate={onDelegate}
          onStatusChange={onStatusChange}
          onSendToAI={onSendToAI}
          onCheckIPCStatus={onCheckIPCStatus}
          onCopyIPCResult={onCopyIPCResult}
          onClick={() => onClick?.(task)}
          depth={depth}
        />
        {task.children && task.children.length > 0 && (
          <div className="mt-2">
            {task.children.map(child => renderTask(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  if (!tasks || tasks.length === 0) {
    return (
      <div className="bg-card rounded-lg border dark:border-border p-12 text-center">
        <p className="text-muted-foreground">No tasks available</p>
      </div>
    );
  }

  return (
    <div className="space-y-1">
      {tasks.map(task => renderTask(task, 0))}
    </div>
  );
};

export default TaskHierarchyView;
