import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Panel, PanelGroup, PanelResizeHandle } from 'react-resizable-panels';
import type { ImperativePanelHandle } from 'react-resizable-panels';
import { cn } from '@/lib/utils';

interface ResizableLayoutProps {
  fileTree?: ReactNode;
  editor?: ReactNode;
  chatSidebar?: ReactNode;
  terminal?: ReactNode;
  isFileTreeVisible?: boolean;
  isChatVisible?: boolean;
  isTerminalVisible?: boolean;
  onPanelResize?: (panelId: string, size: number) => void;
}

const STORAGE_KEYS = {
  fileTreeSize: 'ide-layout-file-tree-size',
  chatSize: 'ide-layout-chat-size',
  terminalSize: 'ide-layout-terminal-size',
  editorSize: 'ide-layout-editor-size',
};

const DEFAULT_SIZES = {
  fileTree: 15, // 15% of horizontal space (approx 250px on 1920px screen)
  chat: 20, // 20% of horizontal space (approx 350px on 1920px screen)
  editor: 65, // Remaining space
  terminal: 25, // 25% of vertical space (approx 200px on 800px screen)
};

export function ResizableLayout({
  fileTree,
  editor,
  chatSidebar,
  terminal,
  isFileTreeVisible = true,
  isChatVisible = true,
  isTerminalVisible = true,
  onPanelResize,
}: ResizableLayoutProps) {
  // Panel refs for programmatic control
  const fileTreePanelRef = useRef<ImperativePanelHandle>(null);
  const chatPanelRef = useRef<ImperativePanelHandle>(null);
  const terminalPanelRef = useRef<ImperativePanelHandle>(null);

  // Load saved sizes from localStorage
  const [fileTreeSize, setFileTreeSize] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.fileTreeSize);
    return saved ? parseFloat(saved) : DEFAULT_SIZES.fileTree;
  });

  const [chatSize, setChatSize] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.chatSize);
    return saved ? parseFloat(saved) : DEFAULT_SIZES.chat;
  });

  const [terminalSize, setTerminalSize] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.terminalSize);
    return saved ? parseFloat(saved) : DEFAULT_SIZES.terminal;
  });

  // Collapse/expand panels when visibility changes
  useEffect(() => {
    if (fileTreePanelRef.current) {
      if (isFileTreeVisible) {
        fileTreePanelRef.current.expand();
      } else {
        fileTreePanelRef.current.collapse();
      }
    }
  }, [isFileTreeVisible]);

  useEffect(() => {
    if (chatPanelRef.current) {
      if (isChatVisible) {
        chatPanelRef.current.expand();
      } else {
        chatPanelRef.current.collapse();
      }
    }
  }, [isChatVisible]);

  useEffect(() => {
    if (terminalPanelRef.current) {
      if (isTerminalVisible) {
        terminalPanelRef.current.expand();
      } else {
        terminalPanelRef.current.collapse();
      }
    }
  }, [isTerminalVisible]);

  // Handle panel resize and save to localStorage
  const handleFileTreeResize = (size: number) => {
    setFileTreeSize(size);
    localStorage.setItem(STORAGE_KEYS.fileTreeSize, size.toString());
    onPanelResize?.('fileTree', size);
  };

  const handleChatResize = (size: number) => {
    setChatSize(size);
    localStorage.setItem(STORAGE_KEYS.chatSize, size.toString());
    onPanelResize?.('chat', size);
  };

  const handleTerminalResize = (size: number) => {
    setTerminalSize(size);
    localStorage.setItem(STORAGE_KEYS.terminalSize, size.toString());
    onPanelResize?.('terminal', size);
  };

  return (
    <div className="h-screen w-full overflow-hidden bg-background">
      <PanelGroup direction="vertical">
        {/* Main horizontal layout (File Tree | Editor | Chat) */}
        <Panel defaultSize={100 - terminalSize} minSize={30}>
          <PanelGroup direction="horizontal">
            {/* File Tree Panel */}
            {fileTree && (
              <>
                <Panel
                  ref={fileTreePanelRef}
                  defaultSize={fileTreeSize}
                  minSize={10}
                  maxSize={30}
                  collapsible
                  onResize={handleFileTreeResize}
                  className={cn(
                    'transition-all duration-300 ease-in-out',
                    !isFileTreeVisible && 'opacity-0'
                  )}
                >
                  <div className="h-full overflow-hidden border-r border-border bg-card">
                    {fileTree}
                  </div>
                </Panel>
                <PanelResizeHandle className="w-1 hover:w-2 bg-border hover:bg-primary/50 transition-all duration-150" />
              </>
            )}

            {/* Editor Panel (flex) */}
            <Panel minSize={20} className="flex-1">
              <div className="h-full overflow-hidden bg-background">
                {editor || (
                  <div className="flex items-center justify-center h-full text-muted-foreground">
                    No editor content
                  </div>
                )}
              </div>
            </Panel>

            {/* Chat Sidebar Panel */}
            {chatSidebar && (
              <>
                <PanelResizeHandle className="w-1 hover:w-2 bg-border hover:bg-primary/50 transition-all duration-150" />
                <Panel
                  ref={chatPanelRef}
                  defaultSize={chatSize}
                  minSize={15}
                  maxSize={40}
                  collapsible
                  onResize={handleChatResize}
                  className={cn(
                    'transition-all duration-300 ease-in-out',
                    !isChatVisible && 'opacity-0'
                  )}
                >
                  <div className="h-full overflow-hidden border-l border-border bg-card">
                    {chatSidebar}
                  </div>
                </Panel>
              </>
            )}
          </PanelGroup>
        </Panel>

        {/* Terminal Panel (bottom) */}
        {terminal && (
          <>
            <PanelResizeHandle className="h-1 hover:h-2 bg-border hover:bg-primary/50 transition-all duration-150" />
            <Panel
              ref={terminalPanelRef}
              defaultSize={terminalSize}
              minSize={10}
              maxSize={50}
              collapsible
              onResize={handleTerminalResize}
              className={cn(
                'transition-all duration-300 ease-in-out',
                !isTerminalVisible && 'opacity-0'
              )}
            >
              <div className="h-full overflow-hidden border-t border-border bg-card">
                {terminal}
              </div>
            </Panel>
          </>
        )}
      </PanelGroup>
    </div>
  );
}
