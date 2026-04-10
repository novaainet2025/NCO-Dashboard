import { useState, useEffect } from 'react';
import { Activity, Zap, Circle } from 'lucide-react';

interface AIProviderStatus {
  id: string;
  name: string;
  status: 'online' | 'offline' | 'working' | 'error';
  latency?: number;
}

interface AILiveStatusProps {
  compact?: boolean;
  showLabels?: boolean;
}

const AI_PROVIDERS = ['gemini', 'codex', 'ollama', 'claude-code', 'copilot', 'cursor-agent'];

const AI_ABBREV: Record<string, string> = {
  'gemini': 'Gem',
  'codex': 'Cdx',
  'ollama': 'Oll',
  'claude-code': 'Cla',
  'copilot': 'Cop',
  'cursor-agent': 'Cur'
};

export function AILiveStatus({ compact = false, showLabels = true }: AILiveStatusProps) {
  const [statuses, setStatuses] = useState<AIProviderStatus[]>(
    AI_PROVIDERS.map(id => ({ id, name: AI_ABBREV[id] || id, status: 'offline' as const }))
  );

  useEffect(() => {
    const fetchStatus = async () => {
      try {
        const response = await fetch('/api/daemons');
        if (response.ok) {
          const data = await response.json();
          if (data.daemons && Array.isArray(data.daemons)) {
            setStatuses(data.daemons.map((d: any) => ({
              id: d.id || d.name,
              name: AI_ABBREV[d.id || d.name] || d.name,
              status: d.status === 'online' ? 'online' :
                     d.status === 'working' ? 'working' :
                     d.status === 'error' ? 'error' : 'offline',
              latency: d.latency
            })));
          }
        }
      } catch (error) {
        console.debug('Failed to fetch AI status:', error);
      }
    };

    fetchStatus();
    const interval = setInterval(fetchStatus, 5000);
    return () => clearInterval(interval);
  }, []);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'online': return 'text-green-400';
      case 'working': return 'text-red-400 animate-pulse';
      case 'error': return 'text-yellow-400';
      default: return 'text-gray-600';
    }
  };

  if (compact) {
    return (
      <div className="flex items-center gap-1">
        {statuses.map(s => (
          <Circle
            key={s.id}
            className={`w-2 h-2 fill-current ${getStatusColor(s.status)}`}
            title={`${s.name}: ${s.status}`}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <div className="flex items-center gap-1 px-2 py-1 bg-gray-800 rounded-lg">
        <Activity className="w-3 h-3 text-blue-400" />
        {showLabels && <span className="text-xs text-gray-400 mr-1">AI:</span>}
        {statuses.map(s => (
          <span
            key={s.id}
            className={`text-xs font-medium ${getStatusColor(s.status)}`}
            title={`${s.id}: ${s.status}${s.latency ? ` (${s.latency}ms)` : ''}`}
          >
            {s.name}
          </span>
        ))}
      </div>
    </div>
  );
}

export default AILiveStatus;
