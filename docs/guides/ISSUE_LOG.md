
## [2026-01-24] Keyboard Input & Shortcut Fixes
### Issue
- Users reported inability to type 'r' and 't' characters in input fields.
- Native OS shortcuts like Ctrl+C, Ctrl+V, Ctrl+A were blocked.
- Focus stealing occurred during notifications.

### Root Cause Analysis
1. **ElementPicker Capturing**: `src/lib/element-picker.ts` was capturing all `keydown` events at the document root with `useCapture: true`, preventing events from reaching input fields properly.
2. **Shadow DOM Blindness**: The utility function `isEditableElement` did not correctly identify inputs inside Shadow DOM (e.g., web components) or complex editors like Monaco/CodeMirror.
3. **Hook Event Handling**: `useFigmaKeyboard` and `useVibeKeyboard` hooks were passing `e.target` instead of the full event object `e` to `isEditableElement`, causing false negatives for Shadow DOM targets.
4. **Canvas Interference**: `NCODesignCanvas` was intercepting keys without checking for active input elements.
5. **Focus Stealing**: `RealtimeDashboard.tsx` contained a `window.focus()` call that interrupted typing.

### Resolution
1. **Enhanced `isEditableElement`**: Rewrote `src/lib/keyboard-utils.ts` to support `composedPath()` for Shadow DOM detection and added explicit checks for Monaco/CodeMirror/Ace editors.
2. **Fixed `ElementPicker`**: Modified `src/lib/element-picker.ts` to immediately return if `isEditableElement(e)` is true, stopping the capture phase interception.
3. **Updated Hooks**: Patched `src/hooks/useFigmaKeyboard.ts` and `src/hooks/useVibeKeyboard.ts` to pass the full event object for accurate input detection.
4. **Protected Native Shortcuts**: Added a whitelist in `src/lib/keyboard-shortcuts.ts` to forcibly allow Ctrl+C/V/A/X/Z/Y in editable contexts.
5. **Canvas Safety**: Added input guards to `NCODesignCanvas.tsx` key handlers.
6. **Removed Focus Stealing**: Commented out `window.focus()` in `RealtimeDashboard.tsx`.

### Verification
- Unit tests (`src/lib/keyboard-utils.spec.ts`) passed for Shadow DOM and Editor detection.
- Integration test (`scripts/verify-integration.ts`) confirmed `ElementPicker` no longer blocks inputs.

---

## [2026-01-25] Vite Plugin NCO Gateway Connection Timeout

### Issue
- Dashboard showed "AI: 0/9" despite NCO Gateway being healthy
- All AI providers displayed as "offline" in the UI
- Intermittent `ConnectTimeoutError` in PM2 logs with 10-second timeouts
- `ncoConnected: false` returned from `/api/ai-live-status` endpoint

### Symptoms
```
[cause]: ConnectTimeoutError: Connect Timeout Error
         (attempted address: localhost:6200, timeout: 10000ms)
         code: 'UND_ERR_CONNECT_TIMEOUT'
```

### Root Cause Analysis
1. **IPv6 vs IPv4 Resolution**: Node.js `undici` (fetch implementation) was attempting IPv6 resolution for `localhost` first
2. **WSL2 Environment**: In WSL2, IPv6 `localhost` (::1) resolution can timeout before falling back to IPv4 (127.0.0.1)
3. **Vite Plugin Context**: While `curl` and standalone Node.js scripts worked fine, the Vite dev server process experienced consistent timeouts
4. **Multiple Hardcoded URLs**: Many plugins had `http://localhost:6200` hardcoded instead of using centralized constants

### Resolution
Changed `localhost` to `127.0.0.1` in critical Vite plugins to force IPv4 connection:

**Files Modified:**
1. `plugins/vite-plugin-utils.ts` - Centralized `NCO_API_URL` and `NCO_WS_URL` constants
2. `plugins/vite-ai-live-status-plugin.ts` - AI status endpoint
3. `plugins/vite-daemons-plugin.ts` - Daemon status endpoint
4. `plugins/vite-chat-plugin.ts` - Chat API proxy (2 locations)

**Code Change Example:**
```typescript
// Before
const NCO_API_URL = 'http://localhost:6200';

// After
// Using 127.0.0.1 for faster IPv4 resolution (avoids IPv6 timeout on localhost)
const NCO_API_URL = 'http://127.0.0.1:6200';
```

### Verification
```bash
# Before fix
curl http://localhost:6260/api/ai-live-status
# Result: {"ncoConnected":false, "summary":{"offline":9}}

# After fix
curl http://localhost:6260/api/ai-live-status
# Result: {"ncoConnected":true, "summary":{"idle":9,"offline":0}}
```

### Impact
- All 9 AI providers now correctly show as "idle" (online)
- NCO Gateway connection is instant (~30ms vs timeout)
- Dashboard health status displays correctly

### Notes
- Many other plugins still have hardcoded `localhost:6200` URLs
- Consider batch-replacing all occurrences for consistency
- This issue is specific to WSL2/Windows environments with IPv6 enabled
