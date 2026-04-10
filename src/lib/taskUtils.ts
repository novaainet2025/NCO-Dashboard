// Task utility functions for tags, keywords, and summary extraction

import { Combine, Filter, Plus } from 'lucide-react';

import type { Task } from '../types/api';

/**
 * Extract hashtags from description
 * Example: "#파일생성 #테스트" → ["파일생성", "테스트"]
 */
export function extractHashtags(text: string | undefined): string[] {
  if (!text) return [];

  const hashtagRegex = /#([\w가-힣]+)/g;
  const matches = text.matchAll(hashtagRegex);
  const tags = Array.from(matches, match => match[1]);

  // Remove duplicates and return
  return Array.from(new Set(tags));
}

/**
 * Extract keywords from description
 * - Korean words (2+ characters)
 * - English words (3+ characters)
 * - Numbers excluded
 */
export function extractKeywords(text: string | undefined): string[] {
  if (!text) return [];

  // Remove hashtags first (they'll be in tags)
  const withoutHashtags = text.replace(/#[\w가-힣]+/g, '');

  // Extract Korean words (2+ chars) and English words (3+ chars)
  const koreanWords = withoutHashtags.match(/[가-힣]{2,}/g) || [];
  const englishWords = withoutHashtags.match(/[a-zA-Z]{3,}/g) || [];

  // Combine and deduplicate
  const allWords = [...koreanWords, ...englishWords];
  const uniqueWords = Array.from(new Set(allWords));

  // Filter out common stop words
  const stopWords = ['the', 'and', 'for', 'with', 'from', 'this', 'that', 'are', 'was', 'were', 'been', 'being', 'have', 'has', 'had'];
  const filtered = uniqueWords.filter(word =>
    !stopWords.includes(word.toLowerCase())
  );

  // Return top 10 keywords
  return filtered.slice(0, 10);
}

/**
 * Generate task summary
 * - First line of description (up to 100 chars)
 * - Plus key operation indicators
 */
export function generateSummary(task: Task): string {
  if (!task.description) {
    return `${task.task_name || 'Task'} - ${task.status}`;
  }

  // Get first line
  const firstLine = task.description.split('\n')[0];

  // Truncate to 100 chars
  const summary = firstLine.length > 100
    ? firstLine.slice(0, 97) + '...'
    : firstLine;

  // Add operation indicators
  const operations: string[] = [];

  if (task.description.includes('file_write') || task.description.includes('파일') || task.description.includes('file')) {
    operations.push('📄 File');
  }

  if (task.description.includes('exec_command') || task.description.includes('shell') || task.description.includes('실행')) {
    operations.push('⚙️ Shell');
  }

  if (task.description.includes('git_') || task.description.includes('git') || task.description.includes('커밋')) {
    operations.push('🔀 Git');
  }

  if (task.description.includes('mcp_') || task.description.includes('MCP')) {
    operations.push('🔮 MCP');
  }

  // Add status indicator
  const statusEmoji = {
    'completed': '✅',
    'failed': '❌',
    'running': '⏳',
    'pending': '⏸️',
    'invalid': '⚠️'
  }[task.status] || '';

  // Combine
  const operationStr = operations.length > 0 ? ` [${operations.join(' ')}]` : '';

  return `${statusEmoji} ${summary}${operationStr}`;
}

/**
 * Enrich task with tags, keywords, and summary
 */
export function enrichTask(task: Task): Task {
  const tags = extractHashtags(task.description);
  const keywords = extractKeywords(task.description);
  const summary = generateSummary(task);

  return {
    ...task,
    tags,
    keywords,
    summary
  };
}

/**
 * Get all unique tags from tasks
 */
export function getAllTags(tasks: Task[]): string[] {
  const allTags = tasks.flatMap(task => task.tags || []);
  return Array.from(new Set(allTags)).sort();
}

/**
 * Get all unique keywords from tasks
 */
export function getAllKeywords(tasks: Task[]): string[] {
  const allKeywords = tasks.flatMap(task => task.keywords || []);
  return Array.from(new Set(allKeywords)).sort();
}

/**
 * Filter tasks by tag
 */
export function filterByTag(tasks: Task[], tag: string): Task[] {
  return tasks.filter(task => task.tags?.includes(tag));
}

/**
 * Filter tasks by keyword
 */
export function filterByKeyword(tasks: Task[], keyword: string): Task[] {
  return tasks.filter(task => task.keywords?.includes(keyword));
}
