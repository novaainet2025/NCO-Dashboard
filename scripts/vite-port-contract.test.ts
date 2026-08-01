import assert from 'node:assert/strict';
import test from 'node:test';
import viteConfig from '../vite.config.ts';

test('the dashboard development server fails instead of leaving port 5173', () => {
  assert.equal(typeof viteConfig, 'object', 'vite.config.ts must export a static configuration');
  assert.equal(viteConfig.server?.port, 5173);
  assert.equal(viteConfig.server?.strictPort, true);
  assert.equal(viteConfig.server?.proxy?.['/api']?.target, 'http://127.0.0.1:6200');
  assert.equal(viteConfig.server?.proxy?.['/health']?.target, 'http://127.0.0.1:6200');
  assert.equal(viteConfig.server?.proxy?.['/ws']?.target, 'ws://127.0.0.1:6201');
});
