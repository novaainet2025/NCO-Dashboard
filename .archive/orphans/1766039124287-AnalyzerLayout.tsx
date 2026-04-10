/**
 * AnalyzerLayout - IDE 스타일 멀티 패널 레이아웃
 */

import { ReactNode } from 'react';
import { Panel, PanelGroup, PanelResizeHandle } from 'react-resizable-panels';

interface AnalyzerLayoutProps {
  leftPanel?: ReactNode;
  centerPanel: ReactNode;
  rightPanel?: ReactNode;
  bottomPanel?: ReactNode;
  showLeftPanel?: boolean;
  showRightPanel?: boolean;
  showBottomPanel?: boolean;
  leftPanelSize?: number;
  rightPanelSize?: number;
  bottomPanelSize?: number;
}

export function AnalyzerLayout({
  leftPanel,
  centerPanel,
  rightPanel,
  bottomPanel,
  showLeftPanel = true,
  showRightPanel = true,
  showBottomPanel = true,
  leftPanelSize = 20,
  rightPanelSize = 30,
  bottomPanelSize = 10
}: AnalyzerLayoutProps) {
  return (
    <div className="h-full flex flex-col bg-gray-900">
      <PanelGroup direction="vertical" className="flex-1">
        {/* Main Area */}
        <Panel defaultSize={100 - bottomPanelSize} minSize={50}>
          <PanelGroup direction="horizontal" className="h-full">
            {/* Left Panel */}
            {showLeftPanel && leftPanel && (
              <>
                <Panel
                  defaultSize={leftPanelSize}
                  minSize={15}
                  maxSize={35}
                  className="bg-gray-800/50"
                >
                  {leftPanel}
                </Panel>
                <PanelResizeHandle className="w-1 bg-gray-700 hover:bg-blue-500 transition-colors cursor-col-resize" />
              </>
            )}

            {/* Center Panel */}
            <Panel
              defaultSize={showLeftPanel && showRightPanel ? 50 : (showLeftPanel || showRightPanel ? 70 : 100)}
              minSize={30}
            >
              {centerPanel}
            </Panel>

            {/* Right Panel */}
            {showRightPanel && rightPanel && (
              <>
                <PanelResizeHandle className="w-1 bg-gray-700 hover:bg-blue-500 transition-colors cursor-col-resize" />
                <Panel
                  defaultSize={rightPanelSize}
                  minSize={20}
                  maxSize={45}
                  className="bg-gray-800/50"
                >
                  {rightPanel}
                </Panel>
              </>
            )}
          </PanelGroup>
        </Panel>

        {/* Bottom Panel */}
        {showBottomPanel && bottomPanel && (
          <>
            <PanelResizeHandle className="h-1 bg-gray-700 hover:bg-blue-500 transition-colors cursor-row-resize" />
            <Panel
              defaultSize={bottomPanelSize}
              minSize={5}
              maxSize={20}
              className="bg-gray-800/80"
            >
              {bottomPanel}
            </Panel>
          </>
        )}
      </PanelGroup>
    </div>
  );
}
