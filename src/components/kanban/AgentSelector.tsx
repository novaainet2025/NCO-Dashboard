/**
 * Agent Selector Component
 * AI 에이전트 선택 드롭다운 (단일/다중 선택 지원)
 */

import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, Check, X, Zap, AlertTriangle } from 'lucide-react';
import type { AgentSelectorProps, AIProviderInfo } from './types';
import { AI_PROVIDERS } from './types';
import type { AIProvider } from '@/types/app';
import { cn } from '@/lib/utils';

export function AgentSelector({
  providers = AI_PROVIDERS,
  selectedProvider,
  onChange,
  disabled,
  showLabel = true,
  multiple = false,
  selectedProviders = [],
  onMultiChange,
  className,
}: AgentSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Close on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Active providers only
  const activeProviders = providers.filter((p) => p.status === 'active');

  // Get selected provider info
  const selectedInfo = selectedProvider
    ? providers.find((p) => p.id === selectedProvider)
    : null;

  // Handle single selection
  const handleSelect = (providerId: AIProvider) => {
    if (multiple && onMultiChange) {
      const isSelected = selectedProviders.includes(providerId);
      if (isSelected) {
        onMultiChange(selectedProviders.filter((p) => p !== providerId));
      } else {
        onMultiChange([...selectedProviders, providerId]);
      }
    } else {
      onChange(providerId);
      setIsOpen(false);
    }
  };

  // Clear selection
  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (multiple && onMultiChange) {
      onMultiChange([]);
    } else {
      onChange(null);
    }
  };

  return (
    <div ref={containerRef} className={cn('relative', className)}>
      {/* Label */}
      {showLabel && (
        <label className="block text-sm font-medium text-muted-foreground mb-1">
          {multiple ? 'AI Providers' : 'Assign to AI'}
        </label>
      )}

      {/* Trigger Button */}
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        onClick={() => !disabled && setIsOpen(!isOpen)}
        onKeyDown={(e) => {
          if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            setIsOpen(!isOpen);
          }
        }}
        className={cn(
          'w-full flex items-center justify-between gap-2 px-3 py-2',
          'bg-card border rounded-lg text-left cursor-pointer',
          'hover:border-primary/50 transition-colors',
          disabled && 'opacity-50 cursor-not-allowed',
          isOpen && 'ring-2 ring-primary border-primary'
        )}
      >
        {/* Selected Value Display */}
        {multiple ? (
          <MultiSelectDisplay
            providers={providers}
            selectedProviders={selectedProviders}
            onRemove={handleSelect}
          />
        ) : selectedInfo ? (
          <SingleSelectDisplay provider={selectedInfo} />
        ) : (
          <span className="text-muted-foreground">Select AI...</span>
        )}

        {/* Actions */}
        <div className="flex items-center gap-1">
          {(selectedProvider || selectedProviders.length > 0) && (
            <button
              onClick={handleClear}
              className="p-1 rounded hover:bg-accent"
              title="Clear selection"
            >
              <X className="h-3 w-3 text-muted-foreground" />
            </button>
          )}
          <ChevronDown
            className={cn(
              'h-4 w-4 text-muted-foreground transition-transform',
              isOpen && 'rotate-180'
            )}
          />
        </div>
      </div>

      {/* Dropdown Menu */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.15 }}
            className={cn(
              'absolute z-50 w-full mt-1',
              'bg-card border rounded-lg shadow-lg overflow-hidden'
            )}
          >
            <div className="max-h-64 overflow-y-auto py-1">
              {activeProviders.map((provider) => {
                const isSelected = multiple
                  ? selectedProviders.includes(provider.id)
                  : selectedProvider === provider.id;

                return (
                  <ProviderOption
                    key={provider.id}
                    provider={provider}
                    isSelected={isSelected}
                    multiple={multiple}
                    onClick={() => handleSelect(provider.id)}
                  />
                );
              })}

              {/* Disabled providers section */}
              {providers.some((p) => p.status !== 'active') && (
                <>
                  <div className="border-t my-1" />
                  <div className="px-3 py-1 text-xs text-muted-foreground">Unavailable</div>
                  {providers
                    .filter((p) => p.status !== 'active')
                    .map((provider) => (
                      <ProviderOption
                        key={provider.id}
                        provider={provider}
                        isSelected={false}
                        multiple={multiple}
                        onClick={() => {}}
                        disabled
                      />
                    ))}
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function SingleSelectDisplay({ provider }: { provider: AIProviderInfo }) {
  return (
    <div className="flex items-center gap-2">
      <span
        className="w-6 h-6 rounded-full flex items-center justify-center text-sm"
        style={{ backgroundColor: `${provider.color}20` }}
      >
        {provider.icon}
      </span>
      <span className="font-medium">{provider.name}</span>
      <ScoreBadge score={provider.score} />
    </div>
  );
}

function MultiSelectDisplay({
  providers,
  selectedProviders,
  onRemove,
}: {
  providers: AIProviderInfo[];
  selectedProviders: AIProvider[];
  onRemove: (id: AIProvider) => void;
}) {
  if (selectedProviders.length === 0) {
    return <span className="text-muted-foreground">Select AIs...</span>;
  }

  return (
    <div className="flex flex-wrap gap-1">
      {selectedProviders.slice(0, 3).map((id) => {
        const provider = providers.find((p) => p.id === id);
        if (!provider) return null;

        return (
          <span
            key={id}
            className="inline-flex items-center gap-1 px-2 py-0.5 bg-accent rounded-full text-xs"
          >
            <span>{provider.icon}</span>
            <span>{provider.name}</span>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onRemove(id);
              }}
              className="hover:text-destructive"
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        );
      })}
      {selectedProviders.length > 3 && (
        <span className="text-xs text-muted-foreground px-1">
          +{selectedProviders.length - 3} more
        </span>
      )}
    </div>
  );
}

