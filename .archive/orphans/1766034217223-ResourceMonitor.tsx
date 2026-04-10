/**
 * Resource Monitor Component
 * Real-time display of system resources, tasks, and health status
 */

'use client';

import React, { useState, useEffect } from 'react';
import { memoryWatchdog, MemoryMetrics, MemoryAlertLevel } from '@/lib/governance/memory-watchdog';
import { taskPrioritizer, TaskPriority, Task, TaskStats } from '@/lib/governance/task-prioritizer';
import { autoThrottle, ThrottleStats } from '@/lib/governance/auto-throttle';
import { emergencyHandler, EmergencyState } from '@/lib/governance/emergency-handler';
import { gracefulDegradation, DegradationState } from '@/lib/governance/graceful-degradation';
import { circuitBreakerManager, CircuitState } from '@/lib/governance/circuit-breaker';

interface ResourceMonitorProps {
  showDetailed?: boolean;
  refreshInterval?: number;
}

export default function ResourceMonitor({
  showDetailed = true,
  refreshInterval = 2000,
}: ResourceMonitorProps) {
  const [memoryMetrics, setMemoryMetrics] = useState<MemoryMetrics | null>(null);
  const [memoryLevel, setMemoryLevel] = useState<MemoryAlertLevel>('normal');
  const [taskStats, setTaskStats] = useState<TaskStats | null>(null);
  const [activeTasks, setActiveTasks] = useState<Task[]>([]);
  const [throttleStats, setThrottleStats] = useState<ThrottleStats | null>(null);
  const [emergencyState, setEmergencyState] = useState<EmergencyState | null>(null);
  const [degradationState, setDegradationState] = useState<DegradationState | null>(null);
  const [circuitHealth, setCircuitHealth] = useState({ total: 0, healthy: 0, unhealthy: 0, open: 0, halfOpen: 0 });

  useEffect(() => {
    // Start monitoring
    memoryWatchdog.start();

    // Initial fetch
    updateMetrics();

    // Setup subscriptions
    const unsubMemory = memoryWatchdog.subscribe(() => {
      setMemoryMetrics(memoryWatchdog.getLastMetrics());
      setMemoryLevel(memoryWatchdog.getCurrentLevel());
    });

    const unsubTask = taskPrioritizer.subscribe(() => {
      setTaskStats(taskPrioritizer.getStats());
      setActiveTasks(
        taskPrioritizer.getAllTasks().filter(t => t.status === 'running' || t.status === 'paused')
      );
    });

    const unsubEmergency = emergencyHandler.subscribe(state => {
      setEmergencyState(state);
    });

    const unsubDegradation = gracefulDegradation.subscribe(state => {
      setDegradationState(state);
    });

    // Setup refresh interval
    const interval = setInterval(updateMetrics, refreshInterval);

    return () => {
      unsubMemory();
      unsubTask();
      unsubEmergency();
      unsubDegradation();
      clearInterval(interval);
    };
  }, [refreshInterval]);

  const updateMetrics = () => {
    setMemoryMetrics(memoryWatchdog.getMetrics());
    setMemoryLevel(memoryWatchdog.getCurrentLevel());
    setTaskStats(taskPrioritizer.getStats());
    setActiveTasks(
      taskPrioritizer.getAllTasks().filter(t => t.status === 'running' || t.status === 'paused')
    );
    setThrottleStats(autoThrottle.getStats());
    setEmergencyState(emergencyHandler.getState());
    setDegradationState(gracefulDegradation.getState());
    setCircuitHealth(circuitBreakerManager.getHealthSummary());
  };

  const getMemoryColor = (level: MemoryAlertLevel): string => {
    switch (level) {
      case 'emergency':
        return 'text-red-600';
      case 'critical':
        return 'text-orange-600';
      case 'warning':
        return 'text-yellow-600';
      default:
        return 'text-green-600';
    }
  };

  const getMemoryBgColor = (level: MemoryAlertLevel): string => {
    switch (level) {
      case 'emergency':
        return 'bg-red-100';
      case 'critical':
        return 'bg-orange-100';
      case 'warning':
        return 'bg-yellow-100';
      default:
        return 'bg-green-100';
    }
  };

  const formatBytes = (bytes: number): string => {
    const mb = bytes / (1024 * 1024);
    return `${mb.toFixed(1)} MB`;
  };

  const formatPercentage = (value: number): string => {
    return `${(value * 100).toFixed(1)}%`;
  };

  const getPriorityColor = (priority: TaskPriority): string => {
    switch (priority) {
      case TaskPriority.P0_CRITICAL:
        return 'text-red-600 font-bold';
      case TaskPriority.P1_HIGH:
        return 'text-orange-600 font-semibold';
      case TaskPriority.P2_NORMAL:
        return 'text-blue-600';
      case TaskPriority.P3_LOW:
        return 'text-gray-600';
      case TaskPriority.P4_OPTIONAL:
        return 'text-gray-400';
      default:
        return 'text-gray-600';
    }
  };

  const getHealthStatusColor = (isHealthy: boolean): string => {
    return isHealthy ? 'text-green-600' : 'text-red-600';
  };

  return (
    <div className="resource-monitor p-4 bg-gray-50 rounded-lg shadow-sm space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-gray-800">Resource Monitor</h2>
        <div className="flex items-center space-x-2">
          {emergencyState?.isEmergency && (
            <span className="px-3 py-1 bg-red-600 text-white text-sm font-bold rounded-full animate-pulse">
              EMERGENCY
            </span>
          )}
          {degradationState && degradationState.level !== 'none' && (
            <span className="px-3 py-1 bg-yellow-600 text-white text-sm font-semibold rounded-full">
              DEGRADED ({degradationState.level.toUpperCase()})
            </span>
          )}
        </div>
      </div>

      {/* Memory Status */}
      <div className={`p-4 rounded-lg ${getMemoryBgColor(memoryLevel)}`}>
        <div className="flex items-center justify-between mb-2">
          <h3 className="font-semibold text-gray-800">Memory Usage</h3>
          <span className={`font-bold ${getMemoryColor(memoryLevel)}`}>
            {memoryLevel.toUpperCase()}
          </span>
        </div>
        {memoryMetrics && (
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span>Used:</span>
              <span className="font-mono">{formatBytes(memoryMetrics.used)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span>Total:</span>
              <span className="font-mono">{formatBytes(memoryMetrics.total)}</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-4 overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${memoryMetrics.percentage > 0.9
                    ? 'bg-red-600'
                    : memoryMetrics.percentage > 0.8
                      ? 'bg-orange-600'
                      : memoryMetrics.percentage > 0.7
                        ? 'bg-yellow-600'
                        : 'bg-green-600'
                  }`}
                style={{ width: `${memoryMetrics.percentage * 100}%` }}
              />
            </div>
            <div className="text-center text-sm font-semibold">
              {formatPercentage(memoryMetrics.percentage)}
            </div>
          </div>
        )}
      </div>

      {/* Task Statistics */}
      <div className="p-4 bg-white rounded-lg border border-gray-200">
        <h3 className="font-semibold text-gray-800 mb-3">Task Statistics</h3>
        {taskStats && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="text-center">
              <div className="text-2xl font-bold text-blue-600">{taskStats.runningTasks}</div>
              <div className="text-sm text-gray-600">Running</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-yellow-600">{taskStats.pausedTasks}</div>
              <div className="text-sm text-gray-600">Paused</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-green-600">{taskStats.completedTasks}</div>
              <div className="text-sm text-gray-600">Completed</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-red-600">{taskStats.failedTasks}</div>
              <div className="text-sm text-gray-600">Failed</div>
            </div>
          </div>
        )}
      </div>

      {/* Active Tasks */}
      {showDetailed && activeTasks.length > 0 && (
        <div className="p-4 bg-white rounded-lg border border-gray-200">
          <h3 className="font-semibold text-gray-800 mb-3">Active Tasks</h3>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {activeTasks.map(task => (
              <div
                key={task.id}
                className="flex items-center justify-between p-2 bg-gray-50 rounded border border-gray-200"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center space-x-2">
                    <span className={`text-xs font-mono ${getPriorityColor(task.priority)}`}>
                      P{task.priority}
                    </span>
                    <span className="text-sm truncate">{task.name}</span>
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <span
                    className={`px-2 py-1 text-xs font-semibold rounded ${task.status === 'running'
                        ? 'bg-blue-100 text-blue-800'
                        : 'bg-yellow-100 text-yellow-800'
                      }`}
                  >
                    {task.status}
                  </span>
                  <span className="text-xs text-gray-500">W: {task.resourceWeight}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Throttle Status */}
      {showDetailed && throttleStats && (
        <div className="p-4 bg-white rounded-lg border border-gray-200">
          <h3 className="font-semibold text-gray-800 mb-3">Throttle Status</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
            <div>
              <div className="text-gray-600">Level:</div>
              <div className="font-semibold">{throttleStats.throttleLevel.toUpperCase()}</div>
            </div>
            <div>
              <div className="text-gray-600">Delay:</div>
              <div className="font-semibold">{throttleStats.currentDelayMs}ms</div>
            </div>
            <div>
              <div className="text-gray-600">Throttled:</div>
              <div className="font-semibold">{throttleStats.totalThrottled}</div>
            </div>
            <div>
              <div className="text-gray-600">AI Requests/min:</div>
              <div className="font-semibold">{throttleStats.aiRequestsLastMinute}</div>
            </div>
          </div>
        </div>
      )}

      {/* Circuit Breaker Health */}
      {showDetailed && circuitHealth.total > 0 && (
        <div className="p-4 bg-white rounded-lg border border-gray-200">
          <h3 className="font-semibold text-gray-800 mb-3">Circuit Breaker Health</h3>
          <div className="grid grid-cols-3 gap-4 text-sm">
            <div className="text-center">
              <div className={`text-2xl font-bold ${getHealthStatusColor(true)}`}>
                {circuitHealth.healthy}
              </div>
              <div className="text-gray-600">Healthy</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-orange-600">{circuitHealth.open}</div>
              <div className="text-gray-600">Open</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-yellow-600">{circuitHealth.halfOpen}</div>
              <div className="text-gray-600">Half-Open</div>
            </div>
          </div>
        </div>
      )}

      {/* System Health Summary */}
      <div className="p-4 bg-white rounded-lg border-2 border-gray-300">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-gray-800">System Health</h3>
          <div className="flex items-center space-x-2">
            {emergencyState?.isEmergency ? (
              <span className="text-red-600 font-bold">CRITICAL</span>
            ) : degradationState && degradationState.level !== 'none' ? (
              <span className="text-yellow-600 font-semibold">DEGRADED</span>
            ) : memoryLevel === 'warning' ? (
              <span className="text-yellow-600 font-semibold">WARNING</span>
            ) : (
              <span className="text-green-600 font-semibold">HEALTHY</span>
            )}
          </div>
        </div>
        {(emergencyState?.isEmergency || (degradationState && degradationState.level !== 'none')) && (
          <div className="mt-2 text-sm text-gray-600">
            {emergencyState?.isEmergency && <div>Emergency: {emergencyState.reason}</div>}
            {degradationState && degradationState.level !== 'none' && (
              <div>
                Features disabled: {degradationState.disabledFeatures.length} / Active:{' '}
                {degradationState.activeFeatures.length}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
