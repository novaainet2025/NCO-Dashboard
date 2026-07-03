import React, { useMemo } from 'react';
import type { FleetData } from '../../hooks/useNCOGraph';

interface ActivityTickerProps {
  fleetData: FleetData;
}

export const ActivityTicker: React.FC<ActivityTickerProps> = ({ fleetData }) => {
  // 1. Filter all working fleet agents
  const workingItems = useMemo(() => {
    const list: Array<{ host: string; agentId: string; name: string; currentTask: string; key: string }> = [];
    if (!fleetData || !fleetData.hosts) return list;
    
    fleetData.hosts.forEach(h => {
      h.agents.forEach(a => {
        if (a.status === 'working' && a.currentTask) {
          list.push({
            host: h.host.toLowerCase(),
            agentId: a.id,
            name: a.name || a.id,
            currentTask: a.currentTask,
            key: `${h.host}-${a.id}-${a.currentTask}`
          });
        }
      });
    });
    
    // 최대 10건
    return list.slice(0, 10);
  }, [fleetData]);

  if (workingItems.length === 0) {
    return null;
  }

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        background: 'rgba(8, 8, 16, 0.75)',
        backdropFilter: 'blur(10px)',
        border: '1px solid rgba(34, 211, 238, 0.25)',
        borderRadius: '8px',
        padding: '6px 12px',
        gap: '12px',
        boxShadow: '0 8px 32px rgba(0, 0, 0, 0.5), inset 0 0 8px rgba(34, 211, 238, 0.05)',
        overflowX: 'auto',
        maxWidth: '100%',
        whiteSpace: 'nowrap',
        pointerEvents: 'auto',
        transition: 'all 0.3s ease',
      }}
      className="activity-ticker-container"
    >
      <div
        style={{
          fontSize: '7.5px',
          fontWeight: 800,
          color: '#22d3ee',
          letterSpacing: '1px',
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          borderRight: '1px solid rgba(34, 211, 238, 0.2)',
          paddingRight: '10px',
          flexShrink: 0,
        }}
      >
        <span
          style={{
            width: '6px',
            height: '6px',
            borderRadius: '50%',
            background: '#22d3ee',
            boxShadow: '0 0 6px #22d3ee',
            display: 'inline-block',
            animation: 'ticker-pulse-dot 1.2s ease-in-out infinite',
          }}
        />
        FLEET ACTIVE
      </div>
      
      <div
        style={{
          display: 'flex',
          gap: '8px',
          alignItems: 'center',
          overflow: 'visible',
        }}
      >
        {workingItems.map(item => {
          const taskSummary = item.currentTask.trim().replace(/\s+/g, ' ');
          const slicedTask = taskSummary.slice(0, 60) + (taskSummary.length > 60 ? '…' : '');
          return (
            <div
              key={item.key}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                background: 'rgba(34, 211, 238, 0.05)',
                border: '1px solid rgba(34, 211, 238, 0.15)',
                borderRadius: '6px',
                padding: '4px 8px',
                fontSize: '8px',
                fontFamily: "'JetBrains Mono', monospace",
                color: '#e2e8f0',
                gap: '6px',
                boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
                animation: 'ticker-item-fade 0.5s ease-out forwards',
              }}
            >
              <span style={{ color: '#22d3ee', fontWeight: 700 }}>
                [{item.host}/{item.name}]
              </span>
              <span style={{ color: '#cbd5e1', opacity: 0.9 }}>
                {slicedTask}
              </span>
            </div>
          );
        })}
      </div>
      
      <style>{`
        @keyframes ticker-pulse-dot {
          0%, 100% { opacity: 0.5; transform: scale(0.9); }
          50% { opacity: 1; transform: scale(1.1); }
        }
        @keyframes ticker-item-fade {
          from { opacity: 0; transform: translateY(4px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .activity-ticker-container::-webkit-scrollbar {
          height: 3px;
        }
        .activity-ticker-container::-webkit-scrollbar-track {
          background: transparent;
        }
        .activity-ticker-container::-webkit-scrollbar-thumb {
          background: rgba(34, 211, 238, 0.2);
          border-radius: 2px;
        }
        .activity-ticker-container::-webkit-scrollbar-thumb:hover {
          background: rgba(34, 211, 238, 0.4);
        }
      `}</style>
    </div>
  );
};
