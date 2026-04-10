# URL Fixing System Architecture

**NCO Dashboard Web Downloader - Link Repair & CDN Pattern Handling**

## Overview

The URL Fixing System is a multi-layered architecture that handles broken links, CDN patterns, and URL normalization in downloaded web content. It operates at three stages:

1. **Download Phase** - Initial resource mapping and link transformation
2. **Verification Phase** - Scanning and detecting broken links
3. **Repair Phase** - Interactive link fixing and pattern-based repairs

---

## Component Diagram

```mermaid
graph TB
    subgraph "Frontend Layer"
        UI["PreviewEditor.tsx<br/>(UI Component)"]
        Scanner["Link Scanner<br/>(scanBrokenLinks)"]
        Repairer["Link Repairer<br/>(repairBrokenLinks)"]
        Inspector["Element Inspector<br/>(iframe injection)"]
    end

    subgraph "Backend Plugin Layer"
        API["Web Downloader API<br/>(vite-web-downloader-plugin.ts)"]
        Verifier["Link Verifier<br/>(autoVerifyAndFixLinks)"]
        Fixer["HTML Link Fixer<br/>(fixHtmlLinks)"]
        CDNMatcher["CDN Pattern Matcher<br/>(findLocalMatch)"]
    end

    subgraph "Data Layer"
        ResMap["Resource Map<br/>(resource-map.json)"]
        FileMap["File Mapping<br/>(in-memory)"]
        HTMLFiles["HTML Files<br/>(storage)"]
        TaskState["Task Metadata<br/>(.nco-workspace)"]
    end

    subgraph "Pattern Matchers"
        WebflowCDN["Webflow CDN"]
        ShopifyCDN["Shopify CDN"]
        CloudinaryCDN["Cloudinary CDN"]
        ImgurCDN["Imgur CDN"]
        CloudfrontCDN["CloudFront CDN"]
        GoogleFontsCDN["Google Fonts CDN"]
    end

    UI -->|"1. Trigger Scan"| Scanner
    Scanner -->|"2. HTTP Request"| API
    API -->|"3. Execute Scan"| Verifier
    Verifier -->|"4. Build File Map"| FileMap
    Verifier -->|"5. Check Links"| HTMLFiles
    Verifier -->|"6. Suggest Fixes"| Fixer
    Fixer -->|"7. Match Patterns"| CDNMatcher
    CDNMatcher -->|"8. Lookup Local File"| ResMap
    CDNMatcher -->|"9. Pattern Check"| PatternBank["Pattern Database"]

    API -->|"10. Return Results"| UI
    UI -->|"11. Show Broken Links"| Inspector

    UI -->|"12. User Selects Fix"| Repairer
    Repairer -->|"13. Apply Repair"| API
    API -->|"14. Update HTML"| HTMLFiles
    API -->|"15. Save to Disk"| TaskState

    PatternBank -.->|"Regex Patterns"| CDNMatcher

    style UI fill:#4A90E2,stroke:#2E5C8A,color:#fff
    style API fill:#7B68EE,stroke:#5A4BB8,color:#fff
    style ResMap fill:#50C878,stroke:#2D7A4A,color:#fff
    style FileMap fill:#50C878,stroke:#2D7A4A,color:#fff
    style CDNMatcher fill:#FF6B6B,stroke:#C92A2A,color:#fff
```

---

## Data Flow Diagram

### Phase 1: Download & Initial Link Fixing

```mermaid
sequenceDiagram
    participant Browser as Browser/UI
    participant Backend as Backend Plugin
    participant Downloader as Resource Downloader
    participant Storage as Disk Storage
    participant Mapper as Resource Mapper

    Browser->>Backend: POST /api/downloader/download
    Backend->>Downloader: Start download
    Downloader->>Downloader: Extract resources<br/>(img, script, css, font)
    Downloader->>Downloader: Download each resource<br/>with hash-based naming
    Downloader->>Mapper: Create resource mappings<br/>(originalUrl → localPath)
    Mapper->>Storage: Save resource-map.json
    Downloader->>Downloader: Get HTML content
    Downloader->>Backend: Fix links in HTML<br/>(fixHtmlLinks)
    Backend->>Storage: Save HTML with<br/>fixed local paths
    Backend->>Browser: Return task with<br/>status & progress
```

