/**
import { Check, Code, Key } from 'lucide-react';

 * Chat Supervisor Agent
 *
 * Intelligent agent that supervises chat sessions:
 * - Analyzes prompts to determine optimal mode
 * - Monitors discussion quality
 * - Aggregates and synthesizes results
 * - Coordinates Task Master integration
 * - Handles error recovery
 */

import { chatManager, type ChatMode, type ChatContext, type SupervisorDecision } from './chat-manager';
import { ncoClient, type AIProvider, type TaskResult } from './nco-client';

export interface SupervisorConfig {
  /** Enable automatic mode recommendation */
  autoRecommend: boolean;
  /** Enable discussion quality monitoring */
  qualityMonitoring: boolean;
  /** Enable result synthesis */
  synthesizeResults: boolean;
  /** Supervisor AI to use for synthesis */
  supervisorAI: AIProvider;
  /** Maximum discussion rounds */
  maxDiscussionRounds: number;
  /** Quality threshold for discussion (0-1) */
  qualityThreshold: number;
}

export interface DiscussionAnalysis {
  /** Overall quality score (0-1) */
  qualityScore: number;
  /** Key points from discussion */
  keyPoints: string[];
  /** Areas of agreement */
  agreements: string[];
  /** Areas of disagreement */
  disagreements: string[];
  /** Recommended conclusion */
  conclusion: string;
  /** Whether consensus was reached */
  consensusReached: boolean;
}

export interface SynthesizedResult {
  /** Combined analysis */
  analysis: string;
  /** Best response (if applicable) */
  bestResponse?: { ai: AIProvider; response: string; score: number };
  /** Summary of all responses */
  summary: string;
  /** Recommendations for next steps */
  recommendations: string[];
  /** Confidence score (0-1) */
  confidence: number;
}

export interface TaskMasterTask {
  id: string;
  title: string;
  description: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  assignedAI?: AIProvider;
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  discussionResults?: DiscussionAnalysis;
  createdAt: number;
  completedAt?: number;
}

const DEFAULT_CONFIG: SupervisorConfig = {
  autoRecommend: true,
  qualityMonitoring: true,
  synthesizeResults: true,
  supervisorAI: 'gemini',
  maxDiscussionRounds: 5,
  qualityThreshold: 0.7,
};

class ChatSupervisor {
  private config: SupervisorConfig;
  private taskMasterQueue: TaskMasterTask[] = [];
  private activeDiscussions: Map<string, DiscussionAnalysis> = new Map();

  constructor(config: Partial<SupervisorConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Analyze prompt and recommend optimal chat mode
   */
  analyzePrompt(prompt: string, context: ChatContext): SupervisorDecision {
    // Use chat manager's detection logic
    const decision = chatManager.detectOptimalMode({ ...context, prompt });

    // Additional analysis for complex scenarios
    if (this.config.autoRecommend) {
      // Check for code review patterns
      const codePatterns = ['review', 'code', 'bug', 'fix', 'implement', 'refactor'];
      const isCodeTask = codePatterns.some(p => prompt.toLowerCase().includes(p));

      // Check for research/analysis patterns
      const researchPatterns = ['research', 'analyze', 'investigate', 'understand', 'explain'];
      const isResearch = researchPatterns.some(p => prompt.toLowerCase().includes(p));

      // Adjust recommendation based on task type
      if (isCodeTask && context.availableAIs.length >= 2) {
        // Code tasks benefit from multiple perspectives
        return {
          ...decision,
          recommendedMode: 'parallel',
          reasoning: 'Code tasks benefit from multiple AI perspectives for comprehensive review',
          confidence: Math.min(decision.confidence + 0.1, 1.0),
        };
      }

      if (isResearch && context.availableAIs.length >= 3) {
        // Research tasks benefit from discussion
        return {
          ...decision,
          recommendedMode: 'discussion',
          reasoning: 'Research/analysis tasks benefit from multi-AI discussion',
          confidence: Math.min(decision.confidence + 0.1, 1.0),
        };
      }
    }

    return decision;
  }

  /**
   * Analyze discussion quality
   */
  async analyzeDiscussion(
    topic: string,
    messages: Array<{ ai: AIProvider; content: string }>,
  ): Promise<DiscussionAnalysis> {
    if (!this.config.qualityMonitoring) {
      return this.createDefaultAnalysis();
    }

    // Build discussion summary for analysis
    const discussionText = messages
      .map(m => `${m.ai}: ${m.content}`)
      .join('\n\n---\n\n');

    const analysisPrompt = `Analyze this AI discussion and provide:
1. Quality score (0-1)
2. Key points made
3. Areas of agreement
4. Areas of disagreement
5. Whether consensus was reached
6. Recommended conclusion

Topic: ${topic}

Discussion:
${discussionText}

Respond in JSON format:
{
  "qualityScore": 0.8,
  "keyPoints": ["point1", "point2"],
  "agreements": ["agreement1"],
  "disagreements": ["disagreement1"],
  "consensusReached": true,
  "conclusion": "summary conclusion"
}`;

    try {
      const submitResponse = await ncoClient.submitTask({
        ai: this.config.supervisorAI,
        prompt: analysisPrompt,
        timeout: 60000,
        metadata: {
          source: 'Chat Supervisor',
          mode: 'analysis',
          type: 'discussion_analysis',
        },
      });

      const result = await ncoClient.waitForTask(
        submitResponse.taskId,
        this.config.supervisorAI,
        { maxWaitTime: 60000 }
      );

      // Extract response
      const responseText = result.result?.response || result.response || '';

      // Parse JSON from response
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const analysis = JSON.parse(jsonMatch[0]) as DiscussionAnalysis;
        return analysis;
      }
    } catch (error) {
      // [REMOVED] console.error('[ChatSupervisor] Discussion analysis failed:', error);
    }

    return this.createDefaultAnalysis();
  }

