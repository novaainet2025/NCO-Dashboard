/**
 * Image Crop Editor
 *
 * Figma-style image cropping tool with visual handles and preview
 */

import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  X, Check, RotateCw, FlipHorizontal, FlipVertical,
  Grid, Move, Maximize, RefreshCw
} from 'lucide-react';
import type { ImageCrop } from '@/types/designer';

// ============================================================================
// Types
// ============================================================================

interface ImageCropEditorProps {
  imageUrl: string;
  crop?: ImageCrop;
  onCropChange: (crop: ImageCrop) => void;
  onClose: () => void;
}

interface AspectRatio {
  label: string;
  value: number | null; // null = free
}

// ============================================================================
// Constants
// ============================================================================

const ASPECT_RATIOS: AspectRatio[] = [
  { label: '자유', value: null },
  { label: '1:1', value: 1 },
  { label: '4:3', value: 4 / 3 },
  { label: '16:9', value: 16 / 9 },
  { label: '3:2', value: 3 / 2 },
  { label: '2:3', value: 2 / 3 },
  { label: '9:16', value: 9 / 16 },
];

// ============================================================================
// Main Component
// ============================================================================

export function ImageCropEditor({
  imageUrl,
  crop: initialCrop,
  onCropChange,
  onClose,
}: ImageCropEditorProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);

  // State
  const [crop, setCrop] = useState<ImageCrop>(
    initialCrop || { x: 0, y: 0, width: 1, height: 1 }
  );
  const [selectedAspectRatio, setSelectedAspectRatio] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragType, setDragType] = useState<'move' | 'resize' | null>(null);
  const [resizeHandle, setResizeHandle] = useState<string | null>(null);
  const [rotation, setRotation] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [imageDimensions, setImageDimensions] = useState({ width: 0, height: 0 });
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [cropStart, setCropStart] = useState<ImageCrop>(crop);

  // Load image dimensions
  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      setImageDimensions({ width: img.width, height: img.height });
    };
    img.src = imageUrl;
  }, [imageUrl]);

  // Handle mouse down on crop area
  const handleMouseDown = useCallback(
    (e: React.MouseEvent, type: 'move' | 'resize', handle?: string) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(true);
      setDragType(type);
      setResizeHandle(handle || null);
      setDragStart({ x: e.clientX, y: e.clientY });
      setCropStart({ ...crop });
    },
    [crop]
  );

  // Handle mouse move
  const handleMouseMove = useCallback(
    (e: React.MouseEvent | MouseEvent) => {
      if (!isDragging || !containerRef.current) return;

      const container = containerRef.current.getBoundingClientRect();
      const deltaX = (e.clientX - dragStart.x) / container.width;
      const deltaY = (e.clientY - dragStart.y) / container.height;

      const newCrop = { ...cropStart };

      if (dragType === 'move') {
        newCrop.x = Math.max(0, Math.min(1 - cropStart.width, cropStart.x + deltaX));
        newCrop.y = Math.max(0, Math.min(1 - cropStart.height, cropStart.y + deltaY));
      } else if (dragType === 'resize' && resizeHandle) {
        const aspectRatio = selectedAspectRatio;

        switch (resizeHandle) {
          case 'nw':
            newCrop.x = Math.max(0, Math.min(cropStart.x + cropStart.width - 0.1, cropStart.x + deltaX));
            newCrop.y = Math.max(0, Math.min(cropStart.y + cropStart.height - 0.1, cropStart.y + deltaY));
            newCrop.width = cropStart.width - (newCrop.x - cropStart.x);
            newCrop.height = cropStart.height - (newCrop.y - cropStart.y);
            if (aspectRatio) {
              newCrop.height = newCrop.width / aspectRatio;
            }
            break;
          case 'ne':
            newCrop.width = Math.max(0.1, Math.min(1 - cropStart.x, cropStart.width + deltaX));
            newCrop.y = Math.max(0, Math.min(cropStart.y + cropStart.height - 0.1, cropStart.y + deltaY));
            newCrop.height = cropStart.height - (newCrop.y - cropStart.y);
            if (aspectRatio) {
              newCrop.height = newCrop.width / aspectRatio;
            }
            break;
          case 'sw':
            newCrop.x = Math.max(0, Math.min(cropStart.x + cropStart.width - 0.1, cropStart.x + deltaX));
            newCrop.width = cropStart.width - (newCrop.x - cropStart.x);
            newCrop.height = Math.max(0.1, Math.min(1 - cropStart.y, cropStart.height + deltaY));
            if (aspectRatio) {
              newCrop.height = newCrop.width / aspectRatio;
            }
            break;
          case 'se':
            newCrop.width = Math.max(0.1, Math.min(1 - cropStart.x, cropStart.width + deltaX));
            newCrop.height = Math.max(0.1, Math.min(1 - cropStart.y, cropStart.height + deltaY));
            if (aspectRatio) {
              newCrop.height = newCrop.width / aspectRatio;
            }
            break;
          case 'n':
            newCrop.y = Math.max(0, Math.min(cropStart.y + cropStart.height - 0.1, cropStart.y + deltaY));
            newCrop.height = cropStart.height - (newCrop.y - cropStart.y);
            break;
          case 's':
            newCrop.height = Math.max(0.1, Math.min(1 - cropStart.y, cropStart.height + deltaY));
            break;
          case 'w':
            newCrop.x = Math.max(0, Math.min(cropStart.x + cropStart.width - 0.1, cropStart.x + deltaX));
            newCrop.width = cropStart.width - (newCrop.x - cropStart.x);
            break;
          case 'e':
            newCrop.width = Math.max(0.1, Math.min(1 - cropStart.x, cropStart.width + deltaX));
            break;
        }
      }

      setCrop(newCrop);
    },
    [isDragging, dragStart, cropStart, dragType, resizeHandle, selectedAspectRatio]
  );

  // Handle mouse up
  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
    setDragType(null);
    setResizeHandle(null);
  }, []);

  // Global mouse event listeners
  useEffect(() => {
    if (isDragging) {
      const handleMove = (e: MouseEvent) => handleMouseMove(e);
      const handleUp = () => handleMouseUp();

      window.addEventListener('mousemove', handleMove);
      window.addEventListener('mouseup', handleUp);

      return () => {
        window.removeEventListener('mousemove', handleMove);
        window.removeEventListener('mouseup', handleUp);
      };
    }
  }, [isDragging, handleMouseMove, handleMouseUp]);

  // Apply crop
  const handleApply = useCallback(() => {
    onCropChange(crop);
    onClose();
  }, [crop, onCropChange, onClose]);

  // Reset crop
  const handleReset = useCallback(() => {
    setCrop({ x: 0, y: 0, width: 1, height: 1 });
    setRotation(0);
    setFlipH(false);
    setFlipV(false);
  }, []);

  // Handle aspect ratio change
  const handleAspectRatioChange = useCallback((ratio: number | null) => {
    setSelectedAspectRatio(ratio);
    if (ratio !== null) {
      // Adjust crop to match aspect ratio
      const currentWidth = crop.width;
      const newHeight = currentWidth / ratio;
      if (crop.y + newHeight <= 1) {
        setCrop(prev => ({ ...prev, height: newHeight }));
      } else {
        const newWidth = crop.height * ratio;
        setCrop(prev => ({ ...prev, width: newWidth }));
      }
    }
  }, [crop]);

  return (
    <div className="fixed inset-0 z-50 bg-black/90 flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-[#1e1e1e] border-b border-gray-800">
        <div className="flex items-center gap-2">
          <button
            onClick={onClose}
            className="p-1.5 hover:bg-gray-700 rounded text-gray-400"
            title="취소"
          >
            <X className="w-5 h-5" />
          </button>
          <span className="text-sm text-gray-300">이미지 자르기</span>
        </div>

        <div className="flex items-center gap-2">
          {/* Aspect Ratio Selector */}
          <select
            value={selectedAspectRatio?.toString() || 'null'}
            onChange={(e) => handleAspectRatioChange(e.target.value === 'null' ? null : parseFloat(e.target.value))}
            className="px-2 py-1 text-xs bg-gray-800 border border-gray-700 rounded text-gray-300"
          >
            {ASPECT_RATIOS.map((ratio) => (
              <option key={ratio.label} value={ratio.value?.toString() || 'null'}>
                {ratio.label}
              </option>
            ))}
          </select>

          {/* Tools */}
          <div className="flex items-center gap-1 px-2 border-l border-gray-700">
            <button
              onClick={() => setRotation(r => (r + 90) % 360)}
              className="p-1.5 hover:bg-gray-700 rounded text-gray-400"
              title="90° 회전"
            >
              <RotateCw className="w-4 h-4" />
            </button>
            <button
              onClick={() => setFlipH(!flipH)}
              className={`p-1.5 hover:bg-gray-700 rounded ${flipH ? 'text-blue-400' : 'text-gray-400'}`}
              title="좌우 반전"
            >
              <FlipHorizontal className="w-4 h-4" />
            </button>
            <button
              onClick={() => setFlipV(!flipV)}
              className={`p-1.5 hover:bg-gray-700 rounded ${flipV ? 'text-blue-400' : 'text-gray-400'}`}
              title="상하 반전"
            >
              <FlipVertical className="w-4 h-4" />
            </button>
            <button
              onClick={() => setShowGrid(!showGrid)}
              className={`p-1.5 hover:bg-gray-700 rounded ${showGrid ? 'text-blue-400' : 'text-gray-400'}`}
              title="그리드"
            >
              <Grid className="w-4 h-4" />
            </button>
          </div>

          {/* Reset & Apply */}
          <div className="flex items-center gap-1 px-2 border-l border-gray-700">
            <button
              onClick={handleReset}
              className="p-1.5 hover:bg-gray-700 rounded text-gray-400"
              title="초기화"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              onClick={handleApply}
              className="px-3 py-1.5 bg-blue-500 hover:bg-blue-600 rounded text-white text-sm flex items-center gap-1"
            >
              <Check className="w-4 h-4" />
              적용
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex items-center justify-center p-8 overflow-hidden">
        <div
          ref={containerRef}
          className="relative max-w-full max-h-full"
          style={{ aspectRatio: imageDimensions.width / imageDimensions.height }}
        >
          {/* Image */}
          <img
            ref={imageRef}
            src={imageUrl}
            alt="Crop preview"
            className="w-full h-full object-contain"
            style={{
              transform: `rotate(${rotation}deg) scaleX(${flipH ? -1 : 1}) scaleY(${flipV ? -1 : 1})`,
            }}
            draggable={false}
          />

          {/* Overlay */}
          <div className="absolute inset-0 pointer-events-none">
            {/* Dark overlay outside crop area */}
            <div
              className="absolute bg-black/60"
              style={{ top: 0, left: 0, right: 0, height: `${crop.y * 100}%` }}
            />
            <div
              className="absolute bg-black/60"
              style={{
                top: `${(crop.y + crop.height) * 100}%`,
                left: 0,
                right: 0,
                bottom: 0,
              }}
            />
            <div
              className="absolute bg-black/60"
              style={{
                top: `${crop.y * 100}%`,
                left: 0,
                width: `${crop.x * 100}%`,
                height: `${crop.height * 100}%`,
              }}
            />
            <div
              className="absolute bg-black/60"
              style={{
                top: `${crop.y * 100}%`,
                right: 0,
                left: `${(crop.x + crop.width) * 100}%`,
                height: `${crop.height * 100}%`,
              }}
            />
          </div>

          {/* Crop Area */}
          <div
            className="absolute border-2 border-white pointer-events-auto cursor-move"
            style={{
              left: `${crop.x * 100}%`,
              top: `${crop.y * 100}%`,
              width: `${crop.width * 100}%`,
              height: `${crop.height * 100}%`,
            }}
            onMouseDown={(e) => handleMouseDown(e, 'move')}
          >
            {/* Grid Lines */}
            {showGrid && (
              <div className="absolute inset-0 pointer-events-none">
                <div className="absolute top-1/3 left-0 right-0 border-t border-white/30" />
                <div className="absolute top-2/3 left-0 right-0 border-t border-white/30" />
                <div className="absolute left-1/3 top-0 bottom-0 border-l border-white/30" />
                <div className="absolute left-2/3 top-0 bottom-0 border-l border-white/30" />
              </div>
            )}

            {/* Resize Handles */}
            {/* Corners */}
            <div
              className="absolute -top-1 -left-1 w-3 h-3 bg-white border-2 border-gray-800 cursor-nw-resize"
              onMouseDown={(e) => handleMouseDown(e, 'resize', 'nw')}
            />
            <div
              className="absolute -top-1 -right-1 w-3 h-3 bg-white border-2 border-gray-800 cursor-ne-resize"
              onMouseDown={(e) => handleMouseDown(e, 'resize', 'ne')}
            />
            <div
              className="absolute -bottom-1 -left-1 w-3 h-3 bg-white border-2 border-gray-800 cursor-sw-resize"
              onMouseDown={(e) => handleMouseDown(e, 'resize', 'sw')}
            />
            <div
              className="absolute -bottom-1 -right-1 w-3 h-3 bg-white border-2 border-gray-800 cursor-se-resize"
              onMouseDown={(e) => handleMouseDown(e, 'resize', 'se')}
            />

            {/* Edges */}
            <div
              className="absolute -top-1 left-1/2 -translate-x-1/2 w-6 h-2 bg-white border border-gray-800 cursor-n-resize rounded-sm"
              onMouseDown={(e) => handleMouseDown(e, 'resize', 'n')}
            />
            <div
              className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-6 h-2 bg-white border border-gray-800 cursor-s-resize rounded-sm"
              onMouseDown={(e) => handleMouseDown(e, 'resize', 's')}
            />
            <div
              className="absolute top-1/2 -left-1 -translate-y-1/2 w-2 h-6 bg-white border border-gray-800 cursor-w-resize rounded-sm"
              onMouseDown={(e) => handleMouseDown(e, 'resize', 'w')}
            />
            <div
              className="absolute top-1/2 -right-1 -translate-y-1/2 w-2 h-6 bg-white border border-gray-800 cursor-e-resize rounded-sm"
              onMouseDown={(e) => handleMouseDown(e, 'resize', 'e')}
            />
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="px-4 py-3 bg-[#1e1e1e] border-t border-gray-800 flex items-center justify-between">
        <div className="text-xs text-gray-500">
          {imageDimensions.width > 0 && (
            <>
              원본: {imageDimensions.width} × {imageDimensions.height}px
              {' | '}
              자르기: {Math.round(imageDimensions.width * crop.width)} × {Math.round(imageDimensions.height * crop.height)}px
            </>
          )}
        </div>
        <div className="text-xs text-gray-500">
          위치: {Math.round(crop.x * 100)}%, {Math.round(crop.y * 100)}%
          {' | '}
          크기: {Math.round(crop.width * 100)}% × {Math.round(crop.height * 100)}%
        </div>
      </div>
    </div>
  );
}

export default ImageCropEditor;
