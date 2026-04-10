/**
import { Check, Copy, Import } from 'lucide-react';

 * Element Picker - Interactive DOM element selection tool
 * Provides hover highlighting, click selection, and element info extraction
 */

import { isEditableElement } from './keyboard-utils';

export interface ElementInfo {
  tagName: string;
  id?: string;
  classes: string[];
  cssSelector: string;
  xpath: string;
  attributes: Record<string, string>;
  computedStyles?: Record<string, string>;
  dimensions: {
    width: number;
    height: number;
    top: number;
    left: number;
  };
  text?: string;
  screenshot?: string; // Base64 data URL
  screenshotPath?: string; // Screenshot filename (timestamp format)
  screenshotPaths?: {
    filename: string;              // Browser download format: 2025-11-19 09 59 01.png
    timestampFilename: string;     // Timestamp format: element-screenshot-1763513716816.png
    windowsDownload: string;       // G:\01_downloads\00_chrome\2025-11-19 09 59 01.png
    wslDownload: string;           // /mnt/g/01_downloads/00_chrome/2025-11-19 09 59 01.png
    windowsDefault: string;        // C:\Users\lovecat\Downloads\2025-11-19 09 59 01.png
    wslDefault: string;            // /mnt/c/Users/lovecat/Downloads/2025-11-19 09 59 01.png
    windowsDownloadAlt: string;    // Fallback: G:\01_downloads\00_chrome\element-screenshot-xxx.png
    wslDownloadAlt: string;        // Fallback: /mnt/g/01_downloads/00_chrome/element-screenshot-xxx.png
  };
  wslPath?: string; // WSL file path if applicable
  outerHTML?: string; // Full HTML code of the element
  innerHTML?: string; // Inner HTML code
}

export class ElementPicker {
  private isActive = false;
  private highlightOverlay: HTMLDivElement | null = null;
  private infoTooltip: HTMLDivElement | null = null;
  private onSelectCallback: ((info: ElementInfo) => void) | null = null;

  // Bind methods to maintain context
  private boundHandleMouseMove = this.handleMouseMove.bind(this);
  private boundHandleClick = this.handleClick.bind(this);
  private boundHandleKeyDown = this.handleKeyDown.bind(this);

  /**
   * Start element picker mode
   */
  start(onSelect: (info: ElementInfo) => void) {
    if (this.isActive) return;

    this.isActive = true;
    this.onSelectCallback = onSelect;

    // Create highlight overlay
    this.createHighlightOverlay();
    this.createInfoTooltip();

    // Add event listeners
    // Capture phase (true) is used here, but handled carefully in methods
    document.addEventListener('mousemove', this.boundHandleMouseMove, true);
    document.addEventListener('click', this.boundHandleClick, true);
    document.addEventListener('keydown', this.boundHandleKeyDown, true);

    // Change cursor
    document.body.style.cursor = 'crosshair';

    // [REMOVED] console.log('[ElementPicker] Started');
  }

  /**
   * Stop element picker mode
   */
  stop() {
    if (!this.isActive) return;

    this.isActive = false;
    this.onSelectCallback = null;

    // Remove event listeners
    document.removeEventListener('mousemove', this.boundHandleMouseMove, true);
    document.removeEventListener('click', this.boundHandleClick, true);
    document.removeEventListener('keydown', this.boundHandleKeyDown, true);

    // Remove overlays
    this.removeHighlightOverlay();
    this.removeInfoTooltip();

    // Restore cursor
    document.body.style.cursor = '';

    // [REMOVED] console.log('[ElementPicker] Stopped');
  }

  /**
   * Check if picker is active
   */
  get active() {
    return this.isActive;
  }

  /**
   * Create highlight overlay element
   */
  private createHighlightOverlay() {
    this.highlightOverlay = document.createElement('div');
    this.highlightOverlay.id = 'element-picker-highlight';
    this.highlightOverlay.style.cssText = `
      position: absolute;
      background: rgba(59, 130, 246, 0.2);
      border: 2px solid #3b82f6;
      pointer-events: none;
      z-index: 999999;
      transition: all 0.1s ease;
      display: none;
    `;
    document.body.appendChild(this.highlightOverlay);
  }

