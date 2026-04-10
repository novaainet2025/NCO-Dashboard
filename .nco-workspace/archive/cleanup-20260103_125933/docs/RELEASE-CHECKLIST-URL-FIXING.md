# Release Checklist: URL Fixing Feature

**Feature Name:** Broken Link Detection, Verification, and Repair System for Web Downloader

**Version Target:** 2.1.0 (Minor version bump - new feature)

**Release Date:** TBD

---

## 1. CODE REVIEW ITEMS

### 1.1 Core Implementation Files

- [ ] **PreviewEditor.tsx** (`/src/components/web-downloader/PreviewEditor.tsx`)
  - [ ] Verify `BrokenLink` interface is properly typed with all required fields:
    - `file: string` - HTML file path
    - `type: 'src' | 'href' | 'background'` - Link attribute type
    - `originalUrl: string` - Original broken URL
    - `element: string` - HTML element selector
    - `status: 'missing' | 'invalid' | 'external'` - Link status
    - `suggestedFix?: string` - AI-suggested fix
    - `selected?: boolean` - UI selection state
  - [ ] Review link scanning logic for CSS selectors and DOM traversal
  - [ ] Verify error handling for malformed URLs
  - [ ] Check memory management for large HTML files
  - [ ] Ensure no XSS vulnerabilities in URL handling
  - [ ] Validate HTML parsing and element detection logic
  - [ ] Review state management (brokenLinks, isScanning, isRepairing states)
  - [ ] Verify cleanup of temporary data on component unmount

- [ ] **WebDownloaderPage.tsx** (`/src/pages/WebDownloaderPage.tsx`)
  - [ ] Review `repairAllLinks()` function:
    - Scan detection logic
    - Link filtering and validation
    - Repair request payload structure
  - [ ] Review `redownloadMissing()` function:
    - Missing resource detection
    - Redownload logic
    - Error handling and retry logic
  - [ ] Check API endpoint calls:
    - `/api/downloader/tasks/{taskId}/repair-broken-links`
    - `/api/downloader/tasks/{taskId}/scan-broken-links`
    - `/api/downloader/tasks/{taskId}/redownload-missing`
  - [ ] Verify loading states and UI feedback
  - [ ] Check error message display and user communication
  - [ ] Review permission checks and access controls

- [ ] **Web Downloader Library** (`/src/lib/web-downloader/downloader.ts`)
  - [ ] Review URL normalization function:
    - Protocol handling (http, https, etc.)
    - Query parameter preservation
    - Fragment/hash handling
    - Relative URL resolution
  - [ ] Verify resource type detection:
    - Content-Type header parsing
    - File extension analysis
    - Media type classification
  - [ ] Check path generation logic:
    - Directory structure creation
    - File naming consistency
    - Special character handling
  - [ ] Validate external resource detection
  - [ ] Review error recovery mechanisms

### 1.2 API Integration

- [ ] Backend endpoint implementations exist and match frontend calls:
  - [ ] `POST /api/downloader/tasks/{taskId}/scan-broken-links`
  - [ ] `POST /api/downloader/tasks/{taskId}/repair-broken-links`
  - [ ] `POST /api/downloader/tasks/{taskId}/redownload-missing`
- [ ] API request/response contracts are documented
- [ ] Error response codes are properly defined (400, 404, 422, 500)
- [ ] Rate limiting applied if applicable
- [ ] Request validation middleware configured
- [ ] Response serialization handles large datasets
- [ ] API versioning strategy (if applicable)

### 1.3 Type Safety

- [ ] All TypeScript types strictly typed (no `any`)
- [ ] Interfaces for `BrokenLink`, `LinkRepair`, `ScanResult` defined
- [ ] Generic types used appropriately for collections
- [ ] Discriminated unions for status/type fields
- [ ] No type assertions without justification
- [ ] Utility types imported from `@/types/*` correctly
- [ ] Strict mode enabled in tsconfig

### 1.4 Code Quality Standards

