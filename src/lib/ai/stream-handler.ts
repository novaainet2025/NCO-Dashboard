/**
import { Combine } from 'lucide-react';

 * Stream Handler - Parse and handle SSE (Server-Sent Events) streams
 *
 * Features:
 * - Parse SSE format
 * - Handle partial JSON
 * - Progress callbacks
 * - Error recovery
 * - Cancel support (AbortController)
 * - Reconnection logic
 */

/**
 * Generic streaming data type - can be a parsed JSON object, string, or unknown structure
 */
export type StreamData = string | Record<string, unknown> | unknown;

/**
 * Result object returned when stream completes
 */
export interface StreamCompleteResult {
  progress: StreamProgress;
  success: boolean;
}

/**
 * Parsed SSE event with type and data
 */
export interface SSEEvent {
  type: string;
  data: string | null;
}

export interface StreamOptions<T = StreamData> {
  // Callbacks
  onData?: (data: T) => void;
  onProgress?: (progress: StreamProgress) => void;
  onComplete?: (result: StreamCompleteResult) => void;
  onError?: (error: Error) => void;
  onCancel?: () => void;

  // Configuration
  reconnect?: boolean;
  maxReconnectAttempts?: number;
  reconnectDelay?: number;
  parseJSON?: boolean;
}

export interface StreamProgress {
  bytesReceived: number;
  linesProcessed: number;
  chunksReceived: number;
  estimatedProgress?: number; // 0-1
  currentData?: StreamData;
}

export interface StreamEvent {
  type: 'data' | 'progress' | 'complete' | 'error' | 'cancel';
  data?: StreamData;
  progress?: StreamProgress;
  error?: Error;
}

export class StreamHandlerError extends Error {
  constructor(
    message: string,
    public code: string,
    public recoverable: boolean = false
  ) {
    super(message);
    this.name = 'StreamHandlerError';
  }
}

export class StreamHandler<T = StreamData> {
  public options: Required<StreamOptions<T>>;
  private partialData: string = '';
  private progress: StreamProgress;
  private reconnectAttempts: number = 0;

  constructor(options: StreamOptions<T> = {}) {
    this.options = {
      onData: options.onData || (() => { }),
      onProgress: options.onProgress || (() => { }),
      onComplete: options.onComplete || (() => { }),
      onError: options.onError || (() => { }),
      onCancel: options.onCancel || (() => { }),
      reconnect: options.reconnect ?? false,
      maxReconnectAttempts: options.maxReconnectAttempts ?? 3,
      reconnectDelay: options.reconnectDelay ?? 1000,
      parseJSON: options.parseJSON ?? true,
    };

    this.progress = {
      bytesReceived: 0,
      linesProcessed: 0,
      chunksReceived: 0,
    };
  }

  /**
   * Handle streaming response
   */
  async handle(response: Response): Promise<void> {
    if (!response.body) {
      throw new StreamHandlerError('Response body is null', 'NO_BODY', false);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();

    try {
      while (true) {
        const { done, value } = await reader.read();

        if (done) {
          // Process any remaining partial data
          if (this.partialData.trim()) {
            this.processLine(this.partialData);
          }

          this.options.onComplete({
            progress: this.progress,
            success: true,
          });
          break;
        }

        if (value) {
          this.progress.bytesReceived += value.length;
          this.progress.chunksReceived++;

          const chunk = decoder.decode(value, { stream: true });
          await this.processChunk(chunk);

          // Emit progress
          this.options.onProgress(this.progress);
        }
      }
    } catch (error) {
      const streamError = error instanceof StreamHandlerError
        ? error
        : new StreamHandlerError(
          `Stream processing failed: ${error instanceof Error ? error.message : String(error)}`,
          'STREAM_ERROR',
          true
        );

      this.options.onError(streamError);

      // Attempt reconnection if enabled
      if (this.options.reconnect && streamError.recoverable &&
        this.reconnectAttempts < this.options.maxReconnectAttempts) {
        this.reconnectAttempts++;
        await this.sleep(this.options.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1));
        // Note: Reconnection would need to be handled by the caller
        // as we don't have access to the original request here
      }

      throw streamError;
    } finally {
      reader.releaseLock();
    }
  }

  /**
   * Process a chunk of data
   */
  private async processChunk(chunk: string): Promise<void> {
    // Combine with any partial data from previous chunk
    const data = this.partialData + chunk;
    const lines = data.split('\n');

    // Keep the last potentially incomplete line
    this.partialData = lines.pop() || '';

    // Process complete lines
    for (const line of lines) {
      if (line.trim()) {
        await this.processLine(line);
      }
    }
  }

  /**
   * Process a single line of SSE data
   */
  private async processLine(line: string): Promise<void> {
    this.progress.linesProcessed++;

    // Parse SSE format
    const event = this.parseSSELine(line);

    if (event && event.data !== null) {
      // Parse JSON if requested
      let data: StreamData | T = event.data;
      if (this.options.parseJSON && typeof data === 'string') {
        data = this.parsePartialJSON(data);
      }

      // Update progress with current data
      this.progress.currentData = data as StreamData;

      // Emit data event
      this.options.onData(data as T);
    }
  }

