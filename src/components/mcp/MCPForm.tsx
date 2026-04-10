import { useState } from 'react';
import { X, Plus, Trash2 } from 'lucide-react';
import type { MCP } from '@/types/api';
import { useAddMCP, useUpdateMCP } from '@/lib/hooks';
import { useToast } from '@/components/common/Toast';

interface MCPFormProps {
  mcp?: MCP;
  onClose: () => void;
}

export function MCPForm({ mcp, onClose }: MCPFormProps) {
  const [formData, setFormData] = useState<MCP>(
    mcp || {
      name: '',
      command: '',
      args: [],
      env: {},
      enabled: true,
      description: '',
    }
  );

  const [newArg, setNewArg] = useState('');
  const [newEnvKey, setNewEnvKey] = useState('');
  const [newEnvValue, setNewEnvValue] = useState('');

  const addMCP = useAddMCP();
  const updateMCP = useUpdateMCP();
  const toast = useToast();

  const isEdit = !!mcp;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name.trim()) {
      toast.error('MCP name is required');
      return;
    }

    if (!formData.command.trim()) {
      toast.error('Command is required');
      return;
    }

    try {
      if (isEdit) {
        await updateMCP.mutateAsync(formData);
        toast.success(`Updated ${formData.name}`);
      } else {
        await addMCP.mutateAsync(formData);
        toast.success(`Added ${formData.name}`);
      }
      onClose();
    } catch (error) {
      toast.error(isEdit ? 'Failed to update MCP' : 'Failed to add MCP');
    }
  };

  const addArgument = () => {
    if (newArg.trim()) {
      setFormData({
        ...formData,
        args: [...(formData.args || []), newArg.trim()],
      });
      setNewArg('');
    }
  };

  const removeArgument = (index: number) => {
    setFormData({
      ...formData,
      args: formData.args?.filter((_: string, i: number) => i !== index) || [],
    });
  };

  const addEnvVar = () => {
    if (newEnvKey.trim() && newEnvValue.trim()) {
      setFormData({
        ...formData,
        env: {
          ...formData.env,
          [newEnvKey.trim()]: newEnvValue.trim(),
        },
      });
      setNewEnvKey('');
      setNewEnvValue('');
    }
  };

  const removeEnvVar = (key: string) => {
    const newEnv = { ...formData.env };
    delete newEnv[key];
    setFormData({ ...formData, env: newEnv });
  };

  return (
    <div className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-card border rounded-lg max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="text-xl font-semibold">
            {isEdit ? 'Edit MCP Server' : 'Add MCP Server'}
          </h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-muted rounded-lg transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Name */}
          <div>
            <label className="block text-sm font-medium mb-2">
              Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              disabled={isEdit}
              className="w-full px-3 py-2 bg-background border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-50"
              placeholder="e.g., chrome-devtools"
            />
            {isEdit && (
              <p className="text-xs text-muted-foreground mt-1">
                Name cannot be changed after creation
              </p>
            )}
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium mb-2">Description</label>
            <input
              type="text"
              value={formData.description || ''}
              onChange={(e) =>
                setFormData({ ...formData, description: e.target.value })
              }
              className="w-full px-3 py-2 bg-background border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
              placeholder="e.g., Chrome DevTools MCP Server"
            />
          </div>

          {/* Command */}
          <div>
            <label className="block text-sm font-medium mb-2">
              Command <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={formData.command}
              onChange={(e) => setFormData({ ...formData, command: e.target.value })}
              className="w-full px-3 py-2 bg-background border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary font-mono text-sm"
              placeholder="e.g., npx @modelcontextprotocol/server-chrome-devtools"
            />
          </div>

          {/* Arguments */}
          <div>
            <label className="block text-sm font-medium mb-2">Arguments</label>
            <div className="space-y-2">
              {formData.args && formData.args.length > 0 && (
                <div className="space-y-2">
                  {formData.args.map((arg: string, index: number) => (
                    <div key={index} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={arg}
                        readOnly
                        className="flex-1 px-3 py-2 bg-muted border rounded-lg font-mono text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => removeArgument(index)}
                        className="p-2 text-red-500 hover:bg-red-500/10 rounded-lg transition-colors"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newArg}
                  onChange={(e) => setNewArg(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addArgument())}
                  className="flex-1 px-3 py-2 bg-background border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary font-mono text-sm"
                  placeholder="Add argument..."
                />
                <button
                  type="button"
                  onClick={addArgument}
                  className="px-3 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Environment Variables */}
          <div>
            <label className="block text-sm font-medium mb-2">
              Environment Variables
            </label>
            <div className="space-y-2">
              {formData.env && Object.keys(formData.env).length > 0 && (
                <div className="space-y-2">
                  {Object.entries(formData.env).map(([key, value]) => (
                    <div key={key} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={`${key}=${value}`}
                        readOnly
                        className="flex-1 px-3 py-2 bg-muted border rounded-lg font-mono text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => removeEnvVar(key)}
                        className="p-2 text-red-500 hover:bg-red-500/10 rounded-lg transition-colors"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newEnvKey}
                  onChange={(e) => setNewEnvKey(e.target.value)}
                  className="flex-1 px-3 py-2 bg-background border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary font-mono text-sm"
                  placeholder="KEY"
                />
                <input
                  type="text"
                  value={newEnvValue}
                  onChange={(e) => setNewEnvValue(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addEnvVar())}
                  className="flex-1 px-3 py-2 bg-background border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary font-mono text-sm"
                  placeholder="value"
                />
                <button
                  type="button"
                  onClick={addEnvVar}
                  className="px-3 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Enabled */}
          <div className="flex items-center gap-3">
            <input
              type="checkbox"
              id="enabled"
              checked={formData.enabled}
              onChange={(e) =>
                setFormData({ ...formData, enabled: e.target.checked })
              }
              className="w-4 h-4 rounded border-gray-300 text-primary focus:ring-primary"
            />
            <label htmlFor="enabled" className="text-sm font-medium">
              Enable this MCP server
            </label>
          </div>
        </form>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 p-6 border-t">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 border rounded-lg hover:bg-muted transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={addMCP.isPending || updateMCP.isPending}
            className="px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {addMCP.isPending || updateMCP.isPending
              ? 'Saving...'
              : isEdit
                ? 'Update MCP'
                : 'Add MCP'}
          </button>
        </div>
      </div>
    </div>
  );
}
