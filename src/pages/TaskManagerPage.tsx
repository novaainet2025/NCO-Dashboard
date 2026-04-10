import React from 'react';
import { TaskTable } from '../components/dashboard/TaskTable';
import { FiltersPanel } from '../components/dashboard/FiltersPanel';
import { StatsCards } from '../components/dashboard/StatsCards';
import { useTranslation } from '@/lib/i18n';
import type { Task } from '../types/api';

export const TaskManagerPage: React.FC = () => {
  const { t } = useTranslation();
  const handleTaskClick = (task: Task) => {
    // Task click will open the TaskDetailsModal via App.tsx
    // [REMOVED] console.log('Task clicked:', task.id);
  };
  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-3xl font-bold tracking-tight text-foreground">{t('tasks.title')}</h2>
        <p className="text-muted-foreground mt-1">
          {t('tasks.pageDesc')}
        </p>
      </div>

      {/* Stats Cards */}
      <StatsCards />

      {/* Filters Panel */}
      <FiltersPanel />

      {/* Task Table */}
      <div className="bg-card rounded-lg border border-border p-6">
        <div className="mb-4">
          <h3 className="text-xl font-semibold text-foreground">{t('tasks.records')}</h3>
          <p className="text-sm text-muted-foreground">
            {t('tasks.recordsDesc')}
          </p>
        </div>
        <TaskTable onTaskClick={handleTaskClick} />
      </div>
    </div>
  );
};

export default TaskManagerPage;
