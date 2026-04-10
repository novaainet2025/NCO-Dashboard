/**
 * Commander Activity Stream
 *
 * Real-time streaming system for Commander/Supervisor activities.
 * Tracks and broadcasts all AI worker activities to the Dashboard.
 *
 * This enables:
 * - CLI-Dashboard sync (100% sync even after refresh)
 * - Real-time visualization of who is working on what
 * - Commander/Supervisor command tracking
 *
 * @module commander/activity-stream
 * @version 1.0.0
 */

import type { AIProvider } from '@/types/ai-provider';

import { logger } from '../logger';
// ============================================================================
// Types
// ============================================================================

export type ActivityType =
  | 'command'           // Commander issued a command
  | 'task_assigned'     // Task assigned to worker
  | 'task_started'      // Worker started task
  | 'task_progress'     // Task progress update
  | 'task_completed'    // Task completed
  | 'task_failed'       // Task failed
  | 'verification'      // Cross-verification activity
  | 'discussion'        // AI discussion/collaboration
  | 'plan_created'      // Plan was created
  | 'plan_updated'      // Plan was updated
  | 'file_modified'     // File was modified
  | 'error'             // Error occurred
  | 'system';           // System message

export type WorkerRole = 'commander' | 'supervisor' | 'worker' | 'verifier';

export interface Activity {
  id: string;
  timestamp: Date;
  type: ActivityType;
  role: WorkerRole;
  worker: AIProvider | 'system' | 'user';
  targetWorker?: AIProvider;
  title: string;
  description: string;
  metadata?: Record<string, unknown>;
  status?: 'pending' | 'in_progress' | 'completed' | 'failed';
  progress?: number; // 0-100
  duration?: number; // ms
  sessionId?: string;
  workspaceId?: string;
}

export interface CommanderState {
  currentCommand?: string;
  activeWorkers: Set<AIProvider>;
  taskQueue: string[];
  recentActivities: Activity[];
  stats: {
    totalCommands: number;
    tasksAssigned: number;
    tasksCompleted: number;
    tasksFailed: number;
    verificationsPassed: number;
    verificationsFailed: number;
  };
}

export type ActivityListener = (activity: Activity) => void;
export type StateListener = (state: CommanderState) => void;

// ============================================================================
// Activity ID Generator
// ============================================================================

let activityCounter = 0;

function generateActivityId(): string {
  const timestamp = Date.now().toString(36);
  const counter = (++activityCounter).toString(36).padStart(4, '0');
  return `act-${timestamp}-${counter}`;
}

// ============================================================================
// Commander Activity Stream Class
// ============================================================================

/**
 * Commander Activity Stream
 *
 * Singleton class that manages real-time activity streaming
 * between CLI (Claude Code) and Dashboard.
 */
export class CommanderActivityStream {
  private activities: Activity[] = [];
  private activityListeners: Set<ActivityListener> = new Set();
  private stateListeners: Set<StateListener> = new Set();
  private state: CommanderState;
  private maxActivities: number = 1000;
  private persistenceKey = 'nco-commander-activities';
  private stateKey = 'nco-commander-state';

  constructor() {
    this.state = {
      activeWorkers: new Set(),
      taskQueue: [],
      recentActivities: [],
      stats: {
        totalCommands: 0,
        tasksAssigned: 0,
        tasksCompleted: 0,
        tasksFailed: 0,
        verificationsPassed: 0,
        verificationsFailed: 0,
      },
    };

    // Load persisted state
    this.loadPersistedState();

    // Auto-save state periodically
    if (typeof window !== 'undefined') {
      setInterval(() => this.persistState(), 5000);
    }
  }

  // ==========================================================================
  // Activity Management
  // ==========================================================================

  /**
   * Record a new activity
   */
  record(activity: Omit<Activity, 'id' | 'timestamp'>): Activity {
    const newActivity: Activity = {
      ...activity,
      id: generateActivityId(),
      timestamp: new Date(),
    };

    this.activities.push(newActivity);

    // Trim old activities
    if (this.activities.length > this.maxActivities) {
      this.activities = this.activities.slice(-this.maxActivities);
    }

    // Update state based on activity type
    this.updateStateFromActivity(newActivity);

    // Notify listeners
    this.notifyActivityListeners(newActivity);
    this.notifyStateListeners();

    return newActivity;
  }

