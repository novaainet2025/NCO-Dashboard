/**
 * SpacingSection - Margin & Padding with visual box model
 * Webflow/Figma style spacing editor
 */

import React, { useState } from 'react';
import { Box, Link, Unlink } from 'lucide-react';
import { PropertySection } from '../PropertySection';
import type { ElementStyles } from '../types';

interface SpacingSectionProps {
  styles: ElementStyles;
  onStyleChange: (property: string, value: string) => void;
}

export function SpacingSection({ styles, onStyleChange }: SpacingSectionProps) {
  const [marginLinked, setMarginLinked] = useState(false);
  const [paddingLinked, setPaddingLinked] = useState(false);

  // Parse spacing values
  const parseSpacing = (value: string | undefined) => {
    if (!value) return '0';
    const num = parseFloat(value);
    return isNaN(num) ? '0' : value;
  };

  // Handle linked margin change
  const handleMarginChange = (side: string, value: string) => {
    if (marginLinked) {
      onStyleChange('marginTop', value);
      onStyleChange('marginRight', value);
      onStyleChange('marginBottom', value);
      onStyleChange('marginLeft', value);
    } else {
      onStyleChange(side, value);
    }
  };

  // Handle linked padding change
  const handlePaddingChange = (side: string, value: string) => {
    if (paddingLinked) {
      onStyleChange('paddingTop', value);
      onStyleChange('paddingRight', value);
      onStyleChange('paddingBottom', value);
      onStyleChange('paddingLeft', value);
    } else {
      onStyleChange(side, value);
    }
  };

  return (
    <PropertySection
      title="Spacing"
      icon={<Box className="w-3.5 h-3.5" />}
      defaultOpen={true}
    >
      {/* Visual Box Model */}
      <div className="relative bg-card/50 rounded-lg p-2">
        {/* Margin layer (outer) */}
        <div className="relative border-2 border-dashed border-orange-500/30 rounded p-1">
          <div className="absolute -top-2.5 left-2 px-1 bg-background text-[9px] text-orange-400">
            MARGIN
          </div>

          {/* Margin inputs */}
          <div className="flex justify-center mb-1">
            <SpacingInput
              value={parseSpacing(styles.marginTop)}
              onChange={(v) => handleMarginChange('marginTop', v)}
              placeholder="0"
              className="text-orange-400"
            />
          </div>

          <div className="flex items-center justify-between">
            <SpacingInput
              value={parseSpacing(styles.marginLeft)}
              onChange={(v) => handleMarginChange('marginLeft', v)}
              placeholder="0"
              className="text-orange-400"
            />

            {/* Padding layer (inner) */}
            <div className="relative flex-1 mx-2 border-2 border-dashed border-green-500/30 rounded p-1">
              <div className="absolute -top-2.5 left-2 px-1 bg-background text-[9px] text-green-400">
                PADDING
              </div>

              {/* Padding inputs */}
              <div className="flex justify-center mb-1">
                <SpacingInput
                  value={parseSpacing(styles.paddingTop)}
                  onChange={(v) => handlePaddingChange('paddingTop', v)}
                  placeholder="0"
                  className="text-green-400"
                />
              </div>

              <div className="flex items-center justify-between">
                <SpacingInput
                  value={parseSpacing(styles.paddingLeft)}
                  onChange={(v) => handlePaddingChange('paddingLeft', v)}
                  placeholder="0"
                  className="text-green-400"
                />

                {/* Content box (center) */}
                <div className="flex-1 mx-1 py-3 bg-blue-500/20 border border-blue-500/30 rounded text-center">
                  <span className="text-[9px] text-blue-400">CONTENT</span>
                </div>

                <SpacingInput
                  value={parseSpacing(styles.paddingRight)}
                  onChange={(v) => handlePaddingChange('paddingRight', v)}
                  placeholder="0"
                  className="text-green-400"
                />
              </div>

              <div className="flex justify-center mt-1">
                <SpacingInput
                  value={parseSpacing(styles.paddingBottom)}
                  onChange={(v) => handlePaddingChange('paddingBottom', v)}
                  placeholder="0"
                  className="text-green-400"
                />
              </div>
            </div>

            <SpacingInput
              value={parseSpacing(styles.marginRight)}
              onChange={(v) => handleMarginChange('marginRight', v)}
              placeholder="0"
              className="text-orange-400"
            />
          </div>

          <div className="flex justify-center mt-1">
            <SpacingInput
              value={parseSpacing(styles.marginBottom)}
              onChange={(v) => handleMarginChange('marginBottom', v)}
              placeholder="0"
              className="text-orange-400"
            />
          </div>
        </div>
      </div>

      {/* Link toggles */}
      <div className="flex justify-between mt-2 px-1">
        <button
          onClick={() => setMarginLinked(!marginLinked)}
          className={`flex items-center gap-1 text-[10px] px-2 py-1 rounded transition ${
            marginLinked
              ? 'bg-orange-500/20 text-orange-400'
              : 'text-gray-500 hover:text-gray-400'
          }`}
        >
          {marginLinked ? <Link className="w-3 h-3" /> : <Unlink className="w-3 h-3" />}
          <span>Margin</span>
        </button>
        <button
          onClick={() => setPaddingLinked(!paddingLinked)}
          className={`flex items-center gap-1 text-[10px] px-2 py-1 rounded transition ${
            paddingLinked
              ? 'bg-green-500/20 text-green-400'
              : 'text-gray-500 hover:text-gray-400'
          }`}
        >
          {paddingLinked ? <Link className="w-3 h-3" /> : <Unlink className="w-3 h-3" />}
          <span>Padding</span>
        </button>
      </div>
    </PropertySection>
  );
}

// Mini input for spacing values
function SpacingInput({
  value,
  onChange,
  placeholder,
  className = '',
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}) {
  const [localValue, setLocalValue] = useState(value);

  const handleBlur = () => {
    // Add 'px' if no unit specified
    let finalValue = localValue;
    if (finalValue && !isNaN(parseFloat(finalValue)) && !finalValue.match(/[a-z%]/i)) {
      finalValue = finalValue + 'px';
    }
    onChange(finalValue);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleBlur();
      (e.target as HTMLInputElement).blur();
    }
    // Arrow keys to increment/decrement
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const num = parseFloat(localValue) || 0;
      const delta = e.key === 'ArrowUp' ? 1 : -1;
      const multiplier = e.shiftKey ? 10 : 1;
      const newValue = Math.max(0, num + delta * multiplier) + 'px';
      setLocalValue(newValue);
      onChange(newValue);
    }
  };

  React.useEffect(() => {
    setLocalValue(value);
  }, [value]);

  return (
    <input
      type="text"
      value={localValue.replace('px', '')}
      onChange={(e) => setLocalValue(e.target.value)}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      placeholder={placeholder}
      className={`w-8 px-1 py-0.5 bg-transparent border-b border-border text-[10px] text-center focus:outline-none focus:border-blue-500 ${className}`}
    />
  );
}

export default SpacingSection;
