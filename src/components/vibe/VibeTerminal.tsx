/**
 * VibeTerminal Component
 *
 * Integrated terminal for OpenVibe Studio.
 * Supports command execution and output display.
 */

import { memo, useRef, useEffect, useState, useCallback } from 'react';
import {
  Terminal,
  X,
  Plus,
  Maximize2,
  Minimize2,
  Square,
  Trash2,
  Copy,
  Check
} from 'lucide-react';
import { motion } from 'framer-motion';

import { vibeLogger } from '@/lib/logger';
interface VibeTerminalProps {
  output: string[];
  isRunning?: boolean;
  onCommand?: (command: string) => void;
  onKill?: () => void;
  onClear?: () => void;
  onResize?: (height: number) => void;
  onBugFix?: (errorMessage: string) => void;
  height?: number;
  minHeight?: number;
  maxHeight?: number;
  fillContainer?: boolean; // When true, fills 100% of parent container (for use inside Panel)
}

export const VibeTerminal = memo(function VibeTerminal({
  output = [],
  isRunning = false,
  onCommand,
  onKill,
  onClear,
  onResize,
  onBugFix,
  height = 200,
  minHeight = 100,
  maxHeight = 500,
  fillContainer = false
}: VibeTerminalProps) {
  const [inputValue, setInputValue] = useState('');
  const [isMaximized, setIsMaximized] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [commandHistory, setCommandHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);

  // Detect errors in output for Bug Fix button
  const detectedErrors = output.filter(line =>
    line.includes('error') || line.includes('Error') || line.includes('ERR!') ||
    line.includes('failed') || line.includes('Failed') || line.includes('FAILED')
  );
  const hasErrors = detectedErrors.length > 0;

  const terminalRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const resizeRef = useRef<HTMLDivElement>(null);
  const isResizingRef = useRef(false);
  const startYRef = useRef(0);
  const startHeightRef = useRef(0);

  // Auto-scroll to bottom on new output
  useEffect(() => {
    if (terminalRef.current) {
      terminalRef.current.scrollTop = terminalRef.current.scrollHeight;
    }
  }, [output]);

  // Handle command submission
  const handleSubmit = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim() || isRunning) return;

    const command = inputValue.trim();
    setCommandHistory(prev => [...prev, command]);
    setHistoryIndex(-1);
    onCommand?.(command);
    setInputValue('');
  }, [inputValue, isRunning, onCommand]);

  // Handle keyboard navigation
  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (commandHistory.length > 0) {
        const newIndex = historyIndex < commandHistory.length - 1 ? historyIndex + 1 : historyIndex;
        setHistoryIndex(newIndex);
        setInputValue(commandHistory[commandHistory.length - 1 - newIndex] || '');
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIndex > 0) {
        const newIndex = historyIndex - 1;
        setHistoryIndex(newIndex);
        setInputValue(commandHistory[commandHistory.length - 1 - newIndex] || '');
      } else if (historyIndex === 0) {
        setHistoryIndex(-1);
        setInputValue('');
      }
    } else if (e.key === 'c' && e.ctrlKey && isRunning) {
      onKill?.();
    }
  }, [commandHistory, historyIndex, isRunning, onKill]);

  // Copy output to clipboard
  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(output.join('\n'));
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    } catch (err) {
      vibeLogger.error('Failed to copy:', err);
    }
  }, [output]);

  // Resize handling
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizingRef.current) return;

      const delta = startYRef.current - e.clientY;
      const newHeight = Math.min(maxHeight, Math.max(minHeight, startHeightRef.current + delta));
      onResize?.(newHeight);
    };

    const handleMouseUp = () => {
      isResizingRef.current = false;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [minHeight, maxHeight, onResize]);

  const handleResizeStart = useCallback((e: React.MouseEvent) => {
    isResizingRef.current = true;
    startYRef.current = e.clientY;
    startHeightRef.current = height;
    document.body.style.cursor = 'ns-resize';
    document.body.style.userSelect = 'none';
  }, [height]);

  // Focus input when terminal is clicked
  const handleTerminalClick = useCallback(() => {
    inputRef.current?.focus();
  }, []);

  // Handle Bug Fix click
  const handleBugFix = useCallback(() => {
    if (onBugFix && detectedErrors.length > 0) {
      const errorSummary = detectedErrors.slice(-5).join('\n'); // Last 5 errors
      onBugFix(errorSummary);
    }
  }, [onBugFix, detectedErrors]);

  // When fillContainer is true, use h-full instead of fixed height
  const containerClass = fillContainer
    ? `flex flex-col bg-[#1e1e1e] h-full ${isMaximized ? 'fixed inset-0 z-50' : ''}`
    : `flex flex-col bg-[#1e1e1e] border-t border-border ${isMaximized ? 'fixed inset-0 z-50' : ''}`;

  const containerStyle = fillContainer && !isMaximized
    ? undefined
    : { height: isMaximized ? '100vh' : `${height}px` };

  return (
    <div
      className={containerClass}
      style={containerStyle}
    >
      {/* Resize Handle - only shown when NOT in fillContainer mode (Panel handles resizing otherwise) */}
      {!isMaximized && !fillContainer && (
        <div
          ref={resizeRef}
          onMouseDown={handleResizeStart}
          className="h-1 bg-transparent hover:bg-primary/50 cursor-ns-resize transition-colors"
        />
      )}

      {/* Header */}
      <div className="flex items-center justify-between px-3 py-1.5 bg-[#252526] border-b border-[#3c3c3c]">
        <div className="flex items-center gap-2">
          <Terminal className="w-4 h-4 text-green-400" />
          <span className="text-xs font-medium text-gray-300">터미널</span>
          {isRunning && (
            <span className="flex items-center gap-1 text-xs text-yellow-400">
              <span className="w-2 h-2 bg-yellow-400 rounded-full animate-pulse" />
              실행 중
            </span>
          )}
        </div>

        <div className="flex items-center gap-1">
          {/* Bug Fix Button - shows when errors detected */}
          {hasErrors && onBugFix && (
            <button
              onClick={handleBugFix}
              className="flex items-center gap-1 px-2 py-0.5 bg-red-500/20 hover:bg-red-500/30 text-red-400 rounded text-xs font-medium transition-colors animate-pulse"
              title="AI로 감지된 오류 자동 수정"
            >
              <span className="w-1.5 h-1.5 bg-red-400 rounded-full" />
              버그 수정 ({detectedErrors.length})
            </button>
          )}
          <button
            onClick={handleCopy}
            className="p-1 hover:bg-[#3c3c3c] rounded transition-colors"
            title="출력 복사"
          >
            {isCopied ? (
              <Check className="w-3.5 h-3.5 text-green-400" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-gray-400" />
            )}
          </button>
          <button
            onClick={onClear}
            className="p-1 hover:bg-[#3c3c3c] rounded transition-colors"
            title="지우기"
          >
            <Trash2 className="w-3.5 h-3.5 text-gray-400" />
          </button>
          {isRunning && (
            <button
              onClick={onKill}
              className="p-1 hover:bg-[#3c3c3c] rounded transition-colors"
              title="프로세스 종료 (Ctrl+C)"
            >
              <Square className="w-3.5 h-3.5 text-red-400" />
            </button>
          )}
          <button
            onClick={() => setIsMaximized(!isMaximized)}
            className="p-1 hover:bg-[#3c3c3c] rounded transition-colors"
            title={isMaximized ? '최소화' : '최대화'}
          >
            {isMaximized ? (
              <Minimize2 className="w-3.5 h-3.5 text-gray-400" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5 text-gray-400" />
            )}
          </button>
        </div>
      </div>

      {/* Output */}
      <div
        ref={terminalRef}
        onClick={handleTerminalClick}
        className="flex-1 overflow-y-auto p-3 font-mono text-sm text-gray-300 cursor-text"
      >
        {output.length === 0 ? (
          <div className="text-gray-500 text-xs">
            <p>OpenVibe Studio 터미널에 오신 것을 환영합니다</p>
            <p className="mt-1">명령을 입력하고 Enter를 눌러 실행하세요.</p>
          </div>
        ) : (
          output.map((line, index) => (
            <TerminalLine key={index} content={line} />
          ))
        )}

        {/* Input Line */}
        <form onSubmit={handleSubmit} className="flex items-center mt-1">
          <span className="text-green-400 mr-2">$</span>
          <input
            ref={inputRef}
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isRunning}
            className="flex-1 bg-transparent outline-none text-gray-300 disabled:opacity-50"
            placeholder={isRunning ? '명령 실행 중...' : '명령 입력...'}
            autoFocus
          />
        </form>
      </div>
    </div>
  );
});

