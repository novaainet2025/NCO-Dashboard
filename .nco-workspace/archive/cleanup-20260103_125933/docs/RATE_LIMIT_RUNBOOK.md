# AI Rate Limit Runbook (Centralized)

## 1) Policy Source of Truth
- Edit `config/rate-limits.yaml` to set per-model `rps/rpm/concurrent/daily_cost_usd` and defaults. Keep it in Git; PR diff must be reviewed.
- Version field is surfaced in responses; bump on meaningful policy updates.

## 2) Gateway Enforcement (backend-side)
- Load policy once and watch the file for hot reloads.
- Use Redis token bucket + cost cap via `scripts/rate-limit/token-bucket.lua`.
- Example caller: `scripts/rate-limit/check-limit.ts` (`checkLimit`) — wire this into your middleware before hitting AI providers. On deny, return `429` with `retryAfter`, `remaining`, `policyVersion`.
- Keys: `rl:<model>:rps` for tokens, `cost:<model>:YYYY-MM-DD` for daily spend. TTL is controlled by `window_ttl_seconds`.

## 3) Dashboard Surfacing (frontend already present)
- The UI components and stores already consume `/api/rate-limits` and `/api/chat/ais` (see `src/stores/rate-limit-store.ts`, `src/pages/RateLimitAnalyticsPage.tsx`, `DashboardPage` rate limit sections).
- Ensure backend endpoints expose: active limits (provider, reason, retryAt), history (timestamp, provider, source), and policy version. Attach headers `X-RateLimit-Remaining` and `X-RateLimit-Reset` for live cards.

## 4) Metrics & Alerts
- Export Prometheus/OTel gauges: `ai_requests_total{model}`, `ai_rate_limit_denied_total{model,reason}`, `ai_cost_usd_total{model}`, `ai_rate_limit_remaining{model}`.
- Alerting suggestions: warn at 80% daily cost, critical at 100% or sustained 429 rate > 2% over 5m. Send Slack/Email/PagerDuty with model, window, retryAfter.

## 5) Validation
- Load test the limiter for accuracy (allow/deny error <1%) and latency (p99 < few ms added).
- Concurrent correctness: run multi-process `checkLimit` calls to validate Redis Lua atomicity.
- Contract tests: backend should return 200 or 429 (no 5xx) for rate-limited scenarios; frontend already treats 429 as expected.

## 6) Operations
- Policy change flow: PR -> review -> deploy -> hot reload -> confirm dashboard shows new policy version.
- If a provider is stuck limited, clear via Redis (`DEL rl:<model>:*` and cost key) or expose an admin endpoint gated by auth.
