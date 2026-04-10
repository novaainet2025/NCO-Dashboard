import { useState } from 'react';
import { Plus, Search, RefreshCw } from 'lucide-react';
import { useSkills } from '@/lib/hooks';
import { SkillList } from '@/components/skills/SkillList';
import { SkillForm } from '@/components/skills/SkillForm';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import type { Skill } from '@/types/api';

export function InstalledTab() {
  const { data, isLoading, refetch } = useSkills();
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);

  const skills = data?.skills || [];

  // Local search filter
  const filteredSkills = skills.filter((skill: Skill) => {
    const query = searchQuery.toLowerCase();
    return (
      skill.name.toLowerCase().includes(query) ||
      skill.command?.toLowerCase().includes(query) ||
      skill.description?.toLowerCase().includes(query)
    );
  });

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col gap-4">
        {/* Search */}
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search local skills by name, command, or description..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-card border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>

        {/* Actions */}
        <div className="flex gap-2">
          <button
            onClick={() => refetch()}
            className="flex items-center gap-2 px-4 py-2 bg-card border rounded-lg hover:bg-accent transition-colors"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
          <button
            onClick={() => setShowAddForm(true)}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
          >
            <Plus className="h-4 w-4" />
            Add Skill
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-card border rounded-lg p-4">
          <div className="text-2xl font-bold">{skills.length}</div>
          <div className="text-sm text-muted-foreground">Total Skills</div>
        </div>
        <div className="bg-card border rounded-lg p-4">
          <div className="text-2xl font-bold text-green-500">
            {skills.filter((s: Skill) => s.enabled).length}
          </div>
          <div className="text-sm text-muted-foreground">Enabled</div>
        </div>
        <div className="bg-card border rounded-lg p-4">
          <div className="text-2xl font-bold text-gray-500">
            {skills.filter((s: Skill) => !s.enabled).length}
          </div>
          <div className="text-sm text-muted-foreground">Disabled</div>
        </div>
      </div>

      {/* Skill List */}
      {isLoading ? (
        <div className="flex items-center justify-center h-64">
          <LoadingSpinner size="lg" />
        </div>
      ) : filteredSkills && filteredSkills.length > 0 ? (
        <SkillList skills={filteredSkills} />
      ) : (
        <div className="bg-card border rounded-lg p-12 text-center">
          <div className="text-muted-foreground mb-4">
            {searchQuery ? 'No skills found matching your search' : 'No skills configured yet'}
          </div>
          {!searchQuery && (
            <button
              onClick={() => setShowAddForm(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
            >
              <Plus className="h-4 w-4" />
              Add Your First Skill
            </button>
          )}
        </div>
      )}

      {/* Add Skill Form Modal */}
      {showAddForm && <SkillForm onClose={() => setShowAddForm(false)} />}
    </div>
  );
}