### Phase 2: Link Verification & Detection

```mermaid
sequenceDiagram
    participant UI as PreviewEditor.tsx
    participant API as API Endpoint
    participant Verifier as autoVerifyAndFixLinks
    participant FileSystem as File System
    participant Inspector as Link Inspector

    UI->>UI: User clicks "Scan Broken Links"
    UI->>API: POST /api/downloader/tasks/{id}/scan
    API->>Verifier: Execute verification
    Verifier->>FileSystem: Scan all local files<br/>build fileMap
    Verifier->>Inspector: Read HTML files
    Inspector->>Inspector: Find all src/href/url()
    Inspector->>FileSystem: Look up each resource<br/>in fileMap
    Inspector->>Inspector: Classify:<br/>- Verified (local file exists)<br/>- Fixed (fuzzy match found)<br/>- Broken (no match)
    API->>API: Format results with<br/>suggestions
    API->>UI: Return {verified, fixed,<br/>broken, brokenLinks[]}
    UI->>UI: Display broken links<br/>panel with suggestions
```

### Phase 3: Link Repair & Update

```mermaid
sequenceDiagram
    participant UI as PreviewEditor.tsx
    participant User as User Selection
    participant API as API Endpoint
    participant Fixer as HTML Fixer
    participant Storage as Storage
    participant Cache as Browser Cache

    UI->>UI: Show broken links with<br/>suggested fixes
    User->>UI: Select links to fix
    User->>UI: Click "Batch Fix Selected"
    UI->>API: POST /api/downloader/tasks/{id}/repair
    API->>Fixer: Apply selected repairs
    Fixer->>Fixer: Generate replacement<br/>HTML
    API->>Storage: Write updated HTML
    API->>UI: Return updated<br/>file content
    UI->>Cache: Invalidate iframe cache<br/>(add timestamp param)
    UI->>UI: Reload iframe with<br/>fixed HTML
    User->>UI: Visual verification<br/>in preview
```

---

## Core Functions & Modules

### 1. Resource Mapping (Download Phase)

**File:** `vite-web-downloader-plugin.ts`

**Key Functions:**

```typescript
// Normalize downloaded filenames with hash prefix
function normalizeFileName(url: string, hash: string): string {
  // Returns: {hash}-{original-name}.{ext}
  // Example: "a1b2c3d4-style.css"
}

// Create persistent resource mapping
interface ResourceMapping {
  originalUrl: string;      // https://cdn.example.com/style.css
  localPath: string;        // css/a1b2c3d4-style.css
  relativePath: string;     // ../css/a1b2c3d4-style.css
  type: string;             // css, js, image, font
  originalName: string;     // style.css
  hash: string;             // a1b2c3d4
  size: number;
  downloadedAt: string;
}

// Save resource map to disk
async function saveResourceMap(
  saveDir: string,
  mapping: ResourceMapFile
): Promise<void>

// Load previously saved mappings
async function loadResourceMap(
  saveDir: string
): Promise<ResourceMapFile | null>
```

### 2. HTML Link Fixing (Download Phase)

**Function:** `fixHtmlLinks()`

```typescript
function fixHtmlLinks(
  html: string,
  resourceMap: Map<string, string>,
  baseUrl: string
): string {
  // Fixes three types of link references:

  // 1. src attributes (img, script, video, audio, iframe, source, embed)
  html = fixSrcAttributes(html, resourceMap, baseUrl);

  // 2. href attributes (link, a)
  html = fixHrefAttributes(html, resourceMap, baseUrl);

  // 3. CSS url() functions (background-image, @import, etc.)
  html = fixCSSUrls(html, resourceMap, baseUrl);

  return html;
}
```

**Pattern Matching:**
- Extracts absolute URL from relative/absolute references
- Looks up in resource map
- Replaces with local path or leaves intact if not downloaded

### 3. CDN Pattern Matcher

**Function:** `findLocalMatch()` with CDN patterns

