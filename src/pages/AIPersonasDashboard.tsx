import { Edit, Filter, Plus, Tag, Trash2, X } from 'lucide-react';

import React, { useState, useEffect } from 'react';
import { AIPersonaCard } from '@/components/personas/AIPersonaCard';
import { useTranslation } from '@/lib/i18n';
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

export const AIPersonasDashboard: React.FC = () => {
  const { t } = useTranslation();
  const [personas, setPersonas] = useState<AIPersonaMetadata[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterTag, setFilterTag] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'name' | 'role'>('name');
  const [showModal, setShowModal] = useState(false);
  const [editingPersona, setEditingPersona] = useState<AIPersonaMetadata | null>(null);
  const [formData, setFormData] = useState<Partial<AIPersonaMetadata>>({});

  useEffect(() => {
    fetchAIPersonasMetadata();
  }, []);

  const fetchAIPersonasMetadata = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/personas/ai-metadata');
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const data = await response.json();

      // Handle nested structure: data.personas contains the AI metadata objects
      const personasData = data.personas || data;
      const personasArray = Object.values(personasData) as AIPersonaMetadata[];
      setPersonas(personasArray);
    } catch (e: any) {
      setError(t('personas.dashboard.errorFetching', { error: e.message }));
    } finally {
      setLoading(false);
    }
  };

  const handlePersonaClick = (persona: AIPersonaMetadata) => {
    // Navigate to dashboard with AI filter applied
    window.location.hash = `#dashboard?ai=${persona.ai}`;
  };

  const handleAddNew = () => {
    setEditingPersona(null);
    setFormData({
      icon: '🤖',
      color: '#6366F1',
      accentColor: '#4F46E5',
      characteristics: {
        primary: '',
        secondary: '',
        speed: '',
        strength: '',
        personality: '',
      },
      priorities: { '1': 'Code Readability', '2': 'Performance', '3': 'Security' },
      tags: [],
      description: ''
    });
    setShowModal(true);
  };

  const handleEdit = (persona: AIPersonaMetadata, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingPersona(persona);
    setFormData(persona);
    setShowModal(true);
  };

  const handleDelete = async (persona: AIPersonaMetadata, e: React.MouseEvent) => {
    e.stopPropagation();

    if (!confirm(t('personas.dashboard.deleteConfirm', { name: persona.name }))) {
      return;
    }

    try {
      const response = await fetch(`/api/personas/ai-metadata/${persona.ai}`, {
        method: 'DELETE',
      });

      if (!response.ok) throw new Error(t('personas.dashboard.deleteFailed'));

      await fetchAIPersonasMetadata();
    } catch (err) {
      alert(err instanceof Error ? err.message : t('personas.dashboard.deleteFailed'));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      const url = editingPersona
        ? `/api/personas/ai-metadata/${editingPersona.ai}`
        : '/api/personas/ai-metadata';

      const method = editingPersona ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || t('personas.dashboard.saveFailed'));
      }

      await fetchAIPersonasMetadata();
      setShowModal(false);
    } catch (err) {
      alert(err instanceof Error ? err.message : t('personas.dashboard.saveFailed'));
    }
  };

  // Get all unique tags
  const allTags = Array.from(
    new Set(personas.flatMap((p) => p.tags))
  ).sort();

  // Filter and sort personas
  const filteredPersonas = personas
    .filter((p) => filterTag === 'all' || p.tags.includes(filterTag))
    .sort((a, b) => {
      if (sortBy === 'name') {
        return a.name.localeCompare(b.name);
      } else {
        return a.role.localeCompare(b.role);
      }
    });

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">{t('personas.dashboard.loading')}</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <div className="bg-destructive/10 dark:bg-destructive/20 border border-destructive rounded-lg p-4">
          <h3 className="text-lg font-semibold text-destructive mb-2">{t('common.error')}</h3>
          <p className="text-sm dark:text-foreground">{error}</p>
          <button
            onClick={fetchAIPersonasMetadata}
            className="mt-4 px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90"
          >
            {t('action.retry')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight dark:text-foreground">{t('personas.dashboard.title')}</h2>
          <p className="text-muted-foreground mt-1">
            {t('personas.dashboard.subtitle')}
          </p>
        </div>
        <button
          onClick={handleAddNew}
          className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors"
        >
          <Plus className="h-5 w-5" />
          {t('personas.dashboard.addNew')}
        </button>
      </div>

      {/* Controls */}
      <div className="bg-card dark:bg-card rounded-lg border dark:border-border p-4">
        <div className="flex flex-wrap gap-4 items-center">
          {/* Filter by Tag */}
          <div className="flex-1 min-w-[200px]">
            <label className="text-sm font-medium text-muted-foreground mb-2 block">
              {t('personas.dashboard.filterByTag')}
            </label>
            <select
              value={filterTag}
              onChange={(e) => setFilterTag(e.target.value)}
              className="w-full px-3 py-2 bg-background dark:bg-background border dark:border-border rounded-md dark:text-foreground"
            >
              <option value="all">{t('personas.dashboard.allTags')}</option>
              {allTags.map((tag) => (
                <option key={tag} value={tag}>
                  #{tag}
                </option>
              ))}
            </select>
          </div>

          {/* Sort by */}
          <div className="flex-1 min-w-[200px]">
            <label className="text-sm font-medium text-muted-foreground mb-2 block">
              {t('personas.dashboard.sortBy')}
            </label>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'name' | 'role')}
              className="w-full px-3 py-2 bg-background dark:bg-background border dark:border-border rounded-md dark:text-foreground"
            >
              <option value="name">{t('personas.dashboard.sortByName')}</option>
              <option value="role">{t('personas.dashboard.sortByRole')}</option>
            </select>
          </div>

          {/* Stats */}
          <div className="flex-1 min-w-[200px]">
            <div className="text-sm text-muted-foreground">
              {t('personas.dashboard.showing', { count: filteredPersonas.length, total: personas.length })}
            </div>
          </div>
        </div>
      </div>

      {/* Personas Grid */}
      {filteredPersonas.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-muted-foreground">{t('personas.dashboard.noMatches')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredPersonas.map((persona) => (
            <div key={persona.ai} className="relative group">
              <AIPersonaCard
                persona={persona}
                onClick={() => handlePersonaClick(persona)}
              />
              <div className="absolute top-2 right-2 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity z-10">
                <button
                  onClick={(e) => handleEdit(persona, e)}
                  className="p-2 bg-blue-500 text-white rounded-md hover:bg-blue-600 transition-colors shadow-lg"
                  title={t('common.edit')}
                >
                  <Edit className="h-4 w-4" />
                </button>
                <button
                  onClick={(e) => handleDelete(persona, e)}
                  className="p-2 bg-red-500 text-white rounded-md hover:bg-red-600 transition-colors shadow-lg"
                  title={t('common.delete')}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setShowModal(false)}>
          <div className="bg-card rounded-lg p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-2xl font-bold">
                {editingPersona ? t('personas.dashboard.editPersona') : t('personas.dashboard.addPersona')}
              </h3>
              <button
                onClick={() => setShowModal(false)}
                className="p-2 hover:bg-muted rounded-md transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">{t('personas.dashboard.aiId')}</label>
                  <input
                    type="text"
                    required
                    disabled={!!editingPersona}
                    value={formData.ai || ''}
                    onChange={(e) => setFormData({ ...formData, ai: e.target.value as AIName })}
                    className="w-full px-3 py-2 border rounded-md bg-background"
                    placeholder={t('personas.dashboard.aiIdPlaceholder')}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">{t('personas.dashboard.name')}</label>
                  <input
                    type="text"
                    required
                    value={formData.name || ''}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-3 py-2 border rounded-md bg-background"
                    placeholder={t('personas.dashboard.namePlaceholder')}
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">{t('personas.dashboard.role')}</label>
                <input
                  type="text"
                  required
                  value={formData.role || ''}
                  onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                  className="w-full px-3 py-2 border rounded-md bg-background"
                  placeholder={t('personas.dashboard.rolePlaceholder')}
                />
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">{t('personas.dashboard.icon')}</label>
                  <input
                    type="text"
                    value={formData.icon || ''}
                    onChange={(e) => setFormData({ ...formData, icon: e.target.value })}
                    className="w-full px-3 py-2 border rounded-md bg-background text-center text-2xl"
                    placeholder="🤖"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">{t('personas.dashboard.color')}</label>
                  <input
                    type="color"
                    value={formData.color || '#6366F1'}
                    onChange={(e) => setFormData({ ...formData, color: e.target.value })}
                    className="w-full h-10 border rounded-md cursor-pointer"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">{t('personas.dashboard.accentColor')}</label>
                  <input
                    type="color"
                    value={formData.accentColor || '#4F46E5'}
                    onChange={(e) => setFormData({ ...formData, accentColor: e.target.value })}
                    className="w-full h-10 border rounded-md cursor-pointer"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">{t('personas.dashboard.description')}</label>
                <textarea
                  value={formData.description || ''}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3 py-2 border rounded-md bg-background"
                  rows={3}
                  placeholder={t('personas.dashboard.descriptionPlaceholder')}
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">{t('personas.dashboard.tags')}</label>
                <input
                  type="text"
                  value={formData.tags?.join(', ') || ''}
                  onChange={(e) => setFormData({ ...formData, tags: e.target.value.split(',').map(t => t.trim()).filter(Boolean) })}
                  className="w-full px-3 py-2 border rounded-md bg-background"
                  placeholder={t('personas.dashboard.tagsPlaceholder')}
                />
              </div>

              <div className="flex gap-4 justify-end pt-4 border-t">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 border rounded-md hover:bg-muted transition-colors"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors"
                >
                  {editingPersona ? t('personas.dashboard.update') : t('personas.dashboard.create')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AIPersonasDashboard;
