/**
 * RemoteProjectCard
 * 원격 프로젝트 카드 컴포넌트
 */

import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Server,
  Folder,
  RefreshCw,
  Trash2,
  ExternalLink,
  MoreVertical,
  Terminal,
  FolderSync,
  AlertCircle,
  CheckCircle,
  Clock,
} from 'lucide-react';
import type { RemoteProject, SSHConnection } from '@/lib/ssh/types';
import { sshClient } from '@/lib/ssh';

import { componentLogger } from '@/lib/logger';
interface RemoteProjectCardProps {
  project: RemoteProject;
  connection?: SSHConnection;
  onSync?: (projectId: string) => void;
  onDelete?: (projectId: string) => void;
  onOpenTerminal?: (project: RemoteProject) => void;
  onBrowseFiles?: (project: RemoteProject) => void;
}

export function RemoteProjectCard({
  project,
  connection,
  onSync,
  onDelete,
  onOpenTerminal,
  onBrowseFiles,
}: RemoteProjectCardProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  const handleSync = async () => {
    if (!onSync) return;
    setIsSyncing(true);
    try {
      await sshClient.syncProject(project.id);
      onSync(project.id);
    } catch (error) {
      componentLogger.error('Sync failed:', error);
    } finally {
      setIsSyncing(false);
    }
  };

  const getStatusIcon = () => {
    switch (project.status) {
      case 'syncing':
        return <RefreshCw className="w-4 h-4 text-blue-400 animate-spin" />;
      case 'error':
        return <AlertCircle className="w-4 h-4 text-red-400" />;
      case 'idle':
      default:
        return <CheckCircle className="w-4 h-4 text-green-400" />;
    }
  };

  const getStatusText = () => {
    switch (project.status) {
      case 'syncing':
        return '동기화 중...';
      case 'error':
        return project.syncError || '오류 발생';
      case 'idle':
      default:
        return '정상';
    }
  };

  const formatDate = (timestamp?: number) => {
    if (!timestamp) return '없음';
    return new Date(timestamp).toLocaleString('ko-KR', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const isConnected = connection?.status === 'connected';

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className={`
        relative bg-slate-800/60 border rounded-lg p-4
        transition-all duration-200
        ${isConnected
          ? 'border-slate-700 hover:border-slate-600'
          : 'border-slate-700/50 opacity-60'
        }
      `}
    >
      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className={`
            p-2 rounded-lg
            ${isConnected ? 'bg-emerald-500/20' : 'bg-slate-700/50'}
          `}>
            <Server className={`w-5 h-5 ${isConnected ? 'text-emerald-400' : 'text-slate-500'}`} />
          </div>
          <div>
            <h3 className="font-medium text-white">{project.name}</h3>
            {project.description && (
              <p className="text-xs text-slate-400 mt-0.5">{project.description}</p>
            )}
          </div>
        </div>

        {/* Menu Button */}
        <div className="relative">
          <button
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            className="p-1.5 rounded hover:bg-slate-700/50 text-slate-400 hover:text-white transition-colors"
          >
            <MoreVertical className="w-4 h-4" />
          </button>

          {isMenuOpen && (
            <div className="absolute right-0 top-full mt-1 w-40 bg-slate-800 border border-slate-700 rounded-lg shadow-xl z-10">
              {onOpenTerminal && (
                <button
                  onClick={() => {
                    onOpenTerminal(project);
                    setIsMenuOpen(false);
                  }}
                  disabled={!isConnected}
                  className="w-full flex items-center gap-2 px-3 py-2 text-sm text-slate-300 hover:bg-slate-700/50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Terminal className="w-4 h-4" />
                  터미널 열기
                </button>
              )}
              {onBrowseFiles && (
                <button
                  onClick={() => {
                    onBrowseFiles(project);
                    setIsMenuOpen(false);
                  }}
                  disabled={!isConnected}
                  className="w-full flex items-center gap-2 px-3 py-2 text-sm text-slate-300 hover:bg-slate-700/50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Folder className="w-4 h-4" />
                  파일 탐색
                </button>
              )}
              <hr className="border-slate-700 my-1" />
              {onDelete && (
                <button
                  onClick={() => {
                    onDelete(project.id);
                    setIsMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-400 hover:bg-red-500/10"
                >
                  <Trash2 className="w-4 h-4" />
                  삭제
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Remote Path */}
      <div className="flex items-center gap-2 text-sm text-slate-400 mb-2">
        <Folder className="w-4 h-4 flex-shrink-0" />
        <span className="truncate font-mono text-xs">{project.remotePath}</span>
      </div>

      {/* Local Path (if synced) */}
      {project.localPath && (
        <div className="flex items-center gap-2 text-sm text-slate-500 mb-3">
          <FolderSync className="w-4 h-4 flex-shrink-0" />
          <span className="truncate font-mono text-xs">{project.localPath}</span>
        </div>
      )}

      {/* Status & Actions */}
      <div className="flex items-center justify-between pt-3 border-t border-slate-700/50">
        <div className="flex items-center gap-2">
          {getStatusIcon()}
          <span className="text-xs text-slate-400">{getStatusText()}</span>
        </div>

        <div className="flex items-center gap-2">
          {/* Last Synced */}
          {project.lastSynced && (
            <div className="flex items-center gap-1 text-xs text-slate-500">
              <Clock className="w-3 h-3" />
              {formatDate(project.lastSynced)}
            </div>
          )}

          {/* Sync Button */}
          <button
            onClick={handleSync}
            disabled={!isConnected || isSyncing}
            className={`
              flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-medium
              transition-colors
              ${isConnected && !isSyncing
                ? 'bg-blue-500/20 text-blue-400 hover:bg-blue-500/30'
                : 'bg-slate-700/30 text-slate-500 cursor-not-allowed'
              }
            `}
          >
            <RefreshCw className={`w-3 h-3 ${isSyncing ? 'animate-spin' : ''}`} />
            동기화
          </button>
        </div>
      </div>

      {/* Click outside to close menu */}
      {isMenuOpen && (
        <div
          className="fixed inset-0 z-0"
          onClick={() => setIsMenuOpen(false)}
        />
      )}
    </motion.div>
  );
}

// Compact version for sidebar or small displays
export function RemoteProjectCardCompact({
  project,
  connection,
  onClick,
}: {
  project: RemoteProject;
  connection?: SSHConnection;
  onClick?: () => void;
}) {
  const isConnected = connection?.status === 'connected';

  return (
    <button
      onClick={onClick}
      className={`
        w-full flex items-center gap-3 p-2 rounded-lg text-left
        transition-colors
        ${isConnected
          ? 'hover:bg-slate-700/50'
          : 'opacity-50 cursor-not-allowed'
        }
      `}
      disabled={!isConnected}
    >
      <Server className={`w-4 h-4 ${isConnected ? 'text-emerald-400' : 'text-slate-500'}`} />
      <div className="flex-1 min-w-0">
        <div className="text-sm text-white truncate">{project.name}</div>
        <div className="text-xs text-slate-500 truncate font-mono">
          {project.remotePath}
        </div>
      </div>
      <ExternalLink className="w-3.5 h-3.5 text-slate-500" />
    </button>
  );
}

export default RemoteProjectCard;
