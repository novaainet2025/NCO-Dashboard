/**
 * VibeBranchManager - Branch management UI for vibe-coding
 *
 * Provides branch create/switch/delete UI.
 * Integrates with BranchManager for state management.
 */

import { memo, useState, useCallback } from 'react';
import {
  GitBranch,
  Plus,
  ChevronDown,
  Check,
  Trash2,
  Edit3,
  X,
} from 'lucide-react';
import type { VibeBranch } from '@/lib/vibe/branch-manager';

// ============================================================================
// Types
// ============================================================================

interface VibeBranchManagerProps {
  branches?: VibeBranch[];
  activeBranch?: VibeBranch | null;
  onSwitchBranch?: (branchId: string) => void;
  onCreateBranch?: (name: string, description?: string) => void;
  onDeleteBranch?: (branchId: string) => void;
  onRenameBranch?: (branchId: string, newName: string) => void;
  disabled?: boolean;
}

// ============================================================================
// Sub-Components
// ============================================================================

const BranchItem = memo(({
  branch,
  isActive,
  onSwitch,
  onDelete,
  onRename,
  disabled,
}: {
  branch: VibeBranch;
  isActive: boolean;
  onSwitch: () => void;
  onDelete: () => void;
  onRename?: (newName: string) => void;
  disabled?: boolean;
}) => {
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState(branch.name);

  const handleRenameSubmit = useCallback(() => {
    if (editName.trim() && editName !== branch.name && onRename) {
      onRename(editName.trim());
    }
    setEditing(false);
  }, [editName, branch.name, onRename]);

  return (
    <div className={`flex items-center gap-2 px-2 py-1.5 rounded text-xs transition-colors ${
      isActive ? 'bg-blue-500/10 border border-blue-500/20' : 'hover:bg-white/5'
    }`}>
      <GitBranch className={`w-3.5 h-3.5 flex-shrink-0 ${isActive ? 'text-blue-400' : 'text-gray-500'}`} />

      {editing ? (
        <div className="flex items-center gap-1 flex-1">
          <input
            type="text"
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleRenameSubmit();
              if (e.key === 'Escape') setEditing(false);
            }}
            className="flex-1 bg-white/5 border border-white/10 rounded px-1.5 py-0.5 text-xs text-gray-200 outline-none focus:border-blue-500/50"
            autoFocus
          />
          <button onClick={handleRenameSubmit} className="text-green-400 hover:text-green-300">
            <Check className="w-3 h-3" />
          </button>
          <button onClick={() => setEditing(false)} className="text-gray-500 hover:text-gray-300">
            <X className="w-3 h-3" />
          </button>
        </div>
      ) : (
        <>
          <button
            onClick={onSwitch}
            disabled={isActive || disabled}
            className="flex-1 text-left text-gray-300 truncate"
          >
            {branch.name}
          </button>
          {isActive && <Check className="w-3 h-3 text-blue-400 flex-shrink-0" />}
          {!isActive && onRename && (
            <button
              onClick={() => { setEditName(branch.name); setEditing(true); }}
              className="text-gray-600 hover:text-gray-400 transition-colors"
              disabled={disabled}
            >
              <Edit3 className="w-3 h-3" />
            </button>
          )}
          {!isActive && branch.name !== 'main' && (
            <button
              onClick={onDelete}
              className="text-gray-600 hover:text-red-400 transition-colors"
              disabled={disabled}
            >
              <Trash2 className="w-3 h-3" />
            </button>
          )}
        </>
      )}
    </div>
  );
});
BranchItem.displayName = 'BranchItem';

// ============================================================================
// Main Component
// ============================================================================

export const VibeBranchManager = memo(({
  branches = [],
  activeBranch = null,
  onSwitchBranch = () => {},
  onCreateBranch = () => {},
  onDeleteBranch = () => {},
  onRenameBranch,
  disabled,
}: VibeBranchManagerProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [showNewBranch, setShowNewBranch] = useState(false);
  const [newBranchName, setNewBranchName] = useState('');

  const handleCreateBranch = useCallback(() => {
    const name = newBranchName.trim();
    if (!name) return;

    // Validate name (no spaces, no special chars except dash/underscore)
    if (!/^[a-zA-Z0-9_-]+$/.test(name)) return;

    // Check duplicate
    if (branches.some(b => b.name === name)) return;

    onCreateBranch(name);
    setNewBranchName('');
    setShowNewBranch(false);
  }, [newBranchName, branches, onCreateBranch]);

  return (
    <div className="relative">
      {/* Branch Selector Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        disabled={disabled}
        className="flex items-center gap-1.5 px-2 py-1 rounded bg-white/5 border border-white/10 hover:bg-white/10 transition-colors text-xs text-gray-300 disabled:opacity-50"
      >
        <GitBranch className="w-3.5 h-3.5 text-blue-400" />
        <span className="max-w-[100px] truncate">{activeBranch?.name || 'main'}</span>
        <ChevronDown className={`w-3 h-3 text-gray-500 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {/* Dropdown */}
      {isOpen && (
        <>
          {/* Backdrop */}
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />

          <div className="absolute top-full left-0 mt-1 w-56 bg-[#1a1a2e] border border-white/10 rounded-lg shadow-xl z-50 overflow-hidden">
            {/* Branch List */}
            <div className="max-h-48 overflow-y-auto p-1">
              {branches.map(branch => (
                <BranchItem
                  key={branch.id}
                  branch={branch}
                  isActive={activeBranch?.id === branch.id}
                  onSwitch={() => { onSwitchBranch(branch.id); setIsOpen(false); }}
                  onDelete={() => onDeleteBranch(branch.id)}
                  onRename={onRenameBranch ? (name) => onRenameBranch(branch.id, name) : undefined}
                  disabled={disabled}
                />
              ))}
            </div>

            {/* Divider */}
            <div className="border-t border-white/10" />

            {/* New Branch */}
            {showNewBranch ? (
              <div className="p-2 space-y-2">
                <input
                  type="text"
                  value={newBranchName}
                  onChange={(e) => setNewBranchName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleCreateBranch();
                    if (e.key === 'Escape') setShowNewBranch(false);
                  }}
                  placeholder="branch-name"
                  className="w-full bg-white/5 border border-white/10 rounded px-2 py-1 text-xs text-gray-200 placeholder-gray-600 outline-none focus:border-blue-500/50"
                  autoFocus
                />
                <div className="flex items-center gap-1">
                  <button
                    onClick={handleCreateBranch}
                    disabled={!newBranchName.trim()}
                    className="flex-1 px-2 py-1 bg-blue-500/20 text-blue-400 rounded text-xs hover:bg-blue-500/30 transition-colors disabled:opacity-50"
                  >
                    Create
                  </button>
                  <button
                    onClick={() => setShowNewBranch(false)}
                    className="px-2 py-1 text-gray-500 text-xs hover:text-gray-300 transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => setShowNewBranch(true)}
                disabled={disabled}
                className="flex items-center gap-2 w-full px-3 py-2 text-xs text-gray-400 hover:text-gray-300 hover:bg-white/5 transition-colors disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                New Branch
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
});

VibeBranchManager.displayName = 'VibeBranchManager';
export default VibeBranchManager;
