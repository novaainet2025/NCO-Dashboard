/**
 * AnalysisPanel Component
 *
 * Displays real-time analysis of the discussion:
 * - Sentiment analysis
 * - Topic tracking
 * - Performance metrics
 * - Copy analysis report
 */

import React, { useState, useCallback } from 'react';
import { TrendingUp, TrendingDown, Minus, Hash, BarChart2, Clock, Users, Target, Copy, Check } from 'lucide-react';
import type { SentimentData, TopicData, DiscussionSession } from '@/types/realtime-discussion';

interface AnalysisPanelProps {
  sentiment: SentimentData | null;
  topics: TopicData | null;
  metrics: {
    totalMessages: number;
    totalTurns: number;
    completedRounds: number;
    averageResponseTime: number;
  } | null;
  session: DiscussionSession | null;
}

export function AnalysisPanel({ sentiment, topics, metrics, session }: AnalysisPanelProps) {
  const [copiedSection, setCopiedSection] = useState<string | null>(null);

  // Copy helper
  const copyToClipboard = useCallback((text: string, section: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedSection(section);
      setTimeout(() => setCopiedSection(null), 2000);
    });
  }, []);

  // Copy sentiment analysis
  const copySentiment = useCallback(() => {
    if (!sentiment) return;
    const parts = [`## 감정 분석`, `- 전체 감정: ${sentiment.overallSentiment}`, `- 트렌드: ${sentiment.trend || 'stable'}`, '', '### 참가자별 감정'];
    Object.entries(sentiment.participantSentiments).forEach(([ai, scores]) => {
      parts.push(`- ${ai}: 긍정 ${scores.positive}, 중립 ${scores.neutral}, 부정 ${scores.negative}`);
    });
    copyToClipboard(parts.join('\n'), 'sentiment');
  }, [sentiment, copyToClipboard]);

  // Copy topics
  const copyTopics = useCallback(() => {
    if (!topics || topics.mainTopics.length === 0) return;
    const parts = [`## 토픽`, `- 수렴도: ${Math.round(topics.convergence * 100)}%`, '', '### 주요 토픽'];
    topics.mainTopics.slice(0, 5).forEach((topic, i) => {
      parts.push(`${i + 1}. ${topic}`);
    });
    copyToClipboard(parts.join('\n'), 'topics');
  }, [topics, copyToClipboard]);

  // Copy metrics
  const copyMetrics = useCallback(() => {
    if (!metrics) return;
    const parts = [
      `## 메트릭스`,
      `- 총 메시지: ${metrics.totalMessages}개`,
      `- 총 턴: ${metrics.totalTurns}회`,
      `- 완료된 라운드: ${metrics.completedRounds}회`,
      `- 평균 응답 시간: ${Math.round(metrics.averageResponseTime / 1000)}초`,
    ];
    copyToClipboard(parts.join('\n'), 'metrics');
  }, [metrics, copyToClipboard]);

  // Copy session info
  const copySession = useCallback(() => {
    if (!session) return;
    const parts = [`## 세션 정보`, `- Session ID: ${session.id}`, `- 생성 시간: ${new Date(session.createdAt).toLocaleString()}`];
    if (session.startedAt) {
      parts.push(`- 시작 시간: ${new Date(session.startedAt).toLocaleString()}`);
    }
    copyToClipboard(parts.join('\n'), 'session');
  }, [session, copyToClipboard]);

  // Copy all analysis report
  const copyAnalysis = useCallback(() => {
    const parts: string[] = ['# 토론 분석 리포트\n'];

    // Session info
    if (session) {
      parts.push(`## 세션 정보`);
      parts.push(`- Session ID: ${session.id}`);
      parts.push(`- 생성 시간: ${new Date(session.createdAt).toLocaleString()}`);
      if (session.startedAt) {
        parts.push(`- 시작 시간: ${new Date(session.startedAt).toLocaleString()}`);
      }
      parts.push('');
    }

    // Metrics
    if (metrics) {
      parts.push(`## 메트릭스`);
      parts.push(`- 총 메시지: ${metrics.totalMessages}개`);
      parts.push(`- 총 턴: ${metrics.totalTurns}회`);
      parts.push(`- 완료된 라운드: ${metrics.completedRounds}회`);
      parts.push(`- 평균 응답 시간: ${Math.round(metrics.averageResponseTime / 1000)}초`);
      parts.push('');
    }

    // Sentiment
    if (sentiment) {
      parts.push(`## 감정 분석`);
      parts.push(`- 전체 감정: ${sentiment.overallSentiment}`);
      parts.push(`- 트렌드: ${sentiment.trend || 'stable'}`);
      parts.push('');
      parts.push('### 참가자별 감정');
      Object.entries(sentiment.participantSentiments).forEach(([ai, scores]) => {
        parts.push(`- ${ai}: 긍정 ${scores.positive}, 중립 ${scores.neutral}, 부정 ${scores.negative}`);
      });
      parts.push('');
    }

    // Topics
    if (topics && topics.mainTopics.length > 0) {
      parts.push(`## 토픽`);
      parts.push(`- 수렴도: ${Math.round(topics.convergence * 100)}%`);
      parts.push('');
      parts.push('### 주요 토픽');
      topics.mainTopics.slice(0, 5).forEach((topic, i) => {
        parts.push(`${i + 1}. ${topic}`);
      });
    }

    copyToClipboard(parts.join('\n'), 'all');
  }, [sentiment, topics, metrics, session, copyToClipboard]);

  const getTrendIcon = (trend?: string) => {
    switch (trend) {
      case 'improving':
        return <TrendingUp className="w-4 h-4 text-green-500" />;
      case 'declining':
        return <TrendingDown className="w-4 h-4 text-red-500" />;
      default:
        return <Minus className="w-4 h-4 text-gray-500" />;
    }
  };

  return (
    <div className="p-4 space-y-6">
      {/* Copy All Analysis Button */}
      <div className="flex justify-end">
        <button
          onClick={copyAnalysis}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-primary/20 hover:bg-primary/30 text-primary rounded-lg transition-colors"
          title="Copy all analysis report"
        >
          {copiedSection === 'all' ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5" />}
          {copiedSection === 'all' ? '복사됨!' : '전체 복사'}
        </button>
      </div>

      {/* Sentiment Analysis */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-muted-foreground uppercase flex items-center gap-2">
            <BarChart2 className="w-4 h-4" />
            Sentiment Analysis
          </h3>
          {sentiment && (
            <button onClick={copySentiment} className="p-1 hover:bg-muted rounded transition-colors" title="Copy sentiment">
              {copiedSection === 'sentiment' ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5 text-muted-foreground" />}
            </button>
          )}
        </div>

        {sentiment ? (
          <div className="space-y-3">
            <div className="p-3 bg-muted/30 rounded-lg border border-border/50">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium">Overall</span>
                <div className="flex items-center gap-1">
                  {getTrendIcon(sentiment.trend)}
                  <span className="text-xs capitalize">{sentiment.overallSentiment}</span>
                </div>
              </div>

              {/* Sentiment breakdown per AI */}
              <div className="space-y-2 mt-3">
                {Object.entries(sentiment.participantSentiments).map(([ai, scores]) => {
                  const total = scores.positive + scores.neutral + scores.negative;
                  const positivePercent = total > 0 ? (scores.positive / total) * 100 : 0;
                  const neutralPercent = total > 0 ? (scores.neutral / total) * 100 : 0;
                  const negativePercent = total > 0 ? (scores.negative / total) * 100 : 0;

                  return (
                    <div key={ai} className="space-y-1">
                      <div className="text-xs font-medium">{ai}</div>
                      <div className="flex h-2 rounded-full overflow-hidden bg-muted">
                        <div className="bg-green-500" style={{ width: `${positivePercent}%` }} />
                        <div className="bg-gray-500" style={{ width: `${neutralPercent}%` }} />
                        <div className="bg-red-500" style={{ width: `${negativePercent}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="p-4 text-center text-muted-foreground text-sm">
            No sentiment data yet
          </div>
        )}
      </div>

      {/* Topic Tracking */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-muted-foreground uppercase flex items-center gap-2">
            <Hash className="w-4 h-4" />
            Topics
          </h3>
          {topics && topics.mainTopics.length > 0 && (
            <button onClick={copyTopics} className="p-1 hover:bg-muted rounded transition-colors" title="Copy topics">
              {copiedSection === 'topics' ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5 text-muted-foreground" />}
            </button>
          )}
        </div>

        {topics && topics.mainTopics.length > 0 ? (
          <div className="space-y-2">
            {topics.mainTopics.slice(0, 5).map((topic, i) => (
              <div key={i} className="p-2 bg-muted/30 rounded-lg border border-border/50">
                <span className="text-sm">{topic}</span>
              </div>
            ))}

            {/* Convergence Score */}
            <div className="p-3 bg-muted/30 rounded-lg border border-border/50 mt-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">Convergence</span>
                <span className="text-sm font-bold">{Math.round(topics.convergence * 100)}%</span>
              </div>
              <div className="mt-2 h-2 bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary"
                  style={{ width: `${topics.convergence * 100}%` }}
                />
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                How aligned participants are on the topic
              </p>
            </div>
          </div>
        ) : (
          <div className="p-4 text-center text-muted-foreground text-sm">
            No topics detected yet
          </div>
        )}
      </div>

      {/* Metrics */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-muted-foreground uppercase flex items-center gap-2">
            <Target className="w-4 h-4" />
            Metrics
          </h3>
          {metrics && (
            <button onClick={copyMetrics} className="p-1 hover:bg-muted rounded transition-colors" title="Copy metrics">
              {copiedSection === 'metrics' ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5 text-muted-foreground" />}
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="p-3 bg-muted/30 rounded-lg border border-border/50 text-center">
            <div className="text-2xl font-bold">{metrics?.totalMessages || 0}</div>
            <div className="text-xs text-muted-foreground mt-1">Messages</div>
          </div>

          <div className="p-3 bg-muted/30 rounded-lg border border-border/50 text-center">
            <div className="text-2xl font-bold">{metrics?.totalTurns || 0}</div>
            <div className="text-xs text-muted-foreground mt-1">Turns</div>
          </div>

          <div className="p-3 bg-muted/30 rounded-lg border border-border/50 text-center">
            <div className="text-2xl font-bold">{metrics?.completedRounds || 0}</div>
            <div className="text-xs text-muted-foreground mt-1">Rounds</div>
          </div>

          <div className="p-3 bg-muted/30 rounded-lg border border-border/50 text-center">
            <div className="text-2xl font-bold">{Math.round((metrics?.averageResponseTime || 0) / 1000)}s</div>
            <div className="text-xs text-muted-foreground mt-1">Avg Response</div>
          </div>
        </div>
      </div>

      {/* Session Info */}
      {session && (
        <div className="p-3 bg-muted/20 rounded-lg border border-border/50">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-muted-foreground uppercase">Session Info</span>
            <button onClick={copySession} className="p-1 hover:bg-muted rounded transition-colors" title="Copy session info">
              {copiedSection === 'session' ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5 text-muted-foreground" />}
            </button>
          </div>
          <div className="text-xs text-muted-foreground space-y-1">
            <div>Session ID: <span className="font-mono">{session.id.slice(0, 8)}...</span></div>
            <div>Created: {new Date(session.createdAt).toLocaleString()}</div>
            {session.startedAt && (
              <div>Started: {new Date(session.startedAt).toLocaleString()}</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
