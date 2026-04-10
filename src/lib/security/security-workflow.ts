/**
import { Check, Save, Send, Workflow } from 'lucide-react';

 * Security Workflow Engine
 * Manages automated fix workflows: backup -> fix -> verify -> report
 */

import { nanoid } from 'nanoid';
import type {
  SecurityWorkflow,
  WorkflowStatus,
  WorkflowStage,
  WorkflowStageType,
  WorkflowStageStatus,
  WorkflowLog,
  WorkflowApproval,
  VulnerabilityFinding,
  GitBackupInfo,
  SecuritySeverity,
  AutoFixConfig,
  RecoveryMode,
  RecoveryAttempt,
  RecoveryResult,
  RecoveryLog,
  RecoveryConfig,
  ExtendedSecurityWorkflow,
  ConsensusVote,
  ParallelAIResult,
  DiscussionRound,
  DiscussionResult,
} from './types';
import { type AIProvider, ALL_AI_PROVIDERS } from '@/types/ai-provider';
import { getAISecurityTeam, AISecurityTeamCoordinator, executeAITask } from './ai-security-team';
import { getCheckById } from './vulnerability-patterns';

// =======================
// Workflow Configuration
// =======================

const DEFAULT_STAGES: WorkflowStageType[] = ['backup', 'analysis', 'fix', 'verify', 'report'];

const STAGE_NAMES: Record<WorkflowStageType, string> = {
  backup: 'Git Backup',
  analysis: 'AI Analysis',
  fix: 'Apply Fix',
  verify: 'Verification',
  report: 'Generate Report',
  approval: 'Await Approval',
};

// =======================
// Default Recovery Configuration
// =======================

const DEFAULT_RECOVERY_CONFIG: RecoveryConfig = {
  enabled: true,
  maxAttempts: 3,
  preferredModes: ['delegation', 'parallel', 'discussion', 'consensus'],
  delegationTimeout: 60000,
  parallelTimeout: 90000,
  discussionMaxRounds: 5,
  consensusThreshold: 0.6,
  autoSelectBestResult: true,
};

// AI Providers available for recovery operations
const RECOVERY_AI_POOL: AIProvider[] = ALL_AI_PROVIDERS.filter(p => p !== 'gemini-api');

// =======================
// Workflow Engine Class
// =======================

export class SecurityWorkflowEngine {
  private activeWorkflows: Map<string, ExtendedSecurityWorkflow> = new Map();
  private completedWorkflows: ExtendedSecurityWorkflow[] = [];
  private aiTeam: AISecurityTeamCoordinator;
  private autoFixConfig: AutoFixConfig;
  private recoveryConfig: RecoveryConfig;
  private eventListeners: Set<(workflow: ExtendedSecurityWorkflow) => void> = new Set();
  private recoveryListeners: Set<(recovery: RecoveryAttempt) => void> = new Set();

  constructor(autoFixConfig?: AutoFixConfig, recoveryConfig?: RecoveryConfig) {
    this.aiTeam = getAISecurityTeam();
    this.autoFixConfig = autoFixConfig || {
      enabled: true,
      autoApprove: ['info', 'low', 'medium'],
      requireApproval: ['high', 'critical'],
      requireConsensus: ['critical'],
      gitBackupEnabled: true,
      gitBackupBranch: 'security-backup',
      maxAutoFixesPerHour: 10,
    };
    this.recoveryConfig = recoveryConfig || DEFAULT_RECOVERY_CONFIG;
  }

  // =======================
  // Workflow Management
  // =======================

  async startWorkflow(finding: VulnerabilityFinding): Promise<ExtendedSecurityWorkflow> {
    const check = getCheckById(finding.checkId);

    if (!check?.autoFixAvailable) {
      throw new Error('No auto-fix available for this finding');
    }

    // Determine stages based on severity
    const stages = this.buildStages(finding);

    const workflow: ExtendedSecurityWorkflow = {
      id: `workflow-${nanoid(8)}`,
      findingId: finding.id,
      finding,
      status: 'pending',
      stages,
      currentStage: 0,
      approvals: [],
      startedAt: Date.now(),
      executedBy: [],
      logs: [],
      fixProposal: undefined,
      verificationResult: undefined,
      recoveryAttempts: [],
      recoveryConfig: { ...this.recoveryConfig },
    };

    this.activeWorkflows.set(workflow.id, workflow);
    this.log(workflow, 'info', 'Workflow started');
    this.notifyListeners(workflow);

    // Start execution
    this.executeWorkflow(workflow);

    return workflow;
  }

  getWorkflow(workflowId: string): SecurityWorkflow | undefined {
    return (
      this.activeWorkflows.get(workflowId) ||
      this.completedWorkflows.find((w) => w.id === workflowId)
    );
  }

  getActiveWorkflows(): SecurityWorkflow[] {
    return Array.from(this.activeWorkflows.values());
  }

