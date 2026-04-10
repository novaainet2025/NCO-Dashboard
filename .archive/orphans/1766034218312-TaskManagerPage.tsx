import React from 'react';
import { TaskTable } from '../components/dashboard/TaskTable';
import { FiltersPanel } from '../components/dashboard/FiltersPanel';
import { StatsCards } from '../components/dashboard/StatsCards';
import type { Task } from '../types/api';

export const TaskManagerPage: React.FC = () => {
  const handleTaskClick = (task: Task) => {
    // Task click will open the TaskDetailsModal via App.tsx
    console.log('Task clicked:', task.id);
  };
  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-3xl font-bold tracking-tight dark:text-foreground">Task Manager</h2>
        <p className="text-muted-foreground mt-1">
          View and manage all NCO task records across workspaces
        </p>
      </div>

      {/* Stats Cards */}
      <StatsCards />

      {/* Filters Panel */}
      <FiltersPanel />

      {/* Task Table */}
      <div className="bg-card rounded-lg border dark:border-border p-6">
        <div className="mb-4">
          <h3 className="text-xl font-semibold dark:text-foreground">Task Records</h3>
          <p className="text-sm text-muted-foreground">
            Complete history of all tasks with filtering, sorting, and management capabilities
          </p>
        </div>
        <TaskTable onTaskClick={handleTaskClick} />
      </div>
    </div>
  );
};

export default TaskManagerPage;
