/**
 * MessageList Component
 *
 * Displays discussion messages with AI avatars and timestamps
 * Features:
 * - Copy individual messages
 * - Copy all messages
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Bot, User as UserIcon, Copy, Check, ClipboardList } from 'lucide-react';
import type { DiscussionMessage } from '@/types/realtime-discussion';

interface MessageListProps {
  messages: DiscussionMessage[];
}

export function MessageList({ messages }: MessageListProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Copy single message
  const copyMessage = useCallback((msg: DiscussionMessage) => {
    const text = `[${msg.ai || 'User'}] ${new Date(msg.timestamp).toLocaleTimeString()}\n${msg.content}`;
    navigator.clipboard.writeText(text).then(() => {
      setCopiedMsgId(msg.id);
      setTimeout(() => setCopiedMsgId(null), 2000);
    });
  }, []);

  // Copy all messages
  const copyAllMessages = useCallback(() => {
    const text = messages.map(msg =>
      `[${msg.ai || 'User'}] (${new Date(msg.timestamp).toLocaleTimeString()})\n${msg.content}`
    ).join('\n\n---\n\n');
    navigator.clipboard.writeText(text).then(() => {
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 2000);
    });
  }, [messages]);

  if (messages.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-muted-foreground">
        <div className="text-center">
          <Bot className="w-12 h-12 mx-auto mb-3 opacity-50" />
          <p className="text-sm">Discussion will appear here</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 space-y-4">
      {/* Copy All Button */}
      {messages.length > 0 && (
        <div className="flex justify-end sticky top-0 z-10 bg-background/80 backdrop-blur-sm pb-2">
          <button
            onClick={copyAllMessages}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-muted hover:bg-muted/80 rounded-lg transition-colors"
            title="Copy all messages"
          >
            {copiedAll ? <Check className="w-3.5 h-3.5 text-green-500" /> : <ClipboardList className="w-3.5 h-3.5" />}
            {copiedAll ? '복사됨!' : '전체 복사'}
          </button>
        </div>
      )}

      {messages.map(message => (
        <div
          key={message.id}
          className={`flex gap-3 group ${message.role === 'user' ? 'flex-row-reverse' : ''}`}
        >
          {/* Avatar */}
          <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-medium ${
            message.role === 'user' ? 'bg-primary' : getAIColor(message.ai)
          }`}>
            {message.role === 'user' ? (
              <UserIcon className="w-4 h-4" />
            ) : (
              <Bot className="w-4 h-4" />
            )}
          </div>

          {/* Message Bubble */}
          <div className={`flex-1 min-w-0 ${message.role === 'user' ? 'text-right' : ''}`}>
            <div className={`flex items-center gap-2 mb-1 ${message.role === 'user' ? 'justify-end' : ''}`}>
              <span className="text-xs font-medium">
                {message.role === 'user' ? 'You' : message.ai}
              </span>
              {message.round !== undefined && (
                <span className="text-xs text-muted-foreground">
                  Round {message.round}, Turn {message.turnNumber}
                </span>
              )}
              <span className="text-xs text-muted-foreground">
                {new Date(message.timestamp).toLocaleTimeString()}
              </span>
              {/* Copy single message button - always visible */}
              <button
                onClick={() => copyMessage(message)}
                className="p-1 hover:bg-muted rounded transition-colors"
                title="Copy message"
              >
                {copiedMsgId === message.id ? (
                  <Check className="w-3 h-3 text-green-500" />
                ) : (
                  <Copy className="w-3 h-3 text-muted-foreground hover:text-foreground" />
                )}
              </button>
            </div>
            <div className={`inline-block max-w-full px-4 py-2 rounded-lg ${
              message.role === 'user'
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted'
            }`}>
              <p className="text-sm whitespace-pre-wrap break-words">{message.content}</p>
            </div>

            {/* Metadata indicators */}
            {message.metadata?.isIntervention && (
              <div className="mt-1 text-xs text-yellow-500 flex items-center gap-1">
                <span className="font-medium">Intervention</span>
              </div>
            )}
            {message.metadata?.sentiment && (
              <div className="mt-1 text-xs text-muted-foreground">
                Sentiment: {message.metadata.sentiment}
              </div>
            )}
          </div>
        </div>
      ))}
      <div ref={messagesEndRef} />
    </div>
  );
}

function getAIColor(ai?: string): string {
  const colors: Record<string, string> = {
    'claude-code': 'bg-purple-500',
    'gemini': 'bg-blue-500',
    'gemini-api': 'bg-cyan-500',
    'codex': 'bg-green-500',
    'ollama': 'bg-orange-500',
    'copilot': 'bg-yellow-500',
    'cursor-agent': 'bg-pink-500',
    'aider': 'bg-red-500',
    'opencode': 'bg-indigo-500',
  };
  return colors[ai || ''] || 'bg-gray-500';
}