```typescript
// Supported CDN patterns
const cdnPatterns = [
  /https:\/\/cdn\.prod\.website-files\.com\/[^\s"'<>]+/g,     // Webflow
  /https:\/\/assets\.website-files\.com\/[^\s"'<>]+/g,        // Webflow
  /https:\/\/uploads-ssl\.webflow\.com\/[^\s"'<>]+/g,         // Webflow
  /https:\/\/global-uploads\.webflow\.com\/[^\s"'<>]+/g,      // Webflow
  /https:\/\/cdn\.shopify\.com\/[^\s"'<>]+/g,                 // Shopify
  /https:\/\/images\.unsplash\.com\/[^\s"'<>]+/g,             // Unsplash
  /https:\/\/res\.cloudinary\.com\/[^\s"'<>]+/g,              // Cloudinary
  /https:\/\/i\.imgur\.com\/[^\s"'<>]+/g,                     // Imgur
  /https:\/\/[^\s"'<>]*\.cloudfront\.net\/[^\s"'<>]+/g        // CloudFront
];

// Fuzzy filename matching
function findLocalMatch(remoteFileName: string): [URL, string] | undefined {
  // Extracts filename from CDN URL
  // Searches resource map by:
  //   1. Exact match
  //   2. Contains substring (first 15 chars)
  //   3. Reverse contains
  // Returns: [originalUrl, localPath]
}
```

### 4. Link Verification & Detection

**Function:** `autoVerifyAndFixLinks()`

```typescript
interface VerificationResult {
  verified: number;      // Links pointing to existing local files
  fixed: number;         // Links repaired via fuzzy matching
  broken: number;        // Links with no match found
  brokenLinks?: BrokenLink[];
}

async function autoVerifyAndFixLinks(
  task: DownloadTask,
  phase: 'download' | 'migration'
): Promise<VerificationResult> {
  // 1. Build file map from all local resources
  const fileMap: Record<string, string> = {};
  scanLocalFiles(task.saveDir);
  // Maps: {filename.lowercase: fullPath, relativePath.lowercase: fullPath}

  // 2. Read all HTML files
  const htmlFiles = findHtmlFilesRecursive(htmlDir);

  // 3. For each HTML file:
  //    - Find all src/href/url() attributes
  //    - Check if local file exists in fileMap
  //    - Attempt fuzzy match if not found
  //    - Record broken links

  return { verified, fixed, broken, brokenLinks };
}
```

### 5. Frontend Link Scanner & Repairer

**File:** `src/components/web-downloader/PreviewEditor.tsx`

```typescript
interface BrokenLink {
  file: string;              // "index.html"
  originalUrl: string;       // "https://cdn.example.com/img.png"
  type: 'src' | 'href' | 'url';  // attribute type
  selector?: string;         // CSS selector or element info
  suggested?: {
    localPath: string;       // "images/a1b2c3d4-img.png"
    confidence: number;      // 0-100%
    reason: string;          // "Exact filename match"
  };
  selected?: boolean;        // User selected for repair
}

// Scan for broken links via API
const scanBrokenLinks = useCallback(async () => {
  setIsScanning(true);
  const response = await fetch(`/api/downloader/tasks/${taskId}/scan`);
  const result = await response.json();
  setBrokenLinks(result.brokenLinks);
  setShowBrokenLinksPanel(true);
}, [taskId]);

// Batch repair selected links
const repairBrokenLinks = useCallback(async () => {
  const selected = brokenLinks.filter(l => l.selected && l.suggested);

  const response = await fetch(`/api/downloader/tasks/${taskId}/repair`, {
    method: 'POST',
    body: JSON.stringify({ links: selected })
  });

  // Reload HTML in iframe to verify fixes
  iframeRef.current.src += `?_ts=${Date.now()}`;
}, [brokenLinks, taskId]);
```

### 6. Server-Side Extension Conversion

**Function:** Converting dynamic extensions to static HTML

```typescript
// Patterns for server-side extensions
const serverExtensions = /\.(php|asp|aspx|jsp|cfm|cgi|pl|py|rb|do|action|shtml|phtml|php[3-8]?)$/i;

// Convert <a href="about.php"> → <a href="about.html">
html = html.replace(
  /(<a[^>]*\s)href\s*=\s*["']([^"']*\.(php|asp|...))["']/gi,
  (match, prefix, href) => {
    const newHref = href.replace(serverExtensions, '.html');
    return prefix + 'href="' + newHref + '"';
  }
);

// Convert <form action="contact.asp"> → <form action="contact.html">
html = html.replace(
  /(<form[^>]*\s)action\s*=\s*["']([^"']*\.(php|asp|...))["']/gi,
  (match, prefix, action) => {
    const newAction = action.replace(serverExtensions, '.html');
    return prefix + 'action="' + newAction + '"';
  }
);
```