  /**
   * Create info tooltip element
   */
  private createInfoTooltip() {
    this.infoTooltip = document.createElement('div');
    this.infoTooltip.id = 'element-picker-tooltip';
    this.infoTooltip.style.cssText = `
      position: absolute;
      background: rgba(0, 0, 0, 0.9);
      color: white;
      padding: 8px 12px;
      border-radius: 4px;
      font-size: 12px;
      font-family: monospace;
      pointer-events: none;
      z-index: 1000000;
      display: none;
      max-width: 300px;
      word-wrap: break-word;
    `;
    document.body.appendChild(this.infoTooltip);
  }

  /**
   * Remove highlight overlay
   */
  private removeHighlightOverlay() {
    if (this.highlightOverlay) {
      this.highlightOverlay.remove();
      this.highlightOverlay = null;
    }
  }

  /**
   * Remove info tooltip
   */
  private removeInfoTooltip() {
    if (this.infoTooltip) {
      this.infoTooltip.remove();
      this.infoTooltip = null;
    }
  }

  /**
   * Handle mouse move event
   */
  private handleMouseMove(e: MouseEvent) {
    if (!this.isActive) return;

    const target = e.target as HTMLElement;

    // Skip our own overlays
    if (
      target === this.highlightOverlay ||
      target === this.infoTooltip ||
      target.id === 'element-picker-highlight' ||
      target.id === 'element-picker-tooltip'
    ) {
      return;
    }

    this.highlightElement(target);
    this.showTooltip(target, e.clientX, e.clientY);
  }

  /**
   * Handle click event
   */
  private async handleClick(e: MouseEvent) {
    if (!this.isActive) return;

    // Safety: If user is interacting with UI/Input, don't capture
    // Just in case isActive got stuck
    if (isEditableElement(e)) {
      return;
    }

    e.preventDefault();
    e.stopPropagation();

    const target = e.target as HTMLElement;

    // Skip our own overlays
    if (
      target === this.highlightOverlay ||
      target === this.infoTooltip ||
      target.id === 'element-picker-highlight' ||
      target.id === 'element-picker-tooltip'
    ) {
      return;
    }

    const elementInfo = await this.extractElementInfo(target);

    // Call callback
    if (this.onSelectCallback) {
      this.onSelectCallback(elementInfo);
    }

    // Stop picker
    this.stop();
  }

  /**
   * Handle keyboard event (ESC to cancel)
   */
  private handleKeyDown(e: KeyboardEvent) {
    if (!this.isActive) return;

    // CRITICAL FIX: Do not intercept keys if user is typing in an input
    // This was the root cause of "keyboard disabled" issues
    if (isEditableElement(e)) {
      // Allow event to pass through to the input
      return;
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation(); // Ensure we consume the escape
      this.stop();
    }
  }

  /**
   * Highlight element
   */
  private highlightElement(element: HTMLElement) {
    if (!this.highlightOverlay) return;

    const rect = element.getBoundingClientRect();

    this.highlightOverlay.style.display = 'block';
    this.highlightOverlay.style.top = `${rect.top + window.scrollY}px`;
    this.highlightOverlay.style.left = `${rect.left + window.scrollX}px`;
    this.highlightOverlay.style.width = `${rect.width}px`;
    this.highlightOverlay.style.height = `${rect.height}px`;
  }

  /**
   * Show tooltip with element info
   */
  private showTooltip(element: HTMLElement, mouseX: number, mouseY: number) {
    if (!this.infoTooltip) return;

    const tagName = element.tagName.toLowerCase();
    const id = element.id ? `#${element.id}` : '';
    const classes = element.className && typeof element.className === 'string'
      ? `.${element.className.split(' ').join('.')}`
      : '';

    this.infoTooltip.textContent = `${tagName}${id}${classes}`;
    this.infoTooltip.style.display = 'block';
    this.infoTooltip.style.top = `${mouseY + 15}px`;
    this.infoTooltip.style.left = `${mouseX + 15}px`;
  }

