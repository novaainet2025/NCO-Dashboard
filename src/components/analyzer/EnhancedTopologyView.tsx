/**
 * EnhancedTopologyView - /topology 페이지의 모든 기능을 포함한 향상된 토폴로지 뷰
 *
 * Features:
 * - Global/Highlight/Filter 모드 선택
 * - 자동 새로고침 토글 및 간격 선택
 * - Export/Fullscreen 버튼
 * - 포괄적인 Node Types + Edge Types 범례
 * - 하단 팁 및 퀵 필터
 */

import { useState, useCallback, useEffect, useRef, lazy, Suspense } from 'react';
import {
  Globe,
  Eye,
  Filter,
  Download,
  Maximize2,
  Minimize2,
  RefreshCw,
  Info,
  Server,
  Database,
  Cpu,
  Monitor,
  Activity,
  Play,
  FileCode,
  Component,
  GitBranch,
  Store,
  Library,
  Type,
  Cloud,
  Layers,
  ZoomIn,
  ZoomOut,
  Maximize,
} from 'lucide-react';
import type { TopologyMode } from '@/types/topology';
// Lazy: @xyflow (200KB+) loaded only when topology view is active
const SystemTopologyDiagram = lazy(() => import('../diagrams/SystemTopologyDiagram'));

import { componentLogger } from '@/lib/logger';
interface EnhancedTopologyViewProps {
  workspace: string;
  className?: string;
}

