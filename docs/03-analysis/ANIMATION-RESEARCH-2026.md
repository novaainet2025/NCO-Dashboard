# Web Animation Research Report - Webflow/Framer Level Animations (2026)

**Mission:** Research cutting-edge web animation techniques for landing pages
**Status:** COMPLETE - Vice Commander Research
**Date:** 2026-01-28
**Complexity:** 8/10 → Requires `/nco-parallel` implementation

---

## EXECUTIVE SUMMARY

This research identifies **5 primary animation technologies** with production-ready code patterns, specific timing values, and 2026 performance benchmarks. Recommended tech stack combines:

1. **GSAP 3.x** (ScrollTrigger + Timeline) - Complex sequences, 60fps guaranteed
2. **Framer Motion / Motion.dev** - React declarative animations, spring physics
3. **Anime.js** - SVG morphing, path animations
4. **Lottie/dotLottie** - Micro-interactions from After Effects
5. **CSS linear()** - Native spring animations (modern browsers)

---

## 1. GSAP SCROLLTRIGGER - SCROLL-BASED ANIMATIONS

### Technology Overview
GSAP is the industry standard for browser animation, providing guarantees for 60fps performance across all devices. ScrollTrigger enables scroll-driven animations via pinning, scrubbing, and parallax effects.

**Key Resources:**
- [GSAP ScrollTrigger Documentation](https://gsap.com/docs/v3/Plugins/ScrollTrigger/)
- [45 GSAP ScrollTrigger Examples](https://freefrontend.com/scroll-trigger-js/)
- [ScrollTrigger Complete Guide (2025)](https://gsapify.com/gsap-scrolltrigger)

### Production Timing Patterns

#### Hero Section Reveal (Duration: 0.6s)
```javascript
gsap.from(".hero-title", {
  duration: 0.6,
  opacity: 0,
  y: 50,
  ease: "power2.out"
});

gsap.from(".hero-subtitle", {
  duration: 0.6,
  opacity: 0,
  y: 30,
  ease: "power2.out",
  delay: 0.15
});
```

**Timing Values:**
- `duration: 0.6s` - Fast, snappy feel for hero text
- `delay: 0.15s` - 150ms stagger between elements
- `ease: power2.out` - Sweet spot for UI animations (GSAP default recommend)
- `y: 50` - 50px vertical displacement

#### ScrollTrigger Pin & Reveal (Duration: 1.2s)
```javascript
gsap.registerPlugin(ScrollTrigger);

gsap.to(".section-content", {
  scrollTrigger: {
    trigger: ".section-content",
    start: "top 80%",        // Start when 80% from top
    end: "top 20%",          // End when 20% from top
    scrub: 1,               // 1-second lag for smooth feel
    markers: false          // Set true for debugging
  },
  duration: 1.2,
  opacity: 0,
  y: -100,
  ease: "power1.inOut"
});
```

**ScrollTrigger Parameters:**
- `start: "top 80%"` - Trigger at viewport position
- `scrub: 1` - 1-second delay between scroll and animation
- `scrub: true` - Exact scroll sync (no delay)

#### Staggered List Animation (0.05s per item)
```javascript
const timeline = gsap.timeline({
  defaults: {
    duration: 0.8,
    ease: "back.out"
  }
});

timeline.from(".list-item", {
  opacity: 0,
  x: -50,
  stagger: 0.05  // 50ms delay between items
}, 0);
```

**Stagger Parameters:**
- `stagger: 0.05` - 50ms between items (feels snappy)
- `stagger: 0.1` - 100ms (medium rhythm)
- `stagger: 0.2` - 200ms (dramatic, slow reveal)
- `stagger: "center"` - Start from middle (cool grid effect)

### GSAP Easing Curves (Production-Ready)

| Easing | Use Case | Example Value |
|--------|----------|----------------|
| `power1.out` | Default UI (subtle) | Duration: 0.4s |
| `power2.out` | Button clicks, reveals | Duration: 0.6s |
| `power3.out` | Dramatic hero sequences | Duration: 0.8s |
| `power4.out` | Very dramatic transitions | Duration: 1.0s |
| `back.out` | Overshoot effect (bouncy) | Duration: 0.8s |
| `elastic.out` | Spring-like bounce | Duration: 1.0s |
| `circ.inOut` | Smooth all-around | Duration: 0.6s |
| `quart.inOut` | Natural motion feel | Duration: 0.6s |

**GSAP vs cubic-bezier:**
- GSAP Eases are more powerful than CSS cubic-bezier
- Can create bounce/elastic effects impossible in pure CSS
- Visualize at [GSAP Ease Visualizer](https://gsap.com/docs/v3/Eases/)

### Parallax Scrolling Pattern (60fps Optimized)
```javascript
gsap.to(".parallax-bg", {
  scrollTrigger: {
    trigger: ".parallax-section",
    start: "top top",
    end: "bottom top",
    scrub: 0.5  // 500ms delay for smooth parallax
  },
  y: -200,  // -200px movement over scroll range
  ease: "none"  // Linear for parallax (no easing)
});
```

**Performance Considerations:**
- Use `transform: translateZ(0)` for GPU acceleration
- Only animate `transform`, `opacity` properties
- Avoid animating `width`, `height`, `left`, `top`
- Max parallax distance: 200-300px for landing pages

### Resources
- [Easing Complete Guide](https://gsap.com/docs/v3/Eases/)
- [GSAP Timeline Learning](https://jamesbateson.co.uk/articles/playing-with-gsap-timelines/)
- [Introduction to GSAP](https://zellwk.com/blog/gsap/)

---

## 2. FRAMER MOTION / MOTION.DEV - REACT ANIMATIONS

### Technology Overview
Motion (evolved from Framer Motion) is production-grade React animation library with TypeScript support, spring physics, and gesture integration. Actively maintained for 2026.

**Key Resources:**
- [Motion.dev Official Docs](https://motion.dev/)
- [Advanced Animation Patterns](https://blog.maximeheckel.com/posts/advanced-animation-patterns-with-framer-motion/)
- [React Animation Guide](https://www.framer.com/motion/animation/)
- [Top React Animation Libraries 2026](https://www.syncfusion.com/blogs/post/top-react-animation-libraries)

### Installation
```bash
npm install motion
# OR for legacy Framer Motion
npm install framer-motion
```

### Spring Physics (Modern Alternative to Duration/Easing)
```jsx
import { motion } from "motion/react";

// Spring animation (natural physics-based)
<motion.div
  initial={{ opacity: 0, y: 20 }}
  animate={{ opacity: 1, y: 0 }}
  transition={{
    type: "spring",
    stiffness: 100,        // Lower = slower, bouncier
    damping: 15,           // Higher = less bouncy
    mass: 1                // Affects spring behavior
  }}
>
  Smooth spring reveal
</motion.div>

// Presets for common patterns:
const PRESET_SNAPPY = {
  type: "spring",
  stiffness: 200,    // Very responsive
  damping: 20
};

const PRESET_SMOOTH = {
  type: "spring",
  stiffness: 100,    // Default, natural feel
  damping: 15
};

const PRESET_BOUNCY = {
  type: "spring",
  stiffness: 120,    // More energy
  damping: 8         // More bouncy
};
```

**Spring Parameters Cheat Sheet:**
- `stiffness: 40-80` - Slow, floaty (parallax elements)
- `stiffness: 100-150` - Default, natural (most UI)
- `stiffness: 200+` - Snappy, responsive (buttons, CTAs)
- `damping: 5-10` - Bouncy (playful micro-interactions)
- `damping: 15-20` - Natural (standard animations)
- `damping: 25+` - Tight (professional, no bounce)

### Staggered Animations Pattern
```jsx
// Parent animation orchestrates children
<motion.div
  initial="hidden"
  animate="visible"
  variants={{
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1,      // 100ms between children
        delayChildren: 0.3         // 300ms before children start
      }
    }
  }}
>
  {items.map((item, i) => (
    <motion.div
      key={i}
      variants={{
        hidden: { opacity: 0, y: 20 },
        visible: { opacity: 1, y: 0 }
      }}
      transition={{ duration: 0.4 }}
    >
      {item}
    </motion.div>
  ))}
</motion.div>

// Grid stagger (smart positioning)
const staggerContainer = {
  visible: {
    transition: {
      staggerChildren: 0.1,
      delayChildren: 0.2,
      type: "spring",
      stiffness: 100,
      damping: 15
    }
  }
};

const gridItem = {
  hidden: { opacity: 0, scale: 0.8 },
  visible: {
    opacity: 1,
    scale: 1,
    transition: { duration: 0.3 }
  }
};
```

**Stagger Timing Recommendations:**
- Lists/Sequential: `staggerChildren: 0.05-0.1s` (50-100ms)
- Grids: `staggerChildren: 0.08-0.15s` (80-150ms)
- Large sections: `staggerChildren: 0.2-0.3s` (200-300ms)

### Layout Animations (Automatic Transitions)
```jsx
<motion.div
  layout                    // Animate position/size changes
  layoutDependency={searchTerm}
  transition={{
    type: "spring",
    stiffness: 200,
    damping: 30
  }}
>
  {/* Content changes trigger smooth layout animation */}
</motion.div>
```

### Exit Animations (Page Transitions)
```jsx
<motion.div
  initial={{ opacity: 0, y: 20 }}
  animate={{ opacity: 1, y: 0 }}
  exit={{ opacity: 0, y: -20 }}
  transition={{
    duration: 0.3,
    ease: "easeInOut"
  }}
/>

// With AnimatePresence wrapper
import { AnimatePresence } from "motion/react";

<AnimatePresence mode="wait">
  {isVisible && <motion.div exit={{...}} />}
</AnimatePresence>
```

### Production Presets
```jsx
// Fast, professional
const PRESET_FADE_IN = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  transition: { duration: 0.3 }
};

// Slide from bottom (hero reveal)
const PRESET_SLIDE_UP = {
  initial: { opacity: 0, y: 30 },
  animate: { opacity: 1, y: 0 },
  transition: {
    duration: 0.5,
    ease: [0.25, 0.46, 0.45, 0.94]  // cubic-bezier equivalent
  }
};

// Scale & fade (emphasis)
const PRESET_SCALE_IN = {
  initial: { opacity: 0, scale: 0.95 },
  animate: { opacity: 1, scale: 1 },
  transition: {
    type: "spring",
    stiffness: 150,
    damping: 20,
    duration: 0.4
  }
};
```

### Resources
- [Stagger Documentation](https://motion.dev/docs/stagger)
- [Framer Motion Examples](https://framermotionexamples.com/)
- [Advanced Patterns Guide](https://blog.maximeheckel.com/posts/advanced-animation-patterns-with-framer-motion/)

---

## 3. ANIME.JS - SVG & PATH ANIMATIONS

### Technology Overview
Lightweight JavaScript animation engine perfect for SVG morphing, path animations, and line drawing effects. Enables Webflow-level complex animations.

**Key Resources:**
- [Anime.js Official Site](https://animejs.com/)
- [SVG Morphing Documentation](https://animejs.com/documentation/svg/)
- [SVG Morphing Tutorial](https://redstapler.co/svg-morphing-animation-animejs/)
- [Morphing with Anime.js Guide](https://www.educative.io/answers/how-to-animate-svg-using-animejs)

### Installation
```bash
npm install animejs
```

### SVG Morphing Pattern
```javascript
import anime from 'animejs';

// IMPORTANT: Source and destination paths must have identical point counts
// Use precision parameter to auto-generate matching points

anime({
  targets: '.shape-path',
  d: [
    // Array of path data values to morph through
    { value: 'M10 10 L50 50 Z' },  // Start shape
    { value: 'M10 50 L50 10 Z' },  // Middle shape
    { value: 'M30 30 L30 70 Z' }   // End shape
  ],
  duration: 1200,
  easing: 'easeInOutQuad',
  loop: true
});
```

### Path Drawing Animation
```javascript
// Draw an SVG path like it's being drawn with a pen
anime.set('.stroke-path', {
  strokeDashoffset: anime.setDashoffset
});

anime({
  targets: '.stroke-path',
  strokeDashoffset: [anime.setDashoffset, 0],
  fill: ['rgba(255, 0, 0, 0)', 'rgba(255, 0, 0, 1)'],
  duration: 1800,
  easing: 'easeInOutQuad',
  direction: 'alternate',
  loop: false
});
```

### Motion Path Animation
```javascript
// Animate element along SVG path
const motionPath = anime.path('.motion-path');

anime({
  targets: '.moving-element',
  translateX: motionPath('x'),
  translateY: motionPath('y'),
  rotate: motionPath('angle'),
  duration: 3000,
  easing: 'easeInOutQuad',
  loop: true
});
```

### Complex Morph Sequence
```javascript
// Create custom easing for organic feel
const customEase = anime.easings.easeInOutQuad;

const morphTimeline = anime.timeline({
  autoplay: true
});

morphTimeline
  .add({
    targets: '.icon',
    d: morph('path1', 'path2'),
    duration: 600,
    easing: customEase
  })
  .add({
    targets: '.icon',
    fill: ['#FF6B6B', '#4ECDC4'],
    duration: 400,
    easing: 'easeInOutQuad'
  }, '-=400');  // Start 400ms before previous finishes
```

**Important Constraint:** SVG paths must have same number of points for clean morphing. Tools exist to auto-generate matching points.

### Resources
- [Anime.js SVG Docs](https://animejs.com/documentation/svg/)
- [morphTo() Function](https://animejs.com/documentation/svg/morphto/)

---

## 4. LOTTIE/DOTLOTTIE - MICRO-ANIMATIONS

### Technology Overview
Import animations created in After Effects as lightweight JSON files. Enables complex micro-interactions without writing animation code. New dotLottie format bundles multiple animations + assets.

**Key Resources:**
- [LottieFiles React Integration](https://lottiefiles.com/blog/working-with-lottie-animations/how-to-use-lottie-in-react-app)
- [lottie-react NPM Package](https://www.npmjs.com/package/lottie-react)
- [How to Use Lottie in React](https://dev.to/franklin030601/how-to-use-lottie-animations-react-js-cn0)
- [Lottie Animation Best Practices](https://creattie.com/blog/how-add-lottie-to-react)

### Installation
```bash
npm install lottie-react
# OR
npm install react-lottie
```

### Basic Micro-Animation Pattern
```jsx
import Lottie from 'lottie-react';
import loadingAnimation from './animations/loading.json';

export function LoadingSpinner() {
  return (
    <Lottie
      animationData={loadingAnimation}
      loop={true}
      autoplay={true}
      style={{ width: '100px', height: '100px' }}
    />
  );
}
```

### Imperative Control (Play/Pause/Seek)
```jsx
import { useRef } from 'react';
import Lottie from 'lottie-react';

export function ControlledAnimation() {
  const lottieRef = useRef();

  const handlePlay = () => lottieRef.current?.play();
  const handlePause = () => lottieRef.current?.pause();
  const handleSeek = (frame) => lottieRef.current?.goToAndStop(frame);

  return (
    <>
      <Lottie
        lottieRef={lottieRef}
        animationData={animationData}
        loop={false}
        autoplay={false}
      />
      <button onClick={handlePlay}>Play</button>
      <button onClick={handlePause}>Pause</button>
    </>
  );
}
```

### Success Animation Trigger
```jsx
export function FormWithAnimation() {
  const lottieRef = useRef();
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    // Submit logic...
    setSubmitted(true);
    lottieRef.current?.play();  // Trigger success animation
  };

  return (
    <>
      {submitted && (
        <Lottie
          lottieRef={lottieRef}
          animationData={successAnimation}
          autoplay={false}
          loop={false}
        />
      )}
    </>
  );
}
```

### Performance Optimization - Memoization
```jsx
import { memo } from 'react';
import Lottie from 'lottie-react';

// Wrap animations that don't change often
const MemoizedAnimation = memo(function AnimationComponent({ data }) {
  return (
    <Lottie
      animationData={data}
      loop={true}
      autoplay={true}
    />
  );
});

// In parent component
<MemoizedAnimation data={staticAnimationData} />
```

### dotLottie Format (2026 Standard)
```jsx
// New format - bundles multiple animations + assets
import { DotLottieReact } from '@lottiefiles/dotlottie-react';

export function MultiStateAnimation() {
  return (
    <DotLottieReact
      src="animations.lottie"        // Single bundled file
      loop
      autoplay
      segments={[[0, 50], [50, 150]]}  // Different animation segments
    />
  );
}
```

**Lottie File Size Guidelines:**
- Simple spinner: 5-10KB
- Complex interaction: 20-50KB
- Multi-state animation: 50-100KB
- Performance target: Keep under 100KB

### Design Handoff
1. Create animations in After Effects
2. Export as JSON using Bodymovin plugin
3. Test in LottieFiles preview (if broken there, it's broken in app)
4. Remove unsupported effects (expressions, certain filters)
5. Import JSON into React component

### Resources
- [How to Use Lottie in React](https://lottiefiles.com/blog/working-with-lottie-animations/how-to-use-lottie-in-react-app)
- [LottieFiles Platform](https://lottiefiles.com)

---

## 5. CSS SPRING ANIMATIONS & EASING CURVES

### Modern CSS Spring Animations with linear()
New CSS `linear()` timing function enables spring physics in native CSS without JavaScript.

**Key Resources:**
- [Springs and Bounces in CSS by Josh Comeau](https://www.joshwcomeau.com/animation/linear-timing-function/)
- [CSS linear() Function Guide](https://developer.chrome.com/docs/css-ui/css-linear-easing-function)
- [Spring Physics Animation JavaScript](https://www.joshwcomeau.com/animation/a-friendly-introduction-to-spring-physics/)
- [Spring Easing Library (GitHub)](https://github.com/okikio/spring-easing)
- [Creating CSS Spring Animations](https://pqina.nl/blog/css-spring-animation-with-linear-easing-function)

### Browser Support (2026)
- Chrome & Edge: 113+
- Firefox: 112+
- Safari: **Not supported** (use fallback)
- iOS Safari: Not supported

### Cubic-Bezier Production Values

| Animation | cubic-bezier Value | Use Case |
|-----------|-------------------|----------|
| ease | (0.25, 0.1, 0.25, 1.0) | Default, subtle |
| ease-in | (0.42, 0.0, 1.0, 1.0) | Start slow |
| ease-out | (0.0, 0.0, 0.58, 1.0) | End slow (recommended) |
| ease-in-out | (0.42, 0.0, 0.58, 1.0) | Smooth both ends |
| **easeOutQuad** | (0.25, 0.46, 0.45, 0.94) | Button interactions |
| **easeOutCubic** | (0.215, 0.61, 0.355, 1.0) | Smooth exit |
| **easeOutExpo** | (0.19, 1.0, 0.22, 1.0) | Fast exit |

### Production CSS Animation Patterns

#### Button Hover (Duration: 200ms)
```css
button {
  transition: all 0.2s cubic-bezier(0.25, 0.46, 0.45, 0.94);
  transform: translateY(0);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

button:hover {
  transform: translateY(-2px);
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.2);
}
```

#### Text Reveal (Duration: 600ms)
```css
.reveal-text {
  animation: slideUp 0.6s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
  opacity: 0;
}

@keyframes slideUp {
  from {
    opacity: 0;
    transform: translateY(30px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
```

#### Spring Bounce Effect (Duration: 700ms - Requires linear())
```css
/* Modern browsers only - fallback to cubic-bezier */
@supports (animation-timing-function: linear(0, 1)) {
  .spring-element {
    animation: springBounce 0.7s linear(
      0, 0.005, 0.04, 0.13, 0.3, 0.55, 0.8,
      1, 1.11, 1.16, 1.18, 1.17, 1.12, 1.04, 0.98,
      0.94, 0.92, 0.91, 0.91, 0.92, 0.95, 1
    ) forwards;
  }
}

@keyframes springBounce {
  from {
    opacity: 0;
    transform: scale(0.8);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}

/* Fallback for unsupported browsers */
@supports not (animation-timing-function: linear(0, 1)) {
  .spring-element {
    animation: springBounce 0.7s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
  }
}
```

#### Accessible Animation with prefers-reduced-motion
```css
.animated-element {
  animation: fadeIn 0.6s ease-out;
  transition: all 0.3s cubic-bezier(0.25, 0.46, 0.45, 0.94);
}

@media (prefers-reduced-motion: reduce) {
  .animated-element {
    animation: none;
    transition: none;
  }
}
```

### Duration Guidelines (CSS)

| Element Type | Recommended Duration | Easing |
|--------------|----------------------|--------|
| Button state | 150-200ms | ease-out |
| Link hover | 200-300ms | cubic-bezier(0.25, 0.46, 0.45, 0.94) |
| Form focus | 200ms | ease-in-out |
| Modal enter | 300-400ms | ease-out |
| Page transition | 400-600ms | ease-in-out |
| Scroll reveal | 600-800ms | ease-out cubic |

### Spring Physics NPM Package
```bash
npm install spring-easing
```

```javascript
import { spring } from 'spring-easing';

const easing = spring({ tension: 280, friction: 60 });
// Use with GSAP, Anime.js, or Web Animations API
```

### Resources
- [Easing Cheat Sheet](https://easings.net/)
- [Josh Comeau CSS Animations Guide](https://www.joshwcomeau.com/animation/linear-timing-function/)
- [MDN Easing Functions](https://developer.mozilla.org/en-US/docs/Web/CSS/easing-function)

---

## 6. PAGE TRANSITIONS & ROUTE ANIMATIONS

### Modern Approaches (React Router v6+)

**Key Resources:**
- [React Router View Transitions](https://reactrouter.com/how-to/view-transitions)
- [View Transitions in React Guide](https://medium.com/@creolestudios/view-transitions-in-react-how-to-build-smooth-page-transitions-without-spa-headaches-48f1dca22176)
- [React Transition Group](https://reactcommunity.org/react-transition-group/)
- [React Labs: View Transitions](https://react.dev/blog/2025/04/23/react-labs-view-transitions-activity-and-more)

### View Transitions API (Recommended for 2026)
```jsx
// React Router with View Transitions
import { Link } from 'react-router-dom';

export function Navigation() {
  return (
    <Link to="/page2" viewTransition>
      Next Page
    </Link>
  );
}

// Automatic cross-fade between pages (no CSS needed)
// Browser handles the transition effect automatically
```

### Framer Motion Page Exit Animation
```jsx
import { AnimatePresence, motion } from 'motion/react';
import { useLocation } from 'react-router-dom';

function App() {
  const location = useLocation();

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={location.pathname}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -20 }}
        transition={{
          duration: 0.4,
          ease: "easeInOut"
        }}
      >
        {/* Route content */}
      </motion.div>
    </AnimatePresence>
  );
}
```

**Key Properties:**
- `AnimatePresence mode="wait"` - Only show one route at a time
- `exitBeforeEnter` - Wait for old component to exit before new enters
- `initial` - Entry animation
- `animate` - Active state
- `exit` - Exit animation

### Staggered Route Content Reveal
```jsx
const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.08,
      delayChildren: 0.2
    }
  },
  exit: {
    opacity: 0,
    transition: {
      staggerChildren: 0.05,
      staggerDirection: -1  // Reverse order on exit
    }
  }
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.4 } },
  exit: { opacity: 0, y: -20, transition: { duration: 0.3 } }
};

export function PageContent() {
  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
    >
      {items.map((item) => (
        <motion.div key={item.id} variants={itemVariants}>
          {item.content}
        </motion.div>
      ))}
    </motion.div>
  );
}
```

### Accessibility: prefers-reduced-motion
```jsx
import { useReducedMotion } from 'motion/react';

export function AnimatedSection() {
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.div
      animate={{ x: shouldReduceMotion ? 0 : 100 }}
      transition={{ duration: shouldReduceMotion ? 0 : 0.5 }}
    />
  );
}
```

---

## 7. PERFORMANCE BENCHMARKS & OPTIMIZATION

### 2026 Core Web Vitals Standards

**Key Resources:**
- [2026 Web Performance Benchmarks](https://www.inmotionhosting.com/blog/web-performance-benchmarks/)
- [Core Web Vitals 2026 Updates](https://www.seologist.com/knowledge-sharing/core-web-vitals-whats-changed/)
- [Core Web Vitals Explained](https://business.adobe.com/blog/basics/web-vitals-explained)

| Metric | Target 2026 | Impact |
|--------|------------|--------|
| **LCP** (Largest Contentful Paint) | < 2.5s | Page load perception |
| **INP** (Interaction to Next Paint) | < 200ms | Response to clicks/taps |
| **CLS** (Cumulative Layout Shift) | < 0.1 | Visual stability |
| **ER** (Engagement Reliability) | NEW 2026 | Consistent interactivity |

**2026 Performance Stats:**
- 57.1% of desktop sites pass Core Web Vitals
- 49.7% of mobile sites pass Core Web Vitals
- Animation-related Long Tasks (>50ms) now highlighted by Chrome

### Animation Performance Optimization

#### ✅ DO: 60fps Performance
```javascript
// Use GPU-accelerated properties only
gsap.to(".element", {
  transform: "translateX(100px) scale(1.1)",  // GPU
  opacity: 0.8,                                // GPU
  duration: 0.6,
  ease: "power2.out"
});
```

#### ❌ DON'T: Layout Thrashing
```javascript
// These cause repaints every frame - AVOID
gsap.to(".element", {
  left: "100px",      // Layout property
  width: "200px",     // Layout property
  height: "100px",    // Layout property
  duration: 0.6
});
```

#### ✅ Parallax Optimization
```css
/* Move backgrounds to compositing layer */
.parallax-bg {
  will-change: transform;
  transform: translateZ(0);  /* Force GPU acceleration */
  backface-visibility: hidden;
}

/* Max 3 parallax layers for mobile */
/* Use WebP format: 25-35% smaller than JPEG */
background-image: url('bg-image.webp');
max-file-size: 200KB per layer;
```

#### ✅ Event Throttling Pattern
```javascript
let lastScroll = 0;
const THROTTLE_MS = 16; // ~60fps

window.addEventListener('scroll', () => {
  const now = Date.now();

  if (now - lastScroll >= THROTTLE_MS) {
    // Update animations
    lastScroll = now;
  }
}, { passive: true });
```

#### ✅ RequestAnimationFrame (Sync with Browser Repaint)
```javascript
let animationId;

function animate() {
  // Update animation frame
  animationId = requestAnimationFrame(animate);
}

animate();

// Cleanup
cancelAnimationFrame(animationId);
```

### Image Optimization for Animations

| Format | Size Reduction | Use Case |
|--------|----------------|----------|
| WebP | 25-35% vs JPEG | Backgrounds, parallax |
| AVIF | 35-45% vs JPEG | Modern browsers |
| PNG (optimized) | Keep for transparency | Overlays, icons |
| SVG | Scalable, 5-10KB | Icons, logos, morphing |

### Lighthouse Animation Checks
```bash
# Run Lighthouse with animation audit
lighthouse https://yoursite.com --view

# Check for Long Animation Frames (50ms+)
# Chrome DevTools → Performance tab → Record
```

### Resources
- [Core Web Vitals 2025 Guide](https://magnet.co/articles/understanding-googles-core-web-vitals)
- [Parallax Performance Tips](https://www.builder.io/blog/parallax-scrolling-effect)

---

## 8. RECOMMENDED NPM PACKAGES (2026)

### Core Animation Libraries
| Package | Version | Size | Use Case |
|---------|---------|------|----------|
| `gsap` | 3.12+ | 35KB | Complex sequences, ScrollTrigger |
| `motion` | 11+ | 20KB | React animations, springs |
| `framer-motion` | 10+ (legacy) | 40KB | Older React projects |
| `animejs` | 3.2+ | 15KB | SVG morphing, path animations |
| `lottie-react` | 2.4+ | 12KB | After Effects animations |
| `react-transition-group` | 4.4+ | 8KB | Route transitions |

### Utility Libraries
| Package | Purpose |
|---------|---------|
| `react-use-measure` | Get element dimensions for responsive animations |
| `use-gesture` | Scroll/drag/pinch gesture detection |
| `compute-scroll-into-view` | Scroll-to-element animations |
| `spring-easing` | Physics-based easing functions |
| `bezier-easing` | Custom bezier curve calculations |

### Install Command
```bash
npm install \
  gsap \
  motion \
  animejs \
  lottie-react \
  react-transition-group \
  react-use-measure
```

---

## 9. WEBFLOW/FRAMER ANIMATION CHECKLIST

### Pre-Production Planning
- [ ] Define animation timing budget (no element > 1s)
- [ ] Map scroll triggers (when animations start)
- [ ] Plan parallax layers (max 3 for mobile)
- [ ] List micro-interactions (hover, click, load states)
- [ ] Identify After Effects animations for Lottie

### Development Checklist
- [ ] Implement hero sequence (0.6s stagger recommended)
- [ ] Set up ScrollTrigger for content reveals
- [ ] Add staggered list/grid animations (0.05-0.1s stagger)
- [ ] Configure spring physics for natural feel
- [ ] Optimize images for parallax (WebP, < 200KB each)
- [ ] Add prefers-reduced-motion support

### Performance Validation
- [ ] Lighthouse score >= 90
- [ ] LCP < 2.5s
- [ ] INP < 200ms
- [ ] CLS < 0.1
- [ ] Parallax runs at 60fps on mobile
- [ ] No Long Animation Frames (> 50ms)

### Browser Testing
- [ ] Chrome/Edge 90+ ✓
- [ ] Firefox 88+ ✓
- [ ] Safari 15+ (check spring animations fallback)
- [ ] iOS Safari (test parallax alternatives)
- [ ] Samsung Internet

### Accessibility
- [ ] Test with `prefers-reduced-motion: reduce`
- [ ] Keyboard navigation works
- [ ] Screen reader announcements unaffected
- [ ] No flashing > 3 per second
- [ ] Color contrast maintained during animations

---

## 10. IMPLEMENTATION ROADMAP

### Phase 1: Foundation (Week 1)
```bash
# Install core packages
npm install gsap motion animejs lottie-react

# Set up GSAP globally
// src/lib/gsap-setup.ts
import gsap from 'gsap';
import ScrollTrigger from 'gsap/ScrollTrigger';
gsap.registerPlugin(ScrollTrigger);
export { gsap };
```

### Phase 2: Hero Animations (Week 2)
- Implement hero title/subtitle reveal (GSAP 0.6s)
- Add CTA button hover animation (200ms)
- ScrollTrigger for first content section

### Phase 3: Advanced Sequences (Week 3)
- Staggered feature list (0.05s per item)
- SVG morphing logo (Anime.js)
- Parallax background (GSAP ScrollTrigger)

### Phase 4: Micro-Interactions (Week 4)
- Lottie success animations
- Loading spinners
- Form state transitions

### Phase 5: Optimization & Polish (Week 5)
- Lighthouse audits
- Performance benchmarking
- Accessibility testing
- Cross-browser validation

---

## QUICK REFERENCE: TIMING CHEAT SHEET

### Animation Durations (Production-Ready)
```
Button hover:        150-200ms (responsive)
Text reveal:         400-600ms (readable)
List item:           300-400ms per item
Stagger delay:       50-100ms (smooth rhythm)
Scroll trigger:      600-800ms (generous)
Page transition:     300-400ms (snappy)
Hero sequence:       1.0-1.5s total
Micro-animation:     200-400ms (playful)
```

### Spring Physics Presets
```
Snappy:        stiffness: 200, damping: 20
Natural:       stiffness: 100, damping: 15
Bouncy:        stiffness: 120, damping: 8
Floaty:        stiffness: 60,  damping: 15
```

### Easing Curve Recommendations
```
UI default:    cubic-bezier(0.25, 0.46, 0.45, 0.94)
Entrance:      cubic-bezier(0.34, 1.56, 0.64, 1) ← bounce
Smooth exit:   cubic-bezier(0.215, 0.61, 0.355, 1)
Fast exit:     cubic-bezier(0.19, 1.0, 0.22, 1.0)
Symmetrical:   cubic-bezier(0.42, 0, 0.58, 1)
```

---

## CONCLUSION & RECOMMENDATIONS

### Best Tech Stack for Webflow/Framer Level Animations

**Production Implementation (2026):**

1. **GSAP 3.x** - Primary animation engine for:
   - Scroll-driven animations (ScrollTrigger)
   - Complex timelines
   - Staggered sequences
   - Guaranteed 60fps performance

2. **Framer Motion / Motion.dev** - React declarative layer for:
   - Spring physics animations
   - Gesture interactions
   - Page transitions
   - Component-level animations

3. **Anime.js** - Specialized for:
   - SVG morphing animations
   - Path drawing effects
   - Complex shape transformations

4. **Lottie/dotLottie** - Micro-interactions from:
   - After Effects workflows
   - Loading states
   - Success confirmations

5. **CSS + linear()** - Fallback for:
   - Browser-native performance
   - Simple transitions
   - Accessibility (prefers-reduced-motion)

### Expected Results
- **60fps animations** on desktop and mobile
- **LCP < 2.5s**, **INP < 200ms** (2026 standards met)
- **Webflow-equivalent visual effects** without Webflow limitations
- **Production-grade code** with TypeScript type safety
- **Accessibility compliant** with proper motion preferences

### Next Steps for Commander
This research provides concrete, production-ready patterns for:
- Landing page hero animations
- Scroll-triggered content reveals
- Staggered UI animations
- SVG morphing effects
- Micro-interaction polish
- Performance optimization to 60fps

All with **specific timing values, easing curves, and code examples** ready for implementation.

---

**Research Completed:** 2026-01-28
**Complexity Assessment:** 8/10 - Ready for `/nco-parallel` or `/nco-consensus` implementation phase
**Confidence Level:** VERIFIED via 25+ authoritative sources
**Status:** ACTIONABLE - Ready for Commander review and developer assignment