---

## Extension Points for New CDN Patterns

### How to Add Support for New CDN

#### 1. **Update CDN Pattern List**

**File:** `vite-web-downloader-plugin.ts` (lines ~2072-2082)

```typescript
const cdnPatterns = [
  // ... existing patterns ...
  /https:\/\/YOUR_CDN_DOMAIN\.com\/[^\s"'<>]+/g,  // Your CDN Name
];
```

**Pattern Format Guide:**
- Use `/https:\/\/` for HTTPS prefix
- Escape dots: `\.`
- Use `[^\s"'<>]+` to match path segment
- `g` flag for global matching

**Example Patterns:**

```typescript
// AWS S3
/https:\/\/[a-z0-9-]+\.s3[\w-]*\.amazonaws\.com\/[^\s"'<>]+/g

// Firebase Storage
/https:\/\/firebasestorage\.googleapis\.com\/[^\s"'<>]+/g

// Vercel CDN
/https:\/\/[a-z0-9-]+\.vercel\.app\/[^\s"'<>]+/g

// Custom domain (e.g., assets.mycompany.com)
/https:\/\/assets\.mycompany\.com\/[^\s"'<>]+/g
```

#### 2. **Improve Fuzzy Matching**

**Function:** `findLocalMatch()` (lines ~2085-2094)

Current algorithm:
1. Extract filename from CDN URL (split by `/`, remove query string)
2. Compare with local files using:
   - Exact name match
   - Substring match (first 15 chars)
   - Contains relationship

**To Enhance:**

```typescript
// Add file type awareness
function findLocalMatch(
  remoteFileName: string,
  expectedType?: 'image' | 'script' | 'style' | 'font'
): [string, string] | undefined {
  const cleanName = remoteFileName
    .replace(/\.[^.]+$/, '')  // Remove extension
    .toLowerCase();

  return Array.from(resourceMap.entries()).find(([url, localPath]) => {
    // Filter by type if specified
    if (expectedType) {
      const ext = path.extname(localPath);
      if (!isExpectedType(ext, expectedType)) return false;
    }

    // Add similarity scoring
    const similarity = calculateSimilarity(cleanName, localPath);
    return similarity > 0.7;  // 70% match threshold
  });
}

// Levenshtein distance or similar
function calculateSimilarity(str1: string, str2: string): number {
  // Implementation of string similarity algorithm
}
```

#### 3. **Add Specialized Pattern Handler**

For CDNs with unique structures, create specialized handlers:

```typescript
// Example: CloudFlare Images has specific structure
async function handleCloudFlarePattern(cdnUrl: string): Promise<string | null> {
  // CloudFlare: https://myaccount.cloudflareimages.com/
  //   /variants/[account-hash]/[image-id]

  const match = cdnUrl.match(
    /\/variants\/([a-z0-9]+)\/([a-z0-9]+)/i
  );

  if (!match) return null;

  const [, accountHash, imageId] = match;

  // Search local files by image ID pattern
  return Array.from(resourceMap.entries()).find(([url, path]) => {
    return path.includes(imageId) || url.includes(imageId);
  })?.[1];
}
```

#### 4. **Add CDN-Specific Configuration**

**File:** Create `cdn-config.ts`

