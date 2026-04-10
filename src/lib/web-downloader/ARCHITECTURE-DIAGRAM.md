# Resource Downloader - Architecture Diagram

## System Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                         Web Downloader Plugin                        │
│                      (vite-web-downloader-plugin.ts)                 │
└───────────────────────────┬─────────────────────────────────────────┘
                            │
                            ▼
        ┌───────────────────────────────────────────┐
        │      downloadPageResources()              │
        │   (Convenience Function)                  │
        └───────────────┬───────────────────────────┘
                        │
                        ▼
┌───────────────────────────────────────────────────────────────────┐
│                    ResourceDownloader Class                        │
├───────────────────────────────────────────────────────────────────┤
│                                                                    │
│  1. Resource Extraction                                            │
│     ┌────────────────────────────────────────────────────┐       │
│     │  extractResources(page: Page)                      │       │
│     │                                                     │       │
│     │  ├─ extractImages()      → <img>, CSS backgrounds  │       │
│     │  ├─ extractFonts()       → @font-face              │       │
│     │  ├─ extractStylesheets() → <link>, @import         │       │
│     │  ├─ extractScripts()     → <script src="">         │       │
│     │  ├─ extractMedia()       → <video>, <audio>        │       │
│     │  └─ extractOtherResources() → JSON, XML            │       │
│     └────────────────────────────────────────────────────┘       │
│                            │                                       │
│                            ▼                                       │
│  2. Parallel Download Engine                                       │
│     ┌────────────────────────────────────────────────────┐       │
│     │  downloadAll(resources: ResourceItem[])            │       │
│     │                                                     │       │
│     │  Uses: promisePool(items, task, concurrency)       │       │
│     │                                                     │       │
│     │  ├─ Concurrent downloads (default: 10)             │       │
│     │  ├─ Progress tracking callbacks                    │       │
│     │  └─ Error handling with retries                    │       │
│     └────────────────────────────────────────────────────┘       │
│                            │                                       │
│                            ▼                                       │
│  3. Resource Processing                                            │
│     ┌────────────────────────────────────────────────────┐       │
│     │  downloadResource(resource: ResourceItem)          │       │
│     │                                                     │       │
│     │  ├─ Resolve URL (relative → absolute)              │       │
│     │  ├─ Generate local path                            │       │
│     │  ├─ Ensure directory exists                        │       │
│     │  ├─ Download with axios                            │       │
│     │  ├─ Retry on failure (exponential backoff)         │       │
│     │  └─ Save to disk                                   │       │
│     └────────────────────────────────────────────────────┘       │
│                            │                                       │
│                            ▼                                       │
│  4. Statistics & Reporting                                         │
│     ┌────────────────────────────────────────────────────┐       │
│     │  getStats()                                        │       │
│     │                                                     │       │
│     │  ├─ Total resources                                │       │
│     │  ├─ By type (image, font, css, js, etc.)          │       │
│     │  ├─ By status (completed, failed, pending)         │       │
│     │  └─ Total size                                     │       │
│     └────────────────────────────────────────────────────┘       │
│                                                                    │
└────────────────────────────────────────────────────────────────────┘
```

## Resource Extraction Flow

```
Page Load
    │
    ▼
┌─────────────────────────────────────────────────────┐
│         Extract Resources by Type                   │
└─────────────────────────────────────────────────────┘
    │
    ├─────────────────────┬─────────────────────┬─────────────────────┐
    ▼                     ▼                     ▼                     ▼
┌────────┐          ┌────────┐          ┌──────────┐          ┌─────────┐
│ Images │          │ Fonts  │          │   CSS    │          │   JS    │
├────────┤          ├────────┤          ├──────────┤          ├─────────┤
│ <img>  │          │@font-  │          │<link>    │          │<script> │
│ srcset │          │ face   │          │@import   │          │  src    │
│ CSS bg │          │        │          │          │          │         │
└────────┘          └────────┘          └──────────┘          └─────────┘
    │                     │                     │                     │
    └─────────────────────┴─────────────────────┴─────────────────────┘
                                    │
                                    ▼
                        ┌───────────────────────┐
                        │  Resource Collection  │
                        │  (Map<url, Resource>) │
                        └───────────────────────┘
                                    │
                                    ▼
                        ┌───────────────────────┐
                        │  Deduplication        │
                        │  (Track seen URLs)    │
                        └───────────────────────┘
```

## Parallel Download Flow

```
Resource Collection
    │
    ▼
