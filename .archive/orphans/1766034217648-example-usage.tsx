/**
 * Example Usage of Shared Hooks
 *
 * This file demonstrates how to use all Phase 3 shared hooks in real components.
 * These examples can be copied into actual components as needed.
 */

import React from 'react';
import {
  usePollingData,
  useSSEStream,
  useFilteredData,
  useTaskStatus,
  useAIStatus,
} from '@/hooks/shared';
import type { AIProvider } from '@/lib/nco-client';

// ============================================================================
// Example 1: usePollingData - Daemon Status Monitor
// ============================================================================

interface DaemonStatus {
  name: string;
  status: 'online' | 'offline';
  uptime: number;
}

export function DaemonStatusMonitor() {
  const { data, loading, error, refetch } = usePollingData<DaemonStatus[]>(
    async () => {
      const response = await fetch('/api/daemons/status');
      return response.json();
    },
    5000, // Poll every 5 seconds
    {
      enabled: true,
      onError: (err) => console.error('Failed to fetch daemon status:', err),
    }
  );

  if (loading && !data) return <div>Loading daemon status...</div>;
  if (error) return <div>Error: {error.message}</div>;

  return (
    <div>
      <h2>Daemon Status</h2>
      <button onClick={refetch}>Refresh Now</button>
      <ul>
        {data?.map((daemon) => (
          <li key={daemon.name}>
            {daemon.name}: {daemon.status} (Uptime: {daemon.uptime}s)
          </li>
        ))}
      </ul>
    </div>
  );
}

// ============================================================================
// Example 2: useSSEStream - Real-time Task Updates
// ============================================================================

