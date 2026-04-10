/**
 * Rollback Preview Component
 * Shows diff before rollback with file-by-file preview and warnings
 */

import React, { useState, useEffect } from 'react';
import { rollbackExecutor, RollbackPreview as RollbackPreviewType } from '@/lib/safety/rollback-executor';
import { diffLines, Change } from 'diff';

interface RollbackPreviewProps {
  snapshotId: string;
  filePaths?: string[];
  onConfirm: () => void;
  onCancel: () => void;
}

export const RollbackPreview: React.FC<RollbackPreviewProps> = ({
  snapshotId,
  filePaths,
  onConfirm,
  onCancel,
}) => {
  const [preview, setPreview] = useState<RollbackPreviewType | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [showAllFiles, setShowAllFiles] = useState(false);
  const [safetyCheck, setSafetyCheck] = useState<{
    safe: boolean;
    reasons: string[];
  } | null>(null);

  useEffect(() => {
    loadPreview();
    checkSafety();
  }, [snapshotId, filePaths]);

  const loadPreview = async () => {
    try {
      setLoading(true);
      const data = await rollbackExecutor.generatePreview(snapshotId, filePaths);
      setPreview(data);

      // Auto-select first file
      if (data.operations.length > 0) {
        setSelectedFile(data.operations[0].filePath);
      }
    } catch (error) {
      // [REMOVED] console.error('Error loading preview:', error);
    } finally {
      setLoading(false);
    }
  };

  const checkSafety = async () => {
    try {
      const check = await rollbackExecutor.isSafeToRollback(snapshotId);
      setSafetyCheck(check);
    } catch (error) {
      // [REMOVED] console.error('Error checking safety:', error);
    }
  };

  const getDiff = (currentContent: string, targetContent: string): Change[] => {
    return diffLines(currentContent, targetContent);
  };

  const renderDiff = (currentContent: string, targetContent: string) => {
    const diff = getDiff(currentContent, targetContent);

    return (
      <div className="font-mono text-sm bg-background text-foreground rounded-lg overflow-hidden">
        {diff.map((part, index) => {
          const bgColor = part.added
            ? 'bg-green-900/50'
            : part.removed
              ? 'bg-red-900/50'
              : '';
          const textColor = part.added
            ? 'text-green-300'
            : part.removed
              ? 'text-red-300'
              : 'text-gray-300';
          const prefix = part.added ? '+ ' : part.removed ? '- ' : '  ';

          return (
            <div key={index} className={`${bgColor} ${textColor}`}>
              {part.value.split('\n').map((line, lineIndex) => {
                if (lineIndex === part.value.split('\n').length - 1 && line === '') {
                  return null;
                }
                return (
                  <div key={lineIndex} className="px-4 py-0.5 hover:bg-white/5">
                    <span className="select-none text-gray-500 mr-2">
                      {String(index + lineIndex + 1).padStart(4, ' ')}
                    </span>
                    {prefix}
                    {line || ' '}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    );
  };

  const getRiskLevelColor = (level: 'low' | 'medium' | 'high'): string => {
    switch (level) {
      case 'low':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'medium':
        return 'bg-orange-100 text-orange-800 border-orange-200';
      case 'high':
        return 'bg-red-100 text-red-800 border-red-200';
    }
  };

  const getActionBadge = (action: string): React.ReactElement => {
    const colors = {
      restore: 'bg-blue-100 text-blue-800',
      create: 'bg-green-100 text-green-800',
      delete: 'bg-red-100 text-red-800',
    };

    return (
      <span className={`px-2 py-1 text-xs font-medium rounded ${colors[action as keyof typeof colors]}`}>
        {action}
      </span>
    );
  };

  const selectedOperation = preview?.operations.find((op) => op.filePath === selectedFile);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!preview) {
    return (
      <div className="text-center py-12">
        <p className="text-red-600">Failed to load rollback preview</p>
        <button
          onClick={onCancel}
          className="mt-4 px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg"
        >
          Close
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Rollback Preview</h2>
        <p className="text-sm text-gray-600 mt-1">
          Review changes before applying rollback
        </p>
      </div>

      {/* Safety Check */}
      {safetyCheck && !safetyCheck.safe && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex items-start">
            <svg
              className="h-5 w-5 text-red-600 mt-0.5 mr-3"
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                clipRule="evenodd"
              />
            </svg>
            <div>
              <h3 className="text-sm font-medium text-red-800">Rollback Safety Issues</h3>
              <ul className="mt-2 text-sm text-red-700 list-disc list-inside">
                {safetyCheck.reasons.map((reason, idx) => (
                  <li key={idx}>{reason}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Warnings */}
      {preview.warnings.length > 0 && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
          <div className="flex items-start">
            <svg
              className="h-5 w-5 text-yellow-600 mt-0.5 mr-3"
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path
                fillRule="evenodd"
                d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
                clipRule="evenodd"
              />
            </svg>
            <div>
              <h3 className="text-sm font-medium text-yellow-800">Warnings</h3>
              <ul className="mt-2 text-sm text-yellow-700 list-disc list-inside">
                {preview.warnings.map((warning, idx) => (
                  <li key={idx}>{warning}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Risks */}
      {preview.risks.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-medium text-gray-900">Identified Risks</h3>
          {preview.risks.map((risk, idx) => (
            <div
              key={idx}
              className={`border rounded-lg p-3 ${getRiskLevelColor(risk.level)}`}
            >
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold uppercase">{risk.level} Risk</span>
                <span className="text-sm">{risk.message}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Summary */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <div className="grid grid-cols-3 gap-4 text-center">
          <div>
            <div className="text-2xl font-bold text-blue-900">
              {preview.operations.length}
            </div>
            <div className="text-sm text-blue-600">Files to Restore</div>
          </div>
          <div>
            <div className="text-2xl font-bold text-blue-900">
              {Math.round(preview.estimatedTime / 1000)}s
            </div>
            <div className="text-sm text-blue-600">Estimated Time</div>
          </div>
          <div>
            <div className="text-2xl font-bold text-blue-900">
              {preview.operations.filter((op) => op.action === 'restore').length}
            </div>
            <div className="text-sm text-blue-600">Restorations</div>
          </div>
        </div>
      </div>

      {/* File List and Diff View */}
      <div className="grid grid-cols-3 gap-4">
        {/* File List */}
        <div className="col-span-1 space-y-2">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-medium text-gray-900">Files</h3>
            <button
              onClick={() => setShowAllFiles(!showAllFiles)}
              className="text-xs text-blue-600 hover:text-blue-800"
            >
              {showAllFiles ? 'Show Less' : 'Show All'}
            </button>
          </div>
          <div className="space-y-1 max-h-96 overflow-y-auto">
            {(showAllFiles ? preview.operations : preview.operations.slice(0, 10)).map((op) => (
              <button
                key={op.filePath}
                onClick={() => setSelectedFile(op.filePath)}
                className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-colors ${selectedFile === op.filePath
                  ? 'bg-blue-100 text-blue-900 font-medium'
                  : 'bg-gray-50 text-gray-700 hover:bg-gray-100'
                  }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate flex-1">{op.filePath.split('/').pop()}</span>
                  {getActionBadge(op.action)}
                </div>
                <div className="text-xs text-gray-500 mt-1 truncate">{op.filePath}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Diff View */}
        <div className="col-span-2">
          {selectedOperation ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium text-gray-900">
                  {selectedOperation.filePath}
                </h3>
                {getActionBadge(selectedOperation.action)}
              </div>
              <div className="max-h-96 overflow-auto border border-gray-200 rounded-lg">
                {selectedOperation.action === 'delete' ? (
                  <div className="bg-red-50 text-red-800 p-4 text-center">
                    This file will be deleted
                  </div>
                ) : selectedOperation.action === 'create' ? (
                  <div className="bg-green-50 p-4">
                    <div className="text-green-800 font-medium mb-2">New file will be created</div>
                    <pre className="text-sm text-gray-700 overflow-auto">
                      {selectedOperation.targetContent}
                    </pre>
                  </div>
                ) : (
                  renderDiff(selectedOperation.currentContent, selectedOperation.targetContent)
                )}
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-center h-96 bg-gray-50 rounded-lg border border-gray-200">
              <p className="text-gray-500">Select a file to view changes</p>
            </div>
          )}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex items-center justify-between pt-4 border-t border-gray-200">
        <button
          onClick={onCancel}
          className="px-6 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
        >
          Cancel
        </button>
        <button
          onClick={onConfirm}
          disabled={safetyCheck?.safe === false}
          className="px-6 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors"
        >
          Confirm Rollback
        </button>
      </div>
    </div>
  );
};
