/**
 * ParticipantList Component
 *
 * Displays list of AI participants in the discussion with their status
 */

import React from 'react';
import { User, Circle } from 'lucide-react';
import type { Participant } from '@/types/realtime-discussion';

interface ParticipantListProps {
  participants: Participant[];
}

export function ParticipantList({ participants }: ParticipantListProps) {
  const getStatusColor = (status: Participant['status']) => {
    switch (status) {
      case 'speaking':
        return 'bg-green-500';
      case 'thinking':
        return 'bg-yellow-500';
      case 'listening':
        return 'bg-blue-500';
      case 'completed':
        return 'bg-gray-500';
      case 'failed':
        return 'bg-red-500';
      default:
        return 'bg-gray-400';
    }
  };

  const getStatusText = (status: Participant['status']) => {
    switch (status) {
      case 'speaking':
        return 'Speaking';
      case 'thinking':
        return 'Thinking...';
      case 'listening':
        return 'Listening';
      case 'completed':
        return 'Done';
      case 'failed':
        return 'Error';
      default:
        return 'Idle';
    }
  };

  return (
    <div className="p-4 space-y-2">
      <h3 className="text-sm font-semibold text-muted-foreground uppercase mb-3 flex items-center gap-2">
        <User className="w-4 h-4" />
        Participants ({participants.length})
      </h3>

      {participants.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground text-sm">
          No participants yet
        </div>
      ) : (
        <div className="space-y-2">
          {participants.map(participant => (
            <div
              key={participant.ai}
              className="p-3 bg-muted/30 hover:bg-muted/50 rounded-lg transition-colors border border-border/50"
            >
              <div className="flex items-start justify-between mb-2">
                <div className="flex items-center gap-2">
                  <div className={`w-2 h-2 rounded-full ${getStatusColor(participant.status)}`} />
                  <span className="font-medium text-sm">{participant.ai}</span>
                </div>
                <span className="text-xs text-muted-foreground">
                  {getStatusText(participant.status)}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs text-muted-foreground">
                <div className="text-center">
                  <div className="font-medium text-foreground">{participant.turnCount}</div>
                  <div>Turns</div>
                </div>
                <div className="text-center">
                  <div className="font-medium text-foreground">{participant.messageCount}</div>
                  <div>Messages</div>
                </div>
                <div className="text-center">
                  <div className="font-medium text-foreground">
                    {participant.totalTokens ? Math.round(participant.totalTokens / 1000) + 'k' : '0'}
                  </div>
                  <div>Tokens</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