┌───────────────────────────────────────────────────────┐
│              Promise Pool                              │
│  (Concurrent execution with limit)                     │
└───────────────────────────────────────────────────────┘
    │
    ├────────┬────────┬────────┬────────┬────────┐
    ▼        ▼        ▼        ▼        ▼        ▼
┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐
│Worker 1│ │Worker 2│ │Worker 3│ │Worker 4│ │Worker 5│ │ ... 10 │
├────────┤ ├────────┤ ├────────┤ ├────────┤ ├────────┤ ├────────┤
│Download│ │Download│ │Download│ │Download│ │Download│ │Download│
│Image 1 │ │Font 1  │ │CSS 1   │ │JS 1    │ │Image 2 │ │Video 1 │
└────────┘ └────────┘ └────────┘ └────────┘ └────────┘ └────────┘
    │        │        │        │        │        │
    └────────┴────────┴────────┴────────┴────────┘
                      │
                      ▼
            ┌─────────────────┐
            │  Progress Update │
            │  onProgress()    │
            └─────────────────┘
                      │
                      ▼
            ┌─────────────────┐
            │   Save to Disk   │
            │  (by type dir)   │
            └─────────────────┘
```

## Error Handling Flow

```
Download Attempt
    │
    ▼
┌─────────────────┐
│  axios.get()    │
└─────────────────┘
    │
    ├─── Success ──────────────────┐
    │                              │
    └─── Error ──────────┐         │
                         ▼         ▼
                ┌────────────────────────┐
                │  Retry Logic           │
                │  (Exponential Backoff) │
                └────────────────────────┘
                         │
        ┌────────────────┼────────────────┐
        │                │                │
    Attempt 1       Attempt 2       Attempt 3
    (wait 1s)       (wait 2s)       (wait 4s)
        │                │                │
        └────────────────┴────────────────┘
                         │
                ┌────────┴────────┐
                │                 │
            Success           Final Fail
                │                 │
                ▼                 ▼
        ┌──────────────┐   ┌──────────────┐
        │ status:      │   │ status:      │
        │ 'completed'  │   │ 'failed'     │
        │              │   │ error: msg   │
        └──────────────┘   └──────────────┘
```

## Path Generation Flow

```
Resource URL
    │
    ▼
┌────────────────────────────────────┐
│  urlToLocalPath()                  │
└────────────────────────────────────┘
    │
    ▼
┌────────────────────────────────────┐
│  Parse URL                          │
│  new URL(url, baseUrl)              │
└────────────────────────────────────┘
    │
    ├─── Valid URL ────────┐
    │                      │
    └─── Invalid ──────────┤
                           ▼
                  ┌────────────────┐
                  │  Hash URL      │
                  │  hashUrl()     │
                  └────────────────┘
                           │
                           ▼
    ┌──────────────────────────────────┐
    │  Get Resource Type Directory     │
    │  - images/                       │
    │  - fonts/                        │
    │  - css/                          │
    │  - js/                           │
    │  - videos/                       │
    │  - audio/                        │
    │  - data/                         │
    │  - other/                        │
    └──────────────────────────────────┘
                           │
                           ▼
    ┌──────────────────────────────────┐
    │  Add Extension if Missing        │
    │  .png, .woff2, .css, .js, etc.   │
    └──────────────────────────────────┘
                           │
                           ▼
    ┌──────────────────────────────────┐
    │  Final Local Path                │
    │  images/path/to/image.png        │
    └──────────────────────────────────┘
```

## Progress Tracking Flow

```
downloadAll() starts
    │
    ▼
┌────────────────────────────────────┐
│  Initialize Progress               │
│  { total, completed: 0, failed: 0 }│
└────────────────────────────────────┘
    │
    ▼
For each resource:
    │
    ├─── Before Download ──────────────┐
    │                                  │
    │  ┌────────────────────────────┐  │
    │  │  updateProgress()          │  │
    │  │  status = 'downloading'    │  │
    │  │  current = url             │  │
    │  └────────────────────────────┘  │
    │                │                 │
    │                ▼                 │
    │  ┌────────────────────────────┐  │
    │  │  onProgress callback       │  │
    │  │  → WebSocket / Console     │  │
    │  └────────────────────────────┘  │
    │                                  │
    ├─── After Download (Success) ─────┤
    │                                  │
    │  ┌────────────────────────────┐  │
    │  │  updateProgress()          │  │
    │  │  completed++               │  │
    │  │  percentage = calc         │  │
    │  └────────────────────────────┘  │
    │                                  │
    └─── After Download (Failure) ─────┤
                                       │
       ┌────────────────────────────┐  │
       │  updateProgress()          │  │
       │  failed++                  │  │
       │  percentage = calc         │  │
       └────────────────────────────┘  │
                                       │
    ───────────────────────────────────┘
                    │
                    ▼
    ┌────────────────────────────────┐
    │  Final Progress Update         │
    │  current = null                │
    │  percentage = 100              │
    └────────────────────────────────┘
