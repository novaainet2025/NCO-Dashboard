/**
 * Shared Components - Usage Examples
 *
 * This file demonstrates how to use the shared components in real-world scenarios.
 * Copy these examples as starting points for your implementation.
 */

import React, { useState } from 'react';
import { Activity, CheckCircle2, XCircle, Clock } from 'lucide-react';
import {
  StatusBadge,
  FilterBar,
  DataTable,
  StatsCard,
  RefreshControl,
  AIProviderSelector,
  RealTimeEventSubscriber,
  TaskProgressTracker,
} from '@/components/shared';
import type { FilterGroup, DataTableColumn, AIProvider } from '@/components/shared';
import type { Task } from '@/types/api';

// ============================================================================
// Example 1: Dashboard with Stats Cards
// ============================================================================

export function DashboardStatsExample() {
  const stats = {
    total: 1234,
    active: 56,
    completed: 1100,
    failed: 78,
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      <StatsCard
        title="Total Tasks"
        value={stats.total}
        icon={<Activity className="h-5 w-5" />}
        color="blue"
        subtitle="All time"
      />

      <StatsCard
        title="Active"
        value={stats.active}
        icon={<Clock className="h-5 w-5" />}
        color="yellow"
        trend={{ value: 12, direction: 'up', label: 'vs last week' }}
      />

      <StatsCard
        title="Completed"
        value={stats.completed}
        icon={<CheckCircle2 className="h-5 w-5" />}
        color="green"
        subtitle="89% success rate"
        action={{
          label: 'View Details',
          onClick: () => console.log('View completed'),
          variant: 'primary',
        }}
      />

      <StatsCard
        title="Failed"
        value={stats.failed}
        icon={<XCircle className="h-5 w-5" />}
        color="red"
        trend={{ value: 5, direction: 'down', label: 'improvement' }}
        action={{
          label: 'Investigate',
          onClick: () => console.log('View failures'),
          variant: 'danger',
        }}
      />
    </div>
  );
}

// ============================================================================
// Example 2: Task List with Filters and Data Table
// ============================================================================

export function TaskListExample() {
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<FilterGroup[]>([
    {
      id: 'status',
      label: 'Status',
      options: [
        { id: '1', label: 'Pending', value: 'pending' },
        { id: '2', label: 'Running', value: 'running' },
        { id: '3', label: 'Completed', value: 'completed' },
        { id: '4', label: 'Failed', value: 'failed' },
      ],
      selected: [],
    },
    {
      id: 'ai',
      label: 'AI Provider',
      options: [
        { id: '1', label: 'Gemini', value: 'gemini' },
        { id: '2', label: 'Claude', value: 'claude-code' },
        { id: '3', label: 'Codex', value: 'codex' },
      ],
      selected: [],
    },
  ]);

  const tasks: Task[] = []; // Your task data

  const columns: DataTableColumn<Task>[] = [
    {
      id: 'status',
      header: 'Status',
      accessor: 'status',
      render: (status) => <StatusBadge status={status} size="sm" />,
    },
    {
      id: 'name',
      header: 'Task Name',
      accessor: 'task_name',
      sortable: true,
    },
    {
      id: 'ai',
      header: 'AI',
      accessor: 'to',
      render: (ai) => <span className="capitalize">{ai}</span>,
    },
    {
      id: 'progress',
      header: 'Progress',
      accessor: 'progress',
      render: (progress) => (
        <div className="flex items-center gap-2">
          <div className="w-20 bg-muted rounded-full h-2">
            <div
              className="bg-primary h-2 rounded-full"
              style={{ width: `${progress}%` }}
            />
          </div>
          <span className="text-sm">{progress}%</span>
        </div>
      ),
    },
  ];

  const handleFilterChange = (groupId: string, selected: string[]) => {
    setFilters(
      filters.map((group) =>
        group.id === groupId ? { ...group, selected } : group
      )
    );
  };

  return (
    <div className="space-y-4">
      <FilterBar
        filters={filters}
        searchValue={search}
        onSearchChange={setSearch}
        onFilterChange={handleFilterChange}
        onReset={() => {
          setSearch('');
          setFilters(filters.map((f) => ({ ...f, selected: [] })));
        }}
      />

      <DataTable
        columns={columns}
        data={tasks}
        pageSize={20}
        onRowClick={(task) => console.log('View task:', task.id)}
      />
    </div>
  );
}

// ============================================================================
// Example 3: AI Provider Selection
// ============================================================================

