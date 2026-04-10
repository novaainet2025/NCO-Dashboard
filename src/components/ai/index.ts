/**
 * AI Components Index
 *
 * Phase 3 UI/UX Enhancement components for NCO Centralization
 *
 * @module ai
 * @version 1.0.0
 */

// Global AI Status Bar - Shows all AI provider statuses in header
export { AIStatusBar } from './AIStatusBar';
export type { default as AIStatusBarComponent } from './AIStatusBar';

// Rate Limit Toast - Automatic notifications for rate limit events
export { RateLimitToast } from './RateLimitToast';
export type { default as RateLimitToastComponent } from './RateLimitToast';

// AI Switch Modal - Modal for selecting alternative AI when rate limited
export { AISwitchModal } from './AISwitchModal';
export type { default as AISwitchModalComponent } from './AISwitchModal';

// Cooldown Timer - Visual countdown for rate-limited AIs
export {
  CooldownTimer,
  CooldownBadge,
  CooldownOverview,
} from './CooldownTimer';
export type { default as CooldownTimerComponent } from './CooldownTimer';

// System Health Overview - Comprehensive system health widget
export { SystemHealthOverview } from './SystemHealthOverview';
export type { default as SystemHealthOverviewComponent } from './SystemHealthOverview';
