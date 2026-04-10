/**
 * Layers Panel
 *
 * Figma-style layer tree with drag-and-drop reordering, grouping, and visibility controls
 */

import React, { useState, useCallback } from 'react';
import {
  ChevronDown, ChevronRight, Eye, EyeOff, Lock, Unlock,
  Square, Circle, Type, Frame, Minus, Folder, Component,
  MoreHorizontal, Copy, Trash2, ArrowUp, ArrowDown, Group,
  Image, PenTool
} from 'lucide-react';
import type { DesignElement } from '@/types/designer';

// ============================================================================
// Types
// ============================================================================

interface LayersPanelProps {
  elements: DesignElement[];
  selectedIds: string[];
  onSelect: (ids: string[]) => void;
  onUpdate: (id: string, updates: Partial<DesignElement>) => void;
  onReorder: (dragId: string, targetId: string, position: 'before' | 'after' | 'inside') => void;
  onDelete: (ids: string[]) => void;
  onDuplicate: (ids: string[]) => void;
  onGroup: (ids: string[]) => void;
  onUngroup: (id: string) => void;
}

interface LayerItemProps {
  element: DesignElement;
  elements: DesignElement[];
  depth: number;
  selectedIds: string[];
  expandedIds: Set<string>;
  dragOverId: string | null;
  dragPosition: 'before' | 'after' | 'inside' | null;
  onSelect: (id: string, multiSelect: boolean) => void;
  onToggleExpand: (id: string) => void;
  onToggleVisibility: (id: string) => void;
  onToggleLock: (id: string) => void;
  onDragStart: (id: string) => void;
  onDragOver: (id: string, position: 'before' | 'after' | 'inside') => void;
  onDragEnd: () => void;
  onContextMenu: (e: React.MouseEvent, id: string) => void;
  onRename: (id: string, name: string) => void;
}

// ============================================================================
// Element Type Colors (Figma-style)
// ============================================================================

const ELEMENT_TYPE_COLORS: Record<DesignElement['type'], { bg: string; text: string; icon: string }> = {
  frame: { bg: 'bg-purple-500/20', text: 'text-purple-400', icon: 'text-purple-400' },
  rectangle: { bg: 'bg-blue-500/20', text: 'text-blue-400', icon: 'text-blue-400' },
  ellipse: { bg: 'bg-green-500/20', text: 'text-green-400', icon: 'text-green-400' },
  text: { bg: 'bg-amber-500/20', text: 'text-amber-400', icon: 'text-amber-400' },
  line: { bg: 'bg-cyan-500/20', text: 'text-cyan-400', icon: 'text-cyan-400' },
  group: { bg: 'bg-indigo-500/20', text: 'text-indigo-400', icon: 'text-indigo-400' },
  component: { bg: 'bg-pink-500/20', text: 'text-pink-400', icon: 'text-pink-400' },
  image: { bg: 'bg-orange-500/20', text: 'text-orange-400', icon: 'text-orange-400' },
  path: { bg: 'bg-rose-500/20', text: 'text-rose-400', icon: 'text-rose-400' },
};

// ============================================================================
// Icon Helper
// ============================================================================

function getElementIcon(type: DesignElement['type']) {
  const colors = ELEMENT_TYPE_COLORS[type];
  const iconClass = `w-3.5 h-3.5 ${colors?.icon || 'text-gray-400'}`;

  switch (type) {
    case 'rectangle':
      return <Square className={iconClass} />;
    case 'ellipse':
      return <Circle className={iconClass} />;
    case 'text':
      return <Type className={iconClass} />;
    case 'frame':
      return <Frame className={iconClass} />;
    case 'line':
      return <Minus className={iconClass} />;
    case 'group':
      return <Folder className={iconClass} />;
    case 'component':
      return <Component className={iconClass} />;
    case 'image':
      return <Image className={iconClass} />;
    case 'path':
      return <PenTool className={iconClass} />;
    default:
      return <Square className={iconClass} />;
  }
}

