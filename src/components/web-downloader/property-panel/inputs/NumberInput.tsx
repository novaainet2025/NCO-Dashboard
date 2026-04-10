/**
 * NumberInput - Number input with unit selector and drag-to-change
 */

import React, { useState, useRef, useCallback, useEffect } from 'react';

interface NumberInputProps {
  value: string;
  onChange: (value: string) => void;
  units?: string[];
  min?: number;
  max?: number;
  step?: number;
  label?: string;
  placeholder?: string;
  className?: string;
}

export function NumberInput({
  value,
  onChange,
  units = ['px', '%', 'em', 'rem', 'vw', 'vh', 'auto'],
  min,
  max,
  step = 1,
  label,
  placeholder = '0',
  className = '',
}: NumberInputProps) {
  const [localValue, setLocalValue] = useState(value);
  const [isDragging, setIsDragging] = useState(false);
  const dragStartY = useRef(0);
  const dragStartValue = useRef(0);

  // Parse value and unit
  const parseValue = useCallback((val: string) => {
    if (val === 'auto' || val === 'none' || val === 'inherit') {
      return { num: '', unit: val };
    }
    const match = val.match(/^(-?\d*\.?\d*)(.*)?$/);
    if (match) {
      return { num: match[1] || '', unit: match[2] || 'px' };
    }
    return { num: '', unit: 'px' };
  }, []);

  const { num, unit } = parseValue(localValue);

  // Update local value when prop changes
  useEffect(() => {
    setLocalValue(value);
  }, [value]);

  // Handle number change
  const handleNumChange = (newNum: string) => {
    if (unit === 'auto' || unit === 'none' || unit === 'inherit') {
      setLocalValue(newNum + 'px');
    } else {
      setLocalValue(newNum + unit);
    }
  };

  // Handle unit change
  const handleUnitChange = (newUnit: string) => {
    if (newUnit === 'auto' || newUnit === 'none' || newUnit === 'inherit') {
      const newValue = newUnit;
      setLocalValue(newValue);
      onChange(newValue);
    } else {
      const newValue = num + newUnit;
      setLocalValue(newValue);
      onChange(newValue);
    }
  };

  // Handle blur - commit change
  const handleBlur = () => {
    if (localValue !== value) {
      onChange(localValue);
    }
  };

  // Handle key down
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      onChange(localValue);
      (e.target as HTMLInputElement).blur();
    }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const delta = e.key === 'ArrowUp' ? step : -step;
      const multiplier = e.shiftKey ? 10 : 1;
      let newNum = parseFloat(num || '0') + delta * multiplier;
      if (min !== undefined) newNum = Math.max(min, newNum);
      if (max !== undefined) newNum = Math.min(max, newNum);
      const newValue = newNum + unit;
      setLocalValue(newValue);
      onChange(newValue);
    }
  };

  // Drag to change value
  const handleMouseDown = (e: React.MouseEvent) => {
    if (unit === 'auto' || unit === 'none') return;
    setIsDragging(true);
    dragStartY.current = e.clientY;
    dragStartValue.current = parseFloat(num || '0');
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!isDragging) return;
    const delta = (dragStartY.current - e.clientY) * (e.shiftKey ? 10 : 1);
    let newNum = dragStartValue.current + delta * step;
    if (min !== undefined) newNum = Math.max(min, newNum);
    if (max !== undefined) newNum = Math.min(max, newNum);
    const newValue = Math.round(newNum) + unit;
    setLocalValue(newValue);
    onChange(newValue);
  }, [isDragging, step, min, max, unit, onChange]);

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
    document.removeEventListener('mousemove', handleMouseMove);
    document.removeEventListener('mouseup', handleMouseUp);
  }, [handleMouseMove]);

  useEffect(() => {
    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [handleMouseMove, handleMouseUp]);

  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      {label && (
        <label className="text-[10px] text-gray-500 uppercase tracking-wider">
          {label}
        </label>
      )}
      <div className="flex">
        <div className="relative flex-1">
          <input
            type="text"
            value={num}
            onChange={(e) => handleNumChange(e.target.value)}
            onBlur={handleBlur}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            className="w-full px-2 py-1 bg-card border border-border rounded-l text-xs text-white focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
          />
          {/* Drag handle overlay */}
          <div
            onMouseDown={handleMouseDown}
            className={`absolute inset-y-0 right-0 w-6 cursor-ns-resize flex items-center justify-center ${
              isDragging ? 'bg-blue-500/20' : ''
            }`}
          >
            <div className="w-0.5 h-3 bg-gray-600 rounded" />
          </div>
        </div>
        <select
          value={unit}
          onChange={(e) => handleUnitChange(e.target.value)}
          className="px-1 py-1 bg-gray-700 border border-l-0 border-border rounded-r text-[10px] text-gray-400 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
        >
          {units.map((u) => (
            <option key={u} value={u}>
              {u}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

export default NumberInput;
