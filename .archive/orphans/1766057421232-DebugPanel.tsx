/**
 * Debug Panel Component
 *
 * Displays:
 * - Network request logs
 * - Error logs
 * - System information
 * - Export/copy functionality
 */

import { useState, useEffect } from 'react';
import { debugManager, getDebugInfo, copyToClipboard } from '../lib/debug-utils';
import { elementPicker, ElementPicker } from '../lib/element-picker';
import type { ElementInfo } from '../lib/element-picker';
import { DaemonMonitor } from './debug/DaemonMonitor';
import { RedisInspector } from './debug/RedisInspector';
import { PerformanceDashboard } from './debug/PerformanceDashboard';

interface DebugPanelProps {
  chatWidth?: number;
  isChatOpen?: boolean;
}

export function DebugPanel({ chatWidth = 0, isChatOpen = false }: DebugPanelProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [tab, setTab] = useState<'network' | 'errors' | 'system' | 'picker' | 'daemons' | 'redis' | 'performance'>('network');
  const [networkLogs, setNetworkLogs] = useState(debugManager.getNetworkLogs());
  const [errorLogs, setErrorLogs] = useState(debugManager.getErrorLogs());
  const [copied, setCopied] = useState(false);
  const [pickerActive, setPickerActive] = useState(false);
  const [selectedElementInfo, setSelectedElementInfo] = useState<ElementInfo | null>(null);

  // Refresh logs every 2 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      setNetworkLogs(debugManager.getNetworkLogs());
      setErrorLogs(debugManager.getErrorLogs());
    }, 2000);

    return () => clearInterval(interval);
  }, []);

  const handleCopyAll = async () => {
    const success = await debugManager.copyLogsToClipboard();
    if (success) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleCopyDebugInfo = async () => {
    const info = JSON.stringify(getDebugInfo(), null, 2);
    const success = await copyToClipboard(info);
    if (success) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleClear = () => {
    debugManager.clearLogs();
    setNetworkLogs([]);
    setErrorLogs([]);
  };

  const handleStartPicker = () => {
    setPickerActive(true);
    elementPicker.start((info) => {
      setSelectedElementInfo(info);
      setPickerActive(false);
      setTab('picker');
    });
  };

  const handleStopPicker = () => {
    elementPicker.stop();
    setPickerActive(false);
  };

  const handleCopyElementInfo = async () => {
    if (!selectedElementInfo) return;
    try {
      await ElementPicker.copyElementInfo(selectedElementInfo);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      // [REMOVED] console.error('Failed to copy element info:', error);
    }
  };

  const handleCopyWSLPath = async () => {
    if (!selectedElementInfo?.wslPath) return;
    try {
      await ElementPicker.copyWSLPath(selectedElementInfo.wslPath);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      // [REMOVED] console.error('Failed to copy WSL path:', error);
    }
  };

  const handleDownloadScreenshot = () => {
    if (!selectedElementInfo?.screenshot) return;
    const link = document.createElement('a');
    link.href = selectedElementInfo.screenshot;
    link.download = `element-screenshot-${Date.now()}.png`;
    link.click();
  };

  // Fallback copy function using execCommand (works in more browsers)
  const copyTextToClipboard = (text: string): boolean => {
    // Create a temporary textarea element
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    textarea.style.top = '0';
    document.body.appendChild(textarea);

    try {
      // Select and copy the text
      textarea.select();
      textarea.setSelectionRange(0, textarea.value.length);
      const successful = document.execCommand('copy');
      document.body.removeChild(textarea);
      return successful;
    } catch (error) {
      // [REMOVED] console.error('Fallback copy failed:', error);
      document.body.removeChild(textarea);
      return false;
    }
  };

  // Individual copy functions for each element property
  const handleCopyField = async (fieldName: string, value: string) => {
    try {
      // Try modern Clipboard API first
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(value);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      } else {
        // Fallback to execCommand
        const success = copyTextToClipboard(value);
        if (success) {
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        } else {
          alert(`Failed to copy ${fieldName}. Please copy manually: ${value}`);
        }
      }
    } catch (error) {
      // [REMOVED] console.error(`Failed to copy ${fieldName}:`, error);
      // Try fallback one more time
      const success = copyTextToClipboard(value);
      if (success) {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      } else {
        alert(`Failed to copy ${fieldName}. Please copy manually.`);
      }
    }
  };

  // Download screenshot as file (clipboard image copy not supported in this browser)
  const handleDownloadScreenshotImage = () => {
    if (!selectedElementInfo?.screenshot) return;
    const link = document.createElement('a');
    link.href = selectedElementInfo.screenshot;
    link.download = selectedElementInfo.screenshotPath || `element-screenshot-${Date.now()}.png`;
    link.click();
  };

  // Cleanup picker on unmount
  useEffect(() => {
    return () => {
      if (pickerActive) {
        elementPicker.stop();
      }
    };
  }, [pickerActive]);

  // Calculate effective right position considering chat panel
  // Ensure chatWidth is a valid number, default to 0
  const safeChatWidth = typeof chatWidth === 'number' && !isNaN(chatWidth) ? chatWidth : 0;
  const effectiveChatWidth = isChatOpen ? safeChatWidth : 0;
  const buttonRightPosition = effectiveChatWidth + 16; // 16px = 1rem padding

  if (!isOpen) {
    return (
      <div
        className="fixed z-50"
        style={{
          // Position to the LEFT of ReactQueryDevtools button (horizontal layout)
          // DevTools button is at right: 16px, ~48px wide, add 12px gap
          right: `${buttonRightPosition + 60}px`,
          bottom: '16px',
        }}
      >
        {/* Debug Button - positioned left of TanStack Query DevTools button with 12px gap */}
        <button
          onClick={() => setIsOpen(true)}
          className="bg-gray-800 text-white px-4 py-2 rounded-full shadow-lg hover:bg-gray-700 transition-all min-w-[48px] min-h-[48px] flex items-center justify-center"
          title="Open Debug Panel"
        >
          🔧 Debug
        </button>
      </div>
    );
  }

  return (
    <div
      className="fixed bottom-0 w-full md:w-2/3 lg:w-1/2 h-96 bg-gray-900 shadow-2xl border-t-4 border-blue-500 z-50 flex flex-col transition-all"
      style={{ right: `${effectiveChatWidth}px` }}
    >
      {/* Header */}
      <div className="bg-gray-800 text-white px-4 py-2 flex flex-col gap-2">
        {/* Top Row: Title and Action Buttons */}
        <div className="flex items-center justify-between">
          <span className="font-bold text-lg">🔧 Debug Panel</span>
          <div className="flex items-center gap-2">
            {/* Picker button - Always visible */}
            {!pickerActive ? (
              <button
                onClick={handleStartPicker}
                className="px-3 py-1 bg-purple-600 hover:bg-purple-500 rounded text-sm"
                title="Start Element Picker"
              >
                🎯 Pick Element
              </button>
            ) : (
              <button
                onClick={handleStopPicker}
                className="px-3 py-1 bg-red-600 hover:bg-red-500 rounded text-sm animate-pulse"
                title="Stop Element Picker (ESC)"
              >
                ⏹ Stop Picker
              </button>
            )}
            <button
              onClick={handleCopyAll}
              className="px-3 py-1 bg-blue-600 hover:bg-blue-500 rounded text-sm"
              title="Copy all logs"
            >
              {copied ? '✓ Copied!' : '📋 Copy'}
            </button>
            <button
              onClick={handleClear}
              className="px-3 py-1 bg-yellow-600 hover:bg-yellow-500 rounded text-sm"
              title="Clear logs"
            >
              🗑️ Clear
            </button>
            <button
              onClick={() => setIsOpen(false)}
              className="px-3 py-1 bg-red-600 hover:bg-red-500 rounded text-sm font-bold"
              title="Close Debug Panel"
            >
              ✕ Close
            </button>
          </div>
        </div>

        {/* Bottom Row: Tab Buttons */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          <button
            onClick={() => setTab('network')}
            className={`px-3 py-1 rounded text-sm whitespace-nowrap ${
              tab === 'network' ? 'bg-blue-600' : 'bg-gray-700 hover:bg-gray-600'
            }`}
          >
            📡 Network ({networkLogs.length})
          </button>
          <button
            onClick={() => setTab('errors')}
            className={`px-3 py-1 rounded text-sm whitespace-nowrap ${
              tab === 'errors' ? 'bg-red-600' : 'bg-gray-700 hover:bg-gray-600'
            }`}
          >
            ❌ Errors ({errorLogs.length})
          </button>
          <button
            onClick={() => setTab('system')}
            className={`px-3 py-1 rounded text-sm whitespace-nowrap ${
              tab === 'system' ? 'bg-green-600' : 'bg-gray-700 hover:bg-gray-600'
            }`}
          >
            💻 System
          </button>
          <button
            onClick={() => setTab('picker')}
            className={`px-3 py-1 rounded text-sm whitespace-nowrap ${
              tab === 'picker' ? 'bg-purple-600' : 'bg-gray-700 hover:bg-gray-600'
            }`}
          >
            🎯 Picker
          </button>
          <button
            onClick={() => setTab('daemons')}
            className={`px-3 py-1 rounded text-sm whitespace-nowrap ${
              tab === 'daemons' ? 'bg-yellow-600' : 'bg-gray-700 hover:bg-gray-600'
            }`}
          >
            🤖 Daemons
          </button>
          <button
            onClick={() => setTab('redis')}
            className={`px-3 py-1 rounded text-sm whitespace-nowrap ${
              tab === 'redis' ? 'bg-orange-600' : 'bg-gray-700 hover:bg-gray-600'
            }`}
          >
            🔑 Redis
          </button>
          <button
            onClick={() => setTab('performance')}
            className={`px-3 py-1 rounded text-sm whitespace-nowrap ${
              tab === 'performance' ? 'bg-pink-600' : 'bg-gray-700 hover:bg-gray-600'
            }`}
          >
            📊 Performance
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto p-4 bg-gray-800">
        {tab === 'network' && (
          <div className="space-y-2">
            {networkLogs.length === 0 ? (
              <div className="text-gray-500 text-center py-8">No network requests logged</div>
            ) : (
              networkLogs.map((log, i) => (
                <div key={i} className="bg-gray-800 border-gray-700 border rounded p-3 text-sm">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-1 rounded text-xs font-mono font-bold ${
                          log.method === 'GET'
                            ? 'bg-blue-600 text-white'
                            : log.method === 'POST'
                            ? 'bg-green-600 text-white'
                            : log.method === 'DELETE'
                            ? 'bg-red-600 text-white'
                            : 'bg-gray-600 text-white'
                        }`}
                      >
                        {log.method}
                      </span>
                      <span className="font-mono text-xs text-gray-300">
                        {new Date(log.timestamp).toLocaleTimeString()}
                      </span>
                      {log.duration && (
                        <span className="text-xs text-gray-400">{log.duration}ms</span>
                      )}
                    </div>
                    {log.status && (
                      <span
                        className={`px-2 py-1 rounded text-xs font-mono font-bold ${
                          log.status >= 200 && log.status < 300
                            ? 'bg-green-600 text-white'
                            : log.status >= 400
                            ? 'bg-red-600 text-white'
                            : 'bg-yellow-600 text-white'
                        }`}
                      >
                        {log.status}
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-mono text-gray-300 break-all">{log.url}</div>
                  {log.error && (
                    <div className="mt-2 text-xs text-red-600 bg-red-900 p-2 rounded">
                      {log.error}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'errors' && (
          <div className="space-y-3">
            {errorLogs.length === 0 ? (
              <div className="text-gray-500 text-center py-8">No errors logged</div>
            ) : (
              errorLogs.map((log, i) => (
                <div key={i} className="bg-red-900 border-l-4 border-red-500 rounded-r p-4 text-sm shadow-sm">
                  {/* Header with timestamp and context */}
                  <div className="flex items-center justify-between mb-3 pb-2 border-b border-red-200">
                    <div className="flex items-center gap-2">
                      <span className="text-2xl">🔴</span>
                      <span className="font-mono text-xs text-gray-400">
                        {new Date(log.timestamp).toLocaleString()}
                      </span>
                    </div>
                    {log.context && (
                      <span className="text-xs bg-red-600 text-white px-3 py-1 rounded-full font-semibold">
                        {log.context}
                      </span>
                    )}
                  </div>

                  {/* Error Message */}
                  <div className="text-red-900 font-semibold mb-3 text-base">{log.message}</div>

                  {/* Error Type/Name */}
                  {log.error && log.error.name && (
                    <div className="mb-2">
                      <span className="text-xs font-semibold text-gray-400">Error Type:</span>
                      <span className="ml-2 text-xs bg-red-200 text-red-800 px-2 py-0.5 rounded">
                        {log.error.name}
                      </span>
                    </div>
                  )}

                  {/* Stack Trace */}
                  {log.stack && (
                    <div className="mb-3">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-xs font-semibold text-gray-300">Stack Trace:</span>
                      </div>
                      <pre className="text-xs bg-gray-900 text-green-400 p-3 rounded overflow-auto max-h-48 font-mono">
                        {log.stack}
                      </pre>
                    </div>
                  )}

                  {/* Additional Details */}
                  {log.details && (
                    <div className="mb-2">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-xs font-semibold text-gray-300">Additional Details:</span>
                      </div>
                      <pre className="text-xs bg-white border border-gray-600 p-3 rounded overflow-auto max-h-48">
                        {JSON.stringify(log.details, null, 2)}
                      </pre>
                    </div>
                  )}

                  {/* Error Object Full Details (if available) */}
                  {log.error && Object.keys(log.error).length > 1 && (
                    <details className="mt-3 cursor-pointer">
                      <summary className="text-xs font-semibold text-gray-300 hover:text-gray-100">
                        🔍 Full Error Object
                      </summary>
                      <pre className="text-xs bg-gray-700 border border-gray-600 p-3 rounded overflow-auto max-h-64 mt-2">
                        {JSON.stringify(log.error, null, 2)}
                      </pre>
                    </details>
                  )}

                  {/* Copy button for individual error */}
                  <button
                    onClick={async () => {
                      const errorText = `
=== ERROR LOG ===
Time: ${new Date(log.timestamp).toLocaleString()}
Context: ${log.context || 'N/A'}
Message: ${log.message}
${log.stack ? `\nStack:\n${log.stack}` : ''}
${log.details ? `\nDetails:\n${JSON.stringify(log.details, null, 2)}` : ''}
${log.error ? `\nFull Error:\n${JSON.stringify(log.error, null, 2)}` : ''}
                      `.trim();
                      await copyToClipboard(errorText);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                    }}
                    className="mt-3 px-3 py-1 bg-red-600 hover:bg-red-700 text-white rounded text-xs"
                    title="Copy this error"
                  >
                    {copied ? '✓ Copied!' : '📋 Copy Error'}
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'system' && (
          <div className="space-y-4">
            <div className="bg-gray-800 border-gray-700 border rounded p-4">
              <h3 className="font-bold mb-2">System Information</h3>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div className="text-gray-400">User Agent:</div>
                <div className="font-mono text-xs break-all">{navigator.userAgent}</div>
                <div className="text-gray-400">URL:</div>
                <div className="font-mono text-xs break-all">{window.location.href}</div>
                <div className="text-gray-400">Viewport:</div>
                <div className="font-mono text-xs">
                  {window.innerWidth} × {window.innerHeight}
                </div>
                <div className="text-gray-400">Timestamp:</div>
                <div className="font-mono text-xs">{new Date().toISOString()}</div>
              </div>
            </div>

            <div className="bg-gray-800 border-gray-700 border rounded p-4">
              <h3 className="font-bold mb-2">Console Commands</h3>
              <div className="space-y-2 text-sm font-mono bg-gray-800 p-3 rounded">
                <div>window.debugManager - Access debug manager</div>
                <div>window.getDebugInfo() - Get debug info</div>
                <div>window.copyDebugInfo() - Copy debug info to clipboard</div>
              </div>
            </div>

            <button
              onClick={handleCopyDebugInfo}
              className="w-full px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-500"
            >
              {copied ? '✓ Copied Debug Info!' : '📋 Copy Debug Info to Clipboard'}
            </button>
          </div>
        )}

        {tab === 'picker' && (
          <div className="space-y-4">
            {pickerActive ? (
              <div className="bg-purple-900 border-2 border-purple-500 rounded p-6 text-center">
                <div className="text-4xl mb-4">🎯</div>
                <h3 className="text-xl font-bold text-purple-900 mb-2">Element Picker Active</h3>
                <p className="text-purple-700 mb-4">
                  Hover over any element on the page and click to select it.
                  <br />
                  Press <kbd className="px-2 py-1 bg-gray-800 text-white rounded text-xs">ESC</kbd> to cancel.
                </p>
              </div>
            ) : selectedElementInfo ? (
              <div className="space-y-4">
                <div className="bg-gray-800 border-gray-700 border rounded p-4">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-bold text-lg">Selected Element</h3>
                    <div className="flex gap-2">
                      <button
                        onClick={handleCopyElementInfo}
                        className="px-3 py-1 bg-blue-600 text-white rounded hover:bg-blue-500 text-sm"
                        title="Copy all element info as JSON"
                      >
                        {copied ? '✓ Copied!' : '📋 Copy All'}
                      </button>
                    </div>
                  </div>

                  {/* Screenshot Preview */}
                  {selectedElementInfo.screenshot && (
                    <div className="mb-4">
                      <div className="flex items-center justify-between mb-2">
                        <label className="font-semibold text-sm text-gray-300">
                          📸 Element Screenshot:
                        </label>
                        <button
                          onClick={handleDownloadScreenshotImage}
                          className="px-3 py-1 bg-green-600 text-white rounded text-sm hover:bg-green-500"
                          title="Download screenshot image"
                        >
                          💾 Download Image
                        </button>
                      </div>
                      <div className="border rounded p-2 bg-gray-800 mb-2">
                        <img
                          src={selectedElementInfo.screenshot}
                          alt="Element Screenshot"
                          className="max-w-full h-auto rounded shadow-lg"
                        />
                      </div>

                      {/* Screenshot Paths Section */}
                      {selectedElementInfo.screenshotPaths && (
                        <div className="space-y-2 bg-gray-700 p-3 rounded">
                          <div className="text-xs font-semibold text-gray-300 mb-2">
                            📁 Screenshot File Paths (실제 다운로드 파일):
                          </div>

                          {/* Browser Download Filename (MOST IMPORTANT) */}
                          <div className="space-y-1 bg-green-900 bg-opacity-30 p-2 rounded border-2 border-green-600">
                            <label className="text-xs text-green-300 font-bold flex items-center gap-1">
                              <span>⭐</span>
                              <span>실제 파일명 (Browser Download):</span>
                            </label>
                            <div className="flex items-center gap-2">
                              <div className="flex-1 font-mono text-sm bg-gray-800 border border-green-600 p-2 rounded font-bold text-green-200">
                                {selectedElementInfo.screenshotPaths.filename}
                              </div>
                              <button
                                onClick={() => handleCopyField('Browser Download Filename', selectedElementInfo.screenshotPaths!.filename)}
                                className="px-3 py-2 bg-green-600 text-white rounded text-xs hover:bg-green-500 flex-shrink-0 font-bold"
                                title="Copy actual downloaded filename"
                              >
                                📋 복사
                              </button>
                            </div>
                          </div>

                          {/* Windows Download Path (Custom) */}
                          <div className="space-y-1">
                            <label className="text-xs text-gray-400">Windows Path (Custom Download):</label>
                            <div className="flex items-center gap-2">
                              <div className="flex-1 font-mono text-xs bg-purple-900 border border-purple-700 p-2 rounded break-all">
                                {selectedElementInfo.screenshotPaths.windowsDownload}
                              </div>
                              <button
                                onClick={() => handleCopyField('Windows Download Path', selectedElementInfo.screenshotPaths!.windowsDownload)}
                                className="px-2 py-1 bg-purple-600 text-white rounded text-xs hover:bg-purple-500 flex-shrink-0"
                                title="Copy Windows download path"
                              >
                                📋
                              </button>
                            </div>
                          </div>

                          {/* WSL Download Path (Custom) */}
                          <div className="space-y-1">
                            <label className="text-xs text-gray-400">WSL Path (Custom Download):</label>
                            <div className="flex items-center gap-2">
                              <div className="flex-1 font-mono text-xs bg-green-900 border border-green-700 p-2 rounded break-all">
                                {selectedElementInfo.screenshotPaths.wslDownload}
                              </div>
                              <button
                                onClick={() => handleCopyField('WSL Download Path', selectedElementInfo.screenshotPaths!.wslDownload)}
                                className="px-2 py-1 bg-green-600 text-white rounded text-xs hover:bg-green-500 flex-shrink-0"
                                title="Copy WSL download path"
                              >
                                📋
                              </button>
                            </div>
                          </div>

                          {/* Windows Default Downloads */}
                          <div className="space-y-1">
                            <label className="text-xs text-gray-400">Windows Path (Default Downloads):</label>
                            <div className="flex items-center gap-2">
                              <div className="flex-1 font-mono text-xs bg-yellow-900 border border-yellow-700 p-2 rounded break-all">
                                {selectedElementInfo.screenshotPaths.windowsDefault}
                              </div>
                              <button
                                onClick={() => handleCopyField('Windows Default Path', selectedElementInfo.screenshotPaths!.windowsDefault)}
                                className="px-2 py-1 bg-yellow-600 text-white rounded text-xs hover:bg-yellow-500 flex-shrink-0"
                                title="Copy Windows default path"
                              >
                                📋
                              </button>
                            </div>
                          </div>

                          {/* WSL Default Downloads */}
                          <div className="space-y-1">
                            <label className="text-xs text-gray-400">WSL Path (Default Downloads):</label>
                            <div className="flex items-center gap-2">
                              <div className="flex-1 font-mono text-xs bg-cyan-900 border border-cyan-700 p-2 rounded break-all">
                                {selectedElementInfo.screenshotPaths.wslDefault}
                              </div>
                              <button
                                onClick={() => handleCopyField('WSL Default Path', selectedElementInfo.screenshotPaths!.wslDefault)}
                                className="px-2 py-1 bg-cyan-600 text-white rounded text-xs hover:bg-cyan-500 flex-shrink-0"
                                title="Copy WSL default path"
                              >
                                📋
                              </button>
                            </div>
                          </div>

                          <div className="text-xs text-yellow-200 bg-yellow-900 bg-opacity-40 mt-2 p-3 rounded border border-yellow-600">
                            <div className="font-bold mb-1">💡 실제 저장 위치:</div>
                            <div className="space-y-1 ml-4">
                              <div>✅ <strong>파일명 형식:</strong> YYYY-MM-DD HH MM SS.png (예: 2025-11-19 09 59 01.png)</div>
                              <div>✅ <strong>저장 경로:</strong> G:\01_downloads\00_chrome\ (또는 기본 Downloads 폴더)</div>
                              <div>✅ <strong>확인 방법:</strong> 위의 "실제 파일명"을 복사해서 탐색기에서 검색하세요</div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* WSL Path */}
                  {selectedElementInfo.wslPath && (
                    <div className="mb-4">
                      <label className="font-semibold text-sm text-gray-300 block mb-1">
                        📁 WSL Path:
                      </label>
                      <div className="font-mono text-xs bg-green-900 border border-green-700 p-2 rounded break-all flex items-center justify-between">
                        <span className="text-green-200">{selectedElementInfo.wslPath}</span>
                        <button
                          onClick={handleCopyWSLPath}
                          className="ml-2 px-2 py-1 bg-green-600 text-white rounded text-xs hover:bg-green-9000 flex-shrink-0"
                          title="Copy WSL Path"
                        >
                          📋
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Element Basic Info */}
                  <div className="mb-4 p-3 bg-gray-800 rounded space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-gray-300">Tag Name:</span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm text-blue-600">{selectedElementInfo.tagName}</span>
                        <button
                          onClick={() => handleCopyField('Tag Name', selectedElementInfo.tagName)}
                          className="px-2 py-1 bg-gray-600 text-white rounded text-xs hover:bg-gray-8000"
                          title="Copy tag name"
                        >
                          📋
                        </button>
                      </div>
                    </div>
                    {selectedElementInfo.id && (
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-gray-300">ID:</span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm text-green-600">{selectedElementInfo.id}</span>
                          <button
                            onClick={() => handleCopyField('ID', selectedElementInfo.id!)}
                            className="px-2 py-1 bg-gray-600 text-white rounded text-xs hover:bg-gray-8000"
                            title="Copy ID"
                          >
                            📋
                          </button>
                        </div>
                      </div>
                    )}
                    {selectedElementInfo.classes.length > 0 && (
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-gray-300">Classes:</span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm text-purple-600">{selectedElementInfo.classes.join(' ')}</span>
                          <button
                            onClick={() => handleCopyField('Classes', selectedElementInfo.classes.join(' '))}
                            className="px-2 py-1 bg-gray-600 text-white rounded text-xs hover:bg-gray-8000"
                            title="Copy classes"
                          >
                            📋
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* CSS Selector */}
                  <div className="mb-4">
                    <label className="font-semibold text-sm text-gray-300 block mb-1">
                      CSS Selector:
                    </label>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 font-mono text-xs bg-gray-700 p-2 rounded break-all">
                        {selectedElementInfo.cssSelector}
                      </div>
                      <button
                        onClick={() => handleCopyField('CSS Selector', selectedElementInfo.cssSelector)}
                        className="px-2 py-1 bg-gray-600 text-white rounded text-xs hover:bg-gray-8000 flex-shrink-0"
                        title="Copy CSS Selector"
                      >
                        📋
                      </button>
                    </div>
                  </div>

                  {/* XPath */}
                  <div className="mb-4">
                    <label className="font-semibold text-sm text-gray-300 block mb-1">XPath:</label>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 font-mono text-xs bg-gray-700 p-2 rounded break-all">
                        {selectedElementInfo.xpath}
                      </div>
                      <button
                        onClick={() => handleCopyField('XPath', selectedElementInfo.xpath)}
                        className="px-2 py-1 bg-gray-600 text-white rounded text-xs hover:bg-gray-8000 flex-shrink-0"
                        title="Copy XPath"
                      >
                        📋
                      </button>
                    </div>
                  </div>

                  {/* Dimensions */}
                  <div className="mb-4">
                    <label className="font-semibold text-sm text-gray-300 block mb-1">
                      Dimensions:
                    </label>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="bg-gray-700 p-2 rounded">
                        <span className="text-gray-400">Size:</span>{' '}
                        <span className="font-mono">
                          {selectedElementInfo.dimensions.width.toFixed(0)}px ×{' '}
                          {selectedElementInfo.dimensions.height.toFixed(0)}px
                        </span>
                      </div>
                      <div className="bg-gray-700 p-2 rounded">
                        <span className="text-gray-400">Position:</span>{' '}
                        <span className="font-mono">
                          ({selectedElementInfo.dimensions.left.toFixed(0)},{' '}
                          {selectedElementInfo.dimensions.top.toFixed(0)})
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Text Content */}
                  {selectedElementInfo.text && (
                    <div className="mb-4">
                      <label className="font-semibold text-sm text-gray-300 block mb-1">
                        Text Content:
                      </label>
                      <div className="flex items-start gap-2">
                        <div className="flex-1 text-xs bg-gray-700 p-2 rounded">
                          {selectedElementInfo.text}
                        </div>
                        <button
                          onClick={() => handleCopyField('Text Content', selectedElementInfo.text!)}
                          className="px-2 py-1 bg-gray-600 text-white rounded text-xs hover:bg-gray-8000 flex-shrink-0"
                          title="Copy text content"
                        >
                          📋
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Attributes */}
                  {Object.keys(selectedElementInfo.attributes).length > 0 && (
                    <div className="mb-4">
                      <label className="font-semibold text-sm text-gray-300 block mb-1">
                        Attributes:
                      </label>
                      <div className="text-xs bg-gray-700 p-2 rounded space-y-1 max-h-40 overflow-auto">
                        {Object.entries(selectedElementInfo.attributes).map(([key, value]) => (
                          <div key={key} className="flex items-center justify-between gap-2 font-mono">
                            <div className="flex-1">
                              <span className="text-blue-600">{key}</span>
                              <span className="text-gray-500">="</span>
                              <span className="text-green-600">{value}</span>
                              <span className="text-gray-500">"</span>
                            </div>
                            <button
                              onClick={() => handleCopyField(`Attribute ${key}`, value)}
                              className="px-1 py-0.5 bg-gray-600 text-white rounded text-xs hover:bg-gray-8000 flex-shrink-0"
                              title={`Copy ${key} value`}
                            >
                              📋
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Computed Styles */}
                  {selectedElementInfo.computedStyles && (
                    <div className="mb-4">
                      <label className="font-semibold text-sm text-gray-300 block mb-1">
                        Key Styles:
                      </label>
                      <div className="text-xs bg-gray-700 p-2 rounded space-y-1 max-h-40 overflow-auto">
                        {Object.entries(selectedElementInfo.computedStyles).map(([key, value]) => (
                          <div key={key} className="font-mono">
                            <span className="text-purple-600">{key}</span>
                            <span className="text-gray-500">: </span>
                            <span className="text-orange-600">{value}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Outer HTML */}
                  {selectedElementInfo.outerHTML && (
                    <div className="mb-4">
                      <label className="font-semibold text-sm text-gray-300 block mb-1">
                        Outer HTML:
                      </label>
                      <div className="flex items-start gap-2">
                        <pre className="flex-1 text-xs bg-gray-700 p-2 rounded overflow-x-auto max-h-60 overflow-y-auto">
                          <code className="text-blue-700">{selectedElementInfo.outerHTML}</code>
                        </pre>
                        <button
                          onClick={() => handleCopyField('Outer HTML', selectedElementInfo.outerHTML!)}
                          className="px-2 py-1 bg-gray-600 text-white rounded text-xs hover:bg-gray-8000 flex-shrink-0"
                          title="Copy outer HTML"
                        >
                          📋
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Inner HTML */}
                  {selectedElementInfo.innerHTML && selectedElementInfo.innerHTML.trim() && (
                    <div className="mb-4">
                      <label className="font-semibold text-sm text-gray-300 block mb-1">
                        Inner HTML:
                      </label>
                      <div className="flex items-start gap-2">
                        <pre className="flex-1 text-xs bg-gray-700 p-2 rounded overflow-x-auto max-h-60 overflow-y-auto">
                          <code className="text-green-700">{selectedElementInfo.innerHTML}</code>
                        </pre>
                        <button
                          onClick={() => handleCopyField('Inner HTML', selectedElementInfo.innerHTML!)}
                          className="px-2 py-1 bg-gray-600 text-white rounded text-xs hover:bg-gray-8000 flex-shrink-0"
                          title="Copy inner HTML"
                        >
                          📋
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <button
                  onClick={handleStartPicker}
                  className="w-full px-4 py-2 bg-purple-600 text-white rounded hover:bg-purple-9000"
                >
                  🎯 Pick Another Element
                </button>
              </div>
            ) : (
              <div className="bg-gray-800 border-gray-700 border rounded p-6 text-center">
                <div className="text-4xl mb-4">🎯</div>
                <h3 className="text-xl font-bold text-gray-100 mb-2">Element Picker</h3>
                <p className="text-gray-400 mb-4">
                  Click "Pick Element" to start selecting elements on the page.
                  <br />
                  You'll be able to view detailed information about any element.
                </p>
                <button
                  onClick={handleStartPicker}
                  className="px-6 py-3 bg-purple-600 text-white rounded hover:bg-purple-9000 font-medium"
                >
                  🎯 Start Element Picker
                </button>
              </div>
            )}
          </div>
        )}

        {tab === 'daemons' && (
          <DaemonMonitor />
        )}

        {tab === 'redis' && (
          <RedisInspector />
        )}

        {tab === 'performance' && (
          <PerformanceDashboard />
        )}
      </div>
    </div>
  );
}
