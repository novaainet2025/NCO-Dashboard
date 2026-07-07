import React, { useEffect, useRef, useState } from 'react';

// 이 Mac의 통합 메모리(Unified Memory) 사용량 위젯.
// 데이터: dev 서버 미들웨어 GET /local/mac-memory (vite.config.ts).

interface MacMemory {
  ok: boolean;
  chip: string;
  totalBytes: number;
  usedBytes: number;
  freeBytes: number;
  usedPercent: number;
  freePercent: number;
  pressure: 'normal' | 'warn' | 'critical';
  breakdown: {
    wired: number; active: number; inactive: number;
    speculative: number; compressed: number; free: number;
  };
  topProcesses?: Array<{ name: string; rssBytes: number }>;
  ts: number;
  error?: string;
}

const GB = 1024 ** 3;
const gb = (b: number) => (b / GB).toFixed(1);

const PRESSURE_COLOR: Record<string, string> = {
  normal: '#22c55e',
  warn: '#f0a500',
  critical: '#ef4444',
};

export const MacMemoryPanel: React.FC = () => {
  const [mem, setMem] = useState<MacMemory | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const r = await fetch('/local/mac-memory', { cache: 'no-store' });
        const j = (await r.json()) as MacMemory;
        if (!alive) return;
        if (j.ok) { setMem(j); setErr(null); }
        else setErr(j.error || '읽기 실패');
      } catch (e: any) {
        if (alive) setErr(String(e?.message ?? e));
      }
    };
    load();
    timerRef.current = window.setInterval(load, 4000);
    return () => { alive = false; if (timerRef.current) window.clearInterval(timerRef.current); };
  }, []);

  const color = mem ? PRESSURE_COLOR[mem.pressure] : '#29B6F6';

  return (
    <div style={{
      background: 'rgba(8, 8, 16, 0.78)',
      backdropFilter: 'blur(10px)',
      border: '1px solid rgba(34, 211, 238, 0.25)',
      borderRadius: 8,
      padding: '8px 10px',
      minWidth: 210,
      maxWidth: 250,
      fontFamily: "'JetBrains Mono', monospace",
      boxShadow: '0 8px 32px rgba(0,0,0,0.5), inset 0 0 8px rgba(34,211,238,0.05)',
      pointerEvents: 'auto',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
        <span style={{ fontSize: 8, color: '#26C6DAcc', letterSpacing: 1.2 }}>▤ 통합 메모리</span>
        <span style={{ fontSize: 7, color: '#4a5a6a' }}>{mem?.chip || 'Mac'}</span>
      </div>

      {err && !mem && (
        <div style={{ fontSize: 8, color: '#ef4444' }}>메모리 읽기 실패: {err.slice(0, 40)}</div>
      )}

      {mem && (
        <>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, marginBottom: 5 }}>
            <span style={{ fontSize: 20, fontWeight: 700, color, lineHeight: 1 }}>{mem.usedPercent}%</span>
            <span style={{ fontSize: 8.5, color: '#8899bb' }}>
              {gb(mem.usedBytes)} / {gb(mem.totalBytes)} GB
            </span>
          </div>

          {/* 사용량 바 */}
          <div style={{ height: 7, borderRadius: 4, background: '#0e1420', overflow: 'hidden', marginBottom: 6 }}>
            <div style={{
              width: `${mem.usedPercent}%`, height: '100%',
              background: `linear-gradient(90deg, ${color}aa, ${color})`,
              boxShadow: `0 0 6px ${color}88`,
              transition: 'width 0.6s ease',
            }} />
          </div>

          {/* 세부 내역 */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2px 8px', fontSize: 7.5 }}>
            <Row label="Wired" v={gb(mem.breakdown.wired)} c="#26C6DA" />
            <Row label="Active" v={gb(mem.breakdown.active)} c="#7dd3fc" />
            <Row label="Compressed" v={gb(mem.breakdown.compressed)} c="#a78bfa" />
            <Row label="Free" v={gb(mem.freeBytes)} c="#22c55e" />
          </div>

          <div style={{ fontSize: 6.5, color: '#4a5a6a', marginTop: 5, textAlign: 'right' }}>
            압력: <span style={{ color }}>{mem.pressure}</span> · free {mem.freePercent}%
          </div>

          {/* 누가/어디서 잡고 있는지 — 프로세스 TOP */}
          {mem.topProcesses && mem.topProcesses.length > 0 && (
            <div style={{ marginTop: 7, borderTop: '1px solid rgba(34,211,238,0.15)', paddingTop: 5 }}>
              <div style={{ fontSize: 7, color: '#26C6DA99', letterSpacing: 1, marginBottom: 3 }}>
                ▸ 잡고 있는 프로세스 (RSS)
              </div>
              {mem.topProcesses.map((p, i) => {
                const pct = mem.totalBytes ? (p.rssBytes / mem.totalBytes) * 100 : 0;
                return (
                  <div key={p.name + i} style={{ marginBottom: 2 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, fontSize: 7.5 }}>
                      <span style={{ color: '#8899bb', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 150 }}>
                        {p.name}
                      </span>
                      <span style={{ color: '#7dd3fc', flexShrink: 0 }}>{gb(p.rssBytes)}G</span>
                    </div>
                    <div style={{ height: 3, borderRadius: 2, background: '#0e1420', overflow: 'hidden', marginTop: 1 }}>
                      <div style={{ width: `${Math.min(100, pct)}%`, height: '100%', background: '#26C6DA88' }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
};

const Row: React.FC<{ label: string; v: string; c: string }> = ({ label, v, c }) => (
  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
    <span style={{ color: '#5a6a7a' }}>{label}</span>
    <span style={{ color: c }}>{v}G</span>
  </div>
);