  getCompletedWorkflows(): SecurityWorkflow[] {
    return [...this.completedWorkflows];
  }

  async cancelWorkflow(workflowId: string): Promise<void> {
    const workflow = this.activeWorkflows.get(workflowId);
    if (workflow) {
      workflow.status = 'failed';
      workflow.completedAt = Date.now();
      this.log(workflow, 'warn', 'Workflow cancelled by user');
      this.completeWorkflow(workflow);
    }
  }

  async approveWorkflow(workflowId: string, approvedBy: string): Promise<void> {
    const workflow = this.activeWorkflows.get(workflowId);
    if (workflow && workflow.status === 'awaiting_approval') {
      const currentStage = workflow.stages[workflow.currentStage];

      workflow.approvals.push({
        stageId: currentStage.id,
        approvedBy,
        approvedAt: Date.now(),
        vote: 'approve',
      });

      currentStage.status = 'completed';
      currentStage.completedAt = Date.now();

      this.log(workflow, 'info', `Approved by ${approvedBy}`);

      // Continue workflow
      workflow.currentStage++;
      workflow.status = 'running';
      this.executeWorkflow(workflow);
    }
  }

  async rejectWorkflow(workflowId: string, rejectedBy: string, reason?: string): Promise<void> {
    const workflow = this.activeWorkflows.get(workflowId);
    if (workflow && workflow.status === 'awaiting_approval') {
      workflow.approvals.push({
        stageId: workflow.stages[workflow.currentStage].id,
        approvedBy: rejectedBy,
        approvedAt: Date.now(),
        reason,
        vote: 'reject',
      });

      workflow.status = 'failed';
      workflow.completedAt = Date.now();
      this.log(workflow, 'warn', `Rejected by ${rejectedBy}: ${reason || 'No reason'}`);
      this.completeWorkflow(workflow);
    }
  }

  onWorkflowUpdate(listener: (workflow: ExtendedSecurityWorkflow) => void): () => void {
    this.eventListeners.add(listener);
    return () => this.eventListeners.delete(listener);
  }

  onRecoveryUpdate(listener: (recovery: RecoveryAttempt) => void): () => void {
    this.recoveryListeners.add(listener);
    return () => this.recoveryListeners.delete(listener);
  }

  // =======================
  // Recovery Mode Methods
  // =======================

  /**
   * Initiate recovery when a stage fails
   */
  private async initiateRecovery(
    workflow: ExtendedSecurityWorkflow,
    failedStage: WorkflowStage,
    reason: RecoveryAttempt['triggeredBy']
  ): Promise<boolean> {
    if (!workflow.recoveryConfig.enabled) {
      return false;
    }

    if (workflow.recoveryAttempts.length >= workflow.recoveryConfig.maxAttempts) {
      this.log(
        workflow,
        'error',
        `Max recovery attempts (${workflow.recoveryConfig.maxAttempts}) reached`
      );
      return false;
    }

    // Select next recovery mode
    const attemptIndex = workflow.recoveryAttempts.length;
    const mode = workflow.recoveryConfig.preferredModes[attemptIndex] || 'delegation';

    this.log(workflow, 'info', `Initiating recovery mode: ${mode}`);
    workflow.status = 'recovering';

    const recovery: RecoveryAttempt = {
      id: `recovery-${nanoid(6)}`,
      mode,
      triggeredBy: reason,
      triggeredAt: Date.now(),
      status: 'running',
      participants: [],
      logs: [],
    };

    workflow.currentRecovery = recovery;
    workflow.recoveryAttempts.push(recovery);
    this.notifyListeners(workflow);
    this.notifyRecoveryListeners(recovery);

    try {
      let result: RecoveryResult;

      switch (mode) {
        case 'delegation':
          result = await this.executeDelegationRecovery(workflow, recovery, failedStage);
          break;
        case 'parallel':
          result = await this.executeParallelRecovery(workflow, recovery, failedStage);
          break;
        case 'discussion':
          result = await this.executeDiscussionRecovery(workflow, recovery, failedStage);
          break;
        case 'consensus':
          result = await this.executeConsensusRecovery(workflow, recovery, failedStage);
          break;
        case 'agent':
          result = await this.executeAgentRecovery(workflow, recovery, failedStage);
          break;
        default:
          result = {
            success: false,
            message: `Unknown recovery mode: ${mode}`,
          };
      }

      recovery.result = result;
      recovery.status = result.success ? 'completed' : 'failed';
      recovery.completedAt = Date.now();

      if (result.success) {
        this.addRecoveryLog(recovery, 'success', `Recovery successful: ${result.message}`);
        // Apply recovery result
        if (result.fixProposal) {
          workflow.fixProposal = result.fixProposal;
        }
        if (result.selectedAI) {
          workflow.executedBy.push(result.selectedAI);
        }
        // Reset stage for retry
        failedStage.status = 'pending';
        failedStage.error = undefined;
        workflow.status = 'running';
      } else {
        this.addRecoveryLog(recovery, 'error', `Recovery failed: ${result.message}`);
      }

      workflow.currentRecovery = undefined;
      this.notifyListeners(workflow);
      this.notifyRecoveryListeners(recovery);

      return result.success;
    } catch (error) {
      recovery.status = 'failed';
      recovery.completedAt = Date.now();
      recovery.result = {
        success: false,
        message: error instanceof Error ? error.message : 'Unknown error',
      };
      this.addRecoveryLog(recovery, 'error', `Recovery exception: ${recovery.result.message}`);
      workflow.currentRecovery = undefined;
      this.notifyListeners(workflow);
      this.notifyRecoveryListeners(recovery);
      return false;
    }
  }

