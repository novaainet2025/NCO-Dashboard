/**
 * VotingPanel - Voting System for Consensus Mode
 * Performance optimized with React.memo and useCallback
 */

import React, { useState, useCallback, useMemo, memo } from 'react';
import { ThumbsUp, ThumbsDown, Award, Copy, Check } from 'lucide-react';
import { AIAvatar } from './AIAvatar';
import type { AIInfo } from '@/types/chat';

interface Vote {
  aiId: string;
  vote: 'approve' | 'reject';
  reason?: string;
}

interface Proposal {
  id: string;
  content: string;
  proposedBy: string;
  votes: Vote[];
}

interface VotingPanelProps {
  proposals: Proposal[];
  participants: (AIInfo | string)[];
  onVote?: (proposalId: string, aiId: string, vote: 'approve' | 'reject') => void;
  threshold?: number; // Approval threshold (0-1)
}

const VotingPanelComponent: React.FC<VotingPanelProps> = ({
  proposals,
  participants,
  onVote,
  threshold = 0.6
}) => {
  const [selectedProposal, setSelectedProposal] = useState<string | null>(
    proposals.length > 0 ? proposals[0].id : null
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Memoized callbacks
  const handleCopy = useCallback(async (proposalId: string, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedId(proposalId);
      setTimeout(() => setCopiedId(null), 2000);
    } catch (error) {
      // [REMOVED] console.error('Failed to copy:', error);
    }
  }, []);

  const handleProposalSelect = useCallback((proposalId: string) => {
    setSelectedProposal(proposalId);
  }, []);

  // Memoized helper functions
  const calculateVotePercentage = useCallback((proposal: Proposal) => {
    const approvals = proposal.votes.filter(v => v.vote === 'approve').length;
    return (approvals / participants.length) * 100;
  }, [participants.length]);

  const isApproved = useCallback((proposal: Proposal) => {
    return calculateVotePercentage(proposal) >= threshold * 100;
  }, [calculateVotePercentage, threshold]);

  const getVoteStatus = useCallback((proposal: Proposal, aiId: string) => {
    return proposal.votes.find(v => v.aiId === aiId);
  }, []);

  // Memoized selected proposal data
  const selectedProposalData = useMemo(() => {
    return proposals.find(p => p.id === selectedProposal);
  }, [proposals, selectedProposal]);

  return (
    <div className="space-y-4">
      {/* Proposals List */}
      <div className="flex gap-2 overflow-x-auto pb-2">
        {proposals.map((proposal, index) => (
          <button
            key={proposal.id}
            onClick={() => handleProposalSelect(proposal.id)}
            className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
              selectedProposal === proposal.id
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted hover:bg-muted/80'
            }`}
          >
            Proposal {index + 1}
            {isApproved(proposal) && (
              <Award className="inline-block ml-1 h-3 w-3" />
            )}
          </button>
        ))}
      </div>

      {/* Selected Proposal Details */}
      {selectedProposalData && (
        <div className="border rounded-lg p-4 bg-card">
          {(() => {
            const proposal = selectedProposalData;
            const approvalRate = calculateVotePercentage(proposal);
            const approved = isApproved(proposal);

            return (
              <>
                {/* Header */}
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm text-muted-foreground">
                    Proposed by: {proposal.proposedBy}
                  </span>
                  {approved && (
                    <div className="flex items-center gap-1 text-green-600">
                      <Award className="h-4 w-4" />
                      <span className="text-sm font-medium">Approved</span>
                    </div>
                  )}
                </div>

                {/* Content */}
                <div className="mb-4 p-3 bg-muted/50 rounded-lg">
                  <p className="text-sm whitespace-pre-wrap">{proposal.content}</p>
                  {/* Copy button */}
                  <div className="flex items-center gap-2 mt-2 pt-2 border-t border-border/50">
                    <button
                      onClick={() => handleCopy(proposal.id, proposal.content)}
                      className="p-1.5 hover:bg-muted rounded transition-colors flex items-center gap-1 text-xs"
                      title="Copy proposal"
                    >
                      {copiedId === proposal.id ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-green-500" />
                          <span className="text-green-500">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5 text-muted-foreground" />
                          <span className="text-muted-foreground">Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="mb-4">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs text-muted-foreground">Approval Rate</span>
                    <span className="text-xs font-medium">{approvalRate.toFixed(0)}%</span>
                  </div>
                  <div className="h-2 bg-muted rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        approved ? 'bg-green-500' : 'bg-blue-500'
                      }`}
                      style={{ width: `${approvalRate}%` }}
                    />
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground text-center">
                    Threshold: {(threshold * 100).toFixed(0)}%
                  </div>
                </div>

                {/* Votes */}
                <div className="space-y-2">
                  <h4 className="text-sm font-medium">Votes ({proposal.votes.length}/{participants.length})</h4>
                  <div className="grid grid-cols-1 gap-2">
                    {participants.map((participant) => {
                      const aiId = typeof participant === 'string' ? participant : participant.id;
                      const voteStatus = getVoteStatus(proposal, aiId);

                      return (
                        <div
                          key={aiId}
                          className="flex items-center justify-between p-2 bg-muted/30 rounded-lg"
                        >
                          <div className="flex items-center gap-2">
                            <AIAvatar ai={participant} size="sm" />
                            <span className="text-sm">
                              {typeof participant === 'string' ? participant : participant.name}
                            </span>
                          </div>

                          {voteStatus ? (
                            <div className={`flex items-center gap-1 ${
                              voteStatus.vote === 'approve' ? 'text-green-600' : 'text-red-600'
                            }`}>
                              {voteStatus.vote === 'approve' ? (
                                <ThumbsUp className="h-4 w-4" />
                              ) : (
                                <ThumbsDown className="h-4 w-4" />
                              )}
                              <span className="text-xs capitalize">{voteStatus.vote}</span>
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground">Pending...</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            );
          })()}
        </div>
      )}
    </div>
  );
};

// React.memo to prevent unnecessary re-renders
export const VotingPanel = memo(VotingPanelComponent);