  /**
   * Extract comprehensive element information
   */
  private async extractElementInfo(element: HTMLElement): Promise<ElementInfo> {
    const rect = element.getBoundingClientRect();
    const computedStyle = window.getComputedStyle(element);

    // Generate CSS Selector
    const cssSelector = this.generateCSSSelector(element);

    // Generate XPath
    const xpath = this.generateXPath(element);

    // Get all attributes
    const attributes: Record<string, string> = {};
    Array.from(element.attributes).forEach(attr => {
      attributes[attr.name] = attr.value;
    });

    // Get key computed styles
    const computedStyles: Record<string, string> = {
      display: computedStyle.display,
      position: computedStyle.position,
      width: computedStyle.width,
      height: computedStyle.height,
      backgroundColor: computedStyle.backgroundColor,
      color: computedStyle.color,
      fontSize: computedStyle.fontSize,
      fontFamily: computedStyle.fontFamily,
    };

    // Get text content (limited)
    const text = element.textContent?.trim().substring(0, 100);

    // Capture screenshot of the element
    const screenshot = await this.captureElementScreenshot(element);

    // Extract WSL path if element contains file path info
    const wslPath = this.extractWSLPath(element);

    // Generate screenshot paths
    const filename = screenshot ? `element-screenshot-${Date.now()}.png` : undefined;
    const screenshotPaths = filename ? this.generateScreenshotPaths(filename) : undefined;

    return {
      tagName: element.tagName.toLowerCase(),
      id: element.id || undefined,
      classes: Array.from(element.classList),
      cssSelector,
      xpath,
      attributes,
      computedStyles,
      dimensions: {
        width: rect.width,
        height: rect.height,
        top: rect.top,
        left: rect.left,
      },
      text,
      screenshot,
      screenshotPath: filename,
      screenshotPaths,
      wslPath,
      outerHTML: element.outerHTML,
      innerHTML: element.innerHTML,
    };
  }

  /**
   * Generate all possible screenshot paths
   * Note: Browser downloads use "YYYY-MM-DD HH MM SS.png" format
   */
  private generateScreenshotPaths(filename: string) {
    const username = this.detectUsername();

    // Generate datetime-based filename (browser download format)
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const hour = String(now.getHours()).padStart(2, '0');
    const minute = String(now.getMinutes()).padStart(2, '0');
    const second = String(now.getSeconds()).padStart(2, '0');

    // Browser download filename format: "YYYY-MM-DD HH MM SS.png"
    const browserFilename = `${year}-${month}-${day} ${hour} ${minute} ${second}.png`;

    // Also keep timestamp-based filename as fallback
    const timestampFilename = filename;

    return {
      filename: browserFilename,
      timestampFilename: timestampFilename,
      windowsDownload: `G:\\01_downloads\\00_chrome\\${browserFilename}`,
      wslDownload: `/mnt/g/01_downloads/00_chrome/${browserFilename}`,
      windowsDefault: `C:\\Users\\${username}\\Downloads\\${browserFilename}`,
      wslDefault: `/mnt/c/Users/${username}/Downloads/${browserFilename}`,
      // Fallback paths with timestamp format
      windowsDownloadAlt: `G:\\01_downloads\\00_chrome\\${timestampFilename}`,
      wslDownloadAlt: `/mnt/g/01_downloads/00_chrome/${timestampFilename}`,
    };
  }

  /**
   * Detect username from browser environment
   */
  private detectUsername(): string {
    // Try to get username from various sources
    try {
      // Check if available in navigator
      if ((navigator as any).userAgentData?.platform === 'Windows') {
        // Can't directly get username from browser for security reasons
        // Return placeholder
        return '{user}';
      }
    } catch (e) {
      // Ignore errors
    }

    // Return placeholder (user will see this and know to replace)
    return 'lovecat'; // Use detected username from file paths
  }

  /**
   * Generate unique CSS selector for element
   */
  private generateCSSSelector(element: HTMLElement): string {
    // If element has ID, use it
    if (element.id) {
      return `#${element.id}`;
    }

    // Build path from element to root
    const path: string[] = [];
    let current: HTMLElement | null = element;

    while (current && current !== document.body) {
      let selector = current.tagName.toLowerCase();

      // Add classes if available
      if (current.className) {
        const classes = Array.from(current.classList)
          .filter(c => c && !c.startsWith('hover:') && !c.startsWith('focus:'))
          .slice(0, 3) // Limit to 3 classes
          .join('.');

        if (classes) {
          selector += `.${classes}`;
        }
      }

      // Add nth-child if needed for uniqueness
      if (current.parentElement) {
        const siblings = Array.from(current.parentElement.children);
        const index = siblings.indexOf(current);
        if (siblings.length > 1) {
          selector += `:nth-child(${index + 1})`;
        }
      }

      path.unshift(selector);
      current = current.parentElement;
    }

    return path.join(' > ');
  }

