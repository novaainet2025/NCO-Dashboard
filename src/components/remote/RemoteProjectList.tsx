/**
 * RemoteProjectList
 * 원격 프로젝트 목록 컴포넌트
 */

import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Server,
  Plus,
  RefreshCw,
  FolderPlus,
  Wifi,
  WifiOff,
  Loader,
  AlertCircle,
  Terminal,
  Folder,
} from 'lucide-react';
import { RemoteProjectCard, RemoteProjectCardCompact } from './RemoteProjectCard';
import { RemoteProjectConnect } from './RemoteProjectConnect';
import type { RemoteProject, SSHConnection } from '@/lib/ssh/types';
import { sshClient, useRemoteProjects, useSSHConnection } from '@/lib/ssh';

import { componentLogger } from '@/lib/logger';
interface RemoteProjectListProps {
  variant?: 'full' | 'compact';
  onSelectProject?: (project: RemoteProject) => void;
  onOpenTerminal?: (project: RemoteProject) => void;
  onBrowseFiles?: (project: RemoteProject) => void;
}

export function RemoteProjectList({
  variant = 'full',
  onSelectProject,
  onOpenTerminal,
  onBrowseFiles,
}: RemoteProjectListProps) {
  const [isConnectOpen, setIsConnectOpen] = useState(false);
  const [connections, setConnections] = useState<SSHConnection[]>([]);
  const [isLoadingConnections, setIsLoadingConnections] = useState(false);

  const {
    projects,
    isLoading: isLoadingProjects,
    error: projectsError,
    fetchProjects,
    deleteProject,
  } = useRemoteProjects();

  // Fetch active connections
  const fetchConnections = useCallback(async () => {
    setIsLoadingConnections(true);
    try {
      const result = await sshClient.getConnections();
      setConnections(result);
    } catch (error) {
      componentLogger.error('Failed to fetch connections:', error);
    } finally {
      setIsLoadingConnections(false);
    }
  }, []);

  useEffect(() => {
    fetchConnections();
    const interval = setInterval(fetchConnections, 30000); // Refresh every 30s
    return () => clearInterval(interval);
  }, [fetchConnections]);

  const handleRefresh = () => {
    fetchProjects();
    fetchConnections();
  };

  const handleDelete = async (projectId: string) => {
    if (!confirm('이 프로젝트를 삭제하시겠습니까?')) return;
    try {
      await deleteProject(projectId);
    } catch (error) {
      componentLogger.error('Failed to delete project:', error);
    }
  };

  const handleSync = async (projectId: string) => {
    // Sync handled in card component
    await fetchProjects();
  };

  const getConnectionForProject = (project: RemoteProject): SSHConnection | undefined => {
    return connections.find(c => c.id === project.connectionId);
  };

  const isLoading = isLoadingProjects || isLoadingConnections;

  // Compact variant for sidebar
  if (variant === 'compact') {
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-medium text-slate-300">원격 프로젝트</h3>
          <button
            onClick={() => setIsConnectOpen(true)}
            className="p-1 rounded hover:bg-slate-700/50 text-slate-400 hover:text-white transition-colors"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-4">
            <Loader className="w-5 h-5 text-slate-500 animate-spin" />
          </div>
        ) : projects.length === 0 ? (
          <div className="text-center py-4 text-slate-500 text-sm">
            프로젝트 없음
          </div>
        ) : (
          <div className="space-y-1">
            {projects.map(project => (
              <RemoteProjectCardCompact
                key={project.id}
                project={project}
                connection={getConnectionForProject(project)}
                onClick={() => onSelectProject?.(project)}
              />
            ))}
          </div>
        )}

        <RemoteProjectConnect
          isOpen={isConnectOpen}
          onClose={() => setIsConnectOpen(false)}
          onCreateProject={(project) => {
            fetchProjects();
            fetchConnections();
          }}
        />
      </div>
    );
  }

  // Full variant
  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-slate-700/50">
        <div className="flex items-center gap-3">
          <Server className="w-5 h-5 text-emerald-400" />
          <div>
            <h2 className="font-semibold text-white">원격 프로젝트</h2>
            <p className="text-xs text-slate-400">
              {projects.length}개 프로젝트 · {connections.filter(c => c.status === 'connected').length}개 연결됨
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleRefresh}
            disabled={isLoading}
            className="p-2 rounded-lg hover:bg-slate-700/50 text-slate-400 hover:text-white transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={() => setIsConnectOpen(true)}
            className="flex items-center gap-2 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 rounded-lg text-white text-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            새 연결
          </button>
        </div>
      </div>

      {/* Active Connections */}
      {connections.length > 0 && (
        <div className="px-6 py-3 border-b border-slate-700/50">
          <h3 className="text-xs font-medium text-slate-400 uppercase mb-2">활성 연결</h3>
          <div className="flex flex-wrap gap-2">
            {connections.map(conn => (
              <div
                key={conn.id}
                className={`
                  flex items-center gap-2 px-3 py-1.5 rounded-full text-xs
                  ${conn.status === 'connected'
                    ? 'bg-emerald-500/20 text-emerald-400'
                    : conn.status === 'connecting'
                    ? 'bg-yellow-500/20 text-yellow-400'
                    : 'bg-red-500/20 text-red-400'
                  }
                `}
              >
                {conn.status === 'connected' ? (
                  <Wifi className="w-3 h-3" />
                ) : conn.status === 'connecting' ? (
                  <Loader className="w-3 h-3 animate-spin" />
                ) : (
                  <WifiOff className="w-3 h-3" />
                )}
                {conn.config.name || `${conn.config.username}@${conn.config.host}`}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Error */}
      {projectsError && (
        <div className="mx-6 mt-4 p-3 bg-red-500/10 border border-red-500/30 rounded-lg">
          <div className="flex items-center gap-2 text-red-400">
            <AlertCircle className="w-4 h-4" />
            <span className="text-sm">{projectsError}</span>
          </div>
        </div>
      )}

      {/* Content */}
      <div className="flex-1 overflow-auto p-6">
        {isLoading && projects.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20">
            <Loader className="w-8 h-8 text-slate-500 animate-spin mb-4" />
            <p className="text-slate-400">프로젝트 로딩 중...</p>
          </div>
        ) : projects.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20">
            <div className="p-4 bg-slate-800/50 rounded-full mb-4">
              <FolderPlus className="w-12 h-12 text-slate-500" />
            </div>
            <h3 className="text-lg font-medium text-white mb-2">원격 프로젝트 없음</h3>
            <p className="text-slate-400 text-center mb-4 max-w-sm">
              SSH로 원격 서버에 연결하고 프로젝트를 추가하세요.
              코드 편집, 터미널, 파일 동기화를 지원합니다.
            </p>
            <button
              onClick={() => setIsConnectOpen(true)}
              className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 rounded-lg text-white transition-colors"
            >
              <Plus className="w-4 h-4" />
              서버 연결하기
            </button>
          </div>
        ) : (
          <motion.div
            className="grid gap-4"
            style={{
              gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
            }}
          >
            <AnimatePresence mode="popLayout">
              {projects.map(project => (
                <RemoteProjectCard
                  key={project.id}
                  project={project}
                  connection={getConnectionForProject(project)}
                  onSync={handleSync}
                  onDelete={handleDelete}
                  onOpenTerminal={onOpenTerminal}
                  onBrowseFiles={onBrowseFiles}
                />
              ))}
            </AnimatePresence>
          </motion.div>
        )}
      </div>

      {/* Connect Dialog */}
      <RemoteProjectConnect
        isOpen={isConnectOpen}
        onClose={() => setIsConnectOpen(false)}
        onConnect={(connectionId) => {
          fetchConnections();
        }}
        onCreateProject={(project) => {
          fetchProjects();
          fetchConnections();
          setIsConnectOpen(false);
        }}
      />
    </div>
  );
}

// Standalone connection status indicator
export function ConnectionStatusIndicator({
  connectionId,
}: {
  connectionId: string;
}) {
  const { status, error, connect, disconnect, isConnected } = useSSHConnection();

  return (
    <div className="flex items-center gap-2">
      <div className={`
        w-2 h-2 rounded-full
        ${status === 'connected' ? 'bg-green-400' :
          status === 'connecting' ? 'bg-yellow-400 animate-pulse' :
          status === 'error' ? 'bg-red-400' :
          'bg-slate-500'
        }
      `} />
      <span className="text-xs text-slate-400">
        {status === 'connected' ? '연결됨' :
         status === 'connecting' ? '연결 중...' :
         status === 'error' ? error || '오류' :
         '연결 끊김'
        }
      </span>
    </div>
  );
}

export default RemoteProjectList;
