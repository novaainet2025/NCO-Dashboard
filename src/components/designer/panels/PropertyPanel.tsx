/**
 * Property Panel
 *
 * Figma-style property editor for design elements
 * Supports position, size, fills, strokes, effects, typography, and constraints
 */

import React, { useState, useCallback } from 'react';
import {
  Move, Square, Circle, Type, Palette, Layers,
  AlignLeft, AlignCenter, AlignRight, AlignJustify,
  Bold, Italic, Underline, ChevronDown, ChevronRight,
  Plus, Minus, X, Lock, Unlock, Eye, EyeOff,
  RotateCw, Maximize2, Grid, CornerUpRight,
  Image, Crop, SunMedium, Contrast, Droplets, Thermometer,
  Sparkles, Sun, Moon, Library
} from 'lucide-react';
import type { DesignElement, Fill, Stroke, Effect, RGBA, ImageFilters } from '@/types/designer';
import { rgbaToCss, hexToRgba, rgbaToHex, defaultImageFilters } from '@/types/designer';
import { ColorPicker } from './ColorPicker';
import { GradientEditor } from './GradientEditor';
import { ImageCropEditor } from './ImageCropEditor';

// ============================================================================
// Types
// ============================================================================

interface PropertyPanelProps {
  element: DesignElement | null;
  elements: DesignElement[];
  onUpdate: (id: string, updates: Partial<DesignElement>) => void;
  onUpdateMultiple?: (updates: Array<{ id: string; changes: Partial<DesignElement> }>) => void;
}

interface CollapsibleSectionProps {
  title: string;
  icon?: React.ReactNode;
  defaultOpen?: boolean;
  children: React.ReactNode;
}

// ============================================================================
// Collapsible Section Component
// ============================================================================

function CollapsibleSection({ title, icon, defaultOpen = true, children }: CollapsibleSectionProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <div className="border-b border-gray-200 dark:border-gray-700">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center gap-2 px-3 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
      >
        {isOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        {icon}
        <span>{title}</span>
      </button>
      {isOpen && <div className="px-3 pb-3">{children}</div>}
    </div>
  );
}

// ============================================================================
// Input Components
// ============================================================================

interface NumberInputProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
}