```

## Data Flow

```
┌─────────────────┐
│  Playwright     │
│  Page Object    │
└────────┬────────┘
         │
         ▼
┌─────────────────────────────────┐
│  page.evaluate()                │
│  - DOM traversal                │
│  - CSS parsing                  │
│  - Extract URLs                 │
└────────┬────────────────────────┘
         │
         ▼
┌─────────────────────────────────┐
│  ResourceItem[]                 │
│  { type, url, localPath }       │
└────────┬────────────────────────┘
         │
         ▼
┌─────────────────────────────────┐
│  Map<url, ResourceItem>         │
│  (Deduplication)                │
└────────┬────────────────────────┘
         │
         ▼
┌─────────────────────────────────┐
│  Promise Pool                   │
│  (Parallel execution)           │
└────────┬────────────────────────┘
         │
         ▼
┌─────────────────────────────────┐
│  axios HTTP requests            │
│  (Download resources)           │
└────────┬────────────────────────┘
         │
         ▼
┌─────────────────────────────────┐
│  fs.writeFile()                 │
│  (Save to disk)                 │
└────────┬────────────────────────┘
         │
         ▼
┌─────────────────────────────────┐
│  DownloadResult                 │
│  { success, downloaded, failed }│
└─────────────────────────────────┘
```

## Component Interaction

```
┌───────────────────────────────────────────────────────────────┐
│                    Client (Browser)                            │
│                                                                │
│  ┌──────────────────────────────────────────────────┐         │
│  │  WebSocket Connection                             │         │
│  │  ws://localhost:6260/api/web-downloader          │         │
│  └──────────────────┬───────────────────────────────┘         │
└────────────────────┼────────────────────────────────────────┘
                     │
                     │ Progress Updates
                     │
                     ▼
┌───────────────────────────────────────────────────────────────┐
│              vite-web-downloader-plugin.ts                     │
│                                                                │
│  ┌──────────────────────────────────────────────────┐         │
│  │  WebSocket Handler                                │         │
│  │  - Receives download request                      │         │
│  │  - Calls downloadPageResources()                  │         │
│  │  - Sends progress updates                         │         │
│  └──────────────────┬───────────────────────────────┘         │
└────────────────────┼────────────────────────────────────────┘
                     │
                     │ Download request
                     │
                     ▼
┌───────────────────────────────────────────────────────────────┐
│              ResourceDownloader                                │
│                                                                │
│  ┌──────────────────────────────────────────────────┐         │
│  │  extractResources()                               │         │
│  │  downloadAll()                                    │         │
│  │  onProgress callback                              │         │
│  └──────────────────┬───────────────────────────────┘         │
└────────────────────┼────────────────────────────────────────┘
                     │
                     │ HTTP requests
                     │
                     ▼
┌───────────────────────────────────────────────────────────────┐
│                   Target Website                               │
│                   (example.com)                                │
└───────────────────────────────────────────────────────────────┘
```

## File System Output

```
downloads/
└── example-site/
    ├── images/
    │   ├── logo.png
    │   ├── hero.jpg
    │   └── icons/
    │       └── favicon.ico
    │
    ├── fonts/
    │   ├── Inter-Regular.woff2
    │   └── Inter-Bold.woff2
    │
    ├── css/
    │   ├── main.css
    │   └── vendor.css
    │
    ├── js/
    │   ├── app.js
    │   └── vendor.js
    │
    ├── videos/
    │   └── intro.mp4
    │
    ├── audio/
    │   └── notification.mp3
    │
    ├── data/
    │   ├── config.json
    │   └── manifest.xml
    │
    └── other/
        └── unknown-file.dat
```

## Summary

The Resource Downloader provides a complete, production-ready solution for downloading all web resources with:

- **8 resource types** supported
- **Parallel downloads** with configurable concurrency
- **Progress tracking** with real-time callbacks
- **Automatic retries** with exponential backoff
- **Smart path generation** and organization
- **Robust error handling**
- **WebSocket integration ready**

Status: ✅ Phase 1.3 Complete
