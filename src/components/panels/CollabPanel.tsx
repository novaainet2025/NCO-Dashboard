import { useEffect, useMemo, useState } from 'react';
import { parseNcoTs } from '../../hooks/useNCOGraph';
import { SectionToggle, SectionBody } from './Collapsible';

const POLL_MS = 30_000;

export interface CollabRealtimeEvent {
  type: string;
  timestamp: string;
  id?: string;
  sessionId?: string;
  collaborationId?: string;
  collabSessionId?: string;
  topic?: string;
  title?: string;
  round?: number;
  totalRounds?: number;
  agentId?: string;
  participants?: string[];
  participantCount?: number;
  consensusRate?: number;
  status?: string;
  contributionId?: string;
  vote?: number;
  score?: number;
  contentPreview?: string;
  collaborationType?: string;
  resultPreview?: string;
  report?: Record<string, unknown>;
}

interface ConsensusDiscussion {
  id: string;
  topic: string;
  mode?: string | null;
  status?: string | null;
  consensusRate?: number | null;
  participantCount: number;
  participants: string[];
  createdAt?: string | null;
  endedAt?: string | null;
}

interface DiscussionView extends ConsensusDiscussion {
  currentRound?: number;
  totalRounds?: number;
  activeProviders: string[];
}

interface CollaborationSummary {
  id: string;
  title: string;
  description?: string;
  type: string;
  status: string;
  creatorSessionId: string;
  creatorAgentId: string;
  participantSessionIds: string[];
  participantCount: number;
  contributionCount: number;
  voteCount: number;
  result?: string;
  resultMethod?: string;
  createdAt: string;
  closedAt?: string;
}

interface LockSummary {
  path: string;
  holder: string;
  ttlMs: number | null;
}

interface FeedItem {
  key: string;
  label: string;
  detail: string;
  tone: string;
  timestamp: string;
}

interface CollabPanelProps {
  events?: CollabRealtimeEvent[];
}

function eventMs(ts: string | null | undefined): number {
  return parseNcoTs(ts) || 0;
}

function relativeTime(ts: string | null | undefined): string {
  const ms = eventMs(ts);
  if (!ms) return '--';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return '방금';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}분 전`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}시간 전`;
  return `${Math.floor(diffSec / 86400)}일 전`;
}

function percentLabel(value: number | null | undefined): string {
  if (typeof value !== 'number' || Number.isNaN(value)) return '--';
  return `${Math.round(value * 100)}%`;
}

function trimText(value: string | undefined, limit: number): string {
  if (!value) return '';
  return value.length > limit ? `${value.slice(0, limit)}…` : value;
}

function mergeDiscussionState(base: ConsensusDiscussion[], events: CollabRealtimeEvent[]): DiscussionView[] {
  const map = new Map<string, DiscussionView>(
    base.map((discussion) => [
      discussion.id,
      { ...discussion, activeProviders: [] },
    ]),
  );

  const ordered = [...events]
    .filter((event) => event.type.startsWith('discussion:'))
    .sort((a, b) => eventMs(a.timestamp) - eventMs(b.timestamp));

  for (const event of ordered) {
    const id = event.sessionId ?? event.id;
    if (!id) continue;
    const current = map.get(id) ?? {
      id,
      topic: event.topic ?? id,
      mode: null,
      status: 'active',
      consensusRate: null,
      participantCount: event.participantCount ?? event.participants?.length ?? 0,
      participants: event.participants ?? [],
      createdAt: event.timestamp,
      endedAt: null,
      currentRound: 0,
      totalRounds: undefined,
      activeProviders: [],
    };

    if (event.topic) current.topic = event.topic;
    if (event.participants?.length) {
      current.participants = event.participants;
      current.participantCount = event.participants.length;
    } else if (typeof event.participantCount === 'number') {
      current.participantCount = event.participantCount;
    }
    if (typeof event.consensusRate === 'number') current.consensusRate = event.consensusRate;
    if (typeof event.round === 'number') current.currentRound = event.round;
    if (typeof event.totalRounds === 'number') current.totalRounds = event.totalRounds;

    switch (event.type) {
      case 'discussion:started':
        current.status = 'started';
        current.createdAt = current.createdAt ?? event.timestamp;
        break;
      case 'discussion:round_started':
        current.status = 'active';
        break;
      case 'discussion:provider_started':
        current.status = 'active';
        if (event.agentId && !current.activeProviders.includes(event.agentId)) {
          current.activeProviders = [...current.activeProviders, event.agentId];
        }
        break;
      case 'discussion:provider_completed':
        current.status = 'active';
        if (event.agentId) {
          current.activeProviders = current.activeProviders.filter((provider) => provider !== event.agentId);
        }
        break;
      case 'discussion:round_completed':
        current.status = 'active';
        break;
      case 'discussion:completed': {
        current.status = 'completed';
        current.endedAt = event.timestamp;
        current.activeProviders = [];
        const reportConsensus = typeof event.report?.finalConsensusRate === 'number'
          ? event.report.finalConsensusRate
          : undefined;
        if (typeof reportConsensus === 'number') current.consensusRate = reportConsensus;
        break;
      }
      default:
        break;
    }

    map.set(id, current);
  }

  return [...map.values()].sort((a, b) => {
    const bTime = eventMs(b.endedAt ?? b.createdAt);
    const aTime = eventMs(a.endedAt ?? a.createdAt);
    return bTime - aTime;
  });
}

