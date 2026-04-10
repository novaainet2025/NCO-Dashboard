/**
 * LLM Agent Page (fixed: RAG search endpoint)
 *
 * Manages RAG knowledge base, metrics, and LLM Agent settings.
 * Features:
 * - Document upload and management
 * - RAG search interface
 * - Metrics dashboard
 * - Knowledge base statistics
 */

import { useState, useEffect, useCallback } from 'react';
import {
  Brain,
  Upload,
  Search,
  FileText,
  Trash2,
  RefreshCw,
  Database,
  Activity,
  BookOpen,
  Code,
  FileCode,
  AlertCircle,
  CheckCircle,
  Download,
  FolderOpen,
  Zap
} from 'lucide-react';

import { componentLogger } from '@/lib/logger';
interface Document {
  filename: string;
  category: string;
  path: string;
  size: number;
  modified: string;
  doc_id?: string;
  chunks?: number;
}

interface SearchResult {
  content: string;
  source: string;
  relevance: number;
  metadata: Record<string, unknown>;
}

interface Metrics {
  service: string;
  timestamp: string;
  metrics: {
    requests_total: number;
    requests_success: number;
    requests_error: number;
    rag_searches_total: number;
    rag_searches_hits: number;
    context_sessions_active: number;
    errors_detected: number;
    errors_resolved: number;
    knowledge_chunks_total: number;
    knowledge_sources_total: number;
  };
}

interface KnowledgeStats {
  total_chunks: number;
  unique_sources: number;
  sources?: string[];
  stored_files?: Document[];
  indexed_documents?: Array<{
    doc_id: string;
    filename: string;
    category: string;
    chunks: number;
    uploaded_at: string;
  }>;
  last_updated?: string | null;
  last_indexed?: number | null;
}

const API_BASE = '/api/llm-agent';

