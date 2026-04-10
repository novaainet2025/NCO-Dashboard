/**
import { Check, Map, Save, Store } from 'lucide-react';

 * Plan Parser
 * Bidirectional Markdown ↔ JSON transformation for Claude Code ↔ NCO Dashboard sync
 */

import type { PlanStatus } from '@/stores/plan-store';
import {
  ParsedPlanFromMarkdown,
  SyncablePlanItem,
  ParsedTask,
  AIAssignment,
  AIProvider,
  SECTION_PATTERNS,
} from './types';

/**
 * Parse Markdown plan file to structured data
 */
export function parseMarkdownToPlan(markdown: string): ParsedPlanFromMarkdown {
  const errors: string[] = [];
  const sections = new Map<string, string>();

  // Extract title (H1)
  const titleMatch = markdown.match(SECTION_PATTERNS.title);
  const title = titleMatch?.[1]?.trim() || 'Untitled Plan';
  if (!titleMatch) errors.push('Missing title (H1)');

  // Extract metadata fields
  const workspaceMatch = markdown.match(SECTION_PATTERNS.workspace);
  const workspace = workspaceMatch?.[1]?.trim() || 'default';

  const sessionMatch = markdown.match(SECTION_PATTERNS.session);
  const sessionId = sessionMatch?.[1]?.trim();
  const sessionName = sessionMatch?.[2]?.trim();

  const statusMatch = markdown.match(SECTION_PATTERNS.status);
  const statusRaw = statusMatch?.[1]?.toLowerCase().trim() || 'pending';
  const status = normalizeStatus(statusRaw);

  const versionMatch = markdown.match(SECTION_PATTERNS.version);
  const version = versionMatch?.[1]?.trim();

  // Extract sections by headers
  const sectionContent = extractSections(markdown);

  // Map sections to fields
  const spec = sectionContent.get('objectives') || sectionContent.get('specification');
  const aiPlan = sectionContent.get('ai_distribution') || sectionContent.get('ai');
  const taskPlan = sectionContent.get('task_plan') || sectionContent.get('tasks');
  const artifacts = sectionContent.get('artifacts');
  const skills = extractSkills(markdown);

  // Store all sections for reference
  sectionContent.forEach((content, key) => sections.set(key, content));

  return {
    title,
    workspace,
    sessionId,
    sessionName,
    status,
    version,
    spec,
    skills,
    aiPlan,
    artifacts,
    taskPlan,
    rawMarkdown: markdown,
    sections,
    parseErrors: errors,
    parsedAt: Date.now(),
  };
}

/**
 * Convert PlanItem to Markdown format
 */
export function planToMarkdown(plan: SyncablePlanItem): string {
  const lines: string[] = [];

  // Title
  lines.push(`# ${plan.title}`);
  lines.push('');

  // Metadata block
  lines.push(`**Workspace**: ${plan.workspace}`);
  if (plan.sessionId) {
    const sessionLine = plan.sessionName
      ? `**Session**: ${plan.sessionId} - ${plan.sessionName}`
      : `**Session**: ${plan.sessionId}`;
    lines.push(sessionLine);
  }
  lines.push(`**Status**: ${plan.status}`);
  if (plan.version) {
    lines.push(`**Version**: ${plan.version}`);
  }
  lines.push(`**Last Synced**: ${new Date().toISOString()}`);
  lines.push('');
  lines.push('---');
  lines.push('');

  // Specification/Objectives
  if (plan.spec) {
    lines.push('## Specification');
    lines.push('');
    lines.push(plan.spec);
    lines.push('');
    lines.push('---');
    lines.push('');
  }

  // Skills
  if (plan.skills) {
    lines.push('## Skills');
    lines.push('');
    lines.push(plan.skills);
    lines.push('');
    lines.push('---');
    lines.push('');
  }

  // AI Distribution
  if (plan.aiPlan) {
    lines.push('## AI Distribution');
    lines.push('');
    lines.push(plan.aiPlan);
    lines.push('');
    lines.push('---');
    lines.push('');
  }

  // Task Plan
  if (plan.taskPlan) {
    lines.push('## Task Plan');
    lines.push('');
    lines.push(plan.taskPlan);
    lines.push('');
    lines.push('---');
    lines.push('');
  }

  // Artifacts
  if (plan.artifacts) {
    lines.push('## Artifacts');
    lines.push('');
    lines.push(plan.artifacts);
    lines.push('');
    lines.push('---');
    lines.push('');
  }

  // Registered Tasks
  if ((plan.taskIds?.length ?? 0) > 0 || (plan.taskSources?.length ?? 0) > 0) {
    lines.push('## Registered Tasks');
    lines.push('');
    if ((plan.taskSources?.length ?? 0) > 0) {
      lines.push(`- **Task Sources**: ${plan.taskSources!.join(', ')}`);
    }
    if ((plan.taskIds?.length ?? 0) > 0) {
      lines.push(`- **Task IDs**: ${plan.taskIds!.join(', ')}`);
    }
    lines.push('');
    lines.push('---');
    lines.push('');
  }

  // Footer
  lines.push(`*Synced from NCO Dashboard at ${plan.updatedAt}*`);
  lines.push(`*Plan ID: ${plan.id}*`);

  return lines.join('\n');
}

