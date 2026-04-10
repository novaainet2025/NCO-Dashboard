import { Clock, History, MessageSquare, Play, Save, Section, Settings, Sparkles, Target, Users, Copy, Check, ClipboardList } from 'lucide-react';

/**
 * DiscussionLobby - Discussion Creation & Configuration
 *
 * Features:
 * - Topic input
 * - AI participant selection
 * - Discussion settings (rounds, time limit, token budget)
 * - Recent discussions list
 */

import React, { useState, useEffect } from 'react';
import { ncoClient } from '@/lib/nco-client';
import { RealtimeQuickStart } from '@/components/RealtimeQuickStart';
import { useWorkspace } from '@/context/WorkspaceContext';
import type { AIProvider } from '@/types/ai-provider';
import type { AIInfo } from '@/types/chat';
import { useNavigation } from '@/context/NavigationContext';


import { componentLogger } from '@/lib/logger';
interface DiscussionConfig {
  topic: string;
  participants: AIProvider[];
  maxRounds: number;
  timeLimit: number; // minutes
  tokenBudget: number;
  enableSupervisor: boolean;
  discussionMode: 'structured' | 'freeform';
}

interface RecentDiscussion {
  id: string;
  topic: string;
  participants: AIProvider[];
  startTime: number;
  status: 'active' | 'completed';
  messageCount: number;
  workspaceName?: string;  // Workspace isolation support
}