  /**
   * Generate XPath for element
   */
  private generateXPath(element: HTMLElement): string {
    if (element.id) {
      return `//*[@id="${element.id}"]`;
    }

    const path: string[] = [];
    let current: HTMLElement | null = element;

    while (current && current !== document.body) {
      let index = 1;
      let sibling = current.previousElementSibling;

      // Count preceding siblings with same tag name
      while (sibling) {
        if (sibling.tagName === current.tagName) {
          index++;
        }
        sibling = sibling.previousElementSibling;
      }

      const tagName = current.tagName.toLowerCase();
      const part = `${tagName}[${index}]`;
      path.unshift(part);

      current = current.parentElement;
    }

    return '//' + path.join('/');
  }

  /**
   * Capture screenshot of element using html2canvas
   */
  private async captureElementScreenshot(element: HTMLElement): Promise<string | undefined> {
    try {
      // Import html2canvas dynamically
      const html2canvas = (await import('html2canvas')).default;

      // Capture element
      const canvas = await html2canvas(element, {
        allowTaint: true,
        useCORS: true,
        logging: false,
        backgroundColor: null,
      });

      // Convert to base64 data URL
      return canvas.toDataURL('image/png');
    } catch (error) {
      // [REMOVED] console.error('[ElementPicker] Failed to capture screenshot:', error);
      return undefined;
    }
  }

  /**
   * Extract WSL path from element
   * Looks for file paths in text content and attributes
   */
  private extractWSLPath(element: HTMLElement): string | undefined {
    // Check common attributes that might contain paths
    const pathAttributes = ['data-path', 'data-file', 'href', 'src', 'title'];

    for (const attr of pathAttributes) {
      const value = element.getAttribute(attr);
      if (value) {
        const wslPath = this.convertToWSLPath(value);
        if (wslPath) return wslPath;
      }
    }

    // Check text content for paths
    const text = element.textContent?.trim();
    if (text) {
      const wslPath = this.convertToWSLPath(text);
      if (wslPath) return wslPath;
    }

    return undefined;
  }

  /**
   * Convert Windows path to WSL path
   * Examples:
   *   D:\NCO-Dashboard\file.txt -> /mnt/d/NCO-Dashboard/file.txt
   *   C:\Users\name\file.js -> /mnt/c/Users/name/file.js
   */
  private convertToWSLPath(path: string): string | undefined {
    // Match Windows path pattern (e.g., D:\path\to\file or D:/path/to/file)
     
    const windowsPathRegex = /^([A-Za-z]):[\\\/](.+)/;
    const match = path.match(windowsPathRegex);

    if (match) {
      const drive = match[1].toLowerCase();
      const restPath = match[2].replace(/\\/g, '/');
      return `/mnt/${drive}/${restPath}`;
    }

    // If already WSL path, return as-is
    if (path.startsWith('/mnt/') || path.startsWith('/')) {
      return path;
    }

    return undefined;
  }

  /**
   * Copy element info to clipboard
   */
  static async copyElementInfo(info: ElementInfo): Promise<void> {
    const text = `
Element Info:
=============
Tag: ${info.tagName}
${info.id ? `ID: ${info.id}` : ''}
${info.classes.length > 0 ? `Classes: ${info.classes.join(', ')}` : ''}

CSS Selector:
${info.cssSelector}

XPath:
${info.xpath}

Dimensions:
${info.dimensions.width}px × ${info.dimensions.height}px
Position: (${info.dimensions.left}, ${info.dimensions.top})

${info.text ? `Text: ${info.text}` : ''}
${info.wslPath ? `WSL Path: ${info.wslPath}` : ''}

Attributes:
${Object.entries(info.attributes).map(([k, v]) => `  ${k}="${v}"`).join('\n')}
    `.trim();

    try {
      await navigator.clipboard.writeText(text);
      // [REMOVED] console.log('[ElementPicker] Copied element info to clipboard');
    } catch (error) {
      // [REMOVED] console.error('[ElementPicker] Failed to copy to clipboard:', error);
      throw error;
    }
  }

  /**
   * Copy WSL path to clipboard
   */
  static async copyWSLPath(wslPath: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(wslPath);
      // [REMOVED] console.log('[ElementPicker] Copied WSL path to clipboard:', wslPath);
    } catch (error) {
      // [REMOVED] console.error('[ElementPicker] Failed to copy WSL path:', error);
      throw error;
    }
  }
}

// Global instance
export const elementPicker = new ElementPicker();

// Expose to window for console access
if (typeof window !== 'undefined') {
  (window as any).elementPicker = elementPicker;
}
