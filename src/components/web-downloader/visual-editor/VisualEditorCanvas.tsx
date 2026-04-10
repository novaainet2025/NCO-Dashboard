/**
 * Visual Editor Canvas
 *
 * 드래그 앤 드롭 기반 시각적 편집 캔버스
 * - 컴포넌트 드래그하여 배치
 * - 요소 이동/크기 조절
 * - 정렬 가이드라인
 * - 실시간 미리보기
 */

import React, { useState, useRef, useCallback, useEffect } from 'react';
import DOMPurify from 'dompurify';
import { Layers, Grid, Eye, EyeOff, Undo, Redo, Save, ZoomIn, ZoomOut } from 'lucide-react';
import type { StoredComponent, ComponentInstance } from '@/types/component-system';
import { DragOverlay } from './DragOverlay';
import { AlignmentGuides } from './AlignmentGuides';

import { systemLogger } from '@/lib/logger';
interface VisualEditorCanvasProps {
  taskId: string;
  htmlContent: string;
  onContentChange: (html: string) => void;
  onSave: () => void;
}

interface PlacedComponent {
  instanceId: string;
  component: StoredComponent;
  position: { x: number; y: number };
  size: { width: number; height: number };
  overrides: Record<string, string>;
}

export function VisualEditorCanvas({
  taskId,
  htmlContent,
  onContentChange,
  onSave,
}: VisualEditorCanvasProps) {
  const canvasRef = useRef<HTMLDivElement>(null);
  const [placedComponents, setPlacedComponents] = useState<PlacedComponent[]>([]);
  const [selectedInstanceId, setSelectedInstanceId] = useState<string | null>(null);
  const [showGrid, setShowGrid] = useState(true);
  const [showGuides, setShowGuides] = useState(true);
  const [zoom, setZoom] = useState(100);
  const [guides, setGuides] = useState({ horizontal: [] as number[], vertical: [] as number[] });
  const [undoStack, setUndoStack] = useState<PlacedComponent[][]>([]);
  const [redoStack, setRedoStack] = useState<PlacedComponent[][]>([]);
  const [isDragOver, setIsDragOver] = useState(false);

  // 컴포넌트 드롭 핸들러
  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);

    try {
      const data = JSON.parse(e.dataTransfer.getData('application/json'));
      if (data.type !== 'component' || !data.component) return;

      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return;

      const x = (e.clientX - rect.left) * (100 / zoom);
      const y = (e.clientY - rect.top) * (100 / zoom);

      const newInstance: PlacedComponent = {
        instanceId: `inst-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
        component: data.component,
        position: { x, y },
        size: { width: 200, height: 100 },
        overrides: {},
      };

      // Undo 스택에 현재 상태 저장
      setUndoStack(prev => [...prev, placedComponents]);
      setRedoStack([]);

      setPlacedComponents(prev => [...prev, newInstance]);
      setSelectedInstanceId(newInstance.instanceId);

      // 서버에 인스턴스 생성
      createInstance(data.component.id, { x, y });
    } catch (error) {
      systemLogger.error('Drop error:', error);
    }
  }, [zoom, placedComponents]);

  // 드래그 오버 핸들러
  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setIsDragOver(false);
  }, []);

  // 인스턴스 생성 API 호출
  const createInstance = async (componentId: string, position: { x: number; y: number }) => {
    try {
      await fetch('/api/components/instances/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          componentId,
          position,
          pageId: taskId,
        }),
      });
    } catch (error) {
      systemLogger.error('Failed to create instance:', error);
    }
  };

  // 요소 이동
  const handleMove = useCallback((deltaX: number, deltaY: number) => {
    if (!selectedInstanceId) return;

    // 줌 레벨에 따라 델타 조정: screen pixels → canvas pixels
    const zoomFactor = zoom / 100;
    const adjustedDeltaX = deltaX / zoomFactor;
    const adjustedDeltaY = deltaY / zoomFactor;

    setPlacedComponents(prev => prev.map(comp => {
      if (comp.instanceId === selectedInstanceId) {
        const newX = comp.position.x + adjustedDeltaX;
        const newY = comp.position.y + adjustedDeltaY;

        // 정렬 가이드 계산
        const snapThreshold = 10;
        const canvasWidth = canvasRef.current?.clientWidth || 800;
        const canvasHeight = canvasRef.current?.clientHeight || 600;

        const newGuides = { horizontal: [] as number[], vertical: [] as number[] };

        // 중앙 정렬 체크
        const centerX = canvasWidth / 2;
        const centerY = canvasHeight / 2;
        const elemCenterX = newX + comp.size.width / 2;
        const elemCenterY = newY + comp.size.height / 2;

        if (Math.abs(elemCenterX - centerX) < snapThreshold) {
          newGuides.vertical.push(centerX);
        }
        if (Math.abs(elemCenterY - centerY) < snapThreshold) {
          newGuides.horizontal.push(centerY);
        }

        setGuides(newGuides);

        return {
          ...comp,
          position: { x: newX, y: newY },
        };
      }
      return comp;
    }));
  }, [selectedInstanceId, zoom]);

  // 요소 크기 조절
  const handleResize = useCallback((width: number, height: number) => {
    if (!selectedInstanceId) return;

    // 줌 레벨에 따라 크기 조정: screen pixels → canvas pixels
    const zoomFactor = zoom / 100;
    const adjustedWidth = width / zoomFactor;
    const adjustedHeight = height / zoomFactor;

    setPlacedComponents(prev => prev.map(comp => {
      if (comp.instanceId === selectedInstanceId) {
        return {
          ...comp,
          size: {
            width: Math.max(50, adjustedWidth),
            height: Math.max(30, adjustedHeight),
          },
        };
      }
      return comp;
    }));
  }, [selectedInstanceId, zoom]);

  // 요소 삭제
  const handleDelete = useCallback(() => {
    if (!selectedInstanceId) return;

    setUndoStack(prev => [...prev, placedComponents]);
    setRedoStack([]);
    setPlacedComponents(prev => prev.filter(comp => comp.instanceId !== selectedInstanceId));
    setSelectedInstanceId(null);
  }, [selectedInstanceId, placedComponents]);

  // 요소 복제
  const handleDuplicate = useCallback(() => {
    if (!selectedInstanceId) return;

    const original = placedComponents.find(c => c.instanceId === selectedInstanceId);
    if (!original) return;

    const duplicate: PlacedComponent = {
      ...original,
      instanceId: `inst-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      position: {
        x: original.position.x + 20,
        y: original.position.y + 20,
      },
    };

    setUndoStack(prev => [...prev, placedComponents]);
    setRedoStack([]);
    setPlacedComponents(prev => [...prev, duplicate]);
    setSelectedInstanceId(duplicate.instanceId);
  }, [selectedInstanceId, placedComponents]);

  // 위치 리셋
  const handleReset = useCallback(() => {
    if (!selectedInstanceId) return;

    setPlacedComponents(prev => prev.map(comp => {
      if (comp.instanceId === selectedInstanceId) {
        return {
          ...comp,
          position: { x: 100, y: 100 },
          size: { width: 200, height: 100 },
          overrides: {},
        };
      }
      return comp;
    }));
  }, [selectedInstanceId]);

  // Undo
  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;

    const prevState = undoStack[undoStack.length - 1];
    setRedoStack(prev => [...prev, placedComponents]);
    setUndoStack(prev => prev.slice(0, -1));
    setPlacedComponents(prevState);
    setSelectedInstanceId(null);
  }, [undoStack, placedComponents]);

  // Redo
  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return;

    const nextState = redoStack[redoStack.length - 1];
    setUndoStack(prev => [...prev, placedComponents]);
    setRedoStack(prev => prev.slice(0, -1));
    setPlacedComponents(nextState);
    setSelectedInstanceId(null);
  }, [redoStack, placedComponents]);

  // 선택된 컴포넌트 정보
  const selectedComponent = placedComponents.find(c => c.instanceId === selectedInstanceId);

  return (
    <div className="flex flex-col h-full bg-gray-950">
      {/* 툴바 */}
      <div className="flex items-center justify-between p-2 bg-background border-b border-gray-800">
        <div className="flex items-center gap-2">
          <Layers className="w-5 h-5 text-purple-400" />
          <span className="text-sm font-medium text-white">시각 편집기</span>
          <span className="text-xs text-gray-500">|</span>
          <span className="text-xs text-gray-400">
            {placedComponents.length}개 컴포넌트
          </span>
        </div>

        <div className="flex items-center gap-1">
          {/* 그리드 토글 */}
          <button
            onClick={() => setShowGrid(!showGrid)}
            className={`p-1.5 rounded transition ${
              showGrid ? 'bg-gray-700 text-white' : 'text-gray-500 hover:text-white'
            }`}
            title="그리드 표시"
          >
            <Grid className="w-4 h-4" />
          </button>

          {/* 가이드 토글 */}
          <button
            onClick={() => setShowGuides(!showGuides)}
            className={`p-1.5 rounded transition ${
              showGuides ? 'bg-gray-700 text-white' : 'text-gray-500 hover:text-white'
            }`}
            title="가이드라인 표시"
          >
            {showGuides ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
          </button>

          <div className="w-px h-4 bg-gray-700 mx-1" />

          {/* Undo/Redo */}
          <button
            onClick={handleUndo}
            disabled={undoStack.length === 0}
            className="p-1.5 rounded text-gray-400 hover:text-white disabled:text-gray-600 disabled:cursor-not-allowed"
            title="실행 취소"
          >
            <Undo className="w-4 h-4" />
          </button>
          <button
            onClick={handleRedo}
            disabled={redoStack.length === 0}
            className="p-1.5 rounded text-gray-400 hover:text-white disabled:text-gray-600 disabled:cursor-not-allowed"
            title="다시 실행"
          >
            <Redo className="w-4 h-4" />
          </button>

          <div className="w-px h-4 bg-gray-700 mx-1" />

          {/* 줌 */}
          <button
            onClick={() => setZoom(prev => Math.max(50, prev - 10))}
            className="p-1.5 rounded text-gray-400 hover:text-white"
            title="축소"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="text-xs text-gray-400 w-12 text-center">{zoom}%</span>
          <button
            onClick={() => setZoom(prev => Math.min(200, prev + 10))}
            className="p-1.5 rounded text-gray-400 hover:text-white"
            title="확대"
          >
            <ZoomIn className="w-4 h-4" />
          </button>

          <div className="w-px h-4 bg-gray-700 mx-1" />

          {/* 저장 */}
          <button
            onClick={onSave}
            className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs flex items-center gap-1"
          >
            <Save className="w-3 h-3" />
            저장
          </button>
        </div>
      </div>

      {/* 캔버스 영역 */}
      <div className="flex-1 overflow-auto bg-background p-4">
        <div
          ref={canvasRef}
          className={`relative bg-white rounded-lg shadow-xl transition-all ${
            isDragOver ? 'ring-2 ring-purple-500 ring-offset-2 ring-offset-gray-900' : ''
          }`}
          style={{
            width: `${800 * (zoom / 100)}px`,
            height: `${600 * (zoom / 100)}px`,
            margin: '0 auto',
            backgroundImage: showGrid
              ? 'linear-gradient(to right, #f0f0f0 1px, transparent 1px), linear-gradient(to bottom, #f0f0f0 1px, transparent 1px)'
              : 'none',
            backgroundSize: `${20 * (zoom / 100)}px ${20 * (zoom / 100)}px`,
          }}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onClick={(e) => {
            if (e.target === canvasRef.current) {
              setSelectedInstanceId(null);
            }
          }}
        >
          {/* 정렬 가이드라인 */}
          <AlignmentGuides
            guides={guides}
            containerWidth={800 * (zoom / 100)}
            containerHeight={600 * (zoom / 100)}
            isVisible={showGuides && guides.horizontal.length + guides.vertical.length > 0}
          />

          {/* 배치된 컴포넌트들 */}
          {placedComponents.map((placed) => (
            <div
              key={placed.instanceId}
              className={`absolute cursor-pointer transition-shadow ${
                selectedInstanceId === placed.instanceId
                  ? 'ring-2 ring-blue-500 shadow-lg'
                  : 'hover:ring-1 hover:ring-gray-400'
              }`}
              style={{
                left: placed.position.x * (zoom / 100),
                top: placed.position.y * (zoom / 100),
                width: placed.size.width * (zoom / 100),
                height: placed.size.height * (zoom / 100),
              }}
              onClick={(e) => {
                e.stopPropagation();
                setSelectedInstanceId(placed.instanceId);
              }}
            >
              {/* 컴포넌트 미리보기 */}
              <div
                className="w-full h-full overflow-hidden bg-gray-100 rounded border border-gray-200"
                dangerouslySetInnerHTML={{
                  __html: DOMPurify.sanitize(placed.component.preview || `<div class="p-2 text-center text-gray-500 text-sm">${placed.component.name}</div>`),
                }}
              />

              {/* 컴포넌트 이름 라벨 */}
              <div className="absolute -top-5 left-0 px-1.5 py-0.5 bg-card text-white text-[10px] rounded truncate max-w-full">
                {placed.component.name}
              </div>
            </div>
          ))}

          {/* 드래그 오버레이 */}
          {selectedComponent && (
            <DragOverlay
              targetRect={{
                x: selectedComponent.position.x * (zoom / 100),
                y: selectedComponent.position.y * (zoom / 100),
                width: selectedComponent.size.width * (zoom / 100),
                height: selectedComponent.size.height * (zoom / 100),
              }}
              onMove={handleMove}
              onResize={handleResize}
              onDelete={handleDelete}
              onDuplicate={handleDuplicate}
              onReset={handleReset}
              isVisible={true}
            />
          )}

          {/* 드롭 안내 */}
          {isDragOver && (
            <div className="absolute inset-0 flex items-center justify-center bg-purple-500/10 pointer-events-none">
              <div className="px-6 py-4 bg-purple-600 text-white rounded-lg shadow-lg">
                <Layers className="w-8 h-8 mx-auto mb-2" />
                <p className="text-sm font-medium">여기에 컴포넌트를 놓으세요</p>
              </div>
            </div>
          )}

          {/* 빈 상태 */}
          {placedComponents.length === 0 && !isDragOver && (
            <div className="absolute inset-0 flex items-center justify-center text-gray-400">
              <div className="text-center">
                <Layers className="w-16 h-16 mx-auto mb-4 opacity-30" />
                <p className="text-lg font-medium">캔버스가 비어있습니다</p>
                <p className="text-sm mt-2">컴포넌트 라이브러리에서 드래그하여 배치하세요</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 상태 표시줄 */}
      <div className="flex items-center justify-between px-3 py-1.5 bg-background border-t border-gray-800 text-xs text-gray-500">
        <div>
          {selectedComponent ? (
            <span>
              선택됨: <span className="text-white">{selectedComponent.component.name}</span>
              {' | '}
              위치: ({Math.round(selectedComponent.position.x)}, {Math.round(selectedComponent.position.y)})
              {' | '}
              크기: {Math.round(selectedComponent.size.width)} × {Math.round(selectedComponent.size.height)}
            </span>
          ) : (
            <span>컴포넌트를 선택하거나 라이브러리에서 드래그하세요</span>
          )}
        </div>
        <div>
          실행 취소: {undoStack.length} | 다시 실행: {redoStack.length}
        </div>
      </div>
    </div>
  );
}

export default VisualEditorCanvas;
