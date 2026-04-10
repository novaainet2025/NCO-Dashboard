# LiveEditor Architecture Diagram

## System Overview

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           NCO Web Downloader                                │
│                                                                             │
│  ┌───────────────────────────────────────────────────────────────────────┐ │
│  │                      WebDownloaderPage                                 │ │
│  │                                                                        │ │
│  │  ┌────────────┐  ┌────────────┐  ┌────────────┐  ┌────────────┐     │ │
│  │  │   Task 1   │  │   Task 2   │  │   Task 3   │  │   Task 4   │     │ │
│  │  │            │  │            │  │            │  │            │     │ │
│  │  │ [Live Edit]│  │ [Live Edit]│  │ [Live Edit]│  │ [Live Edit]│     │ │
│  │  └─────┬──────┘  └────────────┘  └────────────┘  └────────────┘     │ │
│  │        │                                                              │ │
│  │        │ onClick                                                      │ │
│  │        ▼                                                              │ │
│  │  ┌────────────────────────────────────────────────────────────────┐  │ │
│  │  │              LiveEditor Component                              │  │ │
│  │  │                                                                │  │ │
│  │  │  ┌──────────────────────────────────────────────────────────┐ │  │ │
│  │  │  │                    Header/Toolbar                        │ │  │ │
│  │  │  │  [File Selector] [Modes] [History] [Actions] [Save]     │ │  │ │
│  │  │  └──────────────────────────────────────────────────────────┘ │  │ │
│  │  │                                                                │  │ │
│  │  │  ┌────────────────────────┬──────────────────────────────────┐ │  │ │
│  │  │  │                        │                                  │ │  │ │
│  │  │  │   Canvas Area          │   PropertyPanel                  │ │  │ │
│  │  │  │                        │                                  │ │  │ │
│  │  │  │  ┌──────────────────┐  │   ┌──────────────────────────┐  │ │  │ │
│  │  │  │  │                  │  │   │  AI Modify Section       │  │ │  │ │
│  │  │  │  │  iframe          │  │   ├──────────────────────────┤  │ │  │ │
│  │  │  │  │  ┌────────────┐  │  │   │  Style Section          │  │ │  │ │
│  │  │  │  │  │            │  │  │   │  - Typography           │  │ │  │ │
│  │  │  │  │  │  Edited    │  │  │   │  - Background           │  │ │  │ │
│  │  │  │  │  │  HTML      │  │  │   │  - Border               │  │ │  │ │
│  │  │  │  │  │  Page      │  │  │   ├──────────────────────────┤  │ │  │ │
│  │  │  │  │  │            │  │  │   │  Layout Section         │  │ │  │ │
│  │  │  │  │  │  + Script  │  │  │   │  - Layout               │  │ │  │ │
│  │  │  │  │  │            │  │  │   │  - Spacing              │  │ │  │ │
│  │  │  │  │  └────────────┘  │  │   │  - Size                 │  │ │  │ │
│  │  │  │  │                  │  │   ├──────────────────────────┤  │ │  │ │
│  │  │  │  └──────────────────┘  │   │  Effects Section        │  │ │  │ │
│  │  │  │                        │   │  - Shadow               │  │ │  │ │
│  │  │  │  [Selection Overlay]   │   │  - Opacity              │  │ │  │ │
│  │  │  │                        │   │  - Transform            │  │ │  │ │
│  │  │  └────────────────────────┴───│  - Filter               │  │ │  │ │
│  │  │                                └──────────────────────────┘  │ │  │ │
│  │  │                                                                │  │ │
│  │  │  [Notification System]                                         │  │ │
│  │  └────────────────────────────────────────────────────────────────┘  │ │
│  │                                                                        │ │
│  └────────────────────────────────────────────────────────────────────────┘ │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

## Component Hierarchy

