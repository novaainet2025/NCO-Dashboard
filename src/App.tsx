/**
import { Command, Computer, Store } from 'lucide-react';

 * NCO v2.0 Dashboard - Performance Optimized
 *
 * TASK-P6-004: Performance Optimization
 * - Lazy loading for all major components
 * - Route-based code splitting
 * - Suspense boundaries with loading states
 * - Optimized bundle size < 5MB
 */

import { useState, lazy, Suspense, memo, useEffect } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
// SSE disabled - NCO uses WebSocket (/nco-ws) for real-time updates
// import { useSSEConnection } from './lib/hooks';
import { useTaskNotifications } from './lib/useTaskNotifications';
import type { Task } from './types/api';
import type { PageType } from './types/app';
// Initialize workflow system for Discussion ↔ Plan ↔ Kanban sync
import { initializeWorkflow } from './lib/workflow';
import { systemLogger } from './lib/logger';

const appLog = systemLogger.child('App');

// Initialize Mermaid lazily for UML diagram support (~500KB bundle reduction)
// Mermaid is loaded on-demand when diagram features are needed
let mermaidInitialized = false;
export const initMermaid = async () => {
  if (mermaidInitialized) return (window as any).mermaid;

  const mermaid = (await import('mermaid')).default;
  (window as any).mermaid = mermaid;
  mermaid.initialize({
    startOnLoad: false,
    theme: 'dark',
    securityLevel: 'loose',
    fontFamily: 'monospace',
  });
  mermaidInitialized = true;
  return mermaid;
};

// i18n Provider - Global Language Support
import { I18nProvider } from './lib/i18n';

// Rate Limits Plugin - Global Provider
import { RateLimitProvider } from './plugins/rate-limits';

// Web Downloader Store - Background Task Persistence
import { WebDownloaderProvider } from './stores/web-downloader-store';

// Workspace Context - Global Provider
import { WorkspaceProvider } from './context/WorkspaceContext';
import { WorkspaceManager } from './components/workspace/WorkspaceManager';

// AI Provider Context - Global Provider for AI settings
import { AIProviderProvider } from './context/AIProviderContext';

import { NavigationProvider } from './context/NavigationContext';

// ... existing imports ...

// Critical components - loaded immediately
import { MainLayout } from './components/layout/MainLayout';

// Non-critical overlays - lazy loaded (not visible on initial render)
const CommandPalette = lazy(() => import('./components/common/CommandPalette').then(m => ({ default: m.CommandPalette })));
const DebugPanel = lazy(() => import('./components/DebugPanel').then(m => ({ default: m.DebugPanel })));


// Landing page - loaded immediately for better UX
const LandingPage = lazy(() => import('./pages/LandingPage'));
const HospitalLandingPage = lazy(() => import('./pages/HospitalLandingPage'));

