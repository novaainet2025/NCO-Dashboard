/**
 * ColorInput - Color picker with hex/rgba input
 */

import React, { useState, useRef, useEffect } from 'react';
import { Pipette } from 'lucide-react';

interface ColorInputProps {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  allowTransparent?: boolean;
  className?: string;
}

// Common colors palette
const PRESET_COLORS = [
  '#000000', '#ffffff', '#f3f4f6', '#d1d5db', '#6b7280',
  '#ef4444', '#f97316', '#f59e0b', '#eab308', '#84cc16',
  '#22c55e', '#10b981', '#14b8a6', '#06b6d4', '#0ea5e9',
  '#3b82f6', '#6366f1', '#8b5cf6', '#a855f7', '#d946ef',
  '#ec4899', '#f43f5e', 'transparent',
];

export function ColorInput({
  value,
  onChange,
  label,
  allowTransparent = true,
  className = '',
}: ColorInputProps) {
  const [localValue, setLocalValue] = useState(value);
  const [showPicker, setShowPicker] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const pickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setLocalValue(value);
  }, [value]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setShowPicker(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleColorChange = (color: string) => {
    setLocalValue(color);
    onChange(color);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setLocalValue(e.target.value);
  };

  const handleBlur = () => {
    if (localValue !== value) {
      onChange(localValue);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      onChange(localValue);
      (e.target as HTMLInputElement).blur();
    }
  };

  // Parse color to display format
  const displayColor = localValue === 'transparent' ? 'transparent' : localValue || '#000000';
  const isTransparent = displayColor === 'transparent';

  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      {label && (
        <label className="text-[10px] text-gray-500 uppercase tracking-wider">
          {label}
        </label>
      )}
      <div className="relative">
        <div className="flex items-center gap-1">
          {/* Color swatch button */}
          <button
            onClick={() => setShowPicker(!showPicker)}
            className="relative w-7 h-7 rounded border border-border overflow-hidden flex-shrink-0 focus:outline-none focus:ring-1 focus:ring-blue-500"
            style={{ background: isTransparent ? 'transparent' : displayColor }}
          >
            {/* Checkerboard pattern for transparent */}
            <div
              className="absolute inset-0"
              style={{
                backgroundImage: 'linear-gradient(45deg, #808080 25%, transparent 25%), linear-gradient(-45deg, #808080 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #808080 75%), linear-gradient(-45deg, transparent 75%, #808080 75%)',
                backgroundSize: '8px 8px',
                backgroundPosition: '0 0, 0 4px, 4px -4px, -4px 0px',
                zIndex: 0,
              }}
            />
            {!isTransparent && (
              <div
                className="absolute inset-0 z-10"
                style={{ backgroundColor: displayColor }}
              />
            )}
          </button>

          {/* Text input */}
          <input
            ref={inputRef}
            type="text"
            value={localValue}
            onChange={handleInputChange}
            onBlur={handleBlur}
            onKeyDown={handleKeyDown}
            placeholder="#000000"
            className="flex-1 px-2 py-1 bg-card border border-border rounded text-xs text-white focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 font-mono"
          />

          {/* Native color picker */}
          <label className="p-1 hover:bg-gray-700 rounded cursor-pointer">
            <Pipette className="w-4 h-4 text-gray-400" />
            <input
              type="color"
              value={isTransparent ? '#000000' : displayColor}
              onChange={(e) => handleColorChange(e.target.value)}
              className="sr-only"
            />
          </label>
        </div>

        {/* Color picker dropdown */}
        {showPicker && (
          <div
            ref={pickerRef}
            className="absolute z-50 mt-1 p-2 bg-card border border-border rounded-lg shadow-xl"
          >
            {/* Preset colors grid */}
            <div className="grid grid-cols-8 gap-1 mb-2">
              {PRESET_COLORS.filter(c => allowTransparent || c !== 'transparent').map((color) => (
                <button
                  key={color}
                  onClick={() => {
                    handleColorChange(color);
                    setShowPicker(false);
                  }}
                  className={`relative w-5 h-5 rounded border border-border overflow-hidden focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                    localValue === color ? 'ring-2 ring-blue-500' : ''
                  }`}
                >
                  {color === 'transparent' ? (
                    <div
                      className="absolute inset-0"
                      style={{
                        backgroundImage: 'linear-gradient(45deg, #808080 25%, transparent 25%), linear-gradient(-45deg, #808080 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #808080 75%), linear-gradient(-45deg, transparent 75%, #808080 75%)',
                        backgroundSize: '6px 6px',
                        backgroundPosition: '0 0, 0 3px, 3px -3px, -3px 0px',
                      }}
                    />
                  ) : (
                    <div className="w-full h-full" style={{ backgroundColor: color }} />
                  )}
                </button>
              ))}
            </div>

            {/* Opacity slider */}
            <div className="flex items-center gap-2 pt-2 border-t border-border">
              <span className="text-[10px] text-gray-500 w-12">Opacity</span>
              <input
                type="range"
                min="0"
                max="100"
                defaultValue="100"
                className="flex-1 h-1 bg-gray-700 rounded appearance-none cursor-pointer"
              />
              <span className="text-[10px] text-gray-400 w-8 text-right">100%</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default ColorInput;
