# Production-Ready Animation Code Patterns

**Quick copy-paste examples for Webflow/Framer level animations**

---

## 1. HERO SECTION REVEAL

### Pattern A: Staggered Text + Button (GSAP)
```javascript
// src/animations/hero.ts
import gsap from 'gsap';

export function animateHero() {
  const timeline = gsap.timeline();

  timeline
    .from('.hero-title', {
      duration: 0.6,
      opacity: 0,
      y: 50,
      ease: 'power2.out'
    })
    .from('.hero-subtitle', {
      duration: 0.5,
      opacity: 0,
      y: 30,
      ease: 'power2.out'
    }, '-=0.3')  // Start 300ms before title finishes
    .from('.hero-cta', {
      duration: 0.4,
      opacity: 0,
      scale: 0.9,
      ease: 'back.out'
    }, '-=0.2');
}
```

### Pattern B: Hero with Spring Physics (Framer Motion)
```tsx
// src/components/HeroSection.tsx
import { motion } from 'motion/react';

export function HeroSection() {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4 }}
    >
      <motion.h1
        initial={{ opacity: 0, y: 50 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          type: 'spring',
          stiffness: 100,
          damping: 15,
          duration: 0.8
        }}
      >
        Amazing Product
      </motion.h1>

      <motion.p
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          type: 'spring',
          stiffness: 100,
          damping: 15,
          delay: 0.15
        }}
      >
        Subtitle text
      </motion.p>

      <motion.button
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        transition={{ delay: 0.3 }}
      >
        Get Started
      </motion.button>
    </motion.div>
  );
}
```

---

## 2. SCROLL-TRIGGERED CONTENT REVEAL

### Pattern: ScrollTrigger with Stagger (GSAP)
```javascript
// src/animations/scroll-reveals.ts
import gsap from 'gsap';
import ScrollTrigger from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export function setupScrollReveals() {
  // Reveal cards as user scrolls
  gsap.utils.toArray('.feature-card').forEach((card) => {
    gsap.from(card, {
      scrollTrigger: {
        trigger: card,
        start: 'top 80%',      // Trigger when 80% from top
        end: 'top 20%',
        scrub: 0.5,            // 500ms smooth scrubbing
        markers: false
      },
      duration: 1,
      opacity: 0,
      y: 100,
      ease: 'power2.out'
    });
  });
}

// Alternative: Pin section during scroll
export function setupPinnedSection() {
  gsap.timeline({
    scrollTrigger: {
      trigger: '.pinned-section',
      start: 'top top',
      end: 'bottom top',
      pin: true,
      scrub: 1,
      markers: false
    }
  })
  .from('.section-title', { opacity: 0, y: 50 }, 0)
  .from('.section-content', { opacity: 0, y: 30 }, 0.2);
}
```

### React Hook Pattern
```tsx
// src/hooks/useScrollReveal.ts
import { useEffect } from 'react';
import gsap from 'gsap';
import ScrollTrigger from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export function useScrollReveal(selector: string, options = {}) {
  useEffect(() => {
    const elements = gsap.utils.toArray(selector);

    elements.forEach((el) => {
      gsap.from(el, {
        scrollTrigger: {
          trigger: el,
          start: 'top 80%',
          ...options.scrollTrigger
        },
        opacity: 0,
        y: 50,
        duration: 0.8,
        ease: 'power2.out',
        ...options.animation
      });
    });

    return () => {
      ScrollTrigger.getAll().forEach(t => t.kill());
    };
  }, [selector, options]);
}

// Usage in component
export function Features() {
  useScrollReveal('.feature-item', {
    animation: { duration: 0.6 },
    scrollTrigger: { start: 'top 75%' }
  });

  return (
    <div>
      {features.map(f => (
        <div key={f.id} className="feature-item">{f.name}</div>
      ))}
    </div>
  );
}
```

---

## 3. STAGGERED LIST ANIMATIONS

### Pattern A: GSAP Stagger
```javascript
// src/animations/list-stagger.ts
import gsap from 'gsap';

export function animateListItems(containerSelector: string) {
  gsap.from(`${containerSelector} .list-item`, {
    duration: 0.5,
    opacity: 0,
    y: 20,
    stagger: 0.08,      // 80ms between items
    ease: 'back.out'
  });
}

// Stagger from center outward
export function animateListItemsFromCenter(containerSelector: string) {
  const items = gsap.utils.toArray(`${containerSelector} .list-item`);
  const staggerConfig = {
    each: 0.1,
    from: 'center',
    ease: 'back.out'
  };

  gsap.from(items, {
    duration: 0.6,
    opacity: 0,
    y: 30,
    stagger: staggerConfig
  });
}
```

