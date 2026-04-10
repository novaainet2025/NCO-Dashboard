import React, { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import GroupRow from './GroupRow';
import { AI_PROVIDERS } from '@/lib/nco-core';

interface MatrixData {
  [workspace: string]: {
    [group: string]: {
      [ai: string]: number;
    };
  };
}

interface WorkspaceInfo {
  id: string;
  name: string;
  groupCount: number;
}

interface MatrixGridProps {
  matrixData: MatrixData;
  workspaces: WorkspaceInfo[];
  selectedWorkspace: string | null;
  onWorkspaceSelect: (workspaceId: string | null) => void;
}

const AI_LIST = AI_PROVIDERS.filter(p => p !== 'gemini-api');

const AI_COLORS: { [key: string]: string } = {
  gemini: 'text-purple-600 dark:text-purple-400',
  codex: 'text-blue-600 dark:text-blue-400',
  ollama: 'text-green-600 dark:text-green-400',
  'cursor-agent': 'text-orange-600 dark:text-orange-400',
  aider: 'text-teal-600 dark:text-teal-400',
  'claude-code': 'text-red-600 dark:text-red-400',
  copilot: 'text-pink-600 dark:text-pink-400',
};

const MatrixGrid: React.FC<MatrixGridProps> = ({
  matrixData,
  workspaces,
  selectedWorkspace,
  onWorkspaceSelect,
}) => {
  const [expandedWorkspaces, setExpandedWorkspaces] = useState<Set<string>>(new Set());

  const toggleWorkspace = (workspaceId: string) => {
    const newExpanded = new Set(expandedWorkspaces);
    if (newExpanded.has(workspaceId)) {
      newExpanded.delete(workspaceId);
    } else {
      newExpanded.add(workspaceId);
    }
    setExpandedWorkspaces(newExpanded);
  };

  const getWorkspaceTotalTasks = (workspaceId: string): number => {
    const groups = matrixData[workspaceId];
    if (!groups) return 0;

    let total = 0;
    Object.values(groups).forEach((aiData) => {
      Object.values(aiData).forEach((count) => {
        total += count;
      });
    });

    return total;
  };

  const getWorkspaceAICounts = (workspaceId: string): { [ai: string]: number } => {
    const groups = matrixData[workspaceId];
    if (!groups) return {};

    const aiCounts: { [ai: string]: number } = {};

    Object.values(groups).forEach((aiData) => {
      Object.entries(aiData).forEach(([ai, count]) => {
        aiCounts[ai] = (aiCounts[ai] || 0) + count;
      });
    });

    return aiCounts;
  };

  return (
    <div className="bg-card rounded-lg border dark:border-border overflow-hidden">
      {/* Table Header */}
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-gray-50 dark:bg-card border-b dark:border-border">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider min-w-[200px]">
                Workspace / Group
              </th>
              {AI_LIST.map((ai) => (
                <th
                  key={ai}
                  className={`px-3 py-3 text-center text-xs font-medium uppercase tracking-wider min-w-[80px] ${AI_COLORS[ai]}`}
                >
                  {ai}
                </th>
              ))}
              <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider min-w-[80px]">
                Total
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
            {Object.keys(matrixData).length === 0 && (
              <tr>
                <td colSpan={AI_LIST.length + 2} className="px-4 py-8 text-center text-gray-500">
                  No data available
                </td>
              </tr>
            )}

            {Object.entries(matrixData).map(([workspaceId, groups]) => {
              const isExpanded = expandedWorkspaces.has(workspaceId);
              const totalTasks = getWorkspaceTotalTasks(workspaceId);
              const aiCounts = getWorkspaceAICounts(workspaceId);
              const workspaceInfo = workspaces.find((ws) => ws.id === workspaceId);

              return (
                <React.Fragment key={workspaceId}>
                  {/* Workspace Row (Summary) */}
                  <tr
                    className={`cursor-pointer hover:bg-gray-50 dark:hover:bg-card ${
                      selectedWorkspace === workspaceId ? 'bg-blue-50 dark:bg-blue-900' : ''
                    }`}
                    onClick={() => {
                      toggleWorkspace(workspaceId);
                      onWorkspaceSelect(workspaceId);
                    }}
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        {isExpanded ? (
                          <ChevronDown className="w-4 h-4 text-gray-500" />
                        ) : (
                          <ChevronRight className="w-4 h-4 text-gray-500" />
                        )}
                        <div>
                          <div className="font-semibold text-gray-900 dark:text-foreground">
                            {workspaceInfo?.name || workspaceId}
                          </div>
                          <div className="text-xs text-gray-500">
                            {Object.keys(groups).length} groups
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Workspace AI Counts */}
                    {AI_LIST.map((ai) => (
                      <td key={ai} className="px-3 py-3 text-center">
                        <div
                          className={`inline-flex items-center justify-center w-12 h-8 rounded text-sm font-semibold ${
                            aiCounts[ai] > 0
                              ? getTaskCountColor(aiCounts[ai])
                              : 'bg-gray-100 dark:bg-card text-gray-400'
                          }`}
                        >
                          {aiCounts[ai] || 0}
                        </div>
                      </td>
                    ))}

                    {/* Total */}
                    <td className="px-4 py-3 text-center font-bold text-gray-900 dark:text-foreground">
                      {totalTasks}
                    </td>
                  </tr>

                  {/* Group Rows (Expanded) */}
                  {isExpanded &&
                    Object.entries(groups).map(([groupName, aiData]) => (
                      <GroupRow
                        key={`${workspaceId}-${groupName}`}
                        workspaceId={workspaceId}
                        groupName={groupName}
                        aiData={aiData}
                        aiList={AI_LIST}
                      />
                    ))}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// Helper function to get color based on task count
function getTaskCountColor(count: number): string {
  if (count === 0) return 'bg-gray-100 dark:bg-card text-gray-400';
  if (count <= 3) return 'bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300';
  if (count <= 9) return 'bg-blue-300 dark:bg-blue-700 text-blue-900 dark:text-blue-100';
  return 'bg-blue-500 dark:bg-blue-500 text-white';
}

export default MatrixGrid;