export default function DiscussionLobby() {
  const { currentWorkspace } = useWorkspace();
  const { navigate } = useNavigation();

  const [config, setConfig] = useState<DiscussionConfig>({
    topic: '',
    participants: [],
    maxRounds: 3,
    timeLimit: 30,
    tokenBudget: 10000,
    enableSupervisor: true,
    discussionMode: 'structured',
  });

  const [availableAIs, setAvailableAIs] = useState<AIInfo[]>([]);
  const [recentDiscussions, setRecentDiscussions] = useState<RecentDiscussion[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);

  // Copy single discussion
  const copyDiscussion = (discussion: RecentDiscussion, e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent navigation
    const text = `## 토론 정보
- 토픽: ${discussion.topic}
- 상태: ${discussion.status}
- 참가자: ${discussion.participants.join(', ')}
- 메시지 수: ${discussion.messageCount}개
- 시작 시간: ${new Date(discussion.startTime).toLocaleString()}
- 세션 ID: ${discussion.id}`;

    navigator.clipboard.writeText(text).then(() => {
      setCopiedId(discussion.id);
      setTimeout(() => setCopiedId(null), 2000);
    });
  };

  // Copy all discussions
  const copyAllDiscussions = () => {
    const text = recentDiscussions.slice(0, 5).map((d, i) =>
      `### ${i + 1}. ${d.topic}
- 상태: ${d.status}
- 참가자: ${d.participants.join(', ')}
- 메시지 수: ${d.messageCount}개
- 시작 시간: ${new Date(d.startTime).toLocaleString()}
- 세션 ID: ${d.id}`
    ).join('\n\n');

    navigator.clipboard.writeText(`# 최근 토론 목록\n\n${text}`).then(() => {
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 2000);
    });
  };

  // Load available AIs from enabled providers API
  // Note: Using /api/ai-providers/enabled instead of /api/ai-live-status to avoid rate limiting
  // The status bar already polls ai-live-status, so we don't need duplicate requests
  useEffect(() => {
    const loadAIs = async () => {
      try {
        const response = await fetch('/api/ai-providers/enabled');
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const data = await response.json();

        // Transform enabled providers to AIInfo format
        // Extract provider IDs from the response structure
        const providerList = Array.isArray(data.providers)
          ? data.providers.map((p: any) => typeof p === 'string' ? p : p.id)
          : Array.isArray(data) ? data : [];

        const providers = providerList.map((id: string) => ({
          id,
          name: id.charAt(0).toUpperCase() + id.slice(1).replace(/-/g, ' '),
          isRunning: true, // Assume enabled providers are running
          isRateLimited: false,
          status: 'idle',
          color: getProviderColor(id),
        }));
        setAvailableAIs(providers);
      } catch (error) {
        componentLogger.error('Failed to load AI providers:', error);
      }
    };

    loadAIs();
    // Poll every 30s - we don't need frequent updates for enabled providers
    const interval = setInterval(loadAIs, 30000);
    return () => clearInterval(interval);
  }, []);

  // Helper to get provider color
  const getProviderColor = (id: string): string => {
    const colors: Record<string, string> = {
      'claude-code': 'bg-orange-500',
      'gemini': 'bg-blue-500',
      'gemini-api': 'bg-blue-400',
      'codex': 'bg-green-500',
      'ollama': 'bg-purple-500',
      'copilot': 'bg-gray-500',
      'cursor-agent': 'bg-cyan-500',
      'aider': 'bg-pink-500',
      'opencode': 'bg-yellow-500',
    };
    return colors[id] || 'bg-gray-500';
  };

  // Load recent discussions from localStorage (filtered by current workspace for isolation)
  useEffect(() => {
    const stored = localStorage.getItem('nco_recent_discussions');
    if (stored) {
      try {
        const allDiscussions: RecentDiscussion[] = JSON.parse(stored);
        // Filter by current workspace for strict isolation
        const workspaceName = currentWorkspace?.name || 'NCO-Dashboard';
        const filtered = allDiscussions.filter(d =>
          !d.workspaceName || d.workspaceName === workspaceName
        );
        setRecentDiscussions(filtered);
      } catch (error) {
        componentLogger.error('Failed to parse recent discussions:', error);
      }
    }
  }, [currentWorkspace]);

  const toggleAI = (aiId: AIProvider) => {
    setConfig(prev => ({
      ...prev,
      participants: prev.participants.includes(aiId)
        ? prev.participants.filter(id => id !== aiId)
        : [...prev.participants, aiId],
    }));
  };

  const startDiscussion = async () => {
    if (!config.topic.trim() || config.participants.length < 2) {
      return;
    }

    setIsLoading(true);

    try {
      // Get current workspace info
      const workspaceName = currentWorkspace?.name || 'NCO-Dashboard';
      const workspaceId = workspaceName;

      // Start real AI discussion on server
      const response = await fetch('/api/realtime/discussion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: config.topic,
          participants: config.participants,
          rounds: config.maxRounds,
          workspaceId,
          workspaceName,
        }),
      });

      const data = await response.json();
      const sessionId = data.sessionId || data.session?.id || `discussion_${Date.now()}`;

      // Save to recent discussions (with workspace for isolation)
      const newDiscussion: RecentDiscussion = {
        id: sessionId,
        topic: config.topic,
        participants: config.participants,
        startTime: Date.now(),
        status: 'active',
        messageCount: 0,
        workspaceName,  // Include workspace for strict isolation
      };

      // Get all discussions and add new one
      const stored = localStorage.getItem('nco_recent_discussions');
      const allDiscussions: RecentDiscussion[] = stored ? JSON.parse(stored) : [];
      const updated = [newDiscussion, ...allDiscussions.slice(0, 49)];  // Keep max 50
      localStorage.setItem('nco_recent_discussions', JSON.stringify(updated));

      // Navigate to dashboard to see the real-time discussion
      navigate(`/dashboard?sessionId=${sessionId}`);
    } catch (error) {
      componentLogger.error('Failed to start discussion:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const openRecentDiscussion = (discussion: RecentDiscussion) => {
    navigate(`/discussion?sessionId=${discussion.id}`);
  };

  const runningAIs = availableAIs.filter(ai => ai.isRunning && !ai.isRateLimited);

  return (
    <div className="min-h-screen bg-background text-foreground p-4 lg:p-8">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-3">
              <MessageSquare className="w-8 h-8 text-primary" />
              Discussion Lobby
            </h1>
            <div className="flex items-center gap-2 mt-1">
              <p className="text-muted-foreground">
                Create and manage AI discussions
              </p>
              {/* Workspace Badge for strict isolation indicator */}
              <span className="px-2 py-0.5 text-xs bg-primary/10 text-primary rounded-full flex items-center gap-1">
                <span className="w-2 h-2 bg-primary rounded-full animate-pulse" />
                {currentWorkspace?.name || 'NCO-Dashboard'}
              </span>
            </div>
          </div>
          <button
            onClick={() => setShowSettings(!showSettings)}
            className="px-4 py-2 bg-muted hover:bg-muted/80 rounded-lg flex items-center gap-2 transition-colors"
          >
            <Settings className="w-4 h-4" />
            Settings
          </button>
        </div>

        {/* Quick Start Section */}
        <div className="bg-card border border-border rounded-xl p-6">
          <RealtimeQuickStart onTopicSelect={(preset) => {
            setConfig(prev => ({
              ...prev,
              topic: preset.topic,
              participants: preset.participants
            }));
            
            const configSection = document.getElementById('config-section');
            if (configSection) {
              configSection.scrollIntoView({ behavior: 'smooth' });
            }
          }} />
        </div>

        {/* Main Configuration Panel */}
        <div id="config-section" className="bg-card border border-border rounded-xl p-6 space-y-6">
          {/* Topic Input */}
          <div>
            <label className="block text-sm font-medium mb-2 flex items-center gap-2">
              <Target className="w-4 h-4 text-primary" />
              Discussion Topic
            </label>
            <input
              type="text"
              value={config.topic}
              onChange={(e) => setConfig({ ...config, topic: e.target.value })}
              placeholder="Enter discussion topic (e.g., 'Best practices for React performance optimization')"
              className="w-full px-4 py-3 bg-background border border-border rounded-lg focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all"
              autoFocus
            />
          </div>

          {/* AI Participants Selection */}
          <div>
            <label className="block text-sm font-medium mb-3 flex items-center gap-2">
              <Users className="w-4 h-4 text-primary" />
              Select Participants ({config.participants.length} selected, min 2)
            </label>
            <div className="flex flex-wrap gap-3">
              {runningAIs.map(ai => (
                <button
                  key={ai.id}
                  onClick={() => toggleAI(ai.id as AIProvider)}
                  className={`px-4 py-2 rounded-lg font-medium transition-all ${
                    config.participants.includes(ai.id as AIProvider)
                      ? `${ai.color} text-white shadow-lg scale-105`
                      : 'bg-muted hover:bg-muted/80'
                  }`}
                >
                  {config.participants.includes(ai.id as AIProvider) ? '✓ ' : ''}
                  {ai.name}
                </button>
              ))}
            </div>

            {runningAIs.length < 2 && (
              <div className="mt-3 p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-sm flex items-center gap-2">
                <Sparkles className="w-4 h-4" />
                Need at least 2 available AI providers. Please check AI status.
              </div>
            )}
          </div>

          {/* Advanced Settings (Collapsible) */}
          {showSettings && (
            <div className="pt-4 border-t border-border space-y-4">
              <h3 className="text-sm font-semibold text-muted-foreground uppercase">Advanced Settings</h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Max Rounds */}
                <div>
                  <label className="block text-sm font-medium mb-2">Max Rounds</label>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={config.maxRounds}
                    onChange={(e) => setConfig({ ...config, maxRounds: parseInt(e.target.value) || 3 })}
                    className="w-full px-3 py-2 bg-background border border-border rounded-lg"
                  />
                  <p className="text-xs text-muted-foreground mt-1">Number of discussion rounds</p>
                </div>

                {/* Time Limit */}
                <div>
                  <label className="block text-sm font-medium mb-2 flex items-center gap-2">
                    <Clock className="w-4 h-4" />
                    Time Limit (minutes)
                  </label>
                  <input
                    type="number"
                    min="5"
                    max="120"
                    value={config.timeLimit}
                    onChange={(e) => setConfig({ ...config, timeLimit: parseInt(e.target.value) || 30 })}
                    className="w-full px-3 py-2 bg-background border border-border rounded-lg"
                  />
                  <p className="text-xs text-muted-foreground mt-1">Maximum discussion duration</p>
                </div>

                {/* Token Budget */}
                <div>
                  <label className="block text-sm font-medium mb-2">Token Budget</label>
                  <input
                    type="number"
                    min="1000"
                    max="100000"
                    step="1000"
                    value={config.tokenBudget}
                    onChange={(e) => setConfig({ ...config, tokenBudget: parseInt(e.target.value) || 10000 })}
                    className="w-full px-3 py-2 bg-background border border-border rounded-lg"
                  />
                  <p className="text-xs text-muted-foreground mt-1">Maximum tokens per AI</p>
                </div>

                {/* Discussion Mode */}
                <div>
                  <label className="block text-sm font-medium mb-2">Discussion Mode</label>
                  <select
                    value={config.discussionMode}
                    onChange={(e) => setConfig({ ...config, discussionMode: e.target.value as 'structured' | 'freeform' })}
                    className="w-full px-3 py-2 bg-background border border-border rounded-lg"
                  >
                    <option value="structured">Structured (3-round framework)</option>
                    <option value="freeform">Freeform (natural flow)</option>
                  </select>
                  <p className="text-xs text-muted-foreground mt-1">Discussion structure type</p>
                </div>
              </div>

              {/* Enable Supervisor */}
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  id="supervisor"
                  checked={config.enableSupervisor}
                  onChange={(e) => setConfig({ ...config, enableSupervisor: e.target.checked })}
                  className="w-5 h-5 rounded border-border"
                />
                <label htmlFor="supervisor" className="text-sm flex items-center gap-2 cursor-pointer">
                  <Sparkles className="w-4 h-4 text-purple-400" />
                  Enable Chat Supervisor (Quality analysis & consensus detection)
                </label>
              </div>
            </div>
          )}

          {/* Start Button */}
          <button
            onClick={startDiscussion}
            disabled={!config.topic.trim() || config.participants.length < 2 || isLoading}
            className="w-full py-4 bg-primary hover:bg-primary/90 disabled:bg-muted disabled:text-muted-foreground text-primary-foreground rounded-lg font-semibold flex items-center justify-center gap-3 transition-all disabled:cursor-not-allowed"
          >
            <Play className="w-5 h-5" />
            {isLoading ? 'Starting Discussion...' : 'Start Discussion'}
          </button>
        </div>

        {/* Recent Discussions */}
        {recentDiscussions.length > 0 && (
          <div className="bg-card border border-border rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold flex items-center gap-2">
                <History className="w-5 h-5 text-primary" />
                Recent Discussions
              </h2>
              {/* Copy all discussions button */}
              <button
                onClick={copyAllDiscussions}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-muted hover:bg-muted/80 rounded-lg transition-colors"
                title="Copy all recent discussions"
              >
                {copiedAll ? <Check className="w-3.5 h-3.5 text-green-500" /> : <ClipboardList className="w-3.5 h-3.5" />}
                {copiedAll ? '복사됨!' : '전체 복사'}
              </button>
            </div>
            <div className="space-y-3">
              {recentDiscussions.slice(0, 5).map(discussion => (
                <div
                  key={discussion.id}
                  className="w-full p-4 bg-muted/30 hover:bg-muted/50 rounded-lg text-left transition-colors border border-transparent hover:border-primary/30 group"
                >
                  <div className="flex items-start justify-between mb-2">
                    <button
                      onClick={() => openRecentDiscussion(discussion)}
                      className="font-medium line-clamp-1 text-left flex-1 hover:text-primary transition-colors"
                    >
                      {discussion.topic}
                    </button>
                    <div className="flex items-center gap-2">
                      {/* Copy individual discussion button - always visible */}
                      <button
                        onClick={(e) => copyDiscussion(discussion, e)}
                        className="p-1.5 hover:bg-background rounded transition-colors"
                        title="Copy discussion info"
                      >
                        {copiedId === discussion.id ? (
                          <Check className="w-4 h-4 text-green-500" />
                        ) : (
                          <Copy className="w-4 h-4 text-muted-foreground hover:text-foreground" />
                        )}
                      </button>
                      <span className={`text-xs px-2 py-1 rounded-full ${
                        discussion.status === 'active'
                          ? 'bg-green-500/20 text-green-400'
                          : 'bg-gray-500/20 text-gray-400'
                      }`}>
                        {discussion.status}
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={() => openRecentDiscussion(discussion)}
                    className="flex items-center gap-4 text-sm text-muted-foreground w-full"
                  >
                    <span className="flex items-center gap-1">
                      <Users className="w-3 h-3" />
                      {discussion.participants.length} AIs
                    </span>
                    <span className="flex items-center gap-1">
                      <MessageSquare className="w-3 h-3" />
                      {discussion.messageCount} messages
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {new Date(discussion.startTime).toLocaleDateString()}
                    </span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
