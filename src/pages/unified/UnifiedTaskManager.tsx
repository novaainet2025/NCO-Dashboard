import { LayoutGrid, Users, Workflow } from 'lucide-react';

import React, { useState, useEffect, lazy, Suspense } from 'react';

// Lazy load tabs for better code splitting
const ActiveTasksTab = lazy(() => import('./tabs/ActiveTasksTab').then(m => ({ default: m.ActiveTasksTab })));
const TaskMasterTab = lazy(() => import('./tabs/TaskMasterTab').then(m => ({ default: m.TaskMasterTab })));
const CollaborationTab = lazy(() => import('./tabs/CollaborationTab').then(m => ({ default: m.CollaborationTab })));

type TabView = 'active' | 'taskmaster' | 'collaboration';

// Loading skeleton for tabs
const TabSkeleton = () => (
  <div className="space-y-4 animate-pulse">
    <div className="h-8 bg-muted rounded w-1/4"></div>
    <div className="h-64 bg-muted rounded"></div>
  </div>
);

export const UnifiedTaskManager: React.FC = () => {
  // Initialize from URL query parameter
  const getInitialView = (): TabView => {
    const params = new URLSearchParams(window.location.search);
    const view = params.get('view') as TabView;
    return ['active', 'taskmaster', 'collaboration'].includes(view) ? view : 'active';
  };

  const [currentView, setCurrentView] = useState<TabView>(getInitialView());

  // Update URL when view changes
  const handleViewChange = (view: TabView) => {
    setCurrentView(view);
    const url = new URL(window.location.href);
    url.searchParams.set('view', view);
    window.history.pushState({}, '', url.toString());
  };

  // Handle browser back/forward
  useEffect(() => {
    const handlePopState = () => {
      setCurrentView(getInitialView());
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const tabs = [
    {
      id: 'active' as TabView,
      label: 'Active Tasks',
      icon: LayoutGrid,
      description: 'Task creation, management & delegation',
    },
    {
      id: 'taskmaster' as TabView,
      label: 'Task Master',
      icon: Workflow,
      description: 'AI orchestration & real-time monitoring',
    },
    {
      id: 'collaboration' as TabView,
      label: 'AI Collaboration',
      icon: Users,
      description: 'Multi-AI collaboration & consensus',
    },
  ];

  const renderContent = () => {
    switch (currentView) {
      case 'active':
        return <ActiveTasksTab />;
      case 'taskmaster':
        return <TaskMasterTab />;
      case 'collaboration':
        return <CollaborationTab />;
      default:
        return <ActiveTasksTab />;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-3xl font-bold tracking-tight dark:text-foreground">
          Unified Task Manager
        </h2>
        <p className="text-muted-foreground mt-1">
          Centralized task management and AI collaboration
        </p>
      </div>

      {/* Tab Navigation */}
      <div className="bg-card rounded-lg border dark:border-border p-2">
        <div className="grid grid-cols-3 gap-2">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = currentView === tab.id;

            return (
              <button
                key={tab.id}
                onClick={() => handleViewChange(tab.id)}
                className={`flex items-center gap-3 px-4 py-3 rounded-md transition-all ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-md'
                    : 'bg-muted/50 hover:bg-muted text-gray-700 dark:text-gray-300'
                }`}
              >
                <Icon className="w-5 h-5" />
                <div className="text-left">
                  <div className="font-semibold">{tab.label}</div>
                  <div className={`text-xs ${isActive ? 'text-blue-100' : 'text-muted-foreground'}`}>
                    {tab.description}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Content Area */}
      <div className="min-h-[600px]">
        <Suspense fallback={<TabSkeleton />}>
          {renderContent()}
        </Suspense>
      </div>
    </div>
  );
};

export default UnifiedTaskManager;