export function AIProviderExample() {
  const [selectedProviders, setSelectedProviders] = useState<string[]>(['gemini']);

  const providers: AIProvider[] = [
    {
      id: 'gemini',
      name: 'Gemini',
      status: 'online',
      description: 'Google Gemini AI - Fast and reliable',
      capabilities: ['code', 'text', 'vision'],
    },
    {
      id: 'claude-code',
      name: 'Claude Code',
      status: 'online',
      description: 'Anthropic Claude for coding tasks',
      capabilities: ['code', 'analysis'],
    },
    {
      id: 'codex',
      name: 'OpenAI Codex',
      status: 'offline',
      description: 'OpenAI Codex - Code generation',
      capabilities: ['code'],
    },
    {
      id: 'ollama',
      name: 'Ollama',
      status: 'busy',
      description: 'Local LLM runtime',
      capabilities: ['text', 'code'],
    },
  ];

  return (
    <div className="max-w-md">
      <h3 className="text-lg font-semibold mb-4">Select AI Providers</h3>
      <AIProviderSelector
        providers={providers}
        selected={selectedProviders}
        onSelect={setSelectedProviders}
        multiSelect={true}
        showStatus={true}
      />
      <div className="mt-4 text-sm text-muted-foreground">
        Selected: {selectedProviders.join(', ') || 'None'}
      </div>
    </div>
  );
}

// ============================================================================
// Example 4: Real-time Dashboard with WebSocket
// ============================================================================

export function RealTimeDashboardExample() {
  const [taskUpdates, setTaskUpdates] = useState<string[]>([]);

  return (
    <div className="space-y-4">
      <RealTimeEventSubscriber
        onEvent={(event) => {
          setTaskUpdates((prev) => [
            `${event.type}: ${JSON.stringify(event.data)}`,
            ...prev.slice(0, 9),
          ]);
        }}
        onConnect={() => console.log('WebSocket connected')}
        onDisconnect={() => console.log('WebSocket disconnected')}
        showStatus={true}
      />

      <div className="bg-card border rounded-lg p-4">
        <h3 className="font-semibold mb-2">Recent Events</h3>
        <div className="space-y-1">
          {taskUpdates.length === 0 ? (
            <p className="text-sm text-muted-foreground">Waiting for events...</p>
          ) : (
            taskUpdates.map((update, i) => (
              <div key={i} className="text-xs font-mono text-muted-foreground">
                {update}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// Example 5: Task Progress Monitoring
// ============================================================================

export function TaskProgressExample() {
  const tasks: Task[] = [
    {
      id: '1',
      task_name: 'Implement authentication',
      description: 'Add JWT-based authentication to the API',
      status: 'running',
      progress: 65,
      to: 'claude-code',
      from: 'user',
      created_at: new Date().toISOString(),
      duration_ms: 45000,
    },
    {
      id: '2',
      task_name: 'Fix database migration',
      description: 'Resolve schema conflicts in production',
      status: 'failed',
      progress: 30,
      to: 'gemini',
      from: 'system',
      created_at: new Date().toISOString(),
      error: 'Migration rollback failed: foreign key constraint violation',
      duration_ms: 12000,
    },
    {
      id: '3',
      task_name: 'Update dependencies',
      description: 'Upgrade React to v18 and fix breaking changes',
      status: 'completed',
      progress: 100,
      to: 'codex',
      from: 'user',
      created_at: new Date().toISOString(),
      result: 'Successfully updated 23 packages',
      duration_ms: 180000,
    },
  ];

  return (
    <div className="space-y-4">
      {tasks.map((task) => (
        <TaskProgressTracker
          key={task.id}
          task={task}
          showDetails={true}
          showTimestamps={true}
          onTaskClick={() => console.log('View task:', task.id)}
        />
      ))}
    </div>
  );
}

// ============================================================================
// Example 6: Auto-refreshing Dashboard
// ============================================================================

export function AutoRefreshDashboardExample() {
  const [lastUpdated, setLastUpdated] = useState(new Date());
  const [isLoading, setIsLoading] = useState(false);

  const handleRefresh = async () => {
    setIsLoading(true);
    // Simulate API call
    await new Promise((resolve) => setTimeout(resolve, 1000));
    setLastUpdated(new Date());
    setIsLoading(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold">Dashboard</h2>
        <RefreshControl
          onRefresh={handleRefresh}
          autoRefresh={true}
          interval={30}
          lastUpdated={lastUpdated}
          isLoading={isLoading}
        />
      </div>

      {/* Your dashboard content */}
      <div className="bg-card border rounded-lg p-4">
        <p className="text-sm text-muted-foreground">
          Dashboard content refreshes automatically every 30 seconds
        </p>
      </div>
    </div>
  );
}

// ============================================================================
// Example 7: Complete Page Layout
// ============================================================================

export function CompleteDashboardPage() {
  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header with Refresh Control */}
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold">NCO Dashboard</h1>
        <RefreshControl
          onRefresh={async () => {
            // Refetch all data
          }}
          autoRefresh={true}
        />
      </div>

      {/* Stats Overview */}
      <DashboardStatsExample />

      {/* Real-time Connection Status */}
      <RealTimeEventSubscriber showStatus={true} />

      {/* AI Provider Selection */}
      <AIProviderExample />

      {/* Task List with Filters */}
      <TaskListExample />

      {/* Task Progress */}
      <TaskProgressExample />
    </div>
  );
}
