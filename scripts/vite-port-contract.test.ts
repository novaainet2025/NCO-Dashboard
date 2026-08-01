import assert from 'node:assert/strict';
import test from 'node:test';
import viteConfig from '../vite.config.ts';

test('the dashboard development server fails instead of leaving port 5173', () => {
  assert.equal(typeof viteConfig, 'object', 'vite.config.ts must export a static configuration');
  assert.equal(viteConfig.server?.port, 5173);
  assert.equal(viteConfig.server?.strictPort, true);
});
