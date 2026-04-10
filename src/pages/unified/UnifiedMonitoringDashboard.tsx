import { Activity, AlertCircle, MessageSquare, Shield } from 'lucide-react';

import React, { useState, useEffect, lazy, Suspense } from 'react';
import { useTranslation } from '@/lib/i18n';

// Lazy load tab components for better code splitting
const EventsTab = lazy(() => import('./tabs/EventsTab').then(m => ({ default: m.EventsTab })));
const MessagesTab = lazy(() => import('./tabs/MessagesTab').then(m => ({ default: m.MessagesTab })));
const IssuesTab = lazy(() => import('./tabs/IssuesTab').then(m => ({ default: m.IssuesTab })));
const SystemHealthTab = lazy(() => import('./tabs/SystemHealthTab').then(m => ({ default: m.SystemHealthTab })));

type TabType = 'events' | 'messages' | 'issues' | 'system-health';

interface TabConfig {
  id: TabType;
  label: string;
  icon: React.ReactNode;
  description: string;
}

// Tab icons (static, no translation needed)
const tabIcons: Record<TabType, React.ReactNode> = {
  events: <Shield className="h-5 w-5" />,
  messages: <MessageSquare className="h-5 w-5" />,
  issues: <AlertCircle className="h-5 w-5" />,
  'system-health': <Activity className="h-5 w-5" />,
};

// Tab IDs for iteration
const tabIds: TabType[] = ['events', 'messages', 'issues', 'system-health'];

// Loading skeleton
const TabSkeleton = () => (
  <div className="space-y-4 animate-pulse">
    <div className="h-8 bg-muted rounded w-1/4"></div>
    <div className="h-64 bg-muted rounded"></div>
  </div>
);

export const UnifiedMonitoringDashboard: React.FC = () => {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<TabType>(() => {
    const params = new URLSearchParams(window.location.search);
    const tab = params.get('tab') as TabType;
    return tabIds.includes(tab) ? tab : 'events';
  });

  // Build tabs with translations
  const tabs: TabConfig[] = tabIds.map((id) => ({
    id,
    icon: tabIcons[id],
    label: t(`monitoring.tab.${id}` as any),
    description: t(`monitoring.tab.${id}.desc` as any),
  }));

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    params.set('tab', activeTab);
    const newUrl = `${window.location.pathname}?${params.toString()}`;
    window.history.replaceState({}, '', newUrl);
  }, [activeTab]);

  const renderTabContent = () => {
    switch (activeTab) {
      case 'events':
        return <EventsTab />;
      case 'messages':
        return <MessagesTab />;
      case 'issues':
        return <IssuesTab />;
      case 'system-health':
        return <SystemHealthTab />;
      default:
        return <EventsTab />;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-3xl font-bold tracking-tight flex items-center gap-3 dark:text-foreground">
          <Shield className="h-8 w-8 text-primary" />
          {t('monitoring.title')}
        </h2>
        <p className="text-muted-foreground mt-1">
          {t('monitoring.subtitle')}
        </p>
      </div>

      {/* Tab Navigation */}
      <div className="bg-card border rounded-lg dark:border-border">
        <div className="flex border-b dark:border-border overflow-x-auto">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-6 py-4 font-medium transition-colors whitespace-nowrap border-b-2 ${
                activeTab === tab.id
                  ? 'border-primary text-primary bg-primary/5'
                  : 'border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/50'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Tab Description */}
        <div className="px-6 py-3 bg-muted/30 border-b dark:border-border">
          <p className="text-sm text-muted-foreground">
            {tabs.find(t => t.id === activeTab)?.description}
          </p>
        </div>

        {/* Tab Content */}
        <div className="p-6">
          <Suspense fallback={<TabSkeleton />}>
            {renderTabContent()}
          </Suspense>
        </div>
      </div>

      {/* Quick Stats Footer */}
      <div className="bg-muted/30 border rounded-lg p-6 dark:border-border">
        <h3 className="text-lg font-semibold mb-3 dark:text-foreground">{t('monitoring.features')}</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
          <div>
            <div className="font-medium text-green-600 dark:text-green-400 mb-1">{t('monitoring.feature.events')}</div>
            <div className="text-muted-foreground">{t('monitoring.feature.events.desc')}</div>
          </div>
          <div>
            <div className="font-medium text-blue-600 dark:text-blue-400 mb-1">{t('monitoring.feature.messages')}</div>
            <div className="text-muted-foreground">{t('monitoring.feature.messages.desc')}</div>
          </div>
          <div>
            <div className="font-medium text-purple-600 dark:text-purple-400 mb-1">{t('monitoring.feature.health')}</div>
            <div className="text-muted-foreground">{t('monitoring.feature.health.desc')}</div>
          </div>
          <div>
            <div className="font-medium text-orange-600 dark:text-orange-400 mb-1">{t('monitoring.feature.issues')}</div>
            <div className="text-muted-foreground">{t('monitoring.feature.issues.desc')}</div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default UnifiedMonitoringDashboard;
