/**
 * SizeSection - Width, Height, Min/Max, Overflow
 * Webflow/Figma style sizing controls
 */

import React from 'react';
import { Maximize2, Square, RectangleHorizontal, RectangleVertical } from 'lucide-react';
import { PropertySection } from '../PropertySection';
import { NumberInput, SelectInput, SegmentedControl } from '../inputs';
import type { ElementStyles } from '../types';

interface SizeSectionProps {
  styles: ElementStyles;
  onStyleChange: (property: string, value: string) => void;
}

export function SizeSection({ styles, onStyleChange }: SizeSectionProps) {
  return (
    <PropertySection
      title="Size"
      icon={<Maximize2 className="w-3.5 h-3.5" />}
      defaultOpen={true}
    >
      {/* Width & Height */}
      <div className="grid grid-cols-2 gap-2">
        <NumberInput
          label="Width"
          value={styles.width || 'auto'}
          onChange={(v) => onStyleChange('width', v)}
          units={['px', '%', 'em', 'rem', 'vw', 'auto', 'fit-content', 'max-content', 'min-content']}
        />
        <NumberInput
          label="Height"
          value={styles.height || 'auto'}
          onChange={(v) => onStyleChange('height', v)}
          units={['px', '%', 'em', 'rem', 'vh', 'auto', 'fit-content', 'max-content', 'min-content']}
        />
      </div>

      {/* Min Width & Height */}
      <div className="grid grid-cols-2 gap-2 mt-2">
        <NumberInput
          label="Min W"
          value={styles.minWidth || 'none'}
          onChange={(v) => onStyleChange('minWidth', v)}
          units={['px', '%', 'em', 'rem', 'vw', 'none']}
        />
        <NumberInput
          label="Min H"
          value={styles.minHeight || 'none'}
          onChange={(v) => onStyleChange('minHeight', v)}
          units={['px', '%', 'em', 'rem', 'vh', 'none']}
        />
      </div>

      {/* Max Width & Height */}
      <div className="grid grid-cols-2 gap-2 mt-2">
        <NumberInput
          label="Max W"
          value={styles.maxWidth || 'none'}
          onChange={(v) => onStyleChange('maxWidth', v)}
          units={['px', '%', 'em', 'rem', 'vw', 'none']}
        />
        <NumberInput
          label="Max H"
          value={styles.maxHeight || 'none'}
          onChange={(v) => onStyleChange('maxHeight', v)}
          units={['px', '%', 'em', 'rem', 'vh', 'none']}
        />
      </div>

      {/* Overflow */}
      <div className="mt-3">
        <label className="text-[10px] text-gray-500 uppercase tracking-wider block mb-1">
          Overflow
        </label>
        <div className="grid grid-cols-2 gap-2">
          <SelectInput
            label="X"
            value={styles.overflowX || styles.overflow || 'visible'}
            onChange={(v) => onStyleChange('overflowX', v)}
            options={[
              { value: 'visible', label: 'Visible' },
              { value: 'hidden', label: 'Hidden' },
              { value: 'scroll', label: 'Scroll' },
              { value: 'auto', label: 'Auto' },
            ]}
          />
          <SelectInput
            label="Y"
            value={styles.overflowY || styles.overflow || 'visible'}
            onChange={(v) => onStyleChange('overflowY', v)}
            options={[
              { value: 'visible', label: 'Visible' },
              { value: 'hidden', label: 'Hidden' },
              { value: 'scroll', label: 'Scroll' },
              { value: 'auto', label: 'Auto' },
            ]}
          />
        </div>
      </div>

      {/* Aspect Ratio - New CSS feature */}
      <div className="mt-3">
        <label className="text-[10px] text-gray-500 uppercase tracking-wider block mb-1">
          Aspect Ratio
        </label>
        <div className="flex gap-1">
          {[
            { value: 'auto', label: 'Auto' },
            { value: '1/1', label: '1:1' },
            { value: '16/9', label: '16:9' },
            { value: '4/3', label: '4:3' },
            { value: '3/2', label: '3:2' },
          ].map((ratio) => (
            <button
              key={ratio.value}
              onClick={() => onStyleChange('aspectRatio', ratio.value)}
              className={`flex-1 px-1 py-1 text-[10px] rounded transition ${
                styles.aspectRatio === ratio.value
                  ? 'bg-blue-600 text-white'
                  : 'bg-card text-gray-400 hover:bg-gray-700 hover:text-white'
              }`}
            >
              {ratio.label}
            </button>
          ))}
        </div>
      </div>

      {/* Object Fit (for images/videos) */}
      <SelectInput
        label="Object Fit"
        value={styles.objectFit || 'fill'}
        onChange={(v) => onStyleChange('objectFit', v)}
        options={[
          { value: 'fill', label: 'Fill' },
          { value: 'contain', label: 'Contain' },
          { value: 'cover', label: 'Cover' },
          { value: 'none', label: 'None' },
          { value: 'scale-down', label: 'Scale Down' },
        ]}
        className="mt-2"
      />
    </PropertySection>
  );
}

export default SizeSection;
