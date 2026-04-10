/**
 * Component Library Sidebar
 *
 * 저장된 컴포넌트 검색, 리스트, 프리뷰, 드래그 앤 드롭 기능
 * - 로컬 (다운로드 폴더) 및 Next.js 프로젝트 이중 관리 지원
 */

import React, { useState, useEffect, useCallback } from 'react';
import DOMPurify from 'dompurify';
import {
  Search,
  Layers,
  FolderOpen,
  GripVertical,
  Eye,
  Edit,
  Trash2,
  X,
  HardDrive,
  FileCode,
  RefreshCw,
  ArrowRightLeft,
  Copy,
} from 'lucide-react';
import type { StoredComponent, ComponentStorageLocation } from '@/types/component-system';
import { ComponentThumbnail } from './ComponentThumbnail';

import { systemLogger } from '@/lib/logger';
interface ComponentLibrarySidebarProps {
  isOpen: boolean;
  onClose: () => void;
  onDragStart: (component: StoredComponent) => void;
  onComponentSelect: (component: StoredComponent) => void;
  onEditComponent: (component: StoredComponent) => void;
  taskId?: string; // 현재 작업 중인 다운로드 task ID
  nextjsProject?: string; // Next.js 프로젝트 경로
}

export function ComponentLibrarySidebar({
  isOpen,
  onClose,
  onDragStart,
  onComponentSelect,
  onEditComponent,
  taskId,
  nextjsProject,
}: ComponentLibrarySidebarProps) {
  const [components, setComponents] = useState<StoredComponent[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [previewComponent, setPreviewComponent] = useState<StoredComponent | null>(null);
  const [draggedComponent, setDraggedComponent] = useState<StoredComponent | null>(null);

  // 이중 저장소 관리 (Dual Storage Management)
  const [storageTab, setStorageTab] = useState<'all' | 'local' | 'nextjs'>('all');
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  // 컴포넌트 목록 로드 (로컬 + Next.js 모두)
  const loadComponents = useCallback(async () => {
    setLoading(true);
    try {
      // 로컬 컴포넌트 로드
      const localResponse = await fetch('/api/components/');
      const localData = await localResponse.json();
      const localComponents: StoredComponent[] = (localData.components || []).map(
        (c: StoredComponent) => ({ ...c, storage: c.storage || 'local' as ComponentStorageLocation })
      );

      // Next.js 프로젝트 컴포넌트 로드 (프로젝트가 지정된 경우)
      let nextjsComponents: StoredComponent[] = [];
      if (nextjsProject || taskId) {
        try {
          const nextjsResponse = await fetch(
            `/api/components/nextjs?${taskId ? `taskId=${taskId}` : ''}${nextjsProject ? `&project=${encodeURIComponent(nextjsProject)}` : ''}`
          );
          if (nextjsResponse.ok) {
            const nextjsData = await nextjsResponse.json();
            nextjsComponents = (nextjsData.components || []).map(
              (c: StoredComponent) => ({ ...c, storage: 'nextjs' as ComponentStorageLocation })
            );
          }
        } catch (e) {
          systemLogger.warn('Failed to load Next.js components:', e);
        }
      }

      // 병합하여 설정
      setComponents([...localComponents, ...nextjsComponents]);
    } catch (error) {
      systemLogger.error('Failed to load components:', error);
    } finally {
      setLoading(false);
    }
  }, [taskId, nextjsProject]);

  // 저장소 간 동기화
  const syncToStorage = useCallback(async (component: StoredComponent, targetStorage: ComponentStorageLocation) => {
    setIsSyncing(true);
    setSyncMessage('동기화 중...');
    try {
      const response = await fetch('/api/components/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          componentId: component.id,
          targetStorage,
          taskId,
          nextjsProject,
        }),
      });
      const data = await response.json();
      if (data.success) {
        setSyncMessage(`${targetStorage === 'nextjs' ? 'Next.js' : '로컬'}로 동기화 완료`);
        loadComponents();
      } else {
        setSyncMessage('동기화 실패: ' + (data.error || '알 수 없는 오류'));
      }
    } catch (error) {
      systemLogger.error('Sync failed:', error);
      setSyncMessage('동기화 실패');
    } finally {
      setIsSyncing(false);
      setTimeout(() => setSyncMessage(null), 3000);
    }
  }, [taskId, nextjsProject, loadComponents]);

  // 컴포넌트 복사 (다른 저장소로)
  const copyToStorage = useCallback(async (component: StoredComponent, targetStorage: ComponentStorageLocation) => {
    setIsSyncing(true);
    setSyncMessage('복사 중...');
    try {
      const response = await fetch('/api/components/copy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          component,
          targetStorage,
          taskId,
          nextjsProject,
        }),
      });
      const data = await response.json();
      if (data.success) {
        setSyncMessage(`${targetStorage === 'nextjs' ? 'Next.js' : '로컬'}로 복사 완료`);
        loadComponents();
      } else {
        setSyncMessage('복사 실패: ' + (data.error || '알 수 없는 오류'));
      }
    } catch (error) {
      systemLogger.error('Copy failed:', error);
      setSyncMessage('복사 실패');
    } finally {
      setIsSyncing(false);
      setTimeout(() => setSyncMessage(null), 3000);
    }
  }, [taskId, nextjsProject, loadComponents]);

  useEffect(() => {
    if (isOpen) {
      loadComponents();
    }
  }, [isOpen, loadComponents]);

  // 검색 및 필터링 (저장소 탭 + 카테고리 + 검색어)
  const filteredComponents = components.filter(comp => {
    // 저장소 필터
    const matchesStorage = storageTab === 'all' ||
      (storageTab === 'local' && comp.storage !== 'nextjs') ||
      (storageTab === 'nextjs' && comp.storage === 'nextjs');

    const matchesSearch = !searchQuery ||
      comp.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      comp.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      comp.tags?.some(tag => tag.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesCategory = !selectedCategory || comp.category === selectedCategory;

    return matchesStorage && matchesSearch && matchesCategory;
  });

  // 저장소별 컴포넌트 수
  const localCount = components.filter(c => c.storage !== 'nextjs').length;
  const nextjsCount = components.filter(c => c.storage === 'nextjs').length;

  // 카테고리 목록
  const categories = Array.from(new Set(components.map(c => c.category).filter(Boolean)));

  // 드래그 시작
  const handleDragStart = (e: React.DragEvent, component: StoredComponent) => {
    setDraggedComponent(component);
    e.dataTransfer.setData('application/json', JSON.stringify({
      type: 'component',
      componentId: component.id,
      component: component
    }));
    e.dataTransfer.effectAllowed = 'copy';
    onDragStart(component);
  };

  // 드래그 종료
  const handleDragEnd = () => {
    setDraggedComponent(null);
  };

  // 컴포넌트 삭제
  const handleDelete = async (component: StoredComponent) => {
    if (!confirm(`"${component.name}" 컴포넌트를 삭제하시겠습니까?`)) return;

    try {
      const response = await fetch('/api/components/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: component.id })
      });
      const data = await response.json();
      if (data.success) {
        loadComponents();
      }
    } catch (error) {
      systemLogger.error('Failed to delete component:', error);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed right-0 top-0 h-full w-80 bg-background border-l border-border shadow-xl z-40 flex flex-col">
      {/* 헤더 */}
      <div className="flex items-center justify-between p-4 border-b border-border">
        <div className="flex items-center gap-2">
          <Layers className="w-5 h-5 text-purple-400" />
          <span className="font-semibold text-white">컴포넌트 라이브러리</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={loadComponents}
            disabled={loading}
            className="p-1 hover:bg-gray-700 rounded text-gray-400 hover:text-white"
            title="새로고침"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-700 rounded text-gray-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* 저장소 탭 (Dual Storage Tabs) */}
      <div className="flex border-b border-border">
        <button
          onClick={() => setStorageTab('all')}
          className={`flex-1 py-2 text-xs font-medium transition-colors ${
            storageTab === 'all'
              ? 'text-purple-400 border-b-2 border-purple-400 bg-purple-500/10'
              : 'text-gray-400 hover:text-white hover:bg-gray-800'
          }`}
        >
          전체 ({components.length})
        </button>
        <button
          onClick={() => setStorageTab('local')}
          className={`flex-1 py-2 text-xs font-medium transition-colors flex items-center justify-center gap-1 ${
            storageTab === 'local'
              ? 'text-blue-400 border-b-2 border-blue-400 bg-blue-500/10'
              : 'text-gray-400 hover:text-white hover:bg-gray-800'
          }`}
        >
          <HardDrive className="w-3 h-3" />
          로컬 ({localCount})
        </button>
        <button
          onClick={() => setStorageTab('nextjs')}
          className={`flex-1 py-2 text-xs font-medium transition-colors flex items-center justify-center gap-1 ${
            storageTab === 'nextjs'
              ? 'text-emerald-400 border-b-2 border-emerald-400 bg-emerald-500/10'
              : 'text-gray-400 hover:text-white hover:bg-gray-800'
          }`}
        >
          <FileCode className="w-3 h-3" />
          Next.js ({nextjsCount})
        </button>
      </div>

      {/* 동기화 상태 메시지 */}
      {syncMessage && (
        <div className={`px-3 py-2 text-xs flex items-center gap-2 ${
          syncMessage.includes('실패') ? 'bg-red-900/30 text-red-400' : 'bg-emerald-900/30 text-emerald-400'
        }`}>
          {isSyncing && <RefreshCw className="w-3 h-3 animate-spin" />}
          {syncMessage}
        </div>
      )}

      {/* 검색 */}
      <div className="p-3 border-b border-border">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="컴포넌트 검색..."
            className="w-full pl-10 pr-4 py-2 bg-card border border-border rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
          />
        </div>
      </div>

      {/* 카테고리 필터 */}
      <div className="p-3 border-b border-border flex gap-2 flex-wrap">
        <button
          onClick={() => setSelectedCategory(null)}
          className={`px-3 py-1 text-xs rounded-full transition-colors ${
            !selectedCategory
              ? 'bg-purple-600 text-white'
              : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
          }`}
        >
          전체
        </button>
        {categories.map(cat => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={`px-3 py-1 text-xs rounded-full transition-colors ${
              selectedCategory === cat
                ? 'bg-purple-600 text-white'
                : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* 컴포넌트 목록 */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {loading ? (
          <div className="text-center text-gray-400 py-8">
            <div className="animate-spin w-8 h-8 border-2 border-purple-500 border-t-transparent rounded-full mx-auto mb-2" />
            로딩 중...
          </div>
        ) : filteredComponents.length === 0 ? (
          <div className="text-center text-gray-400 py-8">
            <FolderOpen className="w-12 h-12 mx-auto mb-2 opacity-50" />
            {searchQuery ? '검색 결과가 없습니다' : '저장된 컴포넌트가 없습니다'}
          </div>
        ) : (
          filteredComponents.map(component => (
            <div
              key={component.id}
              draggable
              onDragStart={(e) => handleDragStart(e, component)}
              onDragEnd={handleDragEnd}
              onMouseEnter={() => setPreviewComponent(component)}
              onMouseLeave={() => setPreviewComponent(null)}
              className={`
                relative p-3 bg-card border border-border rounded-lg cursor-grab
                hover:border-purple-500 hover:bg-gray-750 transition-all
                ${draggedComponent?.id === component.id ? 'opacity-50 scale-95' : ''}
              `}
            >
              {/* 드래그 핸들 */}
              <div className="absolute left-1 top-1/2 -translate-y-1/2 text-gray-500">
                <GripVertical className="w-4 h-4" />
              </div>

              <div className="ml-4 flex gap-3">
                {/* 썸네일 */}
                <ComponentThumbnail
                  component={component}
                  size="small"
                  onClick={() => onComponentSelect(component)}
                />

                <div className="flex-1 min-w-0">
                  {/* 컴포넌트 이름 + 저장소 표시 */}
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-medium text-white text-sm truncate">
                        {component.name}
                      </span>
                      {/* 저장소 인디케이터 */}
                      {component.storage === 'nextjs' ? (
                        <span className="flex items-center gap-0.5 px-1.5 py-0.5 bg-emerald-600/20 text-emerald-400 rounded text-[10px]">
                          <FileCode className="w-2.5 h-2.5" />
                          NX
                        </span>
                      ) : (
                        <span className="flex items-center gap-0.5 px-1.5 py-0.5 bg-blue-600/20 text-blue-400 rounded text-[10px]">
                          <HardDrive className="w-2.5 h-2.5" />
                          LC
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-gray-500">v{component.version}</span>
                  </div>

                  {/* 설명 */}
                  {component.description && (
                    <p className="text-xs text-gray-400 mb-2 line-clamp-2">
                      {component.description}
                    </p>
                  )}

                  {/* 태그 */}
                  {component.tags && component.tags.length > 0 && (
                    <div className="flex gap-1 flex-wrap mb-2">
                      {component.tags.slice(0, 3).map(tag => (
                        <span
                          key={tag}
                          className="px-2 py-0.5 bg-gray-700 text-gray-300 text-xs rounded"
                        >
                          {tag}
                        </span>
                      ))}
                      {component.tags.length > 3 && (
                        <span className="text-xs text-gray-500">+{component.tags.length - 3}</span>
                      )}
                    </div>
                  )}

                  {/* 액션 버튼 */}
                  <div className="flex gap-1">
                    <button
                      onClick={() => onComponentSelect(component)}
                      className="p-1 hover:bg-gray-700 rounded text-gray-400 hover:text-white"
                      title="컴포넌트 보기"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => onEditComponent(component)}
                      className="p-1 hover:bg-gray-700 rounded text-gray-400 hover:text-blue-400"
                      title="컴포넌트 편집"
                    >
                      <Edit className="w-4 h-4" />
                    </button>
                    {/* 다른 저장소로 복사 버튼 */}
                    <button
                      onClick={() => copyToStorage(
                        component,
                        component.storage === 'nextjs' ? 'local' : 'nextjs'
                      )}
                      disabled={isSyncing}
                      className={`p-1 hover:bg-gray-700 rounded transition-colors ${
                        component.storage === 'nextjs'
                          ? 'text-blue-400 hover:text-blue-300'
                          : 'text-emerald-400 hover:text-emerald-300'
                      }`}
                      title={component.storage === 'nextjs' ? '로컬로 복사' : 'Next.js로 복사'}
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(component)}
                      className="p-1 hover:bg-gray-700 rounded text-gray-400 hover:text-red-400"
                      title="컴포넌트 삭제"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* 프리뷰 툴팁 */}
      {previewComponent && previewComponent.preview && (
        <div className="fixed left-auto right-80 top-1/3 w-64 p-2 bg-card border border-border rounded-lg shadow-xl z-50 mr-2">
          <div className="text-xs text-gray-400 mb-1">미리보기</div>
          <div
            className="bg-white rounded overflow-hidden"
            dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(previewComponent.preview) }}
          />
        </div>
      )}

      {/* 하단 정보 */}
      <div className="p-3 border-t border-border bg-card/50">
        <div className="text-xs text-gray-400 text-center">
          {filteredComponents.length}개 컴포넌트 | 드래그하여 캔버스에 추가
        </div>
      </div>
    </div>
  );
}

export default ComponentLibrarySidebar;
