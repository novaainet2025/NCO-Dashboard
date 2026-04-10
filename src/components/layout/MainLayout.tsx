import { useState, useCallback } from 'react';
import type { ReactNode } from 'react';
import { Header } from './Header';
import { Sidebar } from './Sidebar';

import type { PageType } from '../../types/app';

// Pages that need full-screen layout without padding/overflow
const FULL_SCREEN_PAGES: PageType[] = [
  'file-tree',
  'chat',
  'uml-diagram',
  'workspace-analyzer',
  'kanban',
  'vibe-coding',
  'web-downloader',
  'designer',
  'art-museum'
];

interface MainLayoutProps {
  children: ReactNode;
  currentPage: PageType;
  onNavigate: (page: PageType) => void;
  onRefresh?: () => void;
  // Terminal props
  onTerminalToggle?: () => void;
  isTerminalOpen?: boolean;
  terminalWidth?: number;
  // Chat props for SSE-based chat
  onChatToggle?: () => void;
  isChatOpen?: boolean;
  chatWidth?: number;
}

export function MainLayout({
  children,
  currentPage,
  onNavigate,
  onRefresh,
  onTerminalToggle,
  isTerminalOpen,
  terminalWidth = 0,
  onChatToggle,
  isChatOpen,
  chatWidth = 0
}: MainLayoutProps) {
  const [sidebarWidth, setSidebarWidth] = useState(288);

  // Handle sidebar width changes (from collapse or resize)
  const handleSidebarWidthChange = useCallback((width: number) => {
    setSidebarWidth(width);
  }, []);

  // Calculate main content margins - combine terminal and chat widths
  const effectiveChatWidth = isChatOpen ? chatWidth : 0;
  const effectiveTerminalWidth = isTerminalOpen ? terminalWidth : 0;
  const totalRightMargin = effectiveChatWidth + effectiveTerminalWidth;

  return (
    <div className="min-h-screen bg-background">
      {/* Fixed Sidebar - always visible on desktop */}
      <Sidebar
        onNavigate={onNavigate}
        currentPage={currentPage}
        onWidthChange={handleSidebarWidthChange}
        onChatToggle={onChatToggle}
        isChatOpen={isChatOpen}
      />

      {/* Main content area with dynamic margins */}
      <div
        className="transition-all duration-200 flex flex-col h-screen overflow-hidden"
        style={{
          marginLeft: `${sidebarWidth}px`,
          marginRight: `${totalRightMargin}px`,
          width: `calc(100vw - ${sidebarWidth + totalRightMargin}px)`
        }}
      >
        <Header
          onMenuClick={() => {}} // Keep for mobile compatibility
          currentPage={currentPage}
          onNavigate={onNavigate}
          onRefresh={onRefresh}
          onTerminalToggle={onTerminalToggle}
          isTerminalOpen={isTerminalOpen}
          onChatToggle={onChatToggle}
          isChatOpen={isChatOpen}
        />

        <main className={`flex-1 min-h-0 ${FULL_SCREEN_PAGES.includes(currentPage) ? 'overflow-hidden' : 'p-6 overflow-y-auto'}`}>
          {children}
        </main>
      </div>
    </div>
  );
}
