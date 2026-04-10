import { useState } from 'react';
import { X } from 'lucide-react';
import type { Skill } from '@/types/api';
import { useAddSkill, useUpdateSkill } from '@/lib/hooks';
import { useToast } from '@/components/common/Toast';

interface SkillFormProps {
  skill?: Skill;
  onClose: () => void;
}

export function SkillForm({ skill, onClose }: SkillFormProps) {
  const [formData, setFormData] = useState<Skill>(
    skill || {
      name: '',
      command: '',
      description: '',
      trigger: '',
      content: '',
      priority: 50,
      enabled: true,
    }
  );

  const addSkill = useAddSkill();
  const updateSkill = useUpdateSkill();
  const toast = useToast();

  const isEdit = !!skill;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name.trim()) {
      toast.error('Skill name is required');
      return;
    }

    if (!formData.command.trim()) {
      toast.error('Command is required');
      return;
    }

    try {
      if (isEdit) {
        await updateSkill.mutateAsync(formData);
        toast.success(`Updated ${formData.name}`);
      } else {
        await addSkill.mutateAsync(formData);
        toast.success(`Added ${formData.name}`);
      }
      onClose();
    } catch (error) {
      toast.error(isEdit ? 'Failed to update skill' : 'Failed to add skill');
    }
  };

  return (
    <div className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-card border rounded-lg max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="text-xl font-semibold">
            {isEdit ? 'Edit Skill' : 'Add Skill'}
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
              placeholder="e.g., pdf-skill"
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
              placeholder="e.g., PDF manipulation and analysis skill"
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
              placeholder="e.g., pdf"
            />
            <p className="text-xs text-muted-foreground mt-1">
              The command name to trigger this skill (e.g., /pdf, /xlsx)
            </p>
          </div>

          {/* Trigger */}
          <div>
            <label className="block text-sm font-medium mb-2">Trigger Pattern</label>
            <input
              type="text"
              value={formData.trigger || ''}
              onChange={(e) => setFormData({ ...formData, trigger: e.target.value })}
              className="w-full px-3 py-2 bg-background border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary font-mono text-sm"
              placeholder="e.g., /pdf|\.pdf$|PDF"
            />
            <p className="text-xs text-muted-foreground mt-1">
              Regex pattern to auto-trigger this skill (optional)
            </p>
          </div>

          {/* Priority */}
          <div>
            <label className="block text-sm font-medium mb-2">
              Priority: {formData.priority}
              <span className="text-muted-foreground text-xs ml-2">
                ({formData.priority >= 80 ? 'High' : formData.priority >= 50 ? 'Medium' : 'Low'})
              </span>
            </label>
            <input
              type="range"
              min="0"
              max="100"
              step="10"
              value={formData.priority}
              onChange={(e) =>
                setFormData({ ...formData, priority: parseInt(e.target.value) })
              }
              className="w-full"
            />
            <div className="flex justify-between text-xs text-muted-foreground mt-1">
              <span>Low (0)</span>
              <span>Medium (50)</span>
              <span>High (100)</span>
            </div>
          </div>

          {/* Content */}
          <div>
            <label className="block text-sm font-medium mb-2">Content</label>
            <textarea
              value={formData.content || ''}
              onChange={(e) => setFormData({ ...formData, content: e.target.value })}
              rows={8}
              className="w-full px-3 py-2 bg-background border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary font-mono text-sm resize-none"
              placeholder="Skill content or instructions (markdown supported)..."
            />
            <p className="text-xs text-muted-foreground mt-1">
              This content will be injected into the AI prompt when the skill is triggered
            </p>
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
              Enable this skill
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
            disabled={addSkill.isPending || updateSkill.isPending}
            className="px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {addSkill.isPending || updateSkill.isPending
              ? 'Saving...'
              : isEdit
                ? 'Update Skill'
                : 'Add Skill'}
          </button>
        </div>
      </div>
    </div>
  );
}
