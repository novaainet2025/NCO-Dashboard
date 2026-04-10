/**
 * TransformSection - CSS Transform controls
 * Translate, Rotate, Scale, Skew properties
 */

import React from 'react';
import { RotateCw, Move, Maximize2, FlipHorizontal } from 'lucide-react';
import { PropertySection } from '../PropertySection';
import { NumberInput } from '../inputs';
import type { ElementStyles } from '../types';

interface TransformSectionProps {
  styles: ElementStyles;
  onStyleChange: (property: string, value: string) => void;
}

export function TransformSection({ styles, onStyleChange }: TransformSectionProps) {
  // Parse current transform values
  const parseTransform = (transformStr: string) => {
    const result = {
      translateX: '0px',
      translateY: '0px',
      rotate: '0deg',
      scaleX: '1',
      scaleY: '1',
      skewX: '0deg',
      skewY: '0deg',
    };

    if (!transformStr || transformStr === 'none') return result;

    // Extract translate values
    const translateMatch = transformStr.match(/translate\(([-\d.]+)px,\s*([-\d.]+)px\)/);
    if (translateMatch) {
      result.translateX = `${translateMatch[1]}px`;
      result.translateY = `${translateMatch[2]}px`;
    }

    const translateXMatch = transformStr.match(/translateX\(([-\d.]+)px\)/);
    if (translateXMatch) result.translateX = `${translateXMatch[1]}px`;

    const translateYMatch = transformStr.match(/translateY\(([-\d.]+)px\)/);
    if (translateYMatch) result.translateY = `${translateYMatch[1]}px`;

    // Extract rotate
    const rotateMatch = transformStr.match(/rotate\(([-\d.]+)deg\)/);
    if (rotateMatch) result.rotate = `${rotateMatch[1]}deg`;

    // Extract scale values
    const scaleMatch = transformStr.match(/scale\(([-\d.]+),?\s*([-\d.]+)?\)/);
    if (scaleMatch) {
      result.scaleX = scaleMatch[1];
      result.scaleY = scaleMatch[2] || scaleMatch[1];
    }

    const scaleXMatch = transformStr.match(/scaleX\(([-\d.]+)\)/);
    if (scaleXMatch) result.scaleX = scaleXMatch[1];

    const scaleYMatch = transformStr.match(/scaleY\(([-\d.]+)\)/);
    if (scaleYMatch) result.scaleY = scaleYMatch[1];

    // Extract skew values
    const skewXMatch = transformStr.match(/skewX\(([-\d.]+)deg\)/);
    if (skewXMatch) result.skewX = `${skewXMatch[1]}deg`;

    const skewYMatch = transformStr.match(/skewY\(([-\d.]+)deg\)/);
    if (skewYMatch) result.skewY = `${skewYMatch[1]}deg`;

    return result;
  };

  const currentTransform = parseTransform(styles.transform || '');

  // Build transform string from individual values
  const buildTransformString = (updates: Partial<typeof currentTransform>) => {
    const values = { ...currentTransform, ...updates };
    const parts: string[] = [];

    const translateX = parseFloat(values.translateX);
    const translateY = parseFloat(values.translateY);
    if (translateX !== 0 || translateY !== 0) {
      parts.push(`translate(${translateX}px, ${translateY}px)`);
    }

    const rotate = parseFloat(values.rotate);
    if (rotate !== 0) {
      parts.push(`rotate(${rotate}deg)`);
    }

    const scaleX = parseFloat(values.scaleX);
    const scaleY = parseFloat(values.scaleY);
    if (scaleX !== 1 || scaleY !== 1) {
      if (scaleX === scaleY) {
        parts.push(`scale(${scaleX})`);
      } else {
        parts.push(`scale(${scaleX}, ${scaleY})`);
      }
    }

    const skewX = parseFloat(values.skewX);
    const skewY = parseFloat(values.skewY);
    if (skewX !== 0) parts.push(`skewX(${skewX}deg)`);
    if (skewY !== 0) parts.push(`skewY(${skewY}deg)`);

    return parts.length > 0 ? parts.join(' ') : 'none';
  };

  const handleTransformChange = (property: keyof typeof currentTransform, value: string) => {
    const newTransform = buildTransformString({ [property]: value });
    onStyleChange('transform', newTransform);
  };

  return (
    <PropertySection
      title="Transform"
      icon={<RotateCw className="w-3.5 h-3.5" />}
      defaultOpen={false}
    >
      {/* Translate */}
      <div className="p-2 bg-card/50 rounded-lg space-y-2">
        <div className="flex items-center gap-1.5 text-[10px] text-blue-400 font-medium">
          <Move className="w-3 h-3" />
          Translate
        </div>
        <div className="grid grid-cols-2 gap-2">
          <NumberInput
            label="X"
            value={currentTransform.translateX}
            onChange={(v) => handleTransformChange('translateX', v)}
            units={['px', '%', 'em', 'rem']}
          />
          <NumberInput
            label="Y"
            value={currentTransform.translateY}
            onChange={(v) => handleTransformChange('translateY', v)}
            units={['px', '%', 'em', 'rem']}
          />
        </div>
      </div>

      {/* Rotate */}
      <div className="mt-2 p-2 bg-card/50 rounded-lg">
        <div className="flex items-center gap-1.5 text-[10px] text-green-400 font-medium mb-2">
          <RotateCw className="w-3 h-3" />
          Rotate
        </div>
        <NumberInput
          label="Angle"
          value={currentTransform.rotate}
          onChange={(v) => handleTransformChange('rotate', v)}
          units={['deg', 'rad', 'turn']}
          min={-360}
          max={360}
        />
      </div>

      {/* Scale */}
      <div className="mt-2 p-2 bg-card/50 rounded-lg space-y-2">
        <div className="flex items-center gap-1.5 text-[10px] text-purple-400 font-medium">
          <Maximize2 className="w-3 h-3" />
          Scale
        </div>
        <div className="grid grid-cols-2 gap-2">
          <NumberInput
            label="X"
            value={currentTransform.scaleX}
            onChange={(v) => handleTransformChange('scaleX', v)}
            units={[]}
            step={0.1}
            min={0}
            max={10}
          />
          <NumberInput
            label="Y"
            value={currentTransform.scaleY}
            onChange={(v) => handleTransformChange('scaleY', v)}
            units={[]}
            step={0.1}
            min={0}
            max={10}
          />
        </div>
      </div>

      {/* Skew */}
      <div className="mt-2 p-2 bg-card/50 rounded-lg space-y-2">
        <div className="flex items-center gap-1.5 text-[10px] text-orange-400 font-medium">
          <FlipHorizontal className="w-3 h-3" />
          Skew
        </div>
        <div className="grid grid-cols-2 gap-2">
          <NumberInput
            label="X"
            value={currentTransform.skewX}
            onChange={(v) => handleTransformChange('skewX', v)}
            units={['deg']}
            min={-90}
            max={90}
          />
          <NumberInput
            label="Y"
            value={currentTransform.skewY}
            onChange={(v) => handleTransformChange('skewY', v)}
            units={['deg']}
            min={-90}
            max={90}
          />
        </div>
      </div>

      {/* Transform Origin */}
      <div className="mt-2">
        <label className="text-[10px] text-gray-500 uppercase tracking-wider mb-1 block">
          Transform Origin
        </label>
        <select
          value={styles.transformOrigin || 'center'}
          onChange={(e) => onStyleChange('transformOrigin', e.target.value)}
          className="w-full px-2 py-1.5 bg-card border border-border rounded text-xs text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
        >
          <option value="center">Center</option>
          <option value="top left">Top Left</option>
          <option value="top center">Top Center</option>
          <option value="top right">Top Right</option>
          <option value="center left">Center Left</option>
          <option value="center right">Center Right</option>
          <option value="bottom left">Bottom Left</option>
          <option value="bottom center">Bottom Center</option>
          <option value="bottom right">Bottom Right</option>
        </select>
      </div>
    </PropertySection>
  );
}

export default TransformSection;
