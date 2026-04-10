import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Maximize2, Minimize2, Minus } from 'lucide-react';

interface ResizableTerminalProps {
  children: React.ReactNode;
  defaultHeight?: number;
  minHeight?: number;
  maxHeight?: number;
  onToggle?: (isOpen: boolean) => void;
}

export const ResizableTerminal: React.FC<ResizableTerminalProps> = ({
  children,
  defaultHeight = 300,
  minHeight = 100,
  maxHeight = 800,
  onToggle
}) => {
  const [height, setHeight] = useState<number>(() => {
    const saved = localStorage.getItem('terminal-height');
    if (saved) {
      const parsed = parseInt(saved, 10);
      if (!isNaN(parsed) && parsed >= minHeight && parsed <= maxHeight) {
        return parsed;
      }
    }
    return defaultHeight;
  });

  const [isResizing, setIsResizing] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const terminalRef = useRef<HTMLDivElement>(null);

  const startResize = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizing(true);
  }, []);

  const stopResize = useCallback(() => {
    setIsResizing(false);
  }, []);

  const resize = useCallback(
    (e: MouseEvent) => {
      if (!isResizing || !terminalRef.current) return;

      const terminal = terminalRef.current;
      const rect = terminal.getBoundingClientRect();

      // Calculate new height from top drag (inverse)
      const newHeight = rect.bottom - e.clientY;
      const constrainedHeight = Math.max(minHeight, Math.min(maxHeight, newHeight));

      setHeight(constrainedHeight);
      localStorage.setItem('terminal-height', constrainedHeight.toString());
    },
    [isResizing, minHeight, maxHeight]
  );

  useEffect(() => {
    if (isResizing) {
      document.addEventListener('mousemove', resize);
      document.addEventListener('mouseup', stopResize);
      document.body.style.cursor = 'ns-resize';
      document.body.style.userSelect = 'none';

      return () => {
        document.removeEventListener('mousemove', resize);
        document.removeEventListener('mouseup', stopResize);
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
      };
    }
  }, [isResizing, resize, stopResize]);

  const toggleFullscreen = useCallback(() => {
    setIsFullscreen(prev => !prev);
    setIsMinimized(false);
  }, []);

  const toggleMinimize = useCallback(() => {
    const newMinimized = !isMinimized;
    setIsMinimized(newMinimized);
    setIsFullscreen(false);
    onToggle?.(!newMinimized);
  }, [isMinimized, onToggle]);

  if (isMinimized) {
    return (
      <div className="bg-gray-800 border-t border-gray-700">
        <button
          onClick={toggleMinimize}
          className="flex items-center gap-2 px-4 py-2 text-sm text-gray-300 hover:text-white hover:bg-gray-700 w-full"
        >
          <Maximize2 className="w-4 h-4" />
          Show Terminal
        </button>
      </div>
    );
  }

  const containerStyle = isFullscreen
    ? {
        position: 'fixed' as const,
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 9999,
        backgroundColor: '#1a1a1a',
      }
    : {
        height: `${height}px`,
        minHeight: `${height}px`,
        maxHeight: `${height}px`,
        position: 'relative' as const,
      };

  const dragHandleStyle = {
    position: 'absolute' as const,
    top: 0,
    left: 0,
    right: 0,
    height: '4px',
    cursor: 'ns-resize' as const,
    zIndex: 10,
    transition: 'background-color 0.2s',
    backgroundColor: isResizing ? 'rgba(59, 130, 246, 0.8)' : 'transparent',
  };

  return (
    <div
      ref={terminalRef}
      className="border-t border-gray-700 bg-gray-900 flex flex-col"
      style={containerStyle}
    >
      {/* Drag Handle */}
      {!isFullscreen && (
        <div
          style={dragHandleStyle}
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
      )}

      {/* Terminal Header */}
      <div className="flex items-center justify-between bg-gray-800 px-3 py-1.5 border-b border-gray-700 flex-shrink-0">
        <div className="flex items-center gap-2 text-sm text-gray-400">
          <span>Terminal</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={toggleFullscreen}
            className="p-1 hover:bg-gray-700 rounded text-gray-400 hover:text-white"
            title={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
          >
            {isFullscreen ? <Minus className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
          <button
            onClick={toggleMinimize}
            className="p-1 hover:bg-gray-700 rounded text-gray-400 hover:text-white"
            title="Minimize Terminal"
          >
            <Minimize2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Terminal Content */}
      <div className="flex-1 overflow-hidden">
        {children}
      </div>
    </div>
  );
};
