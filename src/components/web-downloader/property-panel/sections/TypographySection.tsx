/**
 * TypographySection - Font family, size, weight, line-height, etc.
 * Webflow/Figma style typography controls
 */

import React from 'react';
import {
  Type,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Bold,
  Italic,
  Underline,
  Strikethrough,
} from 'lucide-react';
import { PropertySection } from '../PropertySection';
import { NumberInput, ColorInput, SelectInput, SegmentedControl } from '../inputs';
import type { ElementStyles } from '../types';

interface TypographySectionProps {
  styles: ElementStyles;
  onStyleChange: (property: string, value: string) => void;
}

// Common web-safe fonts
const FONT_FAMILIES = [
  { value: 'inherit', label: 'Inherit' },
  { value: 'system-ui, -apple-system, sans-serif', label: 'System UI' },
  { value: 'Inter, sans-serif', label: 'Inter' },
  { value: 'Arial, sans-serif', label: 'Arial' },
  { value: 'Helvetica, sans-serif', label: 'Helvetica' },
  { value: '"Segoe UI", sans-serif', label: 'Segoe UI' },
  { value: 'Roboto, sans-serif', label: 'Roboto' },
  { value: '"Open Sans", sans-serif', label: 'Open Sans' },
  { value: 'Lato, sans-serif', label: 'Lato' },
  { value: 'Georgia, serif', label: 'Georgia' },
  { value: '"Times New Roman", serif', label: 'Times New Roman' },
  { value: '"Playfair Display", serif', label: 'Playfair' },
  { value: '"Courier New", monospace', label: 'Courier New' },
  { value: '"Fira Code", monospace', label: 'Fira Code' },
  { value: 'monospace', label: 'Monospace' },
];

// Font weights
const FONT_WEIGHTS = [
  { value: '100', label: 'Thin' },
  { value: '200', label: 'Extra Light' },
  { value: '300', label: 'Light' },
  { value: '400', label: 'Regular' },
  { value: '500', label: 'Medium' },
  { value: '600', label: 'Semi Bold' },
  { value: '700', label: 'Bold' },
  { value: '800', label: 'Extra Bold' },
  { value: '900', label: 'Black' },
];