export default function EnhancedTopologyView({ workspace, className = '' }: EnhancedTopologyViewProps) {
  // State
  const [mode, setMode] = useState<TopologyMode>('global');
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [refreshInterval, setRefreshInterval] = useState(5000);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [stats, setStats] = useState({ services: 0, workers: 0, working: 0, offline: 0, queue: 0, active: 0 });
  const containerRef = useRef<HTMLDivElement>(null);

  // Fetch topology stats
  const fetchStats = useCallback(async () => {
    try {
      const res = await fetch('/api/system/topology');
      const data = await res.json();
      if (data.success && data.stats) {
        setStats({
          services: data.nodes?.filter((n: any) => n.type === 'service').length || 0,
          workers: data.nodes?.filter((n: any) => n.type === 'worker').length || 0,
          working: data.stats.working || 0,
          offline: data.stats.offline || 0,
          queue: data.stats.queuedJobs || 0,
          active: data.stats.activeJobs || 0,
        });
        setLastUpdated(new Date());
      }
    } catch (err) {
      componentLogger.error('Failed to fetch topology stats:', err);
    }
  }, []);

  // Initial fetch and auto-refresh
  useEffect(() => {
    fetchStats();
    if (autoRefresh) {
      const interval = setInterval(fetchStats, refreshInterval);
      return () => clearInterval(interval);
    }
  }, [autoRefresh, refreshInterval, fetchStats]);

  // Fullscreen toggle
  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement && containerRef.current) {
      containerRef.current.requestFullscreen();
      setIsFullscreen(true);
    } else if (document.fullscreenElement) {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  }, []);

  // Export diagram as PNG
  const handleExport = useCallback(async () => {
    try {
      const canvas = containerRef.current?.querySelector('canvas');
      if (canvas) {
        const link = document.createElement('a');
        link.download = `topology-${new Date().toISOString().slice(0, 10)}.png`;
        link.href = canvas.toDataURL();
        link.click();
      } else {
        // Fallback: use html2canvas or screenshot API
        alert('Export 기능이 준비 중입니다.');
      }
    } catch (err) {
      componentLogger.error('Export failed:', err);
    }
  }, []);

  // Mode button styles
  const getModeButtonClass = (m: TopologyMode) =>
    `flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
      mode === m
        ? 'bg-blue-600 text-white'
        : 'text-gray-400 hover:text-white hover:bg-gray-700'
    }`;

  return (
    <div ref={containerRef} className={`flex flex-col h-full bg-background ${className}`}>
      {/* Enhanced Header */}
      <div className="flex-shrink-0 bg-card/80 border-b border-border">
        {/* Top row: Mode selector and controls */}
        <div className="flex items-center justify-between px-4 py-2">
          {/* Left: Mode Selector */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-400 mr-2">모드:</span>
            <div className="flex items-center gap-1 bg-card rounded-lg p-0.5">
              <button
                onClick={() => setMode('global')}
                className={getModeButtonClass('global')}
                title="전역 보기 - 모든 노드 표시"
              >
                <Globe className="w-3.5 h-3.5" />
                Global
              </button>
              <button
                onClick={() => setMode('highlight')}
                className={getModeButtonClass('highlight')}
                title="하이라이트 모드 - 워크스페이스 워커 강조"
              >
                <Eye className="w-3.5 h-3.5" />
                Highlight
              </button>
              <button
                onClick={() => setMode('workspace')}
                className={getModeButtonClass('workspace')}
                title="워크스페이스 보기 - 관련 노드만 표시"
              >
                <Filter className="w-3.5 h-3.5" />
                Filter
              </button>
            </div>
          </div>

          {/* Center: Status */}
          <div className="flex items-center gap-4 text-xs">
            <StatusBadge color="green" label="Services" value={stats.services} />
            <StatusBadge color="blue" label="Idle Workers" value={stats.workers - stats.working} />
            <StatusBadge color="red" label="Working" value={stats.working} pulse />
            <StatusBadge color="gray" label="Offline" value={stats.offline} />
            <div className="w-px h-4 bg-gray-600" />
            <span className="text-gray-500">Queue: {stats.queue} | Active: {stats.active}</span>
            {lastUpdated && (
              <span className="text-gray-500">
                Updated: {lastUpdated.toLocaleTimeString()}
              </span>
            )}
          </div>

          {/* Right: Controls */}
          <div className="flex items-center gap-2">
            {/* Auto-refresh */}
            <label className="flex items-center gap-1.5 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={autoRefresh}
                onChange={(e) => setAutoRefresh(e.target.checked)}
                className="w-3.5 h-3.5 rounded border-gray-500 bg-gray-700"
              />
              <span className="text-gray-400">자동 새로고침</span>
            </label>
            {autoRefresh && (
              <select
                value={refreshInterval}
                onChange={(e) => setRefreshInterval(Number(e.target.value))}
                className="text-xs border border-border rounded px-1.5 py-0.5 bg-gray-700 text-gray-300"
              >
                <option value={2000}>2s</option>
                <option value={5000}>5s</option>
                <option value={10000}>10s</option>
                <option value={30000}>30s</option>
              </select>
            )}

            <div className="w-px h-4 bg-gray-600" />

            {/* Manual refresh */}
            <button
              onClick={fetchStats}
              className="p-1.5 text-gray-400 hover:text-white hover:bg-gray-700 rounded transition-colors"
              title="새로고침"
            >
              <RefreshCw className="w-4 h-4" />
            </button>

            {/* Export */}
            <button
              onClick={handleExport}
              className="flex items-center gap-1 px-2 py-1 text-xs text-gray-400 hover:text-white hover:bg-gray-700 rounded transition-colors"
              title="다이어그램 내보내기"
            >
              <Download className="w-3.5 h-3.5" />
              Export
            </button>

            {/* Fullscreen */}
            <button
              onClick={toggleFullscreen}
              className="flex items-center gap-1 px-2 py-1 text-xs text-gray-400 hover:text-white hover:bg-gray-700 rounded transition-colors"
              title={isFullscreen ? '전체화면 종료' : '전체화면'}
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              {isFullscreen ? 'Exit' : 'Full'}
            </button>
          </div>
        </div>

        {/* Mode Info Bar */}
        {mode !== 'global' && (
          <div className="px-4 py-1.5 bg-blue-900/30 border-t border-blue-800/50 flex items-center gap-2">
            <Layers className="w-3.5 h-3.5 text-blue-400" />
            <span className="text-xs text-blue-300">
              {mode === 'highlight' ? (
                <>
                  <strong>하이라이트 모드:</strong> <span className="text-blue-200">{workspace}</span>에 할당된 워커가 강조됩니다
                </>
              ) : (
                <>
                  <strong>워크스페이스 필터:</strong> <span className="text-blue-200">{workspace}</span> 관련 노드만 표시됩니다
                </>
              )}
            </span>
          </div>
        )}
      </div>

      {/* Diagram */}
      <div className="flex-1 relative min-h-[500px]">
        <Suspense fallback={<div className="flex items-center justify-center h-full"><div className="animate-spin w-6 h-6 border-2 border-primary border-t-transparent rounded-full" /></div>}>
          <SystemTopologyDiagram
            mode={mode}
            workspace={workspace}
            autoRefresh={autoRefresh}
            refreshInterval={refreshInterval}
            showHeader={false}
            className="h-full w-full absolute inset-0"
          />
        </Suspense>

        {/* Floating Zoom Controls - positioned top-right over the diagram */}
        <div className="absolute top-4 right-4 z-10 flex items-center gap-1 bg-card/90 backdrop-blur rounded-lg border border-border p-1 shadow-lg">
          <button
            onClick={() => {
              // Trigger zoom in on ReactFlow controls
              const zoomInBtn = containerRef.current?.querySelector('.react-flow__controls-button:first-child') as HTMLButtonElement;
              zoomInBtn?.click();
            }}
            className="p-2 text-gray-300 hover:text-white hover:bg-gray-700 rounded transition-colors"
            title="확대 (Zoom In)"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              // Trigger zoom out on ReactFlow controls
              const zoomOutBtn = containerRef.current?.querySelector('.react-flow__controls-button:nth-child(2)') as HTMLButtonElement;
              zoomOutBtn?.click();
            }}
            className="p-2 text-gray-300 hover:text-white hover:bg-gray-700 rounded transition-colors"
            title="축소 (Zoom Out)"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <div className="w-px h-5 bg-gray-600" />
          <button
            onClick={() => {
              // Trigger fit view on ReactFlow controls
              const fitViewBtn = containerRef.current?.querySelector('.react-flow__controls-button:nth-child(3)') as HTMLButtonElement;
              fitViewBtn?.click();
            }}
            className="p-2 text-gray-300 hover:text-white hover:bg-gray-700 rounded transition-colors"
            title="전체 보기 (Fit View)"
          >
            <Maximize className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Bottom: Legend and Tip */}
      <div className="flex-shrink-0 bg-card/80 border-t border-border px-4 py-2">
        <div className="flex items-center justify-between">
          {/* Tip */}
          <div className="flex items-center gap-2 text-xs text-gray-400">
            <Info className="w-3.5 h-3.5" />
            <span>Tip: 노드를 드래그하여 재배치. 스크롤로 확대/축소. 노드 클릭 시 상세정보. <strong className="text-blue-400">Space+드래그</strong>로 화면 이동.</span>
          </div>

          {/* Node Types Legend */}
          <div className="flex items-center gap-3 text-xs">
            <span className="text-gray-500">Node Types:</span>
            <LegendItem icon={Server} color="text-blue-400" label="Service" />
            <LegendItem icon={Database} color="text-green-400" label="Database" />
            <LegendItem icon={Cpu} color="text-purple-400" label="Worker" />
            <LegendItem icon={Monitor} color="text-amber-400" label="Frontend" />
            <LegendItem icon={Cloud} color="text-gray-400" label="External" />

            <div className="w-px h-3 bg-gray-600" />

            <span className="text-gray-500">Edge Types:</span>
            <EdgeLegend color="border-blue-400" label="http" />
            <EdgeLegend color="border-purple-400" dashed label="websocket" />
            <EdgeLegend color="border-green-400" label="pub-sub" />
            <EdgeLegend color="border-amber-400" label="queue" />
          </div>
        </div>

        {/* Quick Filters (Second row) */}
        <div className="flex items-center gap-2 mt-2 pt-2 border-t border-border/50">
          <span className="text-xs text-gray-500">Quick Filters:</span>
          <QuickFilterButton icon={Server} label="Services" active />
          <QuickFilterButton icon={Database} label="Databases" active />
          <QuickFilterButton icon={Cpu} label="AI Workers" active />
          <QuickFilterButton icon={Monitor} label="Frontend" active />
          <QuickFilterButton icon={Activity} label="Working" className="text-red-400" />
        </div>
      </div>
    </div>
  );
}

