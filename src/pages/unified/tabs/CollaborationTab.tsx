import { Activity, AlertCircle, ArrowLeft, MessageSquare, Send, Users } from 'lucide-react';

import { useState } from 'react';
import { CollaborationSessionList } from '@/components/collaboration/CollaborationSessionList';
import { CollaborationTimeline } from '@/components/collaboration/CollaborationTimeline';
import { AIMessagePanel } from '@/components/collaboration/AIMessagePanel';
import { TaskDelegationPanel } from '@/components/collaboration/TaskDelegationPanel';
import { UnsolvedTasksPanel } from '@/components/collaboration/UnsolvedTasksPanel';
import { RealtimeStatusOverview } from '@/components/collaboration/RealtimeStatusOverview';

type TabType = 'status' | 'sessions' | 'messages' | 'delegation' | 'unsolved';

export const CollaborationTab: React.FC = () => {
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
          Back to Sessions
        </button>

        {/* Timeline Detail */}
        <CollaborationTimeline sessionId={selectedSessionId} />
      </div>
    );
  }

  const tabs = [
    { id: 'status' as TabType, label: 'Realtime Status', icon: Activity },
    { id: 'sessions' as TabType, label: 'Collaboration Sessions', icon: Users },
    { id: 'messages' as TabType, label: 'AI Messages', icon: MessageSquare },
    { id: 'delegation' as TabType, label: 'Task Delegation', icon: Send },
    { id: 'unsolved' as TabType, label: 'Unsolved Tasks', icon: AlertCircle },
  ];

  return (
    <div className="space-y-6">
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
};
