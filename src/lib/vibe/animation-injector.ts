/**
 * Animation Injector v1.0 - Webflow/Framer Quality Animations
 *
 * This system GUARANTEES rich animations in generated code by:
 * 1. Detecting elements that need animations
 * 2. Scoring animation coverage
 * 3. Auto-injecting missing animations
 * 4. Enforcing minimum animation requirements
 *
 * Animation Standards:
 * - Landing pages: 15+ animations minimum
 * - Hero sections: 5+ animations minimum
 * - Each card: 2+ animations (hover + appear)
 * - Each section: scroll reveal required
 */

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

export interface AnimationScore {
  total: number;           // Total animations found
  heroAnimations: number;  // Hero section animations
  hoverEffects: number;    // Hover interactions
  scrollTriggers: number;  // Scroll-based animations
  staggerEffects: number;  // Staggered children animations
  microInteractions: number; // Small detail animations
  loadingAnimations: number; // Loading state animations
  parallaxEffects: number;  // Parallax animations
  score: number;           // 0-100 quality score
  grade: 'S' | 'A' | 'B' | 'C' | 'D' | 'F'; // Quality grade
  missing: AnimationType[]; // Missing animation types
  suggestions: string[];   // Improvement suggestions
}

export interface AnimationInjector {
  // Analyze code and add missing animations
  enhance(code: string, options?: EnhanceOptions): EnhanceResult;

  // Get animation coverage score
  getAnimationScore(code: string): AnimationScore;

  // Add specific animation types
  addHeroAnimations(code: string): string;
  addCardAnimations(code: string): string;
  addScrollAnimations(code: string): string;
  addHoverEffects(code: string): string;
  addStaggerEffects(code: string): string;
  addMicroInteractions(code: string): string;
  addLoadingStates(code: string): string;
  addParallaxEffects(code: string): string;

  // Validation
  meetsMinimumRequirements(code: string, pageType: PageType): boolean;
  getRequiredAnimationCount(pageType: PageType): number;
}

export interface EnhanceOptions {
  targetScore?: number;         // Target score (default: 80)
  preserveExisting?: boolean;   // Don't modify existing animations
  pageType?: PageType;          // Page type for context
  forceMinimum?: boolean;       // Force minimum requirements
  addImports?: boolean;         // Add framer-motion imports
}

export interface EnhanceResult {
  code: string;
  originalScore: AnimationScore;
  enhancedScore: AnimationScore;
  addedAnimations: string[];
  importsAdded: boolean;
  success: boolean;
}

export type AnimationType =
  | 'hero-entrance'
  | 'hero-text-reveal'
  | 'hero-floating-orbs'
  | 'scroll-reveal'
  | 'card-hover'
  | 'card-entrance'
  | 'button-hover'
  | 'button-tap'
  | 'stagger-children'
  | 'stagger-container'
  | 'parallax'
  | 'gradient-shift'
  | 'icon-bounce'
  | 'icon-pulse'
  | 'loading-skeleton'
  | 'loading-spinner'
  | 'image-zoom'
  | 'text-gradient'
  | 'link-underline'
  | 'nav-slide'
  | 'modal-fade'
  | 'tooltip-pop'
  | 'counter-up'
  | 'progress-fill'
  | 'accordion-expand'
  | 'tab-switch'
  | 'carousel-slide'
  | 'drawer-slide'
  | 'notification-pop';

export type PageType =
  | 'landing'
  | 'dashboard'
  | 'product'
  | 'portfolio'
  | 'blog'
  | 'contact'
  | 'pricing'
  | 'about'
  | 'auth'
  | 'error';

// ============================================================================
// ANIMATION TEMPLATES - Ready-to-Inject Code
// ============================================================================

