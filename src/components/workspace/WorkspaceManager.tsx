/**
 * WorkspaceManager - Workspace 등록/관리 컴포넌트
 * 파일 접근을 위한 Workspace 추가/수정/삭제 기능
 * 모달 형태로 동작 (WorkspaceContext.showWorkspaceManager 상태 사용)
 */

import React, { useState, useEffect, useCallback } from 'react';
import { Plus, Trash2, FolderOpen, Check, X, Loader2, AlertCircle, RefreshCw } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';

interface Workspace {
  name: string;
  path: string;
  description?: string;
  createdAt: string;
  isDefault?: boolean;
}

interface WorkspaceManagerProps {
  onWorkspaceChange?: (workspaces: Workspace[]) => void;
  compact?: boolean;
}

export const WorkspaceManager: React.FC<WorkspaceManagerProps> = ({
  onWorkspaceChange,
  compact = false
}) => {
  const { showWorkspaceManager, setShowWorkspaceManager } = useWorkspace();
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [newWorkspace, setNewWorkspace] = useState({ name: '', path: '', description: '' });
  const [savingState, setSavingState] = useState<'idle' | 'saving' | 'success' | 'error'>('idle');

  // Load workspaces
  const loadWorkspaces = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/file-tree/workspaces');
      const data = await res.json();
      if (data.success) {
        setWorkspaces(data.workspaces);
        onWorkspaceChange?.(data.workspaces);
      } else {
        setError(data.error || 'Failed to load workspaces');
      }
    } catch (err) {
      setError('Failed to connect to server');
    } finally {
      setIsLoading(false);
    }
  }, [onWorkspaceChange]);

  useEffect(() => {
    loadWorkspaces();
  }, [loadWorkspaces]);

  // Add workspace
  const handleAdd = async () => {
    if (!newWorkspace.name.trim() || !newWorkspace.path.trim()) {
      setError('Name and path are required');
      return;
    }

    setSavingState('saving');
    try {
      const res = await fetch('/api/file-tree/workspaces', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newWorkspace),
      });
      const data = await res.json();

      if (data.success) {
        setSavingState('success');
        setIsAdding(false);
        setNewWorkspace({ name: '', path: '', description: '' });
        loadWorkspaces();
        setTimeout(() => setSavingState('idle'), 2000);
      } else {
        setError(data.error || 'Failed to add workspace');
        setSavingState('error');
      }
    } catch {
      setError('Failed to add workspace');
      setSavingState('error');
    }
  };

  // Delete workspace
  const handleDelete = async (name: string) => {
    if (!confirm(`Delete workspace "${name}"?`)) return;

    try {
      const res = await fetch(`/api/file-tree/workspaces?name=${encodeURIComponent(name)}`, {
        method: 'DELETE',
      });
      const data = await res.json();

      if (data.success) {
        loadWorkspaces();
      } else {
        setError(data.error || 'Failed to delete workspace');
      }
    } catch {
      setError('Failed to delete workspace');
    }
  };

  // Don't render if modal is not shown (unless used standalone with compact mode)
  if (!showWorkspaceManager && !compact) {
    return null;
  }

  if (isLoading && !showWorkspaceManager) {
    return null;
  }

  const content = (
    <div className={`space-y-4 ${compact ? 'text-sm' : ''}`}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="font-semibold flex items-center gap-2">
          <FolderOpen className="w-4 h-4" />
          Workspaces
        </h3>
        <div className="flex items-center gap-2">
          <button
            onClick={loadWorkspaces}
            disabled={isLoading}
            className="p-1.5 hover:bg-muted rounded-md transition-colors disabled:opacity-50"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={() => setIsAdding(true)}
            className="flex items-center gap-1 px-2 py-1 bg-primary text-primary-foreground rounded-md text-sm hover:bg-primary/90"
          >
            <Plus className="w-3 h-3" />
            Add
          </button>
          {!compact && (
            <button
              onClick={() => setShowWorkspaceManager(false)}
              className="p-1.5 hover:bg-muted rounded-md transition-colors"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="flex items-center gap-2 p-2 bg-red-500/10 border border-red-500/30 rounded text-red-500 text-sm">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
          <button onClick={() => setError(null)} className="ml-auto">
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Add Form */}
      {isAdding && (
        <div className="p-3 border rounded-lg bg-muted/30 space-y-3">
          <input
            type="text"
            placeholder="Workspace name"
            value={newWorkspace.name}
            onChange={e => setNewWorkspace(prev => ({ ...prev, name: e.target.value }))}
            className="w-full px-3 py-2 border rounded bg-background text-sm"
          />
          <input
            type="text"
            placeholder="Absolute path (e.g., /mnt/d/my-project)"
            value={newWorkspace.path}
            onChange={e => setNewWorkspace(prev => ({ ...prev, path: e.target.value }))}
            className="w-full px-3 py-2 border rounded bg-background text-sm"
          />
          <input
            type="text"
            placeholder="Description (optional)"
            value={newWorkspace.description}
            onChange={e => setNewWorkspace(prev => ({ ...prev, description: e.target.value }))}
            className="w-full px-3 py-2 border rounded bg-background text-sm"
          />
          <div className="flex items-center gap-2">
            <button
              onClick={handleAdd}
              disabled={savingState === 'saving'}
              className="flex items-center gap-1 px-3 py-1.5 bg-green-600 text-white rounded text-sm hover:bg-green-700 disabled:opacity-50"
            >
              {savingState === 'saving' ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <Check className="w-3 h-3" />
              )}
              Save
            </button>
            <button
              onClick={() => {
                setIsAdding(false);
                setNewWorkspace({ name: '', path: '', description: '' });
              }}
              className="flex items-center gap-1 px-3 py-1.5 bg-muted text-muted-foreground rounded text-sm hover:bg-muted/80"
            >
              <X className="w-3 h-3" />
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Workspace List */}
      <div className="space-y-2">
        {workspaces.map(ws => (
          <div
            key={ws.name}
            className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/30 transition-colors"
          >
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-medium truncate">{ws.name}</span>
                {ws.isDefault && (
                  <span className="px-1.5 py-0.5 text-xs bg-primary/20 text-primary rounded">
                    Default
                  </span>
                )}
              </div>
              <div className="text-xs text-muted-foreground truncate">{ws.path}</div>
              {ws.description && (
                <div className="text-xs text-muted-foreground mt-1">{ws.description}</div>
              )}
            </div>
            {!ws.isDefault && (
              <button
                onClick={() => handleDelete(ws.name)}
                className="p-1.5 hover:bg-red-500/10 text-red-500 rounded transition-colors"
                title="Delete workspace"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        ))}

        {workspaces.length === 0 && (
          <div className="text-center py-8 text-muted-foreground">
            No workspaces configured
          </div>
        )}
      </div>
    </div>
  );

  // Compact mode: render inline content
  if (compact) {
    return content;
  }

  // Modal mode: render with overlay
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50"
        onClick={() => setShowWorkspaceManager(false)}
      />
      {/* Modal */}
      <div className="relative bg-background border rounded-lg shadow-xl w-full max-w-lg max-h-[80vh] overflow-auto p-6 m-4">
        {isLoading ? (
          <div className="flex items-center justify-center p-8">
            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          content
        )}
      </div>
    </div>
  );
};

export default WorkspaceManager;
