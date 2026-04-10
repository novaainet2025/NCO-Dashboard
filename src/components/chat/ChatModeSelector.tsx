/**
 * ChatModeSelector - Mode Selection Component for UnifiedChatInterface
 */

import React from 'react';
import { User, Zap, MessageSquare, Target, GitBranch, Bot, Sparkles, Workflow } from 'lucide-react';

export type ChatMode = 'individual' | 'parallel' | 'discussion' | 'consensus' | 'delegation' | 'agent' | 'unified' | 'workflow';

interface ChatModeSelectorProps {
  currentMode: ChatMode;
  onModeChange: (mode: ChatMode) => void;
}

const MODES: Array<{
  id: ChatMode;
  name: string;
  icon: React.ReactNode;
  description: string;
  color: string;
}> = [
  {
    id: 'individual',
    name: 'Individual',
    icon: <User className="h-4 w-4" />,
    description: '1:1 chat with a single AI',
    color: 'bg-blue-500'
  },
  {
    id: 'parallel',
    name: 'Parallel',
    icon: <Zap className="h-4 w-4" />,
    description: 'Multiple AIs respond simultaneously',
    color: 'bg-green-500'
  },
  {
    id: 'discussion',
    name: 'Discussion',
    icon: <MessageSquare className="h-4 w-4" />,
    description: 'AIs debate and discuss a topic',
    color: 'bg-purple-500'
  },
  {
    id: 'consensus',
    name: 'Consensus',
    icon: <Target className="h-4 w-4" />,
    description: 'AIs vote to reach agreement',
    color: 'bg-orange-500'
  },
  {
    id: 'delegation',
    name: 'Delegation',
    icon: <GitBranch className="h-4 w-4" />,
    description: 'Auto-delegate tasks to best AI',
    color: 'bg-pink-500'
  },
  {
    id: 'agent',
    name: 'Agent',
    icon: <Bot className="h-4 w-4" />,
    description: 'Autonomous agents with tool access',
    color: 'bg-orange-500'
  },
  {
    id: 'unified',
    name: 'Unified',
    icon: <Sparkles className="h-4 w-4" />,
    description: '자연어로 모드 자동 감지, 모든 AI 동시 사용',
    color: 'bg-gradient-to-r from-purple-500 to-blue-500'
  }
];

export const ChatModeSelector: React.FC<ChatModeSelectorProps> = ({
  currentMode,
  onModeChange
}) => {
  return (
    <div className="border-b bg-muted/30 p-3" data-testid="chat-mode-selector">
      <div className="mb-2">
        <span className="text-xs font-medium text-muted-foreground">Chat Mode</span>
      </div>

      <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
        {MODES.map((mode) => (
          <button
            key={mode.id}
            onClick={() => onModeChange(mode.id)}
            className={`flex flex-col items-center gap-1 p-3 rounded-lg transition-all ${
              currentMode === mode.id
                ? `${mode.color} text-white shadow-lg scale-105`
                : 'bg-background hover:bg-muted'
            }`}
            title={mode.description}
            data-testid={`chat-mode-${mode.id}`}
            aria-pressed={currentMode === mode.id}
          >
            <div className={currentMode === mode.id ? 'text-white' : 'text-muted-foreground'}>
              {mode.icon}
            </div>
            <span className="text-xs font-medium">{mode.name}</span>
          </button>
        ))}
      </div>

      {/* Mode Description */}
      <div className="mt-2 p-2 bg-muted/50 rounded-lg">
        <p className="text-xs text-muted-foreground">
          {MODES.find(m => m.id === currentMode)?.description}
        </p>
      </div>
    </div>
  );
};
