import { useState, useEffect } from 'react';
import { X, Maximize2, Minimize2 } from 'lucide-react';
import { ComposerInput } from './ComposerInput';
import { FilePreviewList } from './FilePreviewList';
import { ComposerActions } from './ComposerActions';
import { ComposerProgress } from './ComposerProgress';
import { theme } from '@/styles/theme';

export interface ComposerFile {
  id: string;
  path: string;
  operation: 'create' | 'modify' | 'delete';
  status: 'pending' | 'generating' | 'done' | 'error';
  selected: boolean;
  content?: string;
  diff?: string;
  error?: string;
}

interface ComposerPanelProps {
  isOpen: boolean;
  onClose: () => void;
  onToggle: () => void;
}

export function ComposerPanel({ isOpen, onClose, onToggle }: ComposerPanelProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [files, setFiles] = useState<ComposerFile[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [startTime, setStartTime] = useState<number | null>(null);

  // Keyboard shortcut: Cmd+I / Ctrl+I
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'i') {
        e.preventDefault();
        onToggle();
      }
      // Escape to close
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onToggle, onClose]);

  const handleSubmit = async (submittedPrompt: string) => {
    setPrompt(submittedPrompt);
    setIsGenerating(true);
    setStartTime(Date.now());

    // Mock file generation - replace with actual API call
    const mockFiles: ComposerFile[] = [
      {
        id: '1',
        path: 'src/components/NewComponent.tsx',
        operation: 'create',
        status: 'pending',
        selected: true,
      },
      {
        id: '2',
        path: 'src/App.tsx',
        operation: 'modify',
        status: 'pending',
        selected: true,
      },
      {
        id: '3',
        path: 'src/types/index.ts',
        operation: 'modify',
        status: 'pending',
        selected: true,
      },
    ];

    setFiles(mockFiles);

    // Simulate generation progress
    for (let i = 0; i < mockFiles.length; i++) {
      await new Promise(resolve => setTimeout(resolve, 1000));
      setFiles(prev =>
        prev.map((f, idx) =>
          idx === i
            ? {
                ...f,
                status: 'generating',
                content: `// Mock content for ${f.path}\nexport default function() {\n  return null;\n}`,
                diff: f.operation === 'modify'
                  ? `@@ -1,3 +1,5 @@\n import React from 'react';\n+import { useState } from 'react';\n+\n export default function App() {`
                  : undefined
              }
            : f
        )
      );
      await new Promise(resolve => setTimeout(resolve, 500));
      setFiles(prev =>
        prev.map((f, idx) => (idx === i ? { ...f, status: 'done' } : f))
      );
    }

    setIsGenerating(false);
  };

  const handleSelectFile = (fileId: string, selected: boolean) => {
    setFiles(prev =>
      prev.map(f => (f.id === fileId ? { ...f, selected } : f))
    );
  };

  const handleApplyAll = async () => {
    // Apply all selected files
    const selectedFiles = files.filter(f => f.selected);
    console.log('Applying files:', selectedFiles);
    // TODO: Implement actual file application logic
    onClose();
  };

  const handleReviewEach = () => {
    // Navigate to first file for review
    const firstSelected = files.find(f => f.selected);
    if (firstSelected) {
      console.log('Reviewing file:', firstSelected);
      // TODO: Implement review mode
    }
  };

  const handleCancel = () => {
    setFiles([]);
    setPrompt('');
    setIsGenerating(false);
    setStartTime(null);
    onClose();
  };

  if (!isOpen) return null;

  const completedFiles = files.filter(f => f.status === 'done').length;
  const totalFiles = files.length;
  const selectedCount = files.filter(f => f.selected).length;

  return (
    <>
      {/* Overlay */}
      <div
        className="fixed inset-0 bg-black/50 z-40"
        onClick={onClose}
      />

      {/* Panel */}
      <div
        className={`fixed ${
          isExpanded
            ? 'inset-4'
            : 'bottom-4 left-1/2 -translate-x-1/2 w-[90%] max-w-4xl h-[70vh]'
        } ${theme.colors.background.modal} ${theme.colors.border.default} border rounded-lg shadow-2xl z-50 flex flex-col`}
      >
        {/* Header */}
        <div className={`flex items-center justify-between p-4 ${theme.colors.border.default} border-b`}>
          <div className="flex items-center gap-3">
            <div className={`w-2 h-2 rounded-full ${isGenerating ? 'bg-blue-500 animate-pulse' : 'bg-green-500'}`} />
            <h2 className={`text-lg font-semibold ${theme.colors.text.primary}`}>
              Composer Mode
            </h2>
            {totalFiles > 0 && (
              <span className={`text-sm ${theme.colors.text.secondary}`}>
                {completedFiles}/{totalFiles} files ready
                {selectedCount !== totalFiles && ` • ${selectedCount} selected`}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsExpanded(!isExpanded)}
              className={`p-2 rounded ${theme.colors.text.secondary} hover:${theme.colors.background.tertiary} transition-colors`}
              title={isExpanded ? 'Minimize' : 'Maximize'}
            >
              {isExpanded ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
            </button>
            <button
              onClick={onClose}
              className={`p-2 rounded ${theme.colors.text.secondary} hover:${theme.colors.background.tertiary} transition-colors`}
              title="Close (Esc)"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-hidden flex flex-col">
          {files.length === 0 ? (
            // Input mode
            <div className="flex-1 p-4">
              <ComposerInput onSubmit={handleSubmit} disabled={isGenerating} />
            </div>
          ) : (
            // Preview mode
            <>
              {/* Progress */}
              {isGenerating && startTime && (
                <div className="p-4 border-b border-gray-700">
                  <ComposerProgress
                    totalFiles={totalFiles}
                    completedFiles={completedFiles}
                    startTime={startTime}
                  />
                </div>
              )}

              {/* File list */}
              <div className="flex-1 overflow-auto p-4">
                <FilePreviewList
                  files={files}
                  onSelectFile={handleSelectFile}
                />
              </div>

              {/* Actions */}
              <div className={`p-4 ${theme.colors.border.default} border-t`}>
                <ComposerActions
                  selectedCount={selectedCount}
                  totalCount={totalFiles}
                  isGenerating={isGenerating}
                  onApplyAll={handleApplyAll}
                  onReviewEach={handleReviewEach}
                  onCancel={handleCancel}
                />
              </div>
            </>
          )}
        </div>

        {/* Footer hint */}
        <div className={`px-4 py-2 ${theme.colors.border.default} border-t ${theme.colors.text.tertiary} text-xs`}>
          <kbd className={`px-2 py-1 rounded ${theme.colors.background.input} ${theme.colors.border.default} border text-xs`}>
            {navigator.platform.includes('Mac') ? 'Cmd' : 'Ctrl'}+I
          </kbd>
          {' '}to toggle • <kbd className={`px-2 py-1 rounded ${theme.colors.background.input} ${theme.colors.border.default} border text-xs`}>Esc</kbd> to close
        </div>
      </div>
    </>
  );
}
