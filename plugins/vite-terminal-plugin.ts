import type { Plugin, ViteDevServer } from 'vite';
import { WebSocketServer, WebSocket } from 'ws';
import * as pty from 'node-pty';
import * as os from 'os';

interface TerminalSession {
  pty: pty.IPty;
  ws: WebSocket;
}

const terminals: Map<string, TerminalSession> = new Map();

export function terminalPlugin(): Plugin {
  let wss: WebSocketServer | null = null;

  return {
    name: 'terminal-plugin',
    configureServer(server: ViteDevServer) {
      // Create WebSocket server for terminal on a separate path
      server.httpServer?.on('upgrade', (request, socket, head) => {
        const url = new URL(request.url || '', `http://${request.headers.host}`);

        if (url.pathname === '/ws/terminal') {
          if (!wss) {
            wss = new WebSocketServer({ noServer: true });

            wss.on('connection', (ws: WebSocket) => {
              const sessionId = Math.random().toString(36).substring(7);
              console.log(`[Terminal] New connection: ${sessionId}`);

              // Determine shell based on OS
              const shell = os.platform() === 'win32' ? 'powershell.exe' : '/bin/bash';
              const shellArgs = os.platform() === 'win32' ? [] : ['-l'];

              // Create PTY process
              const ptyProcess = pty.spawn(shell, shellArgs, {
                name: 'xterm-256color',
                cols: 120,
                rows: 30,
                cwd: '/mnt/d/NCO-Dashboard',
                env: {
                  ...process.env,
                  TERM: 'xterm-256color',
                } as { [key: string]: string },
              });

              terminals.set(sessionId, { pty: ptyProcess, ws });

              // Send initial connection message
              ws.send(JSON.stringify({
                type: 'connected',
                sessionId,
                shell,
              }));

              // Forward PTY output to WebSocket
              ptyProcess.onData((data: string) => {
                if (ws.readyState === WebSocket.OPEN) {
                  ws.send(data);
                }
              });

              // Handle PTY exit
              ptyProcess.onExit(({ exitCode }) => {
                console.log(`[Terminal] Process exited: ${sessionId}, code: ${exitCode}`);
                if (ws.readyState === WebSocket.OPEN) {
                  ws.send(`\r\n\x1b[31mProcess exited with code ${exitCode}\x1b[0m\r\n`);
                }
                terminals.delete(sessionId);
              });

              // Handle WebSocket messages
              ws.on('message', (message: Buffer | string) => {
                const data = message.toString();

                try {
                  // Try to parse as JSON for control messages
                  const parsed = JSON.parse(data);

                  if (parsed.type === 'resize' && parsed.cols && parsed.rows) {
                    ptyProcess.resize(parsed.cols, parsed.rows);
                    return;
                  }

                  if (parsed.type === 'cd' && parsed.path) {
                    ptyProcess.write(`cd "${parsed.path}" && pwd\r`);
                    return;
                  }
                } catch {
                  // Not JSON, treat as terminal input
                  ptyProcess.write(data);
                }
              });

              // Handle WebSocket close
              ws.on('close', () => {
                console.log(`[Terminal] Connection closed: ${sessionId}`);
                ptyProcess.kill();
                terminals.delete(sessionId);
              });

              // Handle WebSocket error
              ws.on('error', (err: Error) => {
                console.error(`[Terminal] WebSocket error: ${sessionId}`, err);
                ptyProcess.kill();
                terminals.delete(sessionId);
              });
            });
          }

          wss.handleUpgrade(request, socket, head, (ws: WebSocket) => {
            wss!.emit('connection', ws, request);
          });
        }
      });
    },
  };
}
