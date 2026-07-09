import { useState } from 'react';
import type { AgentEntry, SessionEntry, OrganizationEntry, TeamMemberEntry } from '../../types';

// 팀 색상 프리셋 (다크 테마 조화 6색)
const COLOR_PRESETS = ['#8b5cf6', '#22d3ee', '#4CAF50', '#FFB74D', '#EC407A', '#29B6F6'];

interface TeamEditorModalProps {
  agents: AgentEntry[];
  sessions: SessionEntry[];
  organizations: OrganizationEntry[];
  onClose: () => void;
  onCreated: (teamName: string) => void;
}

/** 팀 생성 모달 — 팀명 + 회사 선택 + 색상 + 멤버(프로바이더/세션) 체크리스트 */
export function TeamEditorModal({ agents, sessions, organizations, onClose, onCreated }: TeamEditorModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [organizationId, setOrganizationId] = useState('');
  const [color, setColor] = useState(COLOR_PRESETS[0]);
  const [isAlwaysOn, setIsAlwaysOn] = useState(true);
  const [isActive, setIsActive] = useState(true);
  const [selectedMembers, setSelectedMembers] = useState<Map<string, TeamMemberEntry>>(new Map());
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const toggleMember = (type: TeamMemberEntry['type'], ref: string) => {
    setSelectedMembers(prev => {
      const next = new Map(prev);
      const key = `${type}:${ref}`;
      if (next.has(key)) next.delete(key);
      else next.set(key, { type, ref });
      return next;
    });
  };

  const submit = async () => {
    const trimmed = name.trim();
    if (!trimmed) { setError('팀명을 입력하세요'); return; }
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/teams', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: trimmed,
          description: description.trim() || undefined,
          organizationId: organizationId || undefined,
          color,
          isAlwaysOn,
          isActive,
          members: [...selectedMembers.values()],
        }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data?.error ?? `생성 실패 (${res.status})`); return; }
      onCreated(trimmed);
      onClose();
    } catch (e) {
      setError(String(e));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={overlayStyle} onClick={onClose}>
      <div style={modalStyle} onClick={e => e.stopPropagation()}>
        <div style={{ fontSize: 11, color: '#8b5cf6', fontWeight: 700, letterSpacing: 1, marginBottom: 12 }}>+ 팀 생성</div>

        <label style={labelStyle}>팀명 *</label>
        <input
          style={inputStyle} value={name} autoFocus
          placeholder="예: SNS 블로그 홍보팀"
          onChange={e => setName(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') submit(); }}
        />

        <label style={labelStyle}>설명</label>
        <input style={inputStyle} value={description} placeholder="(선택)" onChange={e => setDescription(e.target.value)} />

        <label style={labelStyle}>소속 회사 (AX그룹)</label>
        <select style={inputStyle} value={organizationId} onChange={e => setOrganizationId(e.target.value)}>
          <option value="">없음</option>
          {organizations.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>

        <label style={labelStyle}>팀 색상</label>
        <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
          {COLOR_PRESETS.map(c => (
            <button key={c} onClick={() => setColor(c)} style={{
              width: 20, height: 20, borderRadius: 5, background: c, cursor: 'pointer',
              border: color === c ? '2px solid #fff' : '2px solid transparent',
            }} />
          ))}
        </div>

        <label style={labelStyle}>작업 유형 *</label>
        <div style={{ display: 'flex', gap: 12, marginBottom: 10, fontSize: 10, color: '#a78bfa' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}>
            <input type="radio" checked={isAlwaysOn} onChange={() => setIsAlwaysOn(true)} />
            상시 작업
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}>
            <input type="radio" checked={!isAlwaysOn} onChange={() => setIsAlwaysOn(false)} />
            일회성 작업
          </label>
        </div>

        <label style={labelStyle}>상태 *</label>
        <div style={{ display: 'flex', gap: 12, marginBottom: 10, fontSize: 10, color: '#a78bfa' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}>
            <input type="radio" checked={isActive} onChange={() => setIsActive(true)} />
            활성
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}>
            <input type="radio" checked={!isActive} onChange={() => setIsActive(false)} />
            비활성
          </label>
        </div>

        <label style={labelStyle}>멤버 — 프로바이더</label>
        <div style={memberListStyle}>
          {agents.filter(a => a.enabled !== false).map(a => (
            <label key={a.id} style={memberItemStyle}>
              <input type="checkbox"
                checked={selectedMembers.has(`provider:${a.id}`)}
                onChange={() => toggleMember('provider', a.id)} />
              <span style={{ color: '#aabbcc' }}>{a.name || a.id}</span>
              <span style={{ color: '#556', fontSize: 7 }}>{a.role}</span>
            </label>
          ))}
        </div>

        {sessions.length > 0 && (
          <>
            <label style={labelStyle}>멤버 — 세션</label>
            <div style={memberListStyle}>
              {sessions.map(s => (
                <label key={s.name} style={memberItemStyle}>
                  <input type="checkbox"
                    checked={selectedMembers.has(`session:${s.name}`)}
                    onChange={() => toggleMember('session', s.name)} />
                  <span style={{ color: '#aabbcc' }}>{s.name}</span>
                </label>
              ))}
            </div>
          </>
        )}

        {error && <div style={{ color: '#ef4444', fontSize: 8.5, marginTop: 8 }}>{error}</div>}

        <div style={{ display: 'flex', gap: 8, marginTop: 14, justifyContent: 'flex-end' }}>
          <button style={btnGhostStyle} onClick={onClose}>취소</button>
          <button style={{ ...btnPrimaryStyle, opacity: submitting ? 0.5 : 1 }} disabled={submitting} onClick={submit}>
            {submitting ? '생성 중…' : '팀 생성'}
          </button>
        </div>
      </div>
    </div>
  );
}

export const overlayStyle: React.CSSProperties = {
  position: 'fixed', inset: 0, background: '#000000aa', zIndex: 500,
  display: 'flex', alignItems: 'center', justifyContent: 'center',
};
export const modalStyle: React.CSSProperties = {
  background: '#0d0d1e', border: '1px solid #2a2a4e', borderRadius: 8,
  padding: '16px 18px', width: 340, maxHeight: '80vh', overflowY: 'auto',
  fontFamily: "'JetBrains Mono', monospace", boxShadow: '0 8px 40px #000000cc',
};
export const labelStyle: React.CSSProperties = {
  display: 'block', fontSize: 8, color: '#667', letterSpacing: 1, margin: '8px 0 3px',
};
export const inputStyle: React.CSSProperties = {
  width: '100%', boxSizing: 'border-box', background: '#0a0a18', border: '1px solid #1a1a3e',
  borderRadius: 4, color: '#c0d0e0', fontSize: 10, padding: '5px 8px',
  fontFamily: "'JetBrains Mono', monospace", outline: 'none',
};
export const memberListStyle: React.CSSProperties = {
  maxHeight: 110, overflowY: 'auto', border: '1px solid #1a1a3e', borderRadius: 4,
  padding: '4px 6px', background: '#0a0a18',
};
export const memberItemStyle: React.CSSProperties = {
  display: 'flex', alignItems: 'center', gap: 6, fontSize: 8.5, padding: '2px 0', cursor: 'pointer',
};
export const btnPrimaryStyle: React.CSSProperties = {
  background: '#8b5cf622', border: '1px solid #8b5cf688', borderRadius: 4, color: '#a78bfa',
  fontSize: 9, cursor: 'pointer', padding: '4px 12px', fontFamily: "'JetBrains Mono', monospace",
};
export const btnGhostStyle: React.CSSProperties = {
  background: 'none', border: '1px solid #1a1a3e', borderRadius: 4, color: '#667',
  fontSize: 9, cursor: 'pointer', padding: '4px 12px', fontFamily: "'JetBrains Mono', monospace",
};
