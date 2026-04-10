import { useMemo, useState } from 'react';
import { ChevronRight, ChevronDown } from 'lucide-react';

export interface DiffViewProps {
  original: string;
  modified: string;
  language?: string;
  isStreaming?: boolean;
  mode?: 'inline' | 'side-by-side';
}

interface DiffLine {
  type: 'added' | 'removed' | 'unchanged';
  content: string;
  lineNumber: number;
  oldLineNumber?: number;
  newLineNumber?: number;
}

/**
 * Simple diff algorithm using Myers' algorithm concept
 * Returns array of diff lines with their types
 */
function computeDiff(original: string, modified: string): DiffLine[] {
  const originalLines = original.split('\n');
  const modifiedLines = modified.split('\n');
  const diffLines: DiffLine[] = [];

  let oldIndex = 0;
  let newIndex = 0;
  let lineNumber = 1;

  // Simple line-by-line diff
  while (oldIndex < originalLines.length || newIndex < modifiedLines.length) {
    const oldLine = originalLines[oldIndex];
    const newLine = modifiedLines[newIndex];

    if (oldIndex >= originalLines.length) {
      // Only new lines remain
      diffLines.push({
        type: 'added',
        content: newLine,
        lineNumber: lineNumber++,
        newLineNumber: newIndex + 1,
      });
      newIndex++;
    } else if (newIndex >= modifiedLines.length) {
      // Only old lines remain
      diffLines.push({
        type: 'removed',
        content: oldLine,
        lineNumber: lineNumber++,
        oldLineNumber: oldIndex + 1,
      });
      oldIndex++;
    } else if (oldLine === newLine) {
      // Lines are the same
      diffLines.push({
        type: 'unchanged',
        content: oldLine,
        lineNumber: lineNumber++,
        oldLineNumber: oldIndex + 1,
        newLineNumber: newIndex + 1,
      });
      oldIndex++;
      newIndex++;
    } else {
      // Lines are different - look ahead to determine if it's a change or add/remove
      const oldInNew = modifiedLines.slice(newIndex).indexOf(oldLine);
      const newInOld = originalLines.slice(oldIndex).indexOf(newLine);

      if (oldInNew >= 0 && (newInOld === -1 || oldInNew < newInOld)) {
        // Old line appears later in new, so these are additions
        diffLines.push({
          type: 'added',
          content: newLine,
          lineNumber: lineNumber++,
          newLineNumber: newIndex + 1,
        });
        newIndex++;
      } else if (newInOld >= 0) {
        // New line appears later in old, so this is a removal
        diffLines.push({
          type: 'removed',
          content: oldLine,
          lineNumber: lineNumber++,
          oldLineNumber: oldIndex + 1,
        });
        oldIndex++;
      } else {
        // Lines are different and don't appear elsewhere - show as removed and added
        diffLines.push({
          type: 'removed',
          content: oldLine,
          lineNumber: lineNumber++,
          oldLineNumber: oldIndex + 1,
        });
        diffLines.push({
          type: 'added',
          content: newLine,
          lineNumber: lineNumber++,
          newLineNumber: newIndex + 1,
        });
        oldIndex++;
        newIndex++;
      }
    }
  }

  return diffLines;
}

/**
 * Inline diff view component
 * Shows additions in green and deletions in red with line numbers
 */
