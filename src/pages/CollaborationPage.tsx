import { Activity, AlertCircle, ArrowLeft, MessageSquare, Send, Users } from 'lucide-react';

import { useState } from 'react';
import { CollaborationSessionList } from '@/components/collaboration/CollaborationSessionList';
import { CollaborationTimeline } from '@/components/collaboration/CollaborationTimeline';
import { AIMessagePanel } from '@/components/collaboration/AIMessagePanel';
import { TaskDelegationPanel } from '@/components/collaboration/TaskDelegationPanel';
import { UnsolvedTasksPanel } from '@/components/collaboration/UnsolvedTasksPanel';
import { RealtimeStatusOverview } from '@/components/collaboration/RealtimeStatusOverview';
import { useTranslation } from '@/lib/i18n';

type TabType = 'status' | 'sessions' | 'messages' | 'delegation' | 'unsolved';

export function CollaborationPage() {
  const { t } = useTranslation();
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabType>('sessions');

  // If viewing a specific session, show timeline
  if (selectedSessionId) {
    return (
      <div className="space-y-6">
        {/* Back Button */}
        <button
          onClick={() => setSelectedSessionId(null)}
          className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('collaboration.backToSessions')}
        </button>

        {/* Timeline Detail */}
        <CollaborationTimeline sessionId={selectedSessionId} />
      </div>
    );
  }

  const tabs = [
    { id: 'status' as TabType, label: t('collaboration.tabs.realtimeStatus'), icon: Activity },
    { id: 'sessions' as TabType, label: t('collaboration.tabs.sessions'), icon: Users },
    { id: 'messages' as TabType, label: t('collaboration.tabs.messages'), icon: MessageSquare },
    { id: 'delegation' as TabType, label: t('collaboration.tabs.delegation'), icon: Send },
    { id: 'unsolved' as TabType, label: t('collaboration.tabs.unsolved'), icon: AlertCircle },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center gap-3 mb-2">
          <Users className="h-8 w-8 text-primary" />
          <h2 className="text-3xl font-bold tracking-tight">{t('collaboration.title')}</h2>
        </div>
        <p className="text-muted-foreground">
          {t('collaboration.description')}
        </p>
      </div>

      {/* Tabs */}
      <div className="border-b">
        <nav className="flex gap-4">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-2 border-b-2 transition-colors ${
                  activeTab === tab.id
                    ? 'border-primary text-primary'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="font-medium">{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Tab Content */}
      <div className="min-h-[600px]">
        {activeTab === 'status' && (
          <RealtimeStatusOverview />
        )}
        {activeTab === 'sessions' && (
          <CollaborationSessionList
            onSelectSession={setSelectedSessionId}
            limit={50}
          />
        )}
        {activeTab === 'messages' && (
          <AIMessagePanel currentAI="claude-code" />
        )}
        {activeTab === 'delegation' && (
          <TaskDelegationPanel currentAI="claude-code" />
        )}
        {activeTab === 'unsolved' && (
          <UnsolvedTasksPanel currentAI="claude-code" />
        )}
      </div>
    </div>
  );
}
