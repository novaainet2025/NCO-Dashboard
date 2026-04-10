import { Delete, Edit, Filter, Plus, Tag } from 'lucide-react';

import React from 'react';
import { AIPersonaCard } from '@/components/personas/AIPersonaCard';
import type { AIName } from '@/types/app';

interface AIPersonaMetadata {
  name: string;
  ai: AIName;
  role: string;
  icon: string;
  color: string;
  accentColor: string;
  characteristics: {
    primary: string;
    secondary: string;
    speed: string;
    strength: string;
    personality: string;
  };
  priorities: {
    '1': string;
    '2': string;
    '3': string;
  };
  description: string;
  tags: string[];
}

interface PersonaGalleryTabProps {
  personas: AIPersonaMetadata[];
  filterTag: string;
  sortBy: 'name' | 'role';
  allTags: string[];
  onFilterChange: (tag: string) => void;
  onSortChange: (sort: 'name' | 'role') => void;
  onPersonaClick: (persona: AIPersonaMetadata) => void;
  onAddNew: () => void;
  onEdit: (persona: AIPersonaMetadata, e: React.MouseEvent) => void;
  onDelete: (persona: AIPersonaMetadata, e: React.MouseEvent) => void;
}

export const PersonaGalleryTab: React.FC<PersonaGalleryTabProps> = ({
  personas,
  filterTag,
  sortBy,
  allTags,
  onFilterChange,
  onSortChange,
  onPersonaClick,
  onAddNew,
  onEdit,
  onDelete,
}) => {
  const filteredPersonas = personas
    .filter((p) => filterTag === 'all' || p.tags.includes(filterTag))
    .sort((a, b) => {
      if (sortBy === 'name') {
        return a.name.localeCompare(b.name);
      } else {
        return a.role.localeCompare(b.role);
      }
    });

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="bg-card rounded-lg border p-4">
        <div className="flex flex-wrap gap-4 items-center">
          {/* Filter by Tag */}
          <div className="flex-1 min-w-[200px]">
            <label className="text-sm font-medium text-muted-foreground mb-2 block">
              Filter by Tag
            </label>
            <select
              value={filterTag}
              onChange={(e) => onFilterChange(e.target.value)}
              className="w-full px-3 py-2 bg-background border rounded-md"
            >
              <option value="all">All Tags</option>
              {allTags.map((tag, index) => (
                <option key={`tag-${tag}-${index}`} value={tag}>
                  #{tag}
                </option>
              ))}
            </select>
          </div>

          {/* Sort by */}
          <div className="flex-1 min-w-[200px]">
            <label className="text-sm font-medium text-muted-foreground mb-2 block">
              Sort by
            </label>
            <select
              value={sortBy}
              onChange={(e) => onSortChange(e.target.value as 'name' | 'role')}
              className="w-full px-3 py-2 bg-background border rounded-md"
            >
              <option value="name">Name</option>
              <option value="role">Role</option>
            </select>
          </div>

          {/* Stats */}
          <div className="flex-1 min-w-[200px]">
            <div className="text-sm text-muted-foreground">
              Showing <span className="font-semibold">{filteredPersonas.length}</span> of{' '}
              <span className="font-semibold">{personas.length}</span> AI personas
            </div>
          </div>

          {/* Add Button */}
          <div>
            <button
              onClick={onAddNew}
              className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors"
            >
              <Plus className="h-5 w-5" />
              Add New AI
            </button>
          </div>
        </div>
      </div>

      {/* Personas Grid */}
      {filteredPersonas.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-muted-foreground">No personas match the current filter.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredPersonas.map((persona) => (
            <div key={persona.ai} className="relative group">
              <AIPersonaCard
                persona={persona}
                onClick={() => onPersonaClick(persona)}
              />
              <div className="absolute top-2 right-2 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity z-10">
                <button
                  onClick={(e) => onEdit(persona, e)}
                  className="p-2 bg-blue-500 text-white rounded-md hover:bg-blue-600 transition-colors shadow-lg"
                  title="Edit"
                >
                  Edit
                </button>
                <button
                  onClick={(e) => onDelete(persona, e)}
                  className="p-2 bg-red-500 text-white rounded-md hover:bg-red-600 transition-colors shadow-lg"
                  title="Delete"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
