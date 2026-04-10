/**
 * LayoutSection - Display, Flexbox, Grid, Position controls
 * Webflow/Figma style layout property editor
 */

import React from 'react';
import {
  LayoutGrid,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Rows3,
  Columns3,
  Move,
  Layers,
} from 'lucide-react';
import { PropertySection } from '../PropertySection';
import { SelectInput, SegmentedControl } from '../inputs';
import { NumberInput } from '../inputs';
import type { ElementStyles } from '../types';

interface LayoutSectionProps {
  styles: ElementStyles;
  onStyleChange: (property: string, value: string) => void;
}

export function LayoutSection({ styles, onStyleChange }: LayoutSectionProps) {
  const display = styles.display || 'block';
  const position = styles.position || 'static';

  return (
    <PropertySection
      title="Layout"
      icon={<LayoutGrid className="w-3.5 h-3.5" />}
      defaultOpen={true}
    >
      {/* Display */}
      <SegmentedControl
        label="Display"
        value={display}
        onChange={(v) => onStyleChange('display', v)}
        options={[
          { value: 'block', label: 'Block', title: 'Block' },
          { value: 'flex', label: 'Flex', title: 'Flexbox' },
          { value: 'grid', label: 'Grid', title: 'CSS Grid' },
          { value: 'inline', label: 'Inline', title: 'Inline' },
          { value: 'none', label: 'None', title: 'Hidden' },
        ]}
      />

      {/* Flexbox Properties */}
      {display === 'flex' && (
        <div className="mt-3 p-2 bg-card/50 rounded-lg space-y-3">
          <div className="text-[10px] text-blue-400 font-medium mb-2">Flexbox</div>

          {/* Direction */}
          <SegmentedControl
            label="Direction"
            value={styles.flexDirection || 'row'}
            onChange={(v) => onStyleChange('flexDirection', v)}
            options={[
              { value: 'row', label: <ArrowRight className="w-3 h-3" />, title: 'Row' },
              { value: 'row-reverse', label: <ArrowLeft className="w-3 h-3" />, title: 'Row Reverse' },
              { value: 'column', label: <ArrowDown className="w-3 h-3" />, title: 'Column' },
              { value: 'column-reverse', label: <ArrowUp className="w-3 h-3" />, title: 'Column Reverse' },
            ]}
          />

          {/* Justify Content */}
          <SelectInput
            label="Justify Content"
            value={styles.justifyContent || 'flex-start'}
            onChange={(v) => onStyleChange('justifyContent', v)}
            options={[
              { value: 'flex-start', label: 'Start' },
              { value: 'center', label: 'Center' },
              { value: 'flex-end', label: 'End' },
              { value: 'space-between', label: 'Space Between' },
              { value: 'space-around', label: 'Space Around' },
              { value: 'space-evenly', label: 'Space Evenly' },
            ]}
          />

          {/* Align Items */}
          <SelectInput
            label="Align Items"
            value={styles.alignItems || 'stretch'}
            onChange={(v) => onStyleChange('alignItems', v)}
            options={[
              { value: 'stretch', label: 'Stretch' },
              { value: 'flex-start', label: 'Start' },
              { value: 'center', label: 'Center' },
              { value: 'flex-end', label: 'End' },
              { value: 'baseline', label: 'Baseline' },
            ]}
          />

          {/* Flex Wrap */}
          <SegmentedControl
            label="Wrap"
            value={styles.flexWrap || 'nowrap'}
            onChange={(v) => onStyleChange('flexWrap', v)}
            options={[
              { value: 'nowrap', label: 'No Wrap' },
              { value: 'wrap', label: 'Wrap' },
              { value: 'wrap-reverse', label: 'Reverse' },
            ]}
          />

          {/* Gap */}
          <NumberInput
            label="Gap"
            value={styles.gap || '0px'}
            onChange={(v) => onStyleChange('gap', v)}
          />
        </div>
      )}

      {/* Grid Properties */}
      {display === 'grid' && (
        <div className="mt-3 p-2 bg-card/50 rounded-lg space-y-3">
          <div className="text-[10px] text-green-400 font-medium mb-2">CSS Grid</div>

          {/* Grid Template Columns */}
          <div className="flex flex-col gap-1">
            <label className="text-[10px] text-gray-500 uppercase tracking-wider">
              Columns
            </label>
            <input
              type="text"
              value={styles.gridTemplateColumns || ''}
              onChange={(e) => onStyleChange('gridTemplateColumns', e.target.value)}
              placeholder="1fr 1fr 1fr"
              className="w-full px-2 py-1 bg-card border border-border rounded text-xs text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          {/* Grid Template Rows */}
          <div className="flex flex-col gap-1">
            <label className="text-[10px] text-gray-500 uppercase tracking-wider">
              Rows
            </label>
            <input
              type="text"
              value={styles.gridTemplateRows || ''}
              onChange={(e) => onStyleChange('gridTemplateRows', e.target.value)}
              placeholder="auto"
              className="w-full px-2 py-1 bg-card border border-border rounded text-xs text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          {/* Gap */}
          <NumberInput
            label="Gap"
            value={styles.gap || '0px'}
            onChange={(v) => onStyleChange('gap', v)}
          />
        </div>
      )}

      {/* Position */}
      <div className="mt-3">
        <SelectInput
          label="Position"
          value={position}
          onChange={(v) => onStyleChange('position', v)}
          options={[
            { value: 'static', label: 'Static' },
            { value: 'relative', label: 'Relative' },
            { value: 'absolute', label: 'Absolute' },
            { value: 'fixed', label: 'Fixed' },
            { value: 'sticky', label: 'Sticky' },
          ]}
        />
      </div>

      {/* Position Offsets */}
      {position !== 'static' && (
        <div className="mt-2 grid grid-cols-2 gap-2">
          <NumberInput
            label="Top"
            value={styles.top || 'auto'}
            onChange={(v) => onStyleChange('top', v)}
            units={['px', '%', 'em', 'rem', 'auto']}
          />
          <NumberInput
            label="Right"
            value={styles.right || 'auto'}
            onChange={(v) => onStyleChange('right', v)}
            units={['px', '%', 'em', 'rem', 'auto']}
          />
          <NumberInput
            label="Bottom"
            value={styles.bottom || 'auto'}
            onChange={(v) => onStyleChange('bottom', v)}
            units={['px', '%', 'em', 'rem', 'auto']}
          />
          <NumberInput
            label="Left"
            value={styles.left || 'auto'}
            onChange={(v) => onStyleChange('left', v)}
            units={['px', '%', 'em', 'rem', 'auto']}
          />
        </div>
      )}

      {/* Z-Index */}
      {position !== 'static' && (
        <NumberInput
          label="Z-Index"
          value={styles.zIndex || 'auto'}
          onChange={(v) => onStyleChange('zIndex', v)}
          units={['auto']}
          className="mt-2"
        />
      )}
    </PropertySection>
  );
}

export default LayoutSection;
