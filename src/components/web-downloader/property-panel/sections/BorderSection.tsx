/**
 * BorderSection - Border width, style, color, radius
 * Webflow/Figma style border controls
 */

import React, { useState } from 'react';
import { Square, Circle, Link, Unlink } from 'lucide-react';
import { PropertySection } from '../PropertySection';
import { NumberInput, ColorInput, SelectInput } from '../inputs';
import type { ElementStyles } from '../types';

interface BorderSectionProps {
  styles: ElementStyles;
  onStyleChange: (property: string, value: string) => void;
}

export function BorderSection({ styles, onStyleChange }: BorderSectionProps) {
  const [radiusLinked, setRadiusLinked] = useState(true);
  const [borderLinked, setBorderLinked] = useState(true);

  // Handle linked border width change
  const handleBorderWidthChange = (side: string, value: string) => {
    if (borderLinked) {
      onStyleChange('borderTopWidth', value);
      onStyleChange('borderRightWidth', value);
      onStyleChange('borderBottomWidth', value);
      onStyleChange('borderLeftWidth', value);
    } else {
      onStyleChange(side, value);
    }
  };

  // Handle linked radius change
  const handleRadiusChange = (corner: string, value: string) => {
    if (radiusLinked) {
      onStyleChange('borderTopLeftRadius', value);
      onStyleChange('borderTopRightRadius', value);
      onStyleChange('borderBottomRightRadius', value);
      onStyleChange('borderBottomLeftRadius', value);
    } else {
      onStyleChange(corner, value);
    }
  };

  const parseBorderWidth = (value: string | undefined) => {
    if (!value) return '0px';
    return value;
  };

  const parseRadius = (value: string | undefined) => {
    if (!value) return '0px';
    return value;
  };

  return (
    <PropertySection
      title="Border"
      icon={<Square className="w-3.5 h-3.5" />}
      defaultOpen={false}
    >
      {/* Border Width */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-[10px] text-gray-500 uppercase tracking-wider">
            Width
          </label>
          <button
            onClick={() => setBorderLinked(!borderLinked)}
            className={`p-1 rounded transition ${
              borderLinked ? 'text-blue-400' : 'text-gray-500 hover:text-gray-400'
            }`}
          >
            {borderLinked ? <Link className="w-3 h-3" /> : <Unlink className="w-3 h-3" />}
          </button>
        </div>

        {borderLinked ? (
          <NumberInput
            value={parseBorderWidth(styles.borderTopWidth || styles.borderWidth)}
            onChange={(v) => handleBorderWidthChange('borderWidth', v)}
            units={['px', 'em', 'rem']}
            min={0}
          />
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <NumberInput
              label="Top"
              value={parseBorderWidth(styles.borderTopWidth)}
              onChange={(v) => onStyleChange('borderTopWidth', v)}
              units={['px', 'em']}
              min={0}
            />
            <NumberInput
              label="Right"
              value={parseBorderWidth(styles.borderRightWidth)}
              onChange={(v) => onStyleChange('borderRightWidth', v)}
              units={['px', 'em']}
              min={0}
            />
            <NumberInput
              label="Bottom"
              value={parseBorderWidth(styles.borderBottomWidth)}
              onChange={(v) => onStyleChange('borderBottomWidth', v)}
              units={['px', 'em']}
              min={0}
            />
            <NumberInput
              label="Left"
              value={parseBorderWidth(styles.borderLeftWidth)}
              onChange={(v) => onStyleChange('borderLeftWidth', v)}
              units={['px', 'em']}
              min={0}
            />
          </div>
        )}
      </div>

      {/* Border Style */}
      <SelectInput
        label="Style"
        value={styles.borderStyle || 'solid'}
        onChange={(v) => onStyleChange('borderStyle', v)}
        options={[
          { value: 'none', label: 'None' },
          { value: 'solid', label: 'Solid' },
          { value: 'dashed', label: 'Dashed' },
          { value: 'dotted', label: 'Dotted' },
          { value: 'double', label: 'Double' },
          { value: 'groove', label: 'Groove' },
          { value: 'ridge', label: 'Ridge' },
          { value: 'inset', label: 'Inset' },
          { value: 'outset', label: 'Outset' },
        ]}
        className="mt-3"
      />

      {/* Border Color */}
      <ColorInput
        label="Color"
        value={styles.borderColor || '#000000'}
        onChange={(v) => onStyleChange('borderColor', v)}
        className="mt-2"
      />

      {/* Border Radius */}
      <div className="mt-4 space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-[10px] text-gray-500 uppercase tracking-wider">
            Radius
          </label>
          <button
            onClick={() => setRadiusLinked(!radiusLinked)}
            className={`p-1 rounded transition ${
              radiusLinked ? 'text-blue-400' : 'text-gray-500 hover:text-gray-400'
            }`}
          >
            {radiusLinked ? <Link className="w-3 h-3" /> : <Unlink className="w-3 h-3" />}
          </button>
        </div>

        {radiusLinked ? (
          <NumberInput
            value={parseRadius(styles.borderTopLeftRadius || styles.borderRadius)}
            onChange={(v) => handleRadiusChange('borderRadius', v)}
            units={['px', '%', 'em', 'rem']}
            min={0}
          />
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <NumberInput
              label="Top Left"
              value={parseRadius(styles.borderTopLeftRadius)}
              onChange={(v) => onStyleChange('borderTopLeftRadius', v)}
              units={['px', '%']}
              min={0}
            />
            <NumberInput
              label="Top Right"
              value={parseRadius(styles.borderTopRightRadius)}
              onChange={(v) => onStyleChange('borderTopRightRadius', v)}
              units={['px', '%']}
              min={0}
            />
            <NumberInput
              label="Bottom Left"
              value={parseRadius(styles.borderBottomLeftRadius)}
              onChange={(v) => onStyleChange('borderBottomLeftRadius', v)}
              units={['px', '%']}
              min={0}
            />
            <NumberInput
              label="Bottom Right"
              value={parseRadius(styles.borderBottomRightRadius)}
              onChange={(v) => onStyleChange('borderBottomRightRadius', v)}
              units={['px', '%']}
              min={0}
            />
          </div>
        )}

        {/* Quick Radius Presets */}
        <div className="flex gap-1 mt-2">
          {[
            { value: '0px', label: '0' },
            { value: '4px', label: '4' },
            { value: '8px', label: '8' },
            { value: '12px', label: '12' },
            { value: '16px', label: '16' },
            { value: '50%', label: '●' },
          ].map((preset) => (
            <button
              key={preset.value}
              onClick={() => handleRadiusChange('borderRadius', preset.value)}
              className="flex-1 px-1 py-1 text-[10px] bg-card text-gray-400 hover:bg-gray-700 hover:text-white rounded transition"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Outline (separate from border) */}
      <div className="mt-4 pt-3 border-t border-border/50">
        <label className="text-[10px] text-gray-500 uppercase tracking-wider block mb-2">
          Outline
        </label>
        <div className="grid grid-cols-2 gap-2">
          <NumberInput
            label="Width"
            value={styles.outlineWidth || '0px'}
            onChange={(v) => onStyleChange('outlineWidth', v)}
            units={['px']}
            min={0}
          />
          <NumberInput
            label="Offset"
            value={styles.outlineOffset || '0px'}
            onChange={(v) => onStyleChange('outlineOffset', v)}
            units={['px']}
          />
        </div>
        <ColorInput
          label="Color"
          value={styles.outlineColor || '#000000'}
          onChange={(v) => onStyleChange('outlineColor', v)}
          className="mt-2"
        />
      </div>
    </PropertySection>
  );
}

export default BorderSection;
