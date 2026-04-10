# n8n iframe Embedding Fix (COOP/COEP + Proxy)

## Problem

- **Symptom**: iframe under `/n8n` (Advanced tab) fails to load while direct tab works.
- **Root cause**: direct iframe to `http://localhost:5679` hits `X-Frame-Options`/CSP restrictions and can conflict with the app's `COEP: credentialless` policy.

## Fix

### 1) Always use the iframe proxy path

- **Iframe source** must use the proxy path so headers are normalized:
  - `/n8n-editor-iframe` (editor)
  - `/n8n-iframe` (main)

### 2) Keep COOP/COEP aligned

- iframe response should match the app policy:
  - `Cross-Origin-Opener-Policy: same-origin`
  - `Cross-Origin-Embedder-Policy: credentialless`
  - `Cross-Origin-Resource-Policy: cross-origin`

## Implementation Notes

- Use direct `http://localhost:5679` only for **new tab** navigation, not for iframe embeds.
- For iframe embedding, build workflow URLs on top of `/n8n-editor-iframe`.
- Ensure HTML `<base href="/n8n-editor-iframe/">` is injected and `/assets` + `/static` + `/base-path.js` are rewritten.

## Console Noise Suppression (Expected 403/404)

- License-gated assistant metadata can return 403
- Workflows with no successful runs can return 404
- These are stubbed to `{data: []}` or `{data: null}` only when upstream fails to keep console clean
- Paths:
  - `/n8n-editor-iframe/rest/ai/sessions/metadata`
  - `/n8n-editor-iframe/rest/workflows/:id/executions/last-successful`

## Files

- `src/pages/N8nControlDashboard.tsx`
- `src/pages/WorkflowEditorPage.tsx`
- `vite.config.ts` (proxy definitions)
- `plugins/vite-n8n-login-plugin.ts` (asset proxy + noise suppression)