  /**
   * Create default analysis when supervisor analysis fails
   */
  private createDefaultAnalysis(): DiscussionAnalysis {
    return {
      qualityScore: 0.5,
      keyPoints: [],
      agreements: [],
      disagreements: [],
      conclusion: 'Analysis not available',
      consensusReached: false,
    };
  }

  /**
   * Synthesize parallel results into a cohesive response
   */
  async synthesizeParallelResults(
    prompt: string,
    results: Map<AIProvider, TaskResult | Error>,
  ): Promise<SynthesizedResult> {
    if (!this.config.synthesizeResults) {
      return this.createDefaultSynthesis(results);
    }

    // Build results summary
    const successfulResults: Array<{ ai: AIProvider; response: string }> = [];
    const failedResults: AIProvider[] = [];

    results.forEach((result, ai) => {
      if (result instanceof Error) {
        failedResults.push(ai);
      } else {
        const response = result.result?.response || result.response || '';
        if (response) {
          successfulResults.push({ ai, response });
        }
      }
    });

    if (successfulResults.length === 0) {
      return {
        analysis: 'All AI responses failed',
        summary: 'Unable to synthesize - no successful responses',
        recommendations: ['Retry with different AIs', 'Check AI availability'],
        confidence: 0,
      };
    }

    const responsesText = successfulResults
      .map(r => `${r.ai}:\n${r.response}`)
      .join('\n\n---\n\n');

    const synthesisPrompt = `Analyze and synthesize these AI responses to the query.

Original Query: ${prompt}

Responses:
${responsesText}

Provide:
1. Combined analysis
2. Identify the best response and why
3. Summary of key insights
4. Recommendations for the user

Respond in JSON format:
{
  "analysis": "combined analysis",
  "bestResponse": { "ai": "ai_name", "score": 0.9, "reason": "why" },
  "summary": "key insights summary",
  "recommendations": ["rec1", "rec2"],
  "confidence": 0.85
}`;

    try {
      const submitResponse = await ncoClient.submitTask({
        ai: this.config.supervisorAI,
        prompt: synthesisPrompt,
        timeout: 60000,
        metadata: {
          source: 'Chat Supervisor',
          mode: 'synthesis',
          type: 'parallel_synthesis',
        },
      });

      const result = await ncoClient.waitForTask(
        submitResponse.taskId,
        this.config.supervisorAI,
        { maxWaitTime: 60000 }
      );

      const responseText = result.result?.response || result.response || '';
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);

      if (jsonMatch) {
        const synthesis = JSON.parse(jsonMatch[0]);
        return {
          analysis: synthesis.analysis || '',
          bestResponse: synthesis.bestResponse ? {
            ai: synthesis.bestResponse.ai as AIProvider,
            response: successfulResults.find(r => r.ai === synthesis.bestResponse.ai)?.response || '',
            score: synthesis.bestResponse.score || 0,
          } : undefined,
          summary: synthesis.summary || '',
          recommendations: synthesis.recommendations || [],
          confidence: synthesis.confidence || 0.5,
        };
      }
    } catch (error) {
      // [REMOVED] console.error('[ChatSupervisor] Synthesis failed:', error);
    }

