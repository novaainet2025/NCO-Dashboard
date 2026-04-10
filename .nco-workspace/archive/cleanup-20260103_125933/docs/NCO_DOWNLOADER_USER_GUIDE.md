# NCO Web Downloader - User Guide

## Overview

The NCO Web Downloader is an intelligent website downloading and migration system that automatically detects different website platforms (Framer, Webflow, and general HTML sites) and applies specialized handling for each. It downloads complete websites with all assets, fixing animations, links, and preparing code for modern frameworks.

**Key Features:**
- Automatic site type detection
- Platform-specific optimizations (Framer, Webflow, general HTML)
- Real-time progress tracking
- Intelligent link repair and validation
- Next.js migration with component extraction
- Visual comparison and preview
- Component library extraction

---

## Table of Contents

1. [Getting Started](#getting-started)
2. [Site Type Detection](#site-type-detection)
3. [Platform-Specific Handling](#platform-specific-handling)
4. [Usage Guide](#usage-guide)
5. [Advanced Features](#advanced-features)
6. [Troubleshooting](#troubleshooting)
7. [Best Practices](#best-practices)

---

## Getting Started

### Accessing the Web Downloader

1. Open the NCO Dashboard
2. Navigate to the **Web Downloader** page
3. You'll see three main tabs:
   - **Downloads** - Main downloader interface
   - **Next.js** - Framework migration tools

### Basic Download

1. **Enter URL**: Paste the website URL in the input field
2. **Configure Options**:
   - **Max Depth**: How many page levels to crawl (default: 5)
   - **Comparison Threshold**: Image similarity tolerance (0.01 = 1%)
   - **Extract Animations**: Enable animation CSS extraction
3. **Start Download**: Click the "Download" button

The downloader automatically detects the site type and applies appropriate settings.

---

## Site Type Detection

The downloader automatically identifies three main site types:

### 1. Framer Sites

**Detection Indicators:**
- HTML contains `data-framer-appear-id` attributes
- Domain includes `framer.website`, `framer.com`, or `framer.ai`
- Presence of `data-framer-name` attributes
- Framer's animation classes and styles

**Characteristics:**
- Heavy use of opacity animations (opacity: 0.001 to 1)
- Transform-based animations (translateY, translateX, scale)
- Complex dynamic class names for animations
- Built-in Remix button and promotional elements
- Framer runtime dependencies

### 2. Webflow Sites

**Detection Indicators:**
- DOM elements with `w-webflow-*` classes
- Scripts from `webflow.io` domain
- Webflow asset CDN URLs (`uploads-ssl.webflow.com`, `global-uploads.webflow.com`)
- Webflow interaction data attributes
- Webflow badge elements

**Characteristics:**
- GSAP-based animations
- Complex CSS interactions and animations
- Webflow badge watermark
- Custom interaction scripts
- Hosted assets on Webflow CDN

### 3. General HTML Sites

**Detection Indicators:**
- Standard HTML structure without platform-specific attributes
- No Framer or Webflow indicators

**Characteristics:**
- Standard CSS and JavaScript
- Traditional link structure
- No platform-specific cleanup needed

---

## Platform-Specific Handling

### Framer Sites

#### Automatic Fixes Applied

**1. Animation Initial Values**
```
Original:  opacity: 0.001;
Fixed to:  opacity: 1;
```
The system fixes common Framer animation initializers that hide elements during page load.

**2. Transform Animations**
```
Original:  transform: translateY(20px); opacity: 0;
Fixed to:  transform: none; opacity: 1;
```
Removes initial transform values that cause elements to appear off-screen.

**3. Hidden Attributes**
```
Original:  visibility: hidden;
Fixed to:  visibility: visible;
```
Framer uses visibility: hidden for animation triggers. The downloader removes these.

**4. Framer Appear Attributes**
```
Removed:   data-framer-appear-id="..."
```
These attributes trigger Framer's animation system, which won't work without the Framer runtime.

**5. Promotional Elements**
- **Remix Button**: Automatically removed
  - Links with `framer.link` URLs
  - Text containing "Remix for free" or "Remix this project"

- **Branding**: Automatically removed
  - "Made in Framer" links
  - Framer badge elements

**6. Link Normalization**
```
Original:  /page (Framer internal link)
Fixed to:  page/index.html (Local file reference)
```

**7. Runtime Preservation** (Optional)
- If `preserveFramerRuntime` is enabled, original Framer JS is kept
- Useful for complex animations you want to test
- May require Framer polyfill for full functionality

#### Configuration Options

```javascript
{
  cleanFramerClasses: false,        // Convert dynamic classes to semantic ones
  extractAnimations: true,          // Extract animation CSS
  preserveFramerRuntime: true       // Keep Framer JS runtime
}
```

#### Example: Before and After

**Before Download:**
```html
<div data-framer-appear-id="xyz" style="opacity: 0.001; transform: translateY(20px)">
  <h1>Welcome</h1>
</div>
<a href="https://framer.link/remix">Remix this project</a>
```

**After Download (Framer):**
```html
<div style="opacity: 1; transform: none">
  <h1>Welcome</h1>
</div>
<!-- Remix button removed -->
```

---

### Webflow Sites

#### Automatic Fixes Applied

**1. Badge Removal**

Complete removal of Webflow watermark badge:
- HTML elements with `w-webflow-badge` class
- Associated scripts and stylesheets
- Fallback CSS hiding rules

```css
/* Added automatically */
.w-webflow-badge {
  display: none !important;
  visibility: hidden !important;
  opacity: 0 !important;
  pointer-events: none !important;
}
```

**2. Animation Preservation**
- Webflow uses GSAP for animations
- System preserves GSAP library and scripts
- Animation data attributes are maintained
- Visibility: hidden rules are overridden when needed

**3. CDN Asset Handling**

The system detects Webflow CDN URLs:
```
https://uploads-ssl.webflow.com/...
https://global-uploads.webflow.com/...
```

These are:
- Downloaded to local storage
- Links are updated in HTML files
- Organized by asset type

**4. Interaction Scripts**
- Webflow interaction data is preserved
- Custom interaction scripts are kept
- Event bindings remain functional

**5. Link Attributes**
```html
<!-- Webflow special attributes preserved -->
<a href="..." data-wf-link="...">Link</a>
```

#### Configuration for Webflow

Webflow sites automatically receive:
- Asset CDN URL detection
- GSAP library preservation
- Interaction data retention
- Badge complete removal

No special configuration needed - the system detects and handles automatically.

#### Example: Before and After

**Before Download:**
```html
<div class="w-webflow-badge">
  <a href="https://webflow.com">Made in Webflow</a>
</div>
<script src="https://d3e54v103j8qbb.cloudfront.net/js/webflow.js"></script>
<img src="https://uploads-ssl.webflow.com/abc123/image.webp">
```

**After Download (Webflow):**
```html
<!-- Badge completely removed -->
<script src="/js/webflow.js"></script>
<img src="/images/a1b2c3d4-image.webp">
```

---

### General HTML Sites

#### Processing Approach

For standard websites without Framer or Webflow indicators:

1. **Standard Link Resolution**
   - Converts absolute URLs to relative paths
   - Preserves proper file organization
   - Fixes broken asset references

2. **Resource Organization**
   ```
   downloads/task-id/
   ├── index.html
   ├── css/
   ├── js/
   ├── images/
   ├── fonts/
   └── other/
   ```

3. **No Platform Cleanup**
   - Animation fixes not applied
   - Custom attributes preserved
   - Original structure maintained

---

## Usage Guide

### Step 1: Basic Download

```
1. Enter URL: https://example.com
2. Set Max Depth: 5 (for typical sites, 3-5 is good)
3. Check "Extract Animations": ✓
4. Click "Download" button
```

**Progress Indicators:**
- **Initializing**: Setting up download
- **Crawling**: Discovering pages and resources
- **Downloading**: Fetching assets
- **Processing**: Applying site-specific fixes
- **Completed**: Download finished

### Step 2: Monitor Progress

Real-time updates show:
- Resources discovered vs downloaded
- File size downloaded
- Current file being processed
- Estimated completion time
- Failed resources (if any)

### Step 3: Link Verification

After download completes:

**Step 3a - Verify Links**
```
Button: "🔍 Link Verification"
Actions:
- Scans all HTML files
- Finds broken links
- Identifies issues
- Reports summary
```

**Step 3b - Repair Links**
```
Button: "🔗 Repair Links"
Actions:
- Auto-fixes reference errors
- Updates URL mappings
- Creates resource-map.json
- Fixes srcset attributes
```

**Step 3c - Re-download Missing Files**
```
Button: "📥 Re-download"
Actions:
- Identifies missing resources
- Re-attempts failed downloads
- Updates file mapping
```

### Step 4: File Normalization

Convert hash-only filenames to readable names:

```
Before: /images/a1b2c3d4.png
After:  /images/a1b2c3d4-logo.png
```

**Button:** "📁 Normalize Files"
- Extracts original filenames from URLs
- Preserves Unicode characters (Korean, etc.)
- Updates all references in HTML

### Step 5: Preview and Edit

**Preview Editor:**
```
1. Click "Eye" icon on task
2. Select HTML file
3. Click elements to select
4. Edit in property panel:
   - Text content
   - Styles (colors, fonts, spacing)
   - Attributes
   - Delete unwanted elements
5. Save changes
```

### Step 6: Next.js Migration (Optional)

Convert downloaded site to Next.js project:

```
1. Click "Next.js" button
2. Select framework options:
   ✓ Use App Router (for Next.js 14+)
   ✓ TypeScript
3. Choose output location
4. Wait for conversion
```

**Output Structure:**
```
nextjs-project/
├── app/
│   ├── page.tsx
│   └── [slug]/
│       └── page.tsx
├── components/
│   ├── Header.tsx
│   ├── Footer.tsx
│   ├── Navbar.tsx
│   ├── Hero.tsx
│   └── Card.tsx
├── public/
│   └── images/
└── styles/
    └── globals.css
```

---

## Advanced Features

### Resource Map System

After download, a `resource-map.json` file is created:

```json
{
  "taskId": "dl-1766455206142-xyz",
  "baseUrl": "https://example.com",
  "createdAt": "2025-12-23T10:00:00Z",
  "updatedAt": "2025-12-23T10:15:00Z",
  "resources": [
    {
      "originalUrl": "https://example.com/images/logo.png",
      "localPath": "/downloads/task-id/images/a1b2c3d4-logo.png",
      "relativePath": "images/a1b2c3d4-logo.png",
      "type": "image",
      "originalName": "logo.png",
      "hash": "a1b2c3d4",
      "size": 15234,
      "downloadedAt": "2025-12-23T10:05:00Z"
    }
  ]
}
```

**Uses:**
- Track all downloaded resources
- Map original URLs to local files
- Verify completeness
- Assist with migrations

### Component Extraction

The system automatically identifies:
- **Header** - Page top navigation
- **Footer** - Page bottom content
- **Navbar** - Navigation bar
- **Hero** - Banner section
- **Cards** - Card components
- **Sidebar** - Side navigation
- **Modal** - Pop-up dialogs
- **Form** - Form elements
- **Table** - Table content
- **Gallery** - Image galleries
- **Slider** - Carousels

These are extracted during Next.js migration.

### Visual Comparison

Compare downloaded pages to originals:

```
1. Click task
2. Go to "Compare" tab
3. Select comparison type:
   - Downloaded vs Original (if saved)
   - Visual structure check
4. Review differences
5. Threshold: 1% (adjustable)
```

---

## Troubleshooting

### Issue 1: Links Still Broken After Download

**Problem:** External links or resource URLs don't work locally

**Solution - In Order:**

1. **Step 1: Verify Links**
   ```
   Button: "🔍 Link Verification"
   - Identifies all broken links
   - Shows exact errors
   - Reports which files are affected
   ```

2. **Step 2: Repair Automatically**
   ```
   Button: "🔗 Repair Links"
   - Auto-fixes broken references
   - Updates srcset attributes
   - Fixes CSS background URLs
   ```

3. **Step 3: Manual Review**
   ```
   1. Open Preview Editor
   2. Check element selector accuracy
   3. Verify file paths exist
   4. Edit references manually if needed
   ```

4. **Step 4: Re-download**
   ```
   Button: "📥 Re-download"
   - Retries failed resources
   - Completes missing files
   - Updates mappings
   ```

**Still broken?**
- Check if URLs are from external CDNs not downloaded
- Verify file permissions in downloads folder
- Check browser console for errors
- See [Issue 4: External Resources](#issue-4-external-resources)

---

### Issue 2: Framer Site Shows Broken Animations

**Problem:** Elements disappear or animations don't work in downloaded Framer site

**Root Cause:**
- Opacity values hidden (opacity: 0.001)
- Transform values off-screen
- data-framer-appear-id attributes still present
- Missing Framer runtime

**Solutions:**

**Option A: Check if Auto-fix Was Applied**
```
1. Download with "Extract Animations" enabled
2. Open Preview Editor
3. Inspect element styles
4. Look for:
   ✗ opacity: 0.001  (should be 1)
   ✗ opacity: 0      (should be 1)
   ✗ visibility: hidden (should be visible)
   ✗ transform: translateY(20px) (should be none)
```

**Option B: Manual Fix in Preview**
```
1. Open Preview Editor
2. Click hidden element
3. In Property Panel > Styles:
   - Change opacity to 1
   - Change visibility to visible
   - Change transform to none
4. Save changes
5. Refresh preview
```

**Option C: Re-download with Different Settings**
```
1. Delete old download
2. Enable: "Extract Animations" = true
3. Enable: "Clean Framer Classes" = false
4. Enable: "Preserve Framer Runtime" = true
5. Re-download
```

**Why Animations Fail:**
- **Without Framer Runtime**: Animations require Framer's JavaScript library to trigger
- **Data Attributes Removed**: The download removes `data-framer-appear-id` (needed for animation timing)
- **CSS Initial Values**: Opacity and transform values are meant to be animated away

**Recommendation:** For sites with complex animations, download raw (without fixes) first, then manually adjust in editor.

---

### Issue 3: Webflow Site Shows "Made in Webflow" Badge

**Problem:** Webflow watermark still appears after download

**Root Cause:**
- Badge HTML elements not removed
- Badge generation scripts still running
- CSS hiding rules insufficient
- Multiple badge implementations

**Solutions:**

**Quick Fix:**
```
1. Open Preview Editor
2. Search for "Webflow" or "badge" class
3. Select element: class="w-webflow-badge"
4. Click "Delete" button
5. Save
```

**Comprehensive Removal:**
```html
<!-- Add to CSS in editor -->
<style>
  .w-webflow-badge {
    display: none !important;
    visibility: hidden !important;
    opacity: 0 !important;
    pointer-events: none !important;
  }

  /* Also hide via JavaScript removal method */
  [class*="webflow-badge"] {
    display: none !important;
  }
</style>
```

**Verify Removal:**
1. Open DevTools (F12)
2. Search for "w-webflow-badge" in HTML
3. Check if still present
4. If present, add CSS rule above

---

### Issue 4: External Resources Not Downloaded

**Problem:** Images, fonts, or scripts from external CDNs are missing

**Examples:**
```
- Google Fonts (fonts.googleapis.com)
- Font Awesome icons
- Bootstrap CDN
- jQuery from CDN
- External Analytics scripts
```

**Solution 1: Include External Resources**
```
During download configuration:
[ ] Include external resources

Change to:
[✓] Include external resources

Then re-download
```

**Solution 2: Manual Download of Critical Resources**

For important external assets:
```
1. Identify missing resource URLs
2. Download manually (wget, curl, or browser)
3. Place in appropriate folder:
   - Fonts → /fonts/
   - JS → /js/
   - CSS → /css/
   - Images → /images/
4. Update HTML links to local paths
5. Test in Preview
```

**Solution 3: Use CDN Links (Not Recommended)**
```html
<!-- Keep external links if local not critical -->
<link rel="stylesheet" href="https://fonts.googleapis.com/...">

<!-- But consider downloading to avoid external dependency -->
<link rel="stylesheet" href="/fonts/google-fonts.css">
```

---

### Issue 5: File Size Too Large

**Problem:** Downloaded site is unusually large

**Root Causes:**
- Video files downloaded
- Multiple resolution images
- Duplicate resources
- Cache files included

**Solutions:**

**Check What's Large:**
```
1. Open file explorer in task folder
2. Sort by size (largest first)
3. Common culprits:
   - /videos/ folder (can be 100MB+)
   - /images/ with multiple resolutions
   - node_modules/ (if included)
   - .git/ folder (if cloned repo)
```

**Reduce Size:**

**Option A: Exclude Videos**
```
1. In Preview Editor, find video elements
2. Delete video tags/elements
3. Save
4. Videos won't be included in next migration
```

**Option B: Compress Images**
```
In Preview Editor:
1. Open Images tab
2. Select large images
3. Option to compress (if available)
4. Or delete unnecessary images
```

**Option C: Download Again with Limits**
```
Configuration:
- Reduce max depth to 2-3 (only main pages)
- Set includeExternalResources to false
- Remove video/audio from resource types
```

---

### Issue 6: Download Timeout

**Problem:** Download stops with "timeout" or "took too long"

**Root Causes:**
- Website is slow to respond
- Too high max depth (crawling infinitely)
- Server is rate-limiting
- Network connection unstable

**Solutions:**

**Immediate:**
```
1. Try downloading again
2. If still fails, reduce max depth from 5 to 2-3
3. Re-attempt
```

**If Keeps Failing:**
```
1. Check internet connection
2. Try downloading smaller section:
   - Instead of: https://example.com/
   - Try: https://example.com/main-section/
3. Increase timeout in advanced settings (if available)
```

**For Large Sites:**
```
1. Don't try to download entire site (depth > 5)
2. Download sections separately:
   - /products/
   - /about/
   - /blog/
3. Merge downloads manually
```

---

### Issue 7: Missing Images with "srcset"

**Problem:** Responsive images (with srcset) aren't loading correctly

**Root Cause:**
- Browser choosing wrong resolution from srcset
- Paths in srcset not updated to local files

**Solution:**

**In Preview Editor:**
```
1. Find img with srcset
2. Click element
3. In HTML/Attribute editor:
   Old: srcset="image-small.png 320w, image-large.png 768w"
   New: srcset="a1b2c3d4-small.png 320w, a1b2c3d5-large.png 768w"
4. Save
```

**Or use automatic repair:**
```
Button: "🔗 Repair Links"
- This updates srcset automatically
```

---

### Issue 8: Animation Extracts Not Working

**Problem:** Extracted animations don't display in next.js project

**Root Cause:**
- Animation timing not preserved
- Keyframes not properly extracted
- CSS-in-JS formatting issues

**Solution:**

```javascript
// After Next.js migration, in component file:

// Find: @keyframes from extracted CSS
// Check: Duration, timing function, iteration count

// Add to component:
<style>{`
  @keyframes slideIn {
    from { opacity: 0; transform: translateY(20px); }
    to { opacity: 1; transform: translateY(0); }
  }

  .animated-element {
    animation: slideIn 0.5s ease-out;
  }
`}</style>
```

---

## Best Practices

### 1. Download Configuration

**For Framer Sites:**
```
✓ Max Depth: 3-5
✓ Extract Animations: true
✓ Clean Framer Classes: false (keep original)
✓ Preserve Framer Runtime: true (for complex animations)
✓ Include External Resources: false (unless needed)
```

**For Webflow Sites:**
```
✓ Max Depth: 3-5
✓ Extract Animations: true
✓ Include External Resources: true (for GSAP)
✓ Comparison Threshold: 0.01
```

**For General Sites:**
```
✓ Max Depth: 2-3 (prevent over-crawling)
✓ Extract Animations: true
✓ Include External Resources: true (for proper fonts/icons)
```

### 2. Post-Download Checklist

After download completes, in order:

```
[ ] 1. Run Link Verification (🔍)
[ ] 2. Run Link Repair (🔗) if issues found
[ ] 3. Run File Normalization (📁) for readable names
[ ] 4. Preview in editor to spot issues
[ ] 5. Test animations/interactions
[ ] 6. Re-download missing resources if needed
[ ] 7. Back up resource-map.json for reference
[ ] 8. Proceed with Next.js migration if desired
```

### 3. Preview Editor Tips

**Efficient Editing:**
```
1. Use browser DevTools to identify problematic elements
   - Open inspector (F12)
   - Find element class/id
   - Copy selector
2. In Preview Editor, search for same selector
3. Make targeted edits
4. Test immediately in preview
```

**Undo/Redo:**
- Use Ctrl+Z / Cmd+Z for undo
- History preserved during session
- Clear history when switching files

**Saving:**
```
1. Edit multiple elements
2. Use "Save All" to batch save
3. Or save individually
4. Always create backup before major edits
```

### 4. Component Extraction Tips

**Before Next.js Migration:**
```
1. In Preview Editor, verify component structure:
   - Check that <header>, <nav>, <footer> exist
   - Ensure proper semantic HTML
   - Remove duplicate headers/footers
2. Export identified components to library
3. Name components clearly:
   - Header.tsx (not header_2.tsx)
   - ProductCard.tsx (not Card_1.tsx)
4. Then run Next.js migration
```

**After Migration:**
```
1. Review generated components
2. Add prop interfaces:
   interface HeaderProps {
     title: string;
     logo: string;
   }
3. Make components reusable
4. Test each component
5. Organize in component folders
```

### 5. File Organization

**Recommended Structure:**
```
downloads/
├── dl-taskid-site1/          # Framer site
│   ├── index.html
│   ├── resource-map.json     # Keep this!
│   ├── css/
│   ├── js/
│   └── images/
├── dl-taskid-site2/          # Webflow site
│   └── ...
└── nextjs-projects/          # Migrations here
    ├── site1-nextjs/
    └── site2-nextjs/
```

### 6. Backup Strategy

**Before Major Changes:**
```
1. Download complete site
2. Run all repairs (link, normalize, etc.)
3. Copy entire task folder to backup
4. Then test migrations or heavy edits
5. If issues, restore from backup
```

### 7. Migration Workflow

**Recommended Order:**
```
1. Download & repair (all automatic fixes)
2. Preview edit (fix remaining issues)
3. Export components to library
4. Run Next.js migration
5. Test in localhost
6. Fine-tune in Next.js codebase
7. Deploy
```

---

## Performance Tips

### Faster Downloads

```
1. Lower max depth:
   - 5 = entire site (slowest)
   - 3 = main sections (faster)
   - 1 = single page (fastest)

2. Reduce resources:
   - Disable external resources: faster
   - Exclude videos: much faster
   - Exclude high-res images: faster

3. Optimal concurrency:
   - Increase for fast internet: 10
   - Reduce for slow internet: 2-3
   - Default 5: balanced
```

### Faster Edits

```
1. Don't edit all pages:
   - Edit main template only
   - Changes propagate to all pages

2. Use bulk operations:
   - Select multiple elements
   - Delete or modify at once
   - Save all together

3. Use Preview Cache:
   - Preview caches page rendering
   - Rapid edits without full re-renders
```

### Faster Migrations

```
1. Skip animation extraction if not needed
2. Use basic Next.js config (no extra plugins)
3. Don't include external resources in migration
4. Test components locally before deployment
```

---

## Advanced Scenarios

### Scenario 1: Complex Framer Site with Interactions

**Challenge:** Framer site with custom interactions, animations, and scroll effects

**Approach:**
```
1. Download with preserveFramerRuntime: true
2. Keep original Framer JS files
3. In Next.js migration, use Framer Motion library:
   npm install framer-motion
4. Adapt interactions:
   // Original Framer motion
   // → Convert to Framer Motion library

5. Test each interaction separately
6. Adjust timing/easing as needed
```

### Scenario 2: Webflow Site with Custom Scripts

**Challenge:** Webflow site with custom JavaScript interactions

**Approach:**
```
1. Download normally (Webflow handling is automatic)
2. After download, identify custom scripts:
   - Open DevTools
   - Check for custom .js files
3. Extract custom logic to:
   hooks/ (for custom hooks)
   utils/ (for utilities)
4. In Next.js project:
   - Import custom scripts
   - Adapt to React component lifecycle
   - Test interactions
```

### Scenario 3: Multi-Section Site to Component Library

**Challenge:** Large site with many reusable components

**Approach:**
```
1. Download entire site
2. In Preview Editor:
   - Identify all unique component types
   - Export each to component library
   - Tag with consistent naming
3. Run Next.js migration:
   - Components automatically extracted
   - Library components referenced
4. Result: Reusable component system
```

---

## File Location Reference

**Downloaded Sites:**
```
/mnt/d/NCO-Dashboard/downloads/dl-{taskId}-{timestamp}/
```

**Resource Map:**
```
/mnt/d/NCO-Dashboard/downloads/dl-{taskId}/resource-map.json
```

**Next.js Projects:**
```
/mnt/d/NCO-Dashboard/nextjs-projects/{siteName}-nextjs/
```

**Backups (Recommended):**
```
/mnt/d/NCO-Dashboard/downloads/backups/{siteName}/
```

---

## Support & Additional Resources

**Documentation:**
- Web Downloader Link Management: `.nco-workspace/docs/web-downloader-link-management.md`
- Task Master Projects: `.nco-workspace/task-master/projects/`

**Common API Endpoints:**
```
POST /api/downloader/tasks              # Start new download
GET  /api/downloader/tasks              # List all downloads
POST /api/downloader/tasks/:id/verify-links    # Verify links
POST /api/downloader/tasks/:id/repair-links    # Repair links
POST /api/downloader/tasks/:id/normalize-files # Normalize filenames
POST /api/downloader/tasks/:id/redownload      # Re-download missing files
POST /api/downloader/tasks/:id/migrate         # Next.js migration
```

---

## Summary

The NCO Web Downloader is a comprehensive tool for capturing, analyzing, and migrating websites. Key takeaways:

1. **Automatic Detection**: No manual configuration needed - Framer/Webflow/general handled automatically
2. **Smart Fixes**: Platform-specific optimizations clean up animations, badges, and links
3. **Link Management**: Comprehensive repair system fixes broken references
4. **Component Extraction**: Automatically identifies and extracts UI components
5. **Modern Migration**: Convert to Next.js with full TypeScript support
6. **Preview & Edit**: Interactive editor for fine-tuning before final use

**Start with a download, run verification/repair, preview/edit, then migrate to your framework of choice.**

Happy downloading!

