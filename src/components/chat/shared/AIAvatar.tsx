/**
 * AIAvatar - AI Provider Avatar Component
 * Performance optimized with React.memo
 */

import React, { memo, useMemo } from 'react';
import { Bot } from 'lucide-react';
import type { AIInfo } from '@/types/chat';

interface AIAvatarProps {
  ai: AIInfo | string;
  size?: 'sm' | 'md' | 'lg';
  showStatus?: boolean;
}

const AI_COLORS: Record<string, string> = {
  'gemini': 'bg-blue-500',
  'codex': 'bg-green-500',
  'ollama': 'bg-purple-500',
  'claude-code': 'bg-orange-500',
  'copilot': 'bg-indigo-500',
  'cursor-agent': 'bg-pink-500',
  'auto': 'bg-gradient-to-r from-blue-500 to-green-500',
  'broadcast': 'bg-gradient-to-r from-purple-500 to-pink-500'
};

const SIZE_CLASSES = {
  sm: 'h-6 w-6',
  md: 'h-8 w-8',
  lg: 'h-12 w-12'
} as const;

const ICON_SIZE_CLASSES = {
  sm: 'h-3 w-3',
  md: 'h-4 w-4',
  lg: 'h-6 w-6'
} as const;

const AIAvatarComponent: React.FC<AIAvatarProps> = ({
  ai,
  size = 'md',
  showStatus = false
}) => {
  // Memoize derived values to prevent recalculation
  const { aiId, isRunning, colorClass } = useMemo(() => {
    const id = typeof ai === 'string' ? ai : ai.id;
    const running = typeof ai === 'object' && ai.isRunning;
    const color = AI_COLORS[id] || 'bg-gray-500';
    return { aiId: id, isRunning: running, colorClass: color };
  }, [ai]);

  return (
    <div className="relative">
      <div className={`${SIZE_CLASSES[size]} rounded-full ${colorClass} flex items-center justify-center`}>
        <Bot className={`${ICON_SIZE_CLASSES[size]} text-white`} />
      </div>

      {showStatus && typeof ai === 'object' && (
        <div className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-background ${
          isRunning ? 'bg-green-500' : 'bg-gray-400'
        }`} />
      )}
    </div>
  );
};

// React.memo to prevent unnecessary re-renders
export const AIAvatar = memo(AIAvatarComponent, (prevProps, nextProps) => {
  const prevAiId = typeof prevProps.ai === 'string' ? prevProps.ai : prevProps.ai.id;
  const nextAiId = typeof nextProps.ai === 'string' ? nextProps.ai : nextProps.ai.id;
  const prevIsRunning = typeof prevProps.ai === 'object' ? prevProps.ai.isRunning : undefined;
  const nextIsRunning = typeof nextProps.ai === 'object' ? nextProps.ai.isRunning : undefined;

  return (
    prevAiId === nextAiId &&
    prevIsRunning === nextIsRunning &&
    prevProps.size === nextProps.size &&
    prevProps.showStatus === nextProps.showStatus
  );
});