/**
 * Convert parsed Markdown to SyncablePlanItem
 */
export function parsedMarkdownToItem(
  parsed: ParsedPlanFromMarkdown,
  existingId?: string
): Partial<SyncablePlanItem> {
  const now = new Date().toISOString();

  return {
    id: existingId || crypto.randomUUID(),
    title: parsed.title,
    workspace: parsed.workspace,
    sessionId: parsed.sessionId,
    sessionName: parsed.sessionName,
    spec: parsed.spec,
    skills: parsed.skills,
    aiPlan: parsed.aiPlan,
    artifacts: parsed.artifacts,
    taskPlan: parsed.taskPlan,
    status: parsed.status,
    taskSources: extractTaskSources(parsed.rawMarkdown),
    taskIds: extractTaskIds(parsed.rawMarkdown),
    syncHash: computeHash(parsed.rawMarkdown),
    syncSource: 'claude',
    updatedAt: now,
    ...(existingId ? {} : { createdAt: now }),
  };
}

/**
 * Parse taskPlan text into discrete tasks with Phase information
 */
export function parseTaskPlan(taskPlan: string): ParsedTask[] {
  const tasks: ParsedTask[] = [];
  const lines = taskPlan.split('\n');
  let index = 0;
  let currentPhase = 'Phase 1'; // Default phase
  let currentPhaseSequential = false;

  for (const line of lines) {
    const trimmed = line.trim();

    // Skip empty lines
    if (!trimmed) continue;

    // Detect phase headers: "### Phase 1: Setup" or "## Phase 1" or "Phase 1:"
    const phaseMatch = trimmed.match(/^#{2,3}\s*(?:Phase\s*)?(\d+)[:\s]*(.*)$/i);
    if (phaseMatch) {
      currentPhase = `Phase ${phaseMatch[1]}`;
      const phaseLabel = (phaseMatch[2] || '').toLowerCase();
      const isSequentialPhase = /sequential|serial|순차|단일|single|차례/.test(phaseLabel);
      const isParallelPhase = /parallel|병렬|동시|batch/.test(phaseLabel);
      currentPhaseSequential = isParallelPhase ? false : isSequentialPhase;
      continue;
    }

    // Skip other headers
    if (trimmed.startsWith('#')) continue;

    // Match numbered list: "1. Task name" or "1) Task name"
    const numberedMatch = trimmed.match(/^(\d+)[.)]\s*(.+)$/);

    // Match markdown checklist: "- [ ] Task" or "- [x] Task"
    const checklistMatch = trimmed.match(/^-\s*\[([ xX])\]\s*(.+)$/);

    // Match bullet point: "- Task name" or "* Task name"
    const bulletMatch = trimmed.match(/^[-*]\s+(.+)$/);

    // Match phase/priority markers: "P0:", "P1:", "Phase 1:"
    const priorityMatch = trimmed.match(/^(?:P(\d)|Phase\s*(\d+))[-:]?\s*(.+)/i);

    if (numberedMatch) {
      index++;
      const tags = extractTags(numberedMatch[2]);
      tasks.push({
        index,
        title: cleanTaskTitle(numberedMatch[2]),
        description: numberedMatch[2].trim(),
        priority: extractPriority(numberedMatch[2]),
        assignedAI: extractAIFromText(numberedMatch[2]),
        status: 'pending',
        isSequential: true, // Numbered lists imply sequence
        tags,
        originalLine: line,
        phase: currentPhase,
      });
    } else if (checklistMatch) {
      index++;
      const isCompleted = checklistMatch[1].toLowerCase() === 'x';
      const tags = extractTags(checklistMatch[2]);
      const hasSequentialTag = tags.some((tag) => /sequential|serial|순차|단일/.test(tag.toLowerCase()));
      tasks.push({
        index,
        title: cleanTaskTitle(checklistMatch[2]),
        description: checklistMatch[2].trim(),
        priority: extractPriority(checklistMatch[2]),
        assignedAI: extractAIFromText(checklistMatch[2]),
        status: isCompleted ? 'completed' : 'pending',
        isSequential: currentPhaseSequential || hasSequentialTag,
        tags,
        originalLine: line,
        phase: currentPhase,
      });
    } else if (priorityMatch) {
      index++;
      const priorityNum = priorityMatch[1] || priorityMatch[2];
      const taskText = priorityMatch[3];
      const tags = [`P${priorityNum}`, ...extractTags(taskText)];
      tasks.push({
        index,
        title: cleanTaskTitle(taskText),
        description: taskText.trim(),
        priority: priorityToPriorityLevel(parseInt(priorityNum, 10)),
        assignedAI: extractAIFromText(taskText),
        status: 'pending',
        isSequential: true,
        tags,
        originalLine: line,
        phase: currentPhase,
      });
    } else if (bulletMatch) {
      index++;
      const tags = extractTags(bulletMatch[1]);
      const hasSequentialTag = tags.some((tag) => /sequential|serial|순차|단일/.test(tag.toLowerCase()));
      tasks.push({
        index,
        title: cleanTaskTitle(bulletMatch[1]),
        description: bulletMatch[1].trim(),
        priority: extractPriority(bulletMatch[1]),
        assignedAI: extractAIFromText(bulletMatch[1]),
        status: 'pending',
        isSequential: currentPhaseSequential || hasSequentialTag, // Bullet lists can be parallel
        tags,
        originalLine: line,
        phase: currentPhase,
      });
    }
  }

  return tasks;
}