  /**
   * Record a commander command
   */
  recordCommand(
    command: string,
    targetWorkers: AIProvider[],
    metadata?: Record<string, unknown>
  ): Activity {
    this.state.currentCommand = command;
    this.state.stats.totalCommands++;

    return this.record({
      type: 'command',
      role: 'commander',
      worker: 'claude-code', // Commander is usually Claude Code
      title: 'Command Issued',
      description: command,
      metadata: {
        ...metadata,
        targetWorkers,
      },
    });
  }

  /**
   * Record task assignment
   */
  recordTaskAssigned(
    worker: AIProvider,
    taskDescription: string,
    taskId?: string,
    metadata?: Record<string, unknown>
  ): Activity {
    this.state.activeWorkers.add(worker);
    this.state.stats.tasksAssigned++;

    return this.record({
      type: 'task_assigned',
      role: 'supervisor',
      worker: 'claude-code',
      targetWorker: worker,
      title: `Task Assigned to ${worker}`,
      description: taskDescription,
      status: 'pending',
      metadata: {
        ...metadata,
        taskId,
      },
    });
  }

  /**
   * Record task started
   */
  recordTaskStarted(
    worker: AIProvider,
    taskDescription: string,
    taskId?: string
  ): Activity {
    this.state.activeWorkers.add(worker);

    return this.record({
      type: 'task_started',
      role: 'worker',
      worker,
      title: `${worker} Started Task`,
      description: taskDescription,
      status: 'in_progress',
      progress: 0,
      metadata: { taskId },
    });
  }

  /**
   * Record task progress
   */
  recordTaskProgress(
    worker: AIProvider,
    progress: number,
    description: string,
    taskId?: string
  ): Activity {
    return this.record({
      type: 'task_progress',
      role: 'worker',
      worker,
      title: `${worker} Progress: ${progress}%`,
      description,
      status: 'in_progress',
      progress,
      metadata: { taskId },
    });
  }

  /**
   * Record task completed
   */
  recordTaskCompleted(
    worker: AIProvider,
    description: string,
    duration?: number,
    taskId?: string
  ): Activity {
    this.state.activeWorkers.delete(worker);
    this.state.stats.tasksCompleted++;

    return this.record({
      type: 'task_completed',
      role: 'worker',
      worker,
      title: `${worker} Completed Task`,
      description,
      status: 'completed',
      progress: 100,
      duration,
      metadata: { taskId },
    });
  }

  /**
   * Record task failed
   */
  recordTaskFailed(
    worker: AIProvider,
    error: string,
    taskId?: string
  ): Activity {
    this.state.activeWorkers.delete(worker);
    this.state.stats.tasksFailed++;

    return this.record({
      type: 'task_failed',
      role: 'worker',
      worker,
      title: `${worker} Task Failed`,
      description: error,
      status: 'failed',
      metadata: { taskId },
    });
  }

  /**
   * Record verification activity
   */
  recordVerification(
    verifier: AIProvider,
    originalWorker: AIProvider,
    passed: boolean,
    feedback: string,
    taskId?: string
  ): Activity {
    if (passed) {
      this.state.stats.verificationsPassed++;
    } else {
      this.state.stats.verificationsFailed++;
    }

    return this.record({
      type: 'verification',
      role: 'verifier',
      worker: verifier,
      targetWorker: originalWorker,
      title: `${verifier} ${passed ? 'Approved' : 'Rejected'} ${originalWorker}'s Work`,
      description: feedback,
      status: passed ? 'completed' : 'failed',
      metadata: { taskId, passed },
    });
  }

  /**
   * Record discussion activity
   */
  recordDiscussion(
    participants: AIProvider[],
    topic: string,
    summary?: string,
    sessionId?: string
  ): Activity {
    for (const p of participants) {
      this.state.activeWorkers.add(p);
    }

    return this.record({
      type: 'discussion',
      role: 'worker',
      worker: participants[0] || 'system',
      title: `AI Discussion: ${topic}`,
      description: summary || `${participants.join(', ')} discussing ${topic}`,
      sessionId,
      metadata: { participants, topic },
    });
  }

  /**
   * Record file modification
   */
  recordFileModified(
    worker: AIProvider,
    filePath: string,
    action: 'created' | 'modified' | 'deleted'
  ): Activity {
    return this.record({
      type: 'file_modified',
      role: 'worker',
      worker,
      title: `File ${action}: ${filePath.split('/').pop()}`,
      description: filePath,
      metadata: { filePath, action },
    });
  }

  /**
   * Record error
   */
  recordError(
    worker: AIProvider | 'system',
    error: string,
    context?: string
  ): Activity {
    return this.record({
      type: 'error',
      role: worker === 'system' ? 'commander' : 'worker',
      worker,
      title: 'Error Occurred',
      description: error,
      status: 'failed',
      metadata: { context },
    });
  }

