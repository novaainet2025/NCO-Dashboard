/**
 * Chat Components Export Index
 * Phase 3: Mode Unification - Unified exports
 */

export { UnifiedChatInterface } from './UnifiedChatInterface';
export { ChatModeSelector } from './ChatModeSelector';
export type { ChatMode } from './ChatModeSelector';

// Phase 3: Unified Chat Components
export { UnifiedChatView } from './UnifiedChatView';

// New Unified Agent Chat (replaces all chat modes)
export { UnifiedAgentChat } from './UnifiedAgentChat';
export { UnifiedAISelector } from './shared/UnifiedAISelector';

// Mode Components
export { IndividualChat } from './modes/IndividualChat';
export { ParallelChat } from './modes/ParallelChat';
export { DiscussionChat } from './modes/DiscussionChat';
export { ConsensusChat } from './modes/ConsensusChat';
export { DelegationChat } from './modes/DelegationChat';
export { AgentChat } from './modes/AgentChat';
export { UnifiedAgentMode } from './modes/UnifiedAgentMode';

// Shared Components
export { MessageBubble } from './shared/MessageBubble';
export { AIAvatar } from './shared/AIAvatar';
export { ResponseGrid } from './shared/ResponseGrid';
export { VotingPanel } from './shared/VotingPanel';
export { default as StreamingCodeBlock } from './StreamingCodeBlock';

// Phase 5: Tool Call Visualization
export { ToolCallList, CompactToolStatus, ToolTimeline } from './shared/ToolCallViewer';

// Phase 6: Error Handling and Recovery
export { ChatErrorBoundary, ConnectionStatus, InlineError, useErrorRecovery } from './shared/ChatErrorBoundary';

// Phase 7: Performance Optimization
export { VirtualMessageList } from './shared/VirtualMessageList';

// Phase 2 Components
export { default as ChatHeader } from './ChatHeader';
export { default as ChatInputV2 } from './ChatInputV2';
export { default as AISelector } from './AISelector';

// Phase 4: Session Management
export { ChatSidebar } from './ChatSidebar';
export type { ChatSidebarProps } from './ChatSidebar';
