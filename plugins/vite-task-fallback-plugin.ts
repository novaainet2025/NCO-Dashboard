/**
 * Vite Task Fallback Plugin
 * Intercepts task status requests and checks Redis BullMQ job results
 * when the NCO Gateway returns "queued" status (BullMQ->DB sync issue workaround)
 */

import type { Plugin, ViteDevServer } from 'vite';
import type { IncomingMessage, ServerResponse } from 'http';
import { createClient } from 'redis';

const NCO_GATEWAY_URL = 'http://localhost:6200';
const REDIS_URL = 'redis://localhost:6379';

// Redis client (lazy initialized)
let redisClient: ReturnType<typeof createClient> | null = null;

async function getRedisClient() {
  if (!redisClient) {
    redisClient = createClient({ url: REDIS_URL });
    redisClient.on('error', (err) => {
      console.error('[vite-task-fallback] Redis error:', err.message);
    });
    await redisClient.connect();
  }
  return redisClient;
}

// Parse task ID and AI from URL
function parseTaskUrl(url: string): { taskId: string; ai: string } | null {
  // Match /api/tasks/:taskId?ai=xxx
  const match = url.match(/\/api\/tasks\/([a-f0-9-]+)/i);
  if (!match) return null;

  const taskId = match[1];
  const urlParams = new URL(`http://localhost${url}`).searchParams;
  const ai = urlParams.get('ai') || '';

  return { taskId, ai };
}

// Get BullMQ job result from Redis
async function getBullMQJobResult(taskId: string, ai: string): Promise<{
  status: string;
  response?: string;
  error?: string;
  executionTime?: number;
} | null> {
  try {
    const redis = await getRedisClient();

    // BullMQ job key pattern: bull:nco-{ai}:{taskId}
    const queueName = ai ? `nco-${ai}` : 'nco-tasks';
    const jobKey = `bull:${queueName}:${taskId}`;

    const jobData = await redis.hGetAll(jobKey);

    if (!jobData || !jobData.returnvalue) {
      // Try alternative queue names
      const alternativeKeys = [
        `bull:nco-gemini:${taskId}`,
        `bull:nco-codex:${taskId}`,
        `bull:nco-ollama:${taskId}`,
        `bull:nco-claude-code:${taskId}`,
        `bull:nco-copilot:${taskId}`,
        `bull:nco-cursor-agent:${taskId}`,
      ];

      for (const key of alternativeKeys) {
        const altData = await redis.hGetAll(key);
        if (altData && altData.returnvalue) {
          const result = JSON.parse(altData.returnvalue);
          return {
            status: result.status || 'completed',
            response: result.response,
            error: result.error,
            executionTime: result.executionTime,
          };
        }
      }

      return null;
    }

    const result = JSON.parse(jobData.returnvalue);
    return {
      status: result.status || 'completed',
      response: result.response,
      error: result.error,
      executionTime: result.executionTime,
    };
  } catch (err) {
    console.error('[vite-task-fallback] Redis lookup error:', err);
    return null;
  }
}

// Proxy to NCO Gateway
async function proxyToNCO(path: string): Promise<{ ok: boolean; data: unknown; status: number }> {
  try {
    const response = await fetch(`${NCO_GATEWAY_URL}${path}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    const data = await response.json();
    return { ok: response.ok, data, status: response.status };
  } catch (err) {
    console.error('[vite-task-fallback] NCO proxy error:', err);
    return { ok: false, data: null, status: 503 };
  }
}

// Send JSON response
function sendJson(res: ServerResponse, data: unknown, statusCode = 200): void {
  res.writeHead(statusCode, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

export function taskFallbackPlugin(): Plugin {
  return {
    name: 'vite-task-fallback-plugin',
    configureServer(server: ViteDevServer) {
      server.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
        const url = req.url || '';

        // Only intercept GET /api/tasks/:taskId requests
        if (!url.startsWith('/api/tasks/') || req.method !== 'GET') {
          return next();
        }

        // Don't intercept list requests
        if (url === '/api/tasks' || url.startsWith('/api/tasks?')) {
          return next();
        }

        const parsed = parseTaskUrl(url);
        if (!parsed) {
          return next();
        }

        const { taskId, ai } = parsed;

        try {
          // First, try NCO Gateway
          const ncoResult = await proxyToNCO(`/api/tasks/${taskId}${ai ? `?ai=${ai}` : ''}`);

          if (!ncoResult.ok) {
            // NCO Gateway failed, try Redis directly
            const redisResult = await getBullMQJobResult(taskId, ai);
            if (redisResult) {
              console.log(`[vite-task-fallback] Task ${taskId.substring(0, 8)}... found in Redis: ${redisResult.status}`);
              return sendJson(res, {
                id: taskId,
                ai,
                status: redisResult.status,
                response: redisResult.response,
                error: redisResult.error,
                executionTime: redisResult.executionTime,
                _source: 'redis_fallback',
              });
            }
            return sendJson(res, ncoResult.data, ncoResult.status);
          }

          const taskData = ncoResult.data as { status?: string; id?: string; task?: { status?: string }; response?: string };
          const taskStatus = taskData?.status || taskData?.task?.status;
          const hasResponse = !!taskData?.response;

          // If status is "queued" OR status is "completed" but no response, check Redis for result
          if (taskStatus === 'queued' || (taskStatus === 'completed' && !hasResponse)) {
            const redisResult = await getBullMQJobResult(taskId, ai);

            if (redisResult && (redisResult.status === 'completed' || redisResult.status === 'failed')) {
              console.log(`[vite-task-fallback] Task ${taskId.substring(0, 8)}... BullMQ status: ${redisResult.status} (NCO said: ${taskStatus}, hasResponse: ${hasResponse})`);

              // Merge Redis result with NCO data
              return sendJson(res, {
                ...taskData,
                status: redisResult.status,
                response: redisResult.response,
                error: redisResult.error,
                executionTime: redisResult.executionTime,
                _source: 'redis_fallback',
              });
            }
          }

          // Return NCO Gateway response as-is
          return sendJson(res, ncoResult.data, ncoResult.status);

        } catch (err) {
          console.error('[vite-task-fallback] Error:', err);
          return sendJson(res, { error: 'Internal server error' }, 500);
        }
      });
    },
  };
}

export default taskFallbackPlugin;
