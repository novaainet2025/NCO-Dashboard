/**
 * SelectInput - Styled select with icon options
 */

import React from 'react';

interface SelectOption {
  value: string;
  label: string;
  icon?: React.ReactNode;
}

interface SelectInputProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[] | string[];
  label?: string;
  className?: string;
}

export function SelectInput({
  value,
  onChange,
  options,
  label,
  className = '',
}: SelectInputProps) {
  const normalizedOptions: SelectOption[] = options.map((opt) =>
    typeof opt === 'string' ? { value: opt, label: opt } : opt
  );

  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      {label && (
        <label className="text-[10px] text-gray-500 uppercase tracking-wider">
          {label}
        </label>
      )}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-2 py-1 bg-card border border-border rounded text-xs text-white focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 cursor-pointer"
      >
        {normalizedOptions.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}

/**
 * SegmentedControl - Button group for mutually exclusive options
 */
interface SegmentedControlProps {
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string | React.ReactNode; title?: string }[];
  label?: string;
  className?: string;
}

export function SegmentedControl({
  value,
  onChange,
  options,
  label,
  className = '',
}: SegmentedControlProps) {
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      {label && (
        <label className="text-[10px] text-gray-500 uppercase tracking-wider">
          {label}
        </label>
      )}
      <div className="flex rounded overflow-hidden border border-border">
        {options.map((opt, index) => (
          <button
            key={opt.value}
            onClick={() => onChange(opt.value)}
            title={opt.title || opt.value}
            className={`flex-1 px-2 py-1 text-xs transition-colors ${
              index > 0 ? 'border-l border-border' : ''
            } ${
              value === opt.value
                ? 'bg-blue-600 text-white'
                : 'bg-card text-gray-400 hover:bg-gray-700 hover:text-white'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export default SelectInput;