```
LiveEditor
│
├─ Header
│  ├─ FileSelector
│  ├─ ModeSelector
│  │  ├─ SelectMode
│  │  ├─ DragMode
│  │  └─ PanMode
│  ├─ HistoryControls
│  │  ├─ UndoButton
│  │  └─ RedoButton
│  ├─ ElementActions
│  │  ├─ DuplicateButton
│  │  ├─ DeleteButton
│  │  └─ LockButton
│  ├─ ViewOptions
│  │  ├─ OverlayToggle
│  │  ├─ GridToggle
│  │  └─ RulersToggle
│  ├─ ZoomControls
│  │  ├─ ZoomOut
│  │  ├─ ZoomLevel
│  │  └─ ZoomIn
│  └─ SaveButton
│
├─ CanvasArea
│  ├─ Rulers (optional)
│  ├─ GridOverlay (optional)
│  ├─ iframe
│  │  └─ InjectedScript
│  │     ├─ SelectionHandler
│  │     ├─ HoverHandler
│  │     └─ MessageListener
│  └─ SelectionOverlay (conditional)
│
├─ PropertyPanel (conditional)
│  ├─ Header
│  ├─ ElementInfo
│  ├─ Tabs
│  │  ├─ AITab
│  │  │  └─ AIModifySection
│  │  ├─ StyleTab
│  │  │  ├─ TypographySection
│  │  │  ├─ BackgroundSection
│  │  │  └─ BorderSection
│  │  ├─ LayoutTab
│  │  │  ├─ LayoutSection
│  │  │  ├─ SpacingSection
│  │  │  └─ SizeSection
│  │  └─ EffectsTab
│  │     └─ EffectsSection
│  └─ Footer
│
└─ NotificationSystem
   └─ Notification (auto-dismiss)
```

## Data Flow

```
┌─────────────────────────────────────────────────────────────────────┐
│                        User Interactions                            │
└─────────────────────────────────────────────────────────────────────┘
                                  │
                                  ▼
┌─────────────────────────────────────────────────────────────────────┐
│                        LiveEditor State                             │
│                                                                     │
│  selectedElement ◄────────┐                                         │
│  hoveredElement           │                                         │
│  mode                     │                                         │
│  undoHistory              │                                         │
│  redoHistory              │                                         │
│  zoom                     │                                         │
│  showPropertyPanel        │                                         │
│  notification             │                                         │
└───────────────────────────┼─────────────────────────────────────────┘
                            │
                            │ postMessage
                            │
┌───────────────────────────┼─────────────────────────────────────────┐
│                        iframe                                       │
│                                                                     │
│  Injected Script ────────┘                                          │
│  - Click Handler                                                    │
│  - Hover Handler                                                    │
│  - Message Listener                                                 │
│  - Style Updater                                                    │
│                                                                     │
│  HTML Content                                                       │
│  - Modified elements                                                │
│  - Applied styles                                                   │
└─────────────────────────────────────────────────────────────────────┘
```

## Communication Protocol

```
┌──────────────────┐                              ┌──────────────────┐
│  Parent Window   │                              │     iframe       │
│  (LiveEditor)    │                              │  (Edited Page)   │
└──────────────────┘                              └──────────────────┘
        │                                                    │
        │  1. Load iframe with HTML                         │
        ├───────────────────────────────────────────────────►│
        │                                                    │
        │  2. Inject selection script                       │
        ├───────────────────────────────────────────────────►│
        │                                                    │
        │                                                    │ 3. User clicks element
        │                                                    │
        │  4. elementSelected (postMessage)                 │
        │◄───────────────────────────────────────────────────┤
        │                                                    │
        │ 5. Update selectedElement state                   │
        │ 6. Show PropertyPanel                             │
        │                                                    │
        │                                                    │ 7. User changes style
        │                                                    │    in PropertyPanel
        │                                                    │
        │  8. updateStyle (postMessage)                     │
        ├───────────────────────────────────────────────────►│
        │                                                    │
        │                                                    │ 9. Apply style to element
        │                                                    │
        │  10. Request HTML snapshot                        │
        ├───────────────────────────────────────────────────►│
        │                                                    │
        │  11. htmlSnapshot (postMessage)                   │
        │◄───────────────────────────────────────────────────┤
        │                                                    │
        │ 12. Add to undo history                           │
        │                                                    │
        │                                                    │ 13. User presses Ctrl+S
        │                                                    │
        │  14. Request HTML snapshot                        │
        ├───────────────────────────────────────────────────►│
        │                                                    │
        │  15. htmlSnapshot (postMessage)                   │
        │◄───────────────────────────────────────────────────┤
        │                                                    │
        │ 16. POST to /api/web-downloader/save-html         │
        ├──────────────────────────┐                        │
        │                          │                        │
        │                          ▼                        │
        │                    ┌──────────┐                   │
        │                    │  Server  │                   │
        │                    └──────────┘                   │
        │                          │                        │
        │ 17. Save success         │                        │
        │◄─────────────────────────┘                        │
        │                                                    │
        │ 18. Show success notification                     │
        │                                                    │
```

