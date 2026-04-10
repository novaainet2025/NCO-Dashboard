import { ArrowLeft, BarChart3, Menu, MessageSquare, Users } from 'lucide-react';

/**
 * RealtimeDiscussionPage - Real-time AI Discussion Interface
 *
 * Features:
 * - 3-column resizable layout (Participants | Chat | Analysis)
 * - Mobile responsive with tab switching
 * - Real-time sentiment analysis
 * - Topic tracking
 * - Performance metrics
 * - localStorage persistence for panel sizes
 */

import React, { useState, useEffect, useRef } from 'react';
import { useRealtimeDiscussion } from '@/hooks/useRealtimeDiscussion';
import { ResizablePanelLayout } from '@/components/layout';
import type { AIProvider } from '@/types/ai-provider';
import { useNavigation } from '@/context/NavigationContext';

// Subcomponents
import { ParticipantList } from '@/components/discussion/ParticipantList';
import { DiscussionHeader } from '@/components/discussion/DiscussionHeader';
import { MessageList } from '@/components/discussion/MessageList';
import { UserInput } from '@/components/discussion/UserInput';
import { AnalysisPanel } from '@/components/discussion/AnalysisPanel';

import { componentLogger } from '@/lib/logger';
type MobileTab = 'participants' | 'chat' | 'analysis';

