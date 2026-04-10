/**
 * ChatHeader Component
 * Claude Code / Cursor style chat header with AI selector, mode switcher, and actions
 */

import React, { memo } from 'react';
import {
  Bot,
  X,
  Settings,
  Trash2,
  PanelLeft,
  History,
  Bookmark,
  Wifi,
  WifiOff,
  Zap,
  User,
  MessageSquare,
  Target,
  GitBranch,
} from 'lucide-react';

export type ChatMode = 'individual' | 'parallel' | 'discussion' | 'consensus' | 'delegation' | 'agent';

export interface ChatHeaderProps {
  title: string;
  isConnected: boolean;
  currentMode: ChatMode;
  onModeChange: (mode: ChatMode) => void;
  onToggleSessionSidebar: () => void;
  onToggleCheckpoints: () => void;
  onCreateCheckpoint: () => void;
  onOpenSettings: () => void;
  onClear: () => void;
  onClose: () => void;
  showSessionSidebar?: boolean;
  showCheckpoints?: boolean;
  className?: string;
}

// Mode configurations
const MODES: Array<{
  id: ChatMode;
  name: string;
  shortName: string;
  icon: React.ReactNode;
  description: string;
  color: string;
}> = [
  {
    id: 'individual',
    name: 'Individual Chat',
    shortName: 'Chat',
    icon: <User className="h-3.5 w-3.5" />,
    description: '1:1 conversation with selected AI',
    color: 'bg-blue-500/10 text-blue-500 border-blue-500/30',
  },
  {
    id: 'parallel',
    name: 'Parallel Mode',
    shortName: 'Parallel',
    icon: <Zap className="h-3.5 w-3.5" />,
    description: 'Query multiple AIs simultaneously',
    color: 'bg-purple-500/10 text-purple-500 border-purple-500/30',
  },
  {
    id: 'discussion',
    name: 'Discussion Mode',
    shortName: 'Discuss',
    icon: <MessageSquare className="h-3.5 w-3.5" />,
    description: 'AI-to-AI debate and discussion',
    color: 'bg-green-500/10 text-green-500 border-green-500/30',
  },
  {
    id: 'consensus',
    name: 'Consensus Mode',
    shortName: 'Vote',
    icon: <Target className="h-3.5 w-3.5" />,
    description: 'Collective AI voting and agreement',
    color: 'bg-amber-500/10 text-amber-500 border-amber-500/30',
  },
  {
    id: 'delegation',
    name: 'Delegation Mode',
    shortName: 'Auto',
    icon: <GitBranch className="h-3.5 w-3.5" />,
    description: 'Automatic task assignment',
    color: 'bg-cyan-500/10 text-cyan-500 border-cyan-500/30',
  },
  {
    id: 'agent',
    name: 'Agent Mode',
    shortName: 'Agent',
    icon: <Bot className="h-3.5 w-3.5" />,
    description: 'Autonomous code agent',
    color: 'bg-rose-500/10 text-rose-500 border-rose-500/30',
  },
];

const ChatHeader = memo(function ChatHeader({
  title,
  isConnected,
  currentMode,
  onModeChange,
  onToggleSessionSidebar,
  onToggleCheckpoints,
  onCreateCheckpoint,
  onOpenSettings,
  onClear,
  onClose,
  showSessionSidebar = false,
  showCheckpoints = false,
  className = '',
}: ChatHeaderProps) {
  return (
    <div className={`flex flex-col border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 ${className}`}>
      {/* Top Row: Title and Actions */}
      <div className="flex items-center justify-between px-3 py-2">
        {/* Left: Logo and Title */}
        <div className="flex items-center gap-2 min-w-0">
          <div className={`h-7 w-7 rounded-lg flex items-center justify-center ${
            isConnected ? 'bg-primary/10' : 'bg-destructive/10'
          }`}>
            <Bot className={`h-4 w-4 ${isConnected ? 'text-primary' : 'text-destructive'}`} />
          </div>
          <div className="flex flex-col min-w-0">
            <h2 className="font-semibold text-sm truncate">{title}</h2>
            <div className="flex items-center gap-1.5">
              {isConnected ? (
                <span className="flex items-center gap-1 text-[10px] text-green-600 dark:text-green-400">
                  <Wifi className="h-2.5 w-2.5" />
                  <span>Connected</span>
                </span>
              ) : (
                <span className="flex items-center gap-1 text-[10px] text-red-500">
                  <WifiOff className="h-2.5 w-2.5" />
                  <span>Disconnected</span>
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Right: Action Buttons */}
        <div className="flex items-center gap-0.5">
          <button
            onClick={onToggleSessionSidebar}
            className={`p-1.5 rounded-md transition-colors ${
              showSessionSidebar
                ? 'bg-primary/10 text-primary'
                : 'hover:bg-muted text-muted-foreground hover:text-foreground'
            }`}
            title="Session history (Cmd+H)"
            aria-label="Toggle session history"
          >
            <PanelLeft className="h-4 w-4" />
          </button>
          <button
            onClick={onToggleCheckpoints}
            className={`p-1.5 rounded-md transition-colors ${
              showCheckpoints
                ? 'bg-primary/10 text-primary'
                : 'hover:bg-muted text-muted-foreground hover:text-foreground'
            }`}
            title="Checkpoints timeline"
            aria-label="Toggle checkpoints timeline"
          >
            <History className="h-4 w-4" />
          </button>
          <button
            onClick={onCreateCheckpoint}
            className="p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
            title="Create checkpoint"
            aria-label="Create checkpoint"
          >
            <Bookmark className="h-4 w-4" />
          </button>
          <button
            onClick={onOpenSettings}
            className="p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
            title="Chat settings"
            aria-label="Open chat settings"
          >
            <Settings className="h-4 w-4" />
          </button>
          <div className="w-px h-4 bg-border mx-1" />
          <button
            onClick={onClear}
            className="p-1.5 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
            title="Clear conversation"
            aria-label="Clear conversation"
          >
            <Trash2 className="h-4 w-4" />
          </button>
          <button
            onClick={onClose}
            className="p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
            title="Close sidebar (Cmd+L)"
            aria-label="Close sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Bottom Row: Mode Selector (Compact Tabs) */}
      <div className="flex px-2 pb-2 gap-1">
        {MODES.map((mode) => {
          const isActive = currentMode === mode.id;
          return (
            <button
              key={mode.id}
              onClick={() => onModeChange(mode.id)}
              className={`flex-1 flex items-center justify-center gap-1 px-2 py-1.5 rounded-md text-xs font-medium transition-all ${
                isActive
                  ? `${mode.color} border`
                  : 'hover:bg-muted/50 text-muted-foreground hover:text-foreground'
              }`}
              title={mode.description}
              aria-label={`Switch to ${mode.name}`}
            >
              {mode.icon}
              <span className="hidden sm:inline">{mode.shortName}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
});

export default ChatHeader;