// Helper Components
function StatusBadge({ color, label, value, pulse }: { color: string; label: string; value: number; pulse?: boolean }) {
  const colorClasses: Record<string, string> = {
    green: 'bg-green-500',
    blue: 'bg-blue-500',
    red: 'bg-red-500',
    gray: 'bg-gray-500',
  };

  return (
    <div className="flex items-center gap-1.5">
      <span className={`w-2 h-2 rounded-full ${colorClasses[color]} ${pulse ? 'animate-pulse' : ''}`} />
      <span className="text-gray-400">{label}:</span>
      <span className="text-white font-medium">{value}</span>
    </div>
  );
}

function LegendItem({ icon: Icon, color, label }: { icon: any; color: string; label: string }) {
  return (
    <div className="flex items-center gap-1">
      <Icon className={`w-3.5 h-3.5 ${color}`} />
      <span className="text-gray-300">{label}</span>
    </div>
  );
}

function EdgeLegend({ color, label, dashed }: { color: string; label: string; dashed?: boolean }) {
  return (
    <div className="flex items-center gap-1">
      <div className={`w-4 h-0 border-t-2 ${color} ${dashed ? 'border-dashed' : ''}`} />
      <span className="text-gray-300">{label}</span>
    </div>
  );
}

function QuickFilterButton({ icon: Icon, label, active, className = '' }: { icon: any; label: string; active?: boolean; className?: string }) {
  return (
    <button
      className={`flex items-center gap-1 px-2 py-0.5 text-xs rounded transition-colors ${
        active
          ? 'bg-gray-700 text-white'
          : 'text-gray-500 hover:text-gray-300 hover:bg-card'
      } ${className}`}
    >
      <Icon className="w-3 h-3" />
      <span>{label}</span>
    </button>
  );
}
