/**
 * EffectsSection - Shadow, Opacity, Transform, Filter, Transition
 * Webflow/Figma style effects controls
 */

import React, { useState } from 'react';
import {
  Sparkles,
  Sun,
  Move,
  RotateCw,
  Maximize2,
  Sliders,
  Plus,
  Trash2,
  Eye,
} from 'lucide-react';
import { PropertySection } from '../PropertySection';
import { NumberInput, ColorInput, SelectInput } from '../inputs';
import type { ElementStyles } from '../types';

interface EffectsSectionProps {
  styles: ElementStyles;
  onStyleChange: (property: string, value: string) => void;
}

interface ShadowConfig {
  x: number;
  y: number;
  blur: number;
  spread: number;
  color: string;
  inset: boolean;
}

export function EffectsSection({ styles, onStyleChange }: EffectsSectionProps) {
  // Parse existing box shadow
  const parseShadow = (shadowStr: string | undefined): ShadowConfig => {
    if (!shadowStr || shadowStr === 'none') {
      return { x: 0, y: 4, blur: 6, spread: -1, color: 'rgba(0,0,0,0.1)', inset: false };
    }
    // Basic parsing
    const inset = shadowStr.includes('inset');
    const values = shadowStr.replace('inset', '').trim().split(/\s+/);
    return {
      x: parseFloat(values[0]) || 0,
      y: parseFloat(values[1]) || 4,
      blur: parseFloat(values[2]) || 6,
      spread: parseFloat(values[3]) || 0,
      color: values[4] || 'rgba(0,0,0,0.1)',
      inset,
    };
  };

  const [shadow, setShadow] = useState<ShadowConfig>(() => parseShadow(styles.boxShadow));
  const [showShadow, setShowShadow] = useState(styles.boxShadow && styles.boxShadow !== 'none');

  // Update shadow CSS
  const updateShadow = (config: ShadowConfig) => {
    setShadow(config);
    const shadowStr = `${config.inset ? 'inset ' : ''}${config.x}px ${config.y}px ${config.blur}px ${config.spread}px ${config.color}`;
    onStyleChange('boxShadow', shadowStr);
  };

  // Filter values
  const [filterBlur, setFilterBlur] = useState(0);
  const [filterBrightness, setFilterBrightness] = useState(100);
  const [filterContrast, setFilterContrast] = useState(100);
  const [filterSaturate, setFilterSaturate] = useState(100);
  const [filterGrayscale, setFilterGrayscale] = useState(0);

  const updateFilter = () => {
    const filters: string[] = [];
    if (filterBlur > 0) filters.push(`blur(${filterBlur}px)`);
    if (filterBrightness !== 100) filters.push(`brightness(${filterBrightness}%)`);
    if (filterContrast !== 100) filters.push(`contrast(${filterContrast}%)`);
    if (filterSaturate !== 100) filters.push(`saturate(${filterSaturate}%)`);
    if (filterGrayscale > 0) filters.push(`grayscale(${filterGrayscale}%)`);
    onStyleChange('filter', filters.length > 0 ? filters.join(' ') : 'none');
  };

  // Transform values
  const [translateX, setTranslateX] = useState('0');
  const [translateY, setTranslateY] = useState('0');
  const [rotate, setRotate] = useState('0');
  const [scaleX, setScaleX] = useState('1');
  const [scaleY, setScaleY] = useState('1');

  const updateTransform = () => {
    const transforms: string[] = [];
    if (translateX !== '0' || translateY !== '0') {
      transforms.push(`translate(${translateX}px, ${translateY}px)`);
    }
    if (rotate !== '0') transforms.push(`rotate(${rotate}deg)`);
    if (scaleX !== '1' || scaleY !== '1') {
      transforms.push(`scale(${scaleX}, ${scaleY})`);
    }
    onStyleChange('transform', transforms.length > 0 ? transforms.join(' ') : 'none');
  };

  return (
    <PropertySection
      title="Effects"
      icon={<Sparkles className="w-3.5 h-3.5" />}
      defaultOpen={false}
    >
      {/* Opacity */}
      <div className="space-y-2">
        <label className="text-[10px] text-gray-500 uppercase tracking-wider flex items-center gap-1">
          <Eye className="w-3 h-3" />
          Opacity
        </label>
        <div className="flex items-center gap-2">
          <input
            type="range"
            min="0"
            max="100"
            value={parseFloat(styles.opacity || '1') * 100}
            onChange={(e) => onStyleChange('opacity', (parseFloat(e.target.value) / 100).toString())}
            className="flex-1 h-1 bg-gray-700 rounded appearance-none cursor-pointer"
          />
          <span className="text-xs text-gray-400 w-10 text-right">
            {Math.round(parseFloat(styles.opacity || '1') * 100)}%
          </span>
        </div>
      </div>

      {/* Box Shadow */}
      <div className="mt-4 pt-3 border-t border-border/50">
        <div className="flex items-center justify-between mb-2">
          <label className="text-[10px] text-gray-500 uppercase tracking-wider">
            Box Shadow
          </label>
          <button
            onClick={() => {
              setShowShadow(!showShadow);
              if (!showShadow) {
                updateShadow(shadow);
              } else {
                onStyleChange('boxShadow', 'none');
              }
            }}
            className={`p-1 rounded transition ${
              showShadow ? 'bg-blue-600 text-white' : 'bg-card text-gray-400'
            }`}
          >
            <Plus className={`w-3 h-3 ${showShadow ? 'rotate-45' : ''}`} />
          </button>
        </div>

        {showShadow && (
          <div className="space-y-2 p-2 bg-card/50 rounded-lg">
            {/* Shadow Preview */}
            <div className="flex justify-center py-3">
              <div
                className="w-16 h-16 bg-gray-600 rounded"
                style={{
                  boxShadow: `${shadow.inset ? 'inset ' : ''}${shadow.x}px ${shadow.y}px ${shadow.blur}px ${shadow.spread}px ${shadow.color}`,
                }}
              />
            </div>

            {/* X & Y Offset */}
            <div className="grid grid-cols-2 gap-2">
              <div className="flex flex-col gap-1">
                <label className="text-[10px] text-gray-500">X</label>
                <input
                  type="range"
                  min="-50"
                  max="50"
                  value={shadow.x}
                  onChange={(e) => updateShadow({ ...shadow, x: parseInt(e.target.value) })}
                  className="w-full h-1 bg-gray-700 rounded appearance-none cursor-pointer"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[10px] text-gray-500">Y</label>
                <input
                  type="range"
                  min="-50"
                  max="50"
                  value={shadow.y}
                  onChange={(e) => updateShadow({ ...shadow, y: parseInt(e.target.value) })}
                  className="w-full h-1 bg-gray-700 rounded appearance-none cursor-pointer"
                />
              </div>
            </div>

            {/* Blur & Spread */}
            <div className="grid grid-cols-2 gap-2">
              <div className="flex flex-col gap-1">
                <label className="text-[10px] text-gray-500">Blur</label>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={shadow.blur}
                  onChange={(e) => updateShadow({ ...shadow, blur: parseInt(e.target.value) })}
                  className="w-full h-1 bg-gray-700 rounded appearance-none cursor-pointer"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[10px] text-gray-500">Spread</label>
                <input
                  type="range"
                  min="-50"
                  max="50"
                  value={shadow.spread}
                  onChange={(e) => updateShadow({ ...shadow, spread: parseInt(e.target.value) })}
                  className="w-full h-1 bg-gray-700 rounded appearance-none cursor-pointer"
                />
              </div>
            </div>

            {/* Color & Inset */}
            <div className="flex items-end gap-2">
              <ColorInput
                label="Color"
                value={shadow.color}
                onChange={(v) => updateShadow({ ...shadow, color: v })}
                className="flex-1"
              />
              <button
                onClick={() => updateShadow({ ...shadow, inset: !shadow.inset })}
                className={`px-2 py-1 text-[10px] rounded transition ${
                  shadow.inset
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-700 text-gray-400 hover:bg-gray-600'
                }`}
              >
                Inset
              </button>
            </div>

            {/* Presets */}
            <div className="flex gap-1 mt-2">
              {[
                { name: 'sm', x: 0, y: 1, blur: 2, spread: 0, color: 'rgba(0,0,0,0.05)' },
                { name: 'md', x: 0, y: 4, blur: 6, spread: -1, color: 'rgba(0,0,0,0.1)' },
                { name: 'lg', x: 0, y: 10, blur: 15, spread: -3, color: 'rgba(0,0,0,0.1)' },
                { name: 'xl', x: 0, y: 20, blur: 25, spread: -5, color: 'rgba(0,0,0,0.1)' },
                { name: '2xl', x: 0, y: 25, blur: 50, spread: -12, color: 'rgba(0,0,0,0.25)' },
              ].map((preset) => (
                <button
                  key={preset.name}
                  onClick={() => updateShadow({ ...preset, inset: false })}
                  className="flex-1 px-1 py-1 text-[10px] bg-gray-700 text-gray-400 hover:bg-gray-600 hover:text-white rounded"
                >
                  {preset.name}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="mt-4 pt-3 border-t border-border/50">
        <label className="text-[10px] text-gray-500 uppercase tracking-wider block mb-2">
          <Sliders className="w-3 h-3 inline mr-1" />
          Filters
        </label>
        <div className="space-y-2 p-2 bg-card/50 rounded-lg">
          {/* Blur */}
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-gray-500 w-16">Blur</span>
            <input
              type="range"
              min="0"
              max="20"
              value={filterBlur}
              onChange={(e) => {
                setFilterBlur(parseInt(e.target.value));
                updateFilter();
              }}
              className="flex-1 h-1 bg-gray-700 rounded appearance-none cursor-pointer"
            />
            <span className="text-[10px] text-gray-400 w-8 text-right">{filterBlur}px</span>
          </div>

          {/* Brightness */}
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-gray-500 w-16">Bright</span>
            <input
              type="range"
              min="0"
              max="200"
              value={filterBrightness}
              onChange={(e) => {
                setFilterBrightness(parseInt(e.target.value));
                updateFilter();
              }}
              className="flex-1 h-1 bg-gray-700 rounded appearance-none cursor-pointer"
            />
            <span className="text-[10px] text-gray-400 w-8 text-right">{filterBrightness}%</span>
          </div>

          {/* Contrast */}
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-gray-500 w-16">Contrast</span>
            <input
              type="range"
              min="0"
              max="200"
              value={filterContrast}
              onChange={(e) => {
                setFilterContrast(parseInt(e.target.value));
                updateFilter();
              }}
              className="flex-1 h-1 bg-gray-700 rounded appearance-none cursor-pointer"
            />
            <span className="text-[10px] text-gray-400 w-8 text-right">{filterContrast}%</span>
          </div>

          {/* Saturate */}
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-gray-500 w-16">Saturate</span>
            <input
              type="range"
              min="0"
              max="200"
              value={filterSaturate}
              onChange={(e) => {
                setFilterSaturate(parseInt(e.target.value));
                updateFilter();
              }}
              className="flex-1 h-1 bg-gray-700 rounded appearance-none cursor-pointer"
            />
            <span className="text-[10px] text-gray-400 w-8 text-right">{filterSaturate}%</span>
          </div>

          {/* Grayscale */}
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-gray-500 w-16">Gray</span>
            <input
              type="range"
              min="0"
              max="100"
              value={filterGrayscale}
              onChange={(e) => {
                setFilterGrayscale(parseInt(e.target.value));
                updateFilter();
              }}
              className="flex-1 h-1 bg-gray-700 rounded appearance-none cursor-pointer"
            />
            <span className="text-[10px] text-gray-400 w-8 text-right">{filterGrayscale}%</span>
          </div>
        </div>
      </div>

      {/* Transform */}
      <div className="mt-4 pt-3 border-t border-border/50">
        <label className="text-[10px] text-gray-500 uppercase tracking-wider block mb-2">
          <Move className="w-3 h-3 inline mr-1" />
          Transform
        </label>
        <div className="space-y-2 p-2 bg-card/50 rounded-lg">
          {/* Translate */}
          <div className="grid grid-cols-2 gap-2">
            <div className="flex flex-col gap-1">
              <label className="text-[10px] text-gray-500">Move X</label>
              <input
                type="number"
                value={translateX}
                onChange={(e) => {
                  setTranslateX(e.target.value);
                  updateTransform();
                }}
                className="w-full px-2 py-1 bg-card border border-border rounded text-xs text-white"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[10px] text-gray-500">Move Y</label>
              <input
                type="number"
                value={translateY}
                onChange={(e) => {
                  setTranslateY(e.target.value);
                  updateTransform();
                }}
                className="w-full px-2 py-1 bg-card border border-border rounded text-xs text-white"
              />
            </div>
          </div>

          {/* Rotate */}
          <div className="flex items-center gap-2">
            <RotateCw className="w-3 h-3 text-gray-500" />
            <input
              type="range"
              min="-180"
              max="180"
              value={rotate}
              onChange={(e) => {
                setRotate(e.target.value);
                updateTransform();
              }}
              className="flex-1 h-1 bg-gray-700 rounded appearance-none cursor-pointer"
            />
            <span className="text-[10px] text-gray-400 w-10 text-right">{rotate}°</span>
          </div>

          {/* Scale */}
          <div className="grid grid-cols-2 gap-2">
            <div className="flex flex-col gap-1">
              <label className="text-[10px] text-gray-500">Scale X</label>
              <input
                type="number"
                step="0.1"
                value={scaleX}
                onChange={(e) => {
                  setScaleX(e.target.value);
                  updateTransform();
                }}
                className="w-full px-2 py-1 bg-card border border-border rounded text-xs text-white"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[10px] text-gray-500">Scale Y</label>
              <input
                type="number"
                step="0.1"
                value={scaleY}
                onChange={(e) => {
                  setScaleY(e.target.value);
                  updateTransform();
                }}
                className="w-full px-2 py-1 bg-card border border-border rounded text-xs text-white"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Transition */}
      <div className="mt-4 pt-3 border-t border-border/50">
        <label className="text-[10px] text-gray-500 uppercase tracking-wider block mb-2">
          Transition
        </label>
        <div className="grid grid-cols-2 gap-2">
          <SelectInput
            label="Property"
            value="all"
            onChange={(v) => {
              const duration = styles.transitionDuration || '0.3s';
              const timing = styles.transitionTimingFunction || 'ease';
              onStyleChange('transition', `${v} ${duration} ${timing}`);
            }}
            options={[
              { value: 'all', label: 'All' },
              { value: 'opacity', label: 'Opacity' },
              { value: 'transform', label: 'Transform' },
              { value: 'background', label: 'Background' },
              { value: 'color', label: 'Color' },
              { value: 'none', label: 'None' },
            ]}
          />
          <NumberInput
            label="Duration"
            value={styles.transitionDuration || '0.3s'}
            onChange={(v) => onStyleChange('transitionDuration', v)}
            units={['s', 'ms']}
            step={0.1}
          />
        </div>
        <SelectInput
          label="Easing"
          value={styles.transitionTimingFunction || 'ease'}
          onChange={(v) => onStyleChange('transitionTimingFunction', v)}
          options={[
            { value: 'ease', label: 'Ease' },
            { value: 'ease-in', label: 'Ease In' },
            { value: 'ease-out', label: 'Ease Out' },
            { value: 'ease-in-out', label: 'Ease In Out' },
            { value: 'linear', label: 'Linear' },
            { value: 'cubic-bezier(0.4, 0, 0.2, 1)', label: 'Smooth' },
          ]}
          className="mt-2"
        />
      </div>

      {/* Cursor */}
      <SelectInput
        label="Cursor"
        value={styles.cursor || 'auto'}
        onChange={(v) => onStyleChange('cursor', v)}
        options={[
          { value: 'auto', label: 'Auto' },
          { value: 'default', label: 'Default' },
          { value: 'pointer', label: 'Pointer' },
          { value: 'text', label: 'Text' },
          { value: 'move', label: 'Move' },
          { value: 'grab', label: 'Grab' },
          { value: 'not-allowed', label: 'Not Allowed' },
          { value: 'wait', label: 'Wait' },
          { value: 'crosshair', label: 'Crosshair' },
          { value: 'zoom-in', label: 'Zoom In' },
          { value: 'zoom-out', label: 'Zoom Out' },
        ]}
        className="mt-4"
      />
    </PropertySection>
  );
}

export default EffectsSection;
