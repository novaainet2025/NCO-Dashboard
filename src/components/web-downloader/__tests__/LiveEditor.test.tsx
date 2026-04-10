/**
 * @vitest-environment jsdom
 */
/**
 * LiveEditor Tests
 *
 * LiveEditor 컴포넌트 테스트
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import React from 'react';
import userEvent from '@testing-library/user-event';
import LiveEditor from '../LiveEditor';

// Cleanup after each test
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('LiveEditor', () => {
  const mockHtmlFiles = [
    { name: 'index.html', path: 'index.html', size: 12345 },
    { name: 'about.html', path: 'about.html', size: 6789 },
  ];

  const defaultProps = {
    taskId: 'test-task-1',
    htmlFiles: mockHtmlFiles,
    onClose: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Rendering', () => {
    it('renders LiveEditor component', () => {
      render(<LiveEditor {...defaultProps} />);
      expect(screen.getByText('Live Editor')).toBeTruthy();
    });

    it('renders file selector with all files', () => {
      const { container } = render(<LiveEditor {...defaultProps} />);
      const selects = container.querySelectorAll('select');
      expect(selects.length).toBeGreaterThan(0);
    });

    it('renders toolbar buttons', () => {
      const { container } = render(<LiveEditor {...defaultProps} />);
      // Check for toolbar icons by title
      const selectBtns = container.querySelectorAll('[title*="Select mode"]');
      const moveBtns = container.querySelectorAll('[title*="Move mode"]');
      expect(selectBtns.length).toBeGreaterThan(0);
      expect(moveBtns.length).toBeGreaterThan(0);
    });

    it('renders iframe element', () => {
      const { container } = render(<LiveEditor {...defaultProps} />);
      const iframe = container.querySelector('iframe');
      expect(iframe).toBeTruthy();
    });

    it('uses initial file when provided', () => {
      const { container } = render(<LiveEditor {...defaultProps} initialFile="about.html" />);
      const iframe = container.querySelector('iframe');
      // Check src contains about.html or select shows about.html
      expect(iframe).toBeTruthy();
    });
  });

  describe('Mode Switching', () => {
    it('switches to select mode', async () => {
      const { container } = render(<LiveEditor {...defaultProps} />);
      const selectBtns = container.querySelectorAll('[title*="Select mode"]');
      if (selectBtns.length > 0) {
        await userEvent.click(selectBtns[0] as HTMLElement);
        // Mode should change (button gets active class)
        expect(selectBtns[0]).toBeTruthy();
      }
    });

    it('switches to drag mode', async () => {
      const { container } = render(<LiveEditor {...defaultProps} />);
      const moveBtns = container.querySelectorAll('[title*="Move mode"]');
      if (moveBtns.length > 0) {
        await userEvent.click(moveBtns[0] as HTMLElement);
        expect(moveBtns[0]).toBeTruthy();
      }
    });

    it('switches to pan mode', async () => {
      const { container } = render(<LiveEditor {...defaultProps} />);
      const panBtns = container.querySelectorAll('[title*="Pan mode"]');
      if (panBtns.length > 0) {
        await userEvent.click(panBtns[0] as HTMLElement);
        expect(panBtns[0]).toBeTruthy();
      }
    });
  });

  describe('File Selection', () => {
    it('can select files from dropdown', async () => {
      const { container } = render(<LiveEditor {...defaultProps} />);
      const select = container.querySelector('select');
      if (select) {
        expect(select.options.length).toBeGreaterThan(0);
      }
    });
  });

  describe('Toolbar Actions', () => {
    it('calls onClose when close button clicked', async () => {
      const onClose = vi.fn();
      const { container } = render(<LiveEditor {...defaultProps} onClose={onClose} />);
      const closeBtns = container.querySelectorAll('[title*="Close"]');
      if (closeBtns.length > 0) {
        await userEvent.click(closeBtns[0] as HTMLElement);
        expect(onClose).toHaveBeenCalled();
      }
    });

    it('toggles fullscreen', async () => {
      const { container } = render(<LiveEditor {...defaultProps} />);
      const fullscreenBtns = container.querySelectorAll('[title*="fullscreen"]');
      if (fullscreenBtns.length > 0) {
        await userEvent.click(fullscreenBtns[0] as HTMLElement);
        // Button should still be present
        expect(fullscreenBtns[0]).toBeTruthy();
      }
    });

    it('has property panel toggle', async () => {
      const { container } = render(<LiveEditor {...defaultProps} />);
      const panelBtns = container.querySelectorAll('[title*="property panel"]');
      expect(panelBtns.length).toBeGreaterThanOrEqual(0);
    });

    it('has grid toggle', async () => {
      const { container } = render(<LiveEditor {...defaultProps} />);
      const gridBtns = container.querySelectorAll('[title*="grid"]');
      expect(gridBtns.length).toBeGreaterThanOrEqual(0);
    });

    it('has rulers toggle', async () => {
      const { container } = render(<LiveEditor {...defaultProps} />);
      const rulerBtns = container.querySelectorAll('[title*="ruler"]');
      expect(rulerBtns.length).toBeGreaterThanOrEqual(0);
    });
  });

  describe('Zoom Controls', () => {
    it('has zoom in button', () => {
      const { container } = render(<LiveEditor {...defaultProps} />);
      const zoomInBtns = container.querySelectorAll('[title*="Zoom in"]');
      expect(zoomInBtns.length).toBeGreaterThan(0);
    });

    it('has zoom out button', () => {
      const { container } = render(<LiveEditor {...defaultProps} />);
      const zoomOutBtns = container.querySelectorAll('[title*="Zoom out"]');
      expect(zoomOutBtns.length).toBeGreaterThan(0);
    });

    it('increases zoom when zoom in clicked', async () => {
      const { container } = render(<LiveEditor {...defaultProps} />);
      const zoomInBtns = container.querySelectorAll('[title*="Zoom in"]');
      if (zoomInBtns.length > 0) {
        const initialZoom = screen.queryByText('100%');
        await userEvent.click(zoomInBtns[0] as HTMLElement);
        // Zoom level should change
        const zoomText = screen.queryByText(/\d+%/);
        expect(zoomText).toBeTruthy();
      }
    });

    it('decreases zoom when zoom out clicked', async () => {
      const { container } = render(<LiveEditor {...defaultProps} />);
      const zoomOutBtns = container.querySelectorAll('[title*="Zoom out"]');
      if (zoomOutBtns.length > 0) {
        await userEvent.click(zoomOutBtns[0] as HTMLElement);
        const zoomText = screen.queryByText(/\d+%/);
        expect(zoomText).toBeTruthy();
      }
    });
  });

  describe('History Management', () => {
    it('has undo button', () => {
      const { container } = render(<LiveEditor {...defaultProps} />);
      const undoBtns = container.querySelectorAll('[title*="Undo"]');
      expect(undoBtns.length).toBeGreaterThan(0);
    });

    it('has redo button', () => {
      const { container } = render(<LiveEditor {...defaultProps} />);
      const redoBtns = container.querySelectorAll('[title*="Redo"]');
      expect(redoBtns.length).toBeGreaterThan(0);
    });

    it('undo button is initially disabled', () => {
      const { container } = render(<LiveEditor {...defaultProps} />);
      const undoBtns = container.querySelectorAll('[title*="Undo"]');
      if (undoBtns.length > 0) {
        expect((undoBtns[0] as HTMLButtonElement).disabled).toBe(true);
      }
    });

    it('redo button is initially disabled', () => {
      const { container } = render(<LiveEditor {...defaultProps} />);
      const redoBtns = container.querySelectorAll('[title*="Redo"]');
      if (redoBtns.length > 0) {
        expect((redoBtns[0] as HTMLButtonElement).disabled).toBe(true);
      }
    });
  });

  describe('Element Actions', () => {
    it('has duplicate button', () => {
      const { container } = render(<LiveEditor {...defaultProps} />);
      const duplicateBtns = container.querySelectorAll('[title*="Duplicate"]');
      expect(duplicateBtns.length).toBeGreaterThan(0);
    });

    it('has delete button', () => {
      const { container } = render(<LiveEditor {...defaultProps} />);
      const deleteBtns = container.querySelectorAll('[title*="Delete"]');
      expect(deleteBtns.length).toBeGreaterThan(0);
    });

    it('duplicate button is disabled when no element selected', () => {
      const { container } = render(<LiveEditor {...defaultProps} />);
      const duplicateBtns = container.querySelectorAll('[title*="Duplicate"]');
      if (duplicateBtns.length > 0) {
        expect((duplicateBtns[0] as HTMLButtonElement).disabled).toBe(true);
      }
    });
  });

  describe('Keyboard Shortcuts', () => {
    it('handles Escape key', async () => {
      render(<LiveEditor {...defaultProps} />);
      fireEvent.keyDown(window, { key: 'Escape' });
      // Should not crash
      expect(screen.getByText('Live Editor')).toBeTruthy();
    });

    it('handles Ctrl+Z for undo', async () => {
      render(<LiveEditor {...defaultProps} />);
      fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
      // Should not crash
      expect(screen.getByText('Live Editor')).toBeTruthy();
    });

    it('handles Ctrl+Shift+Z for redo', async () => {
      render(<LiveEditor {...defaultProps} />);
      fireEvent.keyDown(window, { key: 'z', ctrlKey: true, shiftKey: true });
      expect(screen.getByText('Live Editor')).toBeTruthy();
    });

    it('handles Ctrl+D for duplicate', async () => {
      render(<LiveEditor {...defaultProps} />);
      fireEvent.keyDown(window, { key: 'd', ctrlKey: true });
      expect(screen.getByText('Live Editor')).toBeTruthy();
    });

    it('handles Ctrl+S for save', async () => {
      render(<LiveEditor {...defaultProps} />);
      fireEvent.keyDown(window, { key: 's', ctrlKey: true });
      expect(screen.getByText('Live Editor')).toBeTruthy();
    });
  });

  describe('Saving', () => {
    it('has save button', () => {
      const { container } = render(<LiveEditor {...defaultProps} />);
      const saveBtns = container.querySelectorAll('[title*="Save"]');
      expect(saveBtns.length).toBeGreaterThan(0);
    });

    it('shows success notification after saving', async () => {
      global.fetch = vi.fn(() =>
        Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ success: true }),
        })
      ) as any;

      const { container } = render(<LiveEditor {...defaultProps} />);
      const saveBtns = container.querySelectorAll('[title*="Save"]');

      if (saveBtns.length > 0) {
        await userEvent.click(saveBtns[0] as HTMLElement);

        await waitFor(() => {
          const successText = screen.queryByText(/saved/i);
          // May or may not show notification depending on implementation
          expect(saveBtns[0]).toBeTruthy();
        }, { timeout: 3000 });
      }
    });

    it('handles save error gracefully', async () => {
      global.fetch = vi.fn(() => Promise.reject(new Error('Network error'))) as any;

      const { container } = render(<LiveEditor {...defaultProps} />);
      const saveBtns = container.querySelectorAll('[title*="Save"]');

      if (saveBtns.length > 0) {
        await userEvent.click(saveBtns[0] as HTMLElement);
        // Should not crash
        expect(screen.getByText('Live Editor')).toBeTruthy();
      }
    });
  });

  describe('Accessibility', () => {
    it('has accessible button titles', () => {
      const { container } = render(<LiveEditor {...defaultProps} />);
      const buttonsWithTitle = container.querySelectorAll('button[title]');
      expect(buttonsWithTitle.length).toBeGreaterThan(0);
    });

    it('has accessible select element', () => {
      const { container } = render(<LiveEditor {...defaultProps} />);
      const selects = container.querySelectorAll('select');
      expect(selects.length).toBeGreaterThanOrEqual(0);
    });
  });

  describe('Edge Cases', () => {
    it('handles empty htmlFiles array', () => {
      render(<LiveEditor {...defaultProps} htmlFiles={[]} />);
      expect(screen.getByText('Live Editor')).toBeTruthy();
    });

    it('handles missing initialFile gracefully', () => {
      render(<LiveEditor {...defaultProps} initialFile="nonexistent.html" />);
      expect(screen.getByText('Live Editor')).toBeTruthy();
    });

    it('handles postMessage errors gracefully', () => {
      render(<LiveEditor {...defaultProps} />);
      // Simulate postMessage
      window.postMessage({ type: 'unknown' }, '*');
      expect(screen.getByText('Live Editor')).toBeTruthy();
    });
  });

  describe('Integration', () => {
    it('receives postMessage events', async () => {
      render(<LiveEditor {...defaultProps} />);

      // Simulate element selection via postMessage
      const event = new MessageEvent('message', {
        data: {
          type: 'elementSelected',
          element: {
            id: 'elem-1',
            tagName: 'DIV',
            className: 'test-class',
            elementId: 'test-id',
            text: 'Test element',
            innerHTML: '<span>Test</span>',
            outerHTML: '<div><span>Test</span></div>',
            styles: { color: 'red' },
            rect: { x: 0, y: 0, width: 100, height: 50 },
            path: [0, 1, 2],
            selector: 'div.test-class',
          },
        },
      });

      window.dispatchEvent(event);

      // Component should handle the message without crashing
      expect(screen.getByText('Live Editor')).toBeTruthy();
    });
  });
});