- [ ] No console.log statements left in code (use proper logging)
- [ ] ESLint passes without warnings
- [ ] No unused variables or imports
- [ ] Functions under 50 lines (complexity rule)
- [ ] Comments explain "why", not "what"
- [ ] Proper error boundaries for async operations
- [ ] No hardcoded values (use constants)
- [ ] Consistent naming conventions (camelCase for variables)

### 1.5 Performance Review

- [ ] Link scanning doesn't block UI rendering
- [ ] Large file handling (>50MB) tested
- [ ] Memory usage profiled (no leaks)
- [ ] Debouncing applied to scan operations
- [ ] Caching strategy for repeated scans
- [ ] Request throttling for API calls
- [ ] Bundle size impact analyzed (new code < 50KB gzipped)

### 1.6 Security Review

- [ ] URL validation prevents injection attacks
- [ ] File paths sanitized (no directory traversal)
- [ ] No execution of user-provided URLs
- [ ] CORS headers properly configured for API calls
- [ ] Sensitive data not logged (URLs, credentials)
- [ ] Input validation on all API endpoints
- [ ] Output escaping for HTML display
- [ ] No hardcoded credentials or API keys

---

## 2. TEST COVERAGE REQUIREMENTS

### 2.1 Unit Tests

**File:** `/tests/unit/web-downloader/link-repair.test.ts` (CREATE IF NOT EXISTS)

