/**
 * NCO Auto Repair Panel (formerly HealthcareDashboard)
 * Main UI component for healthcare monitoring and management
 */

import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle,
  XCircle,
  RefreshCw,
  Play,
  Pause,
  Wrench,
  Package,
  Clock,
  Shield,
  Download,
  Trash2,
  ChevronDown,
  ChevronRight,
  History,
} from 'lucide-react';
import { useHealthcare, useFeatureDetection, useHealthcareHistory } from '@/hooks/useHealthcare';
import type {
  HealthStatus,
  ComponentHealthCheck,
  HealthIssue,
  Feature,
  HealthcareEvent,
  RepairAction,
} from '@/lib/healthcare';

// Status color mapping
const STATUS_COLORS: Record<HealthStatus, string> = {
  healthy: 'text-green-500',
  degraded: 'text-yellow-500',
  unhealthy: 'text-orange-500',
  critical: 'text-red-500',
  unknown: 'text-gray-500',
};

const STATUS_BG: Record<HealthStatus, string> = {
  healthy: 'bg-green-100 dark:bg-green-900/30',
  degraded: 'bg-yellow-100 dark:bg-yellow-900/30',
  unhealthy: 'bg-orange-100 dark:bg-orange-900/30',
  critical: 'bg-red-100 dark:bg-red-900/30',
  unknown: 'bg-gray-100 dark:bg-background/30',
};

const StatusIcon: React.FC<{ status: HealthStatus; size?: number }> = ({ status, size = 20 }) => {
  const className = STATUS_COLORS[status];
  switch (status) {
    case 'healthy':
      return <CheckCircle size={size} className={className} />;
    case 'degraded':
      return <AlertTriangle size={size} className={className} />;
    case 'unhealthy':
    case 'critical':
      return <XCircle size={size} className={className} />;
    default:
      return <Activity size={size} className={className} />;
  }
};

/**
 * Main Auto Repair Panel Component
 */
