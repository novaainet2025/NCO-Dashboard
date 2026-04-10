/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import type { ReactNode } from 'react';

export interface WorkspaceConfig {
  name: string;
  path: string;
  description?: string;
  createdAt: string;
  isDefault?: boolean;
}

interface WorkspaceContextType {
  // Current workspace state
  currentWorkspace: WorkspaceConfig | null;
  workspaces: WorkspaceConfig[];
  loading: boolean;
  error: string | null;

  // Actions
  setCurrentWorkspace: (name: string) => void;
  refreshWorkspaces: () => Promise<void>;
  addWorkspace: (name: string, path: string, description?: string) => Promise<boolean>;
  removeWorkspace: (name: string) => Promise<boolean>;
  updateWorkspace: (name: string, updates: Partial<WorkspaceConfig>) => Promise<boolean>;

  // Workspace Manager modal state
  showWorkspaceManager: boolean;
  setShowWorkspaceManager: (show: boolean) => void;
}

const WorkspaceContext = createContext<WorkspaceContextType | undefined>(undefined);

const STORAGE_KEY = 'nco-current-workspace';

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [workspaces, setWorkspaces] = useState<WorkspaceConfig[]>([]);
  const [currentWorkspace, setCurrentWorkspaceState] = useState<WorkspaceConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showWorkspaceManager, setShowWorkspaceManager] = useState(false);

  // Fetch workspaces from API
  const refreshWorkspaces = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch('/api/file-tree/workspaces');
      if (!response.ok) throw new Error('Failed to fetch workspaces');

      const data = await response.json();
      if (data.success && data.workspaces) {
        setWorkspaces(data.workspaces);

        // Restore last selected workspace or use first one
        const savedWorkspaceName = localStorage.getItem(STORAGE_KEY);
        const savedWorkspace = data.workspaces.find((ws: WorkspaceConfig) => ws.name === savedWorkspaceName);

        if (savedWorkspace) {
          setCurrentWorkspaceState(savedWorkspace);
        } else if (data.workspaces.length > 0) {
          setCurrentWorkspaceState(data.workspaces[0]);
          localStorage.setItem(STORAGE_KEY, data.workspaces[0].name);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
      console.error('Error fetching workspaces:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  // Set current workspace
  const setCurrentWorkspace = useCallback((name: string) => {
    const workspace = workspaces.find(ws => ws.name === name);
    if (workspace) {
      setCurrentWorkspaceState(workspace);
      localStorage.setItem(STORAGE_KEY, name);
    }
  }, [workspaces]);

  // Add new workspace
  const addWorkspace = useCallback(async (name: string, path: string, description?: string): Promise<boolean> => {
    try {
      const response = await fetch('/api/file-tree/workspaces', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, path, description }),
      });

      const data = await response.json();

      if (data.success) {
        await refreshWorkspaces();
        return true;
      } else {
        setError(data.error || 'Failed to add workspace');
        return false;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
      return false;
    }
  }, [refreshWorkspaces]);

  // Remove workspace
  const removeWorkspace = useCallback(async (name: string): Promise<boolean> => {
    try {
      const response = await fetch(`/api/file-tree/workspaces?name=${encodeURIComponent(name)}`, {
        method: 'DELETE',
      });

      const data = await response.json();

      if (data.success) {
        // If removing current workspace, switch to another
        if (currentWorkspace?.name === name) {
          const remaining = workspaces.filter(ws => ws.name !== name);
          if (remaining.length > 0) {
            setCurrentWorkspace(remaining[0].name);
          }
        }
        await refreshWorkspaces();
        return true;
      } else {
        setError(data.error || 'Failed to remove workspace');
        return false;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
      return false;
    }
  }, [currentWorkspace, workspaces, refreshWorkspaces, setCurrentWorkspace]);

  // Update workspace
  const updateWorkspace = useCallback(async (name: string, updates: Partial<WorkspaceConfig>): Promise<boolean> => {
    try {
      const response = await fetch('/api/file-tree/workspaces', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, ...updates }),
      });

      const data = await response.json();

      if (data.success) {
        await refreshWorkspaces();
        return true;
      } else {
        setError(data.error || 'Failed to update workspace');
        return false;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
      return false;
    }
  }, [refreshWorkspaces]);

  // Initial fetch
  useEffect(() => {
    refreshWorkspaces();
  }, [refreshWorkspaces]);

  return (
    <WorkspaceContext.Provider
      value={{
        currentWorkspace,
        workspaces,
        loading,
        error,
        setCurrentWorkspace,
        refreshWorkspaces,
        addWorkspace,
        removeWorkspace,
        updateWorkspace,
        showWorkspaceManager,
        setShowWorkspaceManager,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const context = useContext(WorkspaceContext);
  if (!context) {
    throw new Error('useWorkspace must be used within WorkspaceProvider');
  }
  return context;
}
