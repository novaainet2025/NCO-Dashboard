import { useEffect, useState } from 'react';
import type {
  ToolUsageStats,
  AILeaderboardEntry,
  ToolHistoryEntry,
} from '../types/tool-usage';
import {
  Activity,
  TrendingUp,
  Clock,
  Award,
  Search,
} from 'lucide-react';

// Use current host instead of hardcoded localhost to support WSL/remote access
const API_BASE = window.location.origin;

export default function ToolUsagePage() {
  const [tools, setTools] = useState<ToolUsageStats[]>([]);
  const [leaderboard, setLeaderboard] = useState<AILeaderboardEntry[]>([]);
  const [selectedTool, setSelectedTool] = useState<ToolUsageStats | null>(null);
  const [toolHistory, setToolHistory] = useState<ToolHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState<'all' | 'mcp' | 'skill'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Fetch all data
  useEffect(() => {
    fetchData(true); // Show loading on initial load
    // 🔥 자동 새로고침 비활성화 - 데이터 유지를 위해 수동 새로고침 사용
    // const interval = setInterval(() => fetchData(false), 5000);
    // return () => clearInterval(interval);
  }, []);

  const fetchData = async (showLoading = false) => {
    try {
      // Only show loading spinner on initial load, not on refresh
      if (showLoading) {
        setLoading(true);
      }

      console.log('[ToolUsage] Fetching data from API...');

      // Fetch tool usage stats
      const toolsRes = await fetch(`${API_BASE}/api/tools/usage`);
      const toolsData = await toolsRes.json();
      console.log('[ToolUsage] API Response:', { total: toolsData.total, toolCount: toolsData.tools?.length });
      setTools(toolsData.tools || []);

      // Fetch leaderboard
      const leaderboardRes = await fetch(`${API_BASE}/api/tools/leaderboard`);
      const leaderboardData = await leaderboardRes.json();
      console.log('[ToolUsage] Leaderboard:', { count: leaderboardData.leaderboard?.length });
      setLeaderboard(leaderboardData.leaderboard || []);

      if (showLoading) {
        setLoading(false);
      }
      console.log('[ToolUsage] State updated successfully');
    } catch (error) {
      console.error('[ToolUsage] Failed to fetch tool usage data:', error);
      if (showLoading) {
        setLoading(false);
      }
    }
  };

  const fetchToolHistory = async (tool: ToolUsageStats) => {
    try {
      const res = await fetch(
        `${API_BASE}/api/tools/history/${tool.tool_type}/${tool.tool_name}?limit=20`
      );
      const data = await res.json();
      setToolHistory(data.history || []);
      setSelectedTool(tool);
    } catch (error) {
      console.error('Failed to fetch tool history:', error);
    }
  };

  // Filter tools
  const filteredTools = tools.filter((tool) => {
    const matchesType = filterType === 'all' || tool.tool_type === filterType;
    const matchesSearch =
      searchQuery === '' ||
      tool.tool_name.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesType && matchesSearch;
  });

  // Calculate overview stats
  const totalMCPs = tools
    .filter((t) => t.tool_type === 'mcp')
    .reduce((sum, t) => sum + t.total_uses, 0);
  const totalSkills = tools
    .filter((t) => t.tool_type === 'skill')
    .reduce((sum, t) => sum + t.total_uses, 0);
  const totalUses = tools.reduce((sum, t) => sum + t.total_uses, 0);
  const mostActiveAI = leaderboard[0];

  console.log('[ToolUsage] Render stats:', {
    toolsCount: tools.length,
    totalMCPs,
    totalSkills,
    totalUses,
    leaderboardCount: leaderboard.length
  });

  if (loading && tools.length === 0) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
          <p className="mt-4 text-muted-foreground">Loading tool usage data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Tool Usage Statistics</h1>
          <p className="text-muted-foreground mt-1">
            MCP/Skill 사용 통계 및 AI 활동 분석
          </p>
        </div>
        <button
          onClick={() => fetchData(false)}
          className="px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90"
        >
          🔄 Refresh
        </button>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-card border rounded-lg p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Total MCPs Used</p>
              <p className="text-2xl font-bold mt-1">{totalMCPs}</p>
            </div>
            <Activity className="h-8 w-8 text-blue-500" />
          </div>
        </div>

        <div className="bg-card border rounded-lg p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Total Skills Used</p>
              <p className="text-2xl font-bold mt-1">{totalSkills}</p>
            </div>
            <TrendingUp className="h-8 w-8 text-green-500" />
          </div>
        </div>

        <div className="bg-card border rounded-lg p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Total Uses</p>
              <p className="text-2xl font-bold mt-1">{totalUses}</p>
            </div>
            <Clock className="h-8 w-8 text-orange-500" />
          </div>
        </div>

        <div className="bg-card border rounded-lg p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Most Active AI</p>
              <p className="text-2xl font-bold mt-1 capitalize">
                {mostActiveAI?.ai_name || 'N/A'}
              </p>
              <p className="text-xs text-muted-foreground">
                {mostActiveAI?.total_tool_uses || 0} uses
              </p>
            </div>
            <Award className="h-8 w-8 text-yellow-500" />
          </div>
        </div>
      </div>

      {/* AI Leaderboard */}
      <div className="bg-card border rounded-lg p-6">
        <h2 className="text-xl font-semibold mb-4">🏆 AI Leaderboard</h2>
        <div className="space-y-3">
          {leaderboard.map((ai, index) => (
            <div
              key={ai.ai_name}
              className="flex items-center justify-between p-4 bg-muted/50 rounded-lg"
            >
              <div className="flex items-center gap-4">
                <div className="text-2xl font-bold text-muted-foreground w-8">
                  #{index + 1}
                </div>
                <div>
                  <p className="font-semibold capitalize">{ai.ai_name}</p>
                  <p className="text-sm text-muted-foreground">
                    {ai.total_tool_uses} total uses • {ai.mcp_uses} MCPs •{' '}
                    {ai.skill_uses} Skills
                  </p>
                </div>
              </div>
              {ai.favorite_tool && (
                <div className="text-right">
                  <p className="text-sm text-muted-foreground">Favorite Tool</p>
                  <p className="font-medium">
                    {ai.favorite_tool.name}{' '}
                    <span className="text-xs text-muted-foreground">
                      ({ai.favorite_tool.uses} uses)
                    </span>
                  </p>
                </div>
              )}
            </div>
          ))}
          {leaderboard.length === 0 && (
            <p className="text-center text-muted-foreground py-8">
              No AI activity data available yet
            </p>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search tools..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border rounded-md bg-background"
          />
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setFilterType('all')}
            className={`px-4 py-2 rounded-md ${
              filterType === 'all'
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted hover:bg-muted/80'
            }`}
          >
            All
          </button>
          <button
            onClick={() => setFilterType('mcp')}
            className={`px-4 py-2 rounded-md ${
              filterType === 'mcp'
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted hover:bg-muted/80'
            }`}
          >
            MCPs
          </button>
          <button
            onClick={() => setFilterType('skill')}
            className={`px-4 py-2 rounded-md ${
              filterType === 'skill'
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted hover:bg-muted/80'
            }`}
          >
            Skills
          </button>
        </div>
      </div>

      {/* Tool Usage Table */}
      <div className="bg-card border rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-muted">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider">
                  Tool Name
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider">
                  Type
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider">
                  Total Uses
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider">
                  Workspaces
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider">
                  Top User
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider">
                  AI Usage
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredTools.map((tool) => (
                <tr
                  key={`${tool.tool_type}-${tool.tool_name}`}
                  className="hover:bg-muted/50"
                >
                  <td className="px-6 py-4">
                    <span className="font-medium">{tool.tool_name}</span>
                  </td>
                  <td className="px-6 py-4">
                    <span
                      className={`px-2 py-1 rounded text-xs font-medium ${
                        tool.tool_type === 'mcp'
                          ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300'
                          : 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300'
                      }`}
                    >
                      {tool.tool_type.toUpperCase()}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <span className="font-semibold">{tool.total_uses}</span>
                  </td>
                  <td className="px-6 py-4">
                    {tool.workspaces && tool.workspaces.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {tool.workspaces.map((workspace) => (
                          <span
                            key={workspace}
                            className="px-2 py-1 bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300 rounded text-xs font-medium"
                          >
                            {workspace}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-muted-foreground text-xs">N/A</span>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    {tool.top_user && (
                      <div>
                        <p className="font-medium capitalize">{tool.top_user.ai}</p>
                        <p className="text-xs text-muted-foreground">
                          {tool.top_user.count} uses
                        </p>
                      </div>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex gap-2">
                      {Object.entries(tool.ai_usage).map(([ai, count]) => (
                        <span
                          key={ai}
                          className="px-2 py-1 bg-muted rounded text-xs"
                        >
                          {ai}: {count}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <button
                      onClick={() => fetchToolHistory(tool)}
                      className="text-primary hover:underline text-sm"
                    >
                      View History
                    </button>
                  </td>
                </tr>
              ))}
              {filteredTools.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-6 py-8 text-center text-muted-foreground">
                    No tools found matching your filters
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Tool History Modal */}
      {selectedTool && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
          onClick={() => setSelectedTool(null)}
        >
          <div
            className="bg-card border rounded-lg p-6 max-w-2xl w-full max-h-[80vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-semibold">
                {selectedTool.tool_name} Usage History
              </h3>
              <button
                onClick={() => setSelectedTool(null)}
                className="text-muted-foreground hover:text-foreground"
              >
                ✕
              </button>
            </div>

            <div className="space-y-2">
              {toolHistory.map((entry, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between p-3 bg-muted/50 rounded"
                >
                  <div>
                    <p className="font-medium capitalize">{entry.ai_name}</p>
                    <p className="text-sm text-muted-foreground">
                      Workspace: {entry.workspace_id}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-muted-foreground">
                      {new Date(entry.timestamp).toLocaleString()}
                    </p>
                  </div>
                </div>
              ))}
              {toolHistory.length === 0 && (
                <p className="text-center text-muted-foreground py-8">
                  No history available
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
