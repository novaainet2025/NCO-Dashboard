/**
 * Commander Module
 *
 * Real-time Commander/Supervisor activity tracking and visualization.
 *
 * @module commander
 * @version 1.0.0
 */

// Activity Stream
export {
  CommanderActivityStream,
  getActivityStream,
  activityStream,
  type Activity,
  type ActivityType,
  type WorkerRole,
  type CommanderState,
  type ActivityListener,
  type StateListener,
} from './activity-stream';

// Re-export for convenience
export { default as ActivityStream } from './activity-stream';
