import React from 'react';
import { IssueLogPanel } from '@/components/issues/IssueLogPanel';

export const IssuesTab: React.FC = () => {
  // Use the enhanced IssueLogPanel with v2 features (root_cause, resolution_steps, etc.)
  return <IssueLogPanel />;
};
