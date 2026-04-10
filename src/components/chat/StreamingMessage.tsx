/**
 * StreamingMessage Component
 * Displays AI response with token-by-token streaming, tool calls, and code blocks
 * Inspired by Cursor, Claude Code, and Gemini CLI patterns
 */

import React, { memo, useMemo } from 'react';
import { Bot, Loader2, Clock, Zap } from 'lucide-react';
import type { ToolCall, CodeBlock as CodeBlockType } from '@/lib/streaming-engine';
import ToolCallBlock from './ToolCallBlock';
import StreamingCodeBlock from './StreamingCodeBlock';
import DOMPurify from 'dompurify';

export interface StreamingMessageProps {
  content: string;
  displayContent: string;
  isStreaming: boolean;
  toolCalls?: ToolCall[];
  codeBlocks?: CodeBlockType[];
  thinkingContent?: string;
  ai?: string;
  ttft?: number | null;
  error?: string | null;
  onApplyCode?: (code: string, language: string, filePath?: string) => void;
  onDiffCode?: (code: string, language: string, filePath?: string) => void;
  className?: string;
}

// Parse content to extract code blocks and regular text
function parseContent(content: string): Array<{ type: 'text' | 'code'; content: string; language?: string }> {
  const parts: Array<{ type: 'text' | 'code'; content: string; language?: string }> = [];
  const codeBlockRegex = /```(\w+)?\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match;

  while ((match = codeBlockRegex.exec(content)) !== null) {
    // Add text before code block
    if (match.index > lastIndex) {
      const text = content.substring(lastIndex, match.index).trim();
      if (text) {
        parts.push({ type: 'text', content: text });
      }
    }

    // Add code block
    parts.push({
      type: 'code',
      content: match[2],
      language: match[1] || 'text',
    });

    lastIndex = match.index + match[0].length;
  }

  // Add remaining text
  if (lastIndex < content.length) {
    const text = content.substring(lastIndex).trim();
    if (text) {
      parts.push({ type: 'text', content: text });
    }
  }

  return parts;
}

// Render inline markdown
function renderInlineMarkdown(text: string): React.ReactNode {
  const parts: React.ReactNode[] = [];
  let currentText = text;
  let key = 0;

  // Bold: **text**
  currentText = currentText.replace(/\*\*([^*]+)\*\*/g, (_, p1) => `<strong>${p1}</strong>`);

  // Italic: *text*
  currentText = currentText.replace(/\*([^*]+)\*/g, (_, p1) => `<em>${p1}</em>`);

  // Inline code: `code`
  const inlineCodeRegex = /`([^`]+)`/g;
  let lastIndex = 0;
  let match;

  while ((match = inlineCodeRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(
        <span key={`text-${key++}`} dangerouslySetInnerHTML={{
          __html: DOMPurify.sanitize(text.substring(lastIndex, match.index)
            .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
            .replace(/\*([^*]+)\*/g, '<em>$1</em>'))
        }} />
      );
    }
    parts.push(
      <code
        key={`code-${key++}`}
        className="px-1.5 py-0.5 bg-muted rounded text-sm font-mono text-primary"
      >
        {match[1]}
      </code>
    );
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    parts.push(
      <span key={`text-${key++}`} dangerouslySetInnerHTML={{
        __html: DOMPurify.sanitize(text.substring(lastIndex)
          .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
          .replace(/\*([^*]+)\*/g, '<em>$1</em>'))
      }} />
    );
  }

  return parts.length > 0 ? parts : text;
}

const StreamingMessage = memo(function StreamingMessage({
  content,
  displayContent,
  isStreaming,
  toolCalls = [],
  codeBlocks = [],
  thinkingContent,
  ai,
  ttft,
  error,
  onApplyCode,
  onDiffCode,
  className = '',
}: StreamingMessageProps) {
  // Parse displayed content into parts
  const contentParts = useMemo(() => parseContent(displayContent), [displayContent]);

  // Count active tool calls
  const activeToolCalls = toolCalls.filter(t => t.status === 'running').length;

  return (
    <div className={`flex gap-3 justify-start animate-fade-in ${className}`}>
      {/* AI Avatar */}
      <div className="flex-shrink-0">
        <div className={`h-8 w-8 rounded-full flex items-center justify-center ${
          error ? 'bg-red-100 dark:bg-red-900/50' :
          isStreaming ? 'bg-primary/20' :
          'bg-primary/10'
        }`}>
          {isStreaming ? (
            <Loader2 className="h-4 w-4 text-primary animate-spin" />
          ) : (
            <Bot className={`h-4 w-4 ${error ? 'text-red-500' : 'text-primary'}`} />
          )}
        </div>
      </div>

      {/* Message Content */}
      <div className="flex flex-col items-start max-w-[85%] min-w-0">
        {/* AI Name and Metrics */}
        <div className="flex items-center gap-2 mb-1">
          {ai && (
            <span className="text-xs font-medium text-primary capitalize">{ai}</span>
          )}
          {ttft !== null && ttft !== undefined && (
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <Zap className="h-3 w-3" />
              {ttft}ms
            </span>
          )}
        </div>

        {/* Thinking/Reasoning (Claude Code style) */}
        {thinkingContent && (
          <div className="mb-2 p-2 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg">
            <div className="flex items-center gap-2 mb-1">
              <Clock className="h-3 w-3 text-yellow-600 dark:text-yellow-400" />
              <span className="text-xs font-medium text-yellow-700 dark:text-yellow-300">Thinking...</span>
            </div>
            <p className="text-xs text-yellow-600 dark:text-yellow-400 italic">
              {thinkingContent}
            </p>
          </div>
        )}

        {/* Active Tool Calls (Claude Code style) */}
        {toolCalls.length > 0 && (
          <div className="mb-2 space-y-2 w-full">
            {toolCalls.map((toolCall) => (
              <ToolCallBlock key={toolCall.id} toolCall={toolCall} />
            ))}
          </div>
        )}

        {/* Message Bubble */}
        <div className={`rounded-2xl px-4 py-3 ${
          error ? 'bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800' :
          'bg-muted'
        }`}>
          {/* Content Parts */}
          <div className="text-sm space-y-3">
            {contentParts.length > 0 ? (
              contentParts.map((part, index) => (
                part.type === 'code' ? (
                  <StreamingCodeBlock
                    key={`code-${index}`}
                    code={part.content}
                    language={part.language || 'text'}
                    isComplete={!isStreaming || index < contentParts.length - 1}
                    onApply={onApplyCode}
                    onDiff={onDiffCode}
                  />
                ) : (
                  <div key={`text-${index}`} className="whitespace-pre-wrap break-words">
                    {renderInlineMarkdown(part.content)}
                  </div>
                )
              ))
            ) : (
              <div className="whitespace-pre-wrap break-words">
                {displayContent || (isStreaming ? '' : 'No content')}
              </div>
            )}

            {/* Typing cursor */}
            {isStreaming && (
              <span className="inline-block w-2 h-4 ml-0.5 bg-primary animate-pulse" />
            )}
          </div>

          {/* Error Message */}
          {error && (
            <div className="mt-2 text-xs text-red-600 dark:text-red-400">
              {error}
            </div>
          )}
        </div>

        {/* Status Footer */}
        <div className="flex items-center gap-2 mt-1 px-2">
          {isStreaming && (
            <span className="text-xs text-muted-foreground animate-pulse">
              {activeToolCalls > 0
                ? `Running ${activeToolCalls} tool${activeToolCalls > 1 ? 's' : ''}...`
                : 'Generating...'}
            </span>
          )}
          {!isStreaming && content && (
            <span className="text-xs text-muted-foreground">
              {content.length} chars
            </span>
          )}
        </div>
      </div>
    </div>
  );
});

export default StreamingMessage;
