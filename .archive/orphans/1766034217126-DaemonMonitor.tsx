import { useState, useEffect } from 'react';

interface Daemon {
  name: string;
  status: 'running' | 'stopped' | 'unknown';
  pid: string | null;
  uptime: string;
  memory: string;
  cpu: string;
  error?: string;
}

interface DaemonMonitorProps {
  apiBase?: string;
}

export function DaemonMonitor({ apiBase = '' }: DaemonMonitorProps) {
  const [daemons, setDaemons] = useState<Daemon[]>([]);
  const [selectedDaemon, setSelectedDaemon] = useState<string>('gemini');
  const [logs, setLogs] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch daemon status
  useEffect(() => {
    const fetchDaemons = async () => {
      try {
        const response = await fetch(`${apiBase}/api/debug/daemons`);
        const data = await response.json();

        if (data.success) {
          setDaemons(data.daemons);
          setError(null);
        } else {
          setError(data.error || 'Failed to fetch daemons');
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unknown error');
      }
    };

    fetchDaemons();
    const interval = setInterval(fetchDaemons, 5000); // Refresh every 5s

    return () => clearInterval(interval);
  }, [apiBase]);

  // Fetch logs for selected daemon
  useEffect(() => {
    const fetchLogs = async () => {
      if (!selectedDaemon) return;

      try {
        const response = await fetch(`${apiBase}/api/debug/daemons/${selectedDaemon}/logs`);
        const data = await response.json();

        if (data.success) {
          setLogs(data.logs);
        }
      } catch (err) {
        console.error('Failed to fetch logs:', err);
      }
    };

    fetchLogs();
    const interval = setInterval(fetchLogs, 3000); // Refresh every 3s

    return () => clearInterval(interval);
  }, [selectedDaemon, apiBase]);

  const handleRestart = async (daemonName: string) => {
    if (!confirm(`정말로 ${daemonName} 데몬을 재시작하시겠습니까?`)) {
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${apiBase}/api/debug/daemons/${daemonName}/restart`, {
        method: 'POST',
      });
      const data = await response.json();

      if (data.success) {
        alert(`${daemonName} 재시작 성공`);
      } else {
        alert(`재시작 실패: ${data.error}`);
      }
    } catch (err) {
      alert(`재시작 실패: ${err instanceof Error ? err.message : 'Unknown error'}`);
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'running':
        return 'bg-green-500';
      case 'stopped':
        return 'bg-red-500';
      default:
        return 'bg-yellow-500';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'running':
        return '✅';
      case 'stopped':
        return '❌';
      default:
        return '⚠️';
    }
  };

  const getLogLineColor = (line: string) => {
    if (line.includes('ERROR') || line.includes('Error')) return 'text-red-400';
    if (line.includes('WARN') || line.includes('Warning')) return 'text-yellow-400';
    if (line.includes('INFO')) return 'text-blue-400';
    return 'text-gray-300';
  };

  if (error) {
    return (
      <div className="p-4 bg-red-900/20 border border-red-500 rounded">
        <p className="text-red-400">Error: {error}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Daemon Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {daemons.map((daemon) => (
          <div
            key={daemon.name}
            className="bg-gray-800 border border-gray-700 rounded-lg p-4 hover:border-gray-600 transition-colors"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <span className="text-xl">{getStatusIcon(daemon.status)}</span>
                <h3 className="text-lg font-semibold text-white">{daemon.name}</h3>
              </div>
              <span className={`w-3 h-3 rounded-full ${getStatusColor(daemon.status)}`} />
            </div>

            <div className="space-y-1 text-sm text-gray-400">
              {daemon.pid && (
                <div className="flex justify-between">
                  <span>PID:</span>
                  <span className="text-gray-300 font-mono">{daemon.pid}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Uptime:</span>
                <span className="text-gray-300 font-mono">{daemon.uptime}</span>
              </div>
              <div className="flex justify-between">
                <span>Memory:</span>
                <span className="text-gray-300 font-mono">{daemon.memory} MB</span>
              </div>
              <div className="flex justify-between">
                <span>CPU:</span>
                <span className="text-gray-300 font-mono">{daemon.cpu}%</span>
              </div>
              {daemon.error && (
                <div className="mt-2 p-2 bg-red-900/30 rounded text-red-400 text-xs">
                  {daemon.error}
                </div>
              )}
            </div>

            <button
              onClick={() => handleRestart(daemon.name)}
              disabled={loading}
              className="mt-3 w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 text-white py-1 px-3 rounded text-sm transition-colors"
            >
              {loading ? '재시작 중...' : '재시작'}
            </button>
          </div>
        ))}
      </div>

      {/* Logs Viewer */}
      <div className="bg-gray-800 border border-gray-700 rounded-lg p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-lg font-semibold text-white">로그 뷰어</h3>
          <select
            value={selectedDaemon}
            onChange={(e) => setSelectedDaemon(e.target.value)}
            className="bg-gray-700 text-white px-3 py-1 rounded border border-gray-600 text-sm"
          >
            {daemons.map((daemon) => (
              <option key={daemon.name} value={daemon.name}>
                {daemon.name}
              </option>
            ))}
          </select>
        </div>

        <div className="bg-black rounded p-3 h-64 overflow-y-auto font-mono text-xs">
          {logs.length === 0 ? (
            <p className="text-gray-500">로그 없음</p>
          ) : (
            logs.map((line, i) => (
              <div key={i} className={getLogLineColor(line)}>
                {line}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
