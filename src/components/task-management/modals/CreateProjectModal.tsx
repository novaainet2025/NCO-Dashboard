/**
 * CreateProjectModal - 프로젝트 생성/수정 모달
 */

import React, { useState, useEffect } from 'react';
import {
  X,
  FolderPlus,
  Bot,
  Tag,
  Palette,
  Save,
  Loader2
} from 'lucide-react';
import type { TaskMasterProject } from '@/types/task-master';

interface CreateProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (project: Partial<TaskMasterProject>) => Promise<void>;
  editProject?: TaskMasterProject | null;
}

const PRESET_COLORS = [
  '#3B82F6', // blue
  '#10B981', // green
  '#F59E0B', // amber
  '#EF4444', // red
  '#8B5CF6', // purple
  '#EC4899', // pink
  '#06B6D4', // cyan
  '#84CC16', // lime
];

const AI_OPTIONS = [
  { id: 'gemini', name: 'Google Gemini' },
  { id: 'codex', name: 'OpenAI Codex' },
  { id: 'ollama', name: 'Ollama (Local)' },
  { id: 'claude-code', name: 'Claude Code' },
  { id: 'copilot', name: 'GitHub Copilot' },
  { id: 'cursor-agent', name: 'Cursor Agent' },
];

export const CreateProjectModal: React.FC<CreateProjectModalProps> = ({
  isOpen,
  onClose,
  onSave,
  editProject,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [primaryAI, setPrimaryAI] = useState('');
  const [color, setColor] = useState('#3B82F6');
  const [keywords, setKeywords] = useState('');
  const [aiList, setAIList] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  // 수정 모드일 때 기존 값 로드
  useEffect(() => {
    if (editProject) {
      setName(editProject.name);
      setDescription(editProject.description);
      setPrimaryAI(editProject.primaryAI || '');
      setColor(editProject.color || '#3B82F6');
      setKeywords(editProject.taskFilter?.keywords?.join(', ') || '');
      setAIList(editProject.taskFilter?.aiList || []);
    } else {
      // 초기화
      setName('');
      setDescription('');
      setPrimaryAI('');
      setColor('#3B82F6');
      setKeywords('');
      setAIList([]);
    }
  }, [editProject, isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setIsSaving(true);
    try {
      await onSave({
        name: name.trim(),
        description: description.trim(),
        primaryAI: primaryAI || undefined,
        color,
        taskFilter: {
          keywords: keywords ? keywords.split(',').map(k => k.trim()).filter(Boolean) : [],
          aiList: aiList.length > 0 ? aiList : undefined,
        },
      });
      onClose();
    } catch (error) {
      // [REMOVED] console.error('Failed to save project:', error);
    } finally {
      setIsSaving(false);
    }
  };

  const toggleAI = (ai: string) => {
    setAIList(prev =>
      prev.includes(ai)
        ? prev.filter(a => a !== ai)
        : [...prev, ai]
    );
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div
        className="bg-card border rounded-lg w-full max-w-lg shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <FolderPlus className="w-5 h-5 text-blue-500" />
            {editProject ? '프로젝트 수정' : '새 프로젝트 만들기'}
          </h2>
          <button onClick={onClose} className="p-1 hover:bg-muted rounded">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          {/* Name */}
          <div>
            <label className="block text-sm font-medium mb-1">
              프로젝트 이름 <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="예: Dashboard 리팩토링"
              className="w-full px-3 py-2 border rounded-lg bg-background"
              required
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium mb-1">설명</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="프로젝트 설명을 입력하세요..."
              className="w-full px-3 py-2 border rounded-lg bg-background resize-none"
              rows={3}
            />
          </div>

          {/* Color */}
          <div>
            <label className="block text-sm font-medium mb-2 flex items-center gap-2">
              <Palette className="w-4 h-4" /> 프로젝트 색상
            </label>
            <div className="flex items-center gap-2">
              {PRESET_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`w-8 h-8 rounded-full transition-all ${
                    color === c ? 'ring-2 ring-offset-2 ring-blue-500' : ''
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          {/* Primary AI */}
          <div>
            <label className="block text-sm font-medium mb-2 flex items-center gap-2">
              <Bot className="w-4 h-4" /> 주 담당 AI
            </label>
            <select
              value={primaryAI}
              onChange={(e) => setPrimaryAI(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg bg-background"
            >
              <option value="">선택 안함</option>
              {AI_OPTIONS.map((ai) => (
                <option key={ai.id} value={ai.id}>{ai.name}</option>
              ))}
            </select>
          </div>

          {/* Task Filter - Keywords */}
          <div>
            <label className="block text-sm font-medium mb-1 flex items-center gap-2">
              <Tag className="w-4 h-4" /> 작업 필터 키워드
            </label>
            <input
              type="text"
              value={keywords}
              onChange={(e) => setKeywords(e.target.value)}
              placeholder="쉼표로 구분 (예: dashboard, refactor, ui)"
              className="w-full px-3 py-2 border rounded-lg bg-background"
            />
            <p className="text-xs text-muted-foreground mt-1">
              입력한 키워드가 포함된 작업만 이 프로젝트에 표시됩니다
            </p>
          </div>

          {/* Task Filter - AI List */}
          <div>
            <label className="block text-sm font-medium mb-2">
              작업 필터 AI (선택된 AI의 작업만 표시)
            </label>
            <div className="flex flex-wrap gap-2">
              {AI_OPTIONS.map((ai) => (
                <button
                  key={ai.id}
                  type="button"
                  onClick={() => toggleAI(ai.id)}
                  className={`px-3 py-1.5 text-sm rounded-full border transition-colors ${
                    aiList.includes(ai.id)
                      ? 'bg-blue-100 border-blue-500 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
                      : 'border-border hover:bg-muted'
                  }`}
                >
                  {ai.name}
                </button>
              ))}
            </div>
          </div>
        </form>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 p-4 border-t bg-muted/30">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm border rounded-lg hover:bg-muted"
          >
            취소
          </button>
          <button
            onClick={handleSubmit}
            disabled={!name.trim() || isSaving}
            className="flex items-center gap-2 px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
          >
            {isSaving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            {editProject ? '저장' : '만들기'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default CreateProjectModal;