    return this.createDefaultSynthesis(results);
  }

  /**
   * Create default synthesis when supervisor synthesis fails
   */
  private createDefaultSynthesis(results: Map<AIProvider, TaskResult | Error>): SynthesizedResult {
    const successCount = Array.from(results.values()).filter(r => !(r instanceof Error)).length;
    return {
      analysis: `Received ${successCount} successful responses out of ${results.size} AIs`,
      summary: 'Automatic synthesis not available - review individual responses',
      recommendations: ['Review each AI response individually'],
      confidence: 0.3,
    };
  }

  /**
   * Create a Task Master task from discussion results
   */
  createTaskMasterTask(
    title: string,
    description: string,
    discussionResults?: DiscussionAnalysis,
    priority: 'low' | 'medium' | 'high' | 'critical' = 'medium',
  ): TaskMasterTask {
    const task: TaskMasterTask = {
      id: `tm_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      title,
      description,
      priority,
      status: 'pending',
      discussionResults,
      createdAt: Date.now(),
    };

    this.taskMasterQueue.push(task);
    return task;
  }

  /**
   * Get Task Master queue
   */
  getTaskMasterQueue(): TaskMasterTask[] {
    return [...this.taskMasterQueue];
  }

  /**
   * Execute Task Master task
   */
  async executeTaskMasterTask(
    taskId: string,
    options: { useDiscussion?: boolean; selectedAIs?: AIProvider[] } = {},
  ): Promise<TaskResult | Map<AIProvider, TaskResult | Error>> {
    const task = this.taskMasterQueue.find(t => t.id === taskId);
    if (!task) {
      throw new Error(`Task ${taskId} not found`);
    }

    task.status = 'in_progress';

    try {
      if (options.useDiscussion && options.selectedAIs && options.selectedAIs.length >= 2) {
        // Execute as discussion
        const results = await chatManager.executeParallel(
          task.description,
          options.selectedAIs,
          { metadata: { taskMasterId: taskId } }
        );

        task.status = 'completed';
        task.completedAt = Date.now();
        return results;
      } else {
        // Execute with assigned AI or supervisor
        const ai = task.assignedAI || this.config.supervisorAI;
        const result = await chatManager.executeIndividual(
          task.description,
          ai,
          { metadata: { taskMasterId: taskId } }
        );

        task.status = 'completed';
        task.completedAt = Date.now();
        return result;
      }
    } catch (error) {
      task.status = 'failed';
      throw error;
    }
  }

  /**
   * Run a full discussion workflow with Task Master integration
   */
  async runDiscussionWorkflow(
    topic: string,
    selectedAIs: AIProvider[],
    options: {
      maxRounds?: number;
      createTask?: boolean;
      synthesize?: boolean;
    } = {},
  ): Promise<{
    discussionResults: DiscussionAnalysis;
    synthesis?: SynthesizedResult;
    taskMasterTask?: TaskMasterTask;
  }> {
    const maxRounds = options.maxRounds || this.config.maxDiscussionRounds;
    const allMessages: Array<{ ai: AIProvider; content: string }> = [];

    // Run discussion rounds
    for (let round = 0; round < maxRounds; round++) {
      const roundResults = await chatManager.executeParallel(
        round === 0
          ? `Discuss this topic: ${topic}\n\nProvide your initial perspective.`
          : `Continue the discussion on: ${topic}\n\nPrevious points:\n${
              allMessages.slice(-selectedAIs.length).map(m => `${m.ai}: ${m.content}`).join('\n')
            }\n\nProvide your response or counter-argument.`,
        selectedAIs,
        { metadata: { round, topic } }
      );

      // Collect successful responses
      roundResults.forEach((result, ai) => {
        if (!(result instanceof Error)) {
          const response = result.result?.response || result.response || '';
          if (response) {
            allMessages.push({ ai, content: response });
          }
        }
      });
    }

    // Analyze discussion
    const discussionResults = await this.analyzeDiscussion(topic, allMessages);

    // Synthesize if requested
    let synthesis: SynthesizedResult | undefined;
    if (options.synthesize) {
      const lastRoundResults = new Map<AIProvider, TaskResult>();
      allMessages.slice(-selectedAIs.length).forEach(m => {
        lastRoundResults.set(m.ai, {
          status: 'completed',
          response: m.content,
        });
      });
      synthesis = await this.synthesizeParallelResults(topic, lastRoundResults);
    }

    // Create Task Master task if requested
    let taskMasterTask: TaskMasterTask | undefined;
    if (options.createTask) {
      taskMasterTask = this.createTaskMasterTask(
        `Discussion: ${topic.substring(0, 50)}`,
        discussionResults.conclusion || topic,
        discussionResults,
        discussionResults.qualityScore >= this.config.qualityThreshold ? 'medium' : 'high'
      );
    }

    return { discussionResults, synthesis, taskMasterTask };
  }

  /**
   * Get configuration
   */
  getConfig(): SupervisorConfig {
    return { ...this.config };
  }

  /**
   * Update configuration
   */
  updateConfig(updates: Partial<SupervisorConfig>): void {
    this.config = { ...this.config, ...updates };
  }
}

// Singleton instance
export const chatSupervisor = new ChatSupervisor();

// React hook for using chat supervisor
export function useChatSupervisor() {
  return chatSupervisor;
}