export default function DiffView({
  original,
  modified,
  language = 'text',
  isStreaming = false,
  mode = 'inline',
}: DiffViewProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);

  const diffLines = useMemo(() => {
    return computeDiff(original, modified);
  }, [original, modified]);

  const stats = useMemo(() => {
    const added = diffLines.filter(line => line.type === 'added').length;
    const removed = diffLines.filter(line => line.type === 'removed').length;
    const unchanged = diffLines.filter(line => line.type === 'unchanged').length;

    return { added, removed, unchanged, total: diffLines.length };
  }, [diffLines]);

  const renderInlineDiff = () => (
    <div className="font-mono text-xs overflow-auto">
      {diffLines.map((line, index) => {
        const bgColor =
          line.type === 'added'
            ? 'bg-green-900/30 hover:bg-green-900/40'
            : line.type === 'removed'
            ? 'bg-red-900/30 hover:bg-red-900/40'
            : 'bg-transparent hover:bg-gray-800/50';

        const borderColor =
          line.type === 'added'
            ? 'border-l-2 border-green-500'
            : line.type === 'removed'
            ? 'border-l-2 border-red-500'
            : 'border-l-2 border-transparent';

        const textColor =
          line.type === 'added'
            ? 'text-green-100'
            : line.type === 'removed'
            ? 'text-red-100'
            : 'text-gray-300';

        const linePrefix =
          line.type === 'added' ? '+' : line.type === 'removed' ? '-' : ' ';

        return (
          <div
            key={index}
            className={`flex items-start ${bgColor} ${borderColor} transition-colors`}
          >
            {/* Line Number */}
            <div className="flex-shrink-0 w-12 px-2 py-1 text-gray-500 text-right select-none">
              {line.type === 'removed'
                ? line.oldLineNumber
                : line.type === 'added'
                ? line.newLineNumber
                : line.oldLineNumber}
            </div>

            {/* Diff Symbol */}
            <div className="flex-shrink-0 w-6 py-1 text-center font-bold select-none">
              <span className={textColor}>{linePrefix}</span>
            </div>

            {/* Line Content */}
            <div className={`flex-1 py-1 pr-4 whitespace-pre ${textColor}`}>
              {line.content || ' '}
            </div>
          </div>
        );
      })}

      {isStreaming && (
        <div className="flex items-center gap-2 px-4 py-2 text-gray-400">
          <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
          <span className="text-xs">Streaming response...</span>
        </div>
      )}
    </div>
  );

  const renderSideBySideDiff = () => (
    <div className="grid grid-cols-2 gap-px bg-gray-700 font-mono text-xs overflow-auto">
      {/* Original */}
      <div className="bg-gray-900">
        <div className="sticky top-0 bg-gray-800 border-b border-gray-700 px-4 py-2 font-semibold text-gray-300">
          Original
        </div>
        <div>
          {diffLines
            .filter(line => line.type !== 'added')
            .map((line, index) => {
              const bgColor =
                line.type === 'removed'
                  ? 'bg-red-900/30 hover:bg-red-900/40'
                  : 'bg-transparent hover:bg-gray-800/50';

              return (
                <div
                  key={index}
                  className={`flex items-start ${bgColor} transition-colors`}
                >
                  <div className="flex-shrink-0 w-12 px-2 py-1 text-gray-500 text-right select-none">
                    {line.oldLineNumber}
                  </div>
                  <div className="flex-1 py-1 pr-4 whitespace-pre text-gray-300">
                    {line.content || ' '}
                  </div>
                </div>
              );
            })}
        </div>
      </div>

      {/* Modified */}
      <div className="bg-gray-900">
        <div className="sticky top-0 bg-gray-800 border-b border-gray-700 px-4 py-2 font-semibold text-gray-300">
          Modified
        </div>
        <div>
          {diffLines
            .filter(line => line.type !== 'removed')
            .map((line, index) => {
              const bgColor =
                line.type === 'added'
                  ? 'bg-green-900/30 hover:bg-green-900/40'
                  : 'bg-transparent hover:bg-gray-800/50';

              return (
                <div
                  key={index}
                  className={`flex items-start ${bgColor} transition-colors`}
                >
                  <div className="flex-shrink-0 w-12 px-2 py-1 text-gray-500 text-right select-none">
                    {line.newLineNumber}
                  </div>
                  <div className="flex-1 py-1 pr-4 whitespace-pre text-gray-300">
                    {line.content || ' '}
                  </div>
                </div>
              );
            })}
          {isStreaming && (
            <div className="flex items-center gap-2 px-4 py-2 text-gray-400">
              <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
              <span className="text-xs">Streaming response...</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="border-t border-gray-700">
      {/* Diff Header with Stats */}
      <div className="flex items-center justify-between px-4 py-2 bg-gray-800 border-b border-gray-700">
        <button
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="flex items-center gap-2 text-sm font-medium text-gray-300 hover:text-white transition-colors"
        >
          {isCollapsed ? <ChevronRight size={16} /> : <ChevronDown size={16} />}
          <span>Changes Preview</span>
        </button>

        <div className="flex items-center gap-4 text-xs">
          {stats.added > 0 && (
            <div className="flex items-center gap-1">
              <div className="w-3 h-3 rounded bg-green-500" />
              <span className="text-green-400">+{stats.added}</span>
            </div>
          )}
          {stats.removed > 0 && (
            <div className="flex items-center gap-1">
              <div className="w-3 h-3 rounded bg-red-500" />
              <span className="text-red-400">-{stats.removed}</span>
            </div>
          )}
          <span className="text-gray-500">
            {stats.total} line{stats.total !== 1 ? 's' : ''}
          </span>
        </div>
      </div>

      {/* Diff Content */}
      {!isCollapsed && (
        <div
          className="overflow-auto"
          style={{ maxHeight: '400px' }}
        >
          {mode === 'inline' ? renderInlineDiff() : renderSideBySideDiff()}
        </div>
      )}
    </div>
  );
}
