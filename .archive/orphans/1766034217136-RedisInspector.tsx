import { useState, useEffect } from 'react';

interface RedisKey {
  key: string;
  type: string;
  ttl: number;
}

interface RedisInspectorProps {
  apiBase?: string;
}

export function RedisInspector({ apiBase = '' }: RedisInspectorProps) {
  const [pattern, setPattern] = useState('nco:*');
  const [keys, setKeys] = useState<RedisKey[]>([]);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [keyValue, setKeyValue] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch keys by pattern
  const fetchKeys = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`${apiBase}/api/debug/redis/keys?pattern=${encodeURIComponent(pattern)}&limit=100`);
      const data = await response.json();

      if (data.success) {
        setKeys(data.keys || []);
      } else {
        setError(data.error || 'Failed to fetch keys');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  // Fetch value for selected key
  const fetchKeyValue = async (key: string) => {
    try {
      const response = await fetch(`${apiBase}/api/debug/redis/value/${encodeURIComponent(key)}`);
      const data = await response.json();

      if (data.success) {
        setKeyValue(data);
        setSelectedKey(key);
      } else {
        setError(data.error || 'Failed to fetch value');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    }
  };

  // Initial fetch
  useEffect(() => {
    fetchKeys();
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchKeys();
  };

  const getTTLDisplay = (ttl: number) => {
    if (ttl === -1) return 'No expiry';
    if (ttl === -2) return 'Expired';
    if (ttl < 60) return `${ttl}s`;
    if (ttl < 3600) return `${Math.floor(ttl / 60)}m`;
    return `${Math.floor(ttl / 3600)}h`;
  };

  const getTypeColor = (type: string) => {
    switch (type.toLowerCase()) {
      case 'string': return 'bg-blue-600';
      case 'list': return 'bg-green-600';
      case 'hash': return 'bg-purple-600';
      case 'set': return 'bg-yellow-600';
      case 'zset': return 'bg-red-600';
      default: return 'bg-gray-600';
    }
  };

  const renderValue = () => {
    if (!keyValue) return null;

    const { type, value } = keyValue;

    switch (type) {
      case 'string':
        return <pre className="text-gray-300 whitespace-pre-wrap break-all">{value}</pre>;

      case 'list':
        return (
          <div className="space-y-1">
            {Array.isArray(value) ? value.map((item, i) => (
              <div key={i} className="flex gap-2">
                <span className="text-gray-500">[{i}]</span>
                <span className="text-gray-300">{item}</span>
              </div>
            )) : <span className="text-red-400">Invalid list format</span>}
          </div>
        );

      case 'hash':
        return (
          <div className="space-y-1">
            {value && typeof value === 'object' ? Object.entries(value).map(([field, val]) => (
              <div key={field} className="flex gap-2">
                <span className="text-blue-400">{field}:</span>
                <span className="text-gray-300">{String(val)}</span>
              </div>
            )) : <span className="text-red-400">Invalid hash format</span>}
          </div>
        );

      case 'set':
        return (
          <div className="space-y-1">
            {Array.isArray(value) ? value.map((item, i) => (
              <div key={i} className="text-gray-300">• {item}</div>
            )) : <span className="text-red-400">Invalid set format</span>}
          </div>
        );

      case 'zset':
        return (
          <div className="space-y-1">
            {Array.isArray(value) ? value.map((item, i) => {
              if (i % 2 === 0) {
                return (
                  <div key={i} className="flex gap-2">
                    <span className="text-gray-300">{item}</span>
                    <span className="text-yellow-400">({value[i + 1]})</span>
                  </div>
                );
              }
              return null;
            }) : <span className="text-red-400">Invalid zset format</span>}
          </div>
        );

      default:
        return <pre className="text-gray-300">{JSON.stringify(value, null, 2)}</pre>;
    }
  };

  return (
    <div className="space-y-4">
      {/* Search Form */}
      <form onSubmit={handleSearch} className="flex gap-2">
        <input
          type="text"
          value={pattern}
          onChange={(e) => setPattern(e.target.value)}
          placeholder="Pattern (e.g., nco:*)"
          className="flex-1 bg-gray-700 text-white px-3 py-2 rounded border border-gray-600 focus:border-blue-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading}
          className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 text-white px-4 py-2 rounded transition-colors"
        >
          {loading ? 'Searching...' : 'Search'}
        </button>
      </form>

      {error && (
        <div className="bg-red-900/20 border border-red-500 rounded p-3 text-red-400">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Keys List */}
        <div className="bg-gray-800 border border-gray-700 rounded-lg p-4">
          <h3 className="text-lg font-semibold text-white mb-3">
            Keys ({keys.length})
          </h3>
          <div className="space-y-1 max-h-96 overflow-y-auto">
            {keys.length === 0 ? (
              <p className="text-gray-500 text-sm">No keys found</p>
            ) : (
              keys.map((keyInfo) => (
                <button
                  key={keyInfo.key}
                  onClick={() => fetchKeyValue(keyInfo.key)}
                  className={`w-full text-left p-2 rounded transition-colors ${
                    selectedKey === keyInfo.key
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-sm truncate flex-1">{keyInfo.key}</span>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span className={`text-xs px-2 py-0.5 rounded ${getTypeColor(keyInfo.type)}`}>
                        {keyInfo.type}
                      </span>
                      <span className="text-xs text-gray-400">
                        {getTTLDisplay(keyInfo.ttl)}
                      </span>
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Value Viewer */}
        <div className="bg-gray-800 border border-gray-700 rounded-lg p-4">
          <h3 className="text-lg font-semibold text-white mb-3">Value</h3>
          {!selectedKey ? (
            <p className="text-gray-500 text-sm">Select a key to view its value</p>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between pb-2 border-b border-gray-700">
                <span className="font-mono text-sm text-gray-400 truncate flex-1">
                  {selectedKey}
                </span>
                {keyValue && (
                  <span className={`text-xs px-2 py-0.5 rounded ${getTypeColor(keyValue.type)}`}>
                    {keyValue.type}
                  </span>
                )}
              </div>
              <div className="bg-black rounded p-3 max-h-80 overflow-y-auto font-mono text-xs">
                {renderValue()}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
