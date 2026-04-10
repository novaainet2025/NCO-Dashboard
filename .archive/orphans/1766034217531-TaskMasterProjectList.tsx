/**
 * TaskMasterProjectList - 프로젝트 목록 컴포넌트
 * Task Master 프로젝트들을 카드 형태로 표시
 */

import React, { useState, useCallback } from 'react';
import {
  FolderKanban,
  Plus,
  MoreVertical,
  Trash2,
  Edit2,
  Archive,
  Play,
  CheckCircle,
  XCircle,
  Loader2,
  Calendar,
  Bot,
  Filter,
  Search,
  ArrowRight
} from 'lucide-react';
import type { TaskMasterProject } from '@/types/task-master';

interface TaskMasterProjectListProps {
  projects: TaskMasterProject[];
  selectedProjectId?: string;
  onSelectProject: (project: TaskMasterProject) => void;
  onCreateProject: () => void;
  onEditProject: (project: TaskMasterProject) => void;
  onDeleteProject: (projectId: string) => void;
  onArchiveProject: (projectId: string) => void;
  isLoading?: boolean;
}

const AI_COLORS: Record<string, string> = {
  'gemini': '#4285F4',
  'codex': '#10A37F',
  'ollama': '#FF6B6B',
  'claude-code': '#CC785C',
  'copilot': '#000000',
  'cursor-agent': '#7C3AED',
};

const formatDate = (timestamp: number): string => {
  const date = new Date(timestamp);
  const now = new Date();
  const diff = now.getTime() - timestamp;

  if (diff < 60000) return '방금 전';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}분 전`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}시간 전`;
  if (diff < 604800000) return `${Math.floor(diff / 86400000)}일 전`;

  return date.toLocaleDateString('ko-KR', {
    month: 'short',
    day: 'numeric'
  });
};

