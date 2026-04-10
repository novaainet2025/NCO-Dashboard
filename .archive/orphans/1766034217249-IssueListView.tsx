import React from 'react';
import type { Issue } from '../../types/issue';
import { formatDistanceToNow } from 'date-fns';

interface IssueListViewProps {
  issues: Issue[];
  onIssueClick: (issue: Issue) => void;
}

const severityColors = {
  low: 'bg-green-900/50 text-green-200 border border-green-700',
  medium: 'bg-yellow-900/50 text-yellow-200 border border-yellow-700',
  high: 'bg-orange-900/50 text-orange-200 border border-orange-700',
  critical: 'bg-red-900/50 text-red-200 border border-red-700'
};

const statusColors = {
  open: 'bg-blue-900/50 text-blue-200 border border-blue-700',
  investigating: 'bg-purple-900/50 text-purple-200 border border-purple-700',
  resolved: 'bg-green-900/50 text-green-200 border border-green-700',
  wontfix: 'bg-gray-700 text-gray-300 border border-gray-600'
};

export const IssueListView: React.FC<IssueListViewProps> = ({
  issues,
  onIssueClick
}) => {
  return (
    <div className="space-y-2">
      {issues.map(issue => (
        <div
          key={issue.issue_id}
          onClick={() => onIssueClick(issue)}
          className="p-4 bg-gray-800 border border-gray-700 rounded hover:bg-gray-750 cursor-pointer transition-colors"
        >
          <div className="flex justify-between items-start mb-2">
            <h3 className="text-lg font-semibold flex-1 text-gray-100">{issue.title}</h3>
            <div className="flex gap-2">
              <span className={`px-2 py-1 rounded text-xs font-medium ${severityColors[issue.severity]}`}>
                {issue.severity}
              </span>
              <span className={`px-2 py-1 rounded text-xs font-medium ${statusColors[issue.status]}`}>
                {issue.status}
              </span>
            </div>
          </div>
          <p className="text-sm text-gray-300 mb-2 line-clamp-2">{issue.description}</p>
          <div className="flex justify-between items-center text-xs text-gray-400">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 bg-purple-900/50 text-purple-200 border border-purple-700 rounded text-xs font-medium">
                {issue.workspace_id || 'default'}
              </span>
              <span className="font-medium text-gray-300">{issue.category}</span>
              {issue.affected_components && (
                <span className="ml-2">• {issue.affected_components.split(',').slice(0, 2).join(', ')}</span>
              )}
            </div>
            <div>
              Created {formatDistanceToNow(new Date(issue.created_at), { addSuffix: true })}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};
