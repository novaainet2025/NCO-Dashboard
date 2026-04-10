/**
 * DiscussionHeader Component
 *
 * Header bar with session info and control buttons
 */

import React from 'react';
import { Play, Pause, Square, Clock, MessageSquare } from 'lucide-react';
import type { DiscussionSession } from '@/types/realtime-discussion';

interface DiscussionHeaderProps {
  session: DiscussionSession | null;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
}

export function DiscussionHeader({ session, onPause, onResume, onStop }: DiscussionHeaderProps) {
  if (!session) {
    return (
      <div className="p-4 border-b border-border bg-muted/20">
        <div className="flex items-center justify-center text-muted-foreground">
          <MessageSquare className="w-5 h-5 mr-2" />
          <span>No active discussion</span>
        </div>
      </div>
    );
  }

  const getStatusBadge = () => {
    switch (session.status) {
      case 'active':
        return <span className="px-2 py-1 bg-green-500/20 text-green-400 rounded text-xs font-medium">Active</span>;
      case 'paused':
        return <span className="px-2 py-1 bg-yellow-500/20 text-yellow-400 rounded text-xs font-medium">Paused</span>;
      case 'completed':
        return <span className="px-2 py-1 bg-gray-500/20 text-gray-400 rounded text-xs font-medium">Completed</span>;
      case 'failed':
        return <span className="px-2 py-1 bg-red-500/20 text-red-400 rounded text-xs font-medium">Failed</span>;
      default:
        return <span className="px-2 py-1 bg-blue-500/20 text-blue-400 rounded text-xs font-medium">Starting...</span>;
    }
  };

  const elapsedTime = session.startedAt
    ? Math.floor((Date.now() - session.startedAt) / 1000)
    : 0;
  const minutes = Math.floor(elapsedTime / 60);
  const seconds = elapsedTime % 60;

  return (
    <div className="p-4 border-b border-border bg-muted/20">
      <div className="flex items-center justify-between mb-3">
        <div className="flex-1 min-w-0">
          <h2 className="text-lg font-semibold truncate">{session.topic}</h2>
          <div className="flex items-center gap-3 mt-1 text-sm text-muted-foreground">
            <span className="flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {minutes}:{seconds.toString().padStart(2, '0')}
            </span>
            <span>
              Round {session.currentRound}/{session.totalRounds}
            </span>
            {session.currentSpeaker && (
              <span className="text-primary font-medium">
                Speaking: {session.currentSpeaker}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 ml-4">
          {getStatusBadge()}
          {session.status === 'active' && (
            <button
              onClick={onPause}
              className="p-2 bg-yellow-600 hover:bg-yellow-700 text-white rounded-lg transition-colors"
              title="Pause discussion"
            >
              <Pause className="w-4 h-4" />
            </button>
          )}
          {session.status === 'paused' && (
            <button
              onClick={onResume}
              className="p-2 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors"
              title="Resume discussion"
            >
              <Play className="w-4 h-4" />
            </button>
          )}
          {(session.status === 'active' || session.status === 'paused') && (
            <button
              onClick={onStop}
              className="p-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors"
              title="Stop discussion"
            >
              <Square className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
