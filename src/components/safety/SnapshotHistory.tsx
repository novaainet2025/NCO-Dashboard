/**
 * Snapshot History Component
 * Displays list of snapshots with restore and delete functionality
 */

import React, { useState, useEffect } from 'react';
import { snapshotManager } from '@/lib/safety/snapshot-manager';
import { rollbackExecutor } from '@/lib/safety/rollback-executor';

interface Snapshot {
  id: string;
  timestamp: number;
  description: string;
  files: Array<{ path: string }>;
  compressedSize: number;
  originalSize: number;
  operationType: 'manual' | 'auto' | 'pre-operation';
  metadata: {
    agent?: string;
    operation?: string;
    tags?: string[];
  };
}

export const SnapshotHistory: React.FC = () => {
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSnapshot, setSelectedSnapshot] = useState<string | null>(null);
  const [isRestoring, setIsRestoring] = useState(false);
  const [storageInfo, setStorageInfo] = useState<{
    compressed: number;
    original: number;
    count: number;
  } | null>(null);

  useEffect(() => {
    loadSnapshots();
    loadStorageInfo();
  }, []);

  const loadSnapshots = async () => {
    try {
      setLoading(true);
      const data = await snapshotManager.listSnapshots();
      setSnapshots(data as unknown as Snapshot[]);
    } catch (error) {
      // [REMOVED] console.error('Error loading snapshots:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadStorageInfo = async () => {
    try {
      const info = await snapshotManager.getStorageSize();
      setStorageInfo(info);
    } catch (error) {
      // [REMOVED] console.error('Error loading storage info:', error);
    }
  };

  const handleRestore = async (snapshotId: string) => {
    if (!confirm('Are you sure you want to restore this snapshot? This will overwrite current files.')) {
      return;
    }

    try {
      setIsRestoring(true);
      setSelectedSnapshot(snapshotId);

      const result = await rollbackExecutor.executeAtomicRollback(snapshotId);

      if (result.success) {
        alert(`Successfully restored ${result.operationsCompleted} files`);
      } else {
        alert(
          `Restore completed with errors:\n${result.errors.map((e) => `- ${e.filePath}: ${e.error}`).join('\n')}`
        );
      }
    } catch (error) {
      alert(`Restore failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setIsRestoring(false);
      setSelectedSnapshot(null);
    }
  };

  const handleDelete = async (snapshotId: string) => {
    if (!confirm('Are you sure you want to delete this snapshot? This action cannot be undone.')) {
      return;
    }

    try {
      await snapshotManager.deleteSnapshot(snapshotId);
      await loadSnapshots();
      await loadStorageInfo();
    } catch (error) {
      alert(`Delete failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const handleExport = async (snapshotId: string) => {
    try {
      const json = await snapshotManager.exportSnapshot(snapshotId);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `snapshot_${snapshotId}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      alert(`Export failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const handleClearAll = async () => {
    if (
      !confirm(
        'Are you sure you want to delete ALL snapshots? This action cannot be undone and you will lose all rollback history.'
      )
    ) {
      return;
    }

    try {
      await snapshotManager.clearAll();
      await loadSnapshots();
      await loadStorageInfo();
    } catch (error) {
      alert(`Clear failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
  };

  const formatDate = (timestamp: number): string => {
    const date = new Date(timestamp);
    return date.toLocaleString();
  };

  const formatRelativeTime = (timestamp: number): string => {
    const now = Date.now();
    const diff = now - timestamp;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return `${days}d ago`;
  };

  const getOperationTypeColor = (type: Snapshot['operationType']): string => {
    switch (type) {
      case 'manual':
        return 'bg-blue-100 text-blue-800';
      case 'auto':
        return 'bg-green-100 text-green-800';
      case 'pre-operation':
        return 'bg-yellow-100 text-yellow-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Snapshot History</h2>
          <p className="text-sm text-gray-600 mt-1">
            Manage rollback points for your project
          </p>
        </div>
        {snapshots.length > 0 && (
          <button
            onClick={handleClearAll}
            className="px-4 py-2 text-sm text-red-600 hover:text-red-800 hover:bg-red-50 rounded-lg transition-colors"
          >
            Clear All
          </button>
        )}
      </div>

      {/* Storage Info */}
      {storageInfo && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="grid grid-cols-3 gap-4 text-center">
            <div>
              <div className="text-2xl font-bold text-blue-900">
                {storageInfo.count}
              </div>
              <div className="text-sm text-blue-600">Snapshots</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-blue-900">
                {formatBytes(storageInfo.compressed)}
              </div>
              <div className="text-sm text-blue-600">Compressed Size</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-blue-900">
                {Math.round((storageInfo.compressed / storageInfo.original) * 100)}%
              </div>
              <div className="text-sm text-blue-600">Compression Ratio</div>
            </div>
          </div>
        </div>
      )}

      {/* Snapshot List */}
      {snapshots.length === 0 ? (
        <div className="text-center py-12 bg-gray-50 rounded-lg border border-gray-200">
          <svg
            className="mx-auto h-12 w-12 text-gray-400"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4"
            />
          </svg>
          <h3 className="mt-2 text-sm font-medium text-gray-900">No snapshots</h3>
          <p className="mt-1 text-sm text-gray-500">
            Create a snapshot to enable rollback functionality
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {snapshots.map((snapshot) => (
            <div
              key={snapshot.id}
              className={`bg-white border rounded-lg p-4 hover:shadow-md transition-shadow ${selectedSnapshot === snapshot.id ? 'ring-2 ring-blue-500' : 'border-gray-200'
                }`}
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  {/* Title and Type */}
                  <div className="flex items-center gap-2 mb-2">
                    <h3 className="text-lg font-semibold text-gray-900">
                      {snapshot.description}
                    </h3>
                    <span
                      className={`px-2 py-1 text-xs font-medium rounded ${getOperationTypeColor(
                        snapshot.operationType
                      )}`}
                    >
                      {snapshot.operationType}
                    </span>
                  </div>

                  {/* Metadata */}
                  <div className="grid grid-cols-2 gap-4 text-sm text-gray-600 mb-3">
                    <div>
                      <span className="font-medium">Time:</span>{' '}
                      {formatRelativeTime(snapshot.timestamp)} ({formatDate(snapshot.timestamp)})
                    </div>
                    <div>
                      <span className="font-medium">Files:</span> {snapshot.files.length}
                    </div>
                    <div>
                      <span className="font-medium">Size:</span>{' '}
                      {formatBytes(snapshot.compressedSize)}
                    </div>
                    <div>
                      <span className="font-medium">Original:</span>{' '}
                      {formatBytes(snapshot.originalSize)}
                    </div>
                  </div>

                  {/* Additional Metadata */}
                  {(snapshot.metadata.agent || snapshot.metadata.operation) && (
                    <div className="flex gap-4 text-xs text-gray-500">
                      {snapshot.metadata.agent && (
                        <div>
                          <span className="font-medium">Agent:</span> {snapshot.metadata.agent}
                        </div>
                      )}
                      {snapshot.metadata.operation && (
                        <div>
                          <span className="font-medium">Operation:</span>{' '}
                          {snapshot.metadata.operation}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Tags */}
                  {snapshot.metadata.tags && snapshot.metadata.tags.length > 0 && (
                    <div className="flex gap-2 mt-2">
                      {snapshot.metadata.tags.map((tag, idx) => (
                        <span
                          key={idx}
                          className="px-2 py-1 text-xs bg-gray-100 text-gray-600 rounded"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="flex gap-2 ml-4">
                  <button
                    onClick={() => handleRestore(snapshot.id)}
                    disabled={isRestoring}
                    className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {isRestoring && selectedSnapshot === snapshot.id ? 'Restoring...' : 'Restore'}
                  </button>
                  <button
                    onClick={() => handleExport(snapshot.id)}
                    className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
                  >
                    Export
                  </button>
                  <button
                    onClick={() => handleDelete(snapshot.id)}
                    disabled={isRestoring}
                    className="px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
