# Iframe/N8N Recovery Runbook (2026-01-20)

## Scope
- Web Downloader iframe preview load failure
- n8n Advanced iframe blank screen or asset 404s
- n8n console noise (403/404) from license/empty data

## Symptoms
- Iframe shows blank/white screen
- Console shows many `/assets/*` or `/static/*` 404s from `http://localhost:6260`
- n8n iframe loads but logs 403 (assistant metadata) or 404 (last-successful execution)

## Root Causes
1) COOP/COEP mismatch between dashboard and iframe response
2) n8n iframe base path not rewritten to `/n8n-editor-iframe/`
3) n8n static assets requested from dashboard root
4) License-only endpoints returning 403/404 noise

## Fix Summary
- Align COOP/COEP headers for preview iframe responses
- Rewrite n8n iframe HTML base path and static asset paths
- Proxy n8n assets to editor backend (port 5679)
- Stub noisy endpoints only when upstream fails

## Files Changed
- `plugins/vite-web-downloader-plugin.ts`
- `vite.config.ts`
- `plugins/vite-n8n-login-plugin.ts`
- `src/pages/N8nControlDashboard.tsx`
- `src/pages/WorkflowEditorPage.tsx`
- `.nco-rules/WEB-DOWNLOADER-VERIFICATION-RULES.md`
- `.nco-rules/MANDATORY-NCO-MASTER-RULES.md`
- `docs/web-downloader-preview-iframe-fix.md`
- `docs/n8n-iframe-embed-fix.md`

## Recovery Steps
1) Restart the Vite dev server
   - `npm run dev`
2) Verify Web Downloader preview
   - `http://localhost:6260/web-downloader`
   - Select a task -> Preview should render
3) Verify n8n iframe
   - `http://localhost:6260/n8n`
   - `n8n.tabs.advanced` iframe loads
4) If assets still 404
   - Confirm proxy is active: `/n8n-editor-iframe` response includes `<base href="/n8n-editor-iframe/">`
   - Confirm asset requests are served from `http://localhost:5679` via proxy
5) If console shows 403/404 noise
   - These are expected for license-gated assistant and empty execution history
   - Stubs return `{data: []}` or `{data: null}` when upstream fails

## Verification Checklist
- [ ] Preview iframe loads without white screen
- [ ] n8n iframe loads without asset 404s
- [ ] No repeating 403/404 for `/rest/ai/sessions/metadata`
- [ ] No repeating 404 for `/executions/last-successful`

## Notes
- Do not commit `.env.local` (API key must remain local)
- If n8n API key is configured, automation uses REST endpoints directly; iframe is for manual editing