const ProjectCard: React.FC<{
  project: TaskMasterProject;
  isSelected: boolean;
  onSelect: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onArchive: () => void;
}> = ({ project, isSelected, onSelect, onEdit, onDelete, onArchive }) => {
  const [showMenu, setShowMenu] = useState(false);

  const progressPercent = project.stats.total > 0
    ? Math.round((project.stats.completed / project.stats.total) * 100)
    : 0;

  const aiColor = project.primaryAI ? AI_COLORS[project.primaryAI] || '#6B7280' : '#6B7280';

  return (
    <div
      className={`relative bg-card border rounded-lg p-4 cursor-pointer transition-all hover:shadow-md hover:border-blue-400 ${
        isSelected ? 'border-blue-500 ring-2 ring-blue-200 dark:ring-blue-800' : 'border-border'
      }`}
      onClick={onSelect}
    >
      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-2">
          <div
            className="w-3 h-3 rounded-full"
            style={{ backgroundColor: project.color || '#3B82F6' }}
          />
          <h3 className="font-semibold text-foreground line-clamp-1">{project.name}</h3>
        </div>

        {/* Menu Button */}
        <div className="relative">
          <button
            onClick={(e) => {
              e.stopPropagation();
              setShowMenu(!showMenu);
            }}
            className="p-1 hover:bg-muted rounded"
          >
            <MoreVertical className="w-4 h-4 text-muted-foreground" />
          </button>

          {showMenu && (
            <div
              className="absolute right-0 top-8 z-10 bg-popover border rounded-lg shadow-lg py-1 min-w-[140px]"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={() => { onEdit(); setShowMenu(false); }}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-muted"
              >
                <Edit2 className="w-4 h-4" /> 수정
              </button>
              <button
                onClick={() => { onArchive(); setShowMenu(false); }}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-muted"
              >
                <Archive className="w-4 h-4" /> 보관
              </button>
              <button
                onClick={() => { onDelete(); setShowMenu(false); }}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-muted text-red-600"
              >
                <Trash2 className="w-4 h-4" /> 삭제
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Description */}
      <p className="text-sm text-muted-foreground mb-3 line-clamp-2">
        {project.description || '설명 없음'}
      </p>

      {/* Progress Bar */}
      <div className="mb-3">
        <div className="flex items-center justify-between text-xs mb-1">
          <span className="text-muted-foreground">진행률</span>
          <span className="font-medium">{progressPercent}%</span>
        </div>
        <div className="h-2 bg-muted rounded-full overflow-hidden">
          <div
            className="h-full bg-blue-500 rounded-full transition-all"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-2 mb-3 text-center">
        <div className="bg-muted/50 rounded p-1.5">
          <div className="text-sm font-semibold text-foreground">{project.stats.total}</div>
          <div className="text-[10px] text-muted-foreground">전체</div>
        </div>
        <div className="bg-green-50 dark:bg-green-900/20 rounded p-1.5">
          <div className="text-sm font-semibold text-green-600">{project.stats.completed}</div>
          <div className="text-[10px] text-muted-foreground">완료</div>
        </div>
        <div className="bg-red-50 dark:bg-red-900/20 rounded p-1.5">
          <div className="text-sm font-semibold text-red-600">{project.stats.failed}</div>
          <div className="text-[10px] text-muted-foreground">실패</div>
        </div>
        <div className="bg-blue-50 dark:bg-blue-900/20 rounded p-1.5">
          <div className="text-sm font-semibold text-blue-600">{project.stats.running}</div>
          <div className="text-[10px] text-muted-foreground">실행중</div>
        </div>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <div className="flex items-center gap-2">
          {project.primaryAI && (
            <div className="flex items-center gap-1">
              <Bot className="w-3 h-3" style={{ color: aiColor }} />
              <span className="capitalize">{project.primaryAI}</span>
            </div>
          )}
        </div>
        <div className="flex items-center gap-1">
          <Calendar className="w-3 h-3" />
          <span>{formatDate(project.updatedAt)}</span>
        </div>
      </div>

      {/* Status Badge - 100% 완료 또는 completed 상태면 '완료' 표시 */}
      <div className={`absolute top-2 right-12 px-2 py-0.5 text-[10px] font-medium rounded-full ${
        (progressPercent >= 100 || project.status === 'completed')
          ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
          : project.status === 'archived'
          ? 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400'
          : 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
      }`}>
        {(progressPercent >= 100 || project.status === 'completed') ? '완료' : project.status === 'archived' ? '보관됨' : '진행중'}
      </div>

      {/* Click Indicator */}
      <div className="absolute bottom-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity">
        <ArrowRight className="w-4 h-4 text-blue-500" />
      </div>
    </div>
  );
};

export const TaskMasterProjectList: React.FC<TaskMasterProjectListProps> = ({
  projects,
  selectedProjectId,
  onSelectProject,
  onCreateProject,
  onEditProject,
  onDeleteProject,
  onArchiveProject,
  isLoading = false,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'completed' | 'archived'>('all');

  const filteredProjects = projects.filter(project => {
    // 검색어 필터
    if (searchTerm && !project.name.toLowerCase().includes(searchTerm.toLowerCase())) {
      return false;
    }
    // 상태 필터
    if (statusFilter !== 'all' && project.status !== statusFilter) {
      return false;
    }
    return true;
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
            <FolderKanban className="w-5 h-5" />
            Task Master 프로젝트
          </h2>
          <p className="text-sm text-muted-foreground">
            {projects.length}개 프로젝트 | {projects.filter(p => p.status === 'active').length}개 활성
          </p>
        </div>
        <button
          onClick={onCreateProject}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          <Plus className="w-4 h-4" />
          새 프로젝트
        </button>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="프로젝트 검색..."
            className="w-full pl-9 pr-3 py-2 text-sm border rounded-lg bg-background"
          />
        </div>
        <div className="flex items-center gap-1 bg-muted rounded-lg p-1">
          {(['all', 'active', 'completed', 'archived'] as const).map((status) => (
            <button
              key={status}
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 text-sm rounded-md transition-colors ${
                statusFilter === status
                  ? 'bg-background shadow text-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {status === 'all' ? '전체' : status === 'active' ? '진행중' : status === 'completed' ? '완료' : '보관됨'}
            </button>
          ))}
        </div>
      </div>

      {/* Project Grid */}
      {filteredProjects.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-48 text-muted-foreground">
          <FolderKanban className="w-12 h-12 mb-3 opacity-50" />
          <p className="font-medium">프로젝트가 없습니다</p>
          <p className="text-sm">새 프로젝트를 만들어 작업을 시작하세요</p>
          <button
            onClick={onCreateProject}
            className="mt-4 flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            <Plus className="w-4 h-4" />
            첫 프로젝트 만들기
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredProjects.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
              isSelected={project.id === selectedProjectId}
              onSelect={() => onSelectProject(project)}
              onEdit={() => onEditProject(project)}
              onDelete={() => onDeleteProject(project.id)}
              onArchive={() => onArchiveProject(project.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default TaskMasterProjectList;
