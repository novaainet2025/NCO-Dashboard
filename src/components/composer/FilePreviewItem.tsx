import React, { useState } from 'react';
import { ChevronDown, ChevronRight, FileText, Check, X, Loader2, AlertCircle } from 'lucide-react';
import { ComposerFile } from './ComposerPanel';
import { theme } from '@/styles/theme';

interface FilePreviewItemProps {
  file: ComposerFile;
  onSelect: (fileId: string, selected: boolean) => void;
}

export const FilePreviewItem = React.memo(function FilePreviewItem({ file, onSelect }: FilePreviewItemProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  const getStatusIcon = () => {
    switch (file.status) {
      case 'pending':
        return <div className="w-4 h-4 rounded-full border-2 border-gray-500" />;
      case 'generating':
        return <Loader2 size={16} className="text-blue-400 animate-spin" />;
      case 'done':
        return <Check size={16} className="text-green-400" />;
      case 'error':
        return <AlertCircle size={16} className="text-red-400" />;
    }
  };

  const getOperationColor = () => {
    switch (file.operation) {
      case 'create':
        return 'text-green-400';
      case 'modify':
        return 'text-blue-400';
      case 'delete':
        return 'text-red-400';
    }
  };

  const getOperationSymbol = () => {
    switch (file.operation) {
      case 'create':
        return '+';
      case 'modify':
        return '~';
      case 'delete':
        return '-';
    }
  };

  return (
    <div
      className={`${theme.colors.background.secondary} ${theme.colors.border.default} border rounded-lg overflow-hidden transition-colors ${
        file.selected ? 'ring-2 ring-blue-500/50' : ''
      }`}
    >
      <div className="p-3 flex items-center gap-3">
        {/* Checkbox */}
        <input
          type="checkbox"
          checked={file.selected}
          onChange={e => onSelect(file.id, e.target.checked)}
          className="w-4 h-4 rounded border-border bg-gray-700 text-blue-500 focus:ring-blue-500 focus:ring-offset-0"
        />

        {/* Status indicator */}
        <div className="flex-shrink-0">{getStatusIcon()}</div>

        {/* Expand toggle */}
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className={`flex-shrink-0 ${theme.colors.text.secondary} hover:${theme.colors.text.primary} transition-colors`}
          disabled={file.status === 'pending'}
        >
          {isExpanded ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
        </button>

        {/* File icon */}
        <FileText size={18} className={theme.colors.text.secondary} />

        {/* File info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className={`text-sm font-mono ${getOperationColor()} font-bold`}>
              {getOperationSymbol()}
            </span>
            <span className={`text-sm font-mono ${theme.colors.text.primary} truncate`}>
              {file.path}
            </span>
          </div>
          {file.error && (
            <p className="text-xs text-red-400 mt-1">{file.error}</p>
          )}
        </div>

        {/* Operation badge */}
        <span
          className={`px-2 py-1 rounded text-xs font-medium ${
            file.operation === 'create'
              ? 'bg-green-500/10 text-green-400 border border-green-500/20'
              : file.operation === 'modify'
              ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
              : 'bg-red-500/10 text-red-400 border border-red-500/20'
          }`}
        >
          {file.operation}
        </span>
      </div>

      {/* Expandable preview */}
      {isExpanded && file.status !== 'pending' && (
        <div className={`${theme.colors.border.default} border-t`}>
          {file.diff && (
            <div className="p-4">
              <h4 className={`text-xs font-semibold ${theme.colors.text.secondary} mb-2`}>
                Changes:
              </h4>
              <pre
                className={`text-xs font-mono ${theme.colors.background.input} p-3 rounded overflow-x-auto`}
              >
                {file.diff}
              </pre>
            </div>
          )}

          {file.content && !file.diff && (
            <div className="p-4">
              <h4 className={`text-xs font-semibold ${theme.colors.text.secondary} mb-2`}>
                Content preview:
              </h4>
              <pre
                className={`text-xs font-mono ${theme.colors.background.input} p-3 rounded overflow-x-auto max-h-48 overflow-y-auto`}
              >
                <code className={theme.colors.text.primary}>{file.content}</code>
              </pre>
            </div>
          )}

          {/* Accept/Reject buttons */}
          <div className={`flex gap-2 p-3 ${theme.colors.background.tertiary}`}>
            <button
              onClick={() => onSelect(file.id, true)}
              className={`flex-1 px-3 py-2 rounded text-sm font-medium ${theme.colors.button.success} flex items-center justify-center gap-2`}
            >
              <Check size={16} />
              Accept
            </button>
            <button
              onClick={() => onSelect(file.id, false)}
              className={`flex-1 px-3 py-2 rounded text-sm font-medium ${theme.colors.button.danger} flex items-center justify-center gap-2`}
            >
              <X size={16} />
              Reject
            </button>
          </div>
        </div>
      )}
    </div>
  );
});
