import React, { useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

/**
 * AIProviderInfo - Extended provider information for selector UI
 * Note: Distinct from @/types/ai-provider AIProvider string union type
 */
export interface AIProviderInfo {
  id: string;
  name: string;
  status?: 'online' | 'offline' | 'busy';
  description?: string;
  capabilities?: string[];
}

interface AIProviderSelectorProps {
  providers: AIProviderInfo[];
  selected: string[];
  onSelect: (selectedIds: string[]) => void;
  multiSelect?: boolean;
  showStatus?: boolean;
  placeholder?: string;
  className?: string;
}

/**
 * AIProviderSelector - Select one or multiple AI providers
 *
 * @param providers - Array of available AI providers
 * @param selected - Array of currently selected provider IDs
 * @param onSelect - Callback when selection changes
 * @param multiSelect - Allow multiple selection (default: false)
 * @param showStatus - Show provider online/offline status
 * @param placeholder - Placeholder text
 * @param className - Additional CSS classes
 */
export const AIProviderSelector = React.memo(function AIProviderSelector({
  providers,
  selected,
  onSelect,
  multiSelect = false,
  showStatus = true,
  placeholder = 'Select AI Provider',
  className = '',
}: AIProviderSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);

  const handleSelect = (providerId: string) => {
    if (multiSelect) {
      const newSelected = selected.includes(providerId)
        ? selected.filter((id) => id !== providerId)
        : [...selected, providerId];
      onSelect(newSelected);
    } else {
      onSelect([providerId]);
      setIsOpen(false);
    }
  };

  const getStatusColor = (status?: string) => {
    switch (status) {
      case 'online':
        return 'bg-green-500';
      case 'offline':
        return 'bg-gray-500';
      case 'busy':
        return 'bg-yellow-500';
      default:
        return 'bg-gray-400';
    }
  };

  const selectedProviders = providers.filter((p) => selected.includes(p.id));
  const displayText =
    selectedProviders.length > 0 ? selectedProviders.map((p) => p.name).join(', ') : placeholder;

  return (
    <div className={`relative ${className}`}>
      {/* Selector Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between gap-2 px-4 py-2.5 bg-background border rounded-lg text-sm hover:bg-muted transition-colors"
      >
        <span
          className={`truncate ${selected.length === 0 ? 'text-muted-foreground' : 'text-foreground'}`}
        >
          {displayText}
        </span>
        <ChevronDown
          className={`h-4 w-4 flex-shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <>
          {/* Backdrop */}
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />

          {/* Menu */}
          <div className="absolute top-full left-0 right-0 mt-2 bg-card border rounded-lg shadow-lg z-50 max-h-80 overflow-y-auto">
            {providers.length === 0 ? (
              <div className="p-4 text-center text-sm text-muted-foreground">
                No AI providers available
              </div>
            ) : (
              <div className="p-2">
                {providers.map((provider) => {
                  const isSelected = selected.includes(provider.id);

                  return (
                    <button
                      key={provider.id}
                      onClick={() => handleSelect(provider.id)}
                      className="w-full flex items-start gap-3 px-3 py-2.5 hover:bg-muted rounded-lg transition-colors text-left"
                    >
                      {/* Status Indicator */}
                      {showStatus && provider.status && (
                        <span
                          className={`mt-1.5 inline-block w-2 h-2 rounded-full flex-shrink-0 ${getStatusColor(provider.status)}`}
                        />
                      )}

                      {/* Provider Info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-sm text-foreground capitalize">
                            {provider.name}
                          </span>
                          {provider.status && (
                            <span
                              className={`text-xs px-1.5 py-0.5 rounded ${
                                provider.status === 'online'
                                  ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400'
                                  : provider.status === 'busy'
                                    ? 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400'
                                    : 'bg-gray-100 dark:bg-background/30 text-gray-700 dark:text-gray-400'
                              }`}
                            >
                              {provider.status}
                            </span>
                          )}
                        </div>

                        {provider.description && (
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {provider.description}
                          </p>
                        )}

                        {provider.capabilities && provider.capabilities.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1.5">
                            {provider.capabilities.map((cap, idx) => (
                              <span key={idx} className="text-xs px-1.5 py-0.5 bg-muted rounded">
                                {cap}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Selection Indicator */}
                      {isSelected && (
                        <Check className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
});
