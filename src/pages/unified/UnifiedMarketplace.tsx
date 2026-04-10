import { Download, ExternalLink, Globe, Package, Zap } from 'lucide-react';

import { useState, lazy, Suspense } from 'react';

// Lazy load tabs for better code splitting
const BrowseTab = lazy(() => import('./tabs/BrowseTab').then(m => ({ default: m.BrowseTab })));
const InstalledTab = lazy(() => import('./tabs/InstalledTab').then(m => ({ default: m.InstalledTab })));
const StreamingTab = lazy(() => import('./tabs/StreamingTab').then(m => ({ default: m.StreamingTab })));

type TabType = 'browse' | 'installed' | 'streaming';

// Loading skeleton
const TabSkeleton = () => (
  <div className="space-y-4 animate-pulse">
    <div className="h-8 bg-muted rounded w-1/4"></div>
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {[1, 2, 3].map(i => (
        <div key={i} className="h-48 bg-muted rounded"></div>
      ))}
    </div>
  </div>
);

export function UnifiedMarketplace() {
  const [activeTab, setActiveTab] = useState<TabType>('browse');

  const tabs = [
    {
      id: 'browse' as TabType,
      label: 'Browse',
      icon: Package,
      description: 'Discover and install skills from marketplace'
    },
    {
      id: 'installed' as TabType,
      label: 'Installed',
      icon: Download,
      description: 'Manage your installed skills'
    },
    {
      id: 'streaming' as TabType,
      label: 'Streaming Search',
      icon: Zap,
      description: 'Real-time search across multiple sources'
    }
  ];

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Skills Marketplace</h1>
          <p className="text-muted-foreground mb-3">
            Discover, install, and manage AI skills for dynamic injection into your workflows
          </p>
          <div className="flex items-center gap-4 text-sm">
            <span className="text-muted-foreground">External Sources:</span>
            <a
              href="https://claudemarketplaces.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
            >
              <Globe className="h-4 w-4" />
              claudemarketplaces.com
            </a>
            <a
              href="https://claudecodemarketplace.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
            >
              <Globe className="h-4 w-4" />
              claudecodemarketplace.com
            </a>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="mb-6">
          <div className="border-b border-border">
            <div className="flex gap-1">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center gap-2 px-4 py-3 border-b-2 transition-colors ${
                      activeTab === tab.id
                        ? 'border-primary text-primary font-medium'
                        : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="mt-2 text-sm text-muted-foreground">
            {tabs.find(t => t.id === activeTab)?.description}
          </div>
        </div>

        {/* Tab Content */}
        <div className="mt-6">
          <Suspense fallback={<TabSkeleton />}>
            {activeTab === 'browse' && <BrowseTab />}
            {activeTab === 'installed' && <InstalledTab />}
            {activeTab === 'streaming' && <StreamingTab />}
          </Suspense>
        </div>
      </div>
    </div>
  );
}