function mergeCollaborationState(base: CollaborationSummary[], events: CollabRealtimeEvent[]): CollaborationSummary[] {
  const map = new Map<string, CollaborationSummary>(base.map((collab) => [collab.id, collab]));
  const ordered = [...events]
    .filter((event) => event.type.startsWith('collab:'))
    .sort((a, b) => eventMs(a.timestamp) - eventMs(b.timestamp));

  for (const event of ordered) {
    const id = event.collaborationId ?? event.id;
    if (!id) continue;
    const current = map.get(id) ?? {
      id,
      title: event.title ?? id,
      type: event.collaborationType ?? 'brainstorm',
      status: event.status ?? 'open',
      creatorSessionId: '',
      creatorAgentId: '',
      participantSessionIds: [],
      participantCount: event.participantCount ?? 0,
      contributionCount: 0,
      voteCount: 0,
      createdAt: event.timestamp,
    };

    if (event.title) current.title = event.title;
    if (event.collaborationType) current.type = event.collaborationType;
    if (typeof event.participantCount === 'number') current.participantCount = event.participantCount;
    if (event.status) current.status = event.status;

    switch (event.type) {
      case 'collab:created':
        current.status = 'open';
        current.createdAt = current.createdAt ?? event.timestamp;
        break;
      case 'collab:contributed':
        current.status = current.status === 'closed' ? current.status : 'open';
        current.contributionCount += 1;
        break;
      case 'collab:voted':
        current.voteCount += 1;
        break;
      case 'collab:voting_started':
        current.status = 'voting';
        break;
      case 'collab:closed':
        current.status = 'closed';
        current.closedAt = event.timestamp;
        if (event.resultPreview) current.result = event.resultPreview;
        break;
      default:
        break;
    }

    map.set(id, current);
  }

  return [...map.values()].sort((a, b) => eventMs(b.closedAt ?? b.createdAt) - eventMs(a.closedAt ?? a.createdAt));
}