// Dashboard components - lazy loaded as a group
const DashboardComponents = lazy(() => import('./components/dashboard/DashboardComponents'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
// Realtime Dashboard - Real-time AI Discussion Monitoring Center
const RealtimeDashboard = lazy(() => import('./pages/RealtimeDashboard'));

// Chat - lazy loaded (using V2 with Agent mode support)
const UnifiedChatSidebar = lazy(() => import('./components/chat/UnifiedChatSidebar'));
const UnifiedChatInterface = lazy(() => import('./components/chat').then(m => ({ default: m.UnifiedChatInterface })));
// New unified agent chat (replaces all chat modes)
const UnifiedAgentChat = lazy(() => import('./components/chat/UnifiedAgentChat'));

// Terminal - lazy loaded
const TerminalSidebar = lazy(() => import('./components/terminal/TerminalSidebar'));

// Modal - lazy loaded
const TaskDetailsModal = lazy(() => import('./components/dashboard/TaskDetailsModal').then(m => ({ default: m.TaskDetailsModal })));

// Pages - lazy loaded with route-based code splitting

// Core pages
const FileTreePage = lazy(() => import('./pages/FileTreePage'));
const WorkspaceAnalyzerPage = lazy(() => import('./pages/WorkspaceAnalyzerPage'));

// Main feature pages
const UnifiedMonitoringDashboard = lazy(() => import('./pages/unified/UnifiedMonitoringDashboard').then(m => ({ default: m.default as any })));
const LearningAndEvolutionDashboard = lazy(() => import('./pages/unified/LearningAndEvolutionDashboard').then(m => ({ default: m.default as any })));
const LearningDashboard = lazy(() => import('./pages/LearningDashboard'));
const SecurityDashboard = lazy(() => import('./pages/SecurityDashboard'));
const SelfHealingDashboard = lazy(() => import('./pages/SelfHealingDashboard'));

// Integration pages
const CheckpointsPage = lazy(() => import('./pages/CheckpointsPage').then(m => ({ default: m.CheckpointsPage as any })));
const AISettingsPage = lazy(() => import('./pages/AISettingsPage'));
// NOTE: N8n removed (2026-01-26) - not used in production

// Legacy pages (kept for backward compatibility)
const TaskMasterTestRunner = lazy(() => import('./pages/TaskMasterTestRunner'));
const TaskMasterAIPage = lazy(() => import('./pages/TaskMasterAIPage'));

// Web Downloader - TypeScript migration with visual comparison
const WebDownloaderPage = lazy(() => import('./pages/WebDownloaderPage'));

const PlanPage = lazy(() => import('./pages/PlanPage'));

// Unified Workflow Page - Plan → Task → Execution → Test → Report
const UnifiedWorkflowPage = lazy(() => import('./pages/UnifiedWorkflowPage'));

// Integrated Workflow - Kanban + TaskMaster + Plan 통합
const IntegratedWorkflowPage = lazy(() => import('./pages/IntegratedWorkflowPage'));


// Remote Projects - SSH-based remote project management
const RemoteProjectsPage = lazy(() => import('./pages/RemoteProjectsPage'));

// AI Benchmark Dashboard - Performance comparison & collaboration matrix
const BenchmarkDashboard = lazy(() => import('./pages/BenchmarkDashboard'));

// Discussion Pages - Real-time AI Discussion Interface
const RealtimeDiscussionPage = lazy(() => import('./pages/RealtimeDiscussionPage'));
const DiscussionLobby = lazy(() => import('./pages/DiscussionLobby'));

// Designer - NCO Designer Vibe Tool (Figma + Code + AI)
const DesignerPage = lazy(() => import('./pages/DesignerPage'));

// VibeCoding - OpenVibe Studio (NCO-based Vibe Coding Platform)
const VibeCodingPage = lazy(() => import('./pages/VibeCodingPage'));

// Art Museum - Figma Design Implementation with NCO AI
const ArtMuseumPage = lazy(() => import('./pages/ArtMuseumPage'));

// LLM Agent - RAG Knowledge Base & Metrics Dashboard
const LLMAgentPage = lazy(() => import('./pages/LLMAgentPage'));

// Library Manager - Golden Stack Library Management
const LibraryPage = lazy(() => import('./pages/LibraryPage'));

// Loading component - memoized for better performance
const PageLoader = memo(() => (
  <div className="flex items-center justify-center min-h-screen">
    <div className="text-center">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
      <p className="text-muted-foreground">Loading...</p>
    </div>
  </div>
));
PageLoader.displayName = 'PageLoader';

// Lightweight loading component for modals
const ModalLoader = memo(() => (
  <div className="flex items-center justify-center p-8">
    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
  </div>
));
ModalLoader.displayName = 'ModalLoader';

function App() {
  // Terminal state
  const [isTerminalOpen, setIsTerminalOpen] = useState(false);
  const [terminalWidth, setTerminalWidth] = useState(480);

  // Chat state for SSE-based chat
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatWidth, setChatWidth] = useState(384);

  // SSE disabled - NCO uses WebSocket (/nco-ws) for real-time updates
  // useSSEConnection();

  // Enable real-time toast notifications for task events
  useTaskNotifications();

  // Initialize workflow system for Discussion ↔ Plan ↔ Kanban sync
  // Deferred to idle time to avoid blocking initial render (~1-2s savings)
  useEffect(() => {
    const initWorkflow = () => {
      initializeWorkflow('ws://localhost:6201', 'sequential').catch((error) => {
        appLog.warn('Workflow initialization failed:', error);
        // Continue without real-time sync
      });
    };

    // Use requestIdleCallback for non-blocking initialization
    if ('requestIdleCallback' in window) {
      const idleId = requestIdleCallback(initWorkflow, { timeout: 3000 });
      return () => cancelIdleCallback(idleId);
    } else {
      // Fallback: defer with setTimeout
      const timeoutId = setTimeout(initWorkflow, 100);
      return () => clearTimeout(timeoutId);
    }
  }, []);

  // 🔥 세션 종료 시 웹다운로더 로컬 서버만 정리
  useEffect(() => {
    const cleanupServers = async () => {
      appLog.debug('Session cleanup - stopping local servers...');
      try {
        // 웹다운로더 로컬 서버 모두 중지
        await fetch('/api/downloader/local-server-stop-all', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        }).catch(() => {});

        appLog.debug('Session cleanup completed');
      } catch (e) {
        appLog.error('Session cleanup error:', e);
      }
    };

    // beforeunload 이벤트에서 cleanup 실행
    const handleBeforeUnload = () => {
      // 🔥 FIX: sendBeacon requires proper JSON blob for POST body
      const blob = new Blob([JSON.stringify({})], { type: 'application/json' });
      navigator.sendBeacon('/api/downloader/local-server-stop-all', blob);
    };

    window.addEventListener('beforeunload', handleBeforeUnload);

    // 컴포넌트 언마운트 시 cleanup
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      cleanupServers();
    };
  }, []);

  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const handleRefresh = () => {
    setRefreshTrigger(prev => prev + 1);
    window.dispatchEvent(new CustomEvent('dashboard-refresh'));
  };

  // Initialize page from URL path with redirect handling
  const getInitialPage = (): { page: PageType; id: string | null } => {
    const pathParts = window.location.pathname.substring(1).split('/');
    const path = pathParts[0];
    const id = pathParts[1] || null;

    // Legacy route redirects to new unified pages
    const redirectMap: Record<string, { page: PageType; tab?: string }> = {
      'event-monitoring': { page: 'monitoring', tab: 'events' },
      'monitor': { page: 'monitoring', tab: 'messages' },
      'healthMonitoring': { page: 'monitoring', tab: 'health' },
      'issue-log': { page: 'monitoring', tab: 'issues' },
      'task-master': { page: 'tasks', tab: 'active' },
      'daemon-tasks': { page: 'tasks', tab: 'daemon' },
      'tool-usage': { page: 'tasks', tab: 'analytics' },
      'skills': { page: 'marketplace', tab: 'installed' },
      'streaming-marketplace': { page: 'marketplace', tab: 'streaming' },
      'ai-personas': { page: 'personas', tab: 'gallery' },
      'persona-management': { page: 'personas', tab: 'editor' },
      'recovery': { page: 'health', tab: 'recovery' },
      'history': { page: 'learning', tab: 'history' },
      'self-evolving': { page: 'learning', tab: 'evolution' },
      // Removed menus - redirect to integrated workflow
      'tasks': { page: 'integrated-workflow' },
      'kanban': { page: 'integrated-workflow' },
      // New sidebar structure redirects
      'collaboration': { page: 'integrated-workflow' },
      'personas': { page: 'settings', tab: 'personas' },
      'marketplace': { page: 'settings', tab: 'marketplace' },
      'health': { page: 'monitoring', tab: 'system-health' },
      'workspace-test': { page: 'tasks', tab: 'workspace' },
      'matrix-view': { page: 'monitoring', tab: 'matrix' },
      'uml-diagram': { page: 'workspace-analyzer' },
      // MCP moved to settings tab
      'mcp': { page: 'settings', tab: 'mcp' },
    };

    // Check if this is a legacy route that needs redirection
    if (redirectMap[path]) {
      const redirect = redirectMap[path];
      const newUrl = redirect.tab ? `/${redirect.page}?tab=${redirect.tab}` : `/${redirect.page}`;
      window.history.replaceState({}, '', newUrl);
      return { page: redirect.page, id: null };
    }

    const validPages: PageType[] = [
      'landing', 'dashboard', 'legacy-dashboard', 'file-tree', 'workspace-analyzer', 'chat',
      'monitoring', 'learning', 'security', 'self-healing', 'plan',
      'workflow', // Unified Workflow Page (Plan → Task → Execution → Report)
      'integrated-workflow', // Kanban + TaskMaster + Plan 통합
      'mcp', 'checkpoints', 'settings',
      'web-downloader', // Web Downloader with visual comparison
      'hospital', // Hospital Landing Page
      'benchmark', // AI Benchmark Dashboard
      'discussion-lobby', // Discussion Lobby
      'discussion', // Real-time Discussion Page (with :sessionId param)
      'remote-projects', // Remote Projects - SSH Remote Server Management
      'designer', // NCO Designer Vibe Tool (Figma + Code + AI)
      'vibe-coding', // OpenVibe Studio - NCO-based Vibe Coding Platform
      'art-museum', // Art Museum - Figma Design with NCO AI
      'llm-agent', // LLM Agent - RAG Knowledge Base & Metrics
      'library', // Library Manager - Golden Stack
      // Legacy pages (kept for backward compatibility)
      'test-runner', 'task-master-ai'
    ];

    // Root path ('/') shows original dashboard with AI status
    // Use 'realtime' for real-time AI discussion dashboard, 'discussion-lobby' for lobby
    if (!path || path === '') {
      return { page: 'dashboard', id: null };
    }

    if (validPages.includes(path as PageType)) {
      return { page: path as PageType, id: id };
    }

    // Default to dashboard if path is not recognized
    return { page: 'dashboard', id: null };
  };

  const [currentPage, setCurrentPage] = useState<PageType>(getInitialPage().page);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(getInitialPage().id);

  const handleNavigate = (page: PageType, id: string | null = null, search?: string | null) => {
    setCurrentPage(page);
    setSelectedPlanId(id);
    let url = id ? `/${page}/${id}` : `/${page}`;
    if (search) url += search;
    window.history.pushState({}, '', url);
  };
  
  const contextNavigate = (path: string) => {
    if (path === '/' || path === '') {
      handleNavigate('dashboard');
      return;
    }

    try {
      const url = new URL(path, 'http://dummy.com');
      const cleanPath = url.pathname.startsWith('/') ? url.pathname.substring(1) : url.pathname;
      const parts = cleanPath.split('/');
      const page = parts[0] as PageType;
      const id = parts[1] || null;
      
      handleNavigate(page, id, url.search);
    } catch (e) {
      appLog.error('Invalid path:', path);
      const [base] = path.split('?');
      const parts = base.startsWith('/') ? base.substring(1).split('/') : base.split('/');
      handleNavigate(parts[0] as PageType, parts[1] || null);
    }
  };

  // Handle browser back/forward buttons
  useEffect(() => {
    const handlePopState = () => {
      const { page, id } = getInitialPage();
      setCurrentPage(page);
      setSelectedPlanId(id);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleTaskClick = (task: Task) => {
    setSelectedTaskId(task.id);
  };

  const renderPage = () => {
    switch (currentPage) {
      // Core pages
      case 'landing':
        return <LandingPage />;
      case 'hospital':
        return <HospitalLandingPage />;
      case 'dashboard':
        return <RealtimeDashboard />;  // 실시간 AI 소통 대시보드 (기본)
      case 'legacy-dashboard':
        return <DashboardPage />;  // 옛날 대시보드 (레거시)
      case 'file-tree':
        return <FileTreePage />;
      case 'workspace-analyzer':
        return <WorkspaceAnalyzerPage />;
      case 'chat': {
        // Support mode parameter for different chat interfaces
        // Default to 'unified' mode which auto-detects optimal mode from natural language
        const urlParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
        const chatMode = urlParams?.get('mode') || 'unified'; // Default: unified mode with auto-detection
        const supportedModes = ['individual', 'parallel', 'discussion', 'consensus', 'delegation', 'agent', 'unified'];
        if (supportedModes.includes(chatMode)) {
          return <UnifiedChatInterface initialMode={chatMode as any} />;
        }
        return <UnifiedChatInterface initialMode="unified" />;
      }

      // Main feature pages
      case 'monitoring':
        return <UnifiedMonitoringDashboard />;
      case 'learning':
        return <LearningDashboard />;
      case 'security':
        return <SecurityDashboard />;
      case 'self-healing':
        return <SelfHealingDashboard />;
      case 'plan':
        return <PlanPage planId={selectedPlanId} />;
      case 'workflow':
        return <UnifiedWorkflowPage planId={selectedPlanId} />;
      case 'integrated-workflow':
        return <IntegratedWorkflowPage />;
      case 'remote-projects':
        return <RemoteProjectsPage />;

      // Integration pages
      case 'checkpoints':
        return <CheckpointsPage />;
      case 'settings':
        return <AISettingsPage />;

      // Web Downloader
      case 'web-downloader':
        return <WebDownloaderPage />;

      // AI Benchmark Dashboard
      case 'benchmark':
        return <BenchmarkDashboard />;

      // Discussion Pages
      case 'discussion-lobby':
        return <DiscussionLobby />;
      case 'discussion':
        return <RealtimeDiscussionPage />;

      // Designer - NCO Designer Vibe Tool (Figma + Code + AI)
      case 'designer':
        return <DesignerPage />;

      // VibeCoding - OpenVibe Studio (NCO-based Vibe Coding Platform)
      case 'vibe-coding':
        return <VibeCodingPage />;

      // Art Museum - Figma Design with NCO AI
      case 'art-museum':
        return <ArtMuseumPage />;

      // LLM Agent - RAG Knowledge Base & Metrics
      case 'llm-agent':
        return <LLMAgentPage />;

      // Library Manager
      case 'library':
        return <LibraryPage />;

      // Legacy pages (kept for backward compatibility)
      case 'test-runner':
        return <TaskMasterTestRunner />;
      case 'task-master-ai':
        return <TaskMasterAIPage />;

      default:
        return <DashboardPage />;
    }
  };

  // Render content based on page type - providers are kept outside to prevent remounting
  const renderContent = () => {
    // Landing pages render without MainLayout (full-screen experiences)
    if (currentPage === 'landing' || currentPage === 'hospital' || currentPage === 'art-museum') {
      return (
        <>
          <ErrorBoundary>
            <Suspense fallback={<PageLoader />}>
              {renderPage()}
            </Suspense>
          </ErrorBoundary>
          <WorkspaceManager />
        </>
      );
    }

    // Main pages with MainLayout
    return (
      <>
        <MainLayout
          currentPage={currentPage}
          onNavigate={handleNavigate}
          onRefresh={currentPage === 'dashboard' ? handleRefresh : undefined}
          onTerminalToggle={() => setIsTerminalOpen(!isTerminalOpen)}
          isTerminalOpen={isTerminalOpen}
          terminalWidth={terminalWidth}
          onChatToggle={() => setIsChatOpen(!isChatOpen)}
          isChatOpen={isChatOpen}
          chatWidth={chatWidth}
        >

          <ErrorBoundary>
            <Suspense fallback={<PageLoader />}>
              {renderPage()}
            </Suspense>
          </ErrorBoundary>
        </MainLayout>

        {/* Modals - lazy loaded */}
        {selectedTaskId && (
          <ErrorBoundary>
            <Suspense fallback={<ModalLoader />}>
              <TaskDetailsModal
                taskId={selectedTaskId}
                onClose={() => setSelectedTaskId(null)}
              />
            </Suspense>
          </ErrorBoundary>
        )}

        {/* Command Palette - lazy loaded (only active on Ctrl+K) */}
        <ErrorBoundary>
          <Suspense fallback={null}>
            <CommandPalette onTaskSelect={handleTaskClick} />
          </Suspense>
        </ErrorBoundary>

        {/* Debug Panel - lazy loaded (dev overlay) */}
        <ErrorBoundary>
          <Suspense fallback={null}>
            <DebugPanel chatWidth={chatWidth} isChatOpen={isChatOpen} />
          </Suspense>
        </ErrorBoundary>

        {/* Terminal Sidebar - lazy loaded (positioned left of chat sidebar) */}
        {isTerminalOpen && (
          <ErrorBoundary>
            <Suspense fallback={null}>
              <TerminalSidebar
                isOpen={isTerminalOpen}
                onClose={() => setIsTerminalOpen(false)}
                onWidthChange={setTerminalWidth}
                rightOffset={isChatOpen ? chatWidth : 0}
              />
            </Suspense>
          </ErrorBoundary>
        )}

        {/* Chat Sidebar - Unified Agent Chat */}
        {isChatOpen && (
          <ErrorBoundary>
            <Suspense fallback={null}>
              <UnifiedChatSidebar
                workspaceId="nco-dashboard"
                isOpen={isChatOpen}
                onClose={() => setIsChatOpen(false)}
                onWidthChange={setChatWidth}
              />
            </Suspense>
          </ErrorBoundary>
        )}

        {/* Global Workspace Manager Modal */}
        <WorkspaceManager />
      </>
    );
  };

  // All providers are kept at the top level to prevent remounting during navigation
  // This ensures SSE connections and background tasks persist across page changes
  return (
    <NavigationProvider navigate={contextNavigate} currentPath={currentPage}>
      <I18nProvider>
        <WorkspaceProvider>
          <AIProviderProvider>
            <RateLimitProvider>
              <WebDownloaderProvider>
                {renderContent()}
              </WebDownloaderProvider>
            </RateLimitProvider>
          </AIProviderProvider>
        </WorkspaceProvider>
      </I18nProvider>
    </NavigationProvider>
  );
}

export default App;

// HMR Test Sun Jan 25 20:08:11 KST 2026

// HMR test 1769339434977