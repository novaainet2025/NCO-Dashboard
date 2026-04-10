/**
 * StreamingCodeBlock Component
 * Displays code blocks with Apply/Diff/Copy controls (Claude Code, Cursor style)
 *
 * Features:
 * - Syntax highlighting (basic)
 * - Line numbers
 * - Copy to clipboard
 * - Apply code (insert into file)
 * - Diff view (compare with existing)
 * - Streaming indicator for incomplete blocks
 */

import React, { memo, useState, useCallback } from 'react';
import {
  Copy,
  Check,
  Play,
  GitCompare,
  FileCode,
  ChevronDown,
  ChevronUp,
  Loader2,
  Terminal,
  ExternalLink,
} from 'lucide-react';

export interface StreamingCodeBlockProps {
  code: string;
  language: string;
  filePath?: string;
  isComplete?: boolean;
  isStreaming?: boolean;
  onApply?: (code: string, language: string, filePath?: string) => void;
  onDiff?: (code: string, language: string, filePath?: string) => void;
  onExecute?: (code: string, language: string) => void;
  className?: string;
}

// Language display names and colors
const LANGUAGE_CONFIG: Record<string, { name: string; color: string }> = {
  typescript: { name: 'TypeScript', color: 'text-blue-400' },
  javascript: { name: 'JavaScript', color: 'text-yellow-400' },
  tsx: { name: 'TSX', color: 'text-blue-400' },
  jsx: { name: 'JSX', color: 'text-yellow-400' },
  python: { name: 'Python', color: 'text-green-400' },
  rust: { name: 'Rust', color: 'text-orange-400' },
  go: { name: 'Go', color: 'text-cyan-400' },
  java: { name: 'Java', color: 'text-red-400' },
  cpp: { name: 'C++', color: 'text-blue-300' },
  c: { name: 'C', color: 'text-blue-300' },
  csharp: { name: 'C#', color: 'text-purple-400' },
  ruby: { name: 'Ruby', color: 'text-red-400' },
  php: { name: 'PHP', color: 'text-purple-300' },
  swift: { name: 'Swift', color: 'text-orange-400' },
  kotlin: { name: 'Kotlin', color: 'text-purple-400' },
  scala: { name: 'Scala', color: 'text-red-400' },
  html: { name: 'HTML', color: 'text-orange-400' },
  css: { name: 'CSS', color: 'text-blue-400' },
  scss: { name: 'SCSS', color: 'text-pink-400' },
  json: { name: 'JSON', color: 'text-yellow-300' },
  yaml: { name: 'YAML', color: 'text-yellow-300' },
  xml: { name: 'XML', color: 'text-orange-300' },
  markdown: { name: 'Markdown', color: 'text-gray-300' },
  md: { name: 'Markdown', color: 'text-gray-300' },
  bash: { name: 'Bash', color: 'text-green-300' },
  shell: { name: 'Shell', color: 'text-green-300' },
  sh: { name: 'Shell', color: 'text-green-300' },
  zsh: { name: 'Zsh', color: 'text-green-300' },
  powershell: { name: 'PowerShell', color: 'text-blue-300' },
  sql: { name: 'SQL', color: 'text-blue-400' },
  graphql: { name: 'GraphQL', color: 'text-pink-400' },
  dockerfile: { name: 'Dockerfile', color: 'text-blue-300' },
  text: { name: 'Text', color: 'text-gray-400' },
  plaintext: { name: 'Text', color: 'text-gray-400' },
};

// Check if language is executable
function isExecutable(language: string): boolean {
  const executableLanguages = [
    'bash', 'shell', 'sh', 'zsh', 'powershell',
    'javascript', 'typescript', 'python',
  ];
  return executableLanguages.includes(language.toLowerCase());
}

// Get language config
function getLanguageConfig(language: string): { name: string; color: string } {
  return LANGUAGE_CONFIG[language.toLowerCase()] || { name: language, color: 'text-gray-400' };
}

// Simple syntax highlighting (basic tokens)
function highlightCode(code: string, _language: string): React.ReactNode {
  // For now, just return the code as-is
  // In a real implementation, you'd use a library like Prism or highlight.js
  return code;
}

