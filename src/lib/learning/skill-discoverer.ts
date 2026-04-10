/**
 * NCO Self-Learning System - Skill Discoverer
 * Identifies repeating task patterns and proposes new skills
 */

export interface UserIntent {
  id: string;
  sessionId: string;
  prompt: string;
  timestamp: number;
  intentType: string;
}

export interface SkillCandidate {
  id: string;
  name: string;
  description: string;
  triggerPatterns: string[];
  occurrenceCount: number;
  evidence: UserIntent[];
  suggestedContent: string;
  status: 'proposed' | 'approved' | 'rejected' | 'active';
  confidence: number;
  createdAt: number;
}

/**
 * Extract key phrases from a prompt
 */
function extractKeyPhrases(prompt: string): string[] {
  const normalized = prompt.toLowerCase().trim();

  // Common action verbs to identify intent
  const actionPatterns = [
    /^(create|make|build|generate|write)\s+(.+)/i,
    /^(update|modify|change|edit)\s+(.+)/i,
    /^(delete|remove|clean)\s+(.+)/i,
    /^(review|check|analyze|audit)\s+(.+)/i,
    /^(fix|repair|debug|solve)\s+(.+)/i,
    /^(deploy|publish|release)\s+(.+)/i,
    /^(test|verify|validate)\s+(.+)/i,
    /^(refactor|optimize|improve)\s+(.+)/i,
  ];

  for (const pattern of actionPatterns) {
    const match = normalized.match(pattern);
    if (match) {
      return [match[1], match[2].split(/\s+/).slice(0, 3).join(' ')];
    }
  }

  // Fallback: extract first few meaningful words
  const words = normalized
    .replace(/[^\w\s]/g, '')
    .split(/\s+/)
    .filter(w => w.length > 2)
    .slice(0, 4);

  return words;
}

/**
 * Calculate semantic similarity between two prompts
 */
function calculatePromptSimilarity(prompt1: string, prompt2: string): number {
  const phrases1 = new Set(extractKeyPhrases(prompt1));
  const phrases2 = new Set(extractKeyPhrases(prompt2));

  // Jaccard similarity
  const intersection = [...phrases1].filter(p => phrases2.has(p));
  const union = new Set([...phrases1, ...phrases2]);

  const jaccardScore = union.size > 0 ? intersection.length / union.size : 0;

  // Also check for verb similarity
  const verbs1 = extractActionVerbs(prompt1);
  const verbs2 = extractActionVerbs(prompt2);
  const verbMatch = verbs1.some(v => verbs2.includes(v)) ? 0.3 : 0;

  return Math.min(jaccardScore + verbMatch, 1.0);
}

function extractActionVerbs(prompt: string): string[] {
  const verbs = ['create', 'make', 'build', 'update', 'delete', 'review', 'fix', 'deploy', 'test', 'refactor'];
  const lower = prompt.toLowerCase();
  return verbs.filter(v => lower.includes(v));
}

/**
 * Cluster similar intents into skill candidates
 */
export function discoverSkillCandidates(
  intents: UserIntent[],
  options: {
    minOccurrences?: number;
    similarityThreshold?: number;
    daysToAnalyze?: number;
  } = {}
): SkillCandidate[] {
  const {
    minOccurrences = 3,
    similarityThreshold = 0.5,
    daysToAnalyze = 14
  } = options;

  // Filter by date
  const cutoff = Date.now() - daysToAnalyze * 24 * 60 * 60 * 1000;
  const recentIntents = intents.filter(i => i.timestamp > cutoff);

  // Cluster similar intents
  const clusters: Array<{ centroid: UserIntent; members: UserIntent[] }> = [];

  for (const intent of recentIntents) {
    let foundCluster = false;

    for (const cluster of clusters) {
      const similarity = calculatePromptSimilarity(intent.prompt, cluster.centroid.prompt);
      if (similarity >= similarityThreshold) {
        cluster.members.push(intent);
        foundCluster = true;
        break;
      }
    }

    if (!foundCluster) {
      clusters.push({ centroid: intent, members: [intent] });
    }
  }

  // Convert clusters to skill candidates
  const candidates: SkillCandidate[] = [];

  for (const cluster of clusters) {
    if (cluster.members.length >= minOccurrences) {
      const candidate = createSkillCandidate(cluster);
      candidates.push(candidate);
    }
  }

  return candidates.sort((a, b) => b.occurrenceCount - a.occurrenceCount);
}

