import React from 'react';
import type { IssueStats } from '../../types/issue';

interface IssueStatsCardProps {
  stats: IssueStats;
}

export const IssueStatsCard: React.FC<IssueStatsCardProps> = ({ stats }) => {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
      <div className="p-4 bg-blue-900/30 border border-blue-700 rounded">
        <div className="text-2xl font-bold text-blue-200">{stats.by_status.open}</div>
        <div className="text-sm text-blue-300">열림</div>
      </div>
      <div className="p-4 bg-purple-900/30 border border-purple-700 rounded">
        <div className="text-2xl font-bold text-purple-200">{stats.by_status.investigating}</div>
        <div className="text-sm text-purple-300">조사 중</div>
      </div>
      <div className="p-4 bg-green-900/30 border border-green-700 rounded">
        <div className="text-2xl font-bold text-green-200">{stats.by_status.resolved}</div>
        <div className="text-sm text-green-300">해결됨</div>
      </div>
      <div className="p-4 bg-orange-900/30 border border-orange-700 rounded">
        <div className="text-2xl font-bold text-orange-200">{stats.by_severity.high + stats.by_severity.critical}</div>
        <div className="text-sm text-orange-300">높음/치명적</div>
      </div>
    </div>
  );
};