const StreamingCodeBlock = memo(function StreamingCodeBlock({
  code,
  language,
  filePath,
  isComplete = true,
  isStreaming = false,
  onApply,
  onDiff,
  onExecute,
  className = '',
}: StreamingCodeBlockProps) {
  const [copied, setCopied] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [showLineNumbers, setShowLineNumbers] = useState(true);

  const lines = code.split('\n');
  const lineCount = lines.length;
  const langConfig = getLanguageConfig(language);
  const executable = isExecutable(language);

  // Copy to clipboard
  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      // [REMOVED] console.error('Failed to copy:', error);
    }
  }, [code]);

  // Apply code
  const handleApply = useCallback(() => {
    if (onApply) {
      onApply(code, language, filePath);
    }
  }, [code, language, filePath, onApply]);

  // Diff code
  const handleDiff = useCallback(() => {
    if (onDiff) {
      onDiff(code, language, filePath);
    }
  }, [code, language, filePath, onDiff]);

  // Execute code
  const handleExecute = useCallback(() => {
    if (onExecute) {
      onExecute(code, language);
    }
  }, [code, language, onExecute]);

  // Toggle collapse
  const toggleCollapse = useCallback(() => {
    setIsCollapsed(!isCollapsed);
  }, [isCollapsed]);

  return (
    <div className={`rounded-lg overflow-hidden border border-border bg-[#1e1e1e] ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 bg-[#2d2d2d] border-b border-border">
        {/* Left: Language and file path */}
        <div className="flex items-center gap-2 min-w-0">
          <FileCode className="h-4 w-4 text-muted-foreground flex-shrink-0" />
          <span className={`text-xs font-medium ${langConfig.color}`}>
            {langConfig.name}
          </span>
          {filePath && (
            <>
              <span className="text-muted-foreground">•</span>
              <span className="text-xs text-muted-foreground truncate">
                {filePath}
              </span>
            </>
          )}
          {isStreaming && (
            <Loader2 className="h-3 w-3 text-blue-400 animate-spin ml-1" />
          )}
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-1">
          {/* Line count */}
          <span className="text-xs text-muted-foreground mr-2">
            {lineCount} line{lineCount !== 1 ? 's' : ''}
          </span>

          {/* Execute button (for shell/script) */}
          {executable && onExecute && (
            <button
              onClick={handleExecute}
              className="p-1.5 rounded hover:bg-white/10 text-muted-foreground hover:text-green-400 transition-colors"
              title="Execute"
            >
              <Terminal className="h-3.5 w-3.5" />
            </button>
          )}

          {/* Diff button */}
          {onDiff && (
            <button
              onClick={handleDiff}
              className="p-1.5 rounded hover:bg-white/10 text-muted-foreground hover:text-yellow-400 transition-colors"
              title="Compare with file"
            >
              <GitCompare className="h-3.5 w-3.5" />
            </button>
          )}

          {/* Apply button */}
          {onApply && (
            <button
              onClick={handleApply}
              className="p-1.5 rounded hover:bg-white/10 text-muted-foreground hover:text-blue-400 transition-colors"
              title="Apply to file"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </button>
          )}

          {/* Copy button */}
          <button
            onClick={handleCopy}
            className="p-1.5 rounded hover:bg-white/10 text-muted-foreground hover:text-white transition-colors"
            title={copied ? 'Copied!' : 'Copy'}
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-green-400" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
          </button>

          {/* Collapse button */}
          {lineCount > 10 && (
            <button
              onClick={toggleCollapse}
              className="p-1.5 rounded hover:bg-white/10 text-muted-foreground hover:text-white transition-colors"
              title={isCollapsed ? 'Expand' : 'Collapse'}
            >
              {isCollapsed ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronUp className="h-3.5 w-3.5" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Code content */}
      <div
        className={`overflow-x-auto ${
          isCollapsed ? 'max-h-24' : 'max-h-96'
        } overflow-y-auto transition-all duration-200`}
      >
        <pre className="p-0 m-0">
          <code className="text-sm font-mono">
            <table className="w-full border-collapse">
              <tbody>
                {lines.map((line, index) => (
                  <tr
                    key={index}
                    className="hover:bg-white/5 transition-colors"
                  >
                    {/* Line number */}
                    {showLineNumbers && (
                      <td className="select-none text-right pr-4 pl-3 py-0 text-muted-foreground text-xs w-10 align-top border-r border-border/50">
                        {index + 1}
                      </td>
                    )}
                    {/* Code line */}
                    <td className="pl-4 pr-4 py-0 whitespace-pre">
                      <span className="text-foreground">
                        {highlightCode(line, language)}
                      </span>
                      {/* Streaming cursor on last line */}
                      {isStreaming && index === lines.length - 1 && !isComplete && (
                        <span className="inline-block w-2 h-4 ml-0.5 bg-blue-400 animate-pulse" />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </code>
        </pre>
      </div>

      {/* Footer (collapsed indicator) */}
      {isCollapsed && lineCount > 10 && (
        <div
          onClick={toggleCollapse}
          className="px-3 py-1.5 bg-[#2d2d2d] border-t border-border text-center cursor-pointer hover:bg-[#3d3d3d] transition-colors"
        >
          <span className="text-xs text-muted-foreground">
            Click to expand ({lineCount - 3} more lines)
          </span>
        </div>
      )}

      {/* Streaming indicator */}
      {isStreaming && !isComplete && (
        <div className="px-3 py-1.5 bg-blue-500/10 border-t border-blue-500/30">
          <div className="flex items-center gap-2">
            <Loader2 className="h-3 w-3 text-blue-400 animate-spin" />
            <span className="text-xs text-blue-400">Generating code...</span>
          </div>
        </div>
      )}
    </div>
  );
});

export default StreamingCodeBlock;