export function TypographySection({ styles, onStyleChange }: TypographySectionProps) {
  // Determine current text decorations
  const textDecoration = styles.textDecoration || 'none';
  const hasUnderline = textDecoration.includes('underline');
  const hasLineThrough = textDecoration.includes('line-through');

  const toggleDecoration = (decoration: string) => {
    let current = textDecoration === 'none' ? '' : textDecoration;
    if (current.includes(decoration)) {
      current = current.replace(decoration, '').trim();
    } else {
      current = (current + ' ' + decoration).trim();
    }
    onStyleChange('textDecoration', current || 'none');
  };

  return (
    <PropertySection
      title="Typography"
      icon={<Type className="w-3.5 h-3.5" />}
      defaultOpen={true}
    >
      {/* Font Family */}
      <SelectInput
        label="Font Family"
        value={styles.fontFamily || 'inherit'}
        onChange={(v) => onStyleChange('fontFamily', v)}
        options={FONT_FAMILIES}
      />

      {/* Font Size & Weight */}
      <div className="grid grid-cols-2 gap-2 mt-2">
        <NumberInput
          label="Size"
          value={styles.fontSize || '16px'}
          onChange={(v) => onStyleChange('fontSize', v)}
          units={['px', 'em', 'rem', '%', 'vw']}
          min={1}
          max={200}
        />
        <SelectInput
          label="Weight"
          value={styles.fontWeight || '400'}
          onChange={(v) => onStyleChange('fontWeight', v)}
          options={FONT_WEIGHTS}
        />
      </div>

      {/* Line Height & Letter Spacing */}
      <div className="grid grid-cols-2 gap-2 mt-2">
        <NumberInput
          label="Line Height"
          value={styles.lineHeight || 'normal'}
          onChange={(v) => onStyleChange('lineHeight', v)}
          units={['px', 'em', '%', 'none']}
          step={0.1}
        />
        <NumberInput
          label="Letter Spacing"
          value={styles.letterSpacing || 'normal'}
          onChange={(v) => onStyleChange('letterSpacing', v)}
          units={['px', 'em', 'none']}
          step={0.1}
        />
      </div>

      {/* Text Color */}
      <ColorInput
        label="Color"
        value={styles.color || '#000000'}
        onChange={(v) => onStyleChange('color', v)}
        className="mt-2"
      />

      {/* Text Alignment */}
      <div className="mt-3">
        <label className="text-[10px] text-gray-500 uppercase tracking-wider block mb-1">
          Alignment
        </label>
        <div className="flex rounded overflow-hidden border border-border">
          {[
            { value: 'left', icon: <AlignLeft className="w-3.5 h-3.5" /> },
            { value: 'center', icon: <AlignCenter className="w-3.5 h-3.5" /> },
            { value: 'right', icon: <AlignRight className="w-3.5 h-3.5" /> },
            { value: 'justify', icon: <AlignJustify className="w-3.5 h-3.5" /> },
          ].map((align, index) => (
            <button
              key={align.value}
              onClick={() => onStyleChange('textAlign', align.value)}
              className={`flex-1 p-1.5 transition ${
                index > 0 ? 'border-l border-border' : ''
              } ${
                styles.textAlign === align.value
                  ? 'bg-blue-600 text-white'
                  : 'bg-card text-gray-400 hover:bg-gray-700 hover:text-white'
              }`}
            >
              {align.icon}
            </button>
          ))}
        </div>
      </div>

      {/* Font Style & Decoration */}
      <div className="mt-3">
        <label className="text-[10px] text-gray-500 uppercase tracking-wider block mb-1">
          Style
        </label>
        <div className="flex gap-1">
          <button
            onClick={() => onStyleChange('fontWeight', styles.fontWeight === '700' ? '400' : '700')}
            className={`flex-1 p-1.5 rounded transition ${
              styles.fontWeight === '700' || styles.fontWeight === 'bold'
                ? 'bg-blue-600 text-white'
                : 'bg-card text-gray-400 hover:bg-gray-700 hover:text-white'
            }`}
            title="Bold"
          >
            <Bold className="w-3.5 h-3.5 mx-auto" />
          </button>
          <button
            onClick={() => onStyleChange('fontStyle', styles.fontStyle === 'italic' ? 'normal' : 'italic')}
            className={`flex-1 p-1.5 rounded transition ${
              styles.fontStyle === 'italic'
                ? 'bg-blue-600 text-white'
                : 'bg-card text-gray-400 hover:bg-gray-700 hover:text-white'
            }`}
            title="Italic"
          >
            <Italic className="w-3.5 h-3.5 mx-auto" />
          </button>
          <button
            onClick={() => toggleDecoration('underline')}
            className={`flex-1 p-1.5 rounded transition ${
              hasUnderline
                ? 'bg-blue-600 text-white'
                : 'bg-card text-gray-400 hover:bg-gray-700 hover:text-white'
            }`}
            title="Underline"
          >
            <Underline className="w-3.5 h-3.5 mx-auto" />
          </button>
          <button
            onClick={() => toggleDecoration('line-through')}
            className={`flex-1 p-1.5 rounded transition ${
              hasLineThrough
                ? 'bg-blue-600 text-white'
                : 'bg-card text-gray-400 hover:bg-gray-700 hover:text-white'
            }`}
            title="Strikethrough"
          >
            <Strikethrough className="w-3.5 h-3.5 mx-auto" />
          </button>
        </div>
      </div>

      {/* Text Transform */}
      <SelectInput
        label="Transform"
        value={styles.textTransform || 'none'}
        onChange={(v) => onStyleChange('textTransform', v)}
        options={[
          { value: 'none', label: 'None' },
          { value: 'uppercase', label: 'UPPERCASE' },
          { value: 'lowercase', label: 'lowercase' },
          { value: 'capitalize', label: 'Capitalize' },
        ]}
        className="mt-2"
      />

      {/* White Space & Word Break */}
      <div className="grid grid-cols-2 gap-2 mt-2">
        <SelectInput
          label="White Space"
          value={styles.whiteSpace || 'normal'}
          onChange={(v) => onStyleChange('whiteSpace', v)}
          options={[
            { value: 'normal', label: 'Normal' },
            { value: 'nowrap', label: 'No Wrap' },
            { value: 'pre', label: 'Pre' },
            { value: 'pre-wrap', label: 'Pre Wrap' },
            { value: 'pre-line', label: 'Pre Line' },
          ]}
        />
        <SelectInput
          label="Word Break"
          value={styles.wordBreak || 'normal'}
          onChange={(v) => onStyleChange('wordBreak', v)}
          options={[
            { value: 'normal', label: 'Normal' },
            { value: 'break-all', label: 'Break All' },
            { value: 'break-word', label: 'Break Word' },
            { value: 'keep-all', label: 'Keep All' },
          ]}
        />
      </div>
    </PropertySection>
  );
}

export default TypographySection;
