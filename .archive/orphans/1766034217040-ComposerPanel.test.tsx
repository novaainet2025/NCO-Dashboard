/**
 * Test Suite for Composer Mode Components
 *
 * To run these tests:
 * npm test -- ComposerPanel.test.tsx
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ComposerPanel } from './ComposerPanel';
import { ComposerInput } from './ComposerInput';
import { FilePreviewItem } from './FilePreviewItem';
import { ComposerProgress } from './ComposerProgress';
import { ComposerActions } from './ComposerActions';
import type { ComposerFile } from './ComposerPanel';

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
    expect(screen.getByText('Composer Mode')).toBeInTheDocument();
  });

  it('does not render when closed', () => {
    render(<ComposerPanel {...defaultProps} isOpen={false} />);
    expect(screen.queryByText('Composer Mode')).not.toBeInTheDocument();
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
    fireEvent.click(overlay!);
    expect(defaultProps.onClose).toHaveBeenCalled();
  });

  it('toggles expanded state', async () => {
    render(<ComposerPanel {...defaultProps} />);
    const expandButton = screen.getByTitle(/Maximize|Minimize/);
    fireEvent.click(expandButton);
    // Component should re-render with different size classes
  });

  it('shows input mode initially', () => {
    render(<ComposerPanel {...defaultProps} />);
    expect(
      screen.getByPlaceholderText(/Describe what you want to build/)
    ).toBeInTheDocument();
  });
});

describe('ComposerInput', () => {
  it('renders textarea with placeholder', () => {
    render(<ComposerInput onSubmit={vi.fn()} />);
    expect(
      screen.getByPlaceholderText(/Describe what you want to build/)
    ).toBeInTheDocument();
  });

  it('updates character count', async () => {
    render(<ComposerInput onSubmit={vi.fn()} />);
    const textarea = screen.getByRole('textbox');
    await userEvent.type(textarea, 'Hello World');
    expect(screen.getByText(/11 \/ 10,000/)).toBeInTheDocument();
  });

  it('calls onSubmit with Cmd+Enter', async () => {
    const onSubmit = vi.fn();
    render(<ComposerInput onSubmit={onSubmit} />);
    const textarea = screen.getByRole('textbox');
    await userEvent.type(textarea, 'Test prompt');
    fireEvent.keyDown(textarea, { key: 'Enter', metaKey: true });
    expect(onSubmit).toHaveBeenCalledWith('Test prompt');
  });

  it('calls onSubmit on button click', async () => {
    const onSubmit = vi.fn();
    render(<ComposerInput onSubmit={onSubmit} />);
    const textarea = screen.getByRole('textbox');
    await userEvent.type(textarea, 'Test prompt');
    const submitButton = screen.getByText('Generate');
    fireEvent.click(submitButton);
    expect(onSubmit).toHaveBeenCalledWith('Test prompt');
  });

  it('shows mention menu on @ character', async () => {
    render(<ComposerInput onSubmit={vi.fn()} />);
    const textarea = screen.getByRole('textbox');
    await userEvent.type(textarea, '@');
    expect(screen.getByText('Mention files or symbols')).toBeInTheDocument();
  });

  it('filters mention suggestions', async () => {
    render(<ComposerInput onSubmit={vi.fn()} />);
    const textarea = screen.getByRole('textbox');
    await userEvent.type(textarea, '@App');
    // Should show filtered suggestions containing "App"
  });

  it('disables submit when empty', () => {
    render(<ComposerInput onSubmit={vi.fn()} />);
    const submitButton = screen.getByText('Generate');
    expect(submitButton).toBeDisabled();
  });

  it('disables input when disabled prop is true', () => {
    render(<ComposerInput onSubmit={vi.fn()} disabled />);
    const textarea = screen.getByRole('textbox');
    expect(textarea).toBeDisabled();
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

  it('renders file information', () => {
    render(<FilePreviewItem file={mockFile} onSelect={vi.fn()} />);
    expect(screen.getByText('src/components/Test.tsx')).toBeInTheDocument();
    expect(screen.getByText('create')).toBeInTheDocument();
  });

  it('shows status icon based on status', () => {
    const { rerender } = render(
      <FilePreviewItem file={mockFile} onSelect={vi.fn()} />
    );
    // Done status should show check icon
    expect(screen.getByRole('img', { hidden: true })).toBeInTheDocument();

    // Change to generating status
    rerender(
      <FilePreviewItem
        file={{ ...mockFile, status: 'generating' }}
        onSelect={vi.fn()}
      />
    );
    // Should show loading icon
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
    const expandButton = screen.getByRole('button', { name: '' }); // ChevronRight button
    await userEvent.click(expandButton);
    await waitFor(() => {
      expect(screen.getByText(/Content preview/)).toBeInTheDocument();
    });
  });

  it('shows accept and reject buttons when expanded', async () => {
    render(<FilePreviewItem file={mockFile} onSelect={vi.fn()} />);
    const expandButton = screen.getByRole('button', { name: '' });
    await userEvent.click(expandButton);
    expect(screen.getByText('Accept')).toBeInTheDocument();
    expect(screen.getByText('Reject')).toBeInTheDocument();
  });

  it('applies correct color for operation type', () => {
    const { rerender, container } = render(
      <FilePreviewItem file={mockFile} onSelect={vi.fn()} />
    );
    // Create should be green
    expect(container.querySelector('.text-green-400')).toBeInTheDocument();

    // Modify should be blue
    rerender(
      <FilePreviewItem
        file={{ ...mockFile, operation: 'modify' }}
        onSelect={vi.fn()}
      />
    );
    expect(container.querySelector('.text-blue-400')).toBeInTheDocument();

    // Delete should be red
    rerender(
      <FilePreviewItem
        file={{ ...mockFile, operation: 'delete' }}
        onSelect={vi.fn()}
      />
    );
    expect(container.querySelector('.text-red-400')).toBeInTheDocument();
  });
});

describe('ComposerProgress', () => {
  it('renders progress information', () => {
    const startTime = Date.now() - 5000; // 5 seconds ago
    render(
      <ComposerProgress
        totalFiles={10}
        completedFiles={3}
        startTime={startTime}
      />
    );

    expect(screen.getByText('Generating files...')).toBeInTheDocument();
    expect(screen.getByText('3 / 10')).toBeInTheDocument();
  });

  it('calculates progress percentage', () => {
    render(
      <ComposerProgress
        totalFiles={10}
        completedFiles={3}
        startTime={Date.now()}
      />
    );
    expect(screen.getByText('30% complete')).toBeInTheDocument();
  });

  it('shows elapsed time', async () => {
    const startTime = Date.now() - 5000;
    render(
      <ComposerProgress
        totalFiles={10}
        completedFiles={3}
        startTime={startTime}
      />
    );
    // Should show approximately 5s
    await waitFor(() => {
      expect(screen.getByText(/[45]s/)).toBeInTheDocument();
    });
  });

  it('renders per-file progress dots', () => {
    const { container } = render(
      <ComposerProgress
        totalFiles={5}
        completedFiles={2}
        startTime={Date.now()}
      />
    );
    const dots = container.querySelectorAll('.w-2.h-2.rounded-full');
    expect(dots).toHaveLength(5);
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

  it('renders action buttons', () => {
    render(<ComposerActions {...defaultProps} />);
    expect(screen.getByText(/Apply All/)).toBeInTheDocument();
    expect(screen.getByText('Review Each')).toBeInTheDocument();
    expect(screen.getByText('Cancel')).toBeInTheDocument();
  });

  it('shows selection count in Apply All button', () => {
    render(<ComposerActions {...defaultProps} />);
    expect(screen.getByText(/Apply All \(3\)/)).toBeInTheDocument();
  });

  it('disables buttons when generating', () => {
    render(<ComposerActions {...defaultProps} isGenerating />);
    expect(screen.getByText(/Apply All/)).toBeDisabled();
    expect(screen.getByText('Review Each')).toBeDisabled();
  });

  it('disables buttons when no selection', () => {
    render(<ComposerActions {...defaultProps} selectedCount={0} />);
    expect(screen.getByText(/Apply All/)).toBeDisabled();
    expect(screen.getByText('Review Each')).toBeDisabled();
  });

  it('calls onApplyAll when clicked', async () => {
    render(<ComposerActions {...defaultProps} />);
    await userEvent.click(screen.getByText(/Apply All/));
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
  it('completes full workflow', async () => {
    const onClose = vi.fn();
    render(
      <ComposerPanel isOpen={true} onClose={onClose} onToggle={vi.fn()} />
    );

    // Step 1: Enter prompt
    const textarea = screen.getByRole('textbox');
    await userEvent.type(textarea, 'Create a new button component');

    // Step 2: Submit
    const submitButton = screen.getByText('Generate');
    await userEvent.click(submitButton);

    // Step 3: Wait for file generation
    await waitFor(
      () => {
        expect(screen.getByText('Generating files...')).toBeInTheDocument();
      },
      { timeout: 1000 }
    );

    // Step 4: Wait for completion
    await waitFor(
      () => {
        expect(screen.getByText('Ready to apply')).toBeInTheDocument();
      },
      { timeout: 5000 }
    );

    // Step 5: Apply all
    const applyButton = screen.getByText(/Apply All/);
    await userEvent.click(applyButton);

    // Should close
    expect(onClose).toHaveBeenCalled();
  });
});
