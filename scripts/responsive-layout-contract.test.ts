import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');

test('narrow dashboard keeps primary controls in a wrapping header', async () => {
  const css = await readFile(resolve(root, 'src/App.css'), 'utf8');
  assert.match(css, /@media \(max-width: 900px\)[\s\S]*\.top-bar \{[\s\S]*flex-wrap: wrap/);
  assert.match(css, /\.top-bar-actions \{[\s\S]*width: 100%[\s\S]*flex-wrap: wrap/);
  assert.match(css, /\.top-bar-stat,[\s\S]*\.top-bar-fleet-refresh,[\s\S]*display: none !important/);
});

test('entering a phone viewport collapses the overlay panel without locking it closed', async () => {
  const app = await readFile(resolve(root, 'src/App.tsx'), 'utf8');
  assert.match(app, /matchMedia\('\(max-width: 760px\)'\)/);
  assert.match(app, /if \(event\.matches\) setPanelCollapsed\(true\)/);
  assert.match(app, /addEventListener\('change', collapseForNarrowViewport\)/);
  assert.match(app, /onClick=\{\(\) => setPanelCollapsed\(v => !v\)\}/);
});

test('long goal owner names cannot force the mobile form wider than its card', async () => {
  const page = await readFile(resolve(root, 'src/pages/GoalsPage.tsx'), 'utf8');
  assert.match(page, /flex: '1 1 190px', minWidth: 0, maxWidth: '100%'/);
});