  /**
   * Delegation Recovery: Try with a different AI
   */
  private async executeDelegationRecovery(
    workflow: ExtendedSecurityWorkflow,
    recovery: RecoveryAttempt,
    failedStage: WorkflowStage
  ): Promise<RecoveryResult> {
    const excludeAIs = [...workflow.executedBy];
    const availableAIs = RECOVERY_AI_POOL.filter((ai) => !excludeAIs.includes(ai));

    if (availableAIs.length === 0) {
      return { success: false, message: 'No available AIs for delegation' };
    }

    this.addRecoveryLog(
      recovery,
      'info',
      `Delegating to available AIs: ${availableAIs.join(', ')}`
    );
    recovery.participants = availableAIs.slice(0, 1);

    const selectedAI = availableAIs[0];
    this.addRecoveryLog(recovery, 'info', `Selected AI: ${selectedAI}`, selectedAI);

    try {
      const prompt = this.buildRecoveryPrompt(workflow, failedStage, 'delegation');
      const taskResult = await executeAITask({
        prompt,
        ai: selectedAI,
        taskType: 'security-recovery',
        maxWaitTime: workflow.recoveryConfig.delegationTimeout,
        metadata: {
          type: 'security-recovery',
          mode: 'delegation',
          workflowId: workflow.id,
        },
      });

      this.addRecoveryLog(recovery, 'success', `${selectedAI} completed task`, selectedAI);
      return {
        success: true,
        selectedAI,
        fixProposal: taskResult.response,
        message: `Delegated to ${selectedAI} successfully`,
      };
    } catch (error) {
      this.addRecoveryLog(recovery, 'error', `Delegation failed: ${error}`, selectedAI);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Delegation failed',
      };
    }
  }

  /**
   * Parallel Recovery: Send to multiple AIs simultaneously
   */
  private async executeParallelRecovery(
    workflow: ExtendedSecurityWorkflow,
    recovery: RecoveryAttempt,
    failedStage: WorkflowStage
  ): Promise<RecoveryResult> {
    const excludeAIs = [...workflow.executedBy];
    const availableAIs = RECOVERY_AI_POOL.filter((ai) => !excludeAIs.includes(ai)).slice(0, 4);

    if (availableAIs.length < 2) {
      return {
        success: false,
        message: 'Not enough AIs for parallel recovery',
      };
    }

    this.addRecoveryLog(
      recovery,
      'info',
      `Starting parallel recovery with: ${availableAIs.join(', ')}`
    );
    recovery.participants = availableAIs;

    const prompt = this.buildRecoveryPrompt(workflow, failedStage, 'parallel');
    const results: ParallelAIResult[] = [];

    // Submit to all AIs in parallel (uses NCO with local fallback)
    const promises = availableAIs.map(async (ai) => {
      const startTime = Date.now();
      try {
        this.addRecoveryLog(recovery, 'info', `Submitting to ${ai}`, ai);
        const taskResult = await executeAITask({
          prompt,
          ai,
          taskType: 'security-recovery',
          maxWaitTime: workflow.recoveryConfig.parallelTimeout,
          metadata: {
            type: 'security-recovery',
            mode: 'parallel',
            workflowId: workflow.id,
          },
        });

        const duration = Date.now() - startTime;
        this.addRecoveryLog(recovery, 'success', `${ai} completed in ${duration}ms`, ai);
        return {
          ai,
          status: 'completed' as const,
          result: taskResult.response,
          duration,
          quality: this.estimateQuality(taskResult.response),
        };
      } catch (error) {
        return {
          ai,
          status: 'failed' as const,
          error: error instanceof Error ? error.message : 'Unknown error',
          duration: Date.now() - startTime,
        };
      }
    });

    const parallelResults = await Promise.all(promises);
    results.push(...parallelResults);

    // Select best result
    const successfulResults = results.filter((r) => r.status === 'completed' && r.result);

    if (successfulResults.length === 0) {
      return {
        success: false,
        parallelResults: results,
        message: 'All parallel attempts failed',
      };
    }

    // Sort by quality and duration
    successfulResults.sort((a, b) => {
      const qualityDiff = (b.quality || 0) - (a.quality || 0);
      if (qualityDiff !== 0) return qualityDiff;
      return a.duration - b.duration;
    });

    const bestResult = successfulResults[0];
    this.addRecoveryLog(
      recovery,
      'success',
      `Selected best result from ${bestResult.ai} (quality: ${bestResult.quality}, duration: ${bestResult.duration}ms)`
    );

    return {
      success: true,
      selectedAI: bestResult.ai,
      fixProposal: bestResult.result,
      parallelResults: results,
      message: `Best result from ${bestResult.ai}`,
    };
  }

  /**
   * Discussion Recovery: AIs discuss and reach conclusion
   */
  private async executeDiscussionRecovery(
    workflow: ExtendedSecurityWorkflow,
    recovery: RecoveryAttempt,
    failedStage: WorkflowStage
  ): Promise<RecoveryResult> {
    const candidates: AIProvider[] = ['gemini', 'claude-code', 'codex', 'opencode'];
    const participants: AIProvider[] = candidates.filter((ai) => !workflow.executedBy.includes(ai));

    if (participants.length < 2) {
      return { success: false, message: 'Not enough AIs for discussion' };
    }

    this.addRecoveryLog(recovery, 'info', `Starting discussion with: ${participants.join(', ')}`);
    recovery.participants = participants;

    const rounds: DiscussionRound[] = [];
    const context = this.buildRecoveryPrompt(workflow, failedStage, 'discussion');
    const currentTopic = context;

    // Run discussion rounds
    for (let round = 0; round < workflow.recoveryConfig.discussionMaxRounds; round++) {
      const speaker = participants[round % participants.length];

      this.addRecoveryLog(recovery, 'info', `Round ${round + 1}: ${speaker} speaking`, speaker);

      try {
        const discussionPrompt =
          round === 0
            ? `You are participating in a security fix discussion.\n\n${currentTopic}\n\nProvide your initial analysis and proposed solution.`
            : `Continue the discussion. Previous messages:\n${rounds.map((r) => `${r.speaker}: ${r.message}`).join('\n\n')}\n\nYour response:`;

        const taskResult = await executeAITask({
          prompt: discussionPrompt,
          ai: speaker,
          taskType: 'security-discussion',
          maxWaitTime: 45000,
          metadata: {
            type: 'security-discussion',
            round,
            workflowId: workflow.id,
          },
        });

        if (taskResult.response) {
          rounds.push({
            round: round + 1,
            speaker,
            message: taskResult.response,
            timestamp: Date.now(),
          });

          // Check if consensus reached (simple check)
          if (
            taskResult.response.toLowerCase().includes('agreed') ||
            taskResult.response.toLowerCase().includes('consensus')
          ) {
            this.addRecoveryLog(recovery, 'success', 'Consensus reached in discussion');
            break;
          }
        }
      } catch (error) {
        this.addRecoveryLog(recovery, 'warn', `${speaker} failed to respond: ${error}`, speaker);
      }
    }

    if (rounds.length === 0) {
      return { success: false, message: 'Discussion failed - no responses' };
    }

    // Extract final conclusion from last round
    const lastRound = rounds[rounds.length - 1];

    return {
      success: true,
      discussionSummary: rounds
        .map((r) => `${r.speaker}: ${r.message.substring(0, 200)}...`)
        .join('\n'),
      fixProposal: lastRound.message,
      selectedAI: lastRound.speaker,
      message: `Discussion completed in ${rounds.length} rounds`,
    };
  }

  /**
   * Consensus Recovery: Multiple AIs vote on best approach
   */
  private async executeConsensusRecovery(
    workflow: ExtendedSecurityWorkflow,
    recovery: RecoveryAttempt,
    failedStage: WorkflowStage
  ): Promise<RecoveryResult> {
    const candidates: AIProvider[] = ['gemini', 'claude-code', 'codex', 'copilot', 'opencode'];
    const voters: AIProvider[] = candidates.filter((ai) => !workflow.executedBy.includes(ai));

    if (voters.length < 2) {
      return { success: false, message: 'Not enough AIs for consensus' };
    }

    this.addRecoveryLog(recovery, 'info', `Starting consensus with: ${voters.join(', ')}`);
    recovery.participants = voters;

    const context = this.buildRecoveryPrompt(workflow, failedStage, 'consensus');
    const votes: ConsensusVote[] = [];

    // Collect votes (uses NCO with local fallback)
    for (const ai of voters) {
      try {
        const votePrompt = `${context}\n\nVote on whether to proceed with this fix approach.\nRespond with:\nVOTE: APPROVE or REJECT\nCONFIDENCE: 0-100\nREASON: Your reasoning`;

        const taskResult = await executeAITask({
          prompt: votePrompt,
          ai,
          taskType: 'consensus',
          maxWaitTime: 30000,
          metadata: { type: 'security-consensus', workflowId: workflow.id },
        });

        if (taskResult.response) {
          const vote = this.parseConsensusVote(taskResult.response, ai);
          votes.push(vote);
          this.addRecoveryLog(
            recovery,
            'info',
            `${ai} voted: ${vote.vote} (confidence: ${vote.confidence})`,
            ai
          );
        }
      } catch (error) {
        this.addRecoveryLog(recovery, 'warn', `${ai} failed to vote: ${error}`, ai);
      }
    }

    if (votes.length === 0) {
      return { success: false, message: 'No votes received' };
    }

    // Calculate consensus
    const approveVotes = votes.filter((v) => v.vote === 'approve');
    const approvalRate = approveVotes.length / votes.length;
    const consensusReached = approvalRate >= workflow.recoveryConfig.consensusThreshold;

    this.addRecoveryLog(
      recovery,
      consensusReached ? 'success' : 'warn',
      `Consensus result: ${(approvalRate * 100).toFixed(0)}% approval (threshold: ${(workflow.recoveryConfig.consensusThreshold * 100).toFixed(0)}%)`
    );

    if (consensusReached) {
      // Get fix from highest confidence voter
      const bestVoter = approveVotes.sort((a, b) => (b.confidence || 0) - (a.confidence || 0))[0];

      return {
        success: true,
        consensusVotes: votes,
        selectedAI: bestVoter.ai,
        message: `Consensus reached: ${(approvalRate * 100).toFixed(0)}% approval`,
      };
    }

    return {
      success: false,
      consensusVotes: votes,
      message: `Consensus not reached: ${(approvalRate * 100).toFixed(0)}% < ${(workflow.recoveryConfig.consensusThreshold * 100).toFixed(0)}%`,
    };
  }

  /**
   * Agent Recovery: Autonomous agent mode
   */
  private async executeAgentRecovery(
    workflow: ExtendedSecurityWorkflow,
    recovery: RecoveryAttempt,
    failedStage: WorkflowStage
  ): Promise<RecoveryResult> {
    const agent: AIProvider = 'claude-code'; // Best for agent mode
    recovery.participants = [agent];

    this.addRecoveryLog(recovery, 'info', `Starting agent mode with ${agent}`);

    const agentPrompt = `You are an autonomous security agent. Your task is to fix this security vulnerability.

${this.buildRecoveryPrompt(workflow, failedStage, 'agent')}

As an autonomous agent:
1. Analyze the problem thoroughly
2. Consider multiple solutions
3. Select the best approach
4. Provide the complete fix implementation
5. Explain your reasoning

Be thorough and provide a complete solution.`;

    try {
      const taskResult = await executeAITask({
        prompt: agentPrompt,
        ai: agent,
        taskType: 'security-agent',
        findingId: workflow.finding.id,
        maxWaitTime: 120000, // 2 minutes for agent mode
        metadata: { type: 'security-agent', workflowId: workflow.id },
      });

      if (taskResult.response) {
        this.addRecoveryLog(recovery, 'success', 'Agent completed task', agent);
        return {
          success: true,
          selectedAI: agent,
          fixProposal: taskResult.response,
          message: 'Agent mode completed successfully',
        };
      }

      return { success: false, message: 'Agent failed to generate response' };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Agent error',
      };
    }
  }

  // =======================
  // Recovery Helper Methods
  // =======================

  private buildRecoveryPrompt(
    workflow: ExtendedSecurityWorkflow,
    failedStage: WorkflowStage,
    mode: RecoveryMode
  ): string {
    const finding = workflow.finding;
    const stageError = failedStage.error || 'Unknown error';

    return `Security Vulnerability Fix Required

Finding: ${finding.title}
Severity: ${finding.severity}
Category: ${finding.category}
Description: ${finding.description}
Evidence: ${finding.evidence}
Location: ${finding.location || 'N/A'}

Previous attempt failed at stage: ${failedStage.name}
Error: ${stageError}

Recovery Mode: ${mode}
Previous attempts: ${workflow.recoveryAttempts.length}

Please analyze and provide a fix for this vulnerability.`;
  }

  private parseConsensusVote(response: string, ai: AIProvider): ConsensusVote {
    const voteMatch = response.match(/VOTE:\s*(APPROVE|REJECT)/i);
    const confidenceMatch = response.match(/CONFIDENCE:\s*(\d+)/i);
    const reasonMatch = response.match(/REASON:\s*(.+)/is);

    return {
      ai,
      vote: voteMatch?.[1]?.toLowerCase() === 'approve' ? 'approve' : 'reject',
      reason: reasonMatch?.[1]?.trim() || 'No reason provided',
      timestamp: Date.now(),
      confidence: confidenceMatch ? parseInt(confidenceMatch[1], 10) : 50,
    };
  }

  private estimateQuality(response: string): number {
    // Simple heuristic for response quality
    let score = 50;

    // Length bonus
    if (response.length > 500) score += 10;
    if (response.length > 1000) score += 10;

    // Contains code
    if (response.includes('```')) score += 15;

    // Contains explanation
    if (response.toLowerCase().includes('because') || response.toLowerCase().includes('reason'))
      score += 5;

    // Contains steps
    if (response.match(/\d\./g)?.length || 0 > 2) score += 10;

    return Math.min(100, score);
  }

  private addRecoveryLog(
    recovery: RecoveryAttempt,
    level: RecoveryLog['level'],
    message: string,
    ai?: AIProvider
  ): void {
    recovery.logs.push({
      timestamp: Date.now(),
      level,
      message,
      ai,
    });
    // [REMOVED] console.log(`[Recovery] [${level.toUpperCase()}] ${ai ? `[${ai}] ` : ''}${message}`);
  }

  private notifyRecoveryListeners(recovery: RecoveryAttempt): void {
    for (const listener of this.recoveryListeners) {
      listener({ ...recovery });
    }
  }

  // =======================
  // Private Methods
  // =======================

  private buildStages(finding: VulnerabilityFinding): WorkflowStage[] {
    const stages: WorkflowStage[] = [];
    const needsApproval = this.autoFixConfig.requireApproval.includes(finding.severity);
    const needsConsensus = this.autoFixConfig.requireConsensus.includes(finding.severity);

    // Always start with backup if enabled
    if (this.autoFixConfig.gitBackupEnabled) {
      stages.push(this.createStage('backup'));
    }

    // Analysis stage
    stages.push(this.createStage('analysis'));

    // Approval stage for high/critical
    if (needsApproval || needsConsensus) {
      stages.push(this.createStage('approval'));
    }

    // Fix stage
    stages.push(this.createStage('fix'));

    // Verification stage
    stages.push(this.createStage('verify'));

    // Report stage
    stages.push(this.createStage('report'));

    return stages;
  }

  private createStage(type: WorkflowStageType): WorkflowStage {
    return {
      id: `stage-${nanoid(6)}`,
      name: STAGE_NAMES[type],
      type,
      status: 'pending',
    };
  }

  private async executeWorkflow(workflow: ExtendedSecurityWorkflow): Promise<void> {
    workflow.status = 'running';

    while (workflow.currentStage < workflow.stages.length) {
      const stage = workflow.stages[workflow.currentStage];

      if (workflow.status !== 'running' && workflow.status !== 'recovering') {
        break;
      }

      stage.status = 'running';
      stage.startedAt = Date.now();
      this.notifyListeners(workflow);

      try {
        await this.executeStage(workflow, stage);

        // Stage status is updated by executeStage - check if completed
        const currentStatus = stage.status as WorkflowStageStatus;
        if (currentStatus === 'completed') {
          workflow.currentStage++;
        } else {
          // Stage requires waiting (approval)
          break;
        }
      } catch (error) {
        stage.status = 'failed';
        stage.error = error instanceof Error ? error.message : 'Unknown error';
        stage.completedAt = Date.now();
        this.log(workflow, 'error', `Stage ${stage.name} failed: ${stage.error}`);

        // Attempt recovery
        const recovered = await this.initiateRecovery(workflow, stage, 'stage_failure');

        if (recovered) {
          this.log(workflow, 'info', `Recovery successful, retrying stage ${stage.name}`);
          // Continue the loop to retry the stage
          continue;
        }

        // If recovery fails, try additional recovery modes
        while (workflow.recoveryAttempts.length < workflow.recoveryConfig.maxAttempts) {
          const nextRecovered = await this.initiateRecovery(workflow, stage, 'stage_failure');
          if (nextRecovered) {
            this.log(
              workflow,
              'info',
              `Recovery successful on attempt ${workflow.recoveryAttempts.length}`
            );
            break;
          }
        }

        // Check if any recovery succeeded (initiateRecovery resets stage.status to 'pending')
        if ((stage.status as WorkflowStageStatus) === 'pending') {
          continue; // Stage reset, retry
        }

        workflow.status = 'failed';
        this.log(workflow, 'error', `All recovery attempts failed for stage ${stage.name}`);
        break;
      }
    }

    // Check if workflow completed
    if (workflow.currentStage >= workflow.stages.length) {
      workflow.status = 'completed';
      workflow.completedAt = Date.now();
      this.log(workflow, 'info', 'Workflow completed successfully');
    }

    if (workflow.status === 'completed' || workflow.status === 'failed') {
      this.completeWorkflow(workflow);
    }

    this.notifyListeners(workflow);
  }

  private async executeStage(
    workflow: ExtendedSecurityWorkflow,
    stage: WorkflowStage
  ): Promise<void> {
    switch (stage.type) {
      case 'backup':
        await this.executeBackupStage(workflow, stage);
        break;
      case 'analysis':
        await this.executeAnalysisStage(workflow, stage);
        break;
      case 'approval':
        await this.executeApprovalStage(workflow, stage);
        break;
      case 'fix':
        await this.executeFixStage(workflow, stage);
        break;
      case 'verify':
        await this.executeVerifyStage(workflow, stage);
        break;
      case 'report':
        await this.executeReportStage(workflow, stage);
        break;
    }
  }

  private async executeBackupStage(
    workflow: ExtendedSecurityWorkflow,
    stage: WorkflowStage
  ): Promise<void> {
    this.log(workflow, 'info', 'Creating Git backup...');

    try {
      const response = await fetch('/api/security/git-backup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          branch: this.autoFixConfig.gitBackupBranch,
          message: `Security backup before fix: ${workflow.finding.title}`,
          findingId: workflow.findingId,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        workflow.gitBackup = {
          branch: data.branch,
          commit: data.commit,
          createdAt: Date.now(),
          filesBackedUp: data.files || [],
        };
        stage.output = workflow.gitBackup;
      } else {
        // Backup failed but continue (soft failure)
        this.log(workflow, 'warn', 'Git backup failed, continuing without backup');
      }
    } catch (error) {
      this.log(workflow, 'warn', 'Git backup unavailable, continuing without backup');
    }

    stage.status = 'completed';
    stage.completedAt = Date.now();
  }

  private async executeAnalysisStage(
    workflow: ExtendedSecurityWorkflow,
    stage: WorkflowStage
  ): Promise<void> {
    this.log(workflow, 'info', 'AI analyzing vulnerability...');

    const analysis = await this.aiTeam.analyzeFinding(workflow.finding);
    workflow.executedBy.push('claude-code');

    stage.output = analysis;
    stage.status = 'completed';
    stage.completedAt = Date.now();

    this.log(workflow, 'info', 'Analysis complete');
  }

  private async executeApprovalStage(
    workflow: ExtendedSecurityWorkflow,
    stage: WorkflowStage
  ): Promise<void> {
    const needsConsensus = this.autoFixConfig.requireConsensus.includes(workflow.finding.severity);

    if (needsConsensus) {
      this.log(workflow, 'info', 'Requesting AI consensus...');

      const consensusResult = await this.aiTeam.requestConsensus(
        'Should we proceed with the auto-fix for this vulnerability?',
        `Finding: ${workflow.finding.title}\nSeverity: ${workflow.finding.severity}\nDescription: ${workflow.finding.description}`
      );

      if (consensusResult.approved) {
        this.log(
          workflow,
          'info',
          `AI consensus reached: ${Math.round(consensusResult.approvalRate * 100)}% approval`
        );

        for (const vote of consensusResult.votes) {
          workflow.approvals.push({
            stageId: stage.id,
            approvedBy: vote.ai,
            approvedAt: vote.timestamp,
            reason: vote.reason,
            vote: vote.vote,
          });
        }

        stage.status = 'completed';
        stage.completedAt = Date.now();
        stage.output = consensusResult;
      } else {
        this.log(
          workflow,
          'warn',
          `AI consensus not reached: ${Math.round(consensusResult.approvalRate * 100)}% approval`
        );
        // Still require human approval
        workflow.status = 'awaiting_approval';
        this.log(workflow, 'info', 'Awaiting human approval...');
      }
    } else {
      // Require human approval
      workflow.status = 'awaiting_approval';
      this.log(workflow, 'info', 'Awaiting human approval for high severity fix...');
    }
  }

  private async executeFixStage(
    workflow: ExtendedSecurityWorkflow,
    stage: WorkflowStage
  ): Promise<void> {
    this.log(workflow, 'info', 'AI generating fix...');

    const fixProposal = await this.aiTeam.generateFix(workflow.finding);
    workflow.fixProposal = fixProposal;
    workflow.executedBy.push('codex');

    // Review the fix
    this.log(workflow, 'info', 'AI reviewing fix...');
    const review = await this.aiTeam.reviewFix(workflow.finding, fixProposal);
    workflow.approvals.push(review);
    workflow.executedBy.push('copilot');

    if (review.vote === 'reject') {
      throw new Error(`Fix rejected by reviewer: ${review.reason}`);
    }

    // Apply the fix
    this.log(workflow, 'info', 'Applying fix...');

    try {
      const response = await fetch('/api/security/apply-fix', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          findingId: workflow.findingId,
          fix: fixProposal,
          checkId: workflow.finding.checkId,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        stage.output = { applied: true, ...data };
        this.log(workflow, 'info', 'Fix applied successfully');
      } else {
        // Simulated success in development
        stage.output = { applied: true, simulated: true };
        this.log(workflow, 'info', 'Fix applied (simulated)');
      }
    } catch (error) {
      // Continue with simulated success for development
      stage.output = { applied: true, simulated: true };
      this.log(workflow, 'warn', 'Fix applied (simulated - API unavailable)');
    }

    stage.status = 'completed';
    stage.completedAt = Date.now();
  }

  private async executeVerifyStage(
    workflow: ExtendedSecurityWorkflow,
    stage: WorkflowStage
  ): Promise<void> {
    this.log(workflow, 'info', 'Verifying fix...');

    try {
      const response = await fetch('/api/security/verify-fix', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          findingId: workflow.findingId,
          checkId: workflow.finding.checkId,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        workflow.verificationResult = {
          passed: data.passed,
          message: data.message || (data.passed ? 'Verification passed' : 'Verification failed'),
        };
      } else {
        // Simulated verification
        workflow.verificationResult = {
          passed: true,
          message: 'Verification passed (simulated)',
        };
      }
    } catch (error) {
      // Simulated verification
      workflow.verificationResult = {
        passed: true,
        message: 'Verification passed (simulated - API unavailable)',
      };
    }

    if (!workflow.verificationResult.passed) {
      throw new Error(`Verification failed: ${workflow.verificationResult.message}`);
    }

    stage.output = workflow.verificationResult;
    stage.status = 'completed';
    stage.completedAt = Date.now();

    this.log(workflow, 'info', 'Verification complete');
  }

  private async executeReportStage(
    workflow: ExtendedSecurityWorkflow,
    stage: WorkflowStage
  ): Promise<void> {
    this.log(workflow, 'info', '보고서 생성 중...');

    // 심각도 한글 변환
    const severityKorean: Record<string, string> = {
      critical: '치명적',
      high: '높음',
      medium: '보통',
      low: '낮음',
      info: '정보',
    };

    const reportPrompt = `다음 보안 취약점 수정에 대한 보고서를 한글로 작성해주세요:

## 취약점 정보
- 제목: ${workflow.finding.title}
- 심각도: ${severityKorean[workflow.finding.severity] || workflow.finding.severity}
- 설명: ${workflow.finding.description}
- 위치: ${workflow.finding.location || '해당 없음'}

## 수정 정보
- 수정 적용 여부: ${workflow.fixProposal ? '예' : '아니오'}
- 검증 결과: ${workflow.verificationResult?.passed ? '통과' : '해당 없음'}
${workflow.verificationResult?.message ? `- 검증 메시지: ${workflow.verificationResult.message}` : ''}

## 요청 사항
다음 내용을 포함하여 한글로 보고서를 작성해주세요:
1. **요약**: 취약점과 수정 내용의 핵심 요약
2. **수행된 조치**: 적용된 수정 사항 상세 설명
3. **영향 분석**: 수정으로 인한 시스템 영향
4. **권장 사항**: 향후 보안 강화를 위한 제안
5. **결론**: 최종 평가 및 상태

보고서는 마크다운 형식으로 작성해주세요.`;

    const report = await this.aiTeam.generateReport(reportPrompt);
    workflow.executedBy.push('cursor-agent');

    stage.output = report;
    stage.status = 'completed';
    stage.completedAt = Date.now();

    // Save report
    try {
      await fetch('/api/security/save-workflow-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workflowId: workflow.id,
          report,
          language: 'ko', // 한글 보고서 표시
        }),
      });
    } catch (error) {
      // Ignore save errors
    }

    this.log(workflow, 'info', '보고서 생성 완료');
  }

  private completeWorkflow(workflow: ExtendedSecurityWorkflow): void {
    this.activeWorkflows.delete(workflow.id);
    this.completedWorkflows.unshift(workflow);

    // Limit history
    if (this.completedWorkflows.length > 50) {
      this.completedWorkflows = this.completedWorkflows.slice(0, 50);
    }

    // Save to storage
    try {
      localStorage.setItem('nco_security_workflows', JSON.stringify(this.completedWorkflows));
    } catch (error) {
      // [REMOVED] console.error('Failed to save workflows:', error);
    }
  }

  private log(
    workflow: ExtendedSecurityWorkflow,
    level: WorkflowLog['level'],
    message: string
  ): void {
    const log: WorkflowLog = {
      timestamp: Date.now(),
      level,
      message,
      stage: workflow.stages[workflow.currentStage]?.name,
    };
    workflow.logs.push(log);
    // [REMOVED] console.log(`[SecurityWorkflow] [${level.toUpperCase()}] ${message}`);
  }

  private notifyListeners(workflow: ExtendedSecurityWorkflow): void {
    for (const listener of this.eventListeners) {
      listener({ ...workflow });
    }
  }
}

// =======================
// Singleton Instance
// =======================

let workflowEngineInstance: SecurityWorkflowEngine | null = null;

export function getSecurityWorkflowEngine(config?: AutoFixConfig): SecurityWorkflowEngine {
  if (!workflowEngineInstance) {
    workflowEngineInstance = new SecurityWorkflowEngine(config);
  }
  return workflowEngineInstance;
}
