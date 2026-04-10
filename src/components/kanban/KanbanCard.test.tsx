/**
 * @vitest-environment jsdom
 */
/**
 * Test Suite for KanbanCard Component
 *
 * Tests the Source link navigation feature for Plan and Discussion pages.
 *
 * To run these tests:
 * npm test -- KanbanCard.test.tsx
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import React from 'react';
import userEvent from '@testing-library/user-event';
import { KanbanCard } from './KanbanCard';
import type { KanbanTask } from './types';

// Cleanup after each test
afterEach(() => {
  cleanup();
});

// Mock framer-motion to avoid animation issues in tests
vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: any) => <div {...props}>{children}</div>,
    button: ({ children, ...props }: any) => <button {...props}>{children}</button>,
  },
  AnimatePresence: ({ children }: any) => <>{children}</>,
}));

// Mock @dnd-kit to avoid drag-and-drop setup complexity
vi.mock('@dnd-kit/sortable', () => ({
  useSortable: () => ({
    attributes: {},
    listeners: {},
    setNodeRef: vi.fn(),
    transform: null,
    transition: null,
    isDragging: false,
  }),
}));

describe('KanbanCard - Source Link Navigation', () => {
  const baseTask: KanbanTask = {
    id: 'task-1',
    title: 'Test Task',
    description: 'Test description',
    status: 'pending',
    priority: 'medium',
    createdAt: new Date().toISOString(),
  };

  const defaultProps = {
    onClick: vi.fn(),
    isSelected: false,
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Source Links - Plan', () => {
    it('renders Plan source link when planId is present in metadata', () => {
      const taskWithPlan: KanbanTask = {
        ...baseTask,
        metadata: {
          planId: 'plan-123',
        },
      };

      render(<KanbanCard task={taskWithPlan} {...defaultProps} />);

      const planLink = screen.getByTitle(/View source Plan: plan-123/);
      expect(planLink).toBeTruthy();
      expect(planLink.getAttribute('href')).toBe('/plan/plan-123');
      expect(screen.getByText('Plan')).toBeTruthy();
    });

    it('navigates to Plan page when Plan link is clicked', async () => {
      const taskWithPlan: KanbanTask = {
        ...baseTask,
        metadata: {
          planId: 'plan-456',
        },
      };

      render(<KanbanCard task={taskWithPlan} {...defaultProps} />);

      const planLink = screen.getByTitle(/View source Plan: plan-456/);
      expect(planLink.getAttribute('href')).toBe('/plan/plan-456');

      // Verify link is clickable and stops propagation
      const clickEvent = new MouseEvent('click', { bubbles: true });
      const stopPropagationSpy = vi.spyOn(clickEvent, 'stopPropagation');
      planLink.dispatchEvent(clickEvent);

      expect(stopPropagationSpy).toHaveBeenCalled();
    });

    it('does not render Plan link when planId is missing', () => {
      const taskWithoutPlan: KanbanTask = {
        ...baseTask,
        metadata: {
          sourceDiscussionId: 'discussion-123',
        },
      };

      render(<KanbanCard task={taskWithoutPlan} {...defaultProps} />);

      const planLink = screen.queryByText('Plan');
      expect(planLink).toBeNull();
    });
  });

  describe('Source Links - Discussion', () => {
    it('renders Discussion source link when sourceDiscussionId is present', () => {
      const taskWithDiscussion: KanbanTask = {
        ...baseTask,
        metadata: {
          sourceDiscussionId: 'discussion-789',
        },
      };

      render(<KanbanCard task={taskWithDiscussion} {...defaultProps} />);

      const discussionLink = screen.getByTitle(/View source Discussion: discussion-789/);
      expect(discussionLink).toBeTruthy();
      expect(discussionLink.getAttribute('href')).toBe('/discussion?sessionId=discussion-789');
      expect(screen.getByText('Discussion')).toBeTruthy();
    });

    it('navigates to Discussion page with correct sessionId query parameter', async () => {
      const taskWithDiscussion: KanbanTask = {
        ...baseTask,
        metadata: {
          sourceDiscussionId: 'session-abc',
        },
      };

      render(<KanbanCard task={taskWithDiscussion} {...defaultProps} />);

      const discussionLink = screen.getByTitle(/View source Discussion: session-abc/);
      expect(discussionLink.getAttribute('href')).toBe('/discussion?sessionId=session-abc');

      // Verify link stops event propagation
      const clickEvent = new MouseEvent('click', { bubbles: true });
      const stopPropagationSpy = vi.spyOn(clickEvent, 'stopPropagation');
      discussionLink.dispatchEvent(clickEvent);

      expect(stopPropagationSpy).toHaveBeenCalled();
    });

    it('does not render Discussion link when sourceDiscussionId is missing', () => {
      const taskWithoutDiscussion: KanbanTask = {
        ...baseTask,
        metadata: {
          planId: 'plan-123',
        },
      };

      render(<KanbanCard task={taskWithoutDiscussion} {...defaultProps} />);

      const discussionLink = screen.queryByText('Discussion');
      expect(discussionLink).toBeNull();
    });
  });

  describe('Source Links - Collaboration', () => {
    it('renders Collaboration source link when collaborationSessionId is present', () => {
      const taskWithCollab: KanbanTask = {
        ...baseTask,
        metadata: {
          collaborationSessionId: 'collab-xyz',
        },
      };

      render(<KanbanCard task={taskWithCollab} {...defaultProps} />);

      const collabLink = screen.getByTitle(/View Collaboration session: collab-xyz/);
      expect(collabLink).toBeTruthy();
      expect(collabLink.getAttribute('href')).toBe('/discussion?sessionId=collab-xyz');
      expect(screen.getByText('Collab')).toBeTruthy();
    });

    it('navigates to Discussion page for Collaboration session', async () => {
      const taskWithCollab: KanbanTask = {
        ...baseTask,
        metadata: {
          collaborationSessionId: 'collab-session-1',
        },
      };

      render(<KanbanCard task={taskWithCollab} {...defaultProps} />);

      const collabLink = screen.getByTitle(/View Collaboration session: collab-session-1/);
      expect(collabLink.getAttribute('href')).toBe('/discussion?sessionId=collab-session-1');
    });

    it('does not render Collaboration link when collaborationSessionId is missing', () => {
      const taskWithoutCollab: KanbanTask = {
        ...baseTask,
        metadata: {
          planId: 'plan-123',
        },
      };

      render(<KanbanCard task={taskWithoutCollab} {...defaultProps} />);

      const collabLink = screen.queryByText('Collab');
      expect(collabLink).toBeNull();
    });
  });

  describe('Source Links - Multiple Sources', () => {
    it('renders all source links when all metadata is present', () => {
      const taskWithAllSources: KanbanTask = {
        ...baseTask,
        metadata: {
          planId: 'plan-multi',
          sourceDiscussionId: 'discussion-multi',
          collaborationSessionId: 'collab-multi',
        },
      };

      render(<KanbanCard task={taskWithAllSources} {...defaultProps} />);

      expect(screen.getByText('Plan')).toBeTruthy();
      expect(screen.getByText('Discussion')).toBeTruthy();
      expect(screen.getByText('Collab')).toBeTruthy();
      expect(screen.getByText('Source:')).toBeTruthy();
    });

    it('renders only available source links', () => {
      const taskWithTwoSources: KanbanTask = {
        ...baseTask,
        metadata: {
          planId: 'plan-partial',
          sourceDiscussionId: 'discussion-partial',
        },
      };

      render(<KanbanCard task={taskWithTwoSources} {...defaultProps} />);

      expect(screen.getByText('Plan')).toBeTruthy();
      expect(screen.getByText('Discussion')).toBeTruthy();
      expect(screen.queryByText('Collab')).toBeNull();
    });

    it('does not render Source section when no source links are available', () => {
      const taskWithNoSources: KanbanTask = {
        ...baseTask,
        metadata: {
          someOtherData: 'value',
        },
      };

      render(<KanbanCard task={taskWithNoSources} {...defaultProps} />);

      expect(screen.queryByText('Source:')).toBeNull();
      expect(screen.queryByText('Plan')).toBeNull();
      expect(screen.queryByText('Discussion')).toBeNull();
      expect(screen.queryByText('Collab')).toBeNull();
    });
  });

  describe('Source Links - Event Handling', () => {
    it('prevents card click event when clicking source links', async () => {
      const onClickSpy = vi.fn();
      const taskWithPlan: KanbanTask = {
        ...baseTask,
        metadata: {
          planId: 'plan-event-test',
        },
      };

      render(<KanbanCard task={taskWithPlan} onClick={onClickSpy} />);

      const planLink = screen.getByTitle(/View source Plan: plan-event-test/);
      await userEvent.click(planLink);

      // Card onClick should not be called when clicking source link
      expect(onClickSpy).not.toHaveBeenCalled();
    });

    it('stops propagation on source link click', () => {
      const taskWithDiscussion: KanbanTask = {
        ...baseTask,
        metadata: {
          sourceDiscussionId: 'discussion-propagation',
        },
      };

      render(<KanbanCard task={taskWithDiscussion} {...defaultProps} />);

      const discussionLink = screen.getByTitle(/View source Discussion: discussion-propagation/);
      const clickEvent = new MouseEvent('click', { bubbles: true, cancelable: true });
      const stopPropagationSpy = vi.spyOn(clickEvent, 'stopPropagation');

      discussionLink.dispatchEvent(clickEvent);

      expect(stopPropagationSpy).toHaveBeenCalled();
    });
  });

  describe('Source Links - Visual Styling', () => {
    it('renders Plan link with purple styling', () => {
      const taskWithPlan: KanbanTask = {
        ...baseTask,
        metadata: {
          planId: 'plan-style',
        },
      };

      render(<KanbanCard task={taskWithPlan} {...defaultProps} />);

      const planLink = screen.getByTitle(/View source Plan: plan-style/);
      const className = planLink.className;

      expect(className).toContain('purple');
    });

    it('renders Discussion link with blue styling', () => {
      const taskWithDiscussion: KanbanTask = {
        ...baseTask,
        metadata: {
          sourceDiscussionId: 'discussion-style',
        },
      };

      render(<KanbanCard task={taskWithDiscussion} {...defaultProps} />);

      const discussionLink = screen.getByTitle(/View source Discussion: discussion-style/);
      const className = discussionLink.className;

      expect(className).toContain('blue');
    });

    it('renders Collaboration link with teal styling', () => {
      const taskWithCollab: KanbanTask = {
        ...baseTask,
        metadata: {
          collaborationSessionId: 'collab-style',
        },
      };

      render(<KanbanCard task={taskWithCollab} {...defaultProps} />);

      const collabLink = screen.getByTitle(/View Collaboration session: collab-style/);
      const className = collabLink.className;

      expect(className).toContain('teal');
    });

    it('renders source links with icons', () => {
      const taskWithAllSources: KanbanTask = {
        ...baseTask,
        metadata: {
          planId: 'plan-icon',
          sourceDiscussionId: 'discussion-icon',
          collaborationSessionId: 'collab-icon',
        },
      };

      const { container } = render(<KanbanCard task={taskWithAllSources} {...defaultProps} />);

      // Check that icons (SVG elements) are rendered within the source section
      const sourceSection = container.querySelector('[class*="border-t"]');
      const icons = sourceSection?.querySelectorAll('svg');

      expect(icons?.length).toBeGreaterThanOrEqual(3); // At least 3 icons for Plan, Discussion, Collab
    });
  });

  describe('Source Links - Edge Cases', () => {
    it('handles undefined metadata gracefully', () => {
      const taskNoMetadata: KanbanTask = {
        ...baseTask,
        metadata: undefined,
      };

      render(<KanbanCard task={taskNoMetadata} {...defaultProps} />);

      expect(screen.queryByText('Source:')).toBeNull();
    });

    it('handles empty metadata object', () => {
      const taskEmptyMetadata: KanbanTask = {
        ...baseTask,
        metadata: {},
      };

      render(<KanbanCard task={taskEmptyMetadata} {...defaultProps} />);

      expect(screen.queryByText('Source:')).toBeNull();
    });

    it('handles null values in metadata', () => {
      const taskNullMetadata: KanbanTask = {
        ...baseTask,
        metadata: {
          planId: null as any,
          sourceDiscussionId: null as any,
          collaborationSessionId: null as any,
        },
      };

      render(<KanbanCard task={taskNullMetadata} {...defaultProps} />);

      expect(screen.queryByText('Source:')).toBeNull();
    });

    it('handles empty string values in metadata', () => {
      const taskEmptyStrings: KanbanTask = {
        ...baseTask,
        metadata: {
          planId: '',
          sourceDiscussionId: '',
          collaborationSessionId: '',
        },
      };

      render(<KanbanCard task={taskEmptyStrings} {...defaultProps} />);

      expect(screen.queryByText('Source:')).toBeNull();
    });

    it('renders correct href for special characters in IDs', () => {
      const taskSpecialChars: KanbanTask = {
        ...baseTask,
        metadata: {
          planId: 'plan-123-abc_def',
          sourceDiscussionId: 'session_2024-01-01_test',
        },
      };

      render(<KanbanCard task={taskSpecialChars} {...defaultProps} />);

      const planLink = screen.getByTitle(/View source Plan: plan-123-abc_def/);
      const discussionLink = screen.getByTitle(/View source Discussion: session_2024-01-01_test/);

      expect(planLink.getAttribute('href')).toBe('/plan/plan-123-abc_def');
      expect(discussionLink.getAttribute('href')).toBe('/discussion?sessionId=session_2024-01-01_test');
    });
  });

  describe('KanbanCard - Basic Functionality', () => {
    it('renders task title and description', () => {
      render(<KanbanCard task={baseTask} {...defaultProps} />);

      expect(screen.getByText('Test Task')).toBeTruthy();
      expect(screen.getByText('Test description')).toBeTruthy();
    });

    it('calls onClick when card is clicked', async () => {
      const onClickSpy = vi.fn();

      render(<KanbanCard task={baseTask} onClick={onClickSpy} />);

      const card = screen.getByText('Test Task').closest('div');
      if (card) {
        await userEvent.click(card);
        expect(onClickSpy).toHaveBeenCalled();
      }
    });

    it('displays priority border based on task priority', () => {
      const criticalTask: KanbanTask = {
        ...baseTask,
        priority: 'critical',
      };

      const { container } = render(<KanbanCard task={criticalTask} {...defaultProps} />);

      const card = container.querySelector('[class*="border-l-red"]');
      expect(card).toBeTruthy();
    });

    it('shows phase information when available', () => {
      const taskWithPhase: KanbanTask = {
        ...baseTask,
        phaseIndex: 2,
        metadata: {
          executionSequence: {
            orderInPhase: 3,
          },
        },
      };

      render(<KanbanCard task={taskWithPhase} {...defaultProps} />);

      expect(screen.getByText(/P2/)).toBeTruthy();
      expect(screen.getByText(/#3/)).toBeTruthy();
    });
  });

  describe('KanbanCard - AI Assignment Display (9 AIs)', () => {
    it('displays Auto-assign when no AI is assigned', () => {
      const taskNoAI: KanbanTask = {
        ...baseTask,
        assignedTo: undefined,
      };

      render(<KanbanCard task={taskNoAI} {...defaultProps} />);

      expect(screen.getByText('Auto-assign')).toBeTruthy();
    });

    it('displays Claude Code AI assignment correctly', () => {
      const taskWithClaudeCode: KanbanTask = {
        ...baseTask,
        assignedTo: 'claude-code',
      };

      render(<KanbanCard task={taskWithClaudeCode} {...defaultProps} />);

      expect(screen.getByText('Claude Code')).toBeTruthy();
      expect(screen.getByText('🤖')).toBeTruthy();
    });

    it('displays OpenCode AI assignment correctly', () => {
      const taskWithOpenCode: KanbanTask = {
        ...baseTask,
        assignedTo: 'opencode',
      };

      render(<KanbanCard task={taskWithOpenCode} {...defaultProps} />);

      expect(screen.getByText('OpenCode')).toBeTruthy();
      expect(screen.getByText('🚀')).toBeTruthy();
    });

    it('displays Gemini AI assignment correctly', () => {
      const taskWithGemini: KanbanTask = {
        ...baseTask,
        assignedTo: 'gemini',
      };

      render(<KanbanCard task={taskWithGemini} {...defaultProps} />);

      expect(screen.getByText('Gemini')).toBeTruthy();
      expect(screen.getByText('💎')).toBeTruthy();
    });

    it('displays Gemini API AI assignment correctly', () => {
      const taskWithGeminiAPI: KanbanTask = {
        ...baseTask,
        assignedTo: 'gemini-api',
      };

      render(<KanbanCard task={taskWithGeminiAPI} {...defaultProps} />);

      expect(screen.getByText('Gemini API')).toBeTruthy();
      expect(screen.getByText('🔷')).toBeTruthy();
    });

    it('displays Codex AI assignment correctly', () => {
      const taskWithCodex: KanbanTask = {
        ...baseTask,
        assignedTo: 'codex',
      };

      render(<KanbanCard task={taskWithCodex} {...defaultProps} />);

      expect(screen.getByText('OpenAI Codex')).toBeTruthy();
      expect(screen.getByText('🧬')).toBeTruthy();
    });

    it('displays Aider AI assignment correctly', () => {
      const taskWithAider: KanbanTask = {
        ...baseTask,
        assignedTo: 'aider',
      };

      render(<KanbanCard task={taskWithAider} {...defaultProps} />);

      expect(screen.getByText('Aider')).toBeTruthy();
      expect(screen.getByText('🔧')).toBeTruthy();
    });

    it('displays Cursor Agent AI assignment correctly', () => {
      const taskWithCursor: KanbanTask = {
        ...baseTask,
        assignedTo: 'cursor-agent',
      };

      render(<KanbanCard task={taskWithCursor} {...defaultProps} />);

      expect(screen.getByText('Cursor')).toBeTruthy();
      expect(screen.getByText('📝')).toBeTruthy();
    });

    it('displays Copilot AI assignment correctly', () => {
      const taskWithCopilot: KanbanTask = {
        ...baseTask,
        assignedTo: 'copilot',
      };

      render(<KanbanCard task={taskWithCopilot} {...defaultProps} />);

      expect(screen.getByText('Copilot')).toBeTruthy();
      expect(screen.getByText('✈️')).toBeTruthy();
    });

    it('displays Ollama AI assignment correctly', () => {
      const taskWithOllama: KanbanTask = {
        ...baseTask,
        assignedTo: 'ollama',
      };

      render(<KanbanCard task={taskWithOllama} {...defaultProps} />);

      expect(screen.getByText('Ollama')).toBeTruthy();
      expect(screen.getByText('🦙')).toBeTruthy();
    });

    it('verifies all 9 AI providers are supported', () => {
      const aiProviders: Array<{ id: any; name: string; icon: string }> = [
        { id: 'claude-code', name: 'Claude Code', icon: '🤖' },
        { id: 'opencode', name: 'OpenCode', icon: '🚀' },
        { id: 'gemini', name: 'Gemini', icon: '💎' },
        { id: 'gemini-api', name: 'Gemini API', icon: '🔷' },
        { id: 'codex', name: 'OpenAI Codex', icon: '🧬' },
        { id: 'aider', name: 'Aider', icon: '🔧' },
        { id: 'cursor-agent', name: 'Cursor', icon: '📝' },
        { id: 'copilot', name: 'Copilot', icon: '✈️' },
        { id: 'ollama', name: 'Ollama', icon: '🦙' },
      ];

      expect(aiProviders.length).toBe(9);

      // Verify each AI can be rendered
      aiProviders.forEach(({ id, name, icon }) => {
        const task: KanbanTask = {
          ...baseTask,
          assignedTo: id,
          title: `Task for ${name}`,
        };

        const { unmount } = render(<KanbanCard task={task} {...defaultProps} />);

        expect(screen.getByText(name)).toBeTruthy();
        expect(screen.getByText(icon)).toBeTruthy();

        unmount();
      });
    });
  });
});