/**
 * Parse aiPlan text to AI assignments
 */
export function parseAIPlan(aiPlan: string): Map<number, AIProvider> {
  const assignments = new Map<number, AIProvider>();
  const lines = aiPlan.split('\n').filter((line) => line.trim());

  const aiPatterns: Array<{ pattern: RegExp; provider: AIProvider }> = [
    { pattern: /claude[-_]?code/i, provider: 'claude-code' },
    { pattern: /gemini[-_]?api/i, provider: 'gemini-api' },
    { pattern: /gemini/i, provider: 'gemini' },
    { pattern: /ollama/i, provider: 'ollama' },
    { pattern: /copilot/i, provider: 'copilot' },
    { pattern: /cursor[-_]?agent/i, provider: 'cursor-agent' },
    { pattern: /aider/i, provider: 'aider' },
    { pattern: /codex/i, provider: 'codex' },
  ];

  for (const line of lines) {
    // Match "Task 1-3: claude-code" or "Task 1: gemini"
    const rangeMatch = line.match(/Task\s*(\d+)(?:\s*[-~]\s*(\d+))?\s*[:=]\s*(\S+)/i);
    if (rangeMatch) {
      const start = parseInt(rangeMatch[1], 10);
      const end = rangeMatch[2] ? parseInt(rangeMatch[2], 10) : start;
      const aiText = rangeMatch[3];

      const provider = aiPatterns.find((p) => p.pattern.test(aiText))?.provider;
      if (provider) {
        for (let i = start; i <= end; i++) {
          assignments.set(i, provider);
        }
      }
      continue;
    }

    // Match "AI-name: description (tasks)" or table row "| ai | role |"
    for (const { pattern, provider } of aiPatterns) {
      if (pattern.test(line)) {
        // Extract task numbers if mentioned
        const taskNums = line.match(/(\d+)/g)?.map(Number);
        if (taskNums && taskNums.length > 0) {
          taskNums.forEach((num) => assignments.set(num, provider));
        }
        break;
      }
    }
  }

  return assignments;
}

/**
 * Get AI assignments as a list
 */
