import { useMemo, useState } from 'react';
import type { SubagentEntry } from '../../types';
import type { DashboardDataState, InterSessionMessage, MeshSession } from '../../hooks/useNCOGraph';
import { parseNcoTs } from '../../hooks/useNCOGraph';
import { SectionBody, SectionToggle } from './Collapsible';

const STALE_HEARTBEAT_MS = 90_000;

function isBroadcast(message: InterSessionMessage): boolean {
  const target = message.to?.trim().toLowerCase();
  return !target || target === 'broadcast' || target === 'all';
}

function relativeTime(timestamp: string | undefined): string {
  const elapsed = Date.now() - parseNcoTs(timestamp);
  if (!Number.isFinite(elapsed) || elapsed < 0) return '--';
  if (elapsed < 60_000) return '방금';
  if (elapsed < 3_600_000) return `${Math.floor(elapsed / 60_000)}분 전`;
  return `${Math.floor(elapsed / 3_600_000)}시간 전`;
}

function concise(value: string | undefined, max = 50): string {
  const normalized = value?.replace(/\s+/g, ' ').trim() ?? '';
  return normalized.length > max ? `${normalized.slice(0, max - 1)}…` : normalized || '내용 없음';
}

function meshHealth(session: MeshSession): { label: string; color: string } {
  const heartbeat = parseNcoTs(session.lastHeartbeat);
  if (!heartbeat || Date.now() - heartbeat > STALE_HEARTBEAT_MS) return { label: 'stale', color: '#EF5350' };
  if (session.status === 'working') return { label: 'working', color: '#26C6DA' };
  return { label: 'healthy', color: '#66BB6A' };
}

export interface CommunicationPanelProps {
  messages: InterSessionMessage[];
  meshSessions: MeshSession[];
  subagents: SubagentEntry[];
  liveConnected: boolean;
  dataState?: DashboardDataState;
}

/**
 * 실제 NCO 관측원천을 한데 보이는 통신 관제면.
 * - subagent: /api/subagents의 parent task 계보
 * - inter-session: /api/inter-session/messages의 DM/broadcast
 * - mesh: /api/mesh/sessions의 heartbeat
 */