export function RealTimeTaskUpdates() {
  const [updates, setUpdates] = React.useState<any[]>([]);

  const { connected, lastMessage, disconnect } = useSSEStream('/api/events', {
    eventType: 'task_updated',
    onMessage: (data) => {
      setUpdates((prev) => [data, ...prev].slice(0, 10)); // Keep last 10
    },
    onError: (e) => console.error('SSE connection error:', e),
  });

  return (
    <div>
      <h2>Real-time Task Updates</h2>
      <p>Connection: {connected ? '🟢 Connected' : '🔴 Disconnected'}</p>
      <button onClick={disconnect}>Disconnect</button>

      <div>
        <h3>Recent Updates:</h3>
        {updates.length === 0 ? (
          <p>No updates yet...</p>
        ) : (
          <ul>
            {updates.map((update, idx) => (
              <li key={idx}>
                Task {update.task_id}: {update.status} ({update.progress}%)
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// Example 3: useFilteredData - Task List with Filters
// ============================================================================

interface Task {
  id: string;
  name: string;
  status: 'pending' | 'active' | 'completed' | 'failed';
  ai: AIProvider;
  priority: number;
}

export function FilterableTaskList({ tasks }: { tasks: Task[] }) {
  const {
    filteredData,
    setFilter,
    removeFilter,
    setSearchTerm,
    searchTerm,
    resetFilters,
    activeFilters,
  } = useFilteredData<Task>(
    tasks,
    [
      // Initial filters
      { key: 'status', value: 'active' },
    ],
    {
      searchFields: ['name'],
      caseSensitive: false,
    }
  );

  return (
    <div>
      <h2>Task List ({filteredData.length} tasks)</h2>

      {/* Search */}
      <input
        type="text"
        placeholder="Search tasks..."
        value={searchTerm}
        onChange={(e) => setSearchTerm(e.target.value)}
      />

      {/* Status Filter */}
      <select
        onChange={(e) =>
          e.target.value ? setFilter('status', e.target.value) : removeFilter('status')
        }
        value={activeFilters.get('status') || ''}
      >
        <option value="">All Statuses</option>
        <option value="pending">Pending</option>
        <option value="active">Active</option>
        <option value="completed">Completed</option>
        <option value="failed">Failed</option>
      </select>

      {/* AI Provider Filter */}
      <select
        onChange={(e) =>
          e.target.value ? setFilter('ai', e.target.value) : removeFilter('ai')
        }
        value={activeFilters.get('ai') || ''}
      >
        <option value="">All Providers</option>
        <option value="gemini">Gemini</option>
        <option value="claude-code">Claude Code</option>
        <option value="cursor-agent">Cursor Agent</option>
      </select>

      <button onClick={resetFilters}>Reset All Filters</button>

      {/* Task List */}
      <ul>
        {filteredData.map((task) => (
          <li key={task.id}>
            [{task.status}] {task.name} - {task.ai}
          </li>
        ))}
      </ul>
    </div>
  );
}

// ============================================================================
// Example 4: useTaskStatus - Task Progress Monitor
// ============================================================================

export function TaskProgressMonitor({ taskId }: { taskId: string }) {
  const { status, progress, result, error, loading, refetch } = useTaskStatus(taskId, {
    ai: 'gemini',
    enableWebSocket: true,
    pollInterval: 1000,
    onStatusChange: (newStatus) => {
      console.log('Task status changed:', newStatus);
    },
    onComplete: (result) => {
      console.log('Task completed!', result);
    },
    onError: (err) => {
      console.error('Task failed:', err);
    },
  });

  if (loading && !status) return <div>Initializing task monitor...</div>;

  return (
    <div>
      <h2>Task Monitor: {taskId}</h2>

      {status && (
        <div>
          <p>Status: {status}</p>
          <progress value={progress} max={100}>
            {progress}%
          </progress>
          <span>{progress}%</span>
        </div>
      )}

      {error && (
        <div style={{ color: 'red' }}>
          <h3>Error:</h3>
          <p>{error.message}</p>
        </div>
      )}

      {result?.response && (
        <div>
          <h3>Response:</h3>
          <pre>{result.response}</pre>
        </div>
      )}

      <button onClick={() => refetch()}>Refresh Status</button>
    </div>
  );
}

// ============================================================================
// Example 5: useAIStatus - AI Provider Health Dashboard
// ============================================================================

export function AIHealthDashboard() {
  const { providers, isAvailable, getStatus, healthStatus, loading, refetch } = useAIStatus({
    pollInterval: 10000, // Poll every 10 seconds
    enabled: true,
    onStatusChange: (providers) => {
      console.log('AI providers updated:', providers);
    },
  });

  if (loading) return <div>Loading AI provider status...</div>;

  return (
    <div>
      <h2>AI Provider Health</h2>
      <p>
        System Health: <strong>{healthStatus || 'Unknown'}</strong>
      </p>
      <button onClick={refetch}>Refresh Status</button>

      <div>
        <h3>Providers:</h3>
        <ul>
          {providers.map((provider) => (
            <li key={provider.name}>
              <span>{provider.name}: </span>
              <span
                style={{
                  color: provider.status === 'online' ? 'green' : 'red',
                  fontWeight: 'bold',
                }}
              >
                {provider.status}
              </span>
              {provider.queueSize !== undefined && (
                <span> (Queue: {provider.queueSize})</span>
              )}
            </li>
          ))}
        </ul>
      </div>

      {/* Conditional rendering based on availability */}
      <div>
        <h3>Available Actions:</h3>
        {isAvailable('gemini') && <button>Submit to Gemini</button>}
        {isAvailable('claude-code') && <button>Submit to Claude</button>}
        {!isAvailable('gemini') && (
          <p style={{ color: 'red' }}>Gemini is currently offline</p>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// Example 6: Combined Usage - Complete Task Management Panel
// ============================================================================

export function TaskManagementPanel({ tasks }: { tasks: Task[] }) {
  const [selectedTaskId, setSelectedTaskId] = React.useState<string | null>(null);

  // AI Status
  const { isAvailable } = useAIStatus({ pollInterval: 15000 });

  // Filtered Tasks
  const { filteredData, setFilter, setSearchTerm } = useFilteredData<Task>(
    tasks,
    [],
    { searchFields: ['name'] }
  );

  // SSE Updates
  const { connected } = useSSEStream('/api/events', {
    eventType: 'task_updated',
    onMessage: (data) => {
      console.log('Task update received:', data);
    },
  });

  return (
    <div>
      <h1>Task Management</h1>

      {/* Connection Status */}
      <p>Real-time updates: {connected ? '🟢' : '🔴'}</p>

      {/* Filters */}
      <div>
        <input
          type="text"
          placeholder="Search..."
          onChange={(e) => setSearchTerm(e.target.value)}
        />
        <select onChange={(e) => setFilter('status', e.target.value)}>
          <option value="">All</option>
          <option value="active">Active</option>
          <option value="completed">Completed</option>
        </select>
      </div>

      {/* Task List */}
      <ul>
        {filteredData.map((task) => (
          <li key={task.id} onClick={() => setSelectedTaskId(task.id)}>
            {task.name} - {task.status}
          </li>
        ))}
      </ul>

      {/* Task Details */}
      {selectedTaskId && (
        <TaskProgressMonitor taskId={selectedTaskId} />
      )}

      {/* Provider Status */}
      <div>
        <h3>Available Providers:</h3>
        <p>Gemini: {isAvailable('gemini') ? '✓' : '✗'}</p>
        <p>Claude: {isAvailable('claude-code') ? '✓' : '✗'}</p>
      </div>
    </div>
  );
}
