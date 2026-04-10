import React, { useState, useRef, useEffect, useCallback } from 'react';

interface ResizablePanelProps {
  children: React.ReactNode;
  direction: 'horizontal' | 'vertical';
  defaultSize?: number;
  minSize?: number;
  maxSize?: number;
  storageKey?: string;
  className?: string;
}

export const ResizablePanel: React.FC<ResizablePanelProps> = ({
  children,
  direction,
  defaultSize = 300,
  minSize = 200,
  maxSize = 800,
  storageKey,
  className = ''
}) => {
  const [size, setSize] = useState<number>(() => {
    if (storageKey) {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = parseInt(saved, 10);
        if (!isNaN(parsed) && parsed >= minSize && parsed <= maxSize) {
          return parsed;
        }
      }
    }
    return defaultSize;
  });

  const [isResizing, setIsResizing] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  const startResize = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizing(true);
  }, []);

  const stopResize = useCallback(() => {
    setIsResizing(false);
  }, []);

  const resize = useCallback(
    (e: MouseEvent) => {
      if (!isResizing || !panelRef.current) return;

      const panel = panelRef.current;
      const rect = panel.getBoundingClientRect();

      let newSize: number;
      if (direction === 'horizontal') {
        newSize = e.clientX - rect.left;
      } else {
        newSize = e.clientY - rect.top;
      }

      // Constrain to min/max
      newSize = Math.max(minSize, Math.min(maxSize, newSize));

      setSize(newSize);

      // Save to localStorage
      if (storageKey) {
        localStorage.setItem(storageKey, newSize.toString());
      }
    },
    [isResizing, direction, minSize, maxSize, storageKey]
  );

  useEffect(() => {
    if (isResizing) {
      document.addEventListener('mousemove', resize);
      document.addEventListener('mouseup', stopResize);
      document.body.style.cursor = direction === 'horizontal' ? 'ew-resize' : 'ns-resize';
      document.body.style.userSelect = 'none';

      return () => {
        document.removeEventListener('mousemove', resize);
        document.removeEventListener('mouseup', stopResize);
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
      };
    }
  }, [isResizing, resize, stopResize, direction]);

  const panelStyle = direction === 'horizontal'
    ? {
      width: `${size}px`,
      minWidth: `${size}px`,
      maxWidth: `${size}px`,
      position: 'relative' as const,
      overflow: 'hidden' as const
    }
    : {
      height: `${size}px`,
      minHeight: `${size}px`,
      maxHeight: `${size}px`,
      position: 'relative' as const,
      overflow: 'hidden' as const
    };

  const handleStyle = direction === 'horizontal'
    ? {
      position: 'absolute' as const,
      right: 0,
      top: 0,
      bottom: 0,
      width: '4px',
      cursor: 'ew-resize' as const,
      zIndex: 10,
      transition: 'background-color 0.2s',
      backgroundColor: isResizing ? 'rgba(59, 130, 246, 0.8)' : 'transparent'
    }
    : {
      position: 'absolute' as const,
      left: 0,
      right: 0,
      bottom: 0,
      height: '4px',
      cursor: 'ns-resize' as const,
      zIndex: 10,
      transition: 'background-color 0.2s',
      backgroundColor: isResizing ? 'rgba(59, 130, 246, 0.8)' : 'transparent'
    };

  return (
    <div
      ref={panelRef}
      className={className}
      style={panelStyle}
    >
      <div style={{ width: '100%', height: '100%', overflow: 'auto' }}>
        {children}
      </div>
      <div
        style={handleStyle}
        onMouseDown={startResize}
        onMouseEnter={(e) => {
          if (!isResizing) {
            (e.target as HTMLDivElement).style.backgroundColor = 'rgba(59, 130, 246, 0.5)';
          }
        }}
        onMouseLeave={(e) => {
          if (!isResizing) {
            (e.target as HTMLDivElement).style.backgroundColor = 'transparent';
          }
        }}
      />
    </div>
  );
};
