import { Moon, Sun, Menu, Home, Server, Zap, ShoppingBag, ClipboardList, Users, Brain, Filter, X, BarChart3, Activity, BookOpen, HeartPulse, Shield, Eye, UserCircle, RefreshCw, MessageSquare, AlertCircle, Terminal } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { useFilters } from '@/context/FilterContext';
import { useState } from 'react';
import { toast } from '@/lib/toast';
import { useEnvironment } from '@/lib/useEnvironment';
import { WorkspaceSelector } from '@/components/workspace/WorkspaceSelector';
import { NCOStatusBar } from '@/components/layout/NCOStatusBar';
import { LanguageSelector } from '@/components/shared/LanguageSelector';
import { AILiveStatus } from '@/components/ai/AILiveStatus';
import { useTranslation } from '@/lib/i18n';

import type { PageType } from '../../types/app';

interface HeaderProps {
  onMenuClick: () => void;
  currentPage?: PageType;
  onNavigate?: (page: PageType) => void;
  onRefresh?: () => void;
  // Terminal props
  onTerminalToggle?: () => void;
  isTerminalOpen?: boolean;
  // Chat props for SSE-based chat
  onChatToggle?: () => void;
  isChatOpen?: boolean;
}

export function Header({ onMenuClick, currentPage, onNavigate, onRefresh, onTerminalToggle, isTerminalOpen, onChatToggle, isChatOpen }: HeaderProps) {
  const { theme, toggleTheme } = useTheme();
  const { filters, resetFilters, setWorkspaceFilter, setStatusFilter, setAIFilter } = useFilters();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const { badge: envBadge } = useEnvironment();
  const { t } = useTranslation();

  const handleRefresh = async () => {
    if (isRefreshing || !onRefresh) return;
    setIsRefreshing(true);
    try {
      await onRefresh();
      toast.success('Dashboard refreshed successfully!');
    } finally {
      setTimeout(() => setIsRefreshing(false), 500); // Keep spinning for minimum 500ms
    }
  };

  const activeFilterCount =
    (filters.status?.length || 0) +
    (filters.ai?.length || 0) +
    (filters.workspace?.length || 0) +
    (filters.tags?.length || 0) +
    (filters.keywords?.length || 0) +
    (filters.searchQuery ? 1 : 0);

  const navItems = [
    { id: 'dashboard' as const, icon: Home, label: 'Dashboard' },
    { id: 'monitor' as const, icon: Eye, label: 'Monitor' },
    { id: 'event-monitoring' as const, icon: Shield, label: 'Event Monitoring' },
    { id: 'recovery' as const, icon: Activity, label: 'Recovery' },
    { id: 'history' as const, icon: BookOpen, label: 'History' },
    { id: 'healthMonitoring' as const, icon: HeartPulse, label: 'Health' },
    { id: 'collaboration' as const, icon: Users, label: 'Collaboration' },
    { id: 'smart-router' as const, icon: Brain, label: 'Routing & API' },
    { id: 'tool-usage' as const, icon: BarChart3, label: 'Tool Usage' },
    { id: 'mcp' as const, icon: Server, label: 'MCP' },
    { id: 'skills' as const, icon: Zap, label: 'Skills' },
    { id: 'marketplace' as const, icon: ShoppingBag, label: 'Marketplace' },
    { id: 'ai-personas' as const, icon: UserCircle, label: 'AI Personas' },
    { id: 'workspace-test' as const, icon: ClipboardList, label: 'Workspace' },
    { id: 'issue-log' as const, icon: AlertCircle, label: 'Issue Log' },
  ];

  return (
    <header className="nco-header">
      {/* Main Header */}
      <div className="flex h-14 items-center px-4 gap-4">
        <button
          onClick={onMenuClick}
          className="p-2 hover:bg-muted rounded-md transition-colors md:hidden"
          aria-label={t('header.toggleMenu')}
        >
          <Menu className="h-5 w-5" />
        </button>

        <h1 className="text-xl font-bold">NCO Dashboard</h1>

        {/* Environment Badge */}
        {envBadge && (
          <div
            className={`
              flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-medium
              ${envBadge.color === 'orange' ? 'bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-300 border border-orange-300 dark:border-orange-700' : ''}
              ${envBadge.color === 'blue' ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border border-blue-300 dark:border-blue-700' : ''}
              ${envBadge.color === 'green' ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 border border-green-300 dark:border-green-700' : ''}
              ${envBadge.color === 'gray' ? 'bg-gray-100 dark:bg-gray-900/30 text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-gray-700' : ''}
            `}
            title={`Running on ${envBadge.name}`}
          >
            <span className="text-base">{envBadge.icon}</span>
            <span>{envBadge.name}</span>
          </div>
        )}

        {/* Global Workspace Selector */}
        <WorkspaceSelector compact={true} showSettingsButton={true} />

        {/* NCO Status Indicator */}
        <div className="relative">
          <NCOStatusBar compact={true} />
        </div>

        {/* AI Live Status */}
        <div className="relative">
          <AILiveStatus compact={true} />
        </div>

        <div className="ml-auto flex items-center gap-2">
          {onRefresh && (
            <button
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="p-2 hover:bg-muted rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              aria-label={t('header.refresh')}
              title={t('action.refresh')}
            >
              <RefreshCw className={`h-5 w-5 ${isRefreshing ? 'animate-spin' : ''}`} />
            </button>
          )}
          {onTerminalToggle && (
            <button
              onClick={onTerminalToggle}
              className={`p-2 hover:bg-muted rounded-md transition-colors relative ${isTerminalOpen ? 'bg-green-600 text-white' : ''}`}
              aria-label={t('header.terminal')}
              title={t('header.terminal')}
            >
              <Terminal className="h-5 w-5" />
              {!isTerminalOpen && (
                <span className="absolute -top-1 -right-1 w-2 h-2 bg-green-500 rounded-full" />
              )}
            </button>
          )}
          {onChatToggle && (
            <button
              onClick={onChatToggle}
              className={`p-2 hover:bg-muted rounded-md transition-colors relative ${isChatOpen ? 'bg-primary text-primary-foreground' : ''}`}
              aria-label={t('header.aiChat')}
              title={t('header.aiChat')}
            >
              <MessageSquare className="h-5 w-5" />
              {!isChatOpen && (
                <span className="absolute -top-1 -right-1 w-2 h-2 bg-green-500 rounded-full animate-pulse" />
              )}
            </button>
          )}
          {/* Language Selector */}
          <LanguageSelector variant="compact" />

          <button
            onClick={toggleTheme}
            className="p-2 hover:bg-muted rounded-md transition-colors"
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          >
            {theme === 'dark' ? (
              <Sun className="h-5 w-5" />
            ) : (
              <Moon className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>

      {/* Active Filters Bar */}
      {activeFilterCount > 0 && (
        <div className="px-4 py-2 bg-blue-50 dark:bg-blue-900/20 border-t border-blue-200 dark:border-blue-800">
          <div className="flex items-center justify-between max-w-screen-2xl mx-auto">
            <div className="flex items-center gap-2 flex-wrap">
              <Filter className="h-4 w-4 text-blue-600 dark:text-blue-400 flex-shrink-0" />
              <span className="text-sm font-medium text-blue-800 dark:text-blue-200">
                {t('header.activeFilters')} ({activeFilterCount}):
              </span>

              {/* Workspace Filters */}
              {filters.workspace && filters.workspace.map((w) => (
                <span key={w} className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-blue-100 dark:bg-blue-800 text-blue-800 dark:text-blue-100 rounded-md text-xs font-medium">
                  <span className="opacity-75">Workspace:</span> {w}
                  <button
                    onClick={() => setWorkspaceFilter(filters.workspace!.filter((ws) => ws !== w))}
                    className="hover:text-blue-600 dark:hover:text-blue-300 transition-colors"
                    aria-label={`Remove ${w} filter`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}

              {/* Status Filters */}
              {filters.status && filters.status.map((s) => (
                <span key={s} className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-blue-100 dark:bg-blue-800 text-blue-800 dark:text-blue-100 rounded-md text-xs">
                  <span className="opacity-75">Status:</span> {s}
                  <button
                    onClick={() => setStatusFilter(filters.status!.filter((st) => st !== s))}
                    className="hover:text-blue-600 dark:hover:text-blue-300 transition-colors"
                    aria-label={`Remove ${s} filter`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}

              {/* AI Filters */}
              {filters.ai && filters.ai.map((ai) => (
                <span key={ai} className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-blue-100 dark:bg-blue-800 text-blue-800 dark:text-blue-100 rounded-md text-xs capitalize">
                  <span className="opacity-75">AI:</span> {ai}
                  <button
                    onClick={() => setAIFilter(filters.ai!.filter((a) => a !== ai))}
                    className="hover:text-blue-600 dark:hover:text-blue-300 transition-colors"
                    aria-label={`Remove ${ai} filter`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}

              {/* Search Query */}
              {filters.searchQuery && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-blue-100 dark:bg-blue-800 text-blue-800 dark:text-blue-100 rounded-md text-xs">
                  <span className="opacity-75">Search:</span> "{filters.searchQuery}"
                </span>
              )}
            </div>

            <button
              onClick={resetFilters}
              className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 hover:underline font-medium transition-colors flex-shrink-0 ml-2"
            >
              {t('header.clearAll')}
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
