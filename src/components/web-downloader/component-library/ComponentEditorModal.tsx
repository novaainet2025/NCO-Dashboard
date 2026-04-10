/**
 * Component Editor Modal
 *
 * 원본 컴포넌트 편집 모달
 * - 코드 편집
 * - 메타데이터 수정
 * - 저장 시 모든 인스턴스 업데이트
 */

import React, { useState, useEffect } from 'react';
import { X, Save, Code, Settings, Eye, Loader2, RefreshCw } from 'lucide-react';
import type { StoredComponent } from '@/types/component-system';

import { systemLogger } from '@/lib/logger';
interface ComponentEditorModalProps {
  isOpen: boolean;
  component: StoredComponent | null;
  onClose: () => void;
  onSave: (updated: StoredComponent) => void;
}

export function ComponentEditorModal({
  isOpen,
  component,
  onClose,
  onSave,
}: ComponentEditorModalProps) {
  const [activeTab, setActiveTab] = useState<'code' | 'meta' | 'preview'>('code');
  const [editedCode, setEditedCode] = useState('');
  const [editedStyles, setEditedStyles] = useState('');
  const [editedName, setEditedName] = useState('');
  const [editedDescription, setEditedDescription] = useState('');
  const [editedTags, setEditedTags] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);

  // 컴포넌트 데이터 로드
  useEffect(() => {
    if (component) {
      setEditedCode(component.code?.tsx || '');
      setEditedStyles(component.code?.styles || '');
      setEditedName(component.name);
      setEditedDescription(component.description || '');
      setEditedTags(component.tags || []);
      setHasChanges(false);
    }
  }, [component]);

  // 변경 감지
  useEffect(() => {
    if (!component) return;
    const changed =
      editedCode !== (component.code?.tsx || '') ||
      editedStyles !== (component.code?.styles || '') ||
      editedName !== component.name ||
      editedDescription !== (component.description || '') ||
      JSON.stringify(editedTags) !== JSON.stringify(component.tags || []);
    setHasChanges(changed);
  }, [component, editedCode, editedStyles, editedName, editedDescription, editedTags]);

  // 저장
  const handleSave = async () => {
    if (!component) return;

    setSaving(true);
    try {
      const response = await fetch('/api/components/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: component.id,
          updates: {
            name: editedName,
            description: editedDescription,
            tags: editedTags,
            code: {
              ...component.code,
              tsx: editedCode,
              styles: editedStyles,
            }
          }
        })
      });

      const data = await response.json();
      if (data.success) {
        onSave(data.component);
        setHasChanges(false);
      } else {
        alert('저장 실패: ' + data.error);
      }
    } catch (error) {
      systemLogger.error('Save failed:', error);
      alert('저장 중 오류가 발생했습니다.');
    } finally {
      setSaving(false);
    }
  };

  // 되돌리기
  const handleReset = () => {
    if (!component) return;
    if (!confirm('모든 변경 사항을 되돌리시겠습니까?')) return;

    setEditedCode(component.code?.tsx || '');
    setEditedStyles(component.code?.styles || '');
    setEditedName(component.name);
    setEditedDescription(component.description || '');
    setEditedTags(component.tags || []);
    setHasChanges(false);
  };

  // 닫기 확인
  const handleClose = () => {
    if (hasChanges) {
      if (!confirm('저장하지 않은 변경 사항이 있습니다. 닫으시겠습니까?')) {
        return;
      }
    }
    onClose();
  };

  if (!isOpen || !component) return null;

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50">
      <div className="bg-background rounded-xl shadow-2xl w-full max-w-6xl h-[85vh] flex flex-col">
        {/* 헤더 */}
        <div className="flex items-center justify-between p-4 border-b border-border">
          <div className="flex items-center gap-3">
            <Code className="w-5 h-5 text-blue-400" />
            <span className="font-semibold text-white">컴포넌트 편집</span>
            <span className="text-sm text-gray-400">- {component.name}</span>
            {hasChanges && (
              <span className="px-2 py-0.5 bg-yellow-600/30 text-yellow-400 text-xs rounded">
                수정됨
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleReset}
              disabled={!hasChanges}
              className="flex items-center gap-1 px-3 py-1.5 bg-gray-700 hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded text-sm"
            >
              <RefreshCw className="w-4 h-4" />
              되돌리기
            </button>
            <button
              onClick={handleSave}
              disabled={saving || !hasChanges}
              className="flex items-center gap-1 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded text-sm"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              저장
            </button>
            <button
              onClick={handleClose}
              className="p-1.5 hover:bg-gray-700 rounded text-gray-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 탭 */}
        <div className="flex border-b border-border">
          <button
            onClick={() => setActiveTab('code')}
            className={`px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === 'code'
                ? 'text-blue-400 border-b-2 border-blue-400'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            <Code className="w-4 h-4 inline mr-1" />
            TSX 코드
          </button>
          <button
            onClick={() => setActiveTab('meta')}
            className={`px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === 'meta'
                ? 'text-blue-400 border-b-2 border-blue-400'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            <Settings className="w-4 h-4 inline mr-1" />
            메타데이터
          </button>
          <button
            onClick={() => setActiveTab('preview')}
            className={`px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === 'preview'
                ? 'text-blue-400 border-b-2 border-blue-400'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            <Eye className="w-4 h-4 inline mr-1" />
            미리보기
          </button>
        </div>

        {/* 본문 */}
        <div className="flex-1 overflow-hidden">
          {activeTab === 'code' && (
            <div className="h-full grid grid-cols-2 gap-4 p-4">
              {/* TSX 코드 */}
              <div className="flex flex-col">
                <label className="text-sm font-medium text-gray-300 mb-2">
                  TSX 코드
                </label>
                <textarea
                  value={editedCode}
                  onChange={(e) => setEditedCode(e.target.value)}
                  className="flex-1 p-3 bg-card border border-border rounded-lg text-gray-300 font-mono text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-500"
                  spellCheck={false}
                />
              </div>

              {/* 스타일 */}
              <div className="flex flex-col">
                <label className="text-sm font-medium text-gray-300 mb-2">
                  CSS / Tailwind 스타일
                </label>
                <textarea
                  value={editedStyles}
                  onChange={(e) => setEditedStyles(e.target.value)}
                  className="flex-1 p-3 bg-card border border-border rounded-lg text-gray-300 font-mono text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-500"
                  spellCheck={false}
                  placeholder="/* 추가 CSS 스타일 또는 Tailwind 클래스 */"
                />
              </div>
            </div>
          )}

          {activeTab === 'meta' && (
            <div className="p-4 space-y-4 max-w-2xl">
              {/* 이름 */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">
                  컴포넌트 이름
                </label>
                <input
                  type="text"
                  value={editedName}
                  onChange={(e) => setEditedName(e.target.value)}
                  className="w-full px-3 py-2 bg-card border border-border rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* 설명 */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">
                  설명
                </label>
                <textarea
                  value={editedDescription}
                  onChange={(e) => setEditedDescription(e.target.value)}
                  rows={3}
                  className="w-full px-3 py-2 bg-card border border-border rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                />
              </div>

              {/* 태그 */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">
                  태그
                </label>
                <div className="flex flex-wrap gap-2 mb-2">
                  {editedTags.map((tag, idx) => (
                    <span
                      key={idx}
                      className="px-2 py-1 bg-blue-600/30 text-blue-300 text-sm rounded-full flex items-center gap-1"
                    >
                      {tag}
                      <button
                        onClick={() => setEditedTags(editedTags.filter((_, i) => i !== idx))}
                        className="hover:text-white"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
                <input
                  type="text"
                  placeholder="태그 입력 후 Enter"
                  className="w-full px-3 py-2 bg-card border border-border rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  onKeyPress={(e) => {
                    if (e.key === 'Enter') {
                      const input = e.currentTarget;
                      const tag = input.value.trim().toLowerCase();
                      if (tag && !editedTags.includes(tag)) {
                        setEditedTags([...editedTags, tag]);
                        input.value = '';
                      }
                    }
                  }}
                />
              </div>

              {/* 메타 정보 */}
              <div className="p-3 bg-card/50 rounded-lg text-xs text-gray-400 space-y-1">
                <div>ID: {component.id}</div>
                <div>버전: {component.version}</div>
                <div>생성일: {new Date(component.createdAt).toLocaleString()}</div>
                <div>수정일: {new Date(component.updatedAt).toLocaleString()}</div>
                {component.sourceUrl && <div>원본: {component.sourceUrl}</div>}
              </div>
            </div>
          )}

          {activeTab === 'preview' && (
            <div className="h-full p-4">
              <div className="h-full bg-white rounded-lg overflow-auto">
                {/* 실제로는 iframe이나 sandboxed 환경에서 렌더링 필요 */}
                <div className="p-4 text-gray-800">
                  <div className="text-sm text-gray-500 mb-4">
                    미리보기 (TSX 렌더링 미지원 - 코드만 표시)
                  </div>
                  <pre className="text-xs bg-gray-100 p-4 rounded overflow-auto">
                    {editedCode}
                  </pre>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 푸터 */}
        <div className="p-3 border-t border-border bg-card/50">
          <div className="text-xs text-gray-400 text-center">
            원본 컴포넌트를 수정하면 이 컴포넌트를 사용하는 모든 인스턴스에 영향을 줍니다.
          </div>
        </div>
      </div>
    </div>
  );
}

export default ComponentEditorModal;