export function CommunicationPanel({ messages, meshSessions, subagents, liveConnected, dataState = 'checking' }: CommunicationPanelProps) {
  const [collapsed, setCollapsed] = useState(false);
  const recentMessages = useMemo(
    () => [...messages].sort((a, b) => parseNcoTs(b.ts) - parseNcoTs(a.ts)).slice(0, 8),
    [messages],
  );
  const directCount = useMemo(() => messages.filter(message => !isBroadcast(message)).length, [messages]);
  const broadcastCount = useMemo(() => messages.filter(isBroadcast).length, [messages]);
  const observedSubagentTotal = useMemo(
    () => subagents.filter(agent => agent.status === 'starting' || agent.status === 'working'),
    [subagents],
  );
  const workingSubagentCount = useMemo(
    () => observedSubagentTotal.filter(agent => agent.status === 'working').length,
    [observedSubagentTotal],
  );
  const queuedSubagentCount = observedSubagentTotal.length - workingSubagentCount;
  // 숫자는 관측된 실행+대기 전체량을, 목록은 현재 관제면에서 읽을 수 있는 최신 6건만 보여 준다.
  // 이 둘을 같은 값으로 쓰면 6건 초과 상황에서 실제 작업량을 축소해 보이게 된다.
  const visibleSubagents = useMemo(() => observedSubagentTotal.slice(0, 6), [observedSubagentTotal]);
  const staleMeshCount = useMemo(
    () => meshSessions.filter(session => meshHealth(session).label === 'stale').length,
    [meshSessions],
  );
  // WS 이벤트와 REST 그래프 snapshot은 독립적으로 실패할 수 있다. 한쪽만 살아 있는 상태를
  // "live"라고 단정하지 않고, 운영자가 복구 행동을 판단할 수 있게 경로를 분리해 보여 준다.
  const transport = dataState === 'unavailable'
    ? { label: liveConnected ? 'events live · graph delayed' : 'graph delayed', color: '#FFB74D', title: '그래프 REST snapshot이 지연되고 있습니다. 실시간 이벤트만 일부 도착할 수 있습니다.' }
    : liveConnected
      ? { label: 'events live', color: '#66BB6A', title: 'WebSocket 실시간 이벤트 연결됨' }
      : dataState === 'empty'
        ? { label: 'snapshot empty', color: '#8B9AAD', title: 'REST snapshot은 수신됐지만 표시할 그래프 노드가 없습니다.' }
        : { label: 'snapshot sync', color: '#29B6F6', title: 'REST snapshot 연결을 확인하고 있습니다.' };

  return (
    <section style={{ padding: '8px 12px', borderBottom: '1px solid #12122a', flexShrink: 0 }} aria-label="통신 관제">
      <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: collapsed ? 0 : 6 }}>
        <SectionToggle collapsed={collapsed} onToggle={() => setCollapsed(value => !value)} label={`통신 관제 ${collapsed ? '펼치기' : '접기'}`}>
          <span style={{ color: '#5a6a7a', fontSize: 8, letterSpacing: 1.5 }}>
            COMMUNICATION
            <span style={{ color: '#6a7a8a' }}> ({workingSubagentCount} working · {queuedSubagentCount} queued · {messages.length} observed)</span>
          </span>
        </SectionToggle>
        <span title={transport.title} aria-label={transport.title} style={{
          fontSize: 6.5, color: transport.color,
          background: `${transport.color}14`, border: `1px solid ${transport.color}33`,
          borderRadius: 3, padding: '0 4px',
        }}>{transport.label}</span>
      </div>

      <SectionBody collapsed={collapsed}>
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 5, marginBottom: 7 }}>
            {[
              ['SUBAGENT', observedSubagentTotal.length, '#A78BFA'],
              ['DIRECT', directCount, '#26C6DA'],
              ['BROADCAST', broadcastCount, '#FBBF24'],
            ].map(([label, count, color]) => (
              <div key={String(label)} style={{ padding: '5px 6px', borderRadius: 4, background: '#08081a', border: `1px solid ${color}22` }}>
                <div style={{ color: '#5a6a7a', fontSize: 6 }}>{label}</div>
                <div style={{ color: color as string, fontSize: 10, fontWeight: 700 }}>{count}</div>
                <div style={{ color: '#4e5d70', fontSize: 5.5, marginTop: 1 }}>
                  {label === 'SUBAGENT' ? `${workingSubagentCount} 실행 · ${queuedSubagentCount} 대기` : '수집 표본'}
                </div>
              </div>
            ))}
          </div>

          <div style={{ color: '#5a6a7a', fontSize: 6.5, letterSpacing: 1.1, marginBottom: 4 }}>ROUTE LEGEND</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '3px 6px', marginBottom: 8, fontSize: 6.5, color: '#7f8da0' }}>
            <span><b style={{ color: '#A78BFA' }}>⬢</b> parent task → subagent</span>
            <span><b style={{ color: '#26C6DA' }}>⇢</b> inter-session DM</span>
            <span><b style={{ color: '#FBBF24' }}>⋯</b> broadcast</span>
            <span><b style={{ color: staleMeshCount ? '#EF5350' : '#66BB6A' }}>●</b> mesh heartbeat</span>
          </div>

          <div style={{ marginBottom: 8 }}>
            <div style={{ color: '#5a6a7a', fontSize: 6.5, letterSpacing: 1.1, marginBottom: 4 }}>
              SUBAGENT LINEAGE{observedSubagentTotal.length > visibleSubagents.length ? ` · 최신 ${visibleSubagents.length}/${observedSubagentTotal.length}건` : ''}
            </div>
            {visibleSubagents.length === 0 ? (
              <div style={{ color: '#4a5a6a', fontSize: 7 }}>실행 중인 하위 에이전트 없음</div>
            ) : visibleSubagents.map(agent => {
              const displayStatus = agent.status === 'starting' ? 'queued' : agent.status;
              return (
              <div key={agent.id} style={{ padding: '4px 5px', marginBottom: 3, borderRadius: 3, background: '#0b0918', borderLeft: '2px solid #A78BFA' }}>
                <div style={{ display: 'flex', gap: 4, alignItems: 'center', fontSize: 7 }}>
                  <span style={{ color: '#BFA8FF' }}>{agent.parentProvider || 'unknown'}</span>
                  <span style={{ color: '#5a6a7a' }}>→</span>
                  <span style={{ color: '#d7c9ff', fontWeight: 600 }}>{agent.name || agent.externalAgentId || agent.id.slice(0, 10)}</span>
                  <span style={{ marginLeft: 'auto', color: displayStatus === 'working' ? '#26C6DA' : '#94a3b8' }}>{displayStatus}</span>
                </div>
                <div style={{ marginTop: 2, color: '#687789', fontSize: 6.5 }} title={agent.promptSummary}>{concise(agent.promptSummary, 68)}</div>
              </div>
              );
            })}
          </div>

          <div style={{ marginBottom: 8 }}>
            <div style={{ color: '#5a6a7a', fontSize: 6.5, letterSpacing: 1.1, marginBottom: 4 }}>
              RECENT INTER-SESSION MESSAGES{messages.length > recentMessages.length ? ` · 최신 ${recentMessages.length}/${messages.length}건` : ''}
            </div>
            {recentMessages.length === 0 ? (
              <div style={{ color: '#4a5a6a', fontSize: 7 }}>수집된 inter-session 메시지 없음</div>
            ) : recentMessages.map(message => {
              const broadcast = isBroadcast(message);
              const color = broadcast ? '#FBBF24' : '#26C6DA';
              return (
                <div key={message.id} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', gap: 5, padding: '3px 0', borderBottom: '1px solid #101022' }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ color, fontSize: 6.8, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {concise(message.from, 20)} {broadcast ? '⋯ broadcast' : `⇢ ${concise(message.to, 20)}`}
                    </div>
                    <div style={{ color: '#728195', fontSize: 6.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={message.text}>{concise(message.text, 62)}</div>
                  </div>
                  <span style={{ color: '#556477', fontSize: 6.2, paddingTop: 1 }}>{relativeTime(message.ts)}</span>
                </div>
              );
            })}
          </div>

          <div>
            <div style={{ color: '#5a6a7a', fontSize: 6.5, letterSpacing: 1.1, marginBottom: 4 }}>MESH HEARTBEATS</div>
            {meshSessions.length === 0 ? (
              <div style={{ color: '#4a5a6a', fontSize: 7 }}>mesh session source reports no sessions</div>
            ) : meshSessions.slice(0, 8).map(session => {
              const health = meshHealth(session);
              return (
                <div key={session.sessionId} style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '2px 0', fontSize: 6.8 }}>
                  <span style={{ color: health.color }}>●</span>
                  <span style={{ color: '#a9b5c6', minWidth: 0, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{session.agentId}</span>
                  <span style={{ color: '#5c6b7c' }}>{session.workMode ?? 'mesh'}</span>
                  <span style={{ color: health.color }}>{health.label} · {relativeTime(session.lastHeartbeat)}</span>
                </div>
              );
            })}
          </div>
        </>
      </SectionBody>
    </section>
  );
}