function NumberInput({ label, value, onChange, min, max, step = 1, suffix }: NumberInputProps) {
  return (
    <div className="flex items-center gap-2">
      <label className="text-xs text-gray-500 dark:text-gray-400 w-8">{label}</label>
      <div className="relative flex-1">
        <input
          type="number"
          value={Math.round(value * 100) / 100}
          onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
          min={min}
          max={max}
          step={step}
          className="w-full px-2 py-1 text-sm bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
        />
        {suffix && (
          <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-gray-400">
            {suffix}
          </span>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// Slider Input Component (Figma-style)
// ============================================================================

interface SliderInputProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  icon?: React.ReactNode;
}

function SliderInput({ label, value, onChange, min = -100, max = 100, step = 1, icon }: SliderInputProps) {
  const percentage = ((value - min) / (max - min)) * 100;

  return (
    <div className="flex items-center gap-2">
      <div className="flex items-center gap-1.5 w-20">
        {icon && <span className="text-gray-400">{icon}</span>}
        <label className="text-xs text-gray-400">{label}</label>
      </div>
      <div className="flex-1 relative">
        <input
          type="range"
          value={value}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          min={min}
          max={max}
          step={step}
          className="w-full h-1.5 appearance-none bg-gray-700 rounded-full cursor-pointer
            [&::-webkit-slider-thumb]:appearance-none
            [&::-webkit-slider-thumb]:w-3
            [&::-webkit-slider-thumb]:h-3
            [&::-webkit-slider-thumb]:bg-white
            [&::-webkit-slider-thumb]:rounded-full
            [&::-webkit-slider-thumb]:cursor-pointer
            [&::-webkit-slider-thumb]:shadow-md
            [&::-moz-range-thumb]:w-3
            [&::-moz-range-thumb]:h-3
            [&::-moz-range-thumb]:bg-white
            [&::-moz-range-thumb]:rounded-full
            [&::-moz-range-thumb]:border-none
            [&::-moz-range-thumb]:cursor-pointer"
          style={{
            background: `linear-gradient(to right, #3b82f6 0%, #3b82f6 ${percentage}%, #374151 ${percentage}%, #374151 100%)`,
          }}
        />
      </div>
      <span className="text-xs text-gray-400 w-8 text-right">{value}</span>
    </div>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export function PropertyPanel({ element, elements, onUpdate, onUpdateMultiple }: PropertyPanelProps) {
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [activeColorIndex, setActiveColorIndex] = useState<number | null>(null);
  const [colorPickerType, setColorPickerType] = useState<'fill' | 'stroke'>('fill');
  const [showCropEditor, setShowCropEditor] = useState(false);

  // Handle property change
  const handleChange = useCallback(
    (key: keyof DesignElement, value: unknown) => {
      if (!element) return;
      onUpdate(element.id, { [key]: value });
    },
    [element, onUpdate]
  );

  // Handle nested property change
  const handleNestedChange = useCallback(
    (parent: 'position' | 'size', key: string, value: number) => {
      if (!element) return;
      onUpdate(element.id, {
        [parent]: { ...element[parent], [key]: value },
      });
    },
    [element, onUpdate]
  );

  // Handle fill change
  const handleFillChange = useCallback(
    (index: number, updates: Partial<Fill>) => {
      if (!element) return;
      const newFills = [...element.fills];
      // Cast to preserve discriminated union type
      newFills[index] = { ...newFills[index], ...updates } as Fill;
      onUpdate(element.id, { fills: newFills });
    },
    [element, onUpdate]
  );

  // Add fill
  const handleAddFill = useCallback(() => {
    if (!element) return;
    const newFill: Fill = {
      type: 'solid',
      color: { r: 0.78, g: 0.78, b: 0.78, a: 1 },
      visible: true,
      opacity: 1,
      blendMode: 'normal',
    };
    onUpdate(element.id, { fills: [...element.fills, newFill] });
  }, [element, onUpdate]);

  // Remove fill
  const handleRemoveFill = useCallback(
    (index: number) => {
      if (!element) return;
      const newFills = element.fills.filter((_, i) => i !== index);
      onUpdate(element.id, { fills: newFills });
    },
    [element, onUpdate]
  );

  // Handle stroke change
  const handleStrokeChange = useCallback(
    (index: number, updates: Partial<Stroke>) => {
      if (!element) return;
      const newStrokes = [...element.strokes];
      newStrokes[index] = { ...newStrokes[index], ...updates };
      onUpdate(element.id, { strokes: newStrokes });
    },
    [element, onUpdate]
  );

  // Add stroke
  const handleAddStroke = useCallback(() => {
    if (!element) return;
    const newStroke: Stroke = {
      color: { r: 0, g: 0, b: 0, a: 1 },
      width: 1,
      visible: true,
      align: 'center',
      opacity: 1,
      cap: 'none',
      join: 'miter',
      dashPattern: [],
      blendMode: 'normal',
    };
    onUpdate(element.id, { strokes: [...element.strokes, newStroke] });
  }, [element, onUpdate]);

  // Remove stroke
  const handleRemoveStroke = useCallback(
    (index: number) => {
      if (!element) return;
      const newStrokes = element.strokes.filter((_, i) => i !== index);
      onUpdate(element.id, { strokes: newStrokes });
    },
    [element, onUpdate]
  );

  // Handle effect change
  const handleEffectChange = useCallback(
    (index: number, updates: Partial<Effect>) => {
      if (!element) return;
      const newEffects = [...element.effects];
      // Cast to preserve discriminated union type
      newEffects[index] = { ...newEffects[index], ...updates } as Effect;
      onUpdate(element.id, { effects: newEffects });
    },
    [element, onUpdate]
  );

  // Add effect
  const handleAddEffect = useCallback(() => {
    if (!element) return;
    const newEffect: Effect = {
      type: 'drop-shadow',
      visible: true,
      color: { r: 0, g: 0, b: 0, a: 0.25 },
      offsetX: 0,
      offsetY: 4,
      blur: 8,
      spread: 0,
      blendMode: 'normal',
    };
    onUpdate(element.id, { effects: [...element.effects, newEffect] });
  }, [element, onUpdate]);

  // Remove effect
  const handleRemoveEffect = useCallback(
    (index: number) => {
      if (!element) return;
      const newEffects = element.effects.filter((_, i) => i !== index);
      onUpdate(element.id, { effects: newEffects });
    },
    [element, onUpdate]
  );

  // No selection state
  if (!element) {
    return (
      <div className="h-full flex items-center justify-center text-gray-400 dark:text-gray-500 text-sm">
        <div className="text-center">
          <Square className="w-12 h-12 mx-auto mb-2 opacity-50" />
          <p>요소를 선택하세요</p>
        </div>
      </div>
    );
  }

  // Multiple selection
  const isMultiSelect = elements.length > 1;

  return (
    <div className="h-full overflow-y-auto bg-white dark:bg-gray-900">
      {/* Header */}
      <div className="px-3 py-2 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
            {isMultiSelect ? `${elements.length}개 선택됨` : element.name}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => handleChange('locked', !element.locked)}
            className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded"
            title={element.locked ? '잠금 해제' : '잠금'}
          >
            {element.locked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
          </button>
          <button
            onClick={() => handleChange('visible', !element.visible)}
            className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded"
            title={element.visible ? '숨기기' : '표시'}
          >
            {element.visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Transform Section */}
      <CollapsibleSection title="Transform" icon={<Move className="w-4 h-4" />}>
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <NumberInput
              label="X"
              value={element.position.x}
              onChange={(v) => handleNestedChange('position', 'x', v)}
            />
            <NumberInput
              label="Y"
              value={element.position.y}
              onChange={(v) => handleNestedChange('position', 'y', v)}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <NumberInput
              label="W"
              value={element.size.width}
              onChange={(v) => handleNestedChange('size', 'width', v)}
              min={1}
            />
            <NumberInput
              label="H"
              value={element.size.height}
              onChange={(v) => handleNestedChange('size', 'height', v)}
              min={1}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <NumberInput
              label="R"
              value={element.rotation}
              onChange={(v) => handleChange('rotation', v)}
              suffix="°"
            />
            <NumberInput
              label="α"
              value={element.opacity * 100}
              onChange={(v) => handleChange('opacity', v / 100)}
              min={0}
              max={100}
              suffix="%"
            />
          </div>
          {/* Corner Radius */}
          {(element.type === 'rectangle' || element.type === 'frame') && (
            <NumberInput
              label="⌓"
              value={element.cornerRadius.topLeft}
              onChange={(v) => handleChange('cornerRadius', {
                topLeft: v,
                topRight: v,
                bottomRight: v,
                bottomLeft: v,
                smoothing: element.cornerRadius.smoothing || 0,
              })}
              min={0}
            />
          )}
        </div>
      </CollapsibleSection>

      {/* Auto Layout Section (for frames) */}
      {element.type === 'frame' && (
        <CollapsibleSection title="Auto Layout" icon={<Grid className="w-4 h-4" />} defaultOpen={false}>
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <button
                onClick={() => handleChange('autoLayout', element.autoLayout ? undefined : {
                  mode: 'horizontal',
                  gap: 8,
                  paddingTop: 8,
                  paddingRight: 8,
                  paddingBottom: 8,
                  paddingLeft: 8,
                  primaryAxisAlign: 'start',
                  counterAxisAlign: 'center',
                  wrap: 'no-wrap',
                })}
                className={`flex-1 py-1 text-xs rounded ${
                  element.autoLayout
                    ? 'bg-blue-500 text-white'
                    : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400'
                }`}
              >
                {element.autoLayout ? 'Auto Layout ON' : 'Auto Layout OFF'}
              </button>
            </div>
            {element.autoLayout && (
              <>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleChange('autoLayout', { ...element.autoLayout, mode: 'horizontal' })}
                    className={`flex-1 py-1 text-xs rounded ${
                      element.autoLayout.mode === 'horizontal'
                        ? 'bg-blue-500 text-white'
                        : 'bg-gray-100 dark:bg-gray-800'
                    }`}
                  >
                    가로
                  </button>
                  <button
                    onClick={() => handleChange('autoLayout', { ...element.autoLayout, mode: 'vertical' })}
                    className={`flex-1 py-1 text-xs rounded ${
                      element.autoLayout.mode === 'vertical'
                        ? 'bg-blue-500 text-white'
                        : 'bg-gray-100 dark:bg-gray-800'
                    }`}
                  >
                    세로
                  </button>
                </div>
                <NumberInput
                  label="Gap"
                  value={element.autoLayout.gap}
                  onChange={(v) => handleChange('autoLayout', { ...element.autoLayout, gap: v })}
                  min={0}
                />
              </>
            )}
          </div>
        </CollapsibleSection>
      )}

      {/* Constraints Section */}
      <CollapsibleSection title="Constraints" icon={<Maximize2 className="w-4 h-4" />} defaultOpen={false}>
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <select
              value={element.constraints?.horizontal || 'left'}
              onChange={(e) => handleChange('constraints', {
                ...element.constraints,
                horizontal: e.target.value as 'left' | 'right' | 'center' | 'scale' | 'left-right'
              })}
              className="px-2 py-1 text-xs bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded"
            >
              <option value="left">Left</option>
              <option value="right">Right</option>
              <option value="center">Center</option>
              <option value="scale">Scale</option>
              <option value="left-right">Left & Right</option>
            </select>
            <select
              value={element.constraints?.vertical || 'top'}
              onChange={(e) => handleChange('constraints', {
                ...element.constraints,
                vertical: e.target.value as 'top' | 'bottom' | 'center' | 'scale' | 'top-bottom'
              })}
              className="px-2 py-1 text-xs bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded"
            >
              <option value="top">Top</option>
              <option value="bottom">Bottom</option>
              <option value="center">Center</option>
              <option value="scale">Scale</option>
              <option value="top-bottom">Top & Bottom</option>
            </select>
          </div>
        </div>
      </CollapsibleSection>

      {/* Fill Section */}
      <CollapsibleSection title="Fill" icon={<Palette className="w-4 h-4" />}>
        <div className="space-y-2">
          {element.fills.map((fill, index) => (
            <div key={index} className="flex items-center gap-2">
              <button
                onClick={() => handleFillChange(index, { visible: !fill.visible })}
                className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded"
              >
                {fill.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
              </button>
              <button
                onClick={() => {
                  setActiveColorIndex(index);
                  setColorPickerType('fill');
                  setShowColorPicker(true);
                }}
                className="w-6 h-6 rounded border border-gray-300 dark:border-gray-600"
                style={{
                  backgroundColor: fill.type === 'solid' && fill.color
                    ? rgbaToCss(fill.color)
                    : 'transparent',
                  backgroundImage: fill.type === 'gradient' && fill.gradient
                    ? fill.gradient.type === 'linear'
                      ? `linear-gradient(${fill.gradient.angle || 0}deg, ${fill.gradient.stops.map(s => `${rgbaToCss(s.color)} ${s.position * 100}%`).join(', ')})`
                      : `radial-gradient(circle, ${fill.gradient.stops.map(s => `${rgbaToCss(s.color)} ${s.position * 100}%`).join(', ')})`
                    : undefined,
                }}
              />
              <select
                value={fill.type}
                onChange={(e) => handleFillChange(index, { type: e.target.value as Fill['type'] })}
                className="flex-1 px-2 py-1 text-xs bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded"
              >
                <option value="solid">Solid</option>
                <option value="gradient">Gradient</option>
                <option value="image">Image</option>
              </select>
              <button
                onClick={() => handleRemoveFill(index)}
                className="p-1 hover:bg-red-100 dark:hover:bg-red-900 rounded text-red-500"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
          <button
            onClick={handleAddFill}
            className="w-full py-1 text-xs text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded flex items-center justify-center gap-1"
          >
            <Plus className="w-3 h-3" /> Fill 추가
          </button>
        </div>
      </CollapsibleSection>

      {/* Stroke Section */}
      <CollapsibleSection title="Stroke" icon={<Square className="w-4 h-4" />}>
        <div className="space-y-2">
          {element.strokes.map((stroke, index) => (
            <div key={index} className="space-y-1">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleStrokeChange(index, { visible: !stroke.visible })}
                  className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded"
                >
                  {stroke.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                </button>
                <button
                  onClick={() => {
                    setActiveColorIndex(index);
                    setColorPickerType('stroke');
                    setShowColorPicker(true);
                  }}
                  className="w-6 h-6 rounded border border-gray-300 dark:border-gray-600"
                  style={{ backgroundColor: rgbaToCss(stroke.color) }}
                />
                <NumberInput
                  label=""
                  value={stroke.width}
                  onChange={(v) => handleStrokeChange(index, { width: v })}
                  min={0}
                  step={0.5}
                />
                <button
                  onClick={() => handleRemoveStroke(index)}
                  className="p-1 hover:bg-red-100 dark:hover:bg-red-900 rounded text-red-500"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
              <div className="pl-7">
                <select
                  value={stroke.align}
                  onChange={(e) => handleStrokeChange(index, { align: e.target.value as Stroke['align'] })}
                  className="w-full px-2 py-1 text-xs bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded"
                >
                  <option value="center">Center</option>
                  <option value="inside">Inside</option>
                  <option value="outside">Outside</option>
                </select>
              </div>
            </div>
          ))}
          <button
            onClick={handleAddStroke}
            className="w-full py-1 text-xs text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded flex items-center justify-center gap-1"
          >
            <Plus className="w-3 h-3" /> Stroke 추가
          </button>
        </div>
      </CollapsibleSection>

      {/* Effects Section */}
      <CollapsibleSection title="Effects" icon={<Layers className="w-4 h-4" />}>
        <div className="space-y-2">
          {element.effects.map((effect, index) => (
            <div key={index} className="space-y-1">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleEffectChange(index, { visible: !effect.visible })}
                  className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded"
                >
                  {effect.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                </button>
                <select
                  value={effect.type}
                  onChange={(e) => handleEffectChange(index, { type: e.target.value as Effect['type'] })}
                  className="flex-1 px-2 py-1 text-xs bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded"
                >
                  <option value="drop-shadow">Drop Shadow</option>
                  <option value="inner-shadow">Inner Shadow</option>
                  <option value="layer-blur">Layer Blur</option>
                  <option value="background-blur">Background Blur</option>
                </select>
                <button
                  onClick={() => handleRemoveEffect(index)}
                  className="p-1 hover:bg-red-100 dark:hover:bg-red-900 rounded text-red-500"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
              {(effect.type === 'drop-shadow' || effect.type === 'inner-shadow') && (
                <div className="pl-7 grid grid-cols-2 gap-1">
                  <NumberInput
                    label="X"
                    value={'offsetX' in effect ? effect.offsetX : 0}
                    onChange={(v) => handleEffectChange(index, { offsetX: v })}
                  />
                  <NumberInput
                    label="Y"
                    value={'offsetY' in effect ? effect.offsetY : 0}
                    onChange={(v) => handleEffectChange(index, { offsetY: v })}
                  />
                  <NumberInput
                    label="Blur"
                    value={'blur' in effect ? effect.blur : 0}
                    onChange={(v) => handleEffectChange(index, { blur: v })}
                    min={0}
                  />
                  <NumberInput
                    label="Spread"
                    value={'spread' in effect ? effect.spread : 0}
                    onChange={(v) => handleEffectChange(index, { spread: v })}
                  />
                </div>
              )}
              {(effect.type === 'layer-blur' || effect.type === 'background-blur') && (
                <div className="pl-7">
                  <NumberInput
                    label="Blur"
                    value={'radius' in effect ? effect.radius : 0}
                    onChange={(v) => handleEffectChange(index, { radius: v })}
                    min={0}
                  />
                </div>
              )}
            </div>
          ))}
          <button
            onClick={handleAddEffect}
            className="w-full py-1 text-xs text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded flex items-center justify-center gap-1"
          >
            <Plus className="w-3 h-3" /> Effect 추가
          </button>
        </div>
      </CollapsibleSection>

      {/* Typography Section (for text elements) */}
      {element.type === 'text' && element.textStyle && (
        <CollapsibleSection title="Typography" icon={<Type className="w-4 h-4" />}>
          <div className="space-y-2">
            <select
              value={element.textStyle.fontFamily}
              onChange={(e) => handleChange('textStyle', { ...element.textStyle, fontFamily: e.target.value })}
              className="w-full px-2 py-1 text-xs bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded"
            >
              <option value="Inter">Inter</option>
              <option value="Roboto">Roboto</option>
              <option value="Open Sans">Open Sans</option>
              <option value="Noto Sans KR">Noto Sans KR</option>
              <option value="Pretendard">Pretendard</option>
              <option value="SF Pro">SF Pro</option>
              <option value="Arial">Arial</option>
              <option value="Helvetica">Helvetica</option>
            </select>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={element.textStyle.fontWeight}
                onChange={(e) => handleChange('textStyle', { ...element.textStyle, fontWeight: parseInt(e.target.value) })}
                className="px-2 py-1 text-xs bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded"
              >
                <option value="100">Thin</option>
                <option value="200">Extra Light</option>
                <option value="300">Light</option>
                <option value="400">Regular</option>
                <option value="500">Medium</option>
                <option value="600">Semi Bold</option>
                <option value="700">Bold</option>
                <option value="800">Extra Bold</option>
                <option value="900">Black</option>
              </select>
              <NumberInput
                label="Size"
                value={element.textStyle.fontSize}
                onChange={(v) => handleChange('textStyle', { ...element.textStyle, fontSize: v })}
                min={1}
              />
            </div>
            <NumberInput
              label="Line"
              value={typeof element.textStyle.lineHeight === 'number' ? element.textStyle.lineHeight : Math.round(element.textStyle.fontSize * 1.5)}
              onChange={(v) => handleChange('textStyle', { ...element.textStyle, lineHeight: v })}
              min={1}
            />
            <NumberInput
              label="Letter"
              value={element.textStyle.letterSpacing || 0}
              onChange={(v) => handleChange('textStyle', { ...element.textStyle, letterSpacing: v })}
            />
            <div className="flex gap-1">
              <button
                onClick={() => handleChange('textStyle', { ...element.textStyle, textAlign: 'left' })}
                className={`flex-1 p-1 rounded ${element.textStyle.textAlign === 'left' ? 'bg-blue-500 text-white' : 'bg-gray-100 dark:bg-gray-800'}`}
              >
                <AlignLeft className="w-4 h-4 mx-auto" />
              </button>
              <button
                onClick={() => handleChange('textStyle', { ...element.textStyle, textAlign: 'center' })}
                className={`flex-1 p-1 rounded ${element.textStyle.textAlign === 'center' ? 'bg-blue-500 text-white' : 'bg-gray-100 dark:bg-gray-800'}`}
              >
                <AlignCenter className="w-4 h-4 mx-auto" />
              </button>
              <button
                onClick={() => handleChange('textStyle', { ...element.textStyle, textAlign: 'right' })}
                className={`flex-1 p-1 rounded ${element.textStyle.textAlign === 'right' ? 'bg-blue-500 text-white' : 'bg-gray-100 dark:bg-gray-800'}`}
              >
                <AlignRight className="w-4 h-4 mx-auto" />
              </button>
              <button
                onClick={() => handleChange('textStyle', { ...element.textStyle, textAlign: 'justify' })}
                className={`flex-1 p-1 rounded ${element.textStyle.textAlign === 'justify' ? 'bg-blue-500 text-white' : 'bg-gray-100 dark:bg-gray-800'}`}
              >
                <AlignJustify className="w-4 h-4 mx-auto" />
              </button>
            </div>
            <div className="flex gap-1">
              <button
                onClick={() => handleChange('textStyle', {
                  ...element.textStyle,
                  fontWeight: element.textStyle!.fontWeight === 700 ? 400 : 700
                })}
                className={`flex-1 p-1 rounded ${element.textStyle.fontWeight >= 600 ? 'bg-blue-500 text-white' : 'bg-gray-100 dark:bg-gray-800'}`}
              >
                <Bold className="w-4 h-4 mx-auto" />
              </button>
              <button
                onClick={() => handleChange('textStyle', {
                  ...element.textStyle,
                  fontStyle: element.textStyle!.fontStyle === 'italic' ? 'normal' : 'italic'
                })}
                className={`flex-1 p-1 rounded ${element.textStyle.fontStyle === 'italic' ? 'bg-blue-500 text-white' : 'bg-gray-100 dark:bg-gray-800'}`}
              >
                <Italic className="w-4 h-4 mx-auto" />
              </button>
              <button
                onClick={() => handleChange('textStyle', {
                  ...element.textStyle,
                  textDecoration: element.textStyle!.textDecoration === 'underline' ? 'none' : 'underline'
                })}
                className={`flex-1 p-1 rounded ${element.textStyle.textDecoration === 'underline' ? 'bg-blue-500 text-white' : 'bg-gray-100 dark:bg-gray-800'}`}
              >
                <Underline className="w-4 h-4 mx-auto" />
              </button>
            </div>
          </div>
        </CollapsibleSection>
      )}

      {/* Image Editing Section (Figma-style for images and image fills) */}
      {(element.type === 'image' || element.fills.some((f) => f.type === 'image')) && (
        <CollapsibleSection title="이미지" icon={<Image className="w-4 h-4" />}>
          <div className="space-y-4">
            {/* Crop Mode Tabs */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-400">사용자 지정</span>
              <div className="flex-1" />
              <button className="text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1">
                <Library className="w-3 h-3" />
                라이브러리
              </button>
            </div>

            {/* Crop Button */}
            <div className="flex gap-2">
              <button
                onClick={() => setShowCropEditor(true)}
                className="flex-1 px-3 py-1.5 bg-gray-700 hover:bg-gray-600 rounded text-xs text-gray-300 flex items-center justify-center gap-1.5"
              >
                <Crop className="w-3.5 h-3.5" />
                자르기
              </button>
              <select
                className="px-2 py-1 text-xs bg-gray-700 border border-gray-600 rounded text-gray-300"
                defaultValue="fill"
              >
                <option value="fill">채우기</option>
                <option value="fit">맞추기</option>
                <option value="crop">자르기</option>
                <option value="tile">타일</option>
              </select>
            </div>

            {/* Image Thumbnail Preview */}
            {element.imageUrl && (
              <div className="relative aspect-video bg-gray-800 rounded overflow-hidden border border-gray-700">
                <img
                  src={element.imageUrl}
                  alt="Preview"
                  className="w-full h-full object-cover"
                  style={{
                    filter: element.imageFilters
                      ? `
                          brightness(${1 + (element.imageFilters.exposure || 0) / 100})
                          contrast(${1 + (element.imageFilters.contrast || 0) / 100})
                          saturate(${1 + (element.imageFilters.saturation || 0) / 100})
                        `
                      : undefined,
                  }}
                />
              </div>
            )}

            {/* Image Adjustments */}
            <div className="space-y-2 pt-2 border-t border-gray-700">
              <SliderInput
                label="노출"
                icon={<SunMedium className="w-3.5 h-3.5" />}
                value={(element.imageFilters || defaultImageFilters).exposure}
                onChange={(v) => handleChange('imageFilters', {
                  ...(element.imageFilters || defaultImageFilters),
                  exposure: v,
                })}
                min={-100}
                max={100}
              />
              <SliderInput
                label="대비"
                icon={<Contrast className="w-3.5 h-3.5" />}
                value={(element.imageFilters || defaultImageFilters).contrast}
                onChange={(v) => handleChange('imageFilters', {
                  ...(element.imageFilters || defaultImageFilters),
                  contrast: v,
                })}
                min={-100}
                max={100}
              />
              <SliderInput
                label="채도"
                icon={<Droplets className="w-3.5 h-3.5" />}
                value={(element.imageFilters || defaultImageFilters).saturation}
                onChange={(v) => handleChange('imageFilters', {
                  ...(element.imageFilters || defaultImageFilters),
                  saturation: v,
                })}
                min={-100}
                max={100}
              />
              <SliderInput
                label="온도"
                icon={<Thermometer className="w-3.5 h-3.5" />}
                value={(element.imageFilters || defaultImageFilters).temperature}
                onChange={(v) => handleChange('imageFilters', {
                  ...(element.imageFilters || defaultImageFilters),
                  temperature: v,
                })}
                min={-100}
                max={100}
              />
              <SliderInput
                label="색조"
                icon={<Sparkles className="w-3.5 h-3.5" />}
                value={(element.imageFilters || defaultImageFilters).tint}
                onChange={(v) => handleChange('imageFilters', {
                  ...(element.imageFilters || defaultImageFilters),
                  tint: v,
                })}
                min={-100}
                max={100}
              />
              <SliderInput
                label="하이라이트"
                icon={<Sun className="w-3.5 h-3.5" />}
                value={(element.imageFilters || defaultImageFilters).highlights}
                onChange={(v) => handleChange('imageFilters', {
                  ...(element.imageFilters || defaultImageFilters),
                  highlights: v,
                })}
                min={-100}
                max={100}
              />
              <SliderInput
                label="그림자"
                icon={<Moon className="w-3.5 h-3.5" />}
                value={(element.imageFilters || defaultImageFilters).shadows}
                onChange={(v) => handleChange('imageFilters', {
                  ...(element.imageFilters || defaultImageFilters),
                  shadows: v,
                })}
                min={-100}
                max={100}
              />
            </div>

            {/* Reset Button */}
            <button
              onClick={() => handleChange('imageFilters', defaultImageFilters)}
              className="w-full py-1.5 text-xs text-gray-400 hover:text-gray-300 hover:bg-gray-800 rounded"
            >
              필터 초기화
            </button>
          </div>
        </CollapsibleSection>
      )}

      {/* Color Picker Modal */}
      {showColorPicker && activeColorIndex !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white dark:bg-gray-900 rounded-lg shadow-xl p-4">
            <ColorPicker
              color={
                colorPickerType === 'fill'
                  ? (element.fills[activeColorIndex]?.type === 'solid' && element.fills[activeColorIndex]?.color) || { r: 0, g: 0, b: 0, a: 1 }
                  : element.strokes[activeColorIndex]?.color || { r: 0, g: 0, b: 0, a: 1 }
              }
              onChange={(color) => {
                if (colorPickerType === 'fill') {
                  handleFillChange(activeColorIndex, { color });
                } else {
                  handleStrokeChange(activeColorIndex, { color });
                }
              }}
              onClose={() => {
                setShowColorPicker(false);
                setActiveColorIndex(null);
              }}
            />
          </div>
        </div>
      )}

      {/* Image Crop Editor Modal */}
      {showCropEditor && element?.imageUrl && (
        <ImageCropEditor
          imageUrl={element.imageUrl}
          crop={element.imageCrop}
          onCropChange={(crop) => {
            handleChange('imageCrop', crop);
          }}
          onClose={() => setShowCropEditor(false)}
        />
      )}
    </div>
  );
}

export default PropertyPanel;