export function parseAIPlanToList(aiPlan: string): AIAssignment[] {
  const assignments: AIAssignment[] = [];
  const lines = aiPlan.split('\n').filter((line) => line.trim());

  const aiPatterns: Array<{ pattern: RegExp; provider: AIProvider }> = [
    { pattern: /claude[-_]?code/i, provider: 'claude-code' },
    { pattern: /gemini[-_]?api/i, provider: 'gemini-api' },
    { pattern: /gemini/i, provider: 'gemini' },
    { pattern: /ollama/i, provider: 'ollama' },
    { pattern: /copilot/i, provider: 'copilot' },
    { pattern: /cursor[-_]?agent/i, provider: 'cursor-agent' },
    { pattern: /aider/i, provider: 'aider' },
    { pattern: /codex/i, provider: 'codex' },
  ];

  for (const line of lines) {
    // Match "AI-name: role/description"
    const roleMatch = line.match(/^\s*[-|]\s*(\S+)\s*[:|\|]\s*(.+)/);
    if (roleMatch) {
      const aiText = roleMatch[1];
      const roleText = roleMatch[2].trim();

      const provider = aiPatterns.find((p) => p.pattern.test(aiText))?.provider;
      if (provider) {
        // Extract task indices from role description
        const taskNums = roleText.match(/\d+/g)?.map(Number);
        assignments.push({
          ai: provider,
          role: roleText,
          taskIndices: taskNums,
          mode: 'parallel',
        });
      }
    }
  }

  return assignments;
}

/**
 * Compute content hash for sync comparison (browser-compatible)
 */
export function computeHash(content: string): string {
  // Normalize content before hashing (remove extra whitespace)
  const normalized = content.replace(/\s+/g, ' ').trim();

  // Simple hash function (djb2) - browser compatible
  let hash = 5381;
  for (let i = 0; i < normalized.length; i++) {
    hash = ((hash << 5) + hash) + normalized.charCodeAt(i);
    hash = hash & hash; // Convert to 32-bit integer
  }
  return Math.abs(hash).toString(16).padStart(8, '0');
}

/**
 * Compare two plans for changes
 */
export function detectChanges(
  local: SyncablePlanItem,
  remote: SyncablePlanItem
): string[] {
  const changes: string[] = [];
  const fields: (keyof SyncablePlanItem)[] = [
    'title',
    'workspace',
    'sessionId',
    'sessionName',
    'spec',
    'skills',
    'aiPlan',
    'artifacts',
    'taskPlan',
    'status',
  ];

  for (const field of fields) {
    if (local[field] !== remote[field]) {
      changes.push(field);
    }
  }

  // Compare arrays
  if (JSON.stringify(local.taskSources) !== JSON.stringify(remote.taskSources)) {
    changes.push('taskSources');
  }
  if (JSON.stringify(local.taskIds) !== JSON.stringify(remote.taskIds)) {
    changes.push('taskIds');
  }

  return changes;
}

// ============ Helper Functions ============

function normalizeStatus(status: string): PlanStatus {
  const lower = status.toLowerCase();
  if (['in_progress', 'in-progress', 'running', 'active'].includes(lower)) {
    return 'in_progress';
  }
  if (['blocked', 'failed', 'error'].includes(lower)) {
    return 'blocked';
  }
  if (['completed', 'done', 'finished', 'success'].includes(lower)) {
    return 'completed';
  }
  return 'pending';
}

function extractSections(markdown: string): Map<string, string> {
  const sections = new Map<string, string>();
  const lines = markdown.split('\n');
  let currentSection = '';
  let currentContent: string[] = [];

  const sectionHeaders: Record<string, RegExp> = {
    objectives: /^##\s*(?:목표|Objectives?|Specification)/i,
    ai_distribution: /^##\s*(?:AI\s*역할\s*분배|AI\s*Distribution|NCO\s*AI)/i,
    task_plan: /^##\s*(?:세부\s*작업|Task\s*Plan|작업\s*목록|Tasks?)/i,
    artifacts: /^##\s*(?:산출물|Artifacts?)/i,
    skills: /^##\s*(?:Skills?|기술)/i,
    linked_tasks: /^##\s*(?:Registered\s*Tasks?|Linked\s*Tasks?|연결된\s*태스크|등록된\s*태스크)/i,
    timeline: /^##\s*(?:Timeline|일정)/i,
    acceptance_criteria: /^##\s*(?:검증\s*기준|Acceptance\s*Criteria)/i,
  };

  for (const line of lines) {
    let foundSection = false;

    for (const [name, pattern] of Object.entries(sectionHeaders)) {
      if (pattern.test(line)) {
        // Save previous section
        if (currentSection && currentContent.length > 0) {
          sections.set(currentSection, currentContent.join('\n').trim());
        }
        currentSection = name;
        currentContent = [];
        foundSection = true;
        break;
      }
    }

    if (!foundSection && currentSection) {
      // Check for next H2 (end of section)
      if (/^##\s/.test(line) || /^---\s*$/.test(line)) {
        if (currentContent.length > 0) {
          sections.set(currentSection, currentContent.join('\n').trim());
        }
        currentSection = '';
        currentContent = [];
      } else {
        currentContent.push(line);
      }
    }
  }

  // Save last section
  if (currentSection && currentContent.length > 0) {
    sections.set(currentSection, currentContent.join('\n').trim());
  }

  return sections;
}

