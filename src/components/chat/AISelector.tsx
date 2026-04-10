/**
 * AISelector Component
 * Claude Code / Cursor style AI model dropdown selector
 */

import React, { memo, useState, useRef, useEffect } from 'react';
import {
  ChevronDown,
  Check,
  Loader2,
  Zap,
  AlertCircle,
  Clock,
} from 'lucide-react';

export interface AIOption {
  id: string;
  name: string;
  color?: string;
  isRunning?: boolean;
  isRateLimited?: boolean;
  queueSize?: number;
  responseTime?: number;
}

export interface AISelectorProps {
  value: string;
  options: AIOption[];
  onChange: (value: string) => void;
  isLoading?: boolean;
  disabled?: boolean;
  className?: string;
}

// Get status indicator color
function getStatusColor(option: AIOption): string {
  if (option.isRateLimited) return 'bg-yellow-500';
  if (!option.isRunning) return 'bg-gray-400';
  if (option.queueSize && option.queueSize > 5) return 'bg-orange-500';
  return 'bg-green-500';
}

// Get status tooltip
function getStatusTooltip(option: AIOption): string {
  if (option.isRateLimited) return 'Rate limited - temporary cooldown';
  if (!option.isRunning) return 'Offline';
  if (option.queueSize && option.queueSize > 5) return `High queue: ${option.queueSize} tasks`;
  return 'Online and ready';
}

const AISelector = memo(function AISelector({
  value,
  options,
  onChange,
  isLoading = false,
  disabled = false,
  className = '',
}: AISelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Find selected option
  const selectedOption = options.find(o => o.id === value) || {
    id: 'auto',
    name: 'Auto (Smart Selection)',
    isRunning: true,
  };

  // Close on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Close on escape
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
      return () => document.removeEventListener('keydown', handleKeyDown);
    }
  }, [isOpen]);

  const handleSelect = (optionId: string) => {
    onChange(optionId);
    setIsOpen(false);
  };

  return (
    <div ref={dropdownRef} className={`relative ${className}`}>
      {/* Trigger Button */}
      <button
        onClick={() => !disabled && setIsOpen(!isOpen)}
        disabled={disabled || isLoading}
        className={`
          w-full flex items-center justify-between gap-2 px-3 py-2
          rounded-lg border border-border bg-background
          hover:border-primary/50 hover:bg-muted/50
          focus:outline-none focus:ring-2 focus:ring-primary/20
          transition-all duration-200
          ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
        `}
      >
        <div className="flex items-center gap-2 min-w-0">
          {isLoading ? (
            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
          ) : (
            <>
              {/* Status indicator */}
              <span
                className={`h-2 w-2 rounded-full flex-shrink-0 ${getStatusColor(selectedOption as AIOption)}`}
                title={getStatusTooltip(selectedOption as AIOption)}
              />
              {/* AI Name */}
              <span className="text-sm font-medium truncate">
                {selectedOption.name}
              </span>
              {/* Queue indicator */}
              {(selectedOption as AIOption).queueSize ? (
                <span className="text-xs text-muted-foreground px-1.5 py-0.5 bg-muted rounded">
                  Q: {(selectedOption as AIOption).queueSize}
                </span>
              ) : null}
            </>
          )}
        </div>
        <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="absolute z-50 w-full mt-1 py-1 bg-popover border border-border rounded-lg shadow-lg animate-in fade-in-0 zoom-in-95 duration-100">
          {/* Auto option */}
          <button
            onClick={() => handleSelect('auto')}
            className={`
              w-full flex items-center gap-3 px-3 py-2 text-sm
              hover:bg-muted transition-colors
              ${value === 'auto' ? 'bg-primary/10' : ''}
            `}
          >
            <Zap className="h-4 w-4 text-primary flex-shrink-0" />
            <div className="flex-1 text-left">
              <div className="font-medium">Auto (Smart Selection)</div>
              <div className="text-xs text-muted-foreground">Automatically choose best AI</div>
            </div>
            {value === 'auto' && <Check className="h-4 w-4 text-primary flex-shrink-0" />}
          </button>

          <div className="h-px bg-border my-1" />

          {/* AI Options */}
          {options.filter(o => o.id !== 'auto').map((option) => (
            <button
              key={option.id}
              onClick={() => option.isRunning && !option.isRateLimited && handleSelect(option.id)}
              disabled={!option.isRunning || option.isRateLimited}
              className={`
                w-full flex items-center gap-3 px-3 py-2 text-sm
                transition-colors
                ${!option.isRunning || option.isRateLimited
                  ? 'opacity-50 cursor-not-allowed'
                  : 'hover:bg-muted cursor-pointer'
                }
                ${value === option.id ? 'bg-primary/10' : ''}
              `}
            >
              {/* Status indicator */}
              <span
                className={`h-2 w-2 rounded-full flex-shrink-0 ${getStatusColor(option)}`}
                title={getStatusTooltip(option)}
              />

              {/* AI Info */}
              <div className="flex-1 text-left min-w-0">
                <div className="font-medium truncate">{option.name}</div>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  {option.isRateLimited && (
                    <span className="flex items-center gap-1 text-yellow-500">
                      <AlertCircle className="h-3 w-3" />
                      Rate Limited
                    </span>
                  )}
                  {!option.isRunning && (
                    <span className="text-red-500">Offline</span>
                  )}
                  {option.isRunning && !option.isRateLimited && option.queueSize ? (
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      Queue: {option.queueSize}
                    </span>
                  ) : null}
                  {option.isRunning && !option.isRateLimited && option.responseTime && (
                    <span>~{option.responseTime}ms</span>
                  )}
                </div>
              </div>

              {/* Selected check */}
              {value === option.id && <Check className="h-4 w-4 text-primary flex-shrink-0" />}
            </button>
          ))}

          {options.length === 0 && (
            <div className="px-3 py-4 text-sm text-center text-muted-foreground">
              No AI providers available
            </div>
          )}
        </div>
      )}
    </div>
  );
});

export default AISelector;
