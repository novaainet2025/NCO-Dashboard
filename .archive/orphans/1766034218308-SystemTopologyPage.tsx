/**
 * System Topology Page
 * Full-page view of NCO system architecture with real-time status
 * Supports workspace-based filtering and highlighting
 */

import { useState, useEffect, useCallback } from 'react';
import {
  Network,
  Download,
  Maximize2,
  Info,
  Server,
  Database,
  Cpu,
  Monitor,
  Activity,
  FolderOpen,
  Eye,
  Filter,
  Globe,
  Layers,
} from 'lucide-react';
import { SystemTopologyDiagram } from '@/components/diagrams/SystemTopologyDiagram';
import { useWorkspace } from '@/context/WorkspaceContext';
import type { TopologyMode } from '@/types/topology';

export function SystemTopologyPage() {
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [refreshInterval, setRefreshInterval] = useState(5000);
  const [mode, setMode] = useState<TopologyMode>('global');
  const [selectedWorkspace, setSelectedWorkspace] = useState<string | null>(null);
  const [availableWorkspaces, setAvailableWorkspaces] = useState<string[]>([]);

  const { currentWorkspace, workspaces } = useWorkspace();

  // Fetch available workspaces from topology API
  const fetchWorkspaces = useCallback(async () => {
    try {
      const res = await fetch('/api/system/topology');
      const data = await res.json();
      if (data.success && data.stats?.allWorkspaces) {
        setAvailableWorkspaces(data.stats.allWorkspaces);
      }
    } catch (err) {
      console.error('Failed to fetch workspaces:', err);
    }
  }, []);

  useEffect(() => {
    fetchWorkspaces();
  }, [fetchWorkspaces]);

  // Sync with context workspace
  useEffect(() => {
    if (currentWorkspace && mode !== 'global') {
      setSelectedWorkspace(currentWorkspace.name);
    }
  }, [currentWorkspace, mode]);

  const handleModeChange = (newMode: TopologyMode) => {
    setMode(newMode);
    if (newMode === 'global') {
      setSelectedWorkspace(null);
    } else if (currentWorkspace) {
      setSelectedWorkspace(currentWorkspace.name);
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b bg-card">
        <div className="flex items-center gap-3">
          <Network className="w-6 h-6 text-primary" />
          <div>
            <h1 className="text-xl font-bold">System Topology</h1>
            <p className="text-sm text-muted-foreground">
              NCO Architecture Visualization - Real-time Status
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          {/* View Mode Selector */}
          <div className="flex items-center gap-1 p-1 bg-muted rounded-lg">
            <button
              onClick={() => handleModeChange('global')}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-md transition-colors ${
                mode === 'global'
                  ? 'bg-primary text-primary-foreground'
                  : 'hover:bg-background'
              }`}
              title="Global View - Show all nodes"
            >
              <Globe className="w-4 h-4" />
              Global
            </button>
            <button
              onClick={() => handleModeChange('highlight')}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-md transition-colors ${
                mode === 'highlight'
                  ? 'bg-primary text-primary-foreground'
                  : 'hover:bg-background'
              }`}
              title="Highlight Mode - Highlight workspace workers"
            >
              <Eye className="w-4 h-4" />
              Highlight
            </button>
            <button
              onClick={() => handleModeChange('workspace')}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-md transition-colors ${
                mode === 'workspace'
                  ? 'bg-primary text-primary-foreground'
                  : 'hover:bg-background'
              }`}
              title="Workspace View - Show only workspace nodes"
            >
              <Filter className="w-4 h-4" />
              Filter
            </button>
          </div>

          {/* Workspace Selector */}
          {mode !== 'global' && (
            <div className="flex items-center gap-2">
              <FolderOpen className="w-4 h-4 text-muted-foreground" />
              <select
                value={selectedWorkspace || ''}
                onChange={(e) => setSelectedWorkspace(e.target.value || null)}
                className="text-sm border rounded px-2 py-1.5 bg-background min-w-[150px]"
              >
                <option value="">Select workspace...</option>
                {/* From context */}
                {workspaces.map((ws) => (
                  <option key={ws.name} value={ws.name}>
                    {ws.name}
                  </option>
                ))}
                {/* From topology API (tasks) */}
                {availableWorkspaces
                  .filter((ws) => !workspaces.some((w) => w.name === ws))
                  .map((ws) => (
                    <option key={ws} value={ws}>
                      {ws} (tasks)
                    </option>
                  ))}
              </select>
            </div>
          )}

          {/* Divider */}
          <div className="w-px h-6 bg-border" />

          {/* Auto refresh toggle */}
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={autoRefresh}
                onChange={(e) => setAutoRefresh(e.target.checked)}
                className="w-4 h-4 rounded border-gray-300"
              />
              <span>Auto-refresh</span>
            </label>
            {autoRefresh && (
              <select
                value={refreshInterval}
                onChange={(e) => setRefreshInterval(Number(e.target.value))}
                className="text-sm border rounded px-2 py-1 bg-background"
              >
                <option value={2000}>2s</option>
                <option value={5000}>5s</option>
                <option value={10000}>10s</option>
                <option value={30000}>30s</option>
              </select>
            )}
          </div>

          {/* Action buttons */}
          <button
            className="flex items-center gap-2 px-3 py-1.5 text-sm border rounded-lg hover:bg-muted transition-colors"
            title="Export diagram"
          >
            <Download className="w-4 h-4" />
            Export
          </button>
          <button
            className="flex items-center gap-2 px-3 py-1.5 text-sm border rounded-lg hover:bg-muted transition-colors"
            title="Fullscreen"
          >
            <Maximize2 className="w-4 h-4" />
            Fullscreen
          </button>
        </div>
      </div>

      {/* Mode Info Bar */}
      {mode !== 'global' && selectedWorkspace && (
        <div className="px-6 py-2 bg-primary/10 border-b flex items-center gap-3">
          <Layers className="w-4 h-4 text-primary" />
          <span className="text-sm">
            {mode === 'highlight' ? (
              <>
                <strong>Highlight Mode:</strong> Workers assigned to{' '}
                <span className="font-semibold text-primary">{selectedWorkspace}</span> are highlighted
              </>
            ) : (
              <>
                <strong>Workspace View:</strong> Showing only nodes related to{' '}
                <span className="font-semibold text-primary">{selectedWorkspace}</span>
              </>
            )}
          </span>
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 p-4 bg-muted/30 overflow-hidden">
        <div className="h-full bg-card rounded-lg border shadow-sm overflow-hidden">
          <SystemTopologyDiagram
            autoRefresh={autoRefresh}
            refreshInterval={refreshInterval}
            mode={mode}
            workspace={selectedWorkspace}
            className="h-full"
          />
        </div>
      </div>

      {/* Info panel */}
      <div className="px-6 py-4 border-t bg-card">
        <div className="flex items-start gap-6">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Info className="w-4 h-4" />
            <span>Tip: Drag nodes to rearrange. Use scroll to zoom. Click on nodes for details.</span>
          </div>

          {/* Legend summary */}
          <div className="flex items-center gap-4 ml-auto text-xs">
            <span className="flex items-center gap-1">
              <Server className="w-4 h-4 text-blue-500" />
              Services
            </span>
            <span className="flex items-center gap-1">
              <Database className="w-4 h-4 text-green-500" />
              Databases
            </span>
            <span className="flex items-center gap-1">
              <Cpu className="w-4 h-4 text-purple-500" />
              AI Workers
            </span>
            <span className="flex items-center gap-1">
              <Monitor className="w-4 h-4 text-amber-500" />
              Frontend
            </span>
            <span className="flex items-center gap-1">
              <Activity className="w-4 h-4 text-red-500 animate-pulse" />
              Working
            </span>
            {mode === 'highlight' && (
              <span className="flex items-center gap-1">
                <span className="w-3 h-3 rounded ring-2 ring-yellow-400 bg-yellow-400/30" />
                Highlighted
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default SystemTopologyPage;