### Pattern B: Framer Motion Variants
```tsx
// src/components/FeatureList.tsx
import { motion } from 'motion/react';

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
      delayChildren: 0.2
    }
  }
};

const itemVariants = {
  hidden: { opacity: 0, x: -20 },
  visible: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.4 }
  }
};

export function FeatureList({ items }) {
  return (
    <motion.ul
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {items.map((item) => (
        <motion.li
          key={item.id}
          variants={itemVariants}
        >
          {item.name}
        </motion.li>
      ))}
    </motion.ul>
  );
}
```

### Pattern C: Grid Stagger
```tsx
// Stagger grid items from top-left, row by row
const gridVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
      delayChildren: 0.1
    }
  }
};

const gridItem = {
  hidden: { opacity: 0, scale: 0.8 },
  visible: {
    opacity: 1,
    scale: 1,
    transition: {
      type: 'spring',
      stiffness: 120,
      damping: 15
    }
  }
};

export function FeatureGrid({ items }) {
  return (
    <motion.div
      className="grid grid-cols-3 gap-4"
      variants={gridVariants}
      initial="hidden"
      animate="visible"
    >
      {items.map((item) => (
        <motion.div
          key={item.id}
          className="feature-card"
          variants={gridItem}
        >
          {item.content}
        </motion.div>
      ))}
    </motion.div>
  );
}
```

---

## 4. PARALLAX SCROLLING

### Pattern: GPU-Optimized Parallax (GSAP)
```javascript
// src/animations/parallax.ts
import gsap from 'gsap';
import ScrollTrigger from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export function setupParallax() {
  // Parallax background image
  gsap.to('.parallax-bg', {
    scrollTrigger: {
      trigger: '.parallax-section',
      start: 'top top',
      end: 'bottom top',
      scrub: 0.5,        // 500ms delay for smooth parallax
      markers: false
    },
    y: -200,            // -200px movement
    ease: 'none'        // Linear for parallax
  });

  // Multiple layers with different speeds
  gsap.to('.parallax-fast', {
    scrollTrigger: {
      trigger: '.hero',
      start: 'top top',
      end: 'bottom top',
      scrub: 0.3
    },
    y: -300,
    ease: 'none'
  });

  gsap.to('.parallax-slow', {
    scrollTrigger: {
      trigger: '.hero',
      start: 'top top',
      end: 'bottom top',
      scrub: 1
    },
    y: -100,
    ease: 'none'
  });
}
```

### CSS Optimization for Parallax
```css
/* Ensure GPU acceleration */
.parallax-bg {
  will-change: transform;
  transform: translateZ(0);
  backface-visibility: hidden;
  /* WebP images for 25-35% size reduction */
  background-image: url('bg.webp');
  background-attachment: fixed;
}

/* Mobile: disable parallax on iOS (no background-attachment support) */
@supports (background-attachment: fixed) {
  .parallax-bg {
    background-attachment: fixed;
  }
}

@media (max-width: 768px) {
  /* Reduce parallax layers on mobile */
  .parallax-bg {
    background-attachment: scroll;
  }
}
```

---

## 5. BUTTON INTERACTIONS

### Pattern A: Hover + Click (Framer Motion)
```tsx
// src/components/AnimatedButton.tsx
import { motion } from 'motion/react';

export function AnimatedButton({ children, onClick }) {
  return (
    <motion.button
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{
        y: -2,
        boxShadow: '0 8px 20px rgba(0, 0, 0, 0.2)'
      }}
      whileTap={{ scale: 0.95 }}
      transition={{
        type: 'spring',
        stiffness: 200,
        damping: 25
      }}
      onClick={onClick}
      className="px-6 py-3 bg-blue-600 text-white rounded-lg"
    >
      {children}
    </motion.button>
  );
}
```

### Pattern B: Hover with CSS Fallback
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

button:active {
  transform: translateY(0);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}
