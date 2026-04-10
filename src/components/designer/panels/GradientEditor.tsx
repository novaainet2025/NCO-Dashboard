/**
 * Gradient Editor
 *
 * Figma-style gradient editor with linear, radial, angular, and diamond gradients
 */

import React, { useState, useRef, useCallback } from 'react';
import { Plus, X, RotateCw } from 'lucide-react';
import type { RGBA, Gradient, GradientStop } from '@/types/designer';
import { rgbaToCss, hexToRgba, rgbaToHex } from '@/types/designer';
import { ColorPicker } from './ColorPicker';

// ============================================================================
// Types
// ============================================================================

interface GradientEditorProps {
  gradient: Gradient;
  onChange: (gradient: Gradient) => void;
  onClose: () => void;
}

// ============================================================================
// Main Component
// ============================================================================

export function GradientEditor({ gradient, onChange, onClose }: GradientEditorProps) {
  const [activeStopIndex, setActiveStopIndex] = useState<number | null>(null);
  const [showColorPicker, setShowColorPicker] = useState(false);
  const sliderRef = useRef<HTMLDivElement>(null);

  // Generate CSS gradient
  const gradientCSS = (() => {
    const stops = gradient.stops
      .slice()
      .sort((a, b) => a.position - b.position)
      .map((s) => `${rgbaToCss(s.color)} ${s.position * 100}%`)
      .join(', ');

    switch (gradient.type) {
      case 'linear':
        return `linear-gradient(${gradient.angle || 0}deg, ${stops})`;
      case 'radial':
        return `radial-gradient(circle, ${stops})`;
      default:
        return `linear-gradient(0deg, ${stops})`;
    }
  })();

  // Handle stop position change
  const handleStopMove = useCallback(
    (e: React.MouseEvent | MouseEvent, index: number) => {
      if (!sliderRef.current) return;
      const rect = sliderRef.current.getBoundingClientRect();
      const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));

      const newStops = [...gradient.stops];
      newStops[index] = { ...newStops[index], position: x };
      onChange({ ...gradient, stops: newStops });
    },
    [gradient, onChange]
  );

  const handleStopMouseDown = useCallback(
    (e: React.MouseEvent, index: number) => {
      e.preventDefault();
      setActiveStopIndex(index);

      const handleMove = (moveEvent: MouseEvent) => handleStopMove(moveEvent, index);
      const handleUp = () => {
        window.removeEventListener('mousemove', handleMove);
        window.removeEventListener('mouseup', handleUp);
      };

      window.addEventListener('mousemove', handleMove);
      window.addEventListener('mouseup', handleUp);
    },
    [handleStopMove]
  );

  // Add new stop
  const handleAddStop = useCallback(
    (e: React.MouseEvent) => {
      if (!sliderRef.current) return;
      const rect = sliderRef.current.getBoundingClientRect();
      const position = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));

      // Find colors around the click position
      const sortedStops = [...gradient.stops].sort((a, b) => a.position - b.position);
      let beforeStop = sortedStops[0];
      let afterStop = sortedStops[sortedStops.length - 1];

      for (let i = 0; i < sortedStops.length - 1; i++) {
        if (sortedStops[i].position <= position && sortedStops[i + 1].position >= position) {
          beforeStop = sortedStops[i];
          afterStop = sortedStops[i + 1];
          break;
        }
      }

      // Interpolate color
      const t = afterStop.position === beforeStop.position
        ? 0
        : (position - beforeStop.position) / (afterStop.position - beforeStop.position);

      const newColor: RGBA = {
        r: Math.round(beforeStop.color.r + (afterStop.color.r - beforeStop.color.r) * t),
        g: Math.round(beforeStop.color.g + (afterStop.color.g - beforeStop.color.g) * t),
        b: Math.round(beforeStop.color.b + (afterStop.color.b - beforeStop.color.b) * t),
        a: beforeStop.color.a + (afterStop.color.a - beforeStop.color.a) * t,
      };

      const newStop: GradientStop = { position, color: newColor };
      onChange({ ...gradient, stops: [...gradient.stops, newStop] });
    },
    [gradient, onChange]
  );

  // Remove stop
  const handleRemoveStop = useCallback(
    (index: number) => {
      if (gradient.stops.length <= 2) return; // Minimum 2 stops
      const newStops = gradient.stops.filter((_, i) => i !== index);
      onChange({ ...gradient, stops: newStops });
      setActiveStopIndex(null);
    },
    [gradient, onChange]
  );

  // Update stop color
  const handleStopColorChange = useCallback(
    (color: RGBA) => {
      if (activeStopIndex === null) return;
      const newStops = [...gradient.stops];
      newStops[activeStopIndex] = { ...newStops[activeStopIndex], color };
      onChange({ ...gradient, stops: newStops });
    },
    [activeStopIndex, gradient, onChange]
  );

  return (
    <div className="w-80 select-none">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">그라데이션</span>
        <button
          onClick={onClose}
          className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Preview */}
      <div
        className="w-full h-24 rounded-lg border border-gray-200 dark:border-gray-700 mb-4"
        style={{ background: gradientCSS }}
      />

      {/* Gradient Type */}
      <div className="flex gap-1 mb-4">
        {(['linear', 'radial'] as const).map((type) => (
          <button
            key={type}
            onClick={() => onChange({ ...gradient, type } as Gradient)}
            className={`flex-1 py-1.5 text-xs rounded ${
              gradient.type === type
                ? 'bg-blue-500 text-white'
                : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700'
            }`}
          >
            {type === 'linear' && '선형'}
            {type === 'radial' && '원형'}
          </button>
        ))}
      </div>

      {/* Angle Control (for linear gradients) */}
      {gradient.type === 'linear' && (
        <div className="flex items-center gap-2 mb-4">
          <RotateCw className="w-4 h-4 text-gray-400" />
          <input
            type="range"
            value={gradient.angle || 0}
            onChange={(e) => onChange({ ...gradient, angle: parseInt(e.target.value) })}
            min={0}
            max={360}
            className="flex-1"
          />
          <input
            type="number"
            value={gradient.angle || 0}
            onChange={(e) => onChange({ ...gradient, angle: parseInt(e.target.value) || 0 })}
            min={0}
            max={360}
            className="w-14 px-2 py-1 text-xs bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded text-center"
          />
          <span className="text-xs text-gray-400">°</span>
        </div>
      )}

      {/* Gradient Slider */}
      <div className="mb-4">
        <div
          ref={sliderRef}
          className="relative h-6 rounded cursor-pointer"
          style={{ background: gradientCSS }}
          onClick={handleAddStop}
        >
          {gradient.stops.map((stop, index) => (
            <div
              key={index}
              className={`
                absolute top-1/2 w-4 h-4 -translate-x-1/2 -translate-y-1/2 rounded-full
                border-2 cursor-pointer shadow-md
                ${activeStopIndex === index ? 'border-blue-500 ring-2 ring-blue-500/50' : 'border-white'}
              `}
              style={{
                left: `${stop.position * 100}%`,
                backgroundColor: rgbaToCss(stop.color),
              }}
              onMouseDown={(e) => handleStopMouseDown(e, index)}
              onClick={(e) => {
                e.stopPropagation();
                setActiveStopIndex(index);
                setShowColorPicker(true);
              }}
            />
          ))}
        </div>
      </div>

      {/* Stop List */}
      <div className="space-y-2 mb-4">
        <div className="flex items-center justify-between">
          <span className="text-xs text-gray-500">색상 정지점</span>
          <button
            onClick={() => {
              const newStop: GradientStop = {
                position: 0.5,
                color: { r: 128, g: 128, b: 128, a: 1 },
              };
              onChange({ ...gradient, stops: [...gradient.stops, newStop] });
            }}
            className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded text-gray-400"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
        {gradient.stops
          .slice()
          .sort((a, b) => a.position - b.position)
          .map((stop, index) => {
            const originalIndex = gradient.stops.findIndex(
              (s) => s.position === stop.position && s.color === stop.color
            );
            return (
              <div
                key={index}
                className={`
                  flex items-center gap-2 p-2 rounded
                  ${activeStopIndex === originalIndex ? 'bg-blue-50 dark:bg-blue-900/20' : 'hover:bg-gray-50 dark:hover:bg-gray-800'}
                `}
                onClick={() => setActiveStopIndex(originalIndex)}
              >
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveStopIndex(originalIndex);
                    setShowColorPicker(true);
                  }}
                  className="w-6 h-6 rounded border border-gray-200 dark:border-gray-700"
                  style={{ backgroundColor: rgbaToCss(stop.color) }}
                />
                <input
                  type="number"
                  value={Math.round(stop.position * 100)}
                  onChange={(e) => {
                    const newStops = [...gradient.stops];
                    newStops[originalIndex] = {
                      ...newStops[originalIndex],
                      position: Math.max(0, Math.min(100, parseInt(e.target.value) || 0)) / 100,
                    };
                    onChange({ ...gradient, stops: newStops });
                  }}
                  min={0}
                  max={100}
                  className="w-14 px-2 py-1 text-xs bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded text-center"
                  onClick={(e) => e.stopPropagation()}
                />
                <span className="text-xs text-gray-400">%</span>
                <input
                  type="text"
                  value={rgbaToHex(stop.color)}
                  onChange={(e) => {
                    const hex = e.target.value;
                    if (/^#[0-9A-Fa-f]{6}$/.test(hex)) {
                      const newStops = [...gradient.stops];
                      newStops[originalIndex] = {
                        ...newStops[originalIndex],
                        color: hexToRgba(hex),
                      };
                      onChange({ ...gradient, stops: newStops });
                    }
                  }}
                  className="flex-1 px-2 py-1 text-xs bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded"
                  onClick={(e) => e.stopPropagation()}
                />
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRemoveStop(originalIndex);
                  }}
                  className="p-1 hover:bg-red-100 dark:hover:bg-red-900/30 rounded text-red-500 disabled:opacity-30"
                  disabled={gradient.stops.length <= 2}
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            );
          })}
      </div>

      {/* Preset Gradients */}
      <div>
        <span className="text-xs text-gray-500 mb-2 block">프리셋</span>
        <div className="grid grid-cols-5 gap-1">
          {[
            { stops: [{ position: 0, color: { r: 255, g: 0, b: 0, a: 1 } }, { position: 1, color: { r: 255, g: 255, b: 0, a: 1 } }] },
            { stops: [{ position: 0, color: { r: 0, g: 255, b: 0, a: 1 } }, { position: 1, color: { r: 0, g: 255, b: 255, a: 1 } }] },
            { stops: [{ position: 0, color: { r: 0, g: 0, b: 255, a: 1 } }, { position: 1, color: { r: 255, g: 0, b: 255, a: 1 } }] },
            { stops: [{ position: 0, color: { r: 255, g: 100, b: 100, a: 1 } }, { position: 1, color: { r: 100, g: 100, b: 255, a: 1 } }] },
            { stops: [{ position: 0, color: { r: 255, g: 200, b: 100, a: 1 } }, { position: 1, color: { r: 200, g: 100, b: 255, a: 1 } }] },
            { stops: [{ position: 0, color: { r: 30, g: 30, b: 30, a: 1 } }, { position: 1, color: { r: 80, g: 80, b: 80, a: 1 } }] },
            { stops: [{ position: 0, color: { r: 255, g: 255, b: 255, a: 1 } }, { position: 1, color: { r: 200, g: 200, b: 200, a: 1 } }] },
            { stops: [{ position: 0, color: { r: 59, g: 130, b: 246, a: 1 } }, { position: 1, color: { r: 147, g: 51, b: 234, a: 1 } }] },
            { stops: [{ position: 0, color: { r: 16, g: 185, b: 129, a: 1 } }, { position: 1, color: { r: 59, g: 130, b: 246, a: 1 } }] },
            { stops: [{ position: 0, color: { r: 239, g: 68, b: 68, a: 1 } }, { position: 0.5, color: { r: 245, g: 158, b: 11, a: 1 } }, { position: 1, color: { r: 234, g: 179, b: 8, a: 1 } }] },
          ].map((preset, i) => (
            <button
              key={i}
              onClick={() => onChange({ ...gradient, stops: preset.stops })}
              className="w-full h-8 rounded border border-gray-200 dark:border-gray-700"
              style={{
                background: `linear-gradient(90deg, ${preset.stops.map((s) => `${rgbaToCss(s.color)} ${s.position * 100}%`).join(', ')})`,
              }}
            />
          ))}
        </div>
      </div>

      {/* Color Picker Modal */}
      {showColorPicker && activeStopIndex !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white dark:bg-gray-900 rounded-lg shadow-xl p-4">
            <ColorPicker
              color={gradient.stops[activeStopIndex].color}
              onChange={handleStopColorChange}
              onClose={() => setShowColorPicker(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
}

export default GradientEditor;
