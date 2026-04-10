/**
 * VibeVersionHistory - Visual timeline showing project version history
 *
 * Displays checkpoints and branch events in a vertical timeline.
 * Each entry shows: timestamp, description, file count, branch info.
 */

import { memo, useState } from 'react';
import {
  Clock,
  GitBranch,
  GitMerge,
  ChevronDown,
  ChevronRight,
  RotateCcw,
  Trash2,
  History,
} from 'lucide-react';
import type { VersionHistoryEntry } from '@/lib/vibe/branch-manager';
import type { CheckpointMeta } from '@/stores/vibe-store';

// ============================================================================
// Types
// ============================================================================

interface VibeVersionHistoryProps {
  history?: VersionHistoryEntry[];
  checkpoints?: CheckpointMeta[];
  onRestoreCheckpoint?: (checkpointId: string) => void;
  onDeleteCheckpoint?: (checkpointId: string) => void;
}

// ============================================================================
// Helpers
// ============================================================================

function formatTimeAgo(timestamp: number): string {
  const diff = Date.now() - timestamp;
  const seconds = Math.floor(diff / 1000);
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function getEventIcon(type: VersionHistoryEntry['type']) {
  switch (type) {
    case 'checkpoint':
      return <Clock className="w-3.5 h-3.5 text-blue-400" />;
    case 'branch-create':
      return <GitBranch className="w-3.5 h-3.5 text-green-400" />;
    case 'branch-switch':
      return <GitBranch className="w-3.5 h-3.5 text-yellow-400" />;
    case 'branch-merge':
      return <GitMerge className="w-3.5 h-3.5 text-purple-400" />;
    default:
      return <History className="w-3.5 h-3.5 text-gray-400" />;
  }
}

// ============================================================================
// Sub-Components
// ============================================================================

const HistoryEntry = memo(({
  entry,
  onRestore,
  onDelete,
}: {
  entry: VersionHistoryEntry;
  onRestore?: () => void;
  onDelete?: () => void;
}) => {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="relative pl-6">
      {/* Timeline connector */}
      <div className="absolute left-[11px] top-0 bottom-0 w-px bg-white/10" />
      {/* Timeline dot */}
      <div className="absolute left-1 top-2.5 w-[14px] h-[14px] rounded-full bg-[#1a1a2e] border border-white/20 flex items-center justify-center">
        <div className="w-1.5 h-1.5 rounded-full bg-blue-400" />
      </div>

      <div className="pb-3">
        <button
          onClick={() => setExpanded(!expanded)}
          className="flex items-center gap-2 w-full text-left hover:bg-white/5 rounded px-2 py-1.5 transition-colors"
        >
          {expanded
            ? <ChevronDown className="w-3 h-3 text-gray-500 flex-shrink-0" />
            : <ChevronRight className="w-3 h-3 text-gray-500 flex-shrink-0" />
          }
          {getEventIcon(entry.type)}
          <span className="text-xs text-gray-300 truncate flex-1">{entry.description}</span>
          <span className="text-[10px] text-gray-500 flex-shrink-0">{formatTimeAgo(entry.timestamp)}</span>
        </button>

        {expanded && (
          <div className="ml-5 mt-1 space-y-1">
            <div className="text-[10px] text-gray-500">
              Branch: {entry.branchName} | Files: {entry.fileCount}
            </div>
            {entry.checkpointId && (
              <div className="flex items-center gap-2 mt-1">
                {onRestore && (
                  <button
                    onClick={onRestore}
                    className="flex items-center gap-1 text-[10px] text-blue-400 hover:text-blue-300 transition-colors"
                  >
                    <RotateCcw className="w-3 h-3" /> Restore
                  </button>
                )}
                {onDelete && (
                  <button
                    onClick={onDelete}
                    className="flex items-center gap-1 text-[10px] text-red-400 hover:text-red-300 transition-colors"
                  >
                    <Trash2 className="w-3 h-3" /> Delete
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
});
HistoryEntry.displayName = 'HistoryEntry';

// ============================================================================
// Main Component
// ============================================================================

export const VibeVersionHistory = memo(({
  history = [],
  checkpoints = [],
  onRestoreCheckpoint,
  onDeleteCheckpoint,
}: VibeVersionHistoryProps) => {
  // Merge history entries and checkpoints into unified timeline
  const allEntries: VersionHistoryEntry[] = [
    ...history,
    ...checkpoints.map((cp): VersionHistoryEntry => ({
      id: cp.id,
      type: 'checkpoint',
      branchId: 'main',
      branchName: 'main',
      checkpointId: cp.id,
      description: cp.description || `Checkpoint (${cp.fileCount} files)`,
      fileCount: cp.fileCount,
      timestamp: cp.timestamp,
    })),
  ].sort((a, b) => b.timestamp - a.timestamp);

  if (allEntries.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-gray-500 text-xs p-4">
        <History className="w-8 h-8 mb-2 opacity-30" />
        <p>No version history yet</p>
        <p className="text-[10px] mt-1">Checkpoints will appear here</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-2 px-3 py-2 border-b border-white/10">
        <History className="w-4 h-4 text-blue-400" />
        <span className="text-xs font-medium text-gray-300">Version History</span>
        <span className="text-[10px] text-gray-500">({allEntries.length})</span>
      </div>
      <div className="flex-1 overflow-y-auto p-2">
        {allEntries.map(entry => (
          <HistoryEntry
            key={entry.id}
            entry={entry}
            onRestore={entry.checkpointId && onRestoreCheckpoint
              ? () => onRestoreCheckpoint(entry.checkpointId!)
              : undefined
            }
            onDelete={entry.checkpointId && onDeleteCheckpoint
              ? () => onDeleteCheckpoint(entry.checkpointId!)
              : undefined
            }
          />
        ))}
      </div>
    </div>
  );
});

VibeVersionHistory.displayName = 'VibeVersionHistory';
export default VibeVersionHistory;
