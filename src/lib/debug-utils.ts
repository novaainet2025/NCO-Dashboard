/**
import { Copy, Network } from 'lucide-react';

 * Debug Utilities for NCO Dashboard
 *
 * Provides debugging helpers including:
 * - Network request logging
 * - Error tracking with copy-to-clipboard
 * - Console integration
 */

export interface NetworkLog {
  timestamp: string;
  method: string;
  url: string;
  status?: number;
  statusText?: string;
  duration?: number;
  error?: string;
  request?: any;
  response?: any;
}

export interface ErrorLog {
  timestamp: string;
  message: string;
  stack?: string;
  context?: string;
  details?: any;
  error?: Error | { name?: string; message?: string;[key: string]: any };
}

class DebugManager {
  private networkLogs: NetworkLog[] = [];
  private errorLogs: ErrorLog[] = [];
  private maxLogs = 100;

  /**
   * Log network request
   */
  logNetwork(log: NetworkLog) {
    this.networkLogs.unshift({
      ...log,
      timestamp: new Date().toISOString()
    });

    // Keep only last maxLogs entries
    if (this.networkLogs.length > this.maxLogs) {
      this.networkLogs = this.networkLogs.slice(0, this.maxLogs);
    }

    // Also log to console in development
    if (import.meta.env.DEV) {
      // [REMOVED] console.log(`[Network] ${log.method} ${log.url}`, log);
    }
  }

  /**
   * Log error
   */
  logError(error: Error | string, context?: string, details?: any) {
    const errorLog: ErrorLog = {
      timestamp: new Date().toISOString(),
      message: typeof error === 'string' ? error : error.message,
      stack: typeof error === 'object' ? error.stack : undefined,
      context,
      details,
      error: typeof error === 'object' ? error : undefined
    };

    this.errorLogs.unshift(errorLog);

    // Keep only last maxLogs entries
    if (this.errorLogs.length > this.maxLogs) {
      this.errorLogs = this.errorLogs.slice(0, this.maxLogs);
    }

    // Also log to console
    // [REMOVED] console.error(`[Error] ${context || 'Unknown'}:`, error, details);
  }

  /**
   * Get all network logs
   */
  getNetworkLogs(): NetworkLog[] {
    return [...this.networkLogs];
  }

  /**
   * Get all error logs
   */
  getErrorLogs(): ErrorLog[] {
    return [...this.errorLogs];
  }

  /**
   * Clear all logs
   */
  clearLogs() {
    this.networkLogs = [];
    this.errorLogs = [];
  }

  /**
   * Export logs as JSON
   */
  exportLogs() {
    return {
      networkLogs: this.networkLogs,
      errorLogs: this.errorLogs,
      exportedAt: new Date().toISOString()
    };
  }

  /**
   * Copy logs to clipboard
   */
  async copyLogsToClipboard() {
    const logs = JSON.stringify(this.exportLogs(), null, 2);
    try {
      await navigator.clipboard.writeText(logs);
      // [REMOVED] console.log('Logs copied to clipboard');
      return true;
    } catch (err) {
      // [REMOVED] console.error('Failed to copy logs to clipboard:', err);
      return false;
    }
  }
}

// Singleton instance
export const debugManager = new DebugManager();

/**
 * Copy text to clipboard with fallback
 */
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    // Modern clipboard API
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }

    // Fallback: create temporary textarea
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();

    const success = document.execCommand('copy');
    document.body.removeChild(textarea);

    return success;
  } catch (err) {
    // [REMOVED] console.error('Failed to copy to clipboard:', err);
    return false;
  }
}

/**
 * Format error message for display
 */
export function formatErrorMessage(error: any): string {
  if (typeof error === 'string') {
    return error;
  }

  if (error?.response?.data?.message) {
    return error.response.data.message;
  }

  if (error?.response?.data?.error) {
    return error.response.data.error;
  }

  if (error?.message) {
    return error.message;
  }

  return 'Unknown error occurred';
}

/**
 * Enhanced fetch wrapper with logging
 */
export async function debugFetch(
  url: string,
  options?: RequestInit
): Promise<Response> {
  const startTime = Date.now();
  const method = options?.method || 'GET';

  try {
    const response = await fetch(url, options);
    const duration = Date.now() - startTime;

    debugManager.logNetwork({
      timestamp: new Date().toISOString(),
      method,
      url,
      status: response.status,
      statusText: response.statusText,
      duration,
      request: options?.body ? JSON.parse(options.body as string) : undefined
    });

    // Log error responses
    if (!response.ok) {
      const text = await response.clone().text();
      let errorData;
      try {
        errorData = JSON.parse(text);
      } catch {
        errorData = text;
      }

      debugManager.logError(
        `HTTP ${response.status}: ${response.statusText}`,
        `${method} ${url}`,
        errorData
      );
    }

    return response;
  } catch (error) {
    const duration = Date.now() - startTime;

    debugManager.logNetwork({
      timestamp: new Date().toISOString(),
      method,
      url,
      duration,
      error: error instanceof Error ? error.message : String(error)
    });

    debugManager.logError(error as Error, `${method} ${url}`);
    throw error;
  }
}

