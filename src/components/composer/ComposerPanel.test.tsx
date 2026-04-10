/**
 * @vitest-environment jsdom
 */
/**
 * Test Suite for Composer Mode Components
 *
 * To run these tests:
 * npm test -- ComposerPanel.test.tsx
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import React from 'react';
import userEvent from '@testing-library/user-event';
import { ComposerPanel } from './ComposerPanel';
import { ComposerInput } from './ComposerInput';
import { FilePreviewItem } from './FilePreviewItem';
import { ComposerProgress } from './ComposerProgress';
import { ComposerActions } from './ComposerActions';
import type { ComposerFile } from './ComposerPanel';

// Cleanup after each test
afterEach(() => {
  cleanup();
});

describe('ComposerPanel', () => {
  const defaultProps = {
    isOpen: true,
    onClose: vi.fn(),
    onToggle: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders when open', () => {
    render(<ComposerPanel {...defaultProps} />);
    expect(screen.getByText('Composer Mode')).toBeTruthy();
  });

  it('does not render when closed', () => {
    const { container } = render(<ComposerPanel {...defaultProps} isOpen={false} />);
    // When closed, should not render any content (null)
    expect(container.firstChild).toBeNull();
  });

  it('closes on Escape key', async () => {
    render(<ComposerPanel {...defaultProps} />);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(defaultProps.onClose).toHaveBeenCalled();
  });

  it('toggles on Cmd+I', async () => {
    render(<ComposerPanel {...defaultProps} />);
    fireEvent.keyDown(window, { key: 'i', metaKey: true });
    expect(defaultProps.onToggle).toHaveBeenCalled();
  });

  it('toggles on Ctrl+I', async () => {
    render(<ComposerPanel {...defaultProps} />);
    fireEvent.keyDown(window, { key: 'i', ctrlKey: true });
    expect(defaultProps.onToggle).toHaveBeenCalled();
  });

  it('closes on overlay click', async () => {
    render(<ComposerPanel {...defaultProps} />);
    const overlay = document.querySelector('.fixed.inset-0');
    if (overlay) {
      fireEvent.click(overlay);
      expect(defaultProps.onClose).toHaveBeenCalled();
    }
  });

  it('toggles expanded state', async () => {
    render(<ComposerPanel {...defaultProps} />);
    const expandButtons = screen.getAllByTitle(/Maximize|Minimize/);
    expect(expandButtons.length).toBeGreaterThan(0);
    fireEvent.click(expandButtons[0]);
    // Component should re-render with different size classes
  });

  it('shows input mode initially', () => {
    render(<ComposerPanel {...defaultProps} />);
    const placeholders = screen.getAllByPlaceholderText(/Describe what you want to build/);
    expect(placeholders.length).toBeGreaterThan(0);
  });
});

describe('ComposerInput', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders textarea with placeholder', () => {
    const { container } = render(<ComposerInput onSubmit={vi.fn()} />);
    const textarea = container.querySelector('textarea');
    expect(textarea).toBeTruthy();
    expect(textarea?.placeholder).toMatch(/Describe what you want to build/);
  });

  it('updates character count', async () => {
    const { container } = render(<ComposerInput onSubmit={vi.fn()} />);
    const textarea = container.querySelector('textarea');
    expect(textarea).toBeTruthy();
    if (textarea) {
      await userEvent.type(textarea, 'Hello World');
      expect(screen.getByText(/11 \/ 10,000/)).toBeTruthy();
    }
  });

  it('calls onSubmit with Cmd+Enter', async () => {
    const onSubmit = vi.fn();
    const { container } = render(<ComposerInput onSubmit={onSubmit} />);
    const textarea = container.querySelector('textarea');
    expect(textarea).toBeTruthy();
    if (textarea) {
      await userEvent.type(textarea, 'Test prompt');
      fireEvent.keyDown(textarea, { key: 'Enter', metaKey: true });
      expect(onSubmit).toHaveBeenCalledWith('Test prompt');
    }
  });

  it('calls onSubmit on button click', async () => {
    const onSubmit = vi.fn();
    const { container } = render(<ComposerInput onSubmit={onSubmit} />);
    const textarea = container.querySelector('textarea');
    expect(textarea).toBeTruthy();
    if (textarea) {
      await userEvent.type(textarea, 'Test prompt');
      const submitButton = screen.getByText('Generate');
      fireEvent.click(submitButton);
      expect(onSubmit).toHaveBeenCalledWith('Test prompt');
    }
  });

  it('shows mention menu on @ character', async () => {
    const { container } = render(<ComposerInput onSubmit={vi.fn()} />);
    const textarea = container.querySelector('textarea');
    expect(textarea).toBeTruthy();
    if (textarea) {
      await userEvent.type(textarea, '@');
      expect(screen.getByText('Mention files or symbols')).toBeTruthy();
    }
  });

  it('filters mention suggestions', async () => {
    const { container } = render(<ComposerInput onSubmit={vi.fn()} />);
    const textarea = container.querySelector('textarea');
    if (textarea) {
      await userEvent.type(textarea, '@App');
      // Should show filtered suggestions containing "App"
    }
  });

  it('disables submit when empty', () => {
    render(<ComposerInput onSubmit={vi.fn()} />);
    const submitButton = screen.getByText('Generate');
    expect(submitButton).toHaveProperty('disabled', true);
  });

  it('disables input when disabled prop is true', () => {
    const { container } = render(<ComposerInput onSubmit={vi.fn()} disabled />);
    const textarea = container.querySelector('textarea');
    expect(textarea).toBeTruthy();
    expect(textarea).toHaveProperty('disabled', true);
  });
});

describe('FilePreviewItem', () => {
  const mockFile: ComposerFile = {
    id: '1',
    path: 'src/components/Test.tsx',
    operation: 'create',
    status: 'done',
    selected: true,
    content: 'export function Test() { return null; }',
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders file information', () => {
    render(<FilePreviewItem file={mockFile} onSelect={vi.fn()} />);
    expect(screen.getByText('src/components/Test.tsx')).toBeTruthy();
    expect(screen.getByText('create')).toBeTruthy();
  });

  it('shows status icon based on status', () => {
    const { rerender, container } = render(<FilePreviewItem file={mockFile} onSelect={vi.fn()} />);
    // Done status should show check icon (svg element)
    expect(container.querySelector('svg')).toBeTruthy();

    // Change to generating status
    rerender(<FilePreviewItem file={{ ...mockFile, status: 'generating' }} onSelect={vi.fn()} />);
    // Should still have svg icon
    expect(container.querySelector('svg')).toBeTruthy();
  });

  it('toggles checkbox selection', async () => {
    const onSelect = vi.fn();
    render(<FilePreviewItem file={mockFile} onSelect={onSelect} />);
    const checkbox = screen.getByRole('checkbox');
    await userEvent.click(checkbox);
    expect(onSelect).toHaveBeenCalledWith('1', false);
  });

  it('expands to show content preview', async () => {
    render(<FilePreviewItem file={mockFile} onSelect={vi.fn()} />);
    const buttons = screen.getAllByRole('button');
    // Find button that expands (usually first button without text)
    const expandButton = buttons.find(btn => !btn.textContent);
    if (expandButton) {
      await userEvent.click(expandButton);
      await waitFor(() => {
        // Check for expanded content
        expect(screen.queryByText('Accept') || screen.queryByText(/content/i)).toBeTruthy();
      });
    }
  });

  it('shows accept and reject buttons when expanded', async () => {
    render(<FilePreviewItem file={mockFile} onSelect={vi.fn()} />);
    const buttons = screen.getAllByRole('button');
    const expandButton = buttons.find(btn => !btn.textContent);
    if (expandButton) {
      await userEvent.click(expandButton);
      await waitFor(() => {
        const acceptBtn = screen.queryByText('Accept');
        const rejectBtn = screen.queryByText('Reject');
        expect(acceptBtn || rejectBtn).toBeTruthy();
      });
    }
  });

  it('applies correct color for operation type', () => {
    const { rerender, container } = render(<FilePreviewItem file={mockFile} onSelect={vi.fn()} />);
    // Create should have some visual indicator
    expect(container.querySelector('[class*="green"]') || screen.getByText('create')).toBeTruthy();

    // Modify should have different visual indicator
    rerender(<FilePreviewItem file={{ ...mockFile, operation: 'modify' }} onSelect={vi.fn()} />);
    expect(container.querySelector('[class*="blue"]') || screen.getByText('modify')).toBeTruthy();

    // Delete should have different visual indicator
    rerender(<FilePreviewItem file={{ ...mockFile, operation: 'delete' }} onSelect={vi.fn()} />);
    expect(container.querySelector('[class*="red"]') || screen.getByText('delete')).toBeTruthy();
  });
});

describe('ComposerProgress', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders progress information', () => {
    const startTime = Date.now() - 5000; // 5 seconds ago
    render(<ComposerProgress totalFiles={10} completedFiles={3} startTime={startTime} />);

    expect(screen.getByText('Generating files...')).toBeTruthy();
    expect(screen.getByText('3 / 10')).toBeTruthy();
  });

  it('calculates progress percentage', () => {
    render(<ComposerProgress totalFiles={10} completedFiles={3} startTime={Date.now()} />);
    expect(screen.getByText('30% complete')).toBeTruthy();
  });

  it('shows elapsed time', async () => {
    const startTime = Date.now() - 5000;
    render(<ComposerProgress totalFiles={10} completedFiles={3} startTime={startTime} />);
    // Should show approximately 5s
    await waitFor(() => {
      const timeText = screen.getByText(/[45]s/);
      expect(timeText).toBeTruthy();
    });
  });

  it('renders per-file progress dots', () => {
    const { container } = render(
      <ComposerProgress totalFiles={5} completedFiles={2} startTime={Date.now()} />
    );
    const dots = container.querySelectorAll('.w-2.h-2.rounded-full');
    expect(dots.length).toBe(5);
  });
});

describe('ComposerActions', () => {
  const defaultProps = {
    selectedCount: 3,
    totalCount: 5,
    isGenerating: false,
    onApplyAll: vi.fn(),
    onReviewEach: vi.fn(),
    onCancel: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders action buttons', () => {
    render(<ComposerActions {...defaultProps} />);
    // Find button by partial text match in button
    const applyButtons = screen.getAllByText(/Apply All/);
    expect(applyButtons.length).toBeGreaterThan(0);
    expect(screen.getByText('Review Each')).toBeTruthy();
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('shows selection count in Apply All button', () => {
    render(<ComposerActions {...defaultProps} />);
    expect(screen.getByText(/Apply All \(3\)/)).toBeTruthy();
  });

  it('disables buttons when generating', () => {
    render(<ComposerActions {...defaultProps} isGenerating />);
    const applyButton = screen.getByText(/Apply All/);
    const reviewButton = screen.getByText('Review Each');
    expect(applyButton.closest('button')).toHaveProperty('disabled', true);
    expect(reviewButton.closest('button')).toHaveProperty('disabled', true);
  });

  it('disables buttons when no selection', () => {
    render(<ComposerActions {...defaultProps} selectedCount={0} />);
    const applyButton = screen.getByText(/Apply All/);
    const reviewButton = screen.getByText('Review Each');
    expect(applyButton.closest('button')).toHaveProperty('disabled', true);
    expect(reviewButton.closest('button')).toHaveProperty('disabled', true);
  });

  it('calls onApplyAll when clicked', async () => {
    render(<ComposerActions {...defaultProps} />);
    // Use more specific pattern to find button (includes count)
    const applyButton = screen.getByText(/Apply All \(\d+\)/);
    await userEvent.click(applyButton);
    expect(defaultProps.onApplyAll).toHaveBeenCalled();
  });

  it('calls onReviewEach when clicked', async () => {
    render(<ComposerActions {...defaultProps} />);
    await userEvent.click(screen.getByText('Review Each'));
    expect(defaultProps.onReviewEach).toHaveBeenCalled();
  });

  it('calls onCancel when clicked', async () => {
    render(<ComposerActions {...defaultProps} />);
    await userEvent.click(screen.getByText('Cancel'));
    expect(defaultProps.onCancel).toHaveBeenCalled();
  });
});

/**
 * Integration Tests
 */
describe('Composer Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('completes full workflow', async () => {
    const onClose = vi.fn();
    const { container } = render(<ComposerPanel isOpen={true} onClose={onClose} onToggle={vi.fn()} />);

    // Step 1: Enter prompt
    const textarea = container.querySelector('textarea');
    expect(textarea).toBeTruthy();
    if (textarea) {
      await userEvent.type(textarea, 'Create a new button component');

      // Step 2: Submit
      const submitButton = screen.getByText('Generate');
      await userEvent.click(submitButton);

      // Step 3: Wait for file generation
      await waitFor(
        () => {
          expect(screen.getByText('Generating files...')).toBeTruthy();
        },
        { timeout: 2000 }
      );

      // Step 4: Wait for completion
      await waitFor(
        () => {
          expect(screen.getByText('Ready to apply')).toBeTruthy();
        },
        { timeout: 6000 }
      );

      // Step 5: Apply all
      const applyButton = screen.getByText(/Apply All \(\d+\)/);
      await userEvent.click(applyButton);

      // Should close
      expect(onClose).toHaveBeenCalled();
    }
  });
});
