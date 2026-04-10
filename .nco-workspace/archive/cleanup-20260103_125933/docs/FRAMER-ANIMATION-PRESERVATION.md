# Framer Animation Attribute Preservation

## Summary

This document describes the implementation of Framer animation attribute preservation in the web downloader plugin.

## Problem

Previously, `data-framer-appear-id` attributes were being removed during the HTML fixing process (lines 539-544 in `vite-web-downloader-plugin.ts`). This caused:

1. Loss of animation metadata
2. Broken animation CSS selectors
3. Non-functional polyfill scripts
4. Reduced number of animated elements in downloaded pages

## Solution

The `data-framer-appear-id` attributes are now **preserved** instead of removed, and additionally mapped to `data-animation-id` for custom animation support.

## Changes Made

### 1. Attribute Preservation (Line 538-550)

**Before:**
```typescript
// 5. data-framer-appear-id 속성 제거 (애니메이션 트리거 방지)
const framerAttrPattern = /\s*data-framer-appear-id="[^"]*"/gi;
const framerAttrMatches = html.match(framerAttrPattern);
if (framerAttrMatches) {
  html = html.replace(framerAttrPattern, '');
  fileFixedCount += framerAttrMatches.length;
}
```

**After:**
```typescript
// 5. data-framer-appear-id 속성 보존 및 매핑
// 이 속성은 애니메이션 CSS와 폴리필 스크립트에 필요하므로 제거하지 않음
// 대신 data-animation-id로 추가 매핑하여 커스텀 애니메이션 지원
const framerAttrPattern = /(<[^>]+)(data-framer-appear-id="([^"]*)")([^>]*>)/gi;
const framerAttrMatches = html.match(framerAttrPattern);
if (framerAttrMatches) {
  html = html.replace(framerAttrPattern, (match, before, attr, id, after) => {
    // 원본 속성 유지 + data-animation-id 추가
    return `${before}${attr} data-animation-id="${id}"${after}`;
  });
  fileFixedCount += framerAttrMatches.length;
  console.log(`[WebDownloader] Preserved ${framerAttrMatches.length} Framer animation attributes`);
}
```

### 2. Cheerio-based Preservation (Line 6379-6386)

**Before:**
```typescript
$el.attr('style', style);
$el.removeAttr('data-framer-appear-id');
```

**After:**
```typescript
$el.attr('style', style);

// 속성 보존: data-framer-appear-id를 유지하고 data-animation-id 추가
const appearId = $el.attr('data-framer-appear-id');
if (appearId) {
  $el.attr('data-animation-id', appearId);
}
```

### 3. Animation CSS Support (Line 2288-2300)

**Before:**
```css
/* 초기 숨김 상태 */
[data-framer-appear-id] {
  opacity: 0;
}

/* 애니메이션 완료 상태 */
[data-framer-appear-id].nco-animated {
  opacity: 1 !important;
  transform: none !important;
  animation: nco-fade-in-up 0.6s ease-out forwards;
}
```

**After:**
```css
/* 초기 숨김 상태 */
[data-framer-appear-id],
[data-animation-id] {
  opacity: 0;
}

/* 애니메이션 완료 상태 */
[data-framer-appear-id].nco-animated,
[data-animation-id].nco-animated {
  opacity: 1 !important;
  transform: none !important;
  animation: nco-fade-in-up 0.6s ease-out forwards;
}
```

### 4. Polyfill Script Updates (Line 2425-2433, 5131, 5442)

**Before:**
```javascript
const framerElements = document.querySelectorAll('[data-framer-appear-id]');
```

**After:**
```javascript
const framerElements = document.querySelectorAll('[data-framer-appear-id], [data-animation-id]');
```

### 5. Force-Visible CSS (Lines 695-704, 5235-5243, 5487-5495)

**Before:**
```css
[data-framer-appear-id],
[data-framer-name],
[data-framer-component-type],
.framer-appear,
.ssr-variant {
  opacity: 1 !important;
  visibility: visible !important;
  transform: none !important;
}
```

**After:**
```css
[data-framer-appear-id],
[data-animation-id],
[data-framer-name],
[data-framer-component-type],
.framer-appear,
.ssr-variant {
  opacity: 1 !important;
  visibility: visible !important;
  transform: none !important;
}
```

## Benefits

1. **Animation Metadata Preserved**: All original Framer animation triggers are kept intact
2. **CSS Compatibility**: Animation stylesheets can target both original and mapped attributes
3. **Polyfill Support**: JavaScript polyfills work with both attribute names
4. **Future-Proof**: Custom animations can use `data-animation-id` independently
5. **Backward Compatible**: Existing Framer sites continue to work as expected

## Testing

To verify the implementation:

1. Download a Framer site using the web downloader
2. Check that `data-framer-appear-id` attributes are present in HTML:
   ```bash
   grep -o 'data-framer-appear-id="[^"]*"' downloads/*/index.html | wc -l
   ```
3. Verify `data-animation-id` attributes are also added:
   ```bash
   grep -o 'data-animation-id="[^"]*"' downloads/*/index.html | wc -l
   ```
4. Open the downloaded page in a browser
5. Scroll the page and verify animations trigger on viewport intersection
6. Check browser console for `[NCO] Framer polyfill active` message

## Files Modified

- `vite-web-downloader-plugin.ts`
  - Line 538-550: Attribute preservation logic
  - Line 2288-2300: Animation CSS rules
  - Line 2425-2433: Polyfill init function
  - Line 5131: Minified polyfill v1
  - Line 5442: Minified polyfill v2
  - Line 695-704: Force-visible CSS v1
  - Line 5235-5243: Force-visible CSS v2
  - Line 5487-5495: Force-visible CSS v3
  - Line 6379-6386: Cheerio-based preservation

## Related Issues

- Original issue: "data-framer-* 속성 삭제됨"
- Impact: Animation metadata loss, only 2 attributes remaining (should be many more)
- Resolution: All attributes now preserved + dual mapping for flexibility

## Next Steps

To further enhance animation support:

1. Extract animation timing data from original Framer CSS
2. Generate custom CSS animations based on `data-framer-component-type`
3. Add animation delay customization in the UI
4. Support Framer Motion variants and transitions
5. Create animation preview in the dashboard

## Author

- Implementation: Claude Code (Opus 4.5)
- Date: 2025-12-23
- Task: Framer 애니메이션 속성 보존
