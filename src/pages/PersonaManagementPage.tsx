
import React, { useState, useEffect } from 'react';
import type { AIName } from '@/types/app';
import { useTranslation } from '@/lib/i18n';

interface Persona {
  name: string;
  ai: string;
  prompt: string;
  inherits?: string;
  tags?: string[];
}

const availableAiModels: AIName[] = ['claude-code', 'gemini', 'gemini-api', 'codex', 'ollama', 'copilot', 'cursor-agent', 'aider', 'opencode'];

const PersonaManagement: React.FC = () => {
  const { t } = useTranslation();
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [editingPersona, setEditingPersona] = useState<Persona | null>(null);
  const [newPersona, setNewPersona] = useState<Partial<Persona>>({
    name: '',
    ai: availableAiModels[0],
    prompt: '',
    inherits: undefined,
    tags: [],
  });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    fetchPersonas();
  }, []);

  const fetchPersonas = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/personas');
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const data = await response.json();
      setPersonas(data.personas);
    } catch (e: any) {
      setError(t('personas.management.errorFetch') + `: ${e.message}`);
    } finally {
      setLoading(false);
    }
  };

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

  const handleSubmit = async (e: React.FormEvent) => {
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
        throw new Error(errorData.error || t('personas.management.errorSave'));
      }

      setEditingPersona(null);
      setNewPersona({
        name: '',
        ai: availableAiModels[0],
        prompt: '',
        inherits: undefined,
        tags: [],
      });
      fetchPersonas();
    } catch (e: any) {
      setError(t('personas.management.errorSaving') + `: ${e.message}`);
    }
  };

  const handleDelete = async (name: string) => {
    if (!window.confirm(t('personas.management.confirmDelete'))) return;
    setError(null);
    try {
      const response = await fetch(`/api/personas/${name}`, {
        method: 'DELETE',
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || t('personas.management.errorDelete'));
      }
      fetchPersonas();
    } catch (e: any) {
      setError(t('personas.management.errorDeleting') + `: ${e.message}`);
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
    }); // Clear new persona form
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

  if (loading) return <div className="p-4 text-center">{t('personas.management.loading')}</div>;

  return (
    <div className="p-4 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold mb-6">{t('personas.management.title')}</h1>

      {error && <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative mb-4" role="alert">{error}</div>}

      <div className="mb-8 p-6 border rounded-lg shadow-md bg-white">
        <h2 className="text-xl font-semibold mb-4">{editingPersona ? t('personas.management.editPersona') : t('personas.createNew')}</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="name" className="block text-sm font-medium text-gray-700">{t('personas.management.fieldName')}</label>
            <input
              type="text"
              id="name"
              name="name"
              value={editingPersona ? editingPersona.name : newPersona.name}
              onChange={editingPersona ? handleEditingPersonaInputChange : handleNewPersonaInputChange}
              className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2"
              required
              disabled={!!editingPersona}
            />
          </div>
          <div>
            <label htmlFor="ai" className="block text-sm font-medium text-gray-700">{t('personas.management.fieldAiModel')}</label>
            <select
              id="ai"
              name="ai"
              value={editingPersona ? editingPersona.ai : newPersona.ai}
              onChange={editingPersona ? handleEditingPersonaInputChange : handleNewPersonaInputChange}
              className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2"
              required
            >
              {availableAiModels.map(model => (
                <option key={model} value={model}>{model}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="prompt" className="block text-sm font-medium text-gray-700">{t('personas.management.fieldPrompt')}</label>
            <textarea
              id="prompt"
              name="prompt"
              value={editingPersona ? editingPersona.prompt : newPersona.prompt}
              onChange={editingPersona ? handleEditingPersonaInputChange : handleNewPersonaInputChange}
              rows={4}
              className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2"
              required
            ></textarea>
          </div>
          <div>
            <label htmlFor="inherits" className="block text-sm font-medium text-gray-700">{t('personas.management.fieldInherits')}</label>
            <input
              type="text"
              id="inherits"
              name="inherits"
              value={editingPersona ? editingPersona.inherits || '' : newPersona.inherits || ''}
              onChange={editingPersona ? handleEditingPersonaInputChange : handleNewPersonaInputChange}
              className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2"
              placeholder={t('personas.management.fieldInheritsPlaceholder')}
            />
          </div>
          <div>
            <label htmlFor="tags" className="block text-sm font-medium text-gray-700">{t('personas.management.fieldTags')}</label>
            <input
              type="text"
              id="tags"
              name="tags"
              value={editingPersona ? (editingPersona.tags || []).join(', ') : (newPersona.tags || []).join(', ')}
              onChange={handleTagsChange}
              className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2"
              placeholder={t('personas.management.fieldTagsPlaceholder')}
            />
          </div>
          <div className="flex space-x-4">
            <button
              type="submit"
              className="px-4 py-2 bg-blue-600 text-white font-semibold rounded-md shadow-sm hover:bg-blue-700"
            >
              {editingPersona ? t('personas.management.updatePersona') : t('personas.management.createPersona')}
            </button>
            {editingPersona && (
              <button
                type="button"
                onClick={cancelEdit}
                className="px-4 py-2 bg-gray-300 text-gray-800 font-semibold rounded-md shadow-sm hover:bg-gray-400"
              >
                {t('personas.management.cancelEdit')}
              </button>
            )}
          </div>
        </form>
      </div>

      <h2 className="text-xl font-semibold mb-4">{t('personas.management.existingPersonas')}</h2>
      {personas.length === 0 ? (
        <p>{t('personas.management.noPersonas')}</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {personas.map((persona) => (
            <div key={persona.name} className="p-4 border rounded-lg shadow-sm bg-gray-50 flex flex-col justify-between">
              <div>
                <h3 className="text-lg font-bold">
                  {persona.name}
                </h3>
                <p className="text-sm text-gray-600">{t('personas.management.aiModelLabel')}: {persona.ai}</p>
                {persona.inherits && <p className="text-sm text-gray-600">{t('personas.management.inheritsLabel')}: {persona.inherits}</p>}
                {persona.tags && persona.tags.length > 0 && (
                  <p className="text-sm text-gray-600">{t('personas.management.tagsLabel')}: {persona.tags.join(', ')}</p>
                )}
                {persona.prompt && (
                  <div className="mt-2 text-xs bg-gray-100 p-2 rounded">
                    <strong className="block mb-1">{t('personas.management.promptLabel')}:</strong>
                    <pre className="whitespace-pre-wrap font-mono">{persona.prompt}</pre>
                  </div>
                )}
              </div>
              <div className="mt-4 flex space-x-2">
                <button
                  onClick={() => startEdit(persona)}
                  className="px-3 py-1 bg-yellow-500 text-white text-sm rounded-md hover:bg-yellow-600"
                >
                  {t('common.edit')}
                </button>
                <button
                  onClick={() => handleDelete(persona.name)}
                  className="px-3 py-1 bg-red-600 text-white text-sm rounded-md hover:bg-red-700"
                >
                  {t('common.delete')}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default PersonaManagement;
