import assert from 'node:assert/strict';
import test from 'node:test';
import { createViteConfig } from '../vite.config.ts';

test('the dashboard development server fails instead of leaving port 5173', () => {
  const viteConfig = createViteConfig({});
  assert.equal(viteConfig.server?.host, '127.0.0.1');
  assert.equal(viteConfig.server?.port, 5173);
  assert.equal(viteConfig.server?.strictPort, true);
  assert.equal(viteConfig.server?.proxy?.['/api']?.target, 'http://127.0.0.1:6200');
  assert.equal(viteConfig.server?.proxy?.['/health']?.target, 'http://127.0.0.1:6200');
  assert.equal(viteConfig.server?.proxy?.['/ws']?.target, 'ws://127.0.0.1:6201');
});

test('development proxy upstreams are environment configurable', () => {
  const viteConfig = createViteConfig({
    NCO_DASHBOARD_HOST: '0.0.0.0',
    NCO_DEV_API_URL: 'https://nco-api.internal',
    NCO_DEV_WS_URL: 'wss://nco-events.internal',
  });
  assert.equal(viteConfig.server?.host, '0.0.0.0');
  assert.equal(viteConfig.server?.proxy?.['/api']?.target, 'https://nco-api.internal');
  assert.equal(viteConfig.server?.proxy?.['/health']?.target, 'https://nco-api.internal');
  assert.equal(viteConfig.server?.proxy?.['/ws']?.target, 'wss://nco-events.internal');
});
