import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  FileText,
  Save,
  Copy,
  Download,
  Maximize2,
  Minimize2,
  Eye,
  Code,
  RefreshCw
} from 'lucide-react';
import DOMPurify from 'dompurify';

interface TaskMasterDocViewerProps {
  docId: string;
  content: string;
  language: string;
  readOnly?: boolean;
  onSave?: (newContent: string) => void;
  isStreamActive: boolean;
}

// Simple markdown renderer for preview mode
const MarkdownPreview: React.FC<{ content: string }> = ({ content }) => {
  const renderMarkdown = (text: string): string => {
    return text
      // Headers
      .replace(/^### (.*$)/gim, '<h3 class="text-lg font-semibold mt-4 mb-2">$1</h3>')
      .replace(/^## (.*$)/gim, '<h2 class="text-xl font-bold mt-6 mb-3">$1</h2>')
      .replace(/^# (.*$)/gim, '<h1 class="text-2xl font-bold mt-6 mb-4">$1</h1>')
      // Bold
      .replace(/\*\*(.*)\*\*/gim, '<strong class="font-semibold">$1</strong>')
      // Italic
      .replace(/\*(.*)\*/gim, '<em class="italic">$1</em>')
      // Code blocks
      .replace(/```(\w+)?\n([\s\S]*?)```/gim, '<pre class="bg-muted p-3 rounded-md my-2 overflow-x-auto text-sm"><code>$2</code></pre>')
      // Inline code
      .replace(/`([^`]+)`/gim, '<code class="bg-muted px-1 py-0.5 rounded text-sm">$1</code>')
      // Lists
      .replace(/^\* (.*$)/gim, '<li class="ml-4">• $1</li>')
      .replace(/^- (.*$)/gim, '<li class="ml-4">• $1</li>')
      .replace(/^\d+\. (.*$)/gim, '<li class="ml-4 list-decimal">$1</li>')
      // Line breaks
      .replace(/\n/gim, '<br/>');
  };

  return (
    <div
      className="prose prose-sm dark:prose-invert max-w-none p-4 overflow-auto h-full"
      dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(renderMarkdown(content)) }}
    />
  );
};

export const TaskMasterDocViewer: React.FC<TaskMasterDocViewerProps> = ({
  docId,
  content,
  language,
  readOnly = false,
  onSave,
  isStreamActive,
}) => {
  const [localContent, setLocalContent] = useState(content);
  const [viewMode, setViewMode] = useState<'edit' | 'preview'>('edit');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Update local content when prop changes (streaming)
  useEffect(() => {
    setLocalContent(content);
    setHasChanges(false);
  }, [content]);

  // Auto-scroll when streaming
  useEffect(() => {
    if (isStreamActive && textareaRef.current && viewMode === 'edit') {
      textareaRef.current.scrollTop = textareaRef.current.scrollHeight;
    }
  }, [localContent, isStreamActive, viewMode]);

  const handleContentChange = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newContent = e.target.value;
    setLocalContent(newContent);
    setHasChanges(newContent !== content);
  }, [content]);

  const handleSave = useCallback(async () => {
    if (!onSave || !hasChanges) return;

    setIsSaving(true);
    try {
      await onSave(localContent);
      setHasChanges(false);
    } catch (error) {
      // [REMOVED] console.error('Failed to save document:', error);
    } finally {
      setIsSaving(false);
    }
  }, [localContent, onSave, hasChanges]);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(localContent);
    } catch (error) {
      // [REMOVED] console.error('Failed to copy:', error);
    }
  }, [localContent]);

  const handleDownload = useCallback(() => {
    const blob = new Blob([localContent], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${docId}.${language === 'markdown' ? 'md' : language}`;
    a.click();
    URL.revokeObjectURL(url);
  }, [localContent, docId, language]);

  const getLanguageLabel = (lang: string): string => {
    const labels: Record<string, string> = {
      markdown: 'Markdown',
      typescript: 'TypeScript',
      javascript: 'JavaScript',
      json: 'JSON',
      python: 'Python',
    };
    return labels[lang] || lang;
  };

  return (
    <div className={`flex flex-col h-full ${isFullscreen ? 'fixed inset-0 z-50 bg-background' : ''}`}>
      {/* Toolbar */}
      <div className="flex items-center justify-between p-2 border-b dark:border-border bg-muted/30">
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-muted-foreground" />
          <span className="text-sm font-medium text-foreground">{docId}</span>
          <span className="text-xs px-2 py-0.5 bg-muted rounded text-muted-foreground">
            {getLanguageLabel(language)}
          </span>
          {isStreamActive && (
            <span className="flex items-center gap-1 text-xs text-blue-600">
              <RefreshCw className="w-3 h-3 animate-spin" />
              Streaming...
            </span>
          )}
          {hasChanges && (
            <span className="text-xs text-yellow-600">• Unsaved changes</span>
          )}
        </div>

        <div className="flex items-center gap-1">
          {/* View Mode Toggle */}
          <div className="flex items-center border rounded-md overflow-hidden mr-2">
            <button
              onClick={() => setViewMode('edit')}
              className={`px-2 py-1 text-xs ${
                viewMode === 'edit'
                  ? 'bg-blue-600 text-white'
                  : 'bg-muted text-muted-foreground hover:bg-muted/80'
              }`}
            >
              <Code className="w-3 h-3" />
            </button>
            <button
              onClick={() => setViewMode('preview')}
              className={`px-2 py-1 text-xs ${
                viewMode === 'preview'
                  ? 'bg-blue-600 text-white'
                  : 'bg-muted text-muted-foreground hover:bg-muted/80'
              }`}
            >
              <Eye className="w-3 h-3" />
            </button>
          </div>

          {/* Action Buttons */}
          {!readOnly && onSave && (
            <button
              onClick={handleSave}
              disabled={!hasChanges || isSaving}
              className="p-1.5 hover:bg-muted rounded disabled:opacity-50"
              title="Save (Ctrl+S)"
            >
              <Save className={`w-4 h-4 ${hasChanges ? 'text-blue-600' : 'text-muted-foreground'}`} />
            </button>
          )}
          <button
            onClick={handleCopy}
            className="p-1.5 hover:bg-muted rounded text-muted-foreground"
            title="Copy to clipboard"
          >
            <Copy className="w-4 h-4" />
          </button>
          <button
            onClick={handleDownload}
            className="p-1.5 hover:bg-muted rounded text-muted-foreground"
            title="Download"
          >
            <Download className="w-4 h-4" />
          </button>
          <button
            onClick={() => setIsFullscreen(!isFullscreen)}
            className="p-1.5 hover:bg-muted rounded text-muted-foreground"
            title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-hidden">
        {viewMode === 'edit' ? (
          <textarea
            ref={textareaRef}
            value={localContent}
            onChange={handleContentChange}
            readOnly={readOnly || isStreamActive}
            className="w-full h-full p-4 font-mono text-sm bg-background text-foreground resize-none focus:outline-none"
            placeholder="Document content will appear here..."
            spellCheck={false}
          />
        ) : (
          <MarkdownPreview content={localContent} />
        )}
      </div>

      {/* Status Bar */}
      <div className="flex items-center justify-between px-3 py-1 border-t dark:border-border bg-muted/30 text-xs text-muted-foreground">
        <div className="flex items-center gap-4">
          <span>Lines: {localContent.split('\n').length}</span>
          <span>Characters: {localContent.length}</span>
        </div>
        <div className="flex items-center gap-4">
          {readOnly && <span className="text-yellow-600">Read-only</span>}
          {isStreamActive && <span className="text-blue-600">Live updating</span>}
        </div>
      </div>
    </div>
  );
};

export default TaskMasterDocViewer;
