import React, { useState } from 'react';
import { TerminalTabs } from './TerminalTabs';
import { ResizableTerminal } from '../ResizableTerminal';

/**
 * Example component showing how to use TerminalTabs with ResizableTerminal
 * This demonstrates the integration of terminal components in NCO Dashboard
 */
export const TerminalExample: React.FC = () => {
  const [isOpen, setIsOpen] = useState(true);

  return (
    <div className="flex flex-col h-screen bg-gray-900">
      {/* Main Content Area */}
      <div className="flex-1 overflow-auto p-4">
        <div className="text-white">
          <h1 className="text-2xl font-bold mb-4">NCO Dashboard - Terminal Example</h1>
          <p className="text-gray-400 mb-4">
            This is an example showing the integrated terminal with tabs.
            The terminal is resizable and supports multiple tabs.
          </p>

          <div className="bg-gray-800 p-4 rounded-lg mb-4">
            <h2 className="text-lg font-semibold mb-2">Features</h2>
            <ul className="list-disc list-inside space-y-1 text-gray-300">
              <li>Multiple terminal tabs</li>
              <li>Resizable terminal panel</li>
              <li>WebSocket PTY backend integration</li>
              <li>Auto-reconnection on connection loss</li>
              <li>Tab close confirmation for running processes</li>
              <li>Clickable URLs in terminal output</li>
            </ul>
          </div>

          <div className="bg-gray-800 p-4 rounded-lg">
            <h2 className="text-lg font-semibold mb-2">Usage</h2>
            <ul className="list-disc list-inside space-y-1 text-gray-300">
              <li>Click the + button to create new terminal tabs</li>
              <li>Click on a tab to switch to it</li>
              <li>Hover over a tab and click X to close it</li>
              <li>Drag the top edge of the terminal to resize</li>
              <li>Use the maximize/minimize buttons in the header</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Resizable Terminal */}
      <ResizableTerminal
        defaultHeight={300}
        minHeight={100}
        maxHeight={800}
        onToggle={setIsOpen}
      >
        <TerminalTabs
          theme="dark"
          initialCwd="/mnt/d/NCO-Dashboard"
          maxTabs={5}
          onTabsChange={(tabs) => {
            console.log('Terminal tabs changed:', tabs);
          }}
        />
      </ResizableTerminal>
    </div>
  );
};

/**
 * Simpler example without ResizableTerminal wrapper
 */
export const SimpleTerminalExample: React.FC = () => {
  return (
    <div className="h-screen flex flex-col">
      <div className="bg-gray-800 p-4 border-b border-gray-700">
        <h1 className="text-white text-xl font-bold">Simple Terminal</h1>
      </div>
      <div className="flex-1">
        <TerminalTabs
          theme="dark"
          initialCwd="/mnt/d/NCO-Dashboard"
          maxTabs={10}
        />
      </div>
    </div>
  );
};

export default TerminalExample;
