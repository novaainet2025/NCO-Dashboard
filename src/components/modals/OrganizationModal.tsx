import { useState } from 'react';
import { overlayStyle, modalStyle, labelStyle, inputStyle, btnPrimaryStyle, btnGhostStyle } from './TeamEditorModal';

interface OrganizationModalProps {
  onClose: () => void;
  onCreated: (orgName: string) => void;
}

/** 회사(AX그룹) 생성 모달 */
export function OrganizationModal({ onClose, onCreated }: OrganizationModalProps) {
  const [name, setName] = useState('');
  const [isAlwaysOn, setIsAlwaysOn] = useState(true);
  const [isActive, setIsActive] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    const trimmed = name.trim();
    if (!trimmed) { setError('회사명을 입력하세요'); return; }
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/organizations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: trimmed, isAlwaysOn, isActive }),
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
      <div style={{ ...modalStyle, width: 300 }} onClick={e => e.stopPropagation()}>
        <div style={{ fontSize: 11, color: '#a78bfa', fontWeight: 700, letterSpacing: 1, marginBottom: 12 }}>+ 회사 (AX그룹) 생성</div>

        <label style={labelStyle}>회사명 *</label>
        <input
          style={inputStyle} value={name} autoFocus
          placeholder="예: NOVA AX그룹"
          onChange={e => setName(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') submit(); }}
        />

        <div style={{ marginTop: 12 }}>
          <label style={labelStyle}>작업 유형 *</label>
          <div style={{ display: 'flex', gap: 12, marginTop: 4, fontSize: 10, color: '#a78bfa' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}>
              <input type="radio" checked={isAlwaysOn} onChange={() => setIsAlwaysOn(true)} />
              상시 작업
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}>
              <input type="radio" checked={!isAlwaysOn} onChange={() => setIsAlwaysOn(false)} />
              일회성 작업
            </label>
          </div>
        </div>

        <div style={{ marginTop: 12 }}>
          <label style={labelStyle}>상태 *</label>
          <div style={{ display: 'flex', gap: 12, marginTop: 4, fontSize: 10, color: '#a78bfa' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}>
              <input type="radio" checked={isActive} onChange={() => setIsActive(true)} />
              활성
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}>
              <input type="radio" checked={!isActive} onChange={() => setIsActive(false)} />
              비활성
            </label>
          </div>
        </div>

        {error && <div style={{ color: '#ef4444', fontSize: 8.5, marginTop: 8 }}>{error}</div>}

        <div style={{ display: 'flex', gap: 8, marginTop: 14, justifyContent: 'flex-end' }}>
          <button style={btnGhostStyle} onClick={onClose}>취소</button>
          <button style={{ ...btnPrimaryStyle, opacity: submitting ? 0.5 : 1 }} disabled={submitting} onClick={submit}>
            {submitting ? '생성 중…' : '회사 생성'}
          </button>
        </div>
      </div>
    </div>
  );
}
