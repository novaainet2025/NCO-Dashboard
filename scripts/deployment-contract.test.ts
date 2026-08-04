import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { getNcoWebSocketUrl } from '../src/deployment.ts';

const root = resolve(import.meta.dirname, '..');
const source = (path: string) => readFile(resolve(root, path), 'utf8');

test('WebSocket URL follows the dashboard origin and TLS mode', () => {
  assert.equal(
    getNcoWebSocketUrl({ protocol: 'http:', host: 'dashboard.example:8080' }),
    'ws://dashboard.example:8080/ws',
  );
  assert.equal(
    getNcoWebSocketUrl({ protocol: 'https:', host: 'dashboard.example' }),
    'wss://dashboard.example/ws',
  );
});

test('browser runtime has no loopback-only NCO endpoints', async () => {
  const runtimeSources = await Promise.all([
    source('src/App.tsx'),
    source('src/hooks/useNCOGraph.ts'),
    source('src/pages/WorkReportsPage.tsx'),
  ]);
  const runtime = runtimeSources.join('\n');
  assert.doesNotMatch(runtime, /(?:localhost|127\.0\.0\.1):620[01]/);
  assert.match(runtime, /\/api\/work-reports\/range/);
});

test('container contract includes SPA, API, WebSocket, and health routes', async () => {
  const [dockerfile, caddyfile] = await Promise.all([
    source('Dockerfile'),
    source('Caddyfile'),
  ]);
  assert.match(dockerfile, /FROM node:22-alpine AS build/);
  assert.match(dockerfile, /FROM caddy:2\.10-alpine/);
  assert.match(caddyfile, /\/dashboard-health/);
  assert.match(caddyfile, /\/api\/\*/);
  assert.match(caddyfile, /\/ws \/ws\/\*/);
  assert.match(caddyfile, /try_files \{path\} \/index\.html/);
});
