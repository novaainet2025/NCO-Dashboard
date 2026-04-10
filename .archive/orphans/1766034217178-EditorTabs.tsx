import { useState, useRef, useEffect } from 'react';
import { X, ChevronLeft, ChevronRight, MoreHorizontal } from 'lucide-react';

export interface EditorTab {
  id: string;
  name: string;
  path: string;
  modified: boolean;
  language?: string;
}

export interface EditorTabsProps {
  tabs: EditorTab[];
  activeTabId: string;
  onTabClick: (tabId: string) => void;
  onTabClose: (tabId: string) => void;
  onTabReorder?: (fromIndex: number, toIndex: number) => void;
  className?: string;
}

const EditorTabs = ({
  tabs,
  activeTabId,
  onTabClick,
  onTabClose,
  onTabReorder,
  className = '',
}: EditorTabsProps) => {
  const [draggedTabIndex, setDraggedTabIndex] = useState<number | null>(null);
  const [dragOverTabIndex, setDragOverTabIndex] = useState<number | null>(null);
  const [showLeftScroll, setShowLeftScroll] = useState(false);
  const [showRightScroll, setShowRightScroll] = useState(false);
  const [showOverflowMenu, setShowOverflowMenu] = useState(false);
  const tabsContainerRef = useRef<HTMLDivElement>(null);
  const overflowMenuRef = useRef<HTMLDivElement>(null);

  // Check if scrolling is needed
  useEffect(() => {
    const checkScrollNeeded = () => {
      const container = tabsContainerRef.current;
      if (container) {
        const hasOverflow = container.scrollWidth > container.clientWidth;
        setShowLeftScroll(hasOverflow && container.scrollLeft > 0);
        setShowRightScroll(
          hasOverflow && container.scrollLeft < container.scrollWidth - container.clientWidth
        );
      }
    };

    checkScrollNeeded();
    window.addEventListener('resize', checkScrollNeeded);
    const container = tabsContainerRef.current;
    container?.addEventListener('scroll', checkScrollNeeded);

    return () => {
      window.removeEventListener('resize', checkScrollNeeded);
      container?.removeEventListener('scroll', checkScrollNeeded);
    };
  }, [tabs]);

  // Close overflow menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (overflowMenuRef.current && !overflowMenuRef.current.contains(event.target as Node)) {
        setShowOverflowMenu(false);
      }
    };

    if (showOverflowMenu) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [showOverflowMenu]);

  const scrollTabs = (direction: 'left' | 'right') => {
    const container = tabsContainerRef.current;
    if (container) {
      const scrollAmount = 200;
      container.scrollBy({
        left: direction === 'left' ? -scrollAmount : scrollAmount,
        behavior: 'smooth',
      });
    }
  };

  const handleDragStart = (e: React.DragEvent, index: number) => {
    if (!onTabReorder) return;
    setDraggedTabIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    // Set a semi-transparent drag image
    if (e.currentTarget instanceof HTMLElement) {
      e.dataTransfer.setDragImage(e.currentTarget, 0, 0);
    }
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    if (!onTabReorder || draggedTabIndex === null) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDragOverTabIndex(index);
  };

  const handleDragEnd = () => {
    if (!onTabReorder || draggedTabIndex === null || dragOverTabIndex === null) {
      setDraggedTabIndex(null);
      setDragOverTabIndex(null);
      return;
    }

    if (draggedTabIndex !== dragOverTabIndex) {
      onTabReorder(draggedTabIndex, dragOverTabIndex);
    }

    setDraggedTabIndex(null);
    setDragOverTabIndex(null);
  };

  const handleDragLeave = () => {
    setDragOverTabIndex(null);
  };

  const handleTabClose = (e: React.MouseEvent, tabId: string) => {
    e.stopPropagation();
    onTabClose(tabId);
  };

  const getLanguageIcon = (language?: string): string => {
    switch (language) {
      case 'typescript':
        return 'TS';
      case 'javascript':
        return 'JS';
      case 'json':
        return 'JSON';
      case 'markdown':
        return 'MD';
      case 'css':
        return 'CSS';
      case 'html':
        return 'HTML';
      default:
        return '';
    }
  };

  return (
    <div className={`flex items-center bg-gray-900 border-b border-gray-800 ${className}`}>
      {/* Left scroll button */}
      {showLeftScroll && (
        <button
          onClick={() => scrollTabs('left')}
          className="flex-shrink-0 p-2 hover:bg-gray-800 text-gray-400 hover:text-gray-200 transition-colors"
          aria-label="Scroll tabs left"
        >
          <ChevronLeft size={16} />
        </button>
      )}

      {/* Tabs container */}
      <div
        ref={tabsContainerRef}
        className="flex-1 flex overflow-x-auto scrollbar-hide"
        style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
      >
        {tabs.map((tab, index) => {
          const isActive = tab.id === activeTabId;
          const isDragging = draggedTabIndex === index;
          const isDragOver = dragOverTabIndex === index;

          return (
            <div
              key={tab.id}
              draggable={!!onTabReorder}
              onDragStart={(e) => handleDragStart(e, index)}
              onDragOver={(e) => handleDragOver(e, index)}
              onDragEnd={handleDragEnd}
              onDragLeave={handleDragLeave}
              onClick={() => onTabClick(tab.id)}
              className={`
                group flex-shrink-0 flex items-center gap-2 px-3 py-2 min-w-[120px] max-w-[200px]
                border-r border-gray-800 cursor-pointer transition-all
                ${isActive ? 'bg-gray-800 text-white' : 'bg-gray-900 text-gray-400 hover:bg-gray-850 hover:text-gray-200'}
                ${isDragging ? 'opacity-50' : ''}
                ${isDragOver ? 'border-l-2 border-l-blue-500' : ''}
              `}
              title={tab.path}
            >
              {/* Language icon */}
              {tab.language && (
                <span className="flex-shrink-0 text-[10px] font-mono font-bold opacity-60">
                  {getLanguageIcon(tab.language)}
                </span>
              )}

              {/* Tab name */}
              <span className="flex-1 truncate text-sm">
                {tab.name}
              </span>

              {/* Modified indicator */}
              {tab.modified && (
                <span
                  className={`flex-shrink-0 w-2 h-2 rounded-full ${
                    isActive ? 'bg-blue-400' : 'bg-gray-500'
                  }`}
                  title="Modified"
                />
              )}

              {/* Close button */}
              <button
                onClick={(e) => handleTabClose(e, tab.id)}
                className={`
                  flex-shrink-0 p-0.5 rounded hover:bg-gray-700 transition-colors
                  ${isActive ? 'text-gray-400 hover:text-white' : 'text-gray-600 hover:text-gray-300'}
                  opacity-0 group-hover:opacity-100
                `}
                aria-label={`Close ${tab.name}`}
              >
                <X size={14} />
              </button>
            </div>
          );
        })}
      </div>

      {/* Right scroll button */}
      {showRightScroll && (
        <button
          onClick={() => scrollTabs('right')}
          className="flex-shrink-0 p-2 hover:bg-gray-800 text-gray-400 hover:text-gray-200 transition-colors"
          aria-label="Scroll tabs right"
        >
          <ChevronRight size={16} />
        </button>
      )}

      {/* Overflow menu */}
      {tabs.length > 5 && (
        <div className="relative flex-shrink-0" ref={overflowMenuRef}>
          <button
            onClick={() => setShowOverflowMenu(!showOverflowMenu)}
            className="p-2 hover:bg-gray-800 text-gray-400 hover:text-gray-200 transition-colors"
            aria-label="Show all tabs"
          >
            <MoreHorizontal size={16} />
          </button>

          {showOverflowMenu && (
            <div className="absolute top-full right-0 mt-1 w-64 bg-gray-800 border border-gray-700 rounded shadow-lg z-50 max-h-96 overflow-y-auto">
              {tabs.map((tab) => {
                const isActive = tab.id === activeTabId;
                return (
                  <button
                    key={tab.id}
                    onClick={() => {
                      onTabClick(tab.id);
                      setShowOverflowMenu(false);
                    }}
                    className={`
                      w-full flex items-center gap-2 px-3 py-2 text-left text-sm
                      ${isActive ? 'bg-gray-700 text-white' : 'text-gray-300 hover:bg-gray-750'}
                      transition-colors
                    `}
                  >
                    <span className="flex-1 truncate">{tab.name}</span>
                    {tab.modified && (
                      <span className="flex-shrink-0 w-2 h-2 rounded-full bg-blue-400" />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default EditorTabs;