## State Management

```
┌─────────────────────────────────────────────────────────────────────┐
│                          LiveEditor State                           │
└─────────────────────────────────────────────────────────────────────┘
    │
    ├─ UI State
    │  ├─ isFullscreen: boolean
    │  ├─ selectedFile: string
    │  ├─ mode: 'select' | 'drag' | 'pan'
    │  ├─ iframeLoaded: boolean
    │  ├─ showPropertyPanel: boolean
    │  ├─ showOverlay: boolean
    │  ├─ showGrid: boolean
    │  ├─ showRulers: boolean
    │  ├─ zoom: number (25-200)
    │  └─ elementLocked: boolean
    │
    ├─ Element State
    │  ├─ selectedElement: SelectedElement | null
    │  │  ├─ id: string
    │  │  ├─ selector: string
    │  │  ├─ tagName: string
    │  │  ├─ className: string
    │  │  ├─ elementId: string
    │  │  ├─ text: string
    │  │  ├─ innerHTML: string
    │  │  ├─ outerHTML: string
    │  │  ├─ styles: ElementStyles
    │  │  ├─ rect: DOMRect
    │  │  └─ path: number[]
    │  │
    │  └─ hoveredElement: SelectedElement | null
    │
    ├─ History State
    │  ├─ undoHistory: HistoryEntry[] (max 50)
    │  │  ├─ id: string
    │  │  ├─ type: string
    │  │  ├─ timestamp: number
    │  │  ├─ element: SelectedElement | null
    │  │  ├─ previousValue: any
    │  │  ├─ newValue: any
    │  │  └─ html: string
    │  │
    │  └─ redoHistory: HistoryEntry[]
    │
    ├─ Drag State (Phase 7)
    │  ├─ isDragging: boolean
    │  ├─ startX: number
    │  ├─ startY: number
    │  ├─ elementId: string
    │  └─ initialRect: DOMRect | null
    │
    ├─ Resize State (Phase 7)
    │  ├─ isResizing: boolean
    │  ├─ handle: ResizeHandle | null
    │  ├─ startX: number
    │  ├─ startY: number
    │  ├─ elementId: string
    │  └─ initialRect: DOMRect | null
    │
    ├─ Notification State
    │  └─ notification: Notification | null
    │     ├─ type: 'success' | 'error' | 'info' | 'warning'
    │     ├─ message: string
    │     └─ timestamp: number
    │
    └─ Saving State
       └─ isSaving: boolean
```

## Event Flow

```
User Action                  Event Handler              State Update              Side Effect
─────────────────────────────────────────────────────────────────────────────────────────────

Click element in iframe  →   handleClick (iframe)   →   postMessage            →  Parent receives
                                                          'elementSelected'         elementSelected

                                                                                →  setSelectedElement()
                                                                                →  Show PropertyPanel

Change style in panel    →   handleStyleChange      →   postMessage            →  iframe receives
                                                          'updateStyle'             updateStyle

                                                                                →  element.style[prop] = value
                                                                                →  Request HTML snapshot

                                                      →   Add to undoHistory

Press Ctrl+Z             →   handleUndo             →   Get last history       →  postMessage
                                                                                   'restoreHTML'

                                                      →   Move to redoHistory   →  iframe restores HTML

Press Ctrl+S             →   handleSave             →   Request snapshot       →  POST to API

                                                      →   setIsSaving(true)     →  Server saves file

                                                                                →  Show notification

Delete element           →   handleDeleteElement    →   postMessage            →  iframe removes element
                                                          'deleteElement'

                                                      →   setSelectedElement(null)
                                                                                →  Add to history

Duplicate element        →   handleDuplicateElement →   postMessage            →  iframe clones element
                                                          'duplicateElement'

                                                                                →  Add to history
```

