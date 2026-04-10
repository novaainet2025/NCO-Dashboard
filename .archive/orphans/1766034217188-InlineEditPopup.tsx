import { useState, useEffect, useRef, useCallback } from 'react';
import type * as monacoEditor from 'monaco-editor';
import { X, Loader2, Check, XCircle } from 'lucide-react';
import DiffView from './DiffView';

export interface InlineEditPopupProps {
  editor: monacoEditor.editor.IStandaloneCodeEditor;
  monaco: typeof monacoEditor;
  position: monacoEditor.IPosition;
  selectedText: string;
  onClose: () => void;
  onAccept: (newText: string) => void;
  onReject: () => void;
}

interface PopupPosition {
  top: number;
  left: number;
}

export default function InlineEditPopup({
  editor,
  monaco,
  position,
  selectedText,
  onClose,
  onAccept,
  onReject,
}: InlineEditPopupProps) {
  const [prompt, setPrompt] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [aiResponse, setAiResponse] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [popupPosition, setPopupPosition] = useState<PopupPosition>({ top: 0, left: 0 });

  const popupRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Calculate popup position based on selection
  useEffect(() => {
    const calculatePosition = () => {
      const domNode = editor.getDomNode();
      if (!domNode || !popupRef.current) return;

      const editorRect = domNode.getBoundingClientRect();
      const lineHeight = editor.getOption(monaco.editor.EditorOption.lineHeight);
      const scrollTop = editor.getScrollTop();

      // Get the pixel position of the cursor
      const coords = editor.getScrolledVisiblePosition(position);

      if (!coords) {
        // Fallback to center of editor if position not available
        setPopupPosition({
          top: editorRect.height / 2,
          left: editorRect.width / 2,
        });
        return;
      }

      // Position popup below the selection with some offset
      const top = coords.top - scrollTop + lineHeight + 8;
      const left = coords.left;

      // Ensure popup stays within editor bounds
      const popupHeight = popupRef.current.offsetHeight || 200;
      const popupWidth = popupRef.current.offsetWidth || 400;

      const adjustedTop = Math.min(
        Math.max(top, 8),
        editorRect.height - popupHeight - 8
      );
      const adjustedLeft = Math.min(
        Math.max(left, 8),
        editorRect.width - popupWidth - 8
      );

      setPopupPosition({
        top: adjustedTop,
        left: adjustedLeft,
      });
    };

    calculatePosition();

    // Recalculate on editor scroll or resize
    const disposables = [
      editor.onDidScrollChange(calculatePosition),
      editor.onDidLayoutChange(calculatePosition),
    ];

    return () => {
      disposables.forEach(d => d.dispose());
    };
  }, [editor, monaco, position]);

  // Focus input on mount
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Handle ESC key to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleSubmit = useCallback(async () => {
    if (!prompt.trim() || isLoading) return;

    setIsLoading(true);
    setError(null);
    setAiResponse(null);

    try {
      // Get the current editor model for context
      const model = editor.getModel();
      if (!model) throw new Error('No editor model available');

      const language = model.getLanguageId();
      const filePath = model.uri.path;

      // Get selection range for context
      const selection = editor.getSelection();
      if (!selection) throw new Error('No selection available');

      const startLineNumber = Math.max(1, selection.startLineNumber - 10);
      const endLineNumber = Math.min(model.getLineCount(), selection.endLineNumber + 10);

      const contextBefore = model.getValueInRange({
        startLineNumber,
        startColumn: 1,
        endLineNumber: selection.startLineNumber,
        endColumn: 1,
      });

      const contextAfter = model.getValueInRange({
        startLineNumber: selection.endLineNumber,
        startColumn: model.getLineMaxColumn(selection.endLineNumber),
        endLineNumber,
        endColumn: model.getLineMaxColumn(endLineNumber),
      });

      // Simulate AI API call (replace with actual API endpoint)
      const response = await fetch('/api/ai/inline-edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          selectedText,
          contextBefore,
          contextAfter,
          language,
          filePath,
        }),
      });

      if (!response.ok) {
        throw new Error(`AI request failed: ${response.statusText}`);
      }

      // Handle streaming response
      const reader = response.body?.getReader();
      if (!reader) throw new Error('No response body');

      const decoder = new TextDecoder();
      let accumulatedText = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        accumulatedText += chunk;
        setAiResponse(accumulatedText);
      }

      setIsLoading(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process AI request');
      setIsLoading(false);
    }
  }, [prompt, selectedText, editor, isLoading]);

  const handleAccept = useCallback(() => {
    if (aiResponse) {
      onAccept(aiResponse);
      onClose();
    }
  }, [aiResponse, onAccept, onClose]);

  const handleReject = useCallback(() => {
    onReject();
    onClose();
  }, [onReject, onClose]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div
      ref={popupRef}
      className="absolute z-50 bg-gray-900 border border-gray-700 rounded-lg shadow-2xl"
      style={{
        top: `${popupPosition.top}px`,
        left: `${popupPosition.left}px`,
        width: '500px',
        maxWidth: '90vw',
        maxHeight: '70vh',
        overflow: 'hidden',
      }}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-700 bg-gray-800">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
          <h3 className="text-sm font-medium text-gray-100">AI Inline Edit</h3>
        </div>
        <button
          onClick={onClose}
          className="text-gray-400 hover:text-gray-200 transition-colors"
          aria-label="Close"
        >
          <X size={18} />
        </button>
      </div>

      {/* Content */}
      <div className="flex flex-col" style={{ maxHeight: 'calc(70vh - 120px)' }}>
        {/* Input Section */}
        {!aiResponse && (
          <div className="p-4 border-b border-gray-700">
            <label className="block text-xs font-medium text-gray-400 mb-2">
              What would you like to change?
            </label>
            <textarea
              ref={inputRef}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Describe the changes you want to make..."
              className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
              rows={3}
              disabled={isLoading}
            />
            <div className="flex items-center justify-between mt-2">
              <span className="text-xs text-gray-500">
                Press {navigator.platform.includes('Mac') ? 'Cmd' : 'Ctrl'}+Enter to submit
              </span>
              <button
                onClick={handleSubmit}
                disabled={!prompt.trim() || isLoading}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-700 disabled:text-gray-500 text-white text-sm font-medium rounded transition-colors flex items-center gap-2"
              >
                {isLoading ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    Processing...
                  </>
                ) : (
                  'Generate'
                )}
              </button>
            </div>
          </div>
        )}

        {/* Error Message */}
        {error && (
          <div className="p-4 bg-red-900/20 border-l-4 border-red-500 text-red-300 text-sm">
            <div className="flex items-start gap-2">
              <XCircle size={16} className="mt-0.5 flex-shrink-0" />
              <div>
                <p className="font-medium">Error</p>
                <p className="text-red-400/80">{error}</p>
              </div>
            </div>
          </div>
        )}

        {/* Loading State */}
        {isLoading && !aiResponse && (
          <div className="p-8 flex items-center justify-center">
            <div className="flex flex-col items-center gap-3">
              <Loader2 size={32} className="animate-spin text-blue-500" />
              <p className="text-sm text-gray-400">AI is generating changes...</p>
            </div>
          </div>
        )}

        {/* Diff View */}
        {aiResponse && (
          <div className="overflow-auto">
            <DiffView
              original={selectedText}
              modified={aiResponse}
              language={editor.getModel()?.getLanguageId() || 'text'}
              isStreaming={isLoading}
            />
          </div>
        )}
      </div>

      {/* Footer with Actions */}
      {aiResponse && (
        <div className="flex items-center justify-end gap-2 px-4 py-3 border-t border-gray-700 bg-gray-800">
          <button
            onClick={handleReject}
            className="px-4 py-2 text-sm font-medium text-gray-300 hover:text-white hover:bg-gray-700 rounded transition-colors flex items-center gap-2"
          >
            <XCircle size={16} />
            Reject
          </button>
          <button
            onClick={handleAccept}
            className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white text-sm font-medium rounded transition-colors flex items-center gap-2"
          >
            <Check size={16} />
            Accept Changes
          </button>
        </div>
      )}
    </div>
  );
}
