import React, { useState } from 'react';
import { FolderOpen, ChevronRight } from 'lucide-react';
import TaskListModal from './TaskListModal';

interface GroupRowProps {
  workspaceId: string;
  groupName: string;
  aiData: { [ai: string]: number };
  aiList: string[];
}

const GroupRow: React.FC<GroupRowProps> = ({ workspaceId, groupName, aiData, aiList }) => {
  const [showTaskList, setShowTaskList] = useState(false);
  const [selectedAI, setSelectedAI] = useState<string | null>(null);

  const totalTasks = Object.values(aiData).reduce((sum, count) => sum + count, 0);

  const handleCellClick = (ai: string, count: number) => {
    if (count > 0) {
      setSelectedAI(ai);
      setShowTaskList(true);
    }
  };

  return (
    <>
      <tr className="bg-gray-50 dark:bg-background/50 hover:bg-gray-100 dark:hover:bg-card/50">
        <td className="px-4 py-2 pl-12">
          <div className="flex items-center gap-2 text-sm">
            <FolderOpen className="w-4 h-4 text-gray-400" />
            <span className="text-gray-700 dark:text-gray-300">{groupName}</span>
          </div>
        </td>

        {/* AI Counts */}
        {aiList.map((ai) => {
          const count = aiData[ai] || 0;

          return (
            <td key={ai} className="px-3 py-2 text-center">
              <button
                onClick={() => handleCellClick(ai, count)}
                disabled={count === 0}
                className={`inline-flex items-center justify-center w-10 h-6 rounded text-xs font-medium transition-colors ${
                  count > 0
                    ? 'hover:ring-2 hover:ring-blue-400 cursor-pointer ' + getTaskCountColor(count)
                    : 'bg-gray-50 dark:bg-card text-gray-300 dark:text-gray-600 cursor-default'
                }`}
                title={
                  count > 0 ? `Click to view ${count} tasks in ${groupName} for ${ai}` : 'No tasks'
                }
              >
                {count || '-'}
              </button>
            </td>
          );
        })}

        {/* Total */}
        <td className="px-4 py-2 text-center">
          <button
            onClick={() => {
              setSelectedAI(null);
              setShowTaskList(true);
            }}
            className="text-sm font-semibold text-blue-600 dark:text-blue-400 hover:underline"
            title={`View all ${totalTasks} tasks in ${groupName}`}
          >
            {totalTasks}
            <ChevronRight className="w-3 h-3 inline ml-1" />
          </button>
        </td>
      </tr>

      {/* Task List Modal */}
      {showTaskList && (
        <TaskListModal
          workspaceId={workspaceId}
          groupName={groupName}
          aiFilter={selectedAI}
          onClose={() => {
            setShowTaskList(false);
            setSelectedAI(null);
          }}
        />
      )}
    </>
  );
};

// Helper function to get color based on task count
function getTaskCountColor(count: number): string {
  if (count === 0) return 'bg-gray-50 dark:bg-card text-gray-300';
  if (count <= 3) return 'bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300';
  if (count <= 9) return 'bg-blue-300 dark:bg-blue-700 text-blue-900 dark:text-blue-100';
  return 'bg-blue-500 dark:bg-blue-500 text-white';
}

export default GroupRow;