```typescript
interface CDNConfig {
  name: string;
  pattern: RegExp;
  fileExtractor: (url: string) => string;  // Extract filename
  filenameNormalizer?: (name: string) => string;
  priority: number;  // Higher = check first
  handler?: (url: string) => Promise<string | null>;
}

const cdnConfigs: CDNConfig[] = [
  {
    name: 'Webflow',
    pattern: /https:\/\/cdn\.prod\.website-files\.com\//,
    fileExtractor: (url) => url.split('/').pop()?.split('?')[0] || '',
    priority: 100,
    handler: handleWebflowCDN
  },
  {
    name: 'Shopify',
    pattern: /https:\/\/cdn\.shopify\.com\//,
    fileExtractor: (url) => url.split('/').pop()?.split('?')[0] || '',
    priority: 95,
    handler: handleShopifyCDN
  },
  // ... more CDNs
];

// Usage in matcher
async function findLocalMatch(remoteUrl: string): Promise<string | null> {
  for (const config of cdnConfigs.sort((a, b) => b.priority - a.priority)) {
    if (!config.pattern.test(remoteUrl)) continue;

    if (config.handler) {
      const result = await config.handler(remoteUrl);
      if (result) return result;
    }

    // Fallback to generic matching
    const filename = config.fileExtractor(remoteUrl);
    const match = fuzzyMatch(filename);
    if (match) return match;
  }

  return null;
}
```

#### 5. **Add API Endpoint for Manual CDN Registration**

```typescript
// POST /api/downloader/cdn-patterns
// Allow users to register custom CDN patterns at runtime

interface RegisterCDNRequest {
  name: string;
  pattern: string;  // Regex pattern as string
  description?: string;
  fileExtractorLogic?: string;  // Custom extraction logic
}

app.post('/api/downloader/cdn-patterns', async (req, res) => {
  const { name, pattern } = req.body;

  try {
    const regex = new RegExp(pattern, 'g');
    cdnConfigs.push({
      name,
      pattern: regex,
      fileExtractor: (url) => url.split('/').pop()?.split('?')[0] || '',
      priority: 50,  // User patterns have lower priority
    });

    // Persist to config file
    await saveCDNConfig(cdnConfigs);
    res.json({ success: true, message: `Added CDN pattern: ${name}` });
  } catch (error) {
    res.status(400).json({ error: 'Invalid pattern' });
  }
});
```

---

## API Endpoints

### Scanning & Verification

```http
POST /api/downloader/tasks/{taskId}/scan
Content-Type: application/json

Response:
{
  "verified": 145,
  "fixed": 23,
  "broken": 8,
  "brokenLinks": [
    {
      "file": "index.html",
      "originalUrl": "https://cdn.example.com/missing.png",
      "type": "src",
      "suggested": {
        "localPath": "images/similar-file.png",
        "confidence": 65,
        "reason": "Filename similarity match"
      }
    }
  ]
}
```

### Repair & Update

```http
POST /api/downloader/tasks/{taskId}/repair
Content-Type: application/json

{
  "links": [
    {
      "file": "index.html",
      "originalUrl": "https://cdn.example.com/missing.png",
      "suggested": {
        "localPath": "images/similar-file.png"
      },
      "selected": true
    }
  ]
}

Response:
{
  "success": true,
  "repaired": 8,
  "failed": 0,
  "updatedFiles": ["index.html", "about.html"]
}
```

---

## Data Structures

### Resource Map File (`resource-map.json`)

```json
{
  "taskId": "task-uuid",
  "baseUrl": "https://example.com",
  "createdAt": "2025-12-23T10:00:00Z",
  "updatedAt": "2025-12-23T10:05:00Z",
  "resources": [
    {
      "originalUrl": "https://cdn.example.com/style.css?v=123",
      "localPath": "css/a1b2c3d4-style.css",
      "relativePath": "../css/a1b2c3d4-style.css",
      "type": "css",
      "originalName": "style.css",
      "hash": "a1b2c3d4",
      "size": 45230,
      "downloadedAt": "2025-12-23T10:01:00Z"
    },
    {
      "originalUrl": "https://images.unsplash.com/photo-abc123?w=800",
      "localPath": "images/e5f6g7h8-photo.jpg",
      "relativePath": "../images/e5f6g7h8-photo.jpg",
      "type": "image",
      "originalName": "photo.jpg",
      "hash": "e5f6g7h8",
      "size": 125840,
      "downloadedAt": "2025-12-23T10:02:00Z"
    }
  ]
}
```

### Task Metadata (`.nco-workspace/web-downloader-tasks.json`)