export default function AutoRepairPanel() {
  const {
    status,
    isRunning,
    config,
    start,
    stop,
    forceCheck,
    triggerRepair,
    updateConfig,
    clearHistory,
    resetStatistics,
  } = useHealthcare();

  const { features, missingFeatures, installFeature, isLoading: featuresLoading } = useFeatureDetection();
  const history = useHealthcareHistory(50);

  const [activeTab, setActiveTab] = useState<'overview' | 'issues' | 'features' | 'history' | 'settings'>('overview');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [expandedComponent, setExpandedComponent] = useState<string | null>(null);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await forceCheck();
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleRepair = async (action: RepairAction) => {
    await triggerRepair(action);
  };

  const handleInstallFeature = async (featureId: string) => {
    await installFeature(featureId);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className={`p-3 rounded-lg ${STATUS_BG[status?.overall || 'unknown']}`}>
            <Shield className={`h-6 w-6 ${STATUS_COLORS[status?.overall || 'unknown']}`} />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Auto Healthcare</h1>
            <p className="text-sm text-muted-foreground">
              System health monitoring and auto-repair
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="nco-button-secondary"
          >
            <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>

          <button
            onClick={isRunning ? stop : start}
            className={isRunning ? 'nco-button-destructive' : 'nco-button-primary'}
          >
            {isRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {isRunning ? 'Stop' : 'Start'}
          </button>
        </div>
      </div>

      {/* Status Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatusCard
          title="System Status"
          value={status?.overall || 'Unknown'}
          icon={<StatusIcon status={status?.overall || 'unknown'} size={24} />}
          status={status?.overall || 'unknown'}
        />
        <StatusCard
          title="Active Issues"
          value={status?.activeIssues.length.toString() || '0'}
          icon={<AlertTriangle className="h-6 w-6 text-yellow-500" />}
          subtitle={`${status?.pendingRepairs.length || 0} pending repairs`}
        />
        <StatusCard
          title="Features"
          value={`${features.filter(f => f.status === 'installed').length}/${features.length}`}
          icon={<Package className="h-6 w-6 text-blue-500" />}
          subtitle={`${missingFeatures.length} missing`}
        />
        <StatusCard
          title="Uptime"
          value={formatUptime(status?.statistics.uptime || 0)}
          icon={<Clock className="h-6 w-6 text-green-500" />}
          subtitle={`${status?.statistics.totalChecks || 0} checks`}
        />
      </div>

      {/* Tab Navigation */}
      <div className="flex border-b border-border">
        {(['overview', 'issues', 'features', 'history', 'settings'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
              activeTab === tab
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            {tab.charAt(0).toUpperCase() + tab.slice(1)}
            {tab === 'issues' && status?.activeIssues.length ? (
              <span className="ml-2 px-1.5 py-0.5 text-xs bg-red-500 text-white rounded-full">
                {status.activeIssues.length}
              </span>
            ) : null}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="min-h-[400px]">
        {activeTab === 'overview' && (
          <OverviewTab
            status={status}
            expandedComponent={expandedComponent}
            setExpandedComponent={setExpandedComponent}
            onRepair={handleRepair}
          />
        )}
        {activeTab === 'issues' && (
          <IssuesTab
            issues={status?.activeIssues || []}
            pendingRepairs={status?.pendingRepairs || []}
            onRepair={handleRepair}
          />
        )}
        {activeTab === 'features' && (
          <FeaturesTab
            features={features}
            missingFeatures={missingFeatures}
            isLoading={featuresLoading}
            onInstall={handleInstallFeature}
          />
        )}
        {activeTab === 'history' && (
          <HistoryTab
            history={history}
            onClear={clearHistory}
          />
        )}
        {activeTab === 'settings' && (
          <SettingsTab
            config={config}
            onUpdate={updateConfig}
            onResetStats={resetStatistics}
          />
        )}
      </div>
    </div>
  );
}

// Sub-components

const StatusCard: React.FC<{
  title: string;
  value: string;
  icon: React.ReactNode;
  status?: HealthStatus;
  subtitle?: string;
}> = ({ title, value, icon, status, subtitle }) => (
  <div className="nco-card p-4">
    <div className="flex items-center justify-between">
      <div>
        <p className="text-sm text-muted-foreground">{title}</p>
        <p className={`text-2xl font-bold ${status ? STATUS_COLORS[status] : ''}`}>
          {value}
        </p>
        {subtitle && <p className="text-xs text-muted-foreground mt-1">{subtitle}</p>}
      </div>
      {icon}
    </div>
  </div>
);

const OverviewTab: React.FC<{
  status: ReturnType<typeof useHealthcare>['status'];
  expandedComponent: string | null;
  setExpandedComponent: (id: string | null) => void;
  onRepair: (action: RepairAction) => void;
}> = ({ status, expandedComponent, setExpandedComponent, onRepair }) => (
  <div className="space-y-4">
    <h3 className="text-lg font-semibold">Component Health</h3>
    <div className="space-y-2">
      {status?.components.map((component: ComponentHealthCheck) => (
        <div key={component.component} className="nco-card">
          <button
            onClick={() => setExpandedComponent(
              expandedComponent === component.component ? null : component.component
            )}
            className="w-full p-4 flex items-center justify-between"
          >
            <div className="flex items-center gap-3">
              <StatusIcon status={component.status} />
              <div className="text-left">
                <p className="font-medium">{component.name}</p>
                <p className="text-sm text-muted-foreground">{component.message}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              {component.responseTime && (
                <span className="text-sm text-muted-foreground">
                  {component.responseTime}ms
                </span>
              )}
              {expandedComponent === component.component ? (
                <ChevronDown className="h-4 w-4" />
              ) : (
                <ChevronRight className="h-4 w-4" />
              )}
            </div>
          </button>

          {expandedComponent === component.component && component.issues.length > 0 && (
            <div className="px-4 pb-4 pt-0 border-t border-border">
              <p className="text-sm font-medium mt-3 mb-2">Issues ({component.issues.length})</p>
              {component.issues.map((issue: HealthIssue) => (
                <div key={issue.id} className="flex items-center justify-between py-2 border-b border-border last:border-0">
                  <div>
                    <p className="text-sm font-medium">{issue.title}</p>
                    <p className="text-xs text-muted-foreground">{issue.description}</p>
                  </div>
                  {issue.autoRepairAvailable && issue.repairAction && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onRepair(issue.repairAction!);
                      }}
                      className="nco-button-secondary text-xs px-2 py-1"
                    >
                      <Wrench className="h-3 w-3 mr-1" />
                      Repair
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>

    {/* Statistics */}
    <div className="mt-6">
      <h3 className="text-lg font-semibold mb-4">Statistics</h3>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatItem label="Total Checks" value={status?.statistics.totalChecks || 0} icon={<Activity />} />
        <StatItem label="Issues Detected" value={status?.statistics.issuesDetected || 0} icon={<AlertTriangle />} />
        <StatItem label="Issues Resolved" value={status?.statistics.issuesResolved || 0} icon={<CheckCircle />} />
        <StatItem label="Repairs Success" value={status?.statistics.repairsSuccessful || 0} icon={<Wrench />} />
      </div>
    </div>
  </div>
);

const StatItem: React.FC<{ label: string; value: number; icon: React.ReactNode }> = ({ label, value, icon }) => (
  <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
    <div className="text-muted-foreground">{icon}</div>
    <div>
      <p className="text-2xl font-bold">{value}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  </div>
);

const IssuesTab: React.FC<{
  issues: HealthIssue[];
  pendingRepairs: RepairAction[];
  onRepair: (action: RepairAction) => void;
}> = ({ issues, onRepair }) => (
  <div className="space-y-4">
    {issues.length === 0 ? (
      <div className="text-center py-12">
        <CheckCircle className="h-12 w-12 text-green-500 mx-auto mb-4" />
        <p className="text-lg font-medium">No Active Issues</p>
        <p className="text-sm text-muted-foreground">All systems are operating normally</p>
      </div>
    ) : (
      issues.map((issue) => (
        <div key={issue.id} className="nco-card p-4">
          <div className="flex items-start justify-between">
            <div className="flex items-start gap-3">
              <div className={`p-2 rounded-lg ${
                issue.severity === 'critical' ? 'bg-red-100 dark:bg-red-900/30' :
                issue.severity === 'high' ? 'bg-orange-100 dark:bg-orange-900/30' :
                issue.severity === 'medium' ? 'bg-yellow-100 dark:bg-yellow-900/30' :
                'bg-blue-100 dark:bg-blue-900/30'
              }`}>
                <AlertTriangle className={`h-5 w-5 ${
                  issue.severity === 'critical' ? 'text-red-500' :
                  issue.severity === 'high' ? 'text-orange-500' :
                  issue.severity === 'medium' ? 'text-yellow-500' :
                  'text-blue-500'
                }`} />
              </div>
              <div>
                <p className="font-medium">{issue.title}</p>
                <p className="text-sm text-muted-foreground">{issue.description}</p>
                <div className="flex items-center gap-2 mt-2">
                  <span className={`text-xs px-2 py-0.5 rounded-full ${
                    issue.severity === 'critical' ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' :
                    issue.severity === 'high' ? 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400' :
                    issue.severity === 'medium' ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400' :
                    'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
                  }`}>
                    {issue.severity}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {new Date(issue.detectedAt).toLocaleTimeString()}
                  </span>
                </div>
              </div>
            </div>
            {issue.autoRepairAvailable && issue.repairAction && (
              <button
                onClick={() => onRepair(issue.repairAction!)}
                className="nco-button-primary"
              >
                <Wrench className="h-4 w-4 mr-1" />
                Auto Repair
              </button>
            )}
          </div>
        </div>
      ))
    )}
  </div>
);

const FeaturesTab: React.FC<{
  features: Feature[];
  missingFeatures: Feature[];
  isLoading: boolean;
  onInstall: (id: string) => void;
}> = ({ features, isLoading, onInstall }) => {
  const categories = ['ai-provider', 'integration', 'plugin', 'monitoring', 'ui-component', 'utility'];

  return (
    <div className="space-y-6">
      {isLoading ? (
        <div className="text-center py-12">
          <RefreshCw className="h-8 w-8 animate-spin mx-auto mb-4" />
          <p>Detecting features...</p>
        </div>
      ) : (
        categories.map((category) => {
          const categoryFeatures = features.filter(f => f.category === category);
          if (categoryFeatures.length === 0) return null;

          return (
            <div key={category}>
              <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                {category.replace('-', ' ')}
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {categoryFeatures.map((feature) => (
                  <div key={feature.id} className="nco-card p-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      {feature.status === 'installed' ? (
                        <CheckCircle className="h-5 w-5 text-green-500" />
                      ) : (
                        <XCircle className="h-5 w-5 text-red-500" />
                      )}
                      <div>
                        <p className="font-medium">{feature.name}</p>
                        <p className="text-xs text-muted-foreground">{feature.description}</p>
                      </div>
                    </div>
                    {feature.status === 'missing' && feature.installAction && (
                      <button
                        onClick={() => onInstall(feature.id)}
                        className="nco-button-secondary text-xs"
                      >
                        <Download className="h-3 w-3 mr-1" />
                        Install
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          );
        })
      )}
    </div>
  );
};

const HistoryTab: React.FC<{
  history: HealthcareEvent[];
  onClear: () => void;
}> = ({ history, onClear }) => (
  <div className="space-y-4">
    <div className="flex items-center justify-between">
      <h3 className="text-lg font-semibold">Event History</h3>
      <button onClick={onClear} className="nco-button-ghost text-sm">
        <Trash2 className="h-4 w-4 mr-1" />
        Clear History
      </button>
    </div>

    {history.length === 0 ? (
      <div className="text-center py-12">
        <History className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
        <p className="text-lg font-medium">No Events</p>
        <p className="text-sm text-muted-foreground">Healthcare events will appear here</p>
      </div>
    ) : (
      <div className="space-y-2">
        {history.map((event) => (
          <div key={event.id} className="flex items-start gap-3 p-3 bg-muted/50 rounded-lg">
            <div className={`p-1 rounded ${
              event.type.includes('completed') ? 'bg-green-100 dark:bg-green-900/30' :
              event.type.includes('failed') ? 'bg-red-100 dark:bg-red-900/30' :
              event.type.includes('issue') ? 'bg-yellow-100 dark:bg-yellow-900/30' :
              'bg-blue-100 dark:bg-blue-900/30'
            }`}>
              {event.type.includes('completed') ? <CheckCircle className="h-4 w-4 text-green-500" /> :
               event.type.includes('failed') ? <XCircle className="h-4 w-4 text-red-500" /> :
               event.type.includes('issue') ? <AlertTriangle className="h-4 w-4 text-yellow-500" /> :
               <Activity className="h-4 w-4 text-blue-500" />}
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium">{event.message}</p>
              <p className="text-xs text-muted-foreground">
                {event.type} - {new Date(event.timestamp).toLocaleString()}
              </p>
            </div>
          </div>
        ))}
      </div>
    )}
  </div>
);

const SettingsTab: React.FC<{
  config: ReturnType<typeof useHealthcare>['config'];
  onUpdate: ReturnType<typeof useHealthcare>['updateConfig'];
  onResetStats: () => void;
}> = ({ config, onUpdate, onResetStats }) => (
  <div className="space-y-6 max-w-2xl">
    <div className="nco-card p-4">
      <h3 className="font-semibold mb-4">Healthcare Settings</h3>

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="font-medium">Auto-Repair</p>
            <p className="text-sm text-muted-foreground">
              Automatically attempt to fix detected issues
            </p>
          </div>
          <button
            onClick={() => onUpdate({ autoRepairEnabled: !config.autoRepairEnabled })}
            className={`relative w-12 h-6 rounded-full transition-colors ${
              config.autoRepairEnabled ? 'bg-primary' : 'bg-muted'
            }`}
          >
            <span className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-transform ${
              config.autoRepairEnabled ? 'translate-x-7' : 'translate-x-1'
            }`} />
          </button>
        </div>

        <div className="flex items-center justify-between">
          <div>
            <p className="font-medium">Auto-Install</p>
            <p className="text-sm text-muted-foreground">
              Automatically install missing features
            </p>
          </div>
          <button
            onClick={() => onUpdate({ autoInstallEnabled: !config.autoInstallEnabled })}
            className={`relative w-12 h-6 rounded-full transition-colors ${
              config.autoInstallEnabled ? 'bg-primary' : 'bg-muted'
            }`}
          >
            <span className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-transform ${
              config.autoInstallEnabled ? 'translate-x-7' : 'translate-x-1'
            }`} />
          </button>
        </div>

        <div>
          <p className="font-medium mb-2">Check Interval</p>
          <select
            value={config.checkInterval}
            onChange={(e) => onUpdate({ checkInterval: parseInt(e.target.value) })}
            className="nco-select w-full"
          >
            <option value={10000}>10 seconds</option>
            <option value={30000}>30 seconds</option>
            <option value={60000}>1 minute</option>
            <option value={300000}>5 minutes</option>
          </select>
        </div>

        <div>
          <p className="font-medium mb-2">Max Repair Attempts</p>
          <select
            value={config.maxRepairAttempts}
            onChange={(e) => onUpdate({ maxRepairAttempts: parseInt(e.target.value) })}
            className="nco-select w-full"
          >
            <option value={1}>1</option>
            <option value={3}>3</option>
            <option value={5}>5</option>
            <option value={10}>10</option>
          </select>
        </div>
      </div>
    </div>

    <div className="nco-card p-4">
      <h3 className="font-semibold mb-4">Notifications</h3>

      <div className="flex items-center justify-between">
        <div>
          <p className="font-medium">Enable Notifications</p>
          <p className="text-sm text-muted-foreground">
            Show toast notifications for health events
          </p>
        </div>
        <button
          onClick={() => onUpdate({
            notifications: { ...config.notifications, enabled: !config.notifications.enabled }
          })}
          className={`relative w-12 h-6 rounded-full transition-colors ${
            config.notifications.enabled ? 'bg-primary' : 'bg-muted'
          }`}
        >
          <span className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-transform ${
            config.notifications.enabled ? 'translate-x-7' : 'translate-x-1'
          }`} />
        </button>
      </div>
    </div>

    <div className="nco-card p-4">
      <h3 className="font-semibold mb-4">Data Management</h3>
      <button onClick={onResetStats} className="nco-button-destructive">
        <Trash2 className="h-4 w-4 mr-2" />
        Reset Statistics
      </button>
    </div>
  </div>
);

// Utility functions
function formatUptime(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);

  if (hours > 0) {
    return `${hours}h ${minutes % 60}m`;
  }
  if (minutes > 0) {
    return `${minutes}m ${seconds % 60}s`;
  }
  return `${seconds}s`;
}

// Re-export as HealthcareDashboard for backwards compatibility
export { AutoRepairPanel as HealthcareDashboard };