/**
 * Create a skill candidate from a cluster
 */
function createSkillCandidate(cluster: { centroid: UserIntent; members: UserIntent[] }): SkillCandidate {
  const keyPhrases = extractKeyPhrases(cluster.centroid.prompt);
  const skillName = generateSkillName(keyPhrases);

  // Extract common patterns from all members
  const triggerPatterns = extractTriggerPatterns(cluster.members);

  // Generate skill file content
  const suggestedContent = generateSkillContent(skillName, cluster);

  // Calculate confidence based on cluster coherence
  const confidence = calculateClusterConfidence(cluster);

  return {
    id: `skill-candidate-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: skillName,
    description: `Automatically discovered skill for: ${cluster.centroid.prompt.slice(0, 100)}`,
    triggerPatterns,
    occurrenceCount: cluster.members.length,
    evidence: cluster.members.slice(0, 5), // Keep up to 5 examples
    suggestedContent,
    status: 'proposed',
    confidence,
    createdAt: Date.now()
  };
}

function generateSkillName(keyPhrases: string[]): string {
  const name = keyPhrases
    .filter(p => p.length > 2)
    .slice(0, 3)
    .join('-')
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '');

  return name || 'auto-skill';
}

function extractTriggerPatterns(intents: UserIntent[]): string[] {
  const patterns = new Set<string>();

  for (const intent of intents) {
    const phrases = extractKeyPhrases(intent.prompt);
    phrases.forEach(p => patterns.add(p));
  }

  return [...patterns].slice(0, 10);
}

function calculateClusterConfidence(cluster: { centroid: UserIntent; members: UserIntent[] }): number {
  if (cluster.members.length < 3) return 0.3;

  // Calculate average similarity within cluster
  let totalSimilarity = 0;
  let comparisons = 0;

  for (let i = 0; i < Math.min(cluster.members.length, 5); i++) {
    for (let j = i + 1; j < Math.min(cluster.members.length, 5); j++) {
      totalSimilarity += calculatePromptSimilarity(
        cluster.members[i].prompt,
        cluster.members[j].prompt
      );
      comparisons++;
    }
  }

  const avgSimilarity = comparisons > 0 ? totalSimilarity / comparisons : 0;

  // Boost for more occurrences
  const countBoost = Math.min(cluster.members.length / 10, 0.3);

  return Math.min(avgSimilarity + countBoost, 1.0);
}

function generateSkillContent(name: string, cluster: { centroid: UserIntent; members: UserIntent[] }): string {
  const examples = cluster.members
    .slice(0, 3)
    .map((m, i) => `${i + 1}. "${m.prompt.slice(0, 80)}"`)
    .join('\n');

  return `# ${name}

<!-- Auto-generated by NCO Self-Learning System -->

## Description

This skill was discovered from ${cluster.members.length} similar requests.

## When to Use

Trigger this skill when the user asks about:
${cluster.members.slice(0, 3).map(m => `- ${extractKeyPhrases(m.prompt).join(', ')}`).join('\n')}

## Example Prompts

${examples}

## Steps

1. Analyze the user's request
2. [Add specific steps here]
3. Verify the result

## Learnings

<!-- Corrections will be added here automatically -->

---
Created: ${new Date().toISOString().split('T')[0]}
Confidence: ${(calculateClusterConfidence(cluster) * 100).toFixed(0)}%
`;
}

/**
 * Approve a skill candidate and create the skill file
 */
export function generateSkillFile(candidate: SkillCandidate): {
  fileName: string;
  content: string;
} {
  const fileName = `${candidate.name}.md`;
  const content = candidate.suggestedContent;

  return { fileName, content };
}
