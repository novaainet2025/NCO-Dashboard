# Framer Animation Technical Reference

**Download ID:** `dl-1766455206142-etd49d5`
**Source:** Cryptix Framer Website (404 Page)
**Date:** 2025-12-24

---

## Table of Contents

1. [CSS Keyframes Reference](#1-css-keyframes-reference)
2. [JavaScript Polyfill API](#2-javascript-polyfill-api)
3. [Animation Timing Functions](#3-animation-timing-functions)
4. [Intersection Observer Configuration](#4-intersection-observer-configuration)
5. [Element Selectors](#5-element-selectors)
6. [Performance Metrics](#6-performance-metrics)
7. [Troubleshooting Guide](#7-troubleshooting-guide)

---

## 1. CSS Keyframes Reference

### 1.1 NCO Custom Keyframes

#### Fade In
```css
@keyframes nco-fade-in {
  from { opacity: 0; }
  to { opacity: 1; }
}
```
**Usage:** General fade effects
**Duration:** 0.6s
**Easing:** ease-out

#### Fade In Up
```css
@keyframes nco-fade-in-up {
  from { opacity: 0; transform: translateY(20px); }
  to { opacity: 1; transform: translateY(0); }
}
```
**Usage:** Sections, cards, hero elements
**Duration:** 0.6s
**Easing:** ease-out
**Most Common:** Applied to `[data-framer-appear-id].nco-animated`

#### Fade In Down
```css
@keyframes nco-fade-in-down {
  from { opacity: 0; transform: translateY(-20px); }
  to { opacity: 1; transform: translateY(0); }
}
```
**Usage:** Dropdown menus, notifications
**Duration:** 0.6s
**Easing:** ease-out

#### Fade In Left
```css
@keyframes nco-fade-in-left {
  from { opacity: 0; transform: translateX(-20px); }
  to { opacity: 1; transform: translateX(0); }
}
```
**Usage:** Side panels, navigation
**Duration:** 0.6s
**Easing:** ease-out

#### Fade In Right
```css
@keyframes nco-fade-in-right {
  from { opacity: 0; transform: translateX(20px); }
  to { opacity: 1; transform: translateX(0); }
}
```
**Usage:** Side panels (opposite), tooltips
**Duration:** 0.6s
**Easing:** ease-out

#### Scale In
```css
@keyframes nco-scale-in {
  from { opacity: 0; transform: scale(0.9); }
  to { opacity: 1; transform: scale(1); }
}
```
**Usage:** Modals, popups, focus elements
**Duration:** 0.6s
**Easing:** ease-out

#### Rotate In
```css
@keyframes nco-rotate-in {
  from { opacity: 0; transform: rotate(-10deg); }
  to { opacity: 1; transform: rotate(0); }
}
```
**Usage:** Badges, notifications, attention elements
**Duration:** 0.6s
**Easing:** ease-out

### 1.2 Framer Original Keyframes

#### Loading Spin
```css
@keyframes __framer-loading-spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}
```
**Usage:** Loading spinners
**Duration:** Infinite
**Easing:** linear

---

## 2. JavaScript Polyfill API

### 2.1 Window Objects

#### Framer Runtime Simulation
```javascript
window.__FRAMER__ = {
  isReady: true
};
window.__FRAMER_MOTION_LOADED__ = true;
```

**Purpose:** Prevent Framer hydration errors
**Type:** Boolean flags
**Required:** Yes

### 2.2 Intersection Observer

#### Configuration Object
```javascript
{
  threshold: 0.1,
  rootMargin: '0px 0px -50px 0px'
}
```

**Parameters:**
- `threshold`: 0.1 (10% of element must be visible)
- `rootMargin`: Trigger 50px before viewport bottom

#### Callback Function
```javascript
const scrollObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('nco-animated', 'visible');
      entry.target.style.opacity = '1';
      entry.target.style.transform = 'none';
      scrollObserver.unobserve(entry.target);
    }
  });
}, config);
```

**Actions on intersect:**
1. Add `.nco-animated` class
2. Add `.visible` class
3. Set opacity to 1
4. Remove transform
5. Unobserve element (cleanup)

### 2.3 Element Selection Patterns

#### Framer Appear Elements
```javascript
document.querySelectorAll('[data-framer-appear-id]')
```

**Count:** 2 elements
**Applied:** Sequential animation with delays

#### Sections
```javascript
document.querySelectorAll('section:not(.nco-animated)')
```

**Count:** 41 sections
**Applied:** Scroll-triggered animations

#### Hidden Elements
```javascript
document.querySelectorAll('[style*="opacity: 0"]')
```

**Action:** Force visible (opacity: 1)

#### Blurred Elements
```javascript
document.querySelectorAll('[style*="filter: blur"]')
```

**Action:** Remove blur (filter: none)

### 2.4 Smooth Scroll Handler

```javascript
document.querySelectorAll('a[href^="./#"]').forEach(link => {
  link.addEventListener('click', (e) => {
    const targetId = link.getAttribute('href').replace('./#', '');
    const target = document.getElementById(targetId);
    if (target) {
      e.preventDefault();
      target.scrollIntoView({ behavior: 'smooth' });
    }
  });
});
```

**Selector:** Links starting with `./#`
**Behavior:** Smooth scroll to target ID
**Fallback:** Default anchor behavior

---

## 3. Animation Timing Functions

### 3.1 Duration Values

| Animation Type | Duration | CSS Property |
|---------------|----------|--------------|
| Fade In | 0.6s | animation-duration |
| Fade In Up | 0.6s | animation-duration |
| Scroll Reveal | 0.6s | transition-duration |
| Hover Effects | 0.3s | transition-duration |
| Button Hover | 0.2s | transition-duration |
| Loading Spin | infinite | animation-iteration-count |

### 3.2 Easing Functions

| Effect | Easing | Usage |
|--------|--------|-------|
| Entrance | ease-out | Scroll animations |
| Hover | ease | Interactive elements |
| Loading | linear | Spinners |
| Scroll Reveal | ease | Section reveals |

### 3.3 Delay Patterns

#### Sequential Sections
```
Section 1: 0s
Section 2: 0.1s
Section 3: 0.2s
Section 4: 0.3s
...
```

**Formula:** `delay = index * 0.1s`

#### Framer Appear Elements
```css
.framer-13vg82h.nco-animated {
  animation-delay: 0s;
}

.framer-6jWyo.nco-animated {
  animation-delay: 0.1s;
}
```

**Pattern:** Incremental 100ms delays

---

## 4. Intersection Observer Configuration

### 4.1 Threshold Explained

```javascript
threshold: 0.1
```

**Meaning:** Trigger when 10% of element is visible

**Visual:**
```
┌─────────────────┐
│   Viewport      │
│                 │
│  ─────────────  │ ← Trigger line (90% from top)
│  ▓▓▓▓▓▓▓▓▓▓▓▓  │ ← 10% of element visible
└─────────────────┘
   ▓▓▓▓▓▓▓▓▓▓▓▓▓   ← Remaining 90% below viewport
```

### 4.2 Root Margin Explained

```javascript
rootMargin: '0px 0px -50px 0px'
```

**Format:** `top right bottom left`
**Values:** `0px 0px -50px 0px`

**Effect:** Shrinks viewport by 50px at bottom

**Visual:**
```
┌─────────────────┐
│   Viewport      │
│                 │
│  ─────────────  │ ← Effective trigger line (50px higher)
│                 │
│─ ─ ─ ─ ─ ─ ─ ─ ─│ ← Actual viewport bottom
└─────────────────┘
      ↑ 50px
```

**Result:** Elements trigger 50px BEFORE entering viewport

### 4.3 Performance Optimization

#### Unobserve After Animation
```javascript
if (entry.isIntersecting) {
  animate(entry.target);
  scrollObserver.unobserve(entry.target); // ← Critical
}
```

**Benefits:**
- Reduces active observers
- Prevents re-triggers
- Lowers memory usage
- Improves scroll performance

#### Observer Count Over Time
```
Page Load:     0 active observers
After DOMReady: 43 active observers (41 sections + 2 appear)
After scroll:   ~20 active (hero + half sections visible)
Fully scrolled: 0 active (all unobserved)
```

---

## 5. Element Selectors

### 5.1 Animation Target Selectors

#### Data Attributes
```css
[data-framer-appear-id]              /* Framer appear system */
[data-framer-component-type]          /* Framer components */
[data-framer-component-type="Text"]   /* Text components */
[data-framer-name*="Card"]            /* Card components */
[data-framer-name*="Button"]          /* Button components */
```

#### Classes
```css
.nco-animated                /* Animation trigger class */
.nco-scroll-reveal           /* Scroll-triggered elements */
.visible                     /* Animation complete state */
.framer-13vg82h             /* Specific Framer component */
.framer-6jWyo               /* Specific Framer component */
```

#### Element Types
```css
section                      /* Main content sections */
section:not(.nco-animated)   /* Unprocessed sections */
a[href^="./#"]              /* Smooth scroll links */
```

### 5.2 Style-Based Selectors

```css
[style*="opacity: 0"]        /* Hidden elements */
[style*="opacity:0"]         /* Hidden (no space) */
[style*="filter: blur"]      /* Blurred elements */
[style*="will-change"]       /* GPU-accelerated elements */
```

### 5.3 Hover Selectors

```css
[data-framer-name*="Card"]:hover
.framer-1dil51n-container:hover
.framer-9f8mor-container:hover
a[data-framer-name*="Button"]:hover
a[data-framer-name*="CTA"]:hover
.framer-1f868ts:hover
```

---

## 6. Performance Metrics

### 6.1 File Sizes

| File | Uncompressed | Gzipped | Percentage |
|------|--------------|---------|------------|
| animations.css | 773 KB | ~100 KB | 87% reduction |
| framer.mjs | 439 KB | ~120 KB | 73% reduction |
| motion.mjs | 135 KB | ~40 KB | 70% reduction |
| nco-framer-fix.js | 7 KB | ~2 KB | 71% reduction |
| nco-animation-polyfill.js | 3 KB | ~1 KB | 67% reduction |

**Total Uncompressed:** 1.36 MB
**Total Gzipped:** ~263 KB

### 6.2 CSS Property Distribution

| Property | Count | Percentage |
|----------|-------|------------|
| opacity | 368 | 42% |
| transition | 329 | 38% |
| transform | 173 | 20% |
| will-change | 64 | - |

**Total Animated Properties:** 870

### 6.3 Expected Performance

#### Load Times (3G)
```
CSS download: .......... ~1.5s
JS download: ........... ~2.0s
DOMContentLoaded: ...... ~2.5s
First animation: ....... ~3.0s
```

#### Load Times (4G)
```
CSS download: .......... ~0.5s
JS download: ........... ~0.8s
DOMContentLoaded: ...... ~1.0s
First animation: ....... ~1.2s
```

#### Runtime Performance
```
FPS (scroll): .......... 60fps
Layout shifts: ......... 0
Memory usage: .......... <50MB
CPU usage: ............. <10%
```

---

## 7. Troubleshooting Guide

### 7.1 Animations Not Playing

**Symptom:** Elements visible but no animation

**Check:**
1. `animations.css` loaded?
   ```javascript
   document.querySelector('link[href*="animations.css"]')
   ```

2. Polyfill scripts loaded?
   ```javascript
   window.__FRAMER__?.isReady // Should be true
   ```

3. Classes applied?
   ```javascript
   document.querySelectorAll('.nco-animated').length // Should be > 0
   ```

**Solution:**
```javascript
// Manually trigger animations
document.querySelectorAll('[data-framer-appear-id]').forEach(el => {
  el.classList.add('nco-animated', 'visible');
});
```

### 7.2 Scroll Animations Not Triggering

**Symptom:** Sections don't animate on scroll

**Check:**
1. IntersectionObserver supported?
   ```javascript
   'IntersectionObserver' in window // Should be true
   ```

2. Observers active?
   ```javascript
   // Add debugging
   const observer = new IntersectionObserver((entries) => {
     console.log('Intersecting:', entries);
   }, config);
   ```

**Solution:**
```javascript
// Fallback: Show all immediately
document.querySelectorAll('section').forEach(s => {
  s.classList.add('visible');
});
```

### 7.3 Hidden Elements Remain Hidden

**Symptom:** Some elements never appear

**Check:**
1. Opacity styles:
   ```javascript
   document.querySelectorAll('[style*="opacity"]').forEach(el => {
     console.log(el, getComputedStyle(el).opacity);
   });
   ```

2. Display styles:
   ```javascript
   document.querySelectorAll('[style*="display"]').forEach(el => {
     console.log(el, getComputedStyle(el).display);
   });
   ```

**Solution:**
```javascript
// Force visible
document.querySelectorAll('[style*="opacity: 0"]').forEach(el => {
  el.style.opacity = '1';
});
```

### 7.4 Hover Effects Not Working

**Symptom:** Cards/buttons don't respond to hover

**Check:**
1. CSS loaded:
   ```javascript
   const styles = getComputedStyle(document.querySelector('[data-framer-name*="Card"]'));
   console.log(styles.transition); // Should include 'transform'
   ```

2. Pointer events:
   ```javascript
   console.log(styles.pointerEvents); // Should not be 'none'
   ```

**Solution:**
```css
/* Add explicitly */
[data-framer-name*="Card"]:hover {
  transform: translateY(-4px) !important;
  transition: transform 0.3s ease !important;
}
```

### 7.5 Performance Issues

**Symptom:** Choppy animations, low FPS

**Check:**
1. GPU acceleration:
   ```javascript
   document.querySelectorAll('[style*="will-change"]').length
   ```

2. Active observers:
   ```javascript
   // Should decrease over time
   document.querySelectorAll('.nco-scroll-reveal:not(.visible)').length
   ```

**Solution:**
```css
/* Add GPU hints */
.nco-animated {
  will-change: transform, opacity;
  transform: translateZ(0); /* Force GPU */
}
```

### 7.6 Console Errors

#### "Cannot read property 'text' of null"
```
Cause: Missing Framer script
Solution: Check <script type="framer/appear"> exists
```

#### "IntersectionObserver is not defined"
```
Cause: Old browser
Solution: Add polyfill or show all elements immediately
```

#### "Unable to preventExtensions"
```
Cause: Framer runtime conflict
Solution: Load NCO polyfills AFTER Framer scripts
```

---

## 8. Advanced Customization

### 8.1 Custom Animation Duration

```css
/* Override globally */
.nco-animated {
  animation-duration: 1.2s !important; /* Slower */
}

/* Override specific element */
.framer-13vg82h.nco-animated {
  animation-duration: 0.3s !important; /* Faster */
}
```

### 8.2 Custom Easing

```css
.nco-animated {
  animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1) !important;
}
```

**Presets:**
- `ease-in`: cubic-bezier(0.4, 0, 1, 1)
- `ease-out`: cubic-bezier(0, 0, 0.2, 1)
- `ease-in-out`: cubic-bezier(0.4, 0, 0.2, 1)

### 8.3 Custom Delays

```javascript
// Stagger with custom delay
document.querySelectorAll('.card').forEach((card, i) => {
  card.style.transitionDelay = `${i * 0.05}s`; // 50ms each
});
```

### 8.4 Disable Animations

```css
/* Respect prefers-reduced-motion */
@media (prefers-reduced-motion: reduce) {
  * {
    animation: none !important;
    transition: none !important;
  }
}
```

**Or via JavaScript:**
```javascript
if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  document.querySelectorAll('.nco-animated').forEach(el => {
    el.style.animation = 'none';
    el.style.transition = 'none';
  });
}
```

---

## 9. API Reference

### 9.1 NCO Animation API

#### Initialize Animations
```javascript
// Called automatically on DOMContentLoaded
init();
```

#### Force Animate Element
```javascript
function animateElement(element) {
  element.classList.add('nco-animated', 'visible');
  element.style.opacity = '1';
  element.style.transform = 'none';
}
```

#### Reset Element
```javascript
function resetElement(element) {
  element.classList.remove('nco-animated', 'visible');
  element.style.opacity = '0';
  element.style.transform = 'translateY(20px)';
}
```

### 9.2 Framer Runtime API

```javascript
// Check if ready
window.__FRAMER__.isReady // Boolean

// Check if Motion loaded
window.__FRAMER_MOTION_LOADED__ // Boolean
```

---

## 10. Browser DevTools Debugging

### 10.1 Monitor Animations

```javascript
// Track animation starts
document.addEventListener('animationstart', (e) => {
  console.log('Animation started:', e.target, e.animationName);
});

// Track animation ends
document.addEventListener('animationend', (e) => {
  console.log('Animation ended:', e.target, e.animationName);
});
```

### 10.2 Monitor Intersection Events

```javascript
const debugObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    console.log({
      element: entry.target,
      isIntersecting: entry.isIntersecting,
      ratio: entry.intersectionRatio,
      bounds: entry.boundingClientRect
    });
  });
}, { threshold: 0.1 });

document.querySelectorAll('section').forEach(s => debugObserver.observe(s));
```

### 10.3 Performance Profiling

```javascript
// Mark animation start
performance.mark('animation-start');

// ... animations play ...

// Mark animation end
performance.mark('animation-end');

// Measure
performance.measure('animation-duration', 'animation-start', 'animation-end');

// Get results
const measure = performance.getEntriesByName('animation-duration')[0];
console.log(`Animation took ${measure.duration}ms`);
```

---

**Document Version:** 1.0
**Last Updated:** 2025-12-24
**Download ID:** dl-1766455206142-etd49d5
**Status:** Production Reference
