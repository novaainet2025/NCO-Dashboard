# Push Notification Cross-Tab Sync Flow

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                        Browser Window                           │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌──────────────────────┐         ┌──────────────────────┐    │
│  │   Tab A (Active)     │         │   Tab B (Active)     │    │
│  │  RealtimeDashboard   │         │  RealtimeDashboard   │    │
│  └──────────────────────┘         └──────────────────────┘    │
│           │                                   │                 │
│           │ 1. User clicks toggle             │                 │
│           │    pushEnabled: false → true      │                 │
│           │                                   │                 │
│           ▼                                   │                 │
│  ┌──────────────────────┐                    │                 │
│  │ togglePushNotifications()                 │                 │
│  │ • setPushEnabled(true)                    │                 │
│  │ • localStorage.setItem('nco-push-enabled', 'true')          │
│  └──────────────────────┘                    │                 │
│           │                                   │                 │
│           │ 2. localStorage write             │                 │
│           │                                   │                 │
│           ▼                                   │                 │
│  ┌─────────────────────────────────────────────────────────┐  │
│  │              localStorage API                            │  │
│  │  Key: 'nco-push-enabled'                                │  │
│  │  Value: 'true' (changed from 'false')                   │  │
│  └─────────────────────────────────────────────────────────┘  │
│                                              │                  │
│                                              │ 3. Storage Event │
│                                              │    (cross-tab)   │
│                                              ▼                  │
│                                   ┌──────────────────────┐    │
│                                   │  window.dispatchEvent│    │
│                                   │  type: 'storage'     │    │
│                                   │  key: 'nco-push-enabled'  │
│                                   │  newValue: 'true'    │    │
│                                   │  oldValue: 'false'   │    │
│                                   └──────────────────────┘    │
│                                              │                  │
│                                              │ 4. Event received│
│                                              ▼                  │
│                                   ┌──────────────────────┐    │
│                                   │ useEffect listener   │    │
│                                   │ handleStorageChange()│    │
│                                   └──────────────────────┘    │
│                                              │                  │
│                                              │ 5. State update  │
│                                              ▼                  │
│                                   ┌──────────────────────┐    │
│                                   │ setPushEnabled(true) │    │
│                                   │ setNotifications()   │    │
│                                   └──────────────────────┘    │
│                                              │                  │
│                                              │ 6. Re-render     │
│                                              ▼                  │
│                                   ┌──────────────────────┐    │
│                                   │  UI Updates:         │    │
│                                   │  • Bell → BellRing   │    │
│                                   │  • Gray → Green      │    │
│                                   │  • Toast notification│    │
│                                   └──────────────────────┘    │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

## Sequence Diagram

```
Tab A                localStorage           Storage API          Tab B
  │                       │                     │                  │
  │ User toggles         │                     │                  │
  │ notification         │                     │                  │
  ├──────────────────────>│                    │                  │
  │ setItem('nco-push-   │                     │                  │
  │ enabled', 'true')    │                     │                  │
  │                      │                     │                  │
  │                      │ Dispatch event      │                  │
  │                      ├────────────────────>│                  │
  │                      │                     │                  │
  │                      │                     │ storage event    │
  │                      │                     ├─────────────────>│
  │                      │                     │                  │
  │                      │                     │ handleStorageChange()
  │                      │                     │                  │
  │                      │                     │ setPushEnabled(true)
  │                      │                     │                  │
  │                      │                     │ setNotifications()
  │                      │                     │                  │
  │                      │                     │ UI re-renders    │
  │                      │                     │ ✅ Synced!       │
```

## Code Flow

### 1. Initial State (Component Mount)

```typescript
// Tab A and Tab B both read from localStorage on mount
const [pushEnabled, setPushEnabled] = useState(() => {
  return localStorage.getItem('nco-push-enabled') === 'true';
});
```

### 2. User Action (Tab A)

```typescript
// User clicks toggle button in Tab A
const togglePushNotifications = useCallback(() => {
  if (pushPermission !== 'granted') {
    requestPushPermission();
  } else {
    const newState = !pushEnabled; // false → true
    setPushEnabled(newState);      // Update React state
    localStorage.setItem('nco-push-enabled', newState ? 'true' : 'false'); // Write to localStorage
    setNotifications(prev => [{
      id: `notif_${Date.now()}`,
      message: newState ? '브라우저 알림 활성화됨' : '브라우저 알림 비활성화됨',
      type: 'info',
      timestamp: Date.now()
    }, ...prev.slice(0, 9)]);
  }
}, [pushPermission, pushEnabled, requestPushPermission]);
```

### 3. Storage Event (Cross-Tab)