## File Structure

```
src/components/web-downloader/
├─ LiveEditor.tsx                 (Main component - 1,000+ lines)
├─ LiveEditor.types.ts            (Type definitions - 200+ lines)
├─ LiveEditor.md                  (Documentation)
├─ index.ts                       (Exports)
│
├─ examples/
│  └─ LiveEditorExample.tsx       (Usage examples - 500+ lines)
│
├─ __tests__/
│  └─ LiveEditor.test.tsx         (Tests - 400+ lines)
│
└─ property-panel/
   ├─ PropertyPanel.tsx           (Main panel)
   ├─ types.ts                    (Panel types)
   ├─ PropertySection.tsx         (Section wrapper)
   │
   ├─ inputs/
   │  ├─ ColorInput.tsx
   │  ├─ NumberInput.tsx
   │  └─ SelectInput.tsx
   │
   └─ sections/
      ├─ AIModifySection.tsx
      ├─ TypographySection.tsx
      ├─ BackgroundSection.tsx
      ├─ BorderSection.tsx
      ├─ LayoutSection.tsx
      ├─ SpacingSection.tsx
      ├─ SizeSection.tsx
      └─ EffectsSection.tsx
```

## Technology Stack

```
┌────────────────────────────────────────────────────────────────────┐
│                        Frontend Stack                              │
├────────────────────────────────────────────────────────────────────┤
│  React 19              - UI Library                                │
│  TypeScript 5.9        - Type Safety                               │
│  Tailwind CSS 3.4      - Styling                                   │
│  Framer Motion         - Animations                                │
│  Lucide React          - Icons                                     │
└────────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────────┐
│                        API Layer                                   │
├────────────────────────────────────────────────────────────────────┤
│  GET  /api/web-downloader/tasks/:id/files?type=html               │
│  POST /api/web-downloader/save-html                                │
└────────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────────┐
│                        Communication                               │
├────────────────────────────────────────────────────────────────────┤
│  postMessage API       - iframe ↔ Parent                           │
│  Fetch API             - HTTP Requests                             │
│  DOM API               - Element Manipulation                      │
└────────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────────┐
│                        State Management                            │
├────────────────────────────────────────────────────────────────────┤
│  React Hooks           - useState, useRef, useEffect               │
│  React Hooks           - useCallback, useMemo                      │
│  Local State           - Component State                           │
└────────────────────────────────────────────────────────────────────┘
```

## Performance Optimizations

```
1. Event Delegation
   - iframe: body-level listeners (not per-element)
   - Efficient event handling

2. Memoization
   - useMemo: Expensive calculations
   - useCallback: Function stability

3. Lazy Loading
   - PropertyPanel: Only when element selected
   - AnimatePresence: Smooth mount/unmount

4. Throttling
   - Style updates: Debounced
   - Scroll/Resize: Throttled

5. History Management
   - Max 50 entries
   - Automatic cleanup

6. Optimistic Updates
   - UI updates immediately
   - Server sync async
```

## Security Considerations

```
1. iframe Sandbox
   ✓ postMessage API (safe cross-origin)
   ✓ Isolated execution context
   ✓ No direct DOM access

2. Input Validation
   ✓ Sanitize user input
   ✓ Validate CSS values
   ✓ Check file paths

3. XSS Prevention
   ✓ No innerHTML with user input
   ✓ Escape special characters
   ✓ Content Security Policy

4. CSRF Protection
   ✓ CSRF tokens (production)
   ✓ SameSite cookies
   ✓ Origin validation
```

---

**Version:** 1.0.0 (Phase 6)
**Last Updated:** 2025-12-25
**License:** MIT