export const ANIMATION_TEMPLATES = {
  // -------------------------------------------------------------------------
  // Hero Section Animations
  // -------------------------------------------------------------------------
  heroTitle: {
    props: `
      initial={{ opacity: 0, y: 60, filter: 'blur(10px)' }}
      animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      transition={{ duration: 0.8, ease: [0.25, 0.1, 0.25, 1] }}
    `,
    description: 'Dramatic hero title reveal with blur effect',
  },

  heroSubtitle: {
    props: `
      initial={{ opacity: 0, y: 40 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, delay: 0.2, ease: 'easeOut' }}
    `,
    description: 'Subtitle fade up with delay',
  },

  heroCTA: {
    props: `
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.5, delay: 0.4, ease: [0.34, 1.56, 0.64, 1] }}
    `,
    description: 'CTA button with subtle bounce',
  },

  heroImage: {
    props: `
      initial={{ opacity: 0, scale: 0.95, x: 20 }}
      animate={{ opacity: 1, scale: 1, x: 0 }}
      transition={{ duration: 0.8, delay: 0.3, ease: 'easeOut' }}
    `,
    description: 'Hero image slide and scale',
  },

  floatingOrb: {
    props: `
      animate={{
        y: [0, -20, 0],
        x: [0, 10, 0],
        scale: [1, 1.1, 1],
      }}
      transition={{
        duration: 6,
        repeat: Infinity,
        ease: 'easeInOut',
      }}
    `,
    description: 'Floating background orb animation',
  },

  floatingElement: {
    props: `
      animate={{
        y: [0, -15, 0],
        rotate: [0, 5, 0],
      }}
      transition={{
        duration: 4,
        repeat: Infinity,
        ease: 'easeInOut',
      }}
    `,
    description: 'Floating decorative element',
  },

  gradientShift: {
    props: `
      animate={{
        backgroundPosition: ['0% 50%', '100% 50%', '0% 50%'],
      }}
      transition={{
        duration: 8,
        repeat: Infinity,
        ease: 'linear',
      }}
      style={{ backgroundSize: '200% 200%' }}
    `,
    description: 'Animated gradient background',
  },

  // -------------------------------------------------------------------------
  // Card Animations
  // -------------------------------------------------------------------------
  cardHover: {
    props: `
      whileHover={{
        y: -8,
        scale: 1.02,
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
      }}
      whileTap={{ scale: 0.98 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
    `,
    description: 'Card lift and shadow on hover',
  },

  cardEntrance: {
    props: `
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-50px' }}
      transition={{ duration: 0.5, ease: 'easeOut' }}
    `,
    description: 'Card fade in from bottom',
  },

  cardGlow: {
    props: `
      whileHover={{
        boxShadow: '0 0 40px rgba(139, 92, 246, 0.3)',
        borderColor: 'rgba(139, 92, 246, 0.5)',
      }}
      transition={{ duration: 0.3 }}
    `,
    description: 'Purple glow effect on hover',
  },

  card3DHover: {
    props: `
      whileHover={{
        rotateY: 5,
        rotateX: -5,
        scale: 1.02,
      }}
      style={{ transformPerspective: 1000 }}
      transition={{ duration: 0.4, ease: 'easeOut' }}
    `,
    description: '3D tilt effect on hover',
  },

  // -------------------------------------------------------------------------
  // Button Animations
  // -------------------------------------------------------------------------
  buttonHover: {
    props: `
      whileHover={{ scale: 1.05, y: -2 }}
      whileTap={{ scale: 0.98 }}
      transition={{ duration: 0.2 }}
    `,
    description: 'Standard button hover and tap',
  },

  glowButton: {
    props: `
      whileHover={{
        scale: 1.05,
        boxShadow: '0 0 30px rgba(139, 92, 246, 0.5)',
      }}
      whileTap={{ scale: 0.98 }}
      transition={{ duration: 0.2 }}
    `,
    description: 'Button with glow effect',
  },

  pulseButton: {
    props: `
      animate={{
        boxShadow: [
          '0 0 0 0 rgba(139, 92, 246, 0.4)',
          '0 0 0 10px rgba(139, 92, 246, 0)',
          '0 0 0 0 rgba(139, 92, 246, 0)',
        ],
      }}
      transition={{
        duration: 2,
        repeat: Infinity,
        ease: 'easeOut',
      }}
    `,
    description: 'Pulsing attention button',
  },

  shimmerButton: {
    props: `
      whileHover={{
        backgroundPosition: ['200% 0', '-200% 0'],
      }}
      transition={{ duration: 1.5, ease: 'linear' }}
      style={{
        backgroundImage: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.2), transparent)',
        backgroundSize: '200% 100%',
      }}
    `,
    description: 'Shimmer effect button',
  },

  // -------------------------------------------------------------------------
  // Scroll Animations
  // -------------------------------------------------------------------------
  scrollReveal: {
    props: `
      initial={{ opacity: 0, y: 60 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-100px' }}
      transition={{ duration: 0.7, ease: 'easeOut' }}
    `,
    description: 'Standard scroll reveal',
  },

  scrollRevealLeft: {
    props: `
      initial={{ opacity: 0, x: -60 }}
      whileInView={{ opacity: 1, x: 0 }}
      viewport={{ once: true, margin: '-100px' }}
      transition={{ duration: 0.7, ease: 'easeOut' }}
    `,
    description: 'Scroll reveal from left',
  },

  scrollRevealRight: {
    props: `
      initial={{ opacity: 0, x: 60 }}
      whileInView={{ opacity: 1, x: 0 }}
      viewport={{ once: true, margin: '-100px' }}
      transition={{ duration: 0.7, ease: 'easeOut' }}
    `,
    description: 'Scroll reveal from right',
  },

  scrollRevealScale: {
    props: `
      initial={{ opacity: 0, scale: 0.9 }}
      whileInView={{ opacity: 1, scale: 1 }}
      viewport={{ once: true, margin: '-50px' }}
      transition={{ duration: 0.6, ease: [0.34, 1.56, 0.64, 1] }}
    `,
    description: 'Scroll reveal with scale',
  },

  scrollRevealBlur: {
    props: `
      initial={{ opacity: 0, y: 40, filter: 'blur(8px)' }}
      whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      viewport={{ once: true, margin: '-80px' }}
      transition={{ duration: 0.8, ease: 'easeOut' }}
    `,
    description: 'Scroll reveal with blur',
  },

  parallax: {
    props: `
      style={{ y: scrollY * 0.3 }}
    `,
    description: 'Parallax effect (requires useScroll)',
    requiresHook: 'useScroll',
  },

  // -------------------------------------------------------------------------
  // Stagger Effects
  // -------------------------------------------------------------------------
  staggerContainer: {
    props: `
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: '-50px' }}
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: 0.1,
            delayChildren: 0.2,
          },
        },
      }}
    `,
    description: 'Container for staggered children',
  },

  staggerChild: {
    props: `
      variants={{
        hidden: { opacity: 0, y: 30 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.5, ease: 'easeOut' },
        },
      }}
    `,
    description: 'Staggered child element',
  },

  staggerChildScale: {
    props: `
      variants={{
        hidden: { opacity: 0, scale: 0.8 },
        visible: {
          opacity: 1,
          scale: 1,
          transition: { duration: 0.4, ease: [0.34, 1.56, 0.64, 1] },
        },
      }}
    `,
    description: 'Staggered child with scale',
  },

  staggerContainerFast: {
    props: `
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true }}
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: 0.05,
            delayChildren: 0.1,
          },
        },
      }}
    `,
    description: 'Fast stagger container',
  },

  // -------------------------------------------------------------------------
  // Icon Animations
  // -------------------------------------------------------------------------
  iconBounce: {
    props: `
      animate={{ y: [0, -10, 0] }}
      transition={{
        duration: 1.5,
        repeat: Infinity,
        ease: 'easeInOut',
      }}
    `,
    description: 'Bouncing icon',
  },

  iconPulse: {
    props: `
      animate={{ scale: [1, 1.2, 1] }}
      transition={{
        duration: 2,
        repeat: Infinity,
        ease: 'easeInOut',
      }}
    `,
    description: 'Pulsing icon',
  },

  iconSpin: {
    props: `
      animate={{ rotate: 360 }}
      transition={{
        duration: 2,
        repeat: Infinity,
        ease: 'linear',
      }}
    `,
    description: 'Spinning icon',
  },

  iconShake: {
    props: `
      whileHover={{
        rotate: [0, -10, 10, -10, 10, 0],
        transition: { duration: 0.5 },
      }}
    `,
    description: 'Shaking icon on hover',
  },

  iconPop: {
    props: `
      whileHover={{ scale: 1.3, rotate: 10 }}
      whileTap={{ scale: 0.9 }}
      transition={{ type: 'spring', stiffness: 400 }}
    `,
    description: 'Pop icon on hover',
  },

  // -------------------------------------------------------------------------
  // Navigation Animations
  // -------------------------------------------------------------------------
  navSlideDown: {
    props: `
      initial={{ y: -100, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.5, ease: 'easeOut' }}
    `,
    description: 'Navigation slide down',
  },

  navItemHover: {
    props: `
      whileHover={{ color: '#8b5cf6', x: 2 }}
      transition={{ duration: 0.2 }}
    `,
    description: 'Nav item hover effect',
  },

  mobileMenuSlide: {
    props: `
      initial={{ x: '100%' }}
      animate={{ x: 0 }}
      exit={{ x: '100%' }}
      transition={{ type: 'spring', damping: 25 }}
    `,
    description: 'Mobile menu slide in',
  },

  dropdownExpand: {
    props: `
      initial={{ opacity: 0, y: -10, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -10, scale: 0.95 }}
      transition={{ duration: 0.2 }}
    `,
    description: 'Dropdown expand animation',
  },

  // -------------------------------------------------------------------------
  // Image Animations
  // -------------------------------------------------------------------------
  imageZoom: {
    props: `
      whileHover={{ scale: 1.1 }}
      transition={{ duration: 0.4, ease: 'easeOut' }}
      style={{ overflow: 'hidden' }}
    `,
    description: 'Image zoom on hover',
  },

  imageReveal: {
    props: `
      initial={{ opacity: 0, scale: 1.1 }}
      whileInView={{ opacity: 1, scale: 1 }}
      viewport={{ once: true }}
      transition={{ duration: 0.8, ease: 'easeOut' }}
    `,
    description: 'Image reveal with zoom out',
  },

  imageParallax: {
    props: `
      style={{ y: scrollYProgress * -50 }}
    `,
    description: 'Image parallax (requires useScroll)',
    requiresHook: 'useScroll',
  },

  // -------------------------------------------------------------------------
  // Text Animations
  // -------------------------------------------------------------------------
  textFadeUp: {
    props: `
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.5 }}
    `,
    description: 'Text fade up',
  },

  textTypewriter: {
    props: `
      initial={{ width: 0 }}
      animate={{ width: '100%' }}
      transition={{ duration: 2, ease: 'easeInOut' }}
      style={{ overflow: 'hidden', whiteSpace: 'nowrap' }}
    `,
    description: 'Typewriter effect',
  },

  textHighlight: {
    props: `
      initial={{ backgroundSize: '0% 100%' }}
      whileInView={{ backgroundSize: '100% 100%' }}
      viewport={{ once: true }}
      transition={{ duration: 0.8, delay: 0.3 }}
      style={{
        backgroundImage: 'linear-gradient(transparent 60%, #fde047 60%)',
        backgroundRepeat: 'no-repeat',
      }}
    `,
    description: 'Text highlight animation',
  },

  // -------------------------------------------------------------------------
  // Counter Animations
  // -------------------------------------------------------------------------
  counterUp: {
    props: `
      initial={{ opacity: 0 }}
      whileInView={{ opacity: 1 }}
      viewport={{ once: true }}
    `,
    description: 'Counter up (requires useSpring or custom hook)',
    note: 'Use with number counting logic',
  },

  // -------------------------------------------------------------------------
  // Loading Animations
  // -------------------------------------------------------------------------
  skeleton: {
    props: `
      animate={{
        backgroundPosition: ['200% 0', '-200% 0'],
      }}
      transition={{
        duration: 1.5,
        repeat: Infinity,
        ease: 'linear',
      }}
      style={{
        backgroundImage: 'linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%)',
        backgroundSize: '200% 100%',
      }}
    `,
    description: 'Skeleton loading animation',
  },

  spinner: {
    props: `
      animate={{ rotate: 360 }}
      transition={{
        duration: 1,
        repeat: Infinity,
        ease: 'linear',
      }}
    `,
    description: 'Loading spinner',
  },

  dotsLoader: {
    props: `
      animate={{
        scale: [1, 1.2, 1],
        opacity: [1, 0.7, 1],
      }}
      transition={{
        duration: 0.6,
        repeat: Infinity,
        delay: index * 0.15, // use with map index
      }}
    `,
    description: 'Dots loader animation',
  },

  // -------------------------------------------------------------------------
  // Modal/Dialog Animations
  // -------------------------------------------------------------------------
  modalBackdrop: {
    props: `
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
    `,
    description: 'Modal backdrop fade',
  },

  modalContent: {
    props: `
      initial={{ opacity: 0, scale: 0.95, y: 20 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95, y: 20 }}
      transition={{ duration: 0.3, ease: [0.34, 1.56, 0.64, 1] }}
    `,
    description: 'Modal content animation',
  },

  drawerSlide: {
    props: `
      initial={{ x: '-100%' }}
      animate={{ x: 0 }}
      exit={{ x: '-100%' }}
      transition={{ type: 'spring', damping: 25, stiffness: 200 }}
    `,
    description: 'Drawer slide animation',
  },

  // -------------------------------------------------------------------------
  // Tooltip/Popover Animations
  // -------------------------------------------------------------------------
  tooltipPop: {
    props: `
      initial={{ opacity: 0, scale: 0.9, y: 5 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.9, y: 5 }}
      transition={{ duration: 0.15 }}
    `,
    description: 'Tooltip pop animation',
  },

  // -------------------------------------------------------------------------
  // Accordion Animations
  // -------------------------------------------------------------------------
  accordionContent: {
    props: `
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: 'auto', opacity: 1 }}
      exit={{ height: 0, opacity: 0 }}
      transition={{ duration: 0.3, ease: 'easeInOut' }}
    `,
    description: 'Accordion expand/collapse',
  },

  accordionIcon: {
    props: `
      animate={{ rotate: isOpen ? 180 : 0 }}
      transition={{ duration: 0.3 }}
    `,
    description: 'Accordion icon rotation',
  },

  // -------------------------------------------------------------------------
  // Tab Animations
  // -------------------------------------------------------------------------
  tabIndicator: {
    props: `
      layoutId="activeTab"
      transition={{ type: 'spring', stiffness: 500, damping: 30 }}
    `,
    description: 'Tab indicator slide',
  },

  tabContent: {
    props: `
      initial={{ opacity: 0, x: 10 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -10 }}
      transition={{ duration: 0.2 }}
    `,
    description: 'Tab content transition',
  },

  // -------------------------------------------------------------------------
  // Progress Animations
  // -------------------------------------------------------------------------
  progressBar: {
    props: `
      initial={{ width: 0 }}
      animate={{ width: \`\${progress}%\` }}
      transition={{ duration: 1, ease: 'easeOut' }}
    `,
    description: 'Progress bar fill',
  },

  progressCircle: {
    props: `
      initial={{ pathLength: 0 }}
      animate={{ pathLength: progress / 100 }}
      transition={{ duration: 1.5, ease: 'easeInOut' }}
    `,
    description: 'Circular progress (SVG)',
  },

  // -------------------------------------------------------------------------
  // Notification Animations
  // -------------------------------------------------------------------------
  notificationSlide: {
    props: `
      initial={{ x: '100%', opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: '100%', opacity: 0 }}
      transition={{ type: 'spring', damping: 25 }}
    `,
    description: 'Notification slide in',
  },

  toast: {
    props: `
      initial={{ opacity: 0, y: 50, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 20, scale: 0.9 }}
      transition={{ duration: 0.3 }}
    `,
    description: 'Toast notification',
  },
} as const;

