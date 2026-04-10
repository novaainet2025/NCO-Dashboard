/**
 * Terminal Components - Central exports
 */

// IDE Terminal
export {
  IDETerminal,
  type IDETerminalProps,
  type IDETerminalRef,
} from './IDETerminal';

// Terminal Tabs
export {
  TerminalTabs,
  type TerminalTab,
  type TerminalTabsProps,
} from './TerminalTabs';

// Command Suggestions
export {
  CommandSuggestions,
  InlineSuggestions,
  type CommandSuggestionsProps,
  type InlineSuggestionsProps,
} from './CommandSuggestions';

// Error Notifications
export {
  ErrorNotification,
  ErrorCountBadge,
  ErrorListPanel,
  type ErrorNotificationProps,
  type ErrorCountBadgeProps,
  type ErrorListPanelProps,
} from './ErrorNotification';