export default function RealtimeDiscussionPage() {
  // Get params from URL query
  const urlParams = new URLSearchParams(window.location.search);
  const sessionId = urlParams.get('sessionId') || undefined;
  const mergeTopic = urlParams.get('topic') || undefined;
  const mergeParticipants = urlParams.get('participants')?.split(',').filter(Boolean) as AIProvider[] | undefined;
  const sourceSessionIds = urlParams.get('sourceSessionIds')?.split(',').filter(Boolean);
  const contextMode = urlParams.get('contextMode') || 'lastN';

  const { navigate } = useNavigation();
  const discussion = useRealtimeDiscussion({ sessionId, autoConnect: true });

  const [mobileTab, setMobileTab] = useState<MobileTab>('chat');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isCreatingMergedSession, setIsCreatingMergedSession] = useState(false);
  const mergeAttemptedRef = useRef(false);

  // Auto-create merged session when coming from RealtimeDashboard
  useEffect(() => {
    const createMergedSession = async () => {
      // Only attempt once and only if we have merge params
      if (mergeAttemptedRef.current) return;
      if (!mergeTopic || !mergeParticipants || mergeParticipants.length < 2) return;
      if (sessionId) return; // Already have a session

      mergeAttemptedRef.current = true;
      setIsCreatingMergedSession(true);

      try {
        // Get merged context from sessionStorage
        const storedContext = sessionStorage.getItem('mergedDiscussionContext');
        const mergedContext = storedContext ? JSON.parse(storedContext) : null;

        componentLogger.info('[RealtimeDiscussionPage] Creating merged session:', {
          topic: mergeTopic,
          participants: mergeParticipants,
          sourceSessionIds,
          contextMode,
          hasContext: !!mergedContext,
        });

        // Wait for WebSocket connection
        let attempts = 0;
        while (!discussion.isConnected && attempts < 30) {
          await new Promise(resolve => setTimeout(resolve, 200));
          attempts++;
        }

        if (!discussion.isConnected) {
          componentLogger.error('[RealtimeDiscussionPage] WebSocket not connected after waiting');
          return;
        }

        // Create the merged session
        const newSessionId = await discussion.createSession({
          topic: mergeTopic,
          participants: mergeParticipants,
          enableSentimentAnalysis: true,
          enableTopicTracking: true,
          metadata: {
            isMergedSession: true,
            sourceSessionIds,
            contextMode,
            mergedContext,
          },
        });

        componentLogger.info('[RealtimeDiscussionPage] Merged session created:', newSessionId);

        // Clear the stored context
        sessionStorage.removeItem('mergedDiscussionContext');

        // Update URL without triggering re-render
        const newUrl = `/realtime-discussion?sessionId=${newSessionId}`;
        window.history.replaceState({}, '', newUrl);

        // Start the discussion automatically
        setTimeout(() => {
          discussion.startDiscussion();
        }, 500);

      } catch (err) {
        componentLogger.error('[RealtimeDiscussionPage] Failed to create merged session:', err);
        // Show user-friendly error message
        const errorMessage = err instanceof Error ? err.message : 'Failed to create merged session';
        alert(`세션 생성 실패: ${errorMessage}`);
      } finally {
        setIsCreatingMergedSession(false);
      }
    };

    createMergedSession();
  }, [discussion.isConnected, mergeTopic, mergeParticipants, sourceSessionIds, contextMode, sessionId, discussion]);

  const handleBackToLobby = () => {
    window.history.pushState({}, '', '/discussion-lobby');
    navigate('/discussion-lobby');
  };

  return (
    <div className="flex flex-col h-screen bg-background text-foreground">
      {/* Mobile Header */}
      <div className="lg:hidden flex items-center justify-between p-4 border-b border-border bg-muted/20">
        <button
          onClick={handleBackToLobby}
          className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Lobby
        </button>
        <button
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          className="p-2 hover:bg-muted rounded-lg transition-colors"
        >
          <Menu className="w-5 h-5" />
        </button>
      </div>

      {/* Mobile Tab Switcher */}
      <div className="lg:hidden flex border-b border-border bg-muted/10">
        <button
          onClick={() => setMobileTab('participants')}
          className={`flex-1 flex items-center justify-center gap-2 py-3 text-sm font-medium transition-colors ${
            mobileTab === 'participants'
              ? 'text-primary border-b-2 border-primary'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Users className="w-4 h-4" />
          Participants
        </button>
        <button
          onClick={() => setMobileTab('chat')}
          className={`flex-1 flex items-center justify-center gap-2 py-3 text-sm font-medium transition-colors ${
            mobileTab === 'chat'
              ? 'text-primary border-b-2 border-primary'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <MessageSquare className="w-4 h-4" />
          Chat
        </button>
        <button
          onClick={() => setMobileTab('analysis')}
          className={`flex-1 flex items-center justify-center gap-2 py-3 text-sm font-medium transition-colors ${
            mobileTab === 'analysis'
              ? 'text-primary border-b-2 border-primary'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          Analysis
        </button>
      </div>

      {/* Desktop Layout (3 columns - Resizable) */}
      <div className="hidden lg:block flex-1 overflow-hidden">
        <ResizablePanelLayout
          storageKey="realtime-discussion-layout"
          leftPanel={
            <div className="h-full overflow-y-auto">
              <ParticipantList participants={discussion.participants} />
            </div>
          }
          leftPanelHeader={
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-primary" />
              <span className="font-medium text-sm">Participants</span>
            </div>
          }
          leftPanelConfig={{
            defaultSize: 18,
            minSize: 12,
            maxSize: 30,
            collapsible: true,
          }}
          centerPanel={
            <div className="h-full flex flex-col">
              <DiscussionHeader
                session={discussion.session}
                onPause={discussion.pauseDiscussion}
                onResume={discussion.resumeDiscussion}
                onStop={discussion.stopDiscussion}
              />
              <div className="flex-1 overflow-y-auto">
                <MessageList messages={discussion.messages} />
              </div>
              <div className="border-t border-border">
                <UserInput
                  onSend={discussion.sendMessage}
                  disabled={discussion.session?.status !== 'active'}
                />
              </div>
            </div>
          }
          centerPanelHeader={
            <div className="flex items-center justify-between px-3 py-2">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-primary" />
                <span className="font-medium text-sm">Discussion</span>
              </div>
              <button
                onClick={handleBackToLobby}
                className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
              >
                <ArrowLeft className="w-3 h-3" />
                Lobby
              </button>
            </div>
          }
          rightPanel={
            <div className="h-full overflow-y-auto">
              <AnalysisPanel
                sentiment={discussion.sentimentData}
                topics={discussion.topicData}
                metrics={discussion.metrics}
                session={discussion.session}
              />
            </div>
          }
          rightPanelHeader={
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-primary" />
              <span className="font-medium text-sm">Analysis</span>
            </div>
          }
          rightPanelConfig={{
            defaultSize: 22,
            minSize: 15,
            maxSize: 35,
            collapsible: true,
          }}
        />
      </div>

      {/* Mobile Layout (Tab-based) */}
      <div className="lg:hidden flex-1 overflow-hidden">
        {mobileTab === 'participants' && (
          <div className="h-full overflow-y-auto">
            <ParticipantList participants={discussion.participants} />
          </div>
        )}

        {mobileTab === 'chat' && (
          <div className="h-full flex flex-col">
            <DiscussionHeader
              session={discussion.session}
              onPause={discussion.pauseDiscussion}
              onResume={discussion.resumeDiscussion}
              onStop={discussion.stopDiscussion}
            />
            <div className="flex-1 overflow-y-auto">
              <MessageList messages={discussion.messages} />
            </div>
            <div className="border-t border-border">
              <UserInput
                onSend={discussion.sendMessage}
                disabled={discussion.session?.status !== 'active'}
              />
            </div>
          </div>
        )}

        {mobileTab === 'analysis' && (
          <div className="h-full overflow-y-auto">
            <AnalysisPanel
              sentiment={discussion.sentimentData}
              topics={discussion.topicData}
              metrics={discussion.metrics}
              session={discussion.session}
            />
          </div>
        )}
      </div>

      {/* Merged Session Creation Indicator */}
      {isCreatingMergedSession && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-card border border-border rounded-xl p-8 shadow-2xl flex flex-col items-center gap-4">
            <div className="w-12 h-12 border-4 border-primary/30 border-t-primary rounded-full animate-spin"></div>
            <div className="text-lg font-medium">통합 토론 생성 중...</div>
            <div className="text-sm text-muted-foreground">
              {sourceSessionIds?.length || 0}개 세션을 통합하고 있습니다
            </div>
          </div>
        </div>
      )}

      {/* Connection Status Indicator */}
      {!discussion.isConnected && !isCreatingMergedSession && (
        <div className="fixed bottom-4 right-4 px-4 py-2 bg-red-500/20 border border-red-500/30 rounded-lg text-red-400 text-sm flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse"></div>
          Reconnecting...
        </div>
      )}

      {/* Error Display */}
      {discussion.error && (
        <div className="fixed bottom-4 left-4 right-4 lg:left-auto lg:right-4 lg:w-96 px-4 py-3 bg-red-500/20 border border-red-500/30 rounded-lg text-red-400 text-sm">
          {discussion.error}
        </div>
      )}
    </div>
  );
}
