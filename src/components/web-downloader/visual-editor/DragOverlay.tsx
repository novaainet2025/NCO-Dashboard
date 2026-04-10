/**
 * Drag Overlay Component
 *
 * 요소 드래그 시 표시되는 오버레이
 * - 드래그 핸들
 * - 크기 조절 핸들
 * - 정렬 가이드라인
 */

import React, { useState, useCallback, useRef, useEffect } from 'react';
import { Move, Maximize2, Trash2, Copy, RotateCcw } from 'lucide-react';

interface DragOverlayProps {
  targetRect: { x: number; y: number; width: number; height: number } | null;
  onMove: (deltaX: number, deltaY: number) => void;
  onResize: (width: number, height: number) => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onReset: () => void;
  isVisible: boolean;
}

export function DragOverlay({
  targetRect,
  onMove,
  onResize,
  onDelete,
  onDuplicate,
  onReset,
  isVisible,
}: DragOverlayProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const overlayRef = useRef<HTMLDivElement>(null);

  // 드래그 시작
  const handleDragStart = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
    setDragStart({ x: e.clientX, y: e.clientY });
  }, []);

  // 리사이즈 시작
  const handleResizeStart = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsResizing(true);
    setDragStart({ x: e.clientX, y: e.clientY });
  }, []);

  // 마우스 이동 핸들러
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (isDragging && targetRect) {
        const deltaX = e.clientX - dragStart.x;
        const deltaY = e.clientY - dragStart.y;
        onMove(deltaX, deltaY);
        setDragStart({ x: e.clientX, y: e.clientY });
      } else if (isResizing && targetRect) {
        const deltaX = e.clientX - dragStart.x;
        const deltaY = e.clientY - dragStart.y;
        onResize(targetRect.width + deltaX, targetRect.height + deltaY);
        setDragStart({ x: e.clientX, y: e.clientY });
      }
    };

    const handleMouseUp = () => {
      setIsDragging(false);
      setIsResizing(false);
    };

    if (isDragging || isResizing) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, isResizing, dragStart, targetRect, onMove, onResize]);

  if (!isVisible || !targetRect) return null;

  return (
    <div
      ref={overlayRef}
      className="absolute pointer-events-none"
      style={{
        left: targetRect.x,
        top: targetRect.y,
        width: targetRect.width,
        height: targetRect.height,
      }}
    >
      {/* 선택 테두리 */}
      <div className="absolute inset-0 border-2 border-blue-500 pointer-events-none" />

      {/* 드래그 핸들 (상단 중앙) */}
      <div
        className="absolute -top-8 left-1/2 -translate-x-1/2 flex items-center gap-1 bg-background rounded-lg px-2 py-1 pointer-events-auto cursor-move shadow-lg"
        onMouseDown={handleDragStart}
      >
        <Move className="w-4 h-4 text-blue-400" />
        <span className="text-xs text-white">이동</span>
      </div>

      {/* 액션 버튼들 (상단 우측) */}
      <div className="absolute -top-8 right-0 flex items-center gap-1 bg-background rounded-lg px-1 py-1 pointer-events-auto shadow-lg">
        <button
          onClick={onDuplicate}
          className="p-1 hover:bg-gray-700 rounded text-gray-400 hover:text-white"
          title="복제"
        >
          <Copy className="w-3 h-3" />
        </button>
        <button
          onClick={onReset}
          className="p-1 hover:bg-gray-700 rounded text-gray-400 hover:text-white"
          title="원래대로"
        >
          <RotateCcw className="w-3 h-3" />
        </button>
        <button
          onClick={onDelete}
          className="p-1 hover:bg-gray-700 rounded text-red-400 hover:text-red-300"
          title="삭제"
        >
          <Trash2 className="w-3 h-3" />
        </button>
      </div>

      {/* 리사이즈 핸들 (우하단) */}
      <div
        className="absolute -bottom-2 -right-2 w-4 h-4 bg-blue-500 rounded-sm cursor-se-resize pointer-events-auto shadow-lg"
        onMouseDown={handleResizeStart}
      >
        <Maximize2 className="w-3 h-3 text-white m-0.5" />
      </div>

      {/* 사이즈 표시 */}
      <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 bg-background rounded px-2 py-0.5 pointer-events-none">
        <span className="text-[10px] text-gray-400">
          {Math.round(targetRect.width)} × {Math.round(targetRect.height)}
        </span>
      </div>

      {/* 코너 핸들들 */}
      {['top-left', 'top-right', 'bottom-left'].map((corner) => (
        <div
          key={corner}
          className={`absolute w-2 h-2 bg-blue-500 rounded-full pointer-events-auto ${
            corner === 'top-left' ? '-top-1 -left-1 cursor-nw-resize' :
            corner === 'top-right' ? '-top-1 -right-1 cursor-ne-resize' :
            '-bottom-1 -left-1 cursor-sw-resize'
          }`}
        />
      ))}
    </div>
  );
}

export default DragOverlay;