- [ ] URL normalization tests:
  - [ ] Relative URL resolution (../assets/image.png)
  - [ ] Protocol-relative URLs (//example.com/file.js)
  - [ ] Fragment/hash removal (#section)
  - [ ] Query parameter handling (?v=1.0)
  - [ ] Invalid URL handling (malformed syntax)
  - [ ] Data URL filtering (data:image/png;base64,...)
  - [ ] JavaScript protocol filtering (javascript:void(0))

- [ ] Link detection tests:
  - [ ] `<img src="...">` detection
  - [ ] `<a href="...">` detection
  - [ ] `<link href="...">` detection
  - [ ] CSS background-image detection
  - [ ] Nested element handling
  - [ ] Shadow DOM elements (if applicable)
  - [ ] Dynamically inserted elements

- [ ] Status classification tests:
  - [ ] Missing file detection (404)
  - [ ] Invalid URL detection (malformed)
  - [ ] External resource classification
  - [ ] Local resource classification

- [ ] Repair suggestion tests:
  - [ ] Suggest fix for moved files
  - [ ] Suggest alternative for external URLs
  - [ ] Handle multiple possible fixes

**Minimum Coverage:** 85% for link repair logic

### 2.2 Integration Tests

**File:** `/tests/e2e/web-downloader-link-repair.spec.ts` (CREATE IF NOT EXISTS)

- [ ] **Scan Workflow:**
  - [ ] User downloads website
  - [ ] User opens preview editor
  - [ ] User clicks "Scan Broken Links"
  - [ ] Broken links are detected and displayed
  - [ ] Link list shows file, URL, type, status
  - [ ] Suggested fixes are populated where applicable
  - [ ] Can select/deselect individual links

- [ ] **Repair Workflow:**
  - [ ] Selected links repair successfully
  - [ ] Success message displays
  - [ ] Files are updated on disk
  - [ ] HTML structure preserved after repair
  - [ ] Repair progress tracked
  - [ ] Error messages clear for failed repairs

- [ ] **Redownload Workflow:**
  - [ ] Missing resources detected
  - [ ] Redownload initiates correctly
  - [ ] Progress bar updates
  - [ ] Files downloaded to correct location
  - [ ] HTML references updated

- [ ] **Edge Cases:**
  - [ ] Large files (>100MB) handled
  - [ ] Thousands of links (>1000) handled
  - [ ] Mixed broken and valid links
  - [ ] External resources properly identified
  - [ ] Concurrent operations don't conflict
  - [ ] User can cancel mid-operation
  - [ ] Errors don't corrupt files

### 2.3 Visual Regression Tests

**File:** `/tests/e2e/web-downloader-link-repair-visual.spec.ts` (CREATE IF NOT EXISTS)

- [ ] Broken Links Panel layout
  - [ ] Panel renders at correct size
  - [ ] Scrolling works for large lists
  - [ ] Icons render correctly
  - [ ] Text truncation handled properly

- [ ] UI elements:
  - [ ] Scan button state (enabled/disabled/loading)
  - [ ] Repair button visibility (only when links selected)
  - [ ] Loading spinners display
  - [ ] Success/error toast notifications
  - [ ] Status badges rendering (missing/invalid/external)

- [ ] Responsive design:
  - [ ] Desktop layout (1920x1080)
  - [ ] Tablet layout (768x1024)
  - [ ] Mobile layout (375x812)

### 2.4 Performance Tests

**File:** `/tests/performance/web-downloader-link-repair.perf.ts` (CREATE IF NOT EXISTS)

- [ ] Scan performance:
  - [ ] 500 links scanned in < 2s
  - [ ] 1000 links scanned in < 5s
  - [ ] Memory usage < 50MB for typical websites
  - [ ] No memory leaks after multiple scans

- [ ] Repair performance:
  - [ ] 100 links repaired in < 3s
  - [ ] Batch operations don't timeout

- [ ] UI responsiveness:
  - [ ] Scan doesn't block main thread
  - [ ] 60 FPS maintained during long operations
  - [ ] Scroll performance smooth with large lists

### 2.5 Accessibility Tests

**File:** `/tests/a11y/web-downloader-link-repair.a11y.ts` (CREATE IF NOT EXISTS)

- [ ] Keyboard navigation:
  - [ ] Tab through link list
  - [ ] Enter to select/deselect
  - [ ] Escape to close panel
  - [ ] Arrow keys navigate list

- [ ] Screen reader compatibility:
  - [ ] Button labels announced
  - [ ] Link count announced
  - [ ] Status badges announced (missing/invalid)
  - [ ] Operation progress announced

- [ ] Color contrast:
  - [ ] Status badges readable (WCAG AA minimum)
  - [ ] Buttons readable
  - [ ] Error messages readable

- [ ] Form accessibility:
  - [ ] All inputs have labels
  - [ ] Error states announced
  - [ ] Required fields indicated

### 2.6 Browser Compatibility Tests

- [ ] Chrome/Chromium (latest 2 versions)
- [ ] Firefox (latest 2 versions)
- [ ] Safari (latest 2 versions)
- [ ] Edge (latest 2 versions)

---

## 3. DOCUMENTATION UPDATES

### 3.1 User Documentation

**File:** `/docs/features/WEB-DOWNLOADER-LINK-REPAIR.md` (CREATE)

```markdown
# Web Downloader: Link Repair Feature

## Overview
Detect and repair broken links in downloaded websites automatically.

## Features
- Automatic broken link detection
- Link status classification (missing, invalid, external)
- AI-powered repair suggestions
- Batch repair operations
- Redownload missing resources

## Usage

### Scanning for Broken Links
1. Download a website using Web Downloader
2. Open the preview editor
3. Click "Scan Broken Links" button
4. Wait for scan to complete
5. Review detected issues

### Repairing Links
1. Select links to repair from the list
2. Click "Repair Selected" button
3. Monitor progress
4. Verify repairs in HTML files

### Redownloading Resources
1. Click "Redownload Missing"
2. System detects missing resources
3. Downloads missing files
4. Updates HTML references

## Link Status Types
- **Missing:** File referenced but not found locally
- **Invalid:** Malformed URL syntax
- **External:** Links to external domains

## Troubleshooting
[Add troubleshooting section]
```

### 3.2 API Documentation

**File:** `/docs/api/WEB-DOWNLOADER-ENDPOINTS.md` (UPDATE)

Add sections for new endpoints:

```markdown
## Scan Broken Links
POST /api/downloader/tasks/{taskId}/scan-broken-links

Request:
- taskId: string (required)

Response:
{
  "taskId": "uuid",
  "brokenLinks": [
    {
      "file": "index.html",
      "type": "src",
      "originalUrl": "./missing-image.png",
      "element": "img.header-image",
      "status": "missing"
    }
  ],
  "totalCount": 5,
  "missingCount": 2,
  "invalidCount": 1,
  "externalCount": 2
}

## Repair Broken Links
POST /api/downloader/tasks/{taskId}/repair-broken-links

Request:
{
  "repairs": [
    {
      "file": "index.html",
      "originalUrl": "./missing-image.png",
      "suggestedFix": "./assets/images/missing-image.png",
      "type": "src"
    }
  ]
}

Response:
{
  "success": true,
  "repaired": 5,
  "failed": 0,
  "results": [...]
}

## Redownload Missing Resources
POST /api/downloader/tasks/{taskId}/redownload-missing

Request:
- taskId: string (required)

Response:
{
  "taskId": "uuid",
  "downloadedCount": 10,
  "failedCount": 1,
  "totalTime": "2.5s"
}
```

### 3.3 Developer Documentation

**File:** `/docs/development/WEB-DOWNLOADER-ARCHITECTURE.md` (UPDATE)

Add section:

```markdown
## Link Repair System Architecture

### Components
1. **LinkScanner** - Detects broken links in HTML
2. **LinkValidator** - Validates link syntax and resources
3. **LinkRepair** - Suggests and applies repairs
4. **ResourceDownloader** - Redownloads missing resources

### Data Flow
HTML Files → Scanner → Validator → Repair Suggestions → User Confirmation → Apply Repairs

### Key Functions
- `scanBrokenLinks()` - Scan downloaded files
- `validateLinks()` - Validate link syntax
- `suggestRepairs()` - Generate repair suggestions
- `repairLinks()` - Apply repairs to HTML

### Configuration
Located in `.nco-workspace/config/web-downloader.json`:
- Max scan timeout (default: 30s)
- Max links to process (default: 10000)
- External URL handling (allow/block)
```

### 3.4 Changelog Entry

**File:** `.nco-workspace/docs/changelog/2.1.0.md` (CREATE)

```markdown
# Release 2.1.0 - Web Downloader Link Repair

**Release Date:** [DATE]
**Version:** 2.1.0
**Type:** Feature Release

## New Features

### Broken Link Detection and Repair System
- Automatically detect broken links in downloaded websites
- Classify link status (missing, invalid, external)
- AI-powered repair suggestions
- Batch repair operations
- Redownload missing resources functionality

### Components Added
- `PreviewEditor.tsx` - Enhanced with link scanning UI
- `BrokenLink` interface - Type-safe link representation
- `/api/downloader/tasks/{taskId}/scan-broken-links` - Link scanning endpoint
- `/api/downloader/tasks/{taskId}/repair-broken-links` - Repair endpoint
- `/api/downloader/tasks/{taskId}/redownload-missing` - Redownload endpoint

## Improvements
- Link validation now handles edge cases (relative URLs, fragments)
- Better resource type detection (Content-Type + file extension)
- Improved error messages for broken resources

## Bug Fixes
- Fixed broken image link handling in CSS background-image
- Improved external link classification
- Better handling of protocol-relative URLs

## Breaking Changes
None

## Deprecations
None

## Known Issues
- Scanning large websites (>10000 resources) may take > 5s
- External resource repair limited to common patterns

## Dependencies
- New: none
- Updated: none

## Migration Guide
No migration needed. Feature is opt-in via "Scan Broken Links" button.

## Contributors
[Add contributor names]
```

### 3.5 README Update

**File:** `README.md` (UPDATE)

Add to feature list:
```markdown
- Web Downloader with broken link detection and repair
```

---

## 4. VERSION BUMP STRATEGY

### Current Version
**2.0.0** (from package.json)

### New Version
**2.1.0** (minor version bump)

**Rationale:**
- Adds new feature (broken link repair)
- Backward compatible (no breaking changes)
- Follows Semantic Versioning (MAJOR.MINOR.PATCH)

### Files to Update

1. **package.json**
   ```json
   "version": "2.1.0"
   ```

2. **src/types/app.ts** (if version constant exists)
   ```typescript
   export const APP_VERSION = '2.1.0';
   ```

3. **vite.config.ts** (if version referenced)
   ```typescript
   define: {
     __APP_VERSION__: JSON.stringify('2.1.0'),
   }
   ```

4. **.nco-workspace/config.json** (if applicable)
   ```json
   "version": "2.1.0"
   ```

### Git Tagging

```bash
# Create annotated tag
git tag -a v2.1.0 -m "Release 2.1.0: Web Downloader Link Repair Feature"

# Push tag to remote
git push origin v2.1.0

# Or create GitHub Release
gh release create v2.1.0 -F .nco-workspace/docs/changelog/2.1.0.md
```

### Build and Publish

```bash
# Build production bundle
npm run build

# Verify bundle size impact
npm run analyze:bundle

# Run full test suite
npm run test

# Generate release notes
npm run generate:release-notes
```

---

## 5. RELEASE CHECKLIST SIGN-OFF

### Pre-Release (Phase 1)

- [ ] All code review items completed
- [ ] No open comments on PR
- [ ] All required checks pass (lint, type check, tests)
- [ ] Performance impact assessed (< 5% bundle size increase)
- [ ] Security review completed
- [ ] No console errors/warnings in browser
- [ ] All tests passing (unit, integration, e2e)

### Testing (Phase 2)

- [ ] Unit tests: 85%+ coverage
- [ ] Integration tests: All passing
- [ ] E2E tests: All passing
- [ ] Visual regression: No unexpected changes
- [ ] Performance tests: All within thresholds
- [ ] Accessibility tests: WCAG AA compliance
- [ ] Manual testing completed:
  - [ ] Scan broken links (small website < 50 links)
  - [ ] Scan broken links (large website > 1000 links)
  - [ ] Repair selected links
  - [ ] Redownload missing resources
  - [ ] Test error cases (invalid URLs, network timeout)

### Documentation (Phase 3)

- [ ] User guide created/updated
- [ ] API documentation updated
- [ ] Developer guide updated
- [ ] Changelog entry written
- [ ] README.md updated
- [ ] Inline code comments added (complex logic)
- [ ] Examples provided in docs

### Version & Release (Phase 4)

- [ ] Version bumped to 2.1.0
- [ ] package.json updated
- [ ] All version constants updated
- [ ] Git commit created: `chore: bump version to 2.1.0`
- [ ] Git tag created: `v2.1.0`
- [ ] Production build successful
- [ ] Bundle size acceptable (< 5% increase)
- [ ] GitHub release created with changelog

### Post-Release (Phase 5)

- [ ] Release notes published
- [ ] PR merged to main
- [ ] Build verified on main branch
- [ ] Monitor for issues in production
- [ ] Update internal documentation
- [ ] Announce release to team

---

## 6. KNOWN LIMITATIONS & FUTURE WORK

### Current Limitations
1. Link repair suggestions limited to file move detection
2. External resource repair not supported (design decision)
3. Scan timeout: 30 seconds max
4. Max links to process: 10,000 per scan

### Future Enhancements
- [ ] AI-powered link repair suggestions (v2.2.0)
- [ ] Automatic archive.org fallback for broken external links
- [ ] Batch scheduled scanning
- [ ] Link repair history and rollback
- [ ] Integration with version control (git)

---

## 7. ROLLBACK PROCEDURE

If critical issues found after release:

```bash
# Revert release commit
git revert <commit-hash>

# Delete release tag
git tag -d v2.1.0
git push origin :v2.1.0

# Revert package.json version to 2.0.0
# Commit: "chore: rollback version to 2.0.0"

# Close GitHub release as "cancelled"
gh release delete v2.1.0
```

---

## SIGN-OFF

- [ ] **Code Owner:** [Name] - Date: ___
- [ ] **QA Lead:** [Name] - Date: ___
- [ ] **Product Manager:** [Name] - Date: ___
- [ ] **Release Manager:** [Name] - Date: ___

---

**Last Updated:** 2025-12-23
**Status:** Ready for Review