function buildFeedItems(events: CollabRealtimeEvent[], discussions: DiscussionView[], collaborations: CollaborationSummary[]): FeedItem[] {
  const seenEventKeys = new Set<string>();
  const liveFeed = events
    .slice()
    .sort((a, b) => eventMs(b.timestamp) - eventMs(a.timestamp))
    .flatMap((event, index) => {
      // WebSocket reconnect/replay can deliver the same collaboration event
      // more than once.  Keep genuinely concurrent provider events distinct,
      // but collapse byte-equivalent replay identities before rendering so
      // React never reuses a sibling key or duplicates a feed row.
      const eventKey = [
        event.type,
        event.id ?? '',
        event.sessionId ?? '',
        event.collaborationId ?? '',
        event.contributionId ?? '',
        event.agentId ?? '',
        event.round ?? '',
        event.status ?? '',
        event.timestamp,
      ].join(':') || `collab-event:${index}`;
      if (seenEventKeys.has(eventKey)) return [];
      seenEventKeys.add(eventKey);
      if (event.type.startsWith('discussion:')) {
        const topic = event.topic ?? event.sessionId ?? 'discussion';
        const detail = [
          typeof event.round === 'number' ? `R${event.round}${typeof event.totalRounds === 'number' ? `/${event.totalRounds}` : ''}` : '',
          typeof event.consensusRate === 'number' ? percentLabel(event.consensusRate) : '',
          event.agentId ?? '',
        ].filter(Boolean).join(' · ');
        return [{
          key: eventKey,
          label: event.type.replace('discussion:', 'discussion/'),
          detail: trimText(`${topic}${detail ? ` · ${detail}` : ''}`, 88),
          tone: '#26C6DA',
          timestamp: event.timestamp,
        }];
      }

      const detail = [
        event.title ?? event.collaborationId ?? event.id ?? 'collab',
        typeof event.participantCount === 'number' ? `${event.participantCount} participants` : '',
        event.contentPreview ? trimText(event.contentPreview, 42) : '',
        event.resultPreview ? trimText(event.resultPreview, 42) : '',
      ].filter(Boolean).join(' · ');
      return [{
        key: eventKey,
        label: event.type.replace('collab:', 'collab/'),
        detail,
        tone: '#FFB74D',
        timestamp: event.timestamp,
      }];
    });

  if (liveFeed.length > 0) return liveFeed.slice(0, 10);

  const seeded = [
    ...discussions.slice(0, 5).map((discussion) => ({
      key: `seed-discussion:${discussion.id}`,
      label: discussion.status === 'completed' ? 'discussion/completed' : 'discussion/active',
      detail: trimText(`${discussion.topic} · ${percentLabel(discussion.consensusRate)}`, 88),
      tone: '#26C6DA',
      timestamp: discussion.endedAt ?? discussion.createdAt ?? '',
    })),
    ...collaborations.slice(0, 5).map((collab) => ({
      key: `seed-collab:${collab.id}`,
      label: collab.status === 'closed' ? 'collab/closed' : 'collab/open',
      detail: trimText(`${collab.title} · ${collab.contributionCount} contrib · ${collab.voteCount} votes`, 88),
      tone: '#FFB74D',
      timestamp: collab.closedAt ?? collab.createdAt,
    })),
  ];

  return seeded
    .sort((a, b) => eventMs(b.timestamp) - eventMs(a.timestamp))
    .slice(0, 10);
}