  /**
   * Parse SSE line format
   */
  private parseSSELine(line: string): SSEEvent | null {
    // SSE format: "event: type\ndata: {json}\n\n"
    // or just: "data: {json}\n\n"

    if (line.startsWith('data: ')) {
      const dataStr = line.substring(6);
      return {
        type: 'message',
        data: dataStr,
      };
    }

    if (line.startsWith('event: ')) {
      const eventType = line.substring(7);
      return {
        type: eventType,
        data: null,
      };
    }

    if (line.startsWith('id: ')) {
      // Event ID - could be used for reconnection
      return null;
    }

    if (line.startsWith('retry: ')) {
      // Retry timeout - could update reconnection delay
      const retry = parseInt(line.substring(7));
      if (!isNaN(retry)) {
        this.options.reconnectDelay = retry;
      }
      return null;
    }

    if (line.startsWith(':')) {
      // Comment - ignore
      return null;
    }

    // Plain data without prefix
    if (line.trim()) {
      return {
        type: 'message',
        data: line,
      };
    }

    return null;
  }

  /**
   * Parse potentially partial JSON
   */
  private parsePartialJSON(jsonStr: string): StreamData {
    try {
      // Try to parse as complete JSON
      return JSON.parse(jsonStr) as StreamData;
    } catch (error) {
      // If parsing fails, try to repair common issues
      const repaired = this.repairJSON(jsonStr);
      if (repaired) {
        try {
          return JSON.parse(repaired) as StreamData;
        } catch {
          // Still invalid, return as string
          return jsonStr;
        }
      }
      return jsonStr;
    }
  }

  /**
   * Attempt to repair partial/broken JSON
   */
  private repairJSON(jsonStr: string): string | null {
    const trimmed = jsonStr.trim();

    // Handle incomplete objects
    if (trimmed.startsWith('{') && !trimmed.endsWith('}')) {
      // Count braces
      const openBraces = (trimmed.match(/{/g) || []).length;
      const closeBraces = (trimmed.match(/}/g) || []).length;
      const missing = openBraces - closeBraces;

      if (missing > 0) {
        return trimmed + '}'.repeat(missing);
      }
    }

    // Handle incomplete arrays
    if (trimmed.startsWith('[') && !trimmed.endsWith(']')) {
      const openBrackets = (trimmed.match(/\[/g) || []).length;
      const closeBrackets = (trimmed.match(/]/g) || []).length;
      const missing = openBrackets - closeBrackets;

      if (missing > 0) {
        return trimmed + ']'.repeat(missing);
      }
    }

    // Handle incomplete strings
    if (trimmed.endsWith('"') && !trimmed.startsWith('"')) {
      return '"' + trimmed;
    }

    // Handle trailing commas
    const withoutTrailingComma = trimmed.replace(/,(\s*[}\]])/, '$1');
    if (withoutTrailingComma !== trimmed) {
      return withoutTrailingComma;
    }

    return null;
  }

  /**
   * Cancel streaming
   */
  cancel(): void {
    this.options.onCancel();
  }

  /**
   * Get current progress
   */
  getProgress(): StreamProgress {
    return { ...this.progress };
  }

  /**
   * Reset handler state
   */
  reset(): void {
    this.partialData = '';
    this.progress = {
      bytesReceived: 0,
      linesProcessed: 0,
      chunksReceived: 0,
    };
    this.reconnectAttempts = 0;
  }

  /**
   * Sleep utility
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

/**
 * Helper function to create a stream handler and process a response
 */
export async function handleStream<T = StreamData>(
  response: Response,
  options: StreamOptions<T>
): Promise<void> {
  const handler = new StreamHandler<T>(options);
  await handler.handle(response);
}

/**
 * Helper function to collect all stream data into an array
 */
export async function collectStream<T = StreamData>(response: Response): Promise<T[]> {
  const collected: T[] = [];

  await handleStream<T>(response, {
    onData: (data: T) => {
      collected.push(data);
    },
    parseJSON: true,
  });

  return collected;
}

/**
 * Helper function to get the last item from a stream
 */
export async function getLastFromStream<T = StreamData>(response: Response): Promise<T | null> {
  let lastItem: T | null = null;

  await handleStream<T>(response, {
    onData: (data: T) => {
      lastItem = data;
    },
    parseJSON: true,
  });

  return lastItem;
}

/**
 * Create a readable stream from SSE response
 */
export function createSSEReadableStream<T = StreamData>(response: Response): ReadableStream<T> {
  const handler = new StreamHandler<T>({ parseJSON: true });

  return new ReadableStream<T>({
    async start(controller) {
      handler.options.onData = (data: T) => {
        controller.enqueue(data);
      };

      handler.options.onComplete = () => {
        controller.close();
      };

      handler.options.onError = (error) => {
        controller.error(error);
      };

      try {
        await handler.handle(response);
      } catch (error) {
        controller.error(error);
      }
    },

    cancel() {
      handler.cancel();
    },
  });
}
