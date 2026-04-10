import { Settings, Users } from 'lucide-react';

import React, { useState, useEffect, lazy, Suspense } from 'react';
import type { AIName } from '@/types/app';

import { componentLogger } from '@/lib/logger';
// Lazy load tabs for better code splitting
const PersonaGalleryTab = lazy(() => import('./tabs/PersonaGalleryTab').then(m => ({ default: m.PersonaGalleryTab })));
const PersonaEditorTab = lazy(() => import('./tabs/PersonaEditorTab').then(m => ({ default: m.PersonaEditorTab })));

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

interface Persona {
  name: string;
  ai: string;
  prompt: string;
  inherits?: string;
  tags?: string[];
}

type TabType = 'gallery' | 'editor' | 'settings';

const availableAiModels: AIName[] = ['claude-code', 'gemini', 'gemini-api', 'codex', 'ollama', 'copilot', 'cursor-agent', 'aider', 'opencode'];

export const UnifiedPersonaManager: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabType>('gallery');

  // Gallery state
  const [personas, setPersonas] = useState<AIPersonaMetadata[]>([]);
  const [filterTag, setFilterTag] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'name' | 'role'>('name');

  // Editor state
  const [editorPersonas, setEditorPersonas] = useState<Persona[]>([]);
  const [editingPersona, setEditingPersona] = useState<Persona | null>(null);
  const [newPersona, setNewPersona] = useState<Partial<Persona>>({
    name: '',
    ai: availableAiModels[0],
    prompt: '',
    inherits: undefined,
    tags: [],
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchAIPersonasMetadata();
    fetchEditorPersonas();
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
      // Handle NCO API response format: { success, metadata: [...] }
      const personasData = data.metadata || data.personas || data;
      const personasArray = Array.isArray(personasData)
        ? personasData
        : Object.values(personasData);

      // Transform NCO metadata format to AIPersonaMetadata format
      const transformedPersonas: AIPersonaMetadata[] = personasArray.map((item: any) => ({
        name: item.name || item.id,
        ai: item.id || item.provider,
        role: item.description?.split(' ')[0] || 'AI Assistant',
        icon: getAIIcon(item.id || item.provider),
        color: getAIColor(item.id || item.provider),
        accentColor: getAIAccentColor(item.id || item.provider),
        characteristics: {
          primary: item.capabilities?.[0] || 'general',
          secondary: item.capabilities?.[1] || 'assistant',
          speed: item.supportsStreaming ? 'Fast' : 'Standard',
          strength: item.contextWindow > 50000 ? 'High Context' : 'Standard',
          personality: item.description || 'AI Assistant',
        },
        priorities: {
          '1': item.capabilities?.[0] || 'text-generation',
          '2': item.capabilities?.[1] || 'code-generation',
          '3': item.capabilities?.[2] || 'conversation',
        },
        description: item.description || `${item.name} AI model`,
        tags: item.capabilities || ['ai', 'assistant'],
      }));

      setPersonas(transformedPersonas);
    } catch (e: any) {
      setError(`Failed to fetch AI personas: ${e.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Helper functions for AI styling (CSS hex colors for inline styles)
  const getAIIcon = (ai: string): string => {
    const icons: Record<string, string> = {
      'gemini': '💎',
      'codex': '🤖',
      'ollama': '🦙',
      'claude-code': '🧠',
      'copilot': '✈️',
      'cursor-agent': '🎯',
    };
    return icons[ai] || '🤖';
  };

  const getAIColor = (ai: string): string => {
    const colors: Record<string, string> = {
      'gemini': '#3B82F6',      // blue-500
      'codex': '#22C55E',       // green-500
      'ollama': '#F97316',      // orange-500
      'claude-code': '#A855F7', // purple-500
      'copilot': '#374151',     // gray-700
      'cursor-agent': '#EC4899', // pink-500
    };
    return colors[ai] || '#6B7280'; // gray-500
  };

  const getAIAccentColor = (ai: string): string => {
    const colors: Record<string, string> = {
      'gemini': '#60A5FA',      // blue-400
      'codex': '#4ADE80',       // green-400
      'ollama': '#FB923C',      // orange-400
      'claude-code': '#C084FC', // purple-400
      'copilot': '#9CA3AF',     // gray-400
      'cursor-agent': '#F472B6', // pink-400
    };
    return colors[ai] || '#9CA3AF'; // gray-400
  };

  const fetchEditorPersonas = async () => {
    try {
      const response = await fetch('/api/personas');
      if (response.ok) {
        const data = await response.json();
        setEditorPersonas(data.personas);
      }
    } catch (e: any) {
      componentLogger.error('Failed to fetch editor personas:', e);
    }
  };

  const handlePersonaClick = (persona: AIPersonaMetadata) => {
    window.location.hash = `#dashboard?ai=${persona.ai}`;
  };

  const handleAddNew = () => {
    setActiveTab('editor');
    setEditingPersona(null);
    setNewPersona({
      name: '',
      ai: availableAiModels[0],
      prompt: '',
      inherits: undefined,
      tags: [],
    });
  };

  const handleEdit = (persona: AIPersonaMetadata, e: React.MouseEvent) => {
    e.stopPropagation();
    setActiveTab('editor');
  };

  const handleDelete = async (persona: AIPersonaMetadata, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm(`Delete ${persona.name}? This action cannot be undone.`)) {
      return;
    }
    try {
      const response = await fetch(`/api/personas/ai-metadata/${persona.ai}`, {
        method: 'DELETE',
      });
      if (!response.ok) throw new Error('Failed to delete persona');
      await fetchAIPersonasMetadata();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to delete persona');
    }
  };

  // Editor handlers
  const handleNewPersonaInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setNewPersona({ ...newPersona, [name]: value });
  };

  const handleEditingPersonaInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    if (editingPersona) {
      setEditingPersona({ ...editingPersona, [name]: value });
    }
  };

  const handleTagsChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const tags = e.target.value.split(',').map(tag => tag.trim()).filter(tag => tag.length > 0);
    if (editingPersona) {
      setEditingPersona({ ...editingPersona, tags });
    } else {
      setNewPersona({ ...newPersona, tags });
    }
  };

  const handleEditorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      let response;
      if (editingPersona) {
        response = await fetch(`/api/personas/${editingPersona.name}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(editingPersona),
        });
      } else {
        response = await fetch('/api/personas', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: newPersona.name,
            ai: newPersona.ai,
            prompt: newPersona.prompt,
            inherits: newPersona.inherits,
            tags: newPersona.tags,
          }),
        });
      }
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to save persona');
      }
      setEditingPersona(null);
      setNewPersona({
        name: '',
        ai: availableAiModels[0],
        prompt: '',
        inherits: undefined,
        tags: [],
      });
      fetchEditorPersonas();
    } catch (e: any) {
      setError(`Error saving persona: ${e.message}`);
    }
  };

  const handleEditorDelete = async (name: string) => {
    if (!window.confirm('Are you sure you want to delete this persona?')) return;
    setError(null);
    try {
      const response = await fetch(`/api/personas/${name}`, {
        method: 'DELETE',
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to delete persona');
      }
      fetchEditorPersonas();
    } catch (e: any) {
      setError(`Error deleting persona: ${e.message}`);
    }
  };

  const startEdit = (persona: Persona) => {
    setEditingPersona({ ...persona });
    setNewPersona({
      name: '',
      ai: availableAiModels[0],
      prompt: '',
      inherits: undefined,
      tags: [],
    });
  };

  const cancelEdit = () => {
    setEditingPersona(null);
    setNewPersona({
      name: '',
      ai: availableAiModels[0],
      prompt: '',
      inherits: undefined,
      tags: [],
    });
  };

  const allTags = Array.from(new Set(personas.flatMap((p) => p.tags))).sort();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading personas...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center gap-3 mb-2">
          <Users className="h-8 w-8 text-primary" />
          <h2 className="text-3xl font-bold tracking-tight">Persona Management</h2>
        </div>
        <p className="text-muted-foreground">
          Unified persona management: AI metadata gallery and custom persona editor
        </p>
      </div>

      {/* Error Display */}
      {error && (
        <div className="bg-destructive/10 border border-destructive rounded-lg p-4">
          <h3 className="text-lg font-semibold text-destructive mb-2">Error</h3>
          <p className="text-sm">{error}</p>
        </div>
      )}

      {/* Tabs */}
      <div className="border-b border-border">
        <nav className="flex gap-4">
          <button
            onClick={() => setActiveTab('gallery')}
            className={`pb-3 px-1 border-b-2 font-medium text-sm transition-colors ${
              activeTab === 'gallery'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
            }`}
          >
            Gallery
          </button>
          <button
            onClick={() => setActiveTab('editor')}
            className={`pb-3 px-1 border-b-2 font-medium text-sm transition-colors ${
              activeTab === 'editor'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
            }`}
          >
            Editor
          </button>
          <button
            onClick={() => setActiveTab('settings')}
            className={`pb-3 px-1 border-b-2 font-medium text-sm transition-colors ${
              activeTab === 'settings'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
            }`}
          >
            Settings
          </button>
        </nav>
      </div>

      {/* Tab Content */}
      <Suspense fallback={
        <div className="space-y-4 animate-pulse p-6">
          <div className="h-8 bg-muted rounded w-1/4"></div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-48 bg-muted rounded"></div>
            ))}
          </div>
        </div>
      }>
        {activeTab === 'gallery' && (
          <PersonaGalleryTab
            personas={personas}
            filterTag={filterTag}
            sortBy={sortBy}
            allTags={allTags}
            onFilterChange={setFilterTag}
            onSortChange={setSortBy}
            onPersonaClick={handlePersonaClick}
            onAddNew={handleAddNew}
            onEdit={handleEdit}
            onDelete={handleDelete}
          />
        )}

        {activeTab === 'editor' && (
          <PersonaEditorTab
            personas={editorPersonas}
            editingPersona={editingPersona}
            newPersona={newPersona}
            onNewPersonaChange={handleNewPersonaInputChange}
            onEditingPersonaChange={handleEditingPersonaInputChange}
            onTagsChange={handleTagsChange}
            onSubmit={handleEditorSubmit}
            onDelete={handleEditorDelete}
            onStartEdit={startEdit}
            onCancelEdit={cancelEdit}
          />
        )}
      </Suspense>

      {activeTab === 'settings' && (
        <div className="bg-card rounded-lg border p-6">
          <h3 className="text-xl font-semibold mb-4">Persona Settings</h3>
          <div className="space-y-4">
            <div className="p-4 bg-muted rounded-lg">
              <p className="font-medium mb-2">Default AI Model</p>
              <select className="w-full px-3 py-2 border rounded-md bg-background">
                {availableAiModels.map(model => (
                  <option key={model} value={model}>{model}</option>
                ))}
              </select>
            </div>
            <div className="p-4 bg-muted rounded-lg">
              <p className="font-medium mb-2">Auto-sync with NCO Engine</p>
              <label className="flex items-center gap-2">
                <input type="checkbox" className="w-4 h-4" />
                <span className="text-sm">Automatically sync personas with NCO backend</span>
              </label>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default UnifiedPersonaManager;