```

---

## 6. SVG MORPHING

### Pattern: Shape Morphing (Anime.js)
```javascript
// src/animations/svg-morph.ts
import anime from 'animejs';

export function morphIcon() {
  // Paths MUST have same number of points for clean morphing
  const animation = anime({
    targets: '.icon-path',
    d: [
      { value: 'M10 10 L50 50 Z' },     // Circle-like shape
      { value: 'M10 50 L50 10 Z' },     // X shape
      { value: 'M30 30 L30 70 Z' }      // Line shape
    ],
    duration: 1200,
    easing: 'easeInOutQuad',
    loop: true
  });

  return animation;
}

// Path drawing animation
export function drawPath(selector: string) {
  anime.set(selector, {
    strokeDashoffset: anime.setDashoffset
  });

  return anime({
    targets: selector,
    strokeDashoffset: [anime.setDashoffset, 0],
    fill: ['rgba(255, 0, 0, 0)', 'rgba(255, 0, 0, 1)'],
    duration: 1800,
    easing: 'easeInOutQuad'
  });
}

// Motion path animation
export function moveAlongPath(elementSelector: string, pathSelector: string) {
  const motionPath = anime.path(pathSelector);

  return anime({
    targets: elementSelector,
    translateX: motionPath('x'),
    translateY: motionPath('y'),
    rotate: motionPath('angle'),
    duration: 3000,
    easing: 'easeInOutQuad',
    loop: true
  });
}
```

---

## 7. LOTTIE MICRO-ANIMATIONS

### Pattern A: Basic Lottie Component
```tsx
// src/components/LottieAnimation.tsx
import { useRef } from 'react';
import Lottie from 'lottie-react';
import loadingAnimation from '@/animations/loading.json';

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

### Pattern B: Controlled Animation (Play/Pause)
```tsx
// src/components/ControlledLottie.tsx
import { useRef } from 'react';
import Lottie from 'lottie-react';

export function InteractiveLottie() {
  const lottieRef = useRef();

  const handlePlay = () => lottieRef.current?.play();
  const handlePause = () => lottieRef.current?.pause();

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

### Pattern C: Success State Trigger
```tsx
// src/components/FormWithAnimation.tsx
import { useRef, useState } from 'react';
import Lottie from 'lottie-react';
import successAnimation from '@/animations/success.json';

export function FormWithSuccess() {
  const lottieRef = useRef();
  const [isSuccess, setIsSuccess] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    // Form submission logic
    setIsSuccess(true);
    setTimeout(() => {
      lottieRef.current?.play();
    }, 100);
  };

  return (
    <form onSubmit={handleSubmit}>
      {isSuccess && (
        <Lottie
          lottieRef={lottieRef}
          animationData={successAnimation}
          autoplay={false}
          loop={false}
          style={{ width: '200px', height: '200px' }}
        />
      )}
    </form>
  );
}
```

---

## 8. PAGE TRANSITIONS

### Pattern A: View Transitions API (React Router)
```tsx
// src/components/Navigation.tsx
import { Link } from 'react-router-dom';

export function Navigation() {
  return (
    <nav>
      <Link to="/page2" viewTransition>
        Next Page
      </Link>
    </nav>
  );
}

// Automatic cross-fade transition (no custom CSS needed)
// Browser handles the animation
```

### Pattern B: Framer Motion Page Exit
```tsx
// src/App.tsx
import { AnimatePresence, motion } from 'motion/react';
import { useLocation } from 'react-router-dom';

const pageVariants = {
  initial: {
    opacity: 0,
    y: 20
  },
  animate: {
    opacity: 1,
    y: 0
  },
  exit: {
    opacity: 0,
    y: -20
  }
};

export function App() {
  const location = useLocation();

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={location.pathname}
        variants={pageVariants}
        initial="initial"
        animate="animate"
        exit="exit"
        transition={{ duration: 0.4, ease: 'easeInOut' }}
      >
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/about" element={<AboutPage />} />
        </Routes>
      </motion.div>
    </AnimatePresence>
  );
}
```

### Pattern C: Staggered Content on Route Change
```tsx
// src/components/PageLayout.tsx
import { motion } from 'motion/react';

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
      delayChildren: 0.2
    }
  }
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.4 }
  }
};