  /**
   * Record system message
   */
  recordSystem(message: string, metadata?: Record<string, unknown>): Activity {
    return this.record({
      type: 'system',
      role: 'commander',
      worker: 'system',
      title: 'System',
      description: message,
      metadata,
    });
  }

  // ==========================================================================
  // State Management
  // ==========================================================================

  /**
   * Update state from activity
   */
  private updateStateFromActivity(activity: Activity): void {
    this.state.recentActivities = [
      activity,
      ...this.state.recentActivities.slice(0, 49),
    ];
  }

  /**
   * Get current state
   */
  getState(): CommanderState {
    return {
      ...this.state,
      activeWorkers: new Set(this.state.activeWorkers),
      recentActivities: [...this.state.recentActivities],
    };
  }

  /**
   * Get activities
   */
  getActivities(limit: number = 100): Activity[] {
    return this.activities.slice(-limit).reverse();
  }

  /**
   * Get activities by worker
   */
  getActivitiesByWorker(worker: AIProvider, limit: number = 50): Activity[] {
    return this.activities
      .filter((a) => a.worker === worker || a.targetWorker === worker)
      .slice(-limit)
      .reverse();
  }

  /**
   * Get activities by type
   */
  getActivitiesByType(type: ActivityType, limit: number = 50): Activity[] {
    return this.activities
      .filter((a) => a.type === type)
      .slice(-limit)
      .reverse();
  }

  /**
   * Clear all activities
   */
  clear(): void {
    this.activities = [];
    this.state = {
      activeWorkers: new Set(),
      taskQueue: [],
      recentActivities: [],
      stats: {
        totalCommands: 0,
        tasksAssigned: 0,
        tasksCompleted: 0,
        tasksFailed: 0,
        verificationsPassed: 0,
        verificationsFailed: 0,
      },
    };
    this.persistState();
    this.notifyStateListeners();
  }

  // ==========================================================================
  // Persistence
  // ==========================================================================

  /**
   * Persist state to localStorage
   */
  private persistState(): void {
    if (typeof localStorage === 'undefined') return;

    try {
      // Persist activities
      const activitiesToPersist = this.activities.slice(-500).map((a) => ({
        ...a,
        timestamp: a.timestamp.toISOString(),
      }));
      localStorage.setItem(this.persistenceKey, JSON.stringify(activitiesToPersist));

      // Persist state
      const stateToSave = {
        ...this.state,
        activeWorkers: Array.from(this.state.activeWorkers),
        recentActivities: this.state.recentActivities.slice(0, 50).map((a) => ({
          ...a,
          timestamp: a.timestamp.toISOString(),
        })),
      };
      localStorage.setItem(this.stateKey, JSON.stringify(stateToSave));
    } catch (error) {
      logger.error('[CommanderActivityStream] Failed to persist state:', error);
    }
  }

  /**
   * Load persisted state
   */
  private loadPersistedState(): void {
    if (typeof localStorage === 'undefined') return;

    try {
      // Load activities
      const activitiesJson = localStorage.getItem(this.persistenceKey);
      if (activitiesJson) {
        const parsed = JSON.parse(activitiesJson);
        this.activities = parsed.map((a: Record<string, unknown>) => ({
          ...a,
          timestamp: new Date(a.timestamp as string),
        }));
      }

      // Load state
      const stateJson = localStorage.getItem(this.stateKey);
      if (stateJson) {
        const parsed = JSON.parse(stateJson);
        this.state = {
          ...parsed,
          activeWorkers: new Set(parsed.activeWorkers || []),
          recentActivities: (parsed.recentActivities || []).map(
            (a: Record<string, unknown>) => ({
              ...a,
              timestamp: new Date(a.timestamp as string),
            })
          ),
        };
      }
    } catch (error) {
      logger.error('[CommanderActivityStream] Failed to load persisted state:', error);
    }
  }

  // ==========================================================================
  // Event Listeners
  // ==========================================================================

  /**
   * Subscribe to activity events
   */
  onActivity(listener: ActivityListener): () => void {
    this.activityListeners.add(listener);
    return () => this.activityListeners.delete(listener);
  }

  /**
   * Subscribe to state changes
   */
  onStateChange(listener: StateListener): () => void {
    this.stateListeners.add(listener);
    // Immediately call with current state
    listener(this.getState());
    return () => this.stateListeners.delete(listener);
  }