// Terminal Line Component
const TerminalLine = memo(function TerminalLine({ content }: { content: string }) {
  // Detect line type and apply appropriate styling
  const getLineStyle = () => {
    if (content.startsWith('$')) {
      return 'text-green-400';
    }
    if (content.includes('error') || content.includes('Error') || content.includes('ERR!')) {
      return 'text-red-400';
    }
    if (content.includes('warning') || content.includes('Warning') || content.includes('WARN')) {
      return 'text-yellow-400';
    }
    if (content.includes('success') || content.includes('Success') || content.includes('✓')) {
      return 'text-green-400';
    }
    if (content.startsWith('→') || content.startsWith('➜')) {
      return 'text-cyan-400';
    }
    return 'text-gray-300';
  };

  // Parse ANSI codes (comprehensive)
  /* eslint-disable no-control-regex */
  const parseContent = (text: string) => {
    return text
      .replace(/\x1b\[[0-9;]*m/g, '')
      .replace(/\x1b\[[\d;]*[ABCDEFGHJKSTfnsu]/g, '')
      .replace(/\x1b\][^\x07]*(?:\x07|\x1b\\)/g, '')
      .replace(/\x1b[78]/g, '')
      .replace(/\r[^\n]*/g, '')
      .replace(/\x1b\[[\d;]*[a-zA-Z]/g, '')
      .replace(/\x1b/g, '')
      .replace(/\x00/g, '')
      .replace(/  +/g, ' ');
  };
  /* eslint-enable no-control-regex */

  return (
    <div className={`whitespace-pre-wrap ${getLineStyle()}`}>
      {parseContent(content)}
    </div>
  );
});

export default VibeTerminal;
