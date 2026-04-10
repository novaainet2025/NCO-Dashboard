// Tool Usage Statistics Types

import { List } from 'lucide-react';

export type ToolType = 'mcp' | 'skill' | 'plugin';

export interface AIUsage {
  [aiName: string]: number;
}

export interface TopUser {
  ai: string;
  count: number;
}

export interface FavoriteTool {
  type: ToolType;
  name: string;
  uses: number;
}

export interface ToolUsageStats {
  tool_type: ToolType;
  tool_name: string;
  total_uses: number;
  ai_usage: AIUsage;
  top_user: TopUser | null;
  workspaces: string[];  // 🆕 List of workspaces where this tool was used
}

export interface ToolUsageResponse {
  tools: ToolUsageStats[];
  total: number;
}

export interface ToolHistoryEntry {
  tool_type: ToolType;
  tool_name: string;
  ai_name: string;
  workspace_id: string;
  timestamp: string;
}

export interface ToolHistoryResponse {
  tool_type: ToolType;
  tool_name: string;
  history: ToolHistoryEntry[];
  total: number;
}

export interface AILeaderboardEntry {
  ai_name: string;
  total_tool_uses: number;
  mcp_uses: number;
  skill_uses: number;
  plugin_uses: number;
  favorite_tool: FavoriteTool | null;
}

export interface AILeaderboardResponse {
  leaderboard: AILeaderboardEntry[];
}
