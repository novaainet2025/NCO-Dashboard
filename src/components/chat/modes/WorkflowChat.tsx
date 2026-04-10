/**
 * WorkflowChat - Stub Component
 *
 * This is a placeholder for backward compatibility.
 * The workflow functionality has been moved to n8n integration.
 */

import React from 'react';

export interface WorkflowChatProps {
  sessionId?: string;
}

export const WorkflowChat: React.FC<WorkflowChatProps> = () => {
  return (
    <div className="flex items-center justify-center h-full text-muted-foreground">
      <p>Workflow features are now available in n8n integration.</p>
    </div>
  );
};

export default WorkflowChat;