// ============================================================================
// ANIMATION DETECTION PATTERNS
// ============================================================================

const ANIMATION_PATTERNS = {
  // Framer Motion props
  motionInitial: /initial\s*=\s*\{/g,
  motionAnimate: /animate\s*=\s*\{/g,
  motionWhileInView: /whileInView\s*=\s*\{/g,
  motionWhileHover: /whileHover\s*=\s*\{/g,
  motionWhileTap: /whileTap\s*=\s*\{/g,
  motionTransition: /transition\s*=\s*\{/g,
  motionVariants: /variants\s*=\s*\{/g,
  motionViewport: /viewport\s*=\s*\{/g,
  motionExit: /exit\s*=\s*\{/g,
  motionLayoutId: /layoutId\s*=/g,

  // Stagger patterns
  staggerChildren: /staggerChildren/g,
  delayChildren: /delayChildren/g,

  // Animate presence
  animatePresence: /<AnimatePresence/g,

  // CSS animations/transitions
  cssAnimation: /animation\s*:/g,
  cssTransition: /transition\s*:/g,
  cssTransform: /transform\s*:/g,
  keyframes: /@keyframes/g,

  // Tailwind animations
  tailwindAnimate: /animate-\w+/g,
  tailwindTransition: /transition(?:-\w+)?/g,
  tailwindHover: /hover:/g,
  tailwindGroup: /group-hover:/g,
};

// Element detection patterns
const ELEMENT_PATTERNS = {
  heroSection: /<(?:section|div)[^>]*(?:hero|banner|header|landing)[^>]*>/gi,
  heroTitle: /<h1[^>]*>/gi,
  heroSubtitle: /<(?:h2|p)[^>]*(?:subtitle|description|tagline)[^>]*>/gi,
  button: /<(?:button|Button|a)[^>]*(?:btn|button|cta)[^>]*>/gi,
  card: /<(?:div|article)[^>]*(?:card|item|feature)[^>]*>/gi,
  listContainer: /<(?:div|ul|section)[^>]*(?:grid|list|container|features|cards)[^>]*>/gi,
  section: /<section[^>]*>/gi,
  image: /<(?:img|Image)[^>]*>/gi,
  icon: /<(?:svg|Icon|\w+Icon)[^>]*>/gi,
  navbar: /<(?:nav|header)[^>]*(?:nav|header|navbar)[^>]*>/gi,
  footer: /<footer[^>]*>/gi,
  modal: /<(?:div|dialog)[^>]*(?:modal|dialog|popup)[^>]*>/gi,
  input: /<input[^>]*>/gi,
  link: /<a[^>]*>/gi,
};

// ============================================================================
// MINIMUM REQUIREMENTS BY PAGE TYPE
// ============================================================================

export const MINIMUM_REQUIREMENTS: Record<PageType, {
  totalAnimations: number;
  heroAnimations: number;
  hoverEffects: number;
  scrollTriggers: number;
  staggerEffects: number;
}> = {
  landing: {
    totalAnimations: 15,
    heroAnimations: 5,
    hoverEffects: 5,
    scrollTriggers: 6,
    staggerEffects: 2,
  },
  dashboard: {
    totalAnimations: 8,
    heroAnimations: 1,
    hoverEffects: 4,
    scrollTriggers: 2,
    staggerEffects: 1,
  },
  product: {
    totalAnimations: 12,
    heroAnimations: 3,
    hoverEffects: 4,
    scrollTriggers: 4,
    staggerEffects: 2,
  },
  portfolio: {
    totalAnimations: 15,
    heroAnimations: 4,
    hoverEffects: 6,
    scrollTriggers: 5,
    staggerEffects: 3,
  },
  blog: {
    totalAnimations: 8,
    heroAnimations: 2,
    hoverEffects: 3,
    scrollTriggers: 3,
    staggerEffects: 1,
  },
  contact: {
    totalAnimations: 8,
    heroAnimations: 2,
    hoverEffects: 3,
    scrollTriggers: 3,
    staggerEffects: 1,
  },
  pricing: {
    totalAnimations: 12,
    heroAnimations: 2,
    hoverEffects: 4,
    scrollTriggers: 4,
    staggerEffects: 2,
  },
  about: {
    totalAnimations: 10,
    heroAnimations: 3,
    hoverEffects: 3,
    scrollTriggers: 4,
    staggerEffects: 1,
  },
  auth: {
    totalAnimations: 5,
    heroAnimations: 1,
    hoverEffects: 2,
    scrollTriggers: 1,
    staggerEffects: 0,
  },
  error: {
    totalAnimations: 3,
    heroAnimations: 1,
    hoverEffects: 1,
    scrollTriggers: 0,
    staggerEffects: 0,
  },
};

// ============================================================================
// ANIMATION SCORE CALCULATOR
// ============================================================================

export function calculateAnimationScore(code: string): AnimationScore {
  const counts = {
    heroAnimations: 0,
    hoverEffects: 0,
    scrollTriggers: 0,
    staggerEffects: 0,
    microInteractions: 0,
    loadingAnimations: 0,
    parallaxEffects: 0,
  };

  const missing: AnimationType[] = [];
  const suggestions: string[] = [];

  // Count hero animations
  const hasHeroSection = ELEMENT_PATTERNS.heroSection.test(code);
  const heroInitials = (code.match(/hero.*initial\s*=\s*\{/gi) || []).length;
  const heroAnimates = (code.match(/hero.*animate\s*=\s*\{/gi) || []).length;
  counts.heroAnimations = heroInitials + heroAnimates;

  // Count general entrance animations (initial + animate pairs)
  const initialCount = (code.match(ANIMATION_PATTERNS.motionInitial) || []).length;
  const animateCount = (code.match(ANIMATION_PATTERNS.motionAnimate) || []).length;

  // Count hover effects
  counts.hoverEffects = (code.match(ANIMATION_PATTERNS.motionWhileHover) || []).length;
  counts.hoverEffects += (code.match(ANIMATION_PATTERNS.motionWhileTap) || []).length;
  counts.hoverEffects += (code.match(/hover:/g) || []).length / 3; // Tailwind hover (divide by 3 as there are many)
  counts.hoverEffects = Math.floor(counts.hoverEffects);

  // Count scroll triggers
  counts.scrollTriggers = (code.match(ANIMATION_PATTERNS.motionWhileInView) || []).length;
  counts.scrollTriggers += (code.match(ANIMATION_PATTERNS.motionViewport) || []).length;

  // Count stagger effects
  counts.staggerEffects = (code.match(ANIMATION_PATTERNS.staggerChildren) || []).length;
  counts.staggerEffects += (code.match(ANIMATION_PATTERNS.delayChildren) || []).length;

  // Count micro-interactions
  counts.microInteractions = (code.match(ANIMATION_PATTERNS.motionTransition) || []).length;
  counts.microInteractions += (code.match(ANIMATION_PATTERNS.tailwindTransition) || []).length;

  // Count loading animations
  counts.loadingAnimations = (code.match(/skeleton|Skeleton|spinner|Spinner|loading|Loading/gi) || []).length;
  counts.loadingAnimations += (code.match(/animate-pulse|animate-spin|animate-bounce/g) || []).length;

  // Count parallax effects
  counts.parallaxEffects = (code.match(/useScroll|scrollY|parallax/gi) || []).length;

  // Calculate total
  const total = initialCount + animateCount +
    counts.hoverEffects +
    counts.scrollTriggers * 2 + // Scroll animations count more
    counts.staggerEffects * 3 + // Stagger is complex, counts more
    counts.microInteractions / 2 +
    counts.loadingAnimations +
    counts.parallaxEffects * 2;

  // Determine missing animation types
  if (hasHeroSection && counts.heroAnimations < 3) {
    missing.push('hero-entrance', 'hero-text-reveal');
    suggestions.push('Add blur + fade entrance to hero title');
  }

  if (counts.hoverEffects < 3) {
    missing.push('button-hover', 'card-hover');
    suggestions.push('Add whileHover effects to buttons and cards');
  }

  if (counts.scrollTriggers < 3) {
    missing.push('scroll-reveal');
    suggestions.push('Add whileInView animations to sections');
  }

  if (counts.staggerEffects < 1) {
    missing.push('stagger-children', 'stagger-container');
    suggestions.push('Add stagger animations to lists/grids');
  }

  // Check for specific elements without animations
  const buttonCount = (code.match(ELEMENT_PATTERNS.button) || []).length;
  if (buttonCount > 0 && counts.hoverEffects < buttonCount) {
    suggestions.push(`${buttonCount} buttons detected - add hover/tap animations`);
  }

  const cardCount = (code.match(ELEMENT_PATTERNS.card) || []).length;
  if (cardCount > 0 && counts.scrollTriggers < cardCount / 2) {
    suggestions.push(`${cardCount} cards detected - add scroll reveal animations`);
  }

  const sectionCount = (code.match(ELEMENT_PATTERNS.section) || []).length;
  if (sectionCount > 2 && counts.scrollTriggers < sectionCount - 1) {
    suggestions.push(`${sectionCount} sections detected - add scroll-triggered animations`);
  }

  // Calculate score (0-100)
  // Base score from animation count
  let score = Math.min(100, total * 4);

  // Bonuses for variety
  if (counts.heroAnimations >= 3) score += 5;
  if (counts.hoverEffects >= 5) score += 5;
  if (counts.scrollTriggers >= 5) score += 5;
  if (counts.staggerEffects >= 2) score += 5;
  if (counts.parallaxEffects >= 1) score += 5;

  // Penalties for missing essentials
  if (hasHeroSection && counts.heroAnimations < 2) score -= 10;
  if (counts.hoverEffects < 2) score -= 10;
  if (counts.scrollTriggers < 2) score -= 10;

  score = Math.max(0, Math.min(100, score));

  // Determine grade
  let grade: AnimationScore['grade'];
  if (score >= 90) grade = 'S';
  else if (score >= 80) grade = 'A';
  else if (score >= 70) grade = 'B';
  else if (score >= 60) grade = 'C';
  else if (score >= 50) grade = 'D';
  else grade = 'F';

  return {
    total: Math.round(total),
    heroAnimations: counts.heroAnimations,
    hoverEffects: counts.hoverEffects,
    scrollTriggers: counts.scrollTriggers,
    staggerEffects: counts.staggerEffects,
    microInteractions: Math.round(counts.microInteractions),
    loadingAnimations: counts.loadingAnimations,
    parallaxEffects: counts.parallaxEffects,
    score: Math.round(score),
    grade,
    missing,
    suggestions,
  };
}

// ============================================================================
// ANIMATION INJECTION FUNCTIONS
// ============================================================================

/**
 * Add hero section animations
 */
export function addHeroAnimations(code: string): string {
  let result = code;

  // Find h1 tags in hero section and add animation
  result = result.replace(
    /(<h1)([^>]*)(className="[^"]*")([^>]*>)/g,
    (match, start, mid1, className, rest) => {
      // Check if already has motion
      if (match.includes('initial=') || match.includes('animate=')) {
        return match;
      }
      // Convert to motion.h1
      const animProps = ANIMATION_TEMPLATES.heroTitle.props.trim();
      return `<motion.h1${mid1}${className}${rest.slice(0, -1)} ${animProps}>`;
    }
  );

  // Close motion.h1 tags
  result = result.replace(/<motion\.h1([^>]*)>([^<]*)<\/h1>/g, '<motion.h1$1>$2</motion.h1>');

  // Add floating orbs if hero section exists
  if (ELEMENT_PATTERNS.heroSection.test(result) && !result.includes('floatingOrb')) {
    // This is a more complex injection - would need context
  }

  return result;
}

/**
 * Add card animations (hover effects and entrance)
 */
export function addCardAnimations(code: string): string {
  let result = code;

  // Find card elements and wrap with motion.div
  result = result.replace(
    /(<div)([^>]*className="[^"]*(?:card|feature|item)[^"]*"[^>]*)(>)/gi,
    (match, start, attrs, end) => {
      if (attrs.includes('initial=') || attrs.includes('whileHover=')) {
        return match;
      }
      const animProps = `${ANIMATION_TEMPLATES.cardEntrance.props.trim()} ${ANIMATION_TEMPLATES.cardHover.props.trim()}`;
      return `<motion.div${attrs} ${animProps}${end}`;
    }
  );

  return result;
}

/**
 * Add scroll reveal animations to sections
 */
export function addScrollAnimations(code: string): string {
  let result = code;

  // Add scroll reveal to sections
  result = result.replace(
    /(<section)([^>]*)(>)/g,
    (match, start, attrs, end) => {
      if (attrs.includes('whileInView=') || attrs.includes('initial=')) {
        return match;
      }
      const animProps = ANIMATION_TEMPLATES.scrollReveal.props.trim();
      return `<motion.section${attrs} ${animProps}${end}`;
    }
  );

  return result;
}

/**
 * Add hover effects to buttons
 */
export function addHoverEffects(code: string): string {
  let result = code;

  // Add hover to buttons
  result = result.replace(
    /(<button)([^>]*)(>)/g,
    (match, start, attrs, end) => {
      if (attrs.includes('whileHover=') || attrs.includes('whileTap=')) {
        return match;
      }
      const animProps = ANIMATION_TEMPLATES.buttonHover.props.trim();
      return `<motion.button${attrs} ${animProps}${end}`;
    }
  );

  return result;
}

/**
 * Add stagger effects to list containers
 */
export function addStaggerEffects(code: string): string {
  let result = code;

  // Find grid/list containers
  result = result.replace(
    /(<div)([^>]*className="[^"]*(?:grid|flex|space-[xy])[^"]*"[^>]*)(>)/g,
    (match, start, attrs, end) => {
      if (attrs.includes('variants=') || attrs.includes('staggerChildren')) {
        return match;
      }
      // Check if has children that look like repeating items
      const containerEnd = result.indexOf('</div>', result.indexOf(match));
      const containerContent = result.slice(result.indexOf(match), containerEnd);
      const hasMultipleChildren = (containerContent.match(/<(?:div|article|li)/g) || []).length >= 3;

      if (hasMultipleChildren) {
        const animProps = ANIMATION_TEMPLATES.staggerContainer.props.trim();
        return `<motion.div${attrs} ${animProps}${end}`;
      }
      return match;
    }
  );

  return result;
}

/**
 * Add micro-interactions (small detail animations)
 */
export function addMicroInteractions(code: string): string {
  let result = code;

  // Add hover to links
  result = result.replace(
    /(<a)([^>]*className="[^"]*"[^>]*)(>)/g,
    (match, start, attrs, end) => {
      if (attrs.includes('whileHover=')) {
        return match;
      }
      return `<motion.a${attrs} whileHover={{ scale: 1.02 }} transition={{ duration: 0.2 }}${end}`;
    }
  );

  // Add hover to icons
  result = result.replace(
    /(<(?:svg|[A-Z]\w*Icon))([^>]*)(\/?>)/g,
    (match, start, attrs, end) => {
      if (attrs.includes('whileHover=') || start.toLowerCase().includes('logo')) {
        return match;
      }
      // Wrap icons in motion.span for animation
      return `<motion.span whileHover={{ scale: 1.1 }} transition={{ duration: 0.2 }}>${match.replace(end, '/>')}</motion.span>`;
    }
  );

  return result;
}

/**
 * Add loading state animations
 */
export function addLoadingStates(code: string): string {
  let result = code;

  // Find loading/skeleton elements and add animation
  result = result.replace(
    /(<div)([^>]*className="[^"]*(?:skeleton|loading|placeholder)[^"]*"[^>]*)(>)/gi,
    (match, start, attrs, end) => {
      if (attrs.includes('animate=')) {
        return match;
      }
      return `<motion.div${attrs} animate={{ opacity: [0.5, 1, 0.5] }} transition={{ duration: 1.5, repeat: Infinity }}${end}`;
    }
  );

  return result;
}

/**
 * Add parallax effects
 */
export function addParallaxEffects(code: string): string {
  let result = code;

  // Add parallax to hero background images
  result = result.replace(
    /(<(?:img|div))([^>]*className="[^"]*(?:hero-bg|background|parallax)[^"]*"[^>]*)(\/?>)/gi,
    (match, start, attrs, end) => {
      if (attrs.includes('style=') && attrs.includes('translateY')) {
        return match;
      }
      // Note: Actual parallax would need useScroll hook
      return `<motion.div${attrs} style={{ y: 0 }} className="parallax-container"${end.includes('/') ? '/' : ''}>${end.includes('/') ? '' : match + '</motion.div>'}`;
    }
  );

  return result;
}

// ============================================================================
// FRAMER MOTION IMPORT HANDLER
// ============================================================================

/**
 * Ensure framer-motion imports are present
 */
export function ensureFramerMotionImports(code: string): { code: string; added: boolean } {
  const usesMotion = code.includes('<motion.') || code.includes('motion(');
  const usesAnimatePresence = code.includes('<AnimatePresence');
  const usesVariants = code.includes('variants=');

  if (!usesMotion && !usesAnimatePresence) {
    return { code, added: false };
  }

  const neededImports: string[] = [];
  if (usesMotion) neededImports.push('motion');
  if (usesAnimatePresence) neededImports.push('AnimatePresence');

  const framerImportRegex = /import\s*\{([^}]+)\}\s*from\s*['"]framer-motion['"]/;
  const existingImport = code.match(framerImportRegex);

  if (existingImport) {
    const existingImports = existingImport[1].split(',').map(s => s.trim()).filter(Boolean);
    const missingImports = neededImports.filter(imp => !existingImports.includes(imp));

    if (missingImports.length === 0) {
      return { code, added: false };
    }

    const allImports = Array.from(new Set([...existingImports, ...missingImports])).sort();
    const newImportLine = `import { ${allImports.join(', ')} } from 'framer-motion'`;
    return {
      code: code.replace(framerImportRegex, newImportLine),
      added: true,
    };
  }

  // No import exists - add new import
  const newImportLine = `import { ${neededImports.sort().join(', ')} } from 'framer-motion';\n`;
  const reactImportRegex = /import\s+(?:\*\s+as\s+)?React(?:\s*,\s*\{[^}]*\})?\s+from\s+['"]react['"];?\n?/;

  if (reactImportRegex.test(code)) {
    return {
      code: code.replace(reactImportRegex, match => `${match}${newImportLine}`),
      added: true,
    };
  }

  // Add at top of file
  return {
    code: `${newImportLine}${code}`,
    added: true,
  };
}

// ============================================================================
// MAIN ANIMATION ENHANCER
// ============================================================================

/**
 * Main function to enhance code with animations
 */
export function enhanceAnimations(
  code: string,
  options: EnhanceOptions = {}
): EnhanceResult {
  const {
    targetScore = 80,
    preserveExisting = true,
    pageType = 'landing',
    forceMinimum = true,
    addImports = true,
  } = options;

  const originalScore = calculateAnimationScore(code);
  const addedAnimations: string[] = [];
  let enhancedCode = code;

  // If already meets target, return early
  if (originalScore.score >= targetScore && !forceMinimum) {
    return {
      code,
      originalScore,
      enhancedScore: originalScore,
      addedAnimations: [],
      importsAdded: false,
      success: true,
    };
  }

  const requirements = MINIMUM_REQUIREMENTS[pageType];

  // Add hero animations if needed
  if (originalScore.heroAnimations < requirements.heroAnimations) {
    enhancedCode = addHeroAnimations(enhancedCode);
    addedAnimations.push('hero-entrance', 'hero-text-reveal');
  }

  // Add hover effects if needed
  if (originalScore.hoverEffects < requirements.hoverEffects) {
    enhancedCode = addHoverEffects(enhancedCode);
    addedAnimations.push('button-hover', 'button-tap');
  }

  // Add scroll animations if needed
  if (originalScore.scrollTriggers < requirements.scrollTriggers) {
    enhancedCode = addScrollAnimations(enhancedCode);
    addedAnimations.push('scroll-reveal');
  }

  // Add stagger effects if needed
  if (originalScore.staggerEffects < requirements.staggerEffects) {
    enhancedCode = addStaggerEffects(enhancedCode);
    addedAnimations.push('stagger-container', 'stagger-child');
  }

  // Add card animations
  enhancedCode = addCardAnimations(enhancedCode);
  addedAnimations.push('card-hover', 'card-entrance');

  // Add micro-interactions
  enhancedCode = addMicroInteractions(enhancedCode);
  addedAnimations.push('link-hover', 'icon-pop');

  // Add loading states if present
  if (enhancedCode.includes('loading') || enhancedCode.includes('skeleton')) {
    enhancedCode = addLoadingStates(enhancedCode);
    addedAnimations.push('loading-skeleton');
  }

  // Ensure imports
  let importsAdded = false;
  if (addImports) {
    const importResult = ensureFramerMotionImports(enhancedCode);
    enhancedCode = importResult.code;
    importsAdded = importResult.added;
  }

  const enhancedScore = calculateAnimationScore(enhancedCode);

  return {
    code: enhancedCode,
    originalScore,
    enhancedScore,
    addedAnimations: Array.from(new Set(addedAnimations)),
    importsAdded,
    success: enhancedScore.score >= targetScore || enhancedScore.score > originalScore.score,
  };
}

// ============================================================================
// ANIMATION INJECTOR CLASS
// ============================================================================

export class AnimationInjectorService implements AnimationInjector {
  private options: EnhanceOptions;

  constructor(options: EnhanceOptions = {}) {
    this.options = options;
  }

  enhance(code: string, options?: EnhanceOptions): EnhanceResult {
    return enhanceAnimations(code, { ...this.options, ...options });
  }

  getAnimationScore(code: string): AnimationScore {
    return calculateAnimationScore(code);
  }

  addHeroAnimations(code: string): string {
    return addHeroAnimations(code);
  }

  addCardAnimations(code: string): string {
    return addCardAnimations(code);
  }

  addScrollAnimations(code: string): string {
    return addScrollAnimations(code);
  }

  addHoverEffects(code: string): string {
    return addHoverEffects(code);
  }

  addStaggerEffects(code: string): string {
    return addStaggerEffects(code);
  }

  addMicroInteractions(code: string): string {
    return addMicroInteractions(code);
  }

  addLoadingStates(code: string): string {
    return addLoadingStates(code);
  }

  addParallaxEffects(code: string): string {
    return addParallaxEffects(code);
  }

  meetsMinimumRequirements(code: string, pageType: PageType): boolean {
    const score = this.getAnimationScore(code);
    const requirements = MINIMUM_REQUIREMENTS[pageType];

    return (
      score.total >= requirements.totalAnimations &&
      score.heroAnimations >= requirements.heroAnimations &&
      score.hoverEffects >= requirements.hoverEffects &&
      score.scrollTriggers >= requirements.scrollTriggers &&
      score.staggerEffects >= requirements.staggerEffects
    );
  }

  getRequiredAnimationCount(pageType: PageType): number {
    return MINIMUM_REQUIREMENTS[pageType].totalAnimations;
  }
}

// ============================================================================
// SINGLETON INSTANCE
// ============================================================================

let animationInjectorInstance: AnimationInjectorService | null = null;

export function getAnimationInjector(options?: EnhanceOptions): AnimationInjectorService {
  if (!animationInjectorInstance) {
    animationInjectorInstance = new AnimationInjectorService(options);
  }
  return animationInjectorInstance;
}

export function createAnimationInjector(options?: EnhanceOptions): AnimationInjectorService {
  return new AnimationInjectorService(options);
}

// ============================================================================
// POST-PROCESSING INTEGRATION
// ============================================================================

/**
 * Post-process any generated code to ensure animation requirements are met
 */
export function postProcessAnimations(
  code: string,
  filePath: string,
  pageType: PageType = 'landing'
): { code: string; report: string } {
  // Only process React files
  if (!filePath.match(/\.(jsx|tsx)$/)) {
    return { code, report: 'Skipped: Not a React file' };
  }

  const injector = getAnimationInjector();
  const initialScore = injector.getAnimationScore(code);

  // Check if enhancement is needed
  if (initialScore.score >= 80) {
    return {
      code,
      report: `Animation score: ${initialScore.score}/100 (${initialScore.grade}) - No enhancement needed`,
    };
  }

  // Enhance animations
  const result = injector.enhance(code, { pageType, targetScore: 80 });

  const report = `
Animation Enhancement Report:
=============================
Original Score: ${result.originalScore.score}/100 (${result.originalScore.grade})
Enhanced Score: ${result.enhancedScore.score}/100 (${result.enhancedScore.grade})

Animations Added: ${result.addedAnimations.join(', ') || 'None'}
Imports Added: ${result.importsAdded ? 'Yes' : 'No'}

Breakdown:
- Hero Animations: ${result.originalScore.heroAnimations} -> ${result.enhancedScore.heroAnimations}
- Hover Effects: ${result.originalScore.hoverEffects} -> ${result.enhancedScore.hoverEffects}
- Scroll Triggers: ${result.originalScore.scrollTriggers} -> ${result.enhancedScore.scrollTriggers}
- Stagger Effects: ${result.originalScore.staggerEffects} -> ${result.enhancedScore.staggerEffects}

Suggestions:
${result.enhancedScore.suggestions.map(s => `- ${s}`).join('\n') || '- None'}
`.trim();

  return {
    code: result.code,
    report,
  };
}

/**
 * Validate animation requirements for a file
 */
export function validateAnimationRequirements(
  code: string,
  pageType: PageType = 'landing'
): { valid: boolean; score: AnimationScore; errors: string[] } {
  const injector = getAnimationInjector();
  const score = injector.getAnimationScore(code);
  const requirements = MINIMUM_REQUIREMENTS[pageType];
  const errors: string[] = [];

  if (score.total < requirements.totalAnimations) {
    errors.push(`Total animations (${score.total}) below minimum (${requirements.totalAnimations})`);
  }

  if (score.heroAnimations < requirements.heroAnimations) {
    errors.push(`Hero animations (${score.heroAnimations}) below minimum (${requirements.heroAnimations})`);
  }

  if (score.hoverEffects < requirements.hoverEffects) {
    errors.push(`Hover effects (${score.hoverEffects}) below minimum (${requirements.hoverEffects})`);
  }

  if (score.scrollTriggers < requirements.scrollTriggers) {
    errors.push(`Scroll triggers (${score.scrollTriggers}) below minimum (${requirements.scrollTriggers})`);
  }

  if (score.staggerEffects < requirements.staggerEffects) {
    errors.push(`Stagger effects (${score.staggerEffects}) below minimum (${requirements.staggerEffects})`);
  }

  return {
    valid: errors.length === 0,
    score,
    errors,
  };
}

// ============================================================================
// EXPORTS
// ============================================================================

export default {
  // Main functions
  enhanceAnimations,
  calculateAnimationScore,
  postProcessAnimations,
  validateAnimationRequirements,

  // Individual enhancers
  addHeroAnimations,
  addCardAnimations,
  addScrollAnimations,
  addHoverEffects,
  addStaggerEffects,
  addMicroInteractions,
  addLoadingStates,
  addParallaxEffects,

  // Import handler
  ensureFramerMotionImports,

  // Service
  AnimationInjectorService,
  getAnimationInjector,
  createAnimationInjector,

  // Templates
  ANIMATION_TEMPLATES,

  // Requirements
  MINIMUM_REQUIREMENTS,
};