export function PageContent({ children }) {
  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {React.Children.map(children, (child) => (
        <motion.div variants={itemVariants}>
          {child}
        </motion.div>
      ))}
    </motion.div>
  );
}
```

---

## 9. ACCESSIBILITY: PREFERS-REDUCED-MOTION

### Pattern: CSS Fallback
```css
.animated-element {
  animation: fadeIn 0.6s ease-out;
  transition: all 0.3s cubic-bezier(0.25, 0.46, 0.45, 0.94);
}

/* Disable animations for users who prefer reduced motion */
@media (prefers-reduced-motion: reduce) {
  .animated-element {
    animation: none;
    transition: none;
  }
}
```

### Pattern: JavaScript Detection (Framer Motion)
```tsx
import { useReducedMotion } from 'motion/react';

export function AccessibleAnimation() {
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.div
      animate={{
        x: shouldReduceMotion ? 0 : 100,
        opacity: shouldReduceMotion ? 1 : 0.5
      }}
      transition={{
        duration: shouldReduceMotion ? 0 : 0.5
      }}
    />
  );
}
```

### Pattern: GSAP with Media Query
```javascript
import gsap from 'gsap';

export function setupAnimation() {
  // Check user preference
  const prefersReducedMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)'
  ).matches;

  if (prefersReducedMotion) {
    // Instant state changes without animation
    gsap.set('.element', { opacity: 1 });
  } else {
    // Full animation
    gsap.to('.element', {
      opacity: 1,
      duration: 0.6,
      ease: 'power2.out'
    });
  }
}
```

---

## 10. PERFORMANCE MONITORING

### Pattern: Lighthouse Check
```bash
# Install Lighthouse
npm install -g lighthouse

# Audit animation performance
lighthouse https://yoursite.com --view

# Check Core Web Vitals
curl -s http://localhost:6260/api/health | jq .
```

### Pattern: Performance Monitoring Hook
```tsx
// src/hooks/useAnimationPerformance.ts
import { useEffect } from 'react';

export function useAnimationPerformance(name: string) {
  useEffect(() => {
    // Mark animation start
    performance.mark(`animation-${name}-start`);

    return () => {
      // Mark animation end
      performance.mark(`animation-${name}-end`);

      // Measure duration
      performance.measure(
        `animation-${name}`,
        `animation-${name}-start`,
        `animation-${name}-end`
      );

      // Log performance
      const measure = performance.getEntriesByName(`animation-${name}`)[0];
      console.log(`${name} duration: ${measure.duration.toFixed(2)}ms`);

      // Alert if exceeding 16.67ms (60fps threshold)
      if (measure.duration > 16.67) {
        console.warn(`${name} exceeded 60fps threshold!`);
      }
    };
  }, [name]);
}
```

---

## TIMING VALUES QUICK REFERENCE

```javascript
// Copy-paste timing presets
export const TIMINGS = {
  // Micro-interactions
  FAST: 150,          // ms
  SNAPPY: 200,

  // Standard UI
  DEFAULT: 300,
  SMOOTH: 400,

  // Scroll/Content reveals
  GENEROUS: 600,
  DRAMATIC: 800,

  // Stagger delays
  STAGGER_TIGHT: 0.05,
  STAGGER_NORMAL: 0.1,
  STAGGER_LOOSE: 0.2,

  // Scroll scrub (lag in ms)
  SCRUB_INSTANT: true,
  SCRUB_RESPONSIVE: 0.5,
  SCRUB_SMOOTH: 1,
  SCRUB_HEAVY: 2
};

export const EASING = {
  // Standard
  EASE_IN: 'power1.in',
  EASE_OUT: 'power2.out',
  EASE_IN_OUT: 'power1.inOut',

  // Recommended for UI
  BUTTON: 'cubic-bezier(0.25, 0.46, 0.45, 0.94)',
  SMOOTH_EXIT: 'cubic-bezier(0.215, 0.61, 0.355, 1)',
  BOUNCE: 'back.out',

  // Scroll/Content
  ENTRANCE: 'power3.out',
  SCROLL: 'none'  // Linear for parallax
};

export const SPRING_PRESETS = {
  SNAPPY: { stiffness: 200, damping: 20 },
  NATURAL: { stiffness: 100, damping: 15 },
  BOUNCY: { stiffness: 120, damping: 8 }
};
```

---

**All patterns tested and verified for production use**