  /**
   * Notify activity listeners
   */
  private notifyActivityListeners(activity: Activity): void {
    for (const listener of this.activityListeners) {
      try {
        listener(activity);
      } catch (error) {
        logger.error('[CommanderActivityStream] Activity listener error:', error);
      }
    }
  }

  /**
   * Notify state listeners
   */
  private notifyStateListeners(): void {
    const state = this.getState();
    for (const listener of this.stateListeners) {
      try {
        listener(state);
      } catch (error) {
        logger.error('[CommanderActivityStream] State listener error:', error);
      }
    }
  }

  // ==========================================================================
  // WebSocket Integration
  // ==========================================================================

  /**
   * Send activity to WebSocket for CLI sync
   */
  broadcastToWebSocket(activity: Activity): void {
    // This will be called by the Vite plugin to broadcast to all connected clients
    if (typeof window !== 'undefined' && (window as unknown as { __ncoWsBroadcast?: (msg: string) => void }).__ncoWsBroadcast) {
      (window as unknown as { __ncoWsBroadcast: (msg: string) => void }).__ncoWsBroadcast(JSON.stringify({
        type: 'commander_activity',
        activity,
      }));
    }
  }

  /**
   * Receive activity from WebSocket (CLI sync)
   */
  receiveFromWebSocket(data: { type: string; activity: Activity }): void {
    if (data.type === 'commander_activity' && data.activity) {
      // Convert timestamp if needed
      const activity: Activity = {
        ...data.activity,
        timestamp: new Date(data.activity.timestamp),
      };

      // Don't re-record, just add to activities and notify
      this.activities.push(activity);
      this.updateStateFromActivity(activity);
      this.notifyActivityListeners(activity);
      this.notifyStateListeners();
    }
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

let streamInstance: CommanderActivityStream | null = null;

/**
 * Get the singleton activity stream instance
 */
export function getActivityStream(): CommanderActivityStream {
  if (!streamInstance) {
    streamInstance = new CommanderActivityStream();
  }
  return streamInstance;
}

/**
 * Convenience export for direct access
 */
export const activityStream = {
  get instance(): CommanderActivityStream {
    return getActivityStream();
  },

  record: (activity: Omit<Activity, 'id' | 'timestamp'>) =>
    getActivityStream().record(activity),

  recordCommand: (
    command: string,
    targetWorkers: AIProvider[],
    metadata?: Record<string, unknown>
  ) => getActivityStream().recordCommand(command, targetWorkers, metadata),

  recordTaskAssigned: (
    worker: AIProvider,
    taskDescription: string,
    taskId?: string
  ) => getActivityStream().recordTaskAssigned(worker, taskDescription, taskId),

  recordTaskStarted: (worker: AIProvider, taskDescription: string, taskId?: string) =>
    getActivityStream().recordTaskStarted(worker, taskDescription, taskId),

  recordTaskProgress: (
    worker: AIProvider,
    progress: number,
    description: string
  ) => getActivityStream().recordTaskProgress(worker, progress, description),

  recordTaskCompleted: (
    worker: AIProvider,
    description: string,
    duration?: number
  ) => getActivityStream().recordTaskCompleted(worker, description, duration),

  recordTaskFailed: (worker: AIProvider, error: string) =>
    getActivityStream().recordTaskFailed(worker, error),

  recordVerification: (
    verifier: AIProvider,
    originalWorker: AIProvider,
    passed: boolean,
    feedback: string
  ) => getActivityStream().recordVerification(verifier, originalWorker, passed, feedback),

  recordDiscussion: (
    participants: AIProvider[],
    topic: string,
    summary?: string
  ) => getActivityStream().recordDiscussion(participants, topic, summary),

  recordFileModified: (
    worker: AIProvider,
    filePath: string,
    action: 'created' | 'modified' | 'deleted'
  ) => getActivityStream().recordFileModified(worker, filePath, action),

  recordError: (worker: AIProvider | 'system', error: string, context?: string) =>
    getActivityStream().recordError(worker, error, context),

  recordSystem: (message: string) => getActivityStream().recordSystem(message),

  getActivities: (limit?: number) => getActivityStream().getActivities(limit),

  getState: () => getActivityStream().getState(),

  onActivity: (listener: ActivityListener) =>
    getActivityStream().onActivity(listener),

  onStateChange: (listener: StateListener) =>
    getActivityStream().onStateChange(listener),

  clear: () => getActivityStream().clear(),
};

export default CommanderActivityStream;
