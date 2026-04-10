import { FolderOpen, Settings, ChevronDown } from 'lucide-react';
import { useWorkspace } from '@/context/WorkspaceContext';

interface WorkspaceSelectorProps {
  className?: string;
  showSettingsButton?: boolean;
  compact?: boolean;
}

export function WorkspaceSelector({
  className = '',
  showSettingsButton = true,
  compact = false,
}: WorkspaceSelectorProps) {
  const {
    currentWorkspace,
    workspaces,
    loading,
    setCurrentWorkspace,
    setShowWorkspaceManager,
  } = useWorkspace();

  if (loading) {
    return (
      <div className={`flex items-center gap-2 ${className}`}>
        <div className="h-8 w-32 bg-muted animate-pulse rounded" />
      </div>
    );
  }

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      {!compact && <FolderOpen className="h-4 w-4 text-muted-foreground" />}

      <div className="relative">
        <select
          value={currentWorkspace?.name || ''}
          onChange={(e) => setCurrentWorkspace(e.target.value)}
          className="appearance-none pl-3 pr-8 py-1.5 text-sm bg-background border border-border rounded focus:outline-none focus:ring-2 focus:ring-primary cursor-pointer"
        >
          {workspaces.map(ws => (
            <option key={ws.name} value={ws.name}>
              {ws.name}
            </option>
          ))}
        </select>
        <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
      </div>

      {showSettingsButton && (
        <button
          onClick={() => setShowWorkspaceManager(true)}
          className="p-1.5 hover:bg-muted rounded transition-colors text-muted-foreground"
          title="Manage Workspaces"
        >
          <Settings className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