/**
 * Get debug info for current page
 */
export function getDebugInfo() {
  return {
    userAgent: navigator.userAgent,
    url: window.location.href,
    timestamp: new Date().toISOString(),
    viewport: {
      width: window.innerWidth,
      height: window.innerHeight
    },
    networkLogs: debugManager.getNetworkLogs().slice(0, 10),
    errorLogs: debugManager.getErrorLogs().slice(0, 10)
  };
}

// Expose debug manager globally for console access
if (typeof window !== 'undefined') {
  (window as any).debugManager = debugManager;
  (window as any).getDebugInfo = getDebugInfo;
  (window as any).copyDebugInfo = async () => {
    const info = JSON.stringify(getDebugInfo(), null, 2);
    await copyToClipboard(info);
    // [REMOVED] console.log('Debug info copied to clipboard');
  };
}

/**
 * Global Fetch and XHR Interception
 * Automatically logs all network requests
 */

// Intercept window.fetch
if (typeof window !== 'undefined' && !(window as any).__fetchIntercepted) {
  const originalFetch = window.fetch;
  (window as any).__fetchIntercepted = true;

  window.fetch = async function (...args: Parameters<typeof fetch>): Promise<Response> {
    const [url, options] = args;
    const startTime = Date.now();
    const method = options?.method || 'GET';
    const urlString = typeof url === 'string' ? url : url.toString();

    try {
      const response = await originalFetch(...args);
      const duration = Date.now() - startTime;

      debugManager.logNetwork({
        timestamp: new Date().toISOString(),
        method,
        url: urlString,
        status: response.status,
        statusText: response.statusText,
        duration
      });

      // Log error responses
      if (!response.ok) {
        debugManager.logError(
          `HTTP ${response.status}: ${response.statusText}`,
          `${method} ${urlString}`
        );
      }

      return response;
    } catch (error) {
      const duration = Date.now() - startTime;

      debugManager.logNetwork({
        timestamp: new Date().toISOString(),
        method,
        url: urlString,
        duration,
        error: error instanceof Error ? error.message : String(error)
      });

      debugManager.logError(error as Error, `${method} ${urlString}`);
      throw error;
    }
  };

  // [REMOVED] console.log('[DebugUtils] Global fetch interception enabled');
}

// Intercept XMLHttpRequest
if (typeof window !== 'undefined' && !(window as any).__xhrIntercepted) {
  const originalXHROpen = XMLHttpRequest.prototype.open;
  const originalXHRSend = XMLHttpRequest.prototype.send;
  (window as any).__xhrIntercepted = true;

  XMLHttpRequest.prototype.open = function (
    method: string,
    url: string | URL,
    async: boolean = true,
    username?: string | null,
    password?: string | null
  ) {
    (this as any).__debugMethod = method;
    (this as any).__debugURL = typeof url === 'string' ? url : url.toString();
    (this as any).__debugStartTime = Date.now();

    return originalXHROpen.call(this, method, url, async, username, password);
  };

  XMLHttpRequest.prototype.send = function (body?: Document | XMLHttpRequestBodyInit | null) {
    const xhr = this;
    const method = (xhr as any).__debugMethod || 'GET';
    const url = (xhr as any).__debugURL || '';
    const startTime = (xhr as any).__debugStartTime || Date.now();

    xhr.addEventListener('load', function () {
      const duration = Date.now() - startTime;

      debugManager.logNetwork({
        timestamp: new Date().toISOString(),
        method,
        url,
        status: xhr.status,
        statusText: xhr.statusText,
        duration
      });

      // Log error responses
      if (xhr.status >= 400) {
        debugManager.logError(
          `HTTP ${xhr.status}: ${xhr.statusText}`,
          `${method} ${url}`
        );
      }
    });

    xhr.addEventListener('error', function () {
      const duration = Date.now() - startTime;

      debugManager.logNetwork({
        timestamp: new Date().toISOString(),
        method,
        url,
        duration,
        error: 'Network request failed'
      });

      debugManager.logError('Network request failed', `${method} ${url}`);
    });

    return originalXHRSend.call(this, body as any);
  };

  // [REMOVED] console.log('[DebugUtils] Global XHR interception enabled');
}

// Global error handler
if (typeof window !== 'undefined') {
  window.addEventListener('error', (event) => {
    debugManager.logError(
      event.error || event.message,
      'Global Error Handler',
      {
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno
      }
    );
  });

  window.addEventListener('unhandledrejection', (event) => {
    debugManager.logError(
      event.reason,
      'Unhandled Promise Rejection',
      { promise: event.promise }
    );
  });

  // [REMOVED] console.log('[DebugUtils] Global error handlers installed');
}