export default function LLMAgentPage() {
  const [activeTab, setActiveTab] = useState<'overview' | 'documents' | 'search' | 'metrics'>('overview');
  const [stats, setStats] = useState<KnowledgeStats | null>(null);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isReindexing, setIsReindexing] = useState(false);
  const [healthStatus, setHealthStatus] = useState<'healthy' | 'unhealthy' | 'loading'>('loading');
  const [error, setError] = useState<string | null>(null);
  const [uploadResult, setUploadResult] = useState<string | null>(null);

  // Fetch health status
  const fetchHealth = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/health`);
      const data = await res.json();
      setHealthStatus(data.status === 'healthy' ? 'healthy' : 'unhealthy');
    } catch {
      setHealthStatus('unhealthy');
    }
  }, []);

  // Fetch knowledge stats
  const fetchStats = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/knowledge/documents`);
      const data = await res.json();
      setStats(data);
      setError(null);
    } catch (err) {
      setError('Failed to fetch knowledge stats');
      componentLogger.error(err);
    }
  }, []);

  // Fetch metrics
  const fetchMetrics = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/metrics/json`);
      const data = await res.json();
      setMetrics(data);
    } catch (err) {
      componentLogger.error('Failed to fetch metrics:', err);
    }
  }, []);

  // Initial data fetch
  useEffect(() => {
    fetchHealth();
    fetchStats();
    fetchMetrics();

    // Refresh metrics every 30 seconds
    const interval = setInterval(fetchMetrics, 30000);
    return () => clearInterval(interval);
  }, [fetchHealth, fetchStats, fetchMetrics]);

  // Search knowledge base
  const handleSearch = async () => {
    if (!searchQuery.trim()) return;

    setIsSearching(true);
    try {
      const res = await fetch(`${API_BASE}/api/search`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: searchQuery, k: 10 })
      });
      const data = await res.json();
      setSearchResults((data.results || []).map((r: Record<string, unknown>) => ({
        content: r.content as string,
        source: ((r.metadata as Record<string, unknown>)?.source as string) || 'unknown',
        relevance: Math.max(0, Math.min(1, 1 / (1 + ((r.score as number) || 1)))),
        metadata: r.metadata as Record<string, unknown>
      })));
    } catch (err) {
      componentLogger.error('Search failed:', err);
      setError('Search failed');
    } finally {
      setIsSearching(false);
    }
  };

  // Upload document
  const handleUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    setIsUploading(true);
    setUploadResult(null);

    try {
      const formData = new FormData();
      formData.append('file', files[0]);
      formData.append('auto_ingest', 'true');

      const res = await fetch(`${API_BASE}/api/knowledge/upload`, {
        method: 'POST',
        body: formData
      });
      const data = await res.json();

      if (data.status === 'uploaded') {
        setUploadResult(`Uploaded: ${data.filename} (${data.chunks || 0} chunks)`);
        fetchStats();
      } else {
        setUploadResult(`Upload failed: ${data.detail || 'Unknown error'}`);
      }
    } catch (err) {
      componentLogger.error('Upload failed:', err);
      setUploadResult('Upload failed');
    } finally {
      setIsUploading(false);
      event.target.value = '';
    }
  };

  // Reindex documents
  const handleReindex = async () => {
    setIsReindexing(true);
    try {
      const res = await fetch(`${API_BASE}/api/knowledge/reindex`, {
        method: 'POST'
      });
      const data = await res.json();
      setUploadResult(`Reindexed: ${data.success}/${data.processed} documents`);
      fetchStats();
    } catch (err) {
      componentLogger.error('Reindex failed:', err);
      setError('Reindex failed');
    } finally {
      setIsReindexing(false);
    }
  };

  // Delete document
  const handleDelete = async (docId: string) => {
    if (!confirm('Are you sure you want to delete this document?')) return;

    try {
      await fetch(`${API_BASE}/api/knowledge/documents/${docId}`, {
        method: 'DELETE'
      });
      fetchStats();
    } catch (err) {
      componentLogger.error('Delete failed:', err);
      setError('Delete failed');
    }
  };

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'code': return <FileCode className="w-4 h-4" />;
      case 'markdown': return <BookOpen className="w-4 h-4" />;
      case 'pdf': return <FileText className="w-4 h-4" />;
      default: return <FileText className="w-4 h-4" />;
    }
  };

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
  };

  return (
    <div className="min-h-screen bg-gray-900 text-white p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-3">
          <Brain className="w-8 h-8 text-purple-400" />
          <div>
            <h1 className="text-2xl font-bold">LLM Agent</h1>
            <p className="text-gray-400 text-sm">RAG Knowledge Base & Metrics</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className={`flex items-center gap-2 px-3 py-1 rounded-full text-sm ${
            healthStatus === 'healthy' ? 'bg-green-900/50 text-green-400' :
            healthStatus === 'unhealthy' ? 'bg-red-900/50 text-red-400' :
            'bg-gray-800 text-gray-400'
          }`}>
            {healthStatus === 'healthy' ? <CheckCircle className="w-4 h-4" /> :
             healthStatus === 'unhealthy' ? <AlertCircle className="w-4 h-4" /> :
             <RefreshCw className="w-4 h-4 animate-spin" />}
            {healthStatus === 'loading' ? 'Checking...' : healthStatus}
          </span>
          <button
            onClick={() => { fetchHealth(); fetchStats(); fetchMetrics(); }}
            className="p-2 bg-gray-800 rounded-lg hover:bg-gray-700 transition"
          >
            <RefreshCw className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Error Alert */}
      {error && (
        <div className="mb-4 p-3 bg-red-900/30 border border-red-700 rounded-lg flex items-center gap-2">
          <AlertCircle className="w-5 h-5 text-red-400" />
          <span className="text-red-300">{error}</span>
          <button onClick={() => setError(null)} className="ml-auto text-red-400 hover:text-red-300">×</button>
        </div>
      )}

      {/* Upload Result */}
      {uploadResult && (
        <div className="mb-4 p-3 bg-blue-900/30 border border-blue-700 rounded-lg flex items-center gap-2">
          <CheckCircle className="w-5 h-5 text-blue-400" />
          <span className="text-blue-300">{uploadResult}</span>
          <button onClick={() => setUploadResult(null)} className="ml-auto text-blue-400 hover:text-blue-300">×</button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-2 mb-6 border-b border-gray-700 pb-2">
        {[
          { id: 'overview', label: 'Overview', icon: Activity },
          { id: 'documents', label: 'Documents', icon: FolderOpen },
          { id: 'search', label: 'RAG Search', icon: Search },
          { id: 'metrics', label: 'Metrics', icon: Database }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as typeof activeTab)}
            className={`flex items-center gap-2 px-4 py-2 rounded-t-lg transition ${
              activeTab === tab.id
                ? 'bg-gray-800 text-white border-b-2 border-purple-500'
                : 'text-gray-400 hover:text-white hover:bg-gray-800/50'
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Overview Tab */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-gray-800 rounded-lg p-4">
            <div className="flex items-center gap-3 mb-2">
              <Database className="w-5 h-5 text-purple-400" />
              <span className="text-gray-400">Total Chunks</span>
            </div>
            <p className="text-3xl font-bold">{stats?.total_chunks?.toLocaleString() || 0}</p>
          </div>
          <div className="bg-gray-800 rounded-lg p-4">
            <div className="flex items-center gap-3 mb-2">
              <FileText className="w-5 h-5 text-blue-400" />
              <span className="text-gray-400">Sources</span>
            </div>
            <p className="text-3xl font-bold">{stats?.unique_sources || 0}</p>
          </div>
          <div className="bg-gray-800 rounded-lg p-4">
            <div className="flex items-center gap-3 mb-2">
              <Search className="w-5 h-5 text-green-400" />
              <span className="text-gray-400">RAG Searches</span>
            </div>
            <p className="text-3xl font-bold">{metrics?.metrics.rag_searches_total || 0}</p>
          </div>
          <div className="bg-gray-800 rounded-lg p-4">
            <div className="flex items-center gap-3 mb-2">
              <Zap className="w-5 h-5 text-yellow-400" />
              <span className="text-gray-400">Active Sessions</span>
            </div>
            <p className="text-3xl font-bold">{metrics?.metrics.context_sessions_active || 0}</p>
          </div>

          {/* Quick Actions */}
          <div className="col-span-full bg-gray-800 rounded-lg p-4">
            <h3 className="text-lg font-semibold mb-3">Quick Actions</h3>
            <div className="flex gap-3 flex-wrap">
              <label className="flex items-center gap-2 px-4 py-2 bg-purple-600 rounded-lg cursor-pointer hover:bg-purple-500 transition">
                <Upload className="w-4 h-4" />
                {isUploading ? 'Uploading...' : 'Upload Document'}
                <input
                  type="file"
                  onChange={handleUpload}
                  accept=".txt,.md,.py,.ts,.js,.json,.yaml,.yml,.tsx,.jsx"
                  className="hidden"
                  disabled={isUploading}
                />
              </label>
              <button
                onClick={handleReindex}
                disabled={isReindexing}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 rounded-lg hover:bg-blue-500 transition disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${isReindexing ? 'animate-spin' : ''}`} />
                {isReindexing ? 'Reindexing...' : 'Reindex All'}
              </button>
              <button
                onClick={() => setActiveTab('search')}
                className="flex items-center gap-2 px-4 py-2 bg-gray-700 rounded-lg hover:bg-gray-600 transition"
              >
                <Search className="w-4 h-4" />
                Search Knowledge
              </button>
            </div>
          </div>

          {/* Recent Sources */}
          <div className="col-span-full bg-gray-800 rounded-lg p-4">
            <h3 className="text-lg font-semibold mb-3">Indexed Sources</h3>
            <div className="flex flex-wrap gap-2">
              {stats?.sources?.slice(0, 20).map(source => (
                <span key={source} className="px-3 py-1 bg-gray-700 rounded-full text-sm text-gray-300">
                  {source}
                </span>
              ))}
              {(stats?.sources?.length || 0) > 20 && (
                <span className="px-3 py-1 bg-gray-700 rounded-full text-sm text-gray-400">
                  +{(stats?.sources?.length || 0) - 20} more
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Documents Tab */}
      {activeTab === 'documents' && (
        <div className="space-y-4">
          {/* Upload Area */}
          <div className="bg-gray-800 rounded-lg p-4">
            <div className="border-2 border-dashed border-gray-600 rounded-lg p-8 text-center">
              <Upload className="w-12 h-12 mx-auto mb-4 text-gray-500" />
              <p className="text-gray-400 mb-2">Drag & drop files or click to upload</p>
              <p className="text-gray-500 text-sm mb-4">Supported: .txt, .md, .py, .ts, .js, .json, .yaml, .tsx, .jsx</p>
              <label className="inline-flex items-center gap-2 px-4 py-2 bg-purple-600 rounded-lg cursor-pointer hover:bg-purple-500 transition">
                <Upload className="w-4 h-4" />
                Select Files
                <input
                  type="file"
                  onChange={handleUpload}
                  accept=".txt,.md,.py,.ts,.js,.json,.yaml,.yml,.tsx,.jsx"
                  className="hidden"
                  disabled={isUploading}
                  multiple
                />
              </label>
            </div>
          </div>

          {/* Document List */}
          <div className="bg-gray-800 rounded-lg p-4">
            <h3 className="text-lg font-semibold mb-4">Stored Documents ({stats?.stored_files?.length || 0})</h3>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="text-left text-gray-400 border-b border-gray-700">
                    <th className="pb-2">File</th>
                    <th className="pb-2">Category</th>
                    <th className="pb-2">Size</th>
                    <th className="pb-2">Modified</th>
                    <th className="pb-2">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {stats?.stored_files?.map((file, idx) => (
                    <tr key={idx} className="border-b border-gray-700/50 hover:bg-gray-700/30">
                      <td className="py-2 flex items-center gap-2">
                        {getCategoryIcon(file.category)}
                        <span className="truncate max-w-xs">{file.filename}</span>
                      </td>
                      <td className="py-2">
                        <span className={`px-2 py-1 rounded text-xs ${
                          file.category === 'code' ? 'bg-green-900/50 text-green-400' :
                          file.category === 'markdown' ? 'bg-blue-900/50 text-blue-400' :
                          'bg-gray-700 text-gray-400'
                        }`}>
                          {file.category}
                        </span>
                      </td>
                      <td className="py-2 text-gray-400">{formatBytes(file.size)}</td>
                      <td className="py-2 text-gray-400 text-sm">
                        {new Date(file.modified).toLocaleDateString()}
                      </td>
                      <td className="py-2">
                        <div className="flex gap-2">
                          <a
                            href={`${API_BASE}/api/knowledge/download/${file.category}/${file.filename}`}
                            className="p-1 text-gray-400 hover:text-white transition"
                            title="Download"
                          >
                            <Download className="w-4 h-4" />
                          </a>
                          <button
                            onClick={() => file.doc_id && handleDelete(file.doc_id)}
                            className="p-1 text-gray-400 hover:text-red-400 transition"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {(!stats?.stored_files || stats.stored_files.length === 0) && (
                <p className="text-center text-gray-500 py-8">No documents stored yet</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Search Tab */}
      {activeTab === 'search' && (
        <div className="space-y-4">
          {/* Search Box */}
          <div className="bg-gray-800 rounded-lg p-4">
            <div className="flex gap-2">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                placeholder="Search knowledge base... (e.g., 'How does NCO handle rate limits?')"
                className="flex-1 px-4 py-2 bg-gray-700 rounded-lg border border-gray-600 focus:border-purple-500 focus:outline-none"
              />
              <button
                onClick={handleSearch}
                disabled={isSearching || !searchQuery.trim()}
                className="px-6 py-2 bg-purple-600 rounded-lg hover:bg-purple-500 transition disabled:opacity-50 flex items-center gap-2"
              >
                {isSearching ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                Search
              </button>
            </div>
          </div>

          {/* Search Results */}
          <div className="space-y-3">
            {searchResults.length > 0 ? (
              searchResults.map((result, idx) => (
                <div key={idx} className="bg-gray-800 rounded-lg p-4">
                  <div className="flex items-start justify-between mb-2">
                    <span className="text-sm text-purple-400 flex items-center gap-2">
                      <FileText className="w-4 h-4" />
                      {result.source}
                    </span>
                    <span className={`text-sm px-2 py-0.5 rounded ${
                      result.relevance > 0.7 ? 'bg-green-900/50 text-green-400' :
                      result.relevance > 0.5 ? 'bg-yellow-900/50 text-yellow-400' :
                      'bg-gray-700 text-gray-400'
                    }`}>
                      {(result.relevance * 100).toFixed(0)}% match
                    </span>
                  </div>
                  <p className="text-gray-300 text-sm whitespace-pre-wrap">{result.content}</p>
                </div>
              ))
            ) : searchQuery && !isSearching ? (
              <div className="text-center text-gray-500 py-8">
                No results found for "{searchQuery}"
              </div>
            ) : (
              <div className="text-center text-gray-500 py-8">
                <Search className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <p>Enter a query to search the knowledge base</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Metrics Tab */}
      {activeTab === 'metrics' && (
        <div className="space-y-4">
          {/* Metrics Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="bg-gray-800 rounded-lg p-4">
              <h3 className="text-sm text-gray-400 mb-2">Total Requests</h3>
              <p className="text-2xl font-bold">{metrics?.metrics.requests_total || 0}</p>
              <div className="mt-2 flex gap-4 text-sm">
                <span className="text-green-400">
                  {metrics?.metrics.requests_success || 0} success
                </span>
                <span className="text-red-400">
                  {metrics?.metrics.requests_error || 0} errors
                </span>
              </div>
            </div>
            <div className="bg-gray-800 rounded-lg p-4">
              <h3 className="text-sm text-gray-400 mb-2">RAG Searches</h3>
              <p className="text-2xl font-bold">{metrics?.metrics.rag_searches_total || 0}</p>
              <p className="mt-2 text-sm text-green-400">
                {metrics?.metrics.rag_searches_hits || 0} hits
              </p>
            </div>
            <div className="bg-gray-800 rounded-lg p-4">
              <h3 className="text-sm text-gray-400 mb-2">Self-Healing</h3>
              <p className="text-2xl font-bold">
                {metrics?.metrics.errors_resolved || 0} / {metrics?.metrics.errors_detected || 0}
              </p>
              <p className="mt-2 text-sm text-gray-400">resolved / detected</p>
            </div>
          </div>

          {/* Prometheus Metrics */}
          <div className="bg-gray-800 rounded-lg p-4">
            <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
              <Code className="w-5 h-5" />
              Prometheus Metrics Endpoint
            </h3>
            <code className="block bg-gray-900 p-3 rounded text-sm text-gray-300 overflow-x-auto">
              GET {API_BASE}/metrics
            </code>
            <p className="mt-2 text-sm text-gray-400">
              Scrape this endpoint with Prometheus for monitoring
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