function ProviderOption({
  provider,
  isSelected,
  multiple,
  onClick,
  disabled,
}: {
  provider: AIProviderInfo;
  isSelected: boolean;
  multiple: boolean;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'w-full flex items-center gap-3 px-3 py-2 text-left',
        'hover:bg-accent transition-colors',
        isSelected && 'bg-primary/10',
        disabled && 'opacity-50 cursor-not-allowed'
      )}
    >
      {/* Checkbox for multiple selection */}
      {multiple && (
        <div
          className={cn(
            'w-4 h-4 rounded border flex items-center justify-center',
            isSelected ? 'bg-primary border-primary' : 'border-muted-foreground'
          )}
        >
          {isSelected && <Check className="h-3 w-3 text-primary-foreground" />}
        </div>
      )}

      {/* Provider Icon */}
      <span
        className="w-8 h-8 rounded-full flex items-center justify-center text-lg"
        style={{ backgroundColor: `${provider.color}20` }}
      >
        {provider.icon}
      </span>

      {/* Provider Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="font-medium truncate">{provider.name}</span>
          <ScoreBadge score={provider.score} />
        </div>
        <StatusBadge status={provider.status} />
      </div>

      {/* Selected Check (single mode) */}
      {!multiple && isSelected && (
        <Check className="h-4 w-4 text-primary flex-shrink-0" />
      )}
    </button>
  );
}

function ScoreBadge({ score }: { score: number }) {
  const getScoreColor = (score: number) => {
    if (score >= 90) return 'text-green-500';
    if (score >= 75) return 'text-yellow-500';
    if (score >= 50) return 'text-orange-500';
    return 'text-red-500';
  };

  return (
    <span className={cn('text-xs font-mono flex items-center gap-0.5', getScoreColor(score))}>
      <Zap className="h-3 w-3" />
      {score}
    </span>
  );
}

function StatusBadge({ status }: { status: AIProviderInfo['status'] }) {
  if (status === 'active') {
    return <span className="text-xs text-green-500">● Active</span>;
  }
  if (status === 'rate_limited') {
    return (
      <span className="text-xs text-yellow-500 flex items-center gap-1">
        <AlertTriangle className="h-3 w-3" />
        Rate Limited
      </span>
    );
  }
  return <span className="text-xs text-muted-foreground">● Disabled</span>;
}

// Compact version for inline use
export function AgentSelectorCompact({
  providers = AI_PROVIDERS,
  selectedProvider,
  onChange,
  disabled,
}: Pick<AgentSelectorProps, 'providers' | 'selectedProvider' | 'onChange' | 'disabled'>) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const selectedInfo = selectedProvider
    ? providers.find((p) => p.id === selectedProvider)
    : null;

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => !disabled && setIsOpen(!isOpen)}
        disabled={disabled}
        className={cn(
          'flex items-center gap-1 px-2 py-1 rounded-full',
          'bg-accent hover:bg-accent/80 transition-colors',
          'text-sm disabled:opacity-50'
        )}
      >
        {selectedInfo ? (
          <>
            <span>{selectedInfo.icon}</span>
            <span className="max-w-20 truncate">{selectedInfo.name}</span>
          </>
        ) : (
          <span className="text-muted-foreground">Assign</span>
        )}
        <ChevronDown className="h-3 w-3" />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="absolute right-0 z-50 mt-1 w-48 bg-card border rounded-lg shadow-lg py-1"
          >
            {providers
              .filter((p) => p.status === 'active')
              .map((provider) => (
                <button
                  key={provider.id}
                  onClick={() => {
                    onChange(provider.id);
                    setIsOpen(false);
                  }}
                  className={cn(
                    'w-full flex items-center gap-2 px-3 py-1.5 text-left text-sm',
                    'hover:bg-accent transition-colors',
                    selectedProvider === provider.id && 'bg-primary/10'
                  )}
                >
                  <span>{provider.icon}</span>
                  <span className="flex-1">{provider.name}</span>
                  {selectedProvider === provider.id && (
                    <Check className="h-3 w-3 text-primary" />
                  )}
                </button>
              ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