export function CollabPanel({ events = [] }: CollabPanelProps) {
  const [consensusDiscussions, setConsensusDiscussions] = useState<ConsensusDiscussion[]>([]);
  const [collaborations, setCollaborations] = useState<CollaborationSummary[]>([]);
  const [locks, setLocks] = useState<LockSummary[]>([]);
  const [redisConnected, setRedisConnected] = useState<boolean | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [lastLoadedAt, setLastLoadedAt] = useState<string | null>(null);
  // Set-based collapse state to match RightPanel's collapsedSections pattern
  // (extensible to multiple sub-sections; currently a single 'collab' key).
  const [collapsedSections, setCollapsedSections] = useState<Set<string>>(new Set());
  const collapsed = collapsedSections.has('collab');
  const toggleSection = (name: string) => setCollapsedSections((prev) => {
    const next = new Set(prev);
    if (next.has(name)) next.delete(name); else next.add(name);
    return next;
  });

  useEffect(() => {
    let cancelled = false;
    let inFlight = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let controller: AbortController | null = null;

    const schedule = (delayMs = POLL_MS) => {
      if (cancelled) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => { void refresh(); }, delayMs);
    };

    const refresh = async () => {
      if (cancelled || inFlight) return;
      inFlight = true;
      controller?.abort();
      controller = new AbortController();
      const timeout = setTimeout(() => controller?.abort(), 10_000);
      try {
        const [consensusRes, collabRes, lockRes] = await Promise.all([
          fetch('/api/consensus?limit=12', { signal: controller.signal }).then(async (response) => response.ok ? response.json() : null),
          fetch('/api/collaborations?limit=12', { signal: controller.signal }).then(async (response) => response.ok ? response.json() : null),
          fetch('/api/locks', { signal: controller.signal }).then(async (response) => response.ok ? response.json() : null),
        ]);

        if (cancelled) return;
        setConsensusDiscussions(Array.isArray(consensusRes?.discussions) ? consensusRes.discussions : []);
        setCollaborations(Array.isArray(collabRes?.collaborations) ? collabRes.collaborations : []);
        setLocks(Array.isArray(lockRes?.locks) ? lockRes.locks : []);
        setRedisConnected(typeof lockRes?.redisConnected === 'boolean' ? lockRes.redisConnected : null);
        setLastLoadedAt(new Date().toISOString());
        setLoadError(null);
      } catch {
        if (cancelled) return;
        setLoadError('REST sync failed');
      } finally {
        clearTimeout(timeout);
        inFlight = false;
        if (!cancelled) schedule();
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        if (timer) clearTimeout(timer);
        void refresh();
      }
    };
    const onOnline = () => {
      if (timer) clearTimeout(timer);
      void refresh();
    };
    void refresh();
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('online', onOnline);
    return () => {
      cancelled = true;
      controller?.abort();
      if (timer) clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  const discussionViews = useMemo(
    () => mergeDiscussionState(consensusDiscussions, events),
    [consensusDiscussions, events],
  );
  const collaborationViews = useMemo(
    () => mergeCollaborationState(collaborations, events),
    [collaborations, events],
  );
  const activeDiscussions = useMemo(
    () => discussionViews.filter((discussion) => discussion.status !== 'completed').slice(0, 4),
    [discussionViews],
  );
  const recentConsensus = useMemo(
    () => discussionViews.filter((discussion) => typeof discussion.consensusRate === 'number').slice(0, 4),
    [discussionViews],
  );
  const activeLocks = useMemo(
    () => locks.slice(0, 4),
    [locks],
  );
  const feedItems = useMemo(
    () => buildFeedItems(events, discussionViews, collaborationViews),
    [events, discussionViews, collaborationViews],
  );
  const openCollabCount = useMemo(
    () => collaborationViews.filter((collab) => collab.status !== 'closed').length,
    [collaborationViews],
  );

  return (
    <div style={{ padding: '8px 12px', borderBottom: '1px solid #12122a', flexShrink: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', marginBottom: collapsed ? 0 : 6, gap: 5 }}>
        <SectionToggle
          collapsed={collapsed}
          onToggle={() => toggleSection('collab')}
          label={`협업 섹션 ${collapsed ? '펼치기' : '접기'}`}
        >
          <span style={{ color: '#5a6a7a', fontSize: 8, letterSpacing: 1.5 }}>
            COLLABORATION
            <span style={{ color: '#6a7a8a' }}> ({activeDiscussions.length} active · {openCollabCount} open)</span>
          </span>
        </SectionToggle>
        {redisConnected !== null && (
          <span style={{
            fontSize: 6.5,
            color: redisConnected ? '#66BB6A' : '#EF5350',
            background: redisConnected ? '#66BB6A14' : '#EF535014',
            border: `1px solid ${redisConnected ? '#66BB6A33' : '#EF535033'}`,
            borderRadius: 3,
            padding: '0 4px',
          }}>
            {redisConnected ? 'locks:on' : 'locks:off'}
          </span>
        )}
      </div>

      <SectionBody collapsed={collapsed}>
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 6, marginBottom: 6 }}>
            <div style={{ padding: '6px 7px', borderRadius: 4, background: '#08081a', border: '1px solid #26C6DA22' }}>
              <div style={{ fontSize: 6.5, color: '#5a6a7a', marginBottom: 2 }}>ACTIVE DISCUSSIONS</div>
              <div style={{ fontSize: 11, color: '#26C6DA', fontWeight: 700 }}>{activeDiscussions.length}</div>
            </div>
            <div style={{ padding: '6px 7px', borderRadius: 4, background: '#08081a', border: '1px solid #FFB74D22' }}>
              <div style={{ fontSize: 6.5, color: '#5a6a7a', marginBottom: 2 }}>OPEN COLLABS</div>
              <div style={{ fontSize: 11, color: '#FFB74D', fontWeight: 700 }}>{openCollabCount}</div>
            </div>
          </div>

          <div style={{ marginBottom: 7 }}>
            <div style={{ color: '#5a6a7a', fontSize: 7, letterSpacing: 1.2, marginBottom: 4 }}>ACTIVE DISCUSSIONS</div>
            {activeDiscussions.length === 0 && (
              <div style={{ fontSize: 7.5, color: '#4a5a6a' }}>활성 토론 없음</div>
            )}
            {activeDiscussions.map((discussion) => (
              <div key={discussion.id} style={{ padding: '5px 6px', marginBottom: 4, borderRadius: 4, background: '#08081a', border: '1px solid #26C6DA20' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 2 }}>
                  <span style={{ fontSize: 7.5, color: '#26C6DA', fontWeight: 600, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {trimText(discussion.topic, 42)}
                  </span>
                  <span style={{ fontSize: 6.5, color: '#6a7a8a' }}>{relativeTime(discussion.createdAt)}</span>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3, marginBottom: 3 }}>
                  <span style={{ fontSize: 6.5, color: '#9ad9e2', background: '#26C6DA12', borderRadius: 3, padding: '0 3px' }}>
                    {discussion.participantCount} participants
                  </span>
                  <span style={{ fontSize: 6.5, color: '#9ad9e2', background: '#26C6DA12', borderRadius: 3, padding: '0 3px' }}>
                    {typeof discussion.currentRound === 'number' && discussion.currentRound > 0
                      ? `R${discussion.currentRound}${typeof discussion.totalRounds === 'number' ? `/${discussion.totalRounds}` : ''}`
                      : 'round --'}
                  </span>
                  {typeof discussion.consensusRate === 'number' && (
                    <span style={{ fontSize: 6.5, color: '#FFCC80', background: '#FFB74D12', borderRadius: 3, padding: '0 3px' }}>
                      {percentLabel(discussion.consensusRate)}
                    </span>
                  )}
                </div>
                {discussion.participants.length > 0 && (
                  <div style={{ fontSize: 6.5, color: '#5a6a7a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {discussion.participants.join(', ')}
                  </div>
                )}
                {discussion.activeProviders.length > 0 && (
                  <div style={{ fontSize: 6.5, color: '#29B6F6', marginTop: 2 }}>
                    active: {discussion.activeProviders.join(', ')}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div style={{ marginBottom: 7 }}>
            <div style={{ color: '#5a6a7a', fontSize: 7, letterSpacing: 1.2, marginBottom: 4 }}>RECENT CONSENSUS</div>
            {recentConsensus.length === 0 && (
              <div style={{ fontSize: 7.5, color: '#4a5a6a' }}>합의 이력 없음</div>
            )}
            {recentConsensus.map((discussion) => (
              <div key={discussion.id} style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 3 }}>
                <span style={{ fontSize: 6.5, color: '#FFB74D', minWidth: 34 }}>{percentLabel(discussion.consensusRate)}</span>
                <span style={{ fontSize: 7, color: '#8a9aaa', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {trimText(discussion.topic, 44)}
                </span>
                <span style={{ fontSize: 6.5, color: '#5a6a7a' }}>{relativeTime(discussion.endedAt ?? discussion.createdAt)}</span>
              </div>
            ))}
          </div>

          <div style={{ marginBottom: 7 }}>
            <div style={{ color: '#5a6a7a', fontSize: 7, letterSpacing: 1.2, marginBottom: 4 }}>ACTIVE LOCKS</div>
            {activeLocks.length === 0 && (
              <div style={{ fontSize: 7.5, color: '#4a5a6a' }}>활성 락 없음</div>
            )}
            {activeLocks.map((lock) => (
              <div key={lock.path} style={{ padding: '4px 5px', marginBottom: 3, borderRadius: 4, background: '#08081a', border: '1px solid #1a1a3e' }}>
                <div style={{ fontSize: 7, color: '#9aa8bc', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {trimText(lock.path, 46)}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }}>
                  <span style={{ fontSize: 6.5, color: '#5a6a7a', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {trimText(lock.holder, 32)}
                  </span>
                  <span style={{ fontSize: 6.5, color: '#7986CB' }}>
                    {lock.ttlMs === null ? 'ttl --' : `${Math.max(0, Math.ceil(lock.ttlMs / 1000))}s`}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div>
            <div style={{ color: '#5a6a7a', fontSize: 7, letterSpacing: 1.2, marginBottom: 4 }}>RECENT ACTIVITY</div>
            {feedItems.length === 0 && (
              <div style={{ fontSize: 7.5, color: '#4a5a6a' }}>협업 이벤트 없음</div>
            )}
            {feedItems.map((item) => (
              <div key={item.key} style={{ display: 'flex', gap: 5, marginBottom: 4 }}>
                <span style={{ fontSize: 6.5, color: item.tone, minWidth: 48 }}>{item.label}</span>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: 6.8, color: '#9aa8bc', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {item.detail}
                  </div>
                  <div style={{ fontSize: 6.2, color: '#4a5a6a' }}>{relativeTime(item.timestamp)}</div>
                </div>
              </div>
            ))}
          </div>

          <div style={{ marginTop: 6, fontSize: 6.2, color: loadError ? '#EF5350' : '#4a5a6a' }}>
            {loadError ?? `REST sync ${lastLoadedAt ? relativeTime(lastLoadedAt) : '--'} · 30s`}
          </div>
        </>
      </SectionBody>
    </div>
  );
}
