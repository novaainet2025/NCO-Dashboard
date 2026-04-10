import { Delete, Edit, List } from 'lucide-react';

import React from 'react';
import type { AIName } from '@/types/app';

interface Persona {
  name: string;
  ai: string;
  prompt: string;
  inherits?: string;
  tags?: string[];
}

const availableAiModels: AIName[] = ['claude-code', 'gemini', 'gemini-api', 'codex', 'ollama', 'copilot', 'cursor-agent', 'aider', 'opencode'];

interface PersonaEditorTabProps {
  personas: Persona[];
  editingPersona: Persona | null;
  newPersona: Partial<Persona>;
  onNewPersonaChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => void;
  onEditingPersonaChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => void;
  onTagsChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onSubmit: (e: React.FormEvent) => void;
  onDelete: (name: string) => void;
  onStartEdit: (persona: Persona) => void;
  onCancelEdit: () => void;
}

export const PersonaEditorTab: React.FC<PersonaEditorTabProps> = ({
  personas,
  editingPersona,
  newPersona,
  onNewPersonaChange,
  onEditingPersonaChange,
  onTagsChange,
  onSubmit,
  onDelete,
  onStartEdit,
  onCancelEdit,
}) => {
  return (
    <div className="space-y-6">
      {/* Create/Edit Form */}
      <div className="p-6 border rounded-lg shadow-md bg-card">
        <h2 className="text-xl font-semibold mb-4">{editingPersona ? 'Edit Persona' : 'Create New Persona'}</h2>
        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label htmlFor="name" className="block text-sm font-medium mb-1">Name</label>
            <input
              type="text"
              id="name"
              name="name"
              value={editingPersona ? editingPersona.name : newPersona.name}
              onChange={editingPersona ? onEditingPersonaChange : onNewPersonaChange}
              className="w-full px-3 py-2 border rounded-md bg-background"
              required
              disabled={!!editingPersona}
            />
          </div>
          <div>
            <label htmlFor="ai" className="block text-sm font-medium mb-1">AI Model</label>
            <select
              id="ai"
              name="ai"
              value={editingPersona ? editingPersona.ai : newPersona.ai}
              onChange={editingPersona ? onEditingPersonaChange : onNewPersonaChange}
              className="w-full px-3 py-2 border rounded-md bg-background"
              required
            >
              {availableAiModels.map(model => (
                <option key={model} value={model}>{model}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="prompt" className="block text-sm font-medium mb-1">Prompt</label>
            <textarea
              id="prompt"
              name="prompt"
              value={editingPersona ? editingPersona.prompt : newPersona.prompt}
              onChange={editingPersona ? onEditingPersonaChange : onNewPersonaChange}
              rows={4}
              className="w-full px-3 py-2 border rounded-md bg-background"
              required
            ></textarea>
          </div>
          <div>
            <label htmlFor="inherits" className="block text-sm font-medium mb-1">Inherits (Optional)</label>
            <input
              type="text"
              id="inherits"
              name="inherits"
              value={editingPersona ? editingPersona.inherits || '' : newPersona.inherits || ''}
              onChange={editingPersona ? onEditingPersonaChange : onNewPersonaChange}
              className="w-full px-3 py-2 border rounded-md bg-background"
              placeholder="e.g., base-persona"
            />
          </div>
          <div>
            <label htmlFor="tags" className="block text-sm font-medium mb-1">Tags (Comma-separated, Optional)</label>
            <input
              type="text"
              id="tags"
              name="tags"
              value={editingPersona ? (editingPersona.tags || []).join(', ') : (newPersona.tags || []).join(', ')}
              onChange={onTagsChange}
              className="w-full px-3 py-2 border rounded-md bg-background"
              placeholder="e.g., backend, devops"
            />
          </div>
          <div className="flex space-x-4">
            <button
              type="submit"
              className="px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors"
            >
              {editingPersona ? 'Update Persona' : 'Create Persona'}
            </button>
            {editingPersona && (
              <button
                type="button"
                onClick={onCancelEdit}
                className="px-4 py-2 bg-muted text-foreground rounded-md hover:bg-muted/80 transition-colors"
              >
                Cancel Edit
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Existing Personas List */}
      <div>
        <h2 className="text-xl font-semibold mb-4">Existing Personas</h2>
        {personas.length === 0 ? (
          <p className="text-muted-foreground">No personas defined yet. Create one above!</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {personas.map((persona) => (
              <div key={persona.name} className="p-4 border rounded-lg bg-card flex flex-col justify-between">
                <div>
                  <h3 className="text-lg font-bold">{persona.name}</h3>
                  <p className="text-sm text-muted-foreground">AI Model: {persona.ai}</p>
                  {persona.inherits && <p className="text-sm text-muted-foreground">Inherits: {persona.inherits}</p>}
                  {persona.tags && persona.tags.length > 0 && (
                    <p className="text-sm text-muted-foreground">Tags: {persona.tags.join(', ')}</p>
                  )}
                  {persona.prompt && (
                    <div className="mt-2 text-xs bg-muted p-2 rounded">
                      <strong className="block mb-1">Prompt:</strong>
                      <pre className="whitespace-pre-wrap font-mono">{persona.prompt}</pre>
                    </div>
                  )}
                </div>
                <div className="mt-4 flex space-x-2">
                  <button
                    onClick={() => onStartEdit(persona)}
                    className="px-3 py-1 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => onDelete(persona.name)}
                    className="px-3 py-1 bg-red-600 text-white text-sm rounded-md hover:bg-red-700"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
