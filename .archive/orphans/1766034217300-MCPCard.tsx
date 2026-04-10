import { useState } from 'react';
import { Edit2, Trash2, Power, Server, Terminal } from 'lucide-react';
import type { MCP } from '@/types/api';
import { useUpdateMCP, useDeleteMCP } from '@/lib/hooks';
import { useToast } from '@/components/common/Toast';
import { MCPForm } from './MCPForm';

interface MCPCardProps {
  mcp: MCP;
}

export function MCPCard({ mcp }: MCPCardProps) {
  const [showEditForm, setShowEditForm] = useState(false);
  const updateMCP = useUpdateMCP();
  const deleteMCP = useDeleteMCP();
  const toast = useToast();

  const handleToggle = async () => {
    try {
      await updateMCP.mutateAsync({
        ...mcp,
        enabled: !mcp.enabled,
      });
      toast.success(
        mcp.enabled ? `Disabled ${mcp.name}` : `Enabled ${mcp.name}`
      );
    } catch (error) {
      toast.error('Failed to toggle MCP');
    }
  };

  const handleDelete = async () => {
    if (!confirm(`Are you sure you want to delete "${mcp.name}"?`)) {
      return;
    }

    try {
      await deleteMCP.mutateAsync(mcp.name);
      toast.success(`Deleted ${mcp.name}`);
    } catch (error) {
      toast.error('Failed to delete MCP');
    }
  };

  return (
    <>
      <div
        className={`
          bg-card border rounded-lg p-6 transition-all
          ${mcp.enabled ? 'border-green-500/20' : 'border-border'}
          hover:shadow-lg
        `}
      >
        {/* Header */}
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-start gap-3">
            <div
              className={`
                p-2 rounded-lg
                ${mcp.enabled ? 'bg-green-500/10 text-green-500' : 'bg-muted text-muted-foreground'}
              `}
            >
              <Server className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-semibold text-lg">{mcp.name}</h3>
              {mcp.description && (
                <p className="text-sm text-muted-foreground mt-1">
                  {mcp.description}
                </p>
              )}
            </div>
          </div>

          {/* Status Badge */}
          <div
            className={`
              px-3 py-1 rounded-full text-xs font-medium
              ${
                mcp.enabled
                  ? 'bg-green-500/10 text-green-500'
                  : 'bg-gray-500/10 text-gray-500'
              }
            `}
          >
            {mcp.enabled ? 'Enabled' : 'Disabled'}
          </div>
        </div>

        {/* Command */}
        {mcp.command && (
          <div className="mb-4">
            <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
              <Terminal className="h-3 w-3" />
              Command
            </div>
            <div className="bg-muted/50 rounded px-3 py-2 font-mono text-sm">
              {mcp.command}
            </div>
          </div>
        )}

        {/* Args */}
        {mcp.args && mcp.args.length > 0 && (
          <div className="mb-4">
            <div className="text-xs text-muted-foreground mb-1">Arguments</div>
            <div className="flex flex-wrap gap-2">
              {mcp.args.map((arg: string, index: number) => (
                <span
                  key={index}
                  className="bg-muted/50 rounded px-2 py-1 text-xs font-mono"
                >
                  {arg}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Env Vars */}
        {mcp.env && Object.keys(mcp.env).length > 0 && (
          <div className="mb-4">
            <div className="text-xs text-muted-foreground mb-1">
              Environment Variables
            </div>
            <div className="space-y-1">
              {Object.entries(mcp.env).map(([key, value]: [string, string]) => (
                <div
                  key={key}
                  className="bg-muted/50 rounded px-3 py-1 text-xs font-mono"
                >
                  <span className="text-blue-500">{key}</span>=
                  <span className="text-muted-foreground">{value}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex items-center gap-2 pt-4 border-t">
          <button
            onClick={handleToggle}
            disabled={updateMCP.isPending}
            className={`
              flex items-center gap-2 px-3 py-1.5 rounded text-sm font-medium transition-colors
              ${
                mcp.enabled
                  ? 'bg-gray-500/10 text-gray-500 hover:bg-gray-500/20'
                  : 'bg-green-500/10 text-green-500 hover:bg-green-500/20'
              }
              disabled:opacity-50 disabled:cursor-not-allowed
            `}
          >
            <Power className="h-4 w-4" />
            {mcp.enabled ? 'Disable' : 'Enable'}
          </button>

          <button
            onClick={() => setShowEditForm(true)}
            className="flex items-center gap-2 px-3 py-1.5 bg-blue-500/10 text-blue-500 rounded text-sm font-medium hover:bg-blue-500/20 transition-colors"
          >
            <Edit2 className="h-4 w-4" />
            Edit
          </button>

          <button
            onClick={handleDelete}
            disabled={deleteMCP.isPending}
            className="flex items-center gap-2 px-3 py-1.5 bg-red-500/10 text-red-500 rounded text-sm font-medium hover:bg-red-500/20 transition-colors disabled:opacity-50 disabled:cursor-not-allowed ml-auto"
          >
            <Trash2 className="h-4 w-4" />
            Delete
          </button>
        </div>
      </div>

      {/* Edit Form Modal */}
      {showEditForm && (
        <MCPForm mcp={mcp} onClose={() => setShowEditForm(false)} />
      )}
    </>
  );
}