// ============================================================================
// Layer Thumbnail Component
// ============================================================================

interface LayerThumbnailProps {
  element: DesignElement;
}

function LayerThumbnail({ element }: LayerThumbnailProps) {
  const colors = ELEMENT_TYPE_COLORS[element.type];

  // For image elements, show a small thumbnail
  if (element.type === 'image' && element.imageUrl) {
    return (
      <div className="w-6 h-6 rounded overflow-hidden border border-gray-700 flex-shrink-0">
        <img
          src={element.imageUrl}
          alt={element.name}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  // For other elements, show a colored icon indicator
  return (
    <div className={`w-6 h-6 rounded ${colors?.bg || 'bg-gray-700'} flex items-center justify-center flex-shrink-0`}>
      {getElementIcon(element.type)}
    </div>
  );
}

// ============================================================================
// Layer Item Component
// ============================================================================

function LayerItem({
  element,
  elements,
  depth,
  selectedIds,
  expandedIds,
  dragOverId,
  dragPosition,
  onSelect,
  onToggleExpand,
  onToggleVisibility,
  onToggleLock,
  onDragStart,
  onDragOver,
  onDragEnd,
  onContextMenu,
  onRename,
}: LayerItemProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(element.name);
  const isSelected = selectedIds.includes(element.id);
  const isExpanded = expandedIds.has(element.id);
  const hasChildren = element.children.length > 0;
  const children = elements.filter((el) => element.children.includes(el.id));

  const handleDoubleClick = useCallback(() => {
    setIsEditing(true);
    setEditName(element.name);
  }, [element.name]);

  const handleRename = useCallback(() => {
    setIsEditing(false);
    if (editName.trim() && editName !== element.name) {
      onRename(element.id, editName.trim());
    }
  }, [editName, element.id, element.name, onRename]);

  const handleDragOver = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      const rect = e.currentTarget.getBoundingClientRect();
      const y = e.clientY - rect.top;
      const height = rect.height;

      let position: 'before' | 'after' | 'inside';
      if (hasChildren || element.type === 'frame' || element.type === 'group') {
        if (y < height * 0.25) {
          position = 'before';
        } else if (y > height * 0.75) {
          position = 'after';
        } else {
          position = 'inside';
        }
      } else {
        position = y < height / 2 ? 'before' : 'after';
      }

      onDragOver(element.id, position);
    },
    [element.id, element.type, hasChildren, onDragOver]
  );

  const isDragOver = dragOverId === element.id;

  return (
    <>
      <div
        className={`
          flex items-center gap-1 px-2 py-1 cursor-pointer select-none
          ${isSelected ? 'bg-blue-100 dark:bg-blue-900/50' : 'hover:bg-gray-100 dark:hover:bg-gray-800'}
          ${isDragOver && dragPosition === 'before' ? 'border-t-2 border-blue-500' : ''}
          ${isDragOver && dragPosition === 'after' ? 'border-b-2 border-blue-500' : ''}
          ${isDragOver && dragPosition === 'inside' ? 'ring-2 ring-blue-500 ring-inset' : ''}
        `}
        style={{ paddingLeft: `${depth * 16 + 8}px` }}
        onClick={(e) => onSelect(element.id, e.shiftKey || e.metaKey || e.ctrlKey)}
        onDoubleClick={handleDoubleClick}
        onContextMenu={(e) => onContextMenu(e, element.id)}
        draggable
        onDragStart={() => onDragStart(element.id)}
        onDragOver={handleDragOver}
        onDragEnd={onDragEnd}
      >
        {/* Expand/Collapse */}
        {hasChildren ? (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onToggleExpand(element.id);
            }}
            className="p-0.5 hover:bg-gray-200 dark:hover:bg-gray-700 rounded"
          >
            {isExpanded ? (
              <ChevronDown className="w-3 h-3 text-gray-400" />
            ) : (
              <ChevronRight className="w-3 h-3 text-gray-400" />
            )}
          </button>
        ) : (
          <span className="w-4" />
        )}

        {/* Thumbnail with colored indicator */}
        <div className={`${element.visible ? 'opacity-100' : 'opacity-40'}`}>
          <LayerThumbnail element={element} />
        </div>

        {/* Name */}
        {isEditing ? (
          <input
            type="text"
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
            onBlur={handleRename}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleRename();
              if (e.key === 'Escape') {
                setIsEditing(false);
                setEditName(element.name);
              }
            }}
            className="flex-1 px-1 text-sm bg-white dark:bg-gray-900 border border-blue-500 rounded outline-none"
            autoFocus
            onClick={(e) => e.stopPropagation()}
          />
        ) : (
          <span
            className={`flex-1 text-sm truncate ${
              element.visible ? 'text-gray-700 dark:text-gray-300' : 'text-gray-400 dark:text-gray-500'
            }`}
          >
            {element.name}
          </span>
        )}

        {/* Controls */}
        <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onToggleLock(element.id);
            }}
            className="p-0.5 hover:bg-gray-200 dark:hover:bg-gray-700 rounded"
          >
            {element.locked ? (
              <Lock className="w-3 h-3 text-orange-500" />
            ) : (
              <Unlock className="w-3 h-3 text-gray-400" />
            )}
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onToggleVisibility(element.id);
            }}
            className="p-0.5 hover:bg-gray-200 dark:hover:bg-gray-700 rounded"
          >
            {element.visible ? (
              <Eye className="w-3 h-3 text-gray-400" />
            ) : (
              <EyeOff className="w-3 h-3 text-gray-400" />
            )}
          </button>
        </div>
      </div>

      {/* Children */}
      {isExpanded &&
        children.map((child) => (
          <LayerItem
            key={child.id}
            element={child}
            elements={elements}
            depth={depth + 1}
            selectedIds={selectedIds}
            expandedIds={expandedIds}
            dragOverId={dragOverId}
            dragPosition={dragPosition}
            onSelect={onSelect}
            onToggleExpand={onToggleExpand}
            onToggleVisibility={onToggleVisibility}
            onToggleLock={onToggleLock}
            onDragStart={onDragStart}
            onDragOver={onDragOver}
            onDragEnd={onDragEnd}
            onContextMenu={onContextMenu}
            onRename={onRename}
          />
        ))}
    </>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export function LayersPanel({
  elements,
  selectedIds,
  onSelect,
  onUpdate,
  onReorder,
  onDelete,
  onDuplicate,
  onGroup,
  onUngroup,
}: LayersPanelProps) {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [dragId, setDragId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [dragPosition, setDragPosition] = useState<'before' | 'after' | 'inside' | null>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; id: string } | null>(null);

  // Get root elements (no parent)
  const rootElements = elements.filter((el) => !el.parentId);

  // Handlers
  const handleSelect = useCallback(
    (id: string, multiSelect: boolean) => {
      if (multiSelect) {
        if (selectedIds.includes(id)) {
          onSelect(selectedIds.filter((sid) => sid !== id));
        } else {
          onSelect([...selectedIds, id]);
        }
      } else {
        onSelect([id]);
      }
    },
    [selectedIds, onSelect]
  );

  const handleToggleExpand = useCallback((id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const handleToggleVisibility = useCallback(
    (id: string) => {
      const element = elements.find((el) => el.id === id);
      if (element) {
        onUpdate(id, { visible: !element.visible });
      }
    },
    [elements, onUpdate]
  );

  const handleToggleLock = useCallback(
    (id: string) => {
      const element = elements.find((el) => el.id === id);
      if (element) {
        onUpdate(id, { locked: !element.locked });
      }
    },
    [elements, onUpdate]
  );

  const handleDragStart = useCallback((id: string) => {
    setDragId(id);
  }, []);

  const handleDragOver = useCallback((id: string, position: 'before' | 'after' | 'inside') => {
    setDragOverId(id);
    setDragPosition(position);
  }, []);

  const handleDragEnd = useCallback(() => {
    if (dragId && dragOverId && dragPosition) {
      onReorder(dragId, dragOverId, dragPosition);
    }
    setDragId(null);
    setDragOverId(null);
    setDragPosition(null);
  }, [dragId, dragOverId, dragPosition, onReorder]);

  const handleContextMenu = useCallback((e: React.MouseEvent, id: string) => {
    e.preventDefault();
    setContextMenu({ x: e.clientX, y: e.clientY, id });
  }, []);

  const handleRename = useCallback(
    (id: string, name: string) => {
      onUpdate(id, { name });
    },
    [onUpdate]
  );

  // Close context menu
  const closeContextMenu = useCallback(() => {
    setContextMenu(null);
  }, []);

  return (
    <div className="h-full flex flex-col bg-white dark:bg-gray-900" onClick={closeContextMenu}>
      {/* Header */}
      <div className="px-3 py-2 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">레이어</span>
        <div className="flex items-center gap-1">
          <button
            onClick={() => selectedIds.length > 0 && onGroup(selectedIds)}
            className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded disabled:opacity-50"
            disabled={selectedIds.length < 2}
            title="그룹화"
          >
            <Group className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Layer Tree */}
      <div className="flex-1 overflow-y-auto">
        {rootElements.length === 0 ? (
          <div className="flex items-center justify-center h-full text-gray-400 dark:text-gray-500 text-sm">
            요소 없음
          </div>
        ) : (
          <div className="py-1">
            {rootElements.map((element) => (
              <LayerItem
                key={element.id}
                element={element}
                elements={elements}
                depth={0}
                selectedIds={selectedIds}
                expandedIds={expandedIds}
                dragOverId={dragOverId}
                dragPosition={dragPosition}
                onSelect={handleSelect}
                onToggleExpand={handleToggleExpand}
                onToggleVisibility={handleToggleVisibility}
                onToggleLock={handleToggleLock}
                onDragStart={handleDragStart}
                onDragOver={handleDragOver}
                onDragEnd={handleDragEnd}
                onContextMenu={handleContextMenu}
                onRename={handleRename}
              />
            ))}
          </div>
        )}
      </div>

      {/* Context Menu (Figma-style) */}
      {contextMenu && (
        <div
          className="fixed z-50 bg-[#2c2c2c] border border-gray-700 rounded-lg shadow-xl py-1 min-w-[220px] text-gray-200"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Copy/Paste Section */}
          <button
            onClick={() => {
              navigator.clipboard.writeText(JSON.stringify(elements.find(el => el.id === contextMenu.id)));
              closeContextMenu();
            }}
            className="w-full px-3 py-1.5 text-sm text-left hover:bg-blue-500/20 flex items-center justify-between"
          >
            <span className="flex items-center gap-2">
              <Copy className="w-4 h-4 text-gray-400" /> 복사
            </span>
            <span className="text-xs text-gray-500">Ctrl+C</span>
          </button>
          <button
            onClick={() => {
              onDuplicate([contextMenu.id]);
              closeContextMenu();
            }}
            className="w-full px-3 py-1.5 text-sm text-left hover:bg-blue-500/20 flex items-center justify-between"
          >
            <span className="flex items-center gap-2">
              <Copy className="w-4 h-4 text-gray-400" /> 여기에 붙여넣기
            </span>
            <span className="text-xs text-gray-500">Ctrl+V</span>
          </button>
          <button className="w-full px-3 py-1.5 text-sm text-left hover:bg-blue-500/20 flex items-center justify-between">
            <span className="flex items-center gap-2">
              <Copy className="w-4 h-4 text-gray-400" /> 붙여 넣어 교체
            </span>
            <span className="text-xs text-gray-500">Ctrl+Shift+R</span>
          </button>
          <div className="px-3 py-1.5 text-sm hover:bg-blue-500/20 flex items-center justify-between cursor-pointer">
            <span className="flex items-center gap-2">
              복사/붙여넣기 옵션
            </span>
            <ChevronRight className="w-4 h-4 text-gray-500" />
          </div>

          <div className="border-t border-gray-700 my-1" />

          {/* Layer Section */}
          <div className="px-3 py-1.5 text-sm hover:bg-blue-500/20 flex items-center justify-between cursor-pointer">
            <span className="flex items-center gap-2">
              레이어 선택
            </span>
            <ChevronRight className="w-4 h-4 text-gray-500" />
          </div>
          <button
            onClick={() => {
              // Move to front logic
              closeContextMenu();
            }}
            className="w-full px-3 py-1.5 text-sm text-left hover:bg-blue-500/20 flex items-center justify-between"
          >
            <span className="flex items-center gap-2">
              <ArrowUp className="w-4 h-4 text-gray-400" /> 맨 앞으로 가져오기
            </span>
            <span className="text-xs text-gray-500">]</span>
          </button>
          <button
            onClick={() => {
              // Move to back logic
              closeContextMenu();
            }}
            className="w-full px-3 py-1.5 text-sm text-left hover:bg-blue-500/20 flex items-center justify-between"
          >
            <span className="flex items-center gap-2">
              <ArrowDown className="w-4 h-4 text-gray-400" /> 맨 뒤로 보내기
            </span>
            <span className="text-xs text-gray-500">[</span>
          </button>

          <div className="border-t border-gray-700 my-1" />

          {/* Group Section */}
          {selectedIds.length > 1 && (
            <button
              onClick={() => {
                onGroup(selectedIds);
                closeContextMenu();
              }}
              className="w-full px-3 py-1.5 text-sm text-left hover:bg-blue-500/20 flex items-center justify-between"
            >
              <span className="flex items-center gap-2">
                <Group className="w-4 h-4 text-gray-400" /> 그룹 선택
              </span>
              <span className="text-xs text-gray-500">Ctrl+G</span>
            </button>
          )}
          <button className="w-full px-3 py-1.5 text-sm text-left hover:bg-blue-500/20 flex items-center justify-between">
            <span className="flex items-center gap-2">
              <Frame className="w-4 h-4 text-gray-400" /> 프레임 선택
            </span>
            <span className="text-xs text-gray-500">Ctrl+Alt+G</span>
          </button>
          {elements.find((el) => el.id === contextMenu.id)?.type === 'group' && (
            <button
              onClick={() => {
                onUngroup(contextMenu.id);
                closeContextMenu();
              }}
              className="w-full px-3 py-1.5 text-sm text-left hover:bg-blue-500/20 flex items-center justify-between"
            >
              <span className="flex items-center gap-2">
                <Folder className="w-4 h-4 text-gray-400" /> 그룹 해제
              </span>
              <span className="text-xs text-gray-500">Ctrl+⇧</span>
            </button>
          )}

          <div className="border-t border-gray-700 my-1" />

          {/* Transform Section */}
          <button className="w-full px-3 py-1.5 text-sm text-left hover:bg-blue-500/20 flex items-center justify-between">
            <span className="flex items-center gap-2">압축</span>
            <span className="text-xs text-gray-500">Alt+Shift+F</span>
          </button>
          <button className="w-full px-3 py-1.5 text-sm text-left hover:bg-blue-500/20 flex items-center justify-between">
            <span className="flex items-center gap-2">윤곽선</span>
            <span className="text-xs text-gray-500">Ctrl+Alt+O</span>
          </button>
          <button className="w-full px-3 py-1.5 text-sm text-left hover:bg-blue-500/20 flex items-center justify-between">
            <span className="flex items-center gap-2">마스크로 사용</span>
            <span className="text-xs text-gray-500">Ctrl+Alt+M</span>
          </button>
          <button className="w-full px-3 py-1.5 text-sm text-left hover:bg-blue-500/20">
            <span className="flex items-center gap-2">썸네일로 설정</span>
          </button>

          <div className="border-t border-gray-700 my-1" />

          {/* Auto Layout Section */}
          <button className="w-full px-3 py-1.5 text-sm text-left hover:bg-blue-500/20 flex items-center justify-between">
            <span className="flex items-center gap-2">오토레이아웃 추가</span>
            <span className="text-xs text-gray-500">Shift+A</span>
          </button>
          <div className="px-3 py-1.5 text-sm hover:bg-blue-500/20 flex items-center justify-between cursor-pointer">
            <span className="flex items-center gap-2">레이아웃 옵션 더 보기</span>
            <ChevronRight className="w-4 h-4 text-gray-500" />
          </div>

          <div className="border-t border-gray-700 my-1" />

          {/* Component Section */}
          <button className="w-full px-3 py-1.5 text-sm text-left hover:bg-blue-500/20 flex items-center justify-between">
            <span className="flex items-center gap-2">
              <Component className="w-4 h-4 text-gray-400" /> 컴포넌트 만들기
            </span>
            <span className="text-xs text-gray-500">Ctrl+Alt+K</span>
          </button>

          <div className="border-t border-gray-700 my-1" />

          {/* Plugin/Widget Section */}
          <div className="px-3 py-1.5 text-sm hover:bg-blue-500/20 flex items-center justify-between cursor-pointer">
            <span className="flex items-center gap-2">플러그인</span>
            <ChevronRight className="w-4 h-4 text-gray-500" />
          </div>
          <div className="px-3 py-1.5 text-sm hover:bg-blue-500/20 flex items-center justify-between cursor-pointer">
            <span className="flex items-center gap-2">위젯</span>
            <ChevronRight className="w-4 h-4 text-gray-500" />
          </div>

          <div className="border-t border-gray-700 my-1" />

          {/* Visibility Section */}
          <button
            onClick={() => {
              handleToggleVisibility(contextMenu.id);
              closeContextMenu();
            }}
            className="w-full px-3 py-1.5 text-sm text-left hover:bg-blue-500/20 flex items-center justify-between"
          >
            <span className="flex items-center gap-2">
              {elements.find(el => el.id === contextMenu.id)?.visible ? (
                <><EyeOff className="w-4 h-4 text-gray-400" /> 표시/숨기기</>
              ) : (
                <><Eye className="w-4 h-4 text-gray-400" /> 표시/숨기기</>
              )}
            </span>
            <span className="text-xs text-gray-500">Ctrl+Shift+H</span>
          </button>
          <button
            onClick={() => {
              handleToggleLock(contextMenu.id);
              closeContextMenu();
            }}
            className="w-full px-3 py-1.5 text-sm text-left hover:bg-blue-500/20 flex items-center justify-between"
          >
            <span className="flex items-center gap-2">
              {elements.find(el => el.id === contextMenu.id)?.locked ? (
                <><Unlock className="w-4 h-4 text-gray-400" /> 잠금/잠금 해제</>
              ) : (
                <><Lock className="w-4 h-4 text-gray-400" /> 잠금/잠금 해제</>
              )}
            </span>
            <span className="text-xs text-gray-500">Ctrl+Shift+L</span>
          </button>

          <div className="border-t border-gray-700 my-1" />

          {/* Flip Section */}
          <button className="w-full px-3 py-1.5 text-sm text-left hover:bg-blue-500/20">
            <span className="flex items-center gap-2">좌우 반전</span>
          </button>
          <button className="w-full px-3 py-1.5 text-sm text-left hover:bg-blue-500/20">
            <span className="flex items-center gap-2">상하 반전</span>
          </button>

          <div className="border-t border-gray-700 my-1" />

          {/* Delete */}
          <button
            onClick={() => {
              onDelete([contextMenu.id]);
              closeContextMenu();
            }}
            className="w-full px-3 py-1.5 text-sm text-left hover:bg-red-500/20 text-red-400 flex items-center justify-between"
          >
            <span className="flex items-center gap-2">
              <Trash2 className="w-4 h-4" /> 삭제
            </span>
            <span className="text-xs text-gray-500">Delete</span>
          </button>
        </div>
      )}
    </div>
  );
}

export default LayersPanel;