function extractSkills(markdown: string): string | undefined {
  // Look for skills in metadata or dedicated section
  const skillsMatch = markdown.match(/\*\*Skills?\*\*:\s*(.+)/i);
  if (skillsMatch) return skillsMatch[1].trim();

  // Look for tech stack mentions
  const techMatch = markdown.match(/tech(?:nology)?\s*stack\s*[:=]\s*(.+)/i);
  if (techMatch) return techMatch[1].trim();

  return undefined;
}

function extractTaskSources(markdown: string): string[] {
  const match = markdown.match(/Task\s*Sources?\s*[:=]\s*\[?([^\]\n]+)/i);
  if (match) {
    return match[1]
      .split(/[,\s]+/)
      .map((s) => s.replace(/["']/g, '').trim())
      .filter(Boolean);
  }
  return [];
}

function extractTaskIds(markdown: string): string[] {
  const match = markdown.match(/Task\s*IDs?\s*[:=]\s*\[?([^\]\n]+)/i);
  if (match) {
    return match[1]
      .split(/[,\s]+/)
      .map((s) => s.replace(/["']/g, '').trim())
      .filter(Boolean);
  }
  return [];
}

function cleanTaskTitle(text: string): string {
  // Remove AI mentions, priority markers, and extra formatting
  return text
    .replace(/\([^)]*(?:claude|gemini|ollama|copilot|cursor|aider)[^)]*\)/gi, '')
    .replace(/P\d+[-:]?\s*/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractPriority(text: string): ParsedTask['priority'] {
  if (/P0|critical|urgent/i.test(text)) return 'critical';
  if (/P1|high/i.test(text)) return 'high';
  if (/P2|medium/i.test(text)) return 'medium';
  return 'low';
}

function priorityToPriorityLevel(p: number): ParsedTask['priority'] {
  if (p === 0) return 'critical';
  if (p === 1) return 'high';
  if (p === 2) return 'medium';
  return 'low';
}

function extractAIFromText(text: string): AIProvider | undefined {
  const patterns: Array<{ pattern: RegExp; provider: AIProvider }> = [
    { pattern: /claude[-_]?code/i, provider: 'claude-code' },
    { pattern: /gemini[-_]?api/i, provider: 'gemini-api' },
    { pattern: /gemini/i, provider: 'gemini' },
    { pattern: /codex/i, provider: 'codex' },
    { pattern: /ollama/i, provider: 'ollama' },
    { pattern: /copilot/i, provider: 'copilot' },
    { pattern: /cursor[-_]?agent/i, provider: 'cursor-agent' },
    { pattern: /aider/i, provider: 'aider' },
    { pattern: /open[-_]?code/i, provider: 'opencode' },
  ];

  for (const { pattern, provider } of patterns) {
    if (pattern.test(text)) return provider;
  }
  return undefined;
}

function extractTags(text: string): string[] {
  const tags: string[] = [];

  // Extract hashtags
  const hashtagMatches = text.match(/#\w+/g);
  if (hashtagMatches) tags.push(...hashtagMatches.map((t) => t.substring(1)));

  // Extract bracketed tags [tag]
  const bracketMatches = text.match(/\[([^\]]+)\]/g);
  if (bracketMatches) {
    tags.push(...bracketMatches.map((t) => t.slice(1, -1)));
  }

  return tags;
}
