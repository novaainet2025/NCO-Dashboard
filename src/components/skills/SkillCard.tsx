import { useState } from 'react';
import { Edit2, Trash2, Power, Zap, FileText, Terminal } from 'lucide-react';
import type { Skill } from '@/types/api';
import { useUpdateSkill, useDeleteSkill } from '@/lib/hooks';
import { useToast } from '@/components/common/Toast';
import { SkillForm } from './SkillForm';

interface SkillCardProps {
  skill: Skill;
}

export function SkillCard({ skill }: SkillCardProps) {
  const [showEditForm, setShowEditForm] = useState(false);
  const updateSkill = useUpdateSkill();
  const deleteSkill = useDeleteSkill();
  const toast = useToast();

  const handleToggle = async () => {
    try {
      await updateSkill.mutateAsync({
        ...skill,
        enabled: !skill.enabled,
      });
      toast.success(
        skill.enabled ? `Disabled ${skill.name}` : `Enabled ${skill.name}`
      );
    } catch (error) {
      toast.error('Failed to toggle skill');
    }
  };

  const handleDelete = async () => {
    if (!confirm(`Are you sure you want to delete "${skill.name}"?`)) {
      return;
    }

    try {
      await deleteSkill.mutateAsync(skill.name);
      toast.success(`Deleted ${skill.name}`);
    } catch (error) {
      toast.error('Failed to delete skill');
    }
  };

  return (
    <>
      <div
        className={`
          bg-card border rounded-lg p-6 transition-all
          ${skill.enabled ? 'border-purple-500/20' : 'border-border'}
          hover:shadow-lg
        `}
      >
        {/* Header */}
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-start gap-3">
            <div
              className={`
                p-2 rounded-lg
                ${skill.enabled ? 'bg-purple-500/10 text-purple-500' : 'bg-muted text-muted-foreground'}
              `}
            >
              <Zap className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-semibold text-lg">{skill.name}</h3>
              {skill.description && (
                <p className="text-sm text-muted-foreground mt-1">
                  {skill.description}
                </p>
              )}
            </div>
          </div>

          {/* Status Badges */}
          <div className="flex items-center gap-2">
            {skill.command?.startsWith('/') && (
              <div className="px-2 py-1 rounded-full text-xs font-medium bg-blue-500/10 text-blue-500 flex items-center gap-1">
                <Terminal className="h-3 w-3" />
                CLI
              </div>
            )}
            <div
              className={`
                px-3 py-1 rounded-full text-xs font-medium
                ${
                  skill.enabled
                    ? 'bg-purple-500/10 text-purple-500'
                    : 'bg-gray-500/10 text-gray-500'
                }
              `}
            >
              {skill.enabled ? 'Enabled' : 'Disabled'}
            </div>
          </div>
        </div>

        {/* Command */}
        {skill.command && (
          <div className="mb-4">
            <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
              <FileText className="h-3 w-3" />
              Command
            </div>
            <div className="bg-muted/50 rounded px-3 py-2 font-mono text-sm">
              {skill.command}
            </div>
          </div>
        )}

        {/* Trigger */}
        {skill.trigger && (
          <div className="mb-4">
            <div className="text-xs text-muted-foreground mb-1">Trigger Pattern</div>
            <div className="bg-muted/50 rounded px-3 py-2 text-sm">
              {skill.trigger}
            </div>
          </div>
        )}

        {/* Priority */}
        {skill.priority !== undefined && (
          <div className="mb-4">
            <div className="text-xs text-muted-foreground mb-1">Priority</div>
            <div className="inline-flex items-center gap-2 bg-muted/50 rounded px-3 py-1 text-sm">
              <span className="font-semibold">{skill.priority}</span>
              <span className="text-muted-foreground">
                ({skill.priority >= 80 ? 'High' : skill.priority >= 50 ? 'Medium' : 'Low'})
              </span>
            </div>
          </div>
        )}

        {/* Content Preview */}
        {skill.content && (
          <div className="mb-4">
            <div className="text-xs text-muted-foreground mb-1">Content</div>
            <div className="bg-muted/50 rounded px-3 py-2 text-sm max-h-20 overflow-y-auto">
              {skill.content.substring(0, 200)}
              {skill.content.length > 200 && '...'}
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex items-center gap-2 pt-4 border-t">
          <button
            onClick={handleToggle}
            disabled={updateSkill.isPending}
            className={`
              flex items-center gap-2 px-3 py-1.5 rounded text-sm font-medium transition-colors
              ${
                skill.enabled
                  ? 'bg-gray-500/10 text-gray-500 hover:bg-gray-500/20'
                  : 'bg-purple-500/10 text-purple-500 hover:bg-purple-500/20'
              }
              disabled:opacity-50 disabled:cursor-not-allowed
            `}
          >
            <Power className="h-4 w-4" />
            {skill.enabled ? 'Disable' : 'Enable'}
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
            disabled={deleteSkill.isPending}
            className="flex items-center gap-2 px-3 py-1.5 bg-red-500/10 text-red-500 rounded text-sm font-medium hover:bg-red-500/20 transition-colors disabled:opacity-50 disabled:cursor-not-allowed ml-auto"
          >
            <Trash2 className="h-4 w-4" />
            Delete
          </button>
        </div>
      </div>

      {/* Edit Form Modal */}
      {showEditForm && (
        <SkillForm skill={skill} onClose={() => setShowEditForm(false)} />
      )}
    </>
  );
}
