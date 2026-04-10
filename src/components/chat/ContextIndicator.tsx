/**
 * ContextIndicator - File Context Display Component
 * Shows current file context, selection range, and allows clearing/changing context
 */

import React from 'react';
import { FileText, X, Code, MapPin } from 'lucide-react';

export interface FileContext {
  filePath: string;
  fileName: string;
  language?: string;
  selectionRange?: {
    startLine: number;
    endLine: number;
  };
  content?: string;
}

interface ContextIndicatorProps {
  context: FileContext | null;
  onClear?: () => void;
  onChange?: () => void;
  className?: string;
}

export default function ContextIndicator({
  context,
  onClear,
  onChange,
  className = '',
}: ContextIndicatorProps) {
  if (!context) {
    return null;
  }

  // Get file icon based on language
  const getFileIcon = (language?: string) => {
    if (!language) return <FileText className="h-4 w-4" />;

    const iconMap: Record<string, string> = {
      javascript: '🟨',
      typescript: '🔷',
      python: '🐍',
      java: '☕',
      go: '🐹',
      rust: '🦀',
      html: '🌐',
      css: '🎨',
      json: '📋',
      markdown: '📝',
    };

    return iconMap[language.toLowerCase()] || <Code className="h-4 w-4" />;
  };

  // Format selection range
  const formatRange = (range: { startLine: number; endLine: number }) => {
    if (range.startLine === range.endLine) {
      return `Line ${range.startLine}`;
    }
    return `Lines ${range.startLine}-${range.endLine}`;
  };

  // Get short path (last 2 segments)
  const getShortPath = (path: string) => {
    const parts = path.split('/');
    if (parts.length <= 2) return path;
    return `.../${parts.slice(-2).join('/')}`;
  };

  return (
    <div
      className={`flex items-center gap-2 p-3 bg-muted/50 border border-border rounded-lg ${className}`}
    >
      {/* File icon */}
      <div className="flex-shrink-0 text-xl">
        {getFileIcon(context.language)}
      </div>

      {/* File info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="font-medium text-sm truncate" title={context.filePath}>
            {context.fileName}
          </span>
          {context.language && (
            <span className="text-xs px-1.5 py-0.5 bg-primary/10 text-primary rounded">
              {context.language}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground mt-1">
          <span className="truncate" title={context.filePath}>
            {getShortPath(context.filePath)}
          </span>
          {context.selectionRange && (
            <>
              <span>•</span>
              <span className="flex items-center gap-1">
                <MapPin className="h-3 w-3" />
                {formatRange(context.selectionRange)}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-1">
        {onChange && (
          <button
            onClick={onChange}
            className="p-1.5 hover:bg-muted rounded transition-colors"
            title="Change context"
          >
            <FileText className="h-4 w-4" />
          </button>
        )}
        {onClear && (
          <button
            onClick={onClear}
            className="p-1.5 hover:bg-destructive/10 text-destructive hover:text-destructive rounded transition-colors"
            title="Clear context"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Context Preview - Shows content preview with selection highlight
 */
interface ContextPreviewProps {
  context: FileContext;
  maxLines?: number;
  className?: string;
}

export function ContextPreview({
  context,
  maxLines = 10,
  className = '',
}: ContextPreviewProps) {
  if (!context.content) {
    return null;
  }

  const lines = context.content.split('\n');
  const displayLines = lines.slice(0, maxLines);
  const hasMore = lines.length > maxLines;

  return (
    <div className={`rounded-lg border border-border overflow-hidden ${className}`}>
      <div className="flex items-center justify-between px-3 py-2 bg-muted border-b">
        <span className="text-xs font-medium">Context Preview</span>
        <span className="text-xs text-muted-foreground">
          {context.fileName}
          {context.selectionRange &&
            ` (${context.selectionRange.endLine - context.selectionRange.startLine + 1} lines)`}
        </span>
      </div>
      <pre className="p-3 text-xs font-mono overflow-x-auto bg-background max-h-[200px] overflow-y-auto">
        {displayLines.map((line, index) => {
          const lineNumber = index + 1;
          const isInSelection =
            context.selectionRange &&
            lineNumber >= context.selectionRange.startLine &&
            lineNumber <= context.selectionRange.endLine;

          return (
            <div
              key={index}
              className={`${
                isInSelection ? 'bg-primary/10 border-l-2 border-primary pl-2 -ml-2' : ''
              }`}
            >
              <span className="text-muted-foreground mr-4 select-none">
                {String(lineNumber).padStart(3, ' ')}
              </span>
              <span>{line}</span>
            </div>
          );
        })}
        {hasMore && (
          <div className="text-muted-foreground italic mt-2">
            ... {lines.length - maxLines} more lines
          </div>
        )}
      </pre>
    </div>
  );
}