```json
{
  "tasks": [
    {
      "id": "task-uuid",
      "url": "https://example.com",
      "status": "completed",
      "progress": 100,
      "phase": "verification",
      "totalResources": 150,
      "downloadedResources": 145,
      "failedResources": 5,
      "bytesDownloaded": 2450000,
      "saveDir": "/path/to/downloads/task-uuid",
      "startedAt": "2025-12-23T10:00:00Z",
      "completedAt": "2025-12-23T10:15:00Z",
      "filesExist": true,
      "options": {
        "maxDepth": 3,
        "maxConcurrency": 5,
        "comparisonThreshold": 95,
        "enableVisualComparison": true,
        "cleanFramerClasses": false,
        "extractAnimations": true,
        "preserveFramerRuntime": true
      }
    }
  ],
  "savedAt": "2025-12-23T10:15:00Z"
}
```

---

## Sequence Flow Summary

1. **User initiates download** → Resources extracted & mapped
2. **HTML links fixed** → Resource references updated to local paths
3. **Files persisted** → resource-map.json saved with all mappings
4. **User opens preview** → HTML rendered in iframe
5. **User clicks "Scan"** → Backend builds file map, scans HTML
6. **Results displayed** → Broken links shown with suggestions
7. **User selects fixes** → Batch repair applied
8. **HTML updated** → Files written to disk
9. **Preview reloaded** → Cache invalidated, changes verified

---

## Performance Considerations

### File Map Building
- **Complexity:** O(n) where n = number of files
- **Optimization:** Incremental map updates
- **Caching:** File map persisted in resource-map.json

### Pattern Matching
- **Patterns checked:** 9 CDN patterns
- **Per-URL cost:** O(m) where m = number of patterns
- **Optimization:** Priority-ordered pattern list, early exit on match

### Fuzzy Matching
- **Algorithm:** Substring matching (fast) before similarity scoring (slower)
- **Threshold:** First 15 character comparison for efficiency
- **Falls back to:** Full similarity only if substring match fails

---

## Future Enhancements

1. **Machine Learning-based matching**
   - Train on file name similarity
   - Predict correct matches with confidence scores

2. **Incremental verification**
   - Only re-scan modified files
   - Cache verification results

3. **User-defined rules**
   - Allow patterns like `*.png → images/*.png`
   - Context-aware replacements

4. **Duplicate detection**
   - Identify duplicate files by content hash
   - Consolidate storage

5. **External resolver**
   - Fallback to original CDN if local file missing
   - Service worker proxy layer

6. **Analytics & reporting**
   - Track most common broken patterns
   - Suggest new CDN patterns to add

---

## Testing Scenarios

### Test Case 1: Webflow CDN Links
```html
<!-- Before -->
<img src="https://cdn.prod.website-files.com/abc123/image.png">

<!-- After (if downloaded) -->
<img src="images/d4e5f6g7-image.png">

<!-- After (if missing, suggested) -->
<!-- Shown in broken links panel for user approval -->
```

### Test Case 2: Multiple CDN Sources
```html
<!-- Shopify + Unsplash mixed -->
<img src="https://cdn.shopify.com/s/files/photo1.jpg">
<img src="https://images.unsplash.com/photo-2.jpg">

<!-- Both can be fixed if corresponding local files exist -->
```

### Test Case 3: Server-side Extension Conversion
```html
<!-- Before -->
<a href="about.php?id=123">About Us</a>
<form action="contact.asp" method="post">

<!-- After -->
<a href="about.html?id=123">About Us</a>
<form action="contact.html" method="post">
```

---

## Troubleshooting Guide

| Issue | Cause | Solution |
|-------|-------|----------|
| Links not fixed after repair | Pattern not in CDN list | Add custom pattern via API |
| Fuzzy matching too aggressive | Low threshold (15 chars) | Increase character threshold |
| Performance slow on large sites | O(n*m) pattern matching | Implement priority queue, caching |
| False positives in verification | External resources not checked | Skip URLs starting with `http://https://` |
| Resource map corrupted | Interrupted save | Implement atomic file writes |

---

## References

- **Plugin:** `/mnt/d/NCO-Dashboard/vite-web-downloader-plugin.ts`
- **Frontend:** `/mnt/d/NCO-Dashboard/src/components/web-downloader/PreviewEditor.tsx`
- **API Routes:** `/api/downloader/*`
- **Data Storage:** `.nco-workspace/web-downloader-tasks.json`
- **Resource Maps:** `{saveDir}/resource-map.json`

