import { useState } from 'react';
import { Bug, X, ChevronDown, ChevronRight } from 'lucide-react';

interface DebugPanelProps {
  isOpen?: boolean;
  onClose?: () => void;
}

export function DebugPanel({ isOpen = false, onClose }: DebugPanelProps) {
  const [showPanel, setShowPanel] = useState(isOpen);
  const [expanded, setExpanded] = useState<string[]>([]);

  if (!showPanel && !isOpen) {
    return null;
  }

  const toggleSection = (section: string) => {
    setExpanded(prev =>
      prev.includes(section)
        ? prev.filter(s => s !== section)
        : [...prev, section]
    );
  };

  const handleClose = () => {
    setShowPanel(false);
    onClose?.();
  };

  const debugInfo = {
    env: {
      NODE_ENV: import.meta.env.MODE,
      DEV: import.meta.env.DEV,
      PROD: import.meta.env.PROD,
    },
    browser: {
      userAgent: navigator.userAgent,
      language: navigator.language,
      platform: navigator.platform,
    },
    performance: {
      memory: (performance as any).memory ? {
        usedJSHeapSize: Math.round((performance as any).memory.usedJSHeapSize / 1024 / 1024) + ' MB',
        totalJSHeapSize: Math.round((performance as any).memory.totalJSHeapSize / 1024 / 1024) + ' MB',
      } : 'N/A',
      timing: performance.timing ? {
        loadTime: performance.timing.loadEventEnd - performance.timing.navigationStart + ' ms',
      } : 'N/A',
    }
  };

  return (
    <div className="fixed bottom-4 right-4 w-96 bg-gray-900 border border-gray-700 rounded-lg shadow-xl z-50">
      <div className="flex items-center justify-between px-4 py-2 border-b border-gray-700">
        <div className="flex items-center gap-2">
          <Bug className="w-4 h-4 text-yellow-400" />
          <span className="text-sm font-medium text-white">Debug Panel</span>
        </div>
        <button onClick={handleClose} className="p-1 hover:bg-gray-700 rounded">
          <X className="w-4 h-4 text-gray-400" />
        </button>
      </div>

      <div className="max-h-96 overflow-y-auto p-3 space-y-2">
        {Object.entries(debugInfo).map(([section, data]) => (
          <div key={section} className="bg-gray-800 rounded">
            <button
              onClick={() => toggleSection(section)}
              className="flex items-center justify-between w-full px-3 py-2 text-left"
            >
              <span className="text-xs font-medium text-gray-300 uppercase">{section}</span>
              {expanded.includes(section) ? (
                <ChevronDown className="w-3 h-3 text-gray-400" />
              ) : (
                <ChevronRight className="w-3 h-3 text-gray-400" />
              )}
            </button>
            {expanded.includes(section) && (
              <div className="px-3 pb-2 space-y-1">
                {typeof data === 'object' && data !== null ? (
                  Object.entries(data).map(([key, value]) => (
                    <div key={key} className="flex justify-between text-xs">
                      <span className="text-gray-500">{key}:</span>
                      <span className="text-gray-300 truncate max-w-[200px]">
                        {typeof value === 'object' ? JSON.stringify(value) : String(value)}
                      </span>
                    </div>
                  ))
                ) : (
                  <span className="text-xs text-gray-400">{String(data)}</span>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export default DebugPanel;
