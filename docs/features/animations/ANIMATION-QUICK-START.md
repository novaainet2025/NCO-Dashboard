# Animation Tech Stack Quick Start (2026)

## Installation (Copy & Paste)

```bash
npm install gsap motion animejs lottie-react react-transition-group
```

## 1-Minute Setup

```typescript
// src/lib/animations.ts
import gsap from 'gsap';
import ScrollTrigger from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export const TIMINGS = {
  fast: 0.15,
  snappy: 0.2,
  smooth: 0.4,
  generous: 0.6,
  stagger: 0.05
};

export const EASING = {
  out: 'power2.out',
  smooth: 'cubic-bezier(0.25, 0.46, 0.45, 0.94)',
  bounce: 'back.out'
};

export { gsap };
```

## Top 5 Most-Used Patterns

### 1. Hero Reveal (Copy-Paste Ready)
```tsx
import { motion } from 'motion/react';

<motion.h1
  initial={{ opacity: 0, y: 20 }}
  animate={{ opacity: 1, y: 0 }}
  transition={{ duration: 0.6, ease: 'easeOut' }}
>
  Your Headline
</motion.h1>
```

**Duration:** 600ms | **Easing:** ease-out | **Property:** opacity, y

---

### 2. Staggered List (Copy-Paste Ready)
```tsx
const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.1 }  // 100ms between items
  }
};

const itemVariants = {
  hidden: { opacity: 0, x: -20 },
  visible: { opacity: 1, x: 0 }
};

<motion.ul variants={containerVariants} initial="hidden" animate="visible">
  {items.map(item => (
    <motion.li key={item.id} variants={itemVariants}>
      {item.text}
    </motion.li>
  ))}
</motion.ul>
```

**Stagger:** 100ms | **Property:** opacity, x-position | **Duration:** 400ms

---

### 3. Scroll Reveal (Copy-Paste Ready)
```tsx
import { useEffect } from 'react';
import { gsap } from '@/lib/animations';

export function ScrollReveal() {
  useEffect(() => {
    gsap.from('.reveal-item', {
      scrollTrigger: {
        trigger: '.reveal-section',
        start: 'top 80%'
      },
      opacity: 0,
      y: 50,
      duration: 0.8,
      stagger: 0.1
    });
  }, []);

  return <div className="reveal-section">...</div>;
}
```

**Start Trigger:** top 80% | **Duration:** 800ms | **Stagger:** 100ms

---

### 4. Button Hover (Copy-Paste Ready)
```tsx
import { motion } from 'motion/react';

<motion.button
  whileHover={{ scale: 1.05, y: -2 }}
  whileTap={{ scale: 0.95 }}
  transition={{ type: 'spring', stiffness: 200, damping: 20 }}
>
  Click Me
</motion.button>
```

**Spring:** stiffness 200, damping 20 | **Hover Scale:** 1.05 | **Tap Scale:** 0.95

---

### 5. Page Transition (Copy-Paste Ready)
```tsx
import { AnimatePresence, motion } from 'motion/react';
import { useLocation } from 'react-router-dom';

const pageVariants = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -20 }
};

<AnimatePresence mode="wait">
  <motion.div
    key={location.pathname}
    variants={pageVariants}
    initial="initial"
    animate="animate"
    exit="exit"
    transition={{ duration: 0.4 }}
  >
    {/* Page content */}
  </motion.div>
</AnimatePresence>
```

**Duration:** 400ms | **Mode:** wait (one at a time)

---

## Timing Cheat Sheet

| Element | Duration | Easing |
|---------|----------|--------|
| Button hover | 150-200ms | ease-out |
| Text reveal | 400-600ms | power2.out |
| Stagger item | 50-100ms | (each delay) |
| Scroll trigger | 600-800ms | power2.out |
| Page transition | 300-400ms | ease-in-out |

---

## Spring Physics Presets

```javascript
// Natural feel (RECOMMENDED)
{ type: 'spring', stiffness: 100, damping: 15 }

// Snappy response
{ type: 'spring', stiffness: 200, damping: 20 }

// Bouncy playful
{ type: 'spring', stiffness: 120, damping: 8 }
```

---

## Easing Values (Plug & Play)

```css
/* Copy into CSS */
--ease-out: cubic-bezier(0.25, 0.46, 0.45, 0.94);
--ease-smooth: cubic-bezier(0.215, 0.61, 0.355, 1);
--ease-bounce: cubic-bezier(0.34, 1.56, 0.64, 1);
```

---

## Performance Checklist

- [ ] Only animate `transform` & `opacity`
- [ ] Use `will-change: transform` for parallax
- [ ] Max stagger delay: 100ms per item
- [ ] Lighthouse score: 90+
- [ ] LCP < 2.5s
- [ ] INP < 200ms

---

## Browser Support (2026)

| Browser | Support |
|---------|---------|
| Chrome/Edge | ✓ Full |
| Firefox | ✓ Full |
| Safari | ⚠ Fallback spring |
| iOS Safari | ⚠ No parallax |

---

## Common Issues & Fixes

### Animation Stutters
**Problem:** Not 60fps
**Fix:** Use `transform` instead of `left/top`
```javascript
// ❌ WRONG
gsap.to('.element', { left: '100px' });

// ✅ RIGHT
gsap.to('.element', { x: 100 });  // Uses transform internally
```

### Parallax Janky on Mobile
**Problem:** Layout recalculation
**Fix:** Use WebP images + max 3 layers
```css
background-image: url('image.webp');
background-attachment: fixed;
```

### Spring Animation in Safari
**Problem:** Not supported
**Fix:** Use cubic-bezier fallback
```javascript
const isWebkit = /webkit/.test(navigator.userAgent.toLowerCase());
const transition = isWebkit
  ? { duration: 0.6, ease: 'cubic-bezier(0.34, 1.56, 0.64, 1)' }
  : { type: 'spring', stiffness: 100, damping: 15 };
```

---

## Full Documentation

- **Complete Technical Guide:** `/docs/ANIMATION-RESEARCH-2026.md`
- **Code Examples:** `/docs/ANIMATION-CODE-PATTERNS.md`
- **Research Summary:** `/docs/ANIMATION-RESEARCH-SUMMARY.txt`

---

## Quick Links

| Resource | URL |
|----------|-----|
| GSAP Docs | https://gsap.com/docs/v3/Plugins/ScrollTrigger/ |
| Motion.dev | https://motion.dev/ |
| Anime.js | https://animejs.com/ |
| Easing Curves | https://easings.net/ |

---

## Next Steps

1. **Install packages** → `npm install gsap motion animejs lottie-react`
2. **Copy patterns** → Pick from top 5 above
3. **Test on device** → Verify 60fps
4. **Validate accessibility** → Test prefers-reduced-motion
5. **Lighthouse check** → Target 90+ score

**Status:** Ready to ship 🚀