```typescript
// Tab B receives storage event automatically
useEffect(() => {
  const handleStorageChange = (e: StorageEvent) => {
    if (e.key === 'nco-push-enabled' && e.newValue !== null) {
      const newEnabled = e.newValue === 'true';
      setPushEnabled(newEnabled);  // Sync state with localStorage
      // Show notification about the change
      setNotifications(prev => [{
        id: `notif_sync_${Date.now()}`,
        message: `다른 탭에서 브라우저 알림이 ${newEnabled ? '활성화' : '비활성화'}됨`,
        type: 'info',
        timestamp: Date.now()
      }, ...prev.slice(0, 9)]);
    }
  };

  window.addEventListener('storage', handleStorageChange);
  return () => window.removeEventListener('storage', handleStorageChange);
}, []);
```

### 4. UI Update (Tab B)

```typescript
// React automatically re-renders when pushEnabled changes
<button
  onClick={togglePushNotifications}
  className={`flex items-center gap-2 px-3 py-2 rounded-lg transition-colors ${
    pushEnabled && pushPermission === 'granted'
      ? 'bg-green-500/20 text-green-400 border border-green-500/30'  // ✅ Updated
      : pushPermission === 'denied'
      ? 'bg-red-500/10 text-red-400 border border-red-500/30 cursor-not-allowed'
      : 'bg-muted hover:bg-muted/80'
  }`}
>
  {pushEnabled && pushPermission === 'granted' ? (
    <BellRing className="w-4 h-4" />  // ✅ Updated icon
  ) : (
    <Bell className="w-4 h-4" />
  )}
</button>
```

## Key Points

1. **Storage Event Only Fires in Other Tabs**
   - Same tab: `localStorage.setItem()` → No event
   - Other tabs: Automatic `storage` event

2. **Empty Dependency Array**
   - `useEffect(() => { ... }, [])` runs once on mount
   - No need to track `pushEnabled` in dependencies

3. **Automatic Cleanup**
   - Return function removes event listener on unmount
   - Prevents memory leaks

4. **Type Safety**
   - `StorageEvent` is a built-in TypeScript type
   - `e.key` and `e.newValue` are type-safe

5. **User Feedback**
   - In-app notifications inform user of sync
   - Different messages for initiating tab vs syncing tab

## Browser Compatibility

| Browser | Storage Event Support |
|---------|----------------------|
| Chrome | ✅ Yes (4+) |
| Firefox | ✅ Yes (3.5+) |
| Safari | ✅ Yes (4+) |
| Edge | ✅ Yes (All versions) |
| IE | ✅ Yes (9+) |

## Performance

- **Event Listener**: Negligible overhead
- **State Updates**: Only when localStorage changes
- **Notifications**: Array sliced to max 10 items
- **Re-renders**: Minimal (only affected components)

## Security

- **Same Origin Policy**: Events only fire for same origin
- **No XSS Risk**: localStorage values are not rendered as HTML
- **Type Checking**: `e.newValue` is validated before use

## Limitations

1. **Same Origin Only**: Tabs must be on same domain
2. **No Initial Sync**: Only syncs on change, not on mount
3. **localStorage Required**: Won't work if localStorage is disabled
4. **Browser Tab Only**: Won't sync across browser windows (different processes)

## Alternative Approaches Considered

### 1. BroadcastChannel API
```typescript
const channel = new BroadcastChannel('nco-push-settings');
channel.postMessage({ pushEnabled: true });
channel.onmessage = (e) => setPushEnabled(e.data.pushEnabled);
```
**Pros**: More control, can send complex data
**Cons**: More code, less browser support, requires manual messaging

### 2. Polling localStorage
```typescript
useEffect(() => {
  const interval = setInterval(() => {
    const value = localStorage.getItem('nco-push-enabled') === 'true';
    if (value !== pushEnabled) setPushEnabled(value);
  }, 1000);
  return () => clearInterval(interval);
}, [pushEnabled]);
```
**Pros**: Simple, guaranteed to work
**Cons**: Wasteful, 1-second delay, continuous polling

### 3. Service Worker
```typescript
navigator.serviceWorker.controller.postMessage({ type: 'SYNC_PUSH_SETTING' });
```
**Pros**: Works across all tabs, persistent
**Cons**: Complex setup, requires service worker, overkill for this use case

## Conclusion

The `storage` event listener approach is the optimal solution:
- ✅ Simple implementation (10 lines of code)
- ✅ Excellent browser support
- ✅ Zero performance overhead
- ✅ Type-safe with TypeScript
- ✅ Automatic cleanup
- ✅ User feedback included
