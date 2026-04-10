/**
import { File } from 'lucide-react';

 * Composer Mode Types
 * Types for the AI-powered code composer interface
 */

export type FileOperation = 'create' | 'modify' | 'delete';
export type FileStatus = 'pending' | 'generating' | 'done' | 'error';
export type MentionType = 'file' | 'folder' | 'symbol' | 'workspace';

/**
 * Represents a file to be created, modified, or deleted by the composer
 */
export interface ComposerFile {
  id: string;
  path: string;
  operation: FileOperation;
  status: FileStatus;
  selected: boolean;
  content?: string;
  originalContent?: string;
  diff?: string;
  error?: string;
  size?: number;
  language?: string;
}

/**
 * Mention within the composer prompt
 */
export interface ComposerMention {
  type: MentionType;
  value: string;
  position: number;
  displayText?: string;
}

/**
 * Composer session state
 */
export interface ComposerSession {
  id: string;
  prompt: string;
  mentions: ComposerMention[];
  files: ComposerFile[];
  status: 'idle' | 'generating' | 'reviewing' | 'applying' | 'completed' | 'error';
  startTime?: number;
  endTime?: number;
  error?: string;
}

/**
 * Composer configuration
 */
export interface ComposerConfig {
  maxFiles: number;
  maxPromptLength: number;
  autoApply: boolean;
  showDiff: boolean;
  enableMentions: boolean;
  keyboardShortcut: string;
}

/**
 * File suggestion for @mentions
 */
export interface FileSuggestion {
  type: MentionType;
  label: string;
  path: string;
  icon: string;
  description?: string;
}

/**
 * Composer API request
 */
export interface ComposerGenerateRequest {
  prompt: string;
  mentions: ComposerMention[];
  workspace?: string;
  context?: {
    openFiles?: string[];
    currentFile?: string;
    selectedText?: string;
  };
}

/**
 * Composer API response
 */
export interface ComposerGenerateResponse {
  sessionId: string;
  files: ComposerFile[];
  estimatedTime?: number;
  warnings?: string[];
}

/**
 * Apply files request
 */
export interface ComposerApplyRequest {
  sessionId: string;
  fileIds: string[];
  mode: 'all' | 'selected';
}

/**
 * Apply files response
 */
export interface ComposerApplyResponse {
  success: boolean;
  appliedFiles: string[];
  failedFiles: Array<{
    fileId: string;
    error: string;
  }>;
}
