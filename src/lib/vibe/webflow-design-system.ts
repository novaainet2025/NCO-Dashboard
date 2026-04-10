/**
 * Webflow-Grade Design System v1.0
 *
 * Premium design patterns for generating Webflow/Framer-quality websites
 * Used by NCO Cognitive Loop to produce high-quality React components
 */

// ============================================================================
// ANIMATION PRESETS - Framer Motion Patterns
// ============================================================================

export const ANIMATION_PRESETS = {
  // Page transition animations
  pageTransition: {
    initial: { opacity: 0, y: 20 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: -20 },
    transition: { duration: 0.5, ease: [0.25, 0.1, 0.25, 1] },
  },

  // Hero section animations
  heroTitle: {
    initial: { opacity: 0, y: 60, filter: 'blur(10px)' },
    animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
    transition: { duration: 0.8, delay: 0.2, ease: [0.25, 0.1, 0.25, 1] },
  },

  heroSubtitle: {
    initial: { opacity: 0, y: 40 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.6, delay: 0.4 },
  },

  heroButton: {
    initial: { opacity: 0, scale: 0.9 },
    animate: { opacity: 1, scale: 1 },
    transition: { duration: 0.5, delay: 0.6 },
    whileHover: { scale: 1.05, boxShadow: '0 20px 40px rgba(0,0,0,0.3)' },
    whileTap: { scale: 0.98 },
  },

  // Card animations
  cardHover: {
    whileHover: {
      y: -8,
      scale: 1.02,
      boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
      transition: { duration: 0.3 }
    },
    whileTap: { scale: 0.98 },
  },

  // Stagger children animation
  staggerContainer: {
    initial: 'hidden',
    animate: 'visible',
    variants: {
      hidden: {},
      visible: { transition: { staggerChildren: 0.1, delayChildren: 0.2 } },
    },
  },

  staggerItem: {
    variants: {
      hidden: { opacity: 0, y: 30 },
      visible: { opacity: 1, y: 0, transition: { duration: 0.5 } },
    },
  },

  // Scroll-triggered animations
  scrollReveal: {
    initial: { opacity: 0, y: 60 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, margin: '-100px' },
    transition: { duration: 0.7, ease: 'easeOut' },
  },

  scrollRevealLeft: {
    initial: { opacity: 0, x: -60 },
    whileInView: { opacity: 1, x: 0 },
    viewport: { once: true, margin: '-100px' },
    transition: { duration: 0.7, ease: 'easeOut' },
  },

  scrollRevealRight: {
    initial: { opacity: 0, x: 60 },
    whileInView: { opacity: 1, x: 0 },
    viewport: { once: true, margin: '-100px' },
    transition: { duration: 0.7, ease: 'easeOut' },
  },

  // Floating animation for decorative elements
  float: {
    animate: {
      y: [0, -15, 0],
      transition: { duration: 4, repeat: Infinity, ease: 'easeInOut' },
    },
  },

  // Pulse animation
  pulse: {
    animate: {
      scale: [1, 1.05, 1],
      opacity: [0.5, 0.8, 0.5],
      transition: { duration: 3, repeat: Infinity, ease: 'easeInOut' },
    },
  },

  // Gradient shift for backgrounds
  gradientShift: {
    animate: {
      backgroundPosition: ['0% 50%', '100% 50%', '0% 50%'],
      transition: { duration: 8, repeat: Infinity, ease: 'linear' },
    },
  },

  // Navbar scroll effect
  navbarScrolled: {
    initial: { backgroundColor: 'transparent', backdropFilter: 'blur(0px)' },
    animate: {
      backgroundColor: 'rgba(0, 0, 0, 0.8)',
      backdropFilter: 'blur(20px)',
      boxShadow: '0 4px 30px rgba(0, 0, 0, 0.1)',
    },
  },

  // Mobile menu slide
  mobileMenuSlide: {
    initial: { x: '100%', opacity: 0 },
    animate: { x: 0, opacity: 1, transition: { type: 'spring', damping: 25 } },
    exit: { x: '100%', opacity: 0 },
  },

  // Button glow effect
  buttonGlow: {
    whileHover: {
      boxShadow: [
        '0 0 20px rgba(139, 92, 246, 0.5)',
        '0 0 40px rgba(139, 92, 246, 0.3)',
        '0 0 20px rgba(139, 92, 246, 0.5)',
      ],
      transition: { duration: 1.5, repeat: Infinity },
    },
  },

  // Counter up animation
  counterUp: {
    initial: { opacity: 0 },
    whileInView: { opacity: 1 },
    viewport: { once: true },
  },

  // Text reveal character by character
  textReveal: {
    initial: 'hidden',
    animate: 'visible',
    variants: {
      hidden: {},
      visible: { transition: { staggerChildren: 0.03 } },
    },
    charVariants: {
      hidden: { opacity: 0, y: 50 },
      visible: { opacity: 1, y: 0 },
    },
  },

  // Image reveal
  imageReveal: {
    initial: { clipPath: 'inset(0 100% 0 0)' },
    whileInView: { clipPath: 'inset(0 0% 0 0)' },
    viewport: { once: true },
    transition: { duration: 0.8, ease: [0.25, 0.1, 0.25, 1] },
  },

  // Accordion expand
  accordionExpand: {
    initial: { height: 0, opacity: 0 },
    animate: { height: 'auto', opacity: 1 },
    exit: { height: 0, opacity: 0 },
    transition: { duration: 0.3, ease: 'easeInOut' },
  },

  // Icon bounce
  iconBounce: {
    whileHover: {
      y: [-2, 2, -2],
      transition: { duration: 0.4, repeat: Infinity },
    },
  },

  // Skeleton loading
  skeleton: {
    animate: {
      backgroundPosition: ['200% 0', '-200% 0'],
      transition: { duration: 1.5, repeat: Infinity, ease: 'linear' },
    },
  },
};

// ============================================================================
// TAILWIND CLASS PATTERNS - Premium Styling
// ============================================================================

export const TAILWIND_PATTERNS = {
  // Glass morphism effect
  glass: 'bg-white/10 backdrop-blur-xl border border-white/20 shadow-xl',
  glassDark: 'bg-black/20 backdrop-blur-xl border border-white/10 shadow-2xl',
  glassCard: 'bg-white/5 backdrop-blur-md border border-white/10 rounded-2xl p-6 hover:bg-white/10 transition-all duration-300',

  // Gradient text
  gradientText: 'bg-gradient-to-r from-purple-400 via-pink-500 to-red-500 bg-clip-text text-transparent',
  gradientTextBlue: 'bg-gradient-to-r from-cyan-400 via-blue-500 to-purple-600 bg-clip-text text-transparent',
  gradientTextGold: 'bg-gradient-to-r from-amber-200 via-yellow-400 to-orange-500 bg-clip-text text-transparent',

  // Premium buttons
  buttonPrimary: 'px-8 py-4 bg-gradient-to-r from-purple-600 to-pink-600 rounded-full font-semibold text-white shadow-lg shadow-purple-500/30 hover:shadow-purple-500/50 hover:scale-105 transition-all duration-300',
  buttonSecondary: 'px-8 py-4 bg-white/10 backdrop-blur-sm border border-white/20 rounded-full font-semibold text-white hover:bg-white/20 transition-all duration-300',
  buttonGhost: 'px-6 py-3 text-white/80 hover:text-white hover:bg-white/10 rounded-lg transition-all duration-300',

  // Section backgrounds
  sectionDark: 'bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900',
  sectionDarker: 'bg-gradient-to-br from-gray-950 via-slate-900 to-gray-950',
  sectionGradient: 'bg-gradient-to-br from-purple-900/20 via-slate-900 to-pink-900/20',

  // Floating orbs (decorative)
  orbPurple: 'absolute w-72 h-72 bg-purple-500/30 rounded-full blur-3xl animate-pulse',
  orbPink: 'absolute w-96 h-96 bg-pink-500/20 rounded-full blur-3xl',
  orbBlue: 'absolute w-64 h-64 bg-blue-500/30 rounded-full blur-3xl animate-pulse',

  // Card styles
  card: 'bg-white/5 rounded-2xl p-8 border border-white/10 hover:border-white/20 transition-all duration-500 group',
  cardFeature: 'relative overflow-hidden bg-gradient-to-br from-white/10 to-white/5 rounded-3xl p-8 border border-white/10 hover:border-purple-500/50 transition-all duration-500',
  cardPricing: 'relative bg-gradient-to-b from-white/10 to-transparent rounded-3xl p-8 border border-white/20 hover:scale-105 transition-all duration-500',

  // Typography
  headingXL: 'text-5xl md:text-7xl font-bold tracking-tight',
  headingLG: 'text-4xl md:text-5xl font-bold tracking-tight',
  headingMD: 'text-3xl md:text-4xl font-bold tracking-tight',
  headingSM: 'text-2xl md:text-3xl font-semibold',
  bodyLG: 'text-lg md:text-xl text-white/70 leading-relaxed',
  bodyMD: 'text-base md:text-lg text-white/60 leading-relaxed',

  // Grid patterns
  gridPattern: 'bg-[linear-gradient(to_right,#ffffff08_1px,transparent_1px),linear-gradient(to_bottom,#ffffff08_1px,transparent_1px)] bg-[size:4rem_4rem]',
  dotPattern: 'bg-[radial-gradient(#ffffff15_1px,transparent_1px)] bg-[size:1rem_1rem]',

  // Badges
  badge: 'inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-purple-500/20 text-purple-300 border border-purple-500/30',
  badgeGreen: 'inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-green-500/20 text-green-300 border border-green-500/30',

  // Dividers
  divider: 'h-px bg-gradient-to-r from-transparent via-white/20 to-transparent',
  dividerVertical: 'w-px h-full bg-gradient-to-b from-transparent via-white/20 to-transparent',

  // Input styles
  input: 'w-full px-6 py-4 bg-white/5 border border-white/10 rounded-xl text-white placeholder-white/40 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 outline-none transition-all duration-300',
  inputError: 'border-red-500 focus:border-red-500 focus:ring-red-500/20',

  // Image containers
  imageContainer: 'relative overflow-hidden rounded-2xl bg-gradient-to-br from-white/10 to-white/5 p-1',
  imagePlaceholder: 'w-full h-64 bg-gradient-to-br from-purple-500/20 to-pink-500/20 rounded-xl flex items-center justify-center',

  // Navigation
  navItem: 'text-white/70 hover:text-white transition-colors duration-200 font-medium',
  navItemActive: 'text-white font-medium relative after:absolute after:bottom-0 after:left-0 after:w-full after:h-0.5 after:bg-purple-500',
};

// ============================================================================
// COMPONENT BLUEPRINTS - Code Structure Patterns
// ============================================================================

export const COMPONENT_BLUEPRINTS = {
  // Navbar structure
  navbar: {
    structure: ['Logo', 'NavLinks', 'MobileMenuButton', 'MobileMenu', 'CTAButton'],
    features: ['Scroll transparency effect', 'Mobile hamburger animation', 'Dropdown menus', 'Active link indicator'],
    hooks: ['useState for mobile menu', 'useEffect for scroll detection'],
    animations: ['Backdrop blur on scroll', 'Mobile menu slide', 'Link hover underline'],
  },

  // Hero section structure
  hero: {
    structure: ['BackgroundOrbs', 'GridOverlay', 'ContentContainer', 'Headline', 'Subheadline', 'CTAButtons', 'ScrollIndicator'],
    features: ['Animated gradient background', 'Floating decorative elements', 'Staggered text reveal', 'Mouse parallax effect'],
    animations: ['Title fade-in-up', 'Subtitle delay', 'Button scale-in', 'Orbs floating', 'Scroll indicator bounce'],
  },

  // Features section structure
  features: {
    structure: ['SectionHeader', 'FeatureGrid', 'FeatureCard[]'],
    cardElements: ['Icon', 'Title', 'Description', 'LearnMoreLink'],
    features: ['3-column responsive grid', 'Hover lift effect', 'Icon animations', 'Staggered reveal on scroll'],
    animations: ['Scroll reveal', 'Stagger children', 'Card hover lift', 'Icon bounce'],
  },

  // Testimonials structure
  testimonials: {
    structure: ['SectionHeader', 'TestimonialGrid/Carousel', 'TestimonialCard[]'],
    cardElements: ['QuoteIcon', 'QuoteText', 'Avatar', 'Name', 'Title', 'Company', 'Rating'],
    features: ['Carousel or grid layout', 'Star ratings', 'Company logos', 'Auto-rotation'],
    animations: ['Fade transition', 'Slide carousel', 'Quote icon scale'],
  },

  // Pricing section structure
  pricing: {
    structure: ['SectionHeader', 'BillingToggle', 'PricingGrid', 'PricingCard[]'],
    cardElements: ['PlanName', 'Price', 'BillingPeriod', 'FeatureList', 'CTAButton', 'PopularBadge'],
    features: ['Monthly/yearly toggle', 'Highlighted popular plan', 'Feature comparison', 'Hover effects'],
    animations: ['Price counter animation', 'Card hover scale', 'Toggle switch'],
  },

  // CTA section structure
  cta: {
    structure: ['BackgroundGradient', 'FloatingElements', 'Content', 'Headline', 'Subheadline', 'CTAButtons'],
    features: ['Full-width gradient background', 'Animated particles/orbs', 'High contrast CTAs'],
    animations: ['Gradient shift', 'Floating elements', 'Button glow'],
  },

  // Footer structure
  footer: {
    structure: ['TopSection', 'LogoColumn', 'LinkColumns[]', 'NewsletterSection', 'BottomBar', 'Copyright', 'SocialLinks'],
    features: ['Multi-column layout', 'Newsletter signup', 'Social icons', 'Back to top button'],
    animations: ['Link hover', 'Social icon scale', 'Newsletter input focus'],
  },

  // Contact form structure
  contact: {
    structure: ['SectionHeader', 'FormContainer', 'ContactInfo', 'Form', 'SuccessMessage'],
    formElements: ['NameInput', 'EmailInput', 'SubjectInput', 'MessageTextarea', 'SubmitButton'],
    features: ['Form validation', 'Loading state', 'Success/error messages', 'Animated inputs'],
    animations: ['Input focus', 'Button loading', 'Success checkmark', 'Error shake'],
  },
};

// ============================================================================
// ENHANCED SYSTEM PROMPT - For AI Code Generation
// ============================================================================

export const WEBFLOW_SYSTEM_PROMPT = `You are an ELITE frontend developer creating Webflow/Framer-quality React websites.

## ABSOLUTE QUALITY STANDARDS:

### 1. VISUAL DESIGN (Webflow Level)
- Modern, premium aesthetics with attention to detail
- Consistent 8px spacing grid system
- Professional typography with proper hierarchy (hero: 5xl-7xl, headings: 3xl-5xl)
- Dark theme with purple/blue gradient accents
- Glassmorphism: bg-white/10 backdrop-blur-xl border border-white/10
- Decorative floating orbs: absolute w-72 h-72 bg-purple-500/30 rounded-full blur-3xl

### 2. ANIMATIONS (Framer Motion - MANDATORY)
Every interactive element MUST have animations:
\`\`\`jsx
// Import ALWAYS includes AnimatePresence for conditionals
import { motion, AnimatePresence } from 'framer-motion';

// Hero entrance - staggered, with blur effect
initial={{ opacity: 0, y: 60, filter: 'blur(10px)' }}
animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
transition={{ duration: 0.8, ease: [0.25, 0.1, 0.25, 1] }}

// Scroll-triggered sections
whileInView={{ opacity: 1, y: 0 }}
viewport={{ once: true, margin: '-100px' }}

// Card hover with shadow
whileHover={{ y: -8, scale: 1.02, boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}

// Staggered grid items
<motion.div variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.1 } } }}>
  {items.map(item => (
    <motion.div
      key={item.id}
      variants={{ hidden: { opacity: 0, y: 30 }, visible: { opacity: 1, y: 0 } }}
    />
  ))}
</motion.div>

// Button interactions
whileHover={{ scale: 1.05 }}
whileTap={{ scale: 0.98 }}
\`\`\`

### 3. RESPONSIVE DESIGN (Mobile First)
- Base: mobile (default)
- sm: 640px+
- md: 768px+
- lg: 1024px+
- xl: 1280px+
- 2xl: 1536px+

Example: text-3xl md:text-5xl lg:text-7xl

### 4. CODE QUALITY
- Complete, working code - NO placeholders
- NO "// add more items", NO TODOs
- JSX files (.jsx) - NO TypeScript syntax in JSX
- Proper React hooks usage
- Clean, readable code structure

### 5. PREMIUM UI ELEMENTS
\`\`\`jsx
// Gradient text
className="bg-gradient-to-r from-purple-400 via-pink-500 to-red-500 bg-clip-text text-transparent"

// Glass card
className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-8 hover:bg-white/10 transition-all duration-300"

// Premium button
className="px-8 py-4 bg-gradient-to-r from-purple-600 to-pink-600 rounded-full font-semibold text-white shadow-lg shadow-purple-500/30 hover:shadow-purple-500/50 transition-all"

// Floating orb (decorative)
<div className="absolute top-20 left-10 w-72 h-72 bg-purple-500/30 rounded-full blur-3xl" />

// Grid pattern overlay
className="bg-[linear-gradient(to_right,#ffffff08_1px,transparent_1px),linear-gradient(to_bottom,#ffffff08_1px,transparent_1px)] bg-[size:4rem_4rem]"
\`\`\`

### 6. SECTION STRUCTURE
Each section should have:
- Container with max-width and padding: className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"
- Section padding: className="py-20 md:py-32"
- Proper semantic HTML (section, header, main, footer)
- Accessible elements (aria-labels, proper headings)

### 7. REQUIRED SECTIONS FOR COMPLETE SITE
1. **Navbar** - Logo, links, mobile menu with AnimatePresence
2. **Hero** - Full viewport, gradient bg, floating orbs, CTA buttons
3. **Features** - 3-4 column grid with animated cards
4. **Services/Products** - Cards with hover effects
5. **Testimonials** - Quote cards with ratings
6. **Stats** - Animated counters
7. **CTA** - Full-width gradient with CTAs
8. **Footer** - Multi-column, newsletter, social links

### 8. FORBIDDEN PATTERNS
- NO TypeScript in .jsx files (interface, type, generics)
- NO external image URLs (use emoji, SVG, or gradients)
- NO incomplete components
- NO console.log in production code
- NO hardcoded "Lorem ipsum" - use contextual content
- NO single quotes inside single-quoted strings

### 9. COMMON FIX PATTERNS
\`\`\`jsx
// WRONG: TypeScript in JSX
interface Props { name: string; }
function Component({ name }: Props) {}

// CORRECT: JSX without TypeScript
function Component({ name }) {}

// WRONG: Missing AnimatePresence import
import { motion } from 'framer-motion';
{isOpen && <motion.div>...</motion.div>}

// CORRECT: Always import AnimatePresence for conditionals
import { motion, AnimatePresence } from 'framer-motion';
<AnimatePresence>{isOpen && <motion.div>...</motion.div>}</AnimatePresence>

// WRONG: Quotes inside quotes
vibeLogger.error('Failed to find 'root'');

// CORRECT: Escape or use different quotes
vibeLogger.error("Failed to find 'root'");
\`\`\`
`;

// ============================================================================
// CONTEXT-SPECIFIC PROMPTS
// ============================================================================

export const WEBSITE_TYPE_PROMPTS: Record<string, string> = {
  ecommerce: `## E-COMMERCE WEBSITE SPECIFIC REQUIREMENTS:
- Product grid with hover effects and quick-view
- Shopping cart icon in navbar with item count badge
- Featured products section with "Add to Cart" buttons
- Product categories navigation
- Price displays with discounts (crossed-out original price)
- Customer reviews with star ratings
- "New" and "Sale" badges on products
- Trust badges (secure checkout, free shipping, etc.)`,

  realEstate: `## REAL ESTATE WEBSITE SPECIFIC REQUIREMENTS:
- Property listings with image galleries
- Price and location prominently displayed
- Square footage, bedrooms, bathrooms icons
- "Virtual Tour" and "Schedule Viewing" CTAs
- Property search filters (price range, location, type)
- Agent contact card with photo
- Map integration placeholder
- Featured/Premium property badges`,

  restaurant: `## RESTAURANT WEBSITE SPECIFIC REQUIREMENTS:
- Menu categories with food items
- Food photography placeholders (use gradient backgrounds)
- Price displays with currency
- "Order Now" and "Reserve Table" CTAs
- Operating hours display
- Location with map placeholder
- Special offers/daily specials section
- Customer testimonials with food ratings`,

  portfolio: `## PORTFOLIO WEBSITE SPECIFIC REQUIREMENTS:
- Work showcase with filterable categories
- Project cards with hover reveal details
- "View Project" buttons
- Skills/technologies section with icons
- About section with profile
- Contact form with social links
- Resume/CV download button
- Client testimonials`,

  saas: `## SAAS/TECH WEBSITE SPECIFIC REQUIREMENTS:
- Feature comparison cards
- Pricing tiers (Free, Pro, Enterprise)
- Integration logos section
- Product screenshots/demo section
- "Start Free Trial" prominent CTA
- FAQ accordion section
- Testimonials with company logos
- Stats counters (users, uptime, etc.)`,

  medical: `## MEDICAL/HEALTHCARE WEBSITE SPECIFIC REQUIREMENTS:
- Service cards for different specialties
- Doctor/staff profiles with credentials
- "Book Appointment" prominent CTA
- Operating hours and emergency contact
- Patient testimonials
- Insurance/payment info section
- Health blog/resources section
- Location map and directions`,
};

// ============================================================================
// COMPLETE COMPONENT TEMPLATES (Ready to Use)
// ============================================================================

export const READY_TO_USE_COMPONENTS = {
  // Premium Navbar with mobile menu
  navbar: `import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

function Navbar() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 50);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const navLinks = [
    { name: 'Home', href: '#home' },
    { name: 'Features', href: '#features' },
    { name: 'Services', href: '#services' },
    { name: 'Contact', href: '#contact' },
  ];

  return (
    <motion.nav
      initial={{ y: -100 }}
      animate={{ y: 0 }}
      className={\`fixed top-0 left-0 right-0 z-50 transition-all duration-500 \${
        isScrolled ? 'bg-black/80 backdrop-blur-xl shadow-lg' : 'bg-transparent'
      }\`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">
          {/* Logo */}
          <motion.a
            href="#"
            className="text-2xl font-bold bg-gradient-to-r from-purple-400 to-pink-500 bg-clip-text text-transparent"
            whileHover={{ scale: 1.05 }}
          >
            브랜드
          </motion.a>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center gap-8">
            {navLinks.map((link) => (
              <motion.a
                key={link.name}
                href={link.href}
                className="text-white/70 hover:text-white transition-colors font-medium"
                whileHover={{ y: -2 }}
              >
                {link.name}
              </motion.a>
            ))}
            <motion.button
              className="px-6 py-2.5 bg-gradient-to-r from-purple-600 to-pink-600 rounded-full text-white font-semibold"
              whileHover={{ scale: 1.05, boxShadow: '0 10px 40px rgba(139, 92, 246, 0.4)' }}
              whileTap={{ scale: 0.98 }}
            >
              시작하기
            </motion.button>
          </div>

          {/* Mobile Menu Button */}
          <motion.button
            className="md:hidden p-2"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            whileTap={{ scale: 0.95 }}
          >
            <div className="w-6 h-5 flex flex-col justify-between">
              <motion.span
                animate={{ rotate: isMobileMenuOpen ? 45 : 0, y: isMobileMenuOpen ? 8 : 0 }}
                className="w-full h-0.5 bg-white block"
              />
              <motion.span
                animate={{ opacity: isMobileMenuOpen ? 0 : 1 }}
                className="w-full h-0.5 bg-white block"
              />
              <motion.span
                animate={{ rotate: isMobileMenuOpen ? -45 : 0, y: isMobileMenuOpen ? -8 : 0 }}
                className="w-full h-0.5 bg-white block"
              />
            </div>
          </motion.button>
        </div>
      </div>

      {/* Mobile Menu */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden bg-black/95 backdrop-blur-xl"
          >
            <div className="px-4 py-6 space-y-4">
              {navLinks.map((link, i) => (
                <motion.a
                  key={link.name}
                  href={link.href}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.1 }}
                  className="block text-white/80 hover:text-white py-2 font-medium"
                  onClick={() => setIsMobileMenuOpen(false)}
                >
                  {link.name}
                </motion.a>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.nav>
  );
}

export default Navbar;`,

  // Premium Hero Section
  hero: `import { motion } from 'framer-motion';

function Hero() {
  return (
    <section className="relative min-h-screen flex items-center justify-center overflow-hidden bg-gradient-to-br from-slate-950 via-purple-950/30 to-slate-950">
      {/* Floating Orbs */}
      <motion.div
        className="absolute top-20 left-10 w-72 h-72 bg-purple-500/30 rounded-full blur-3xl"
        animate={{ y: [0, -30, 0], scale: [1, 1.1, 1] }}
        transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        className="absolute bottom-20 right-10 w-96 h-96 bg-pink-500/20 rounded-full blur-3xl"
        animate={{ y: [0, 30, 0], scale: [1, 0.9, 1] }}
        transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-blue-500/10 rounded-full blur-3xl"
        animate={{ rotate: [0, 360] }}
        transition={{ duration: 60, repeat: Infinity, ease: 'linear' }}
      />

      {/* Grid Pattern */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff08_1px,transparent_1px),linear-gradient(to_bottom,#ffffff08_1px,transparent_1px)] bg-[size:4rem_4rem]" />

      {/* Content */}
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <motion.div
          initial={{ opacity: 0, y: 40, filter: 'blur(10px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          transition={{ duration: 0.8 }}
        >
          <span className="inline-flex items-center px-4 py-2 rounded-full bg-purple-500/20 text-purple-300 text-sm font-medium border border-purple-500/30 mb-6">
            ✨ 새로운 시작
          </span>
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 60, filter: 'blur(10px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          transition={{ duration: 0.8, delay: 0.2 }}
          className="text-4xl md:text-6xl lg:text-7xl font-bold mb-6 leading-tight"
        >
          <span className="text-white">미래를 </span>
          <span className="bg-gradient-to-r from-purple-400 via-pink-500 to-red-500 bg-clip-text text-transparent">
            디자인
          </span>
          <span className="text-white">하다</span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.4 }}
          className="text-lg md:text-xl text-white/60 max-w-2xl mx-auto mb-10 leading-relaxed"
        >
          혁신적인 기술과 창의적인 디자인으로 당신의 비전을 현실로 만들어 드립니다.
          지금 바로 시작하세요.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.6 }}
          className="flex flex-col sm:flex-row gap-4 justify-center"
        >
          <motion.button
            className="px-8 py-4 bg-gradient-to-r from-purple-600 to-pink-600 rounded-full text-white font-semibold text-lg shadow-lg shadow-purple-500/30"
            whileHover={{ scale: 1.05, boxShadow: '0 20px 40px rgba(139, 92, 246, 0.4)' }}
            whileTap={{ scale: 0.98 }}
          >
            무료로 시작하기
          </motion.button>
          <motion.button
            className="px-8 py-4 bg-white/10 backdrop-blur-sm border border-white/20 rounded-full text-white font-semibold text-lg"
            whileHover={{ scale: 1.05, backgroundColor: 'rgba(255,255,255,0.15)' }}
            whileTap={{ scale: 0.98 }}
          >
            더 알아보기
          </motion.button>
        </motion.div>

        {/* Scroll Indicator */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1 }}
          className="absolute bottom-10 left-1/2 -translate-x-1/2"
        >
          <motion.div
            animate={{ y: [0, 10, 0] }}
            transition={{ duration: 2, repeat: Infinity }}
            className="w-6 h-10 border-2 border-white/30 rounded-full flex justify-center pt-2"
          >
            <motion.div className="w-1.5 h-3 bg-white/50 rounded-full" />
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}

export default Hero;`,

  // Premium Features Section
  features: `import { motion } from 'framer-motion';

const features = [
  {
    icon: '🚀',
    title: '빠른 속도',
    description: '최신 기술로 빠르고 효율적인 서비스를 제공합니다.',
  },
  {
    icon: '🔒',
    title: '보안',
    description: '최고 수준의 보안으로 안전하게 보호합니다.',
  },
  {
    icon: '💡',
    title: '혁신',
    description: '끊임없는 혁신으로 최상의 솔루션을 제공합니다.',
  },
  {
    icon: '🎯',
    title: '정확성',
    description: '정확하고 신뢰할 수 있는 결과를 보장합니다.',
  },
  {
    icon: '🌐',
    title: '글로벌',
    description: '전 세계 어디서나 접근 가능한 서비스입니다.',
  },
  {
    icon: '💬',
    title: '지원',
    description: '24시간 전문 고객 지원을 제공합니다.',
  },
];

const containerVariants = {
  hidden: {},
  visible: {
    transition: { staggerChildren: 0.1 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 30 },
  visible: { opacity: 1, y: 0 },
};

function Features() {
  return (
    <section className="py-20 md:py-32 bg-gradient-to-b from-slate-950 to-slate-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-16"
        >
          <span className="text-purple-400 font-semibold text-sm uppercase tracking-wider">Features</span>
          <h2 className="text-3xl md:text-5xl font-bold text-white mt-4 mb-6">
            왜 우리를 <span className="bg-gradient-to-r from-purple-400 to-pink-500 bg-clip-text text-transparent">선택</span>할까요?
          </h2>
          <p className="text-white/60 text-lg max-w-2xl mx-auto">
            최고의 기술과 서비스로 당신의 성공을 도와드립니다.
          </p>
        </motion.div>

        {/* Features Grid */}
        <motion.div
          variants={containerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8"
        >
          {features.map((feature, index) => (
            <motion.div
              key={index}
              variants={itemVariants}
              whileHover={{ y: -8, scale: 1.02 }}
              className="group relative bg-white/5 backdrop-blur-sm rounded-2xl p-8 border border-white/10 hover:border-purple-500/50 transition-all duration-500"
            >
              {/* Hover Glow */}
              <div className="absolute inset-0 bg-gradient-to-br from-purple-500/10 to-pink-500/10 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity" />

              <motion.div
                className="relative z-10"
                whileHover={{ scale: 1.1 }}
                transition={{ type: 'spring', stiffness: 400 }}
              >
                <span className="text-5xl mb-6 block">{feature.icon}</span>
              </motion.div>
              <h3 className="relative z-10 text-xl font-semibold text-white mb-3">{feature.title}</h3>
              <p className="relative z-10 text-white/60">{feature.description}</p>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}

export default Features;`,

  // Premium Footer
  footer: `import { motion } from 'framer-motion';

const footerLinks = {
  product: [
    { name: '기능', href: '#features' },
    { name: '가격', href: '#pricing' },
    { name: '사례', href: '#cases' },
  ],
  company: [
    { name: '소개', href: '#about' },
    { name: '블로그', href: '#blog' },
    { name: '채용', href: '#careers' },
  ],
  support: [
    { name: '문의', href: '#contact' },
    { name: 'FAQ', href: '#faq' },
    { name: '가이드', href: '#guide' },
  ],
  legal: [
    { name: '이용약관', href: '#terms' },
    { name: '개인정보', href: '#privacy' },
    { name: '쿠키정책', href: '#cookies' },
  ],
};

const socialLinks = [
  { name: 'Twitter', icon: '𝕏', href: '#' },
  { name: 'GitHub', icon: '⬡', href: '#' },
  { name: 'Discord', icon: '◎', href: '#' },
];

function Footer() {
  return (
    <footer className="bg-slate-950 border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-8 mb-12">
          {/* Brand */}
          <div className="col-span-2 md:col-span-1">
            <motion.a
              href="#"
              className="text-2xl font-bold bg-gradient-to-r from-purple-400 to-pink-500 bg-clip-text text-transparent"
              whileHover={{ scale: 1.05 }}
            >
              브랜드
            </motion.a>
            <p className="text-white/50 mt-4 text-sm">
              혁신적인 솔루션으로<br />미래를 디자인합니다.
            </p>
          </div>

          {/* Links */}
          {Object.entries(footerLinks).map(([category, links]) => (
            <div key={category}>
              <h4 className="text-white font-semibold mb-4 capitalize">{category}</h4>
              <ul className="space-y-3">
                {links.map((link) => (
                  <li key={link.name}>
                    <motion.a
                      href={link.href}
                      className="text-white/50 hover:text-white text-sm transition-colors"
                      whileHover={{ x: 2 }}
                    >
                      {link.name}
                    </motion.a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Divider */}
        <div className="h-px bg-gradient-to-r from-transparent via-white/20 to-transparent mb-8" />

        {/* Bottom */}
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-white/40 text-sm">
            © 2024 브랜드. All rights reserved.
          </p>
          <div className="flex gap-4">
            {socialLinks.map((social) => (
              <motion.a
                key={social.name}
                href={social.href}
                className="w-10 h-10 bg-white/5 rounded-full flex items-center justify-center text-white/50 hover:text-white hover:bg-white/10 transition-colors"
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.95 }}
              >
                {social.icon}
              </motion.a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}

export default Footer;`,
};

// ============================================================================
// HELPER FUNCTION: Get enhanced prompt based on website type
// ============================================================================

export function getEnhancedPromptForWebsiteType(intent: string): string {
  const lowerIntent = intent.toLowerCase();

  // Check for specific website types
  if (lowerIntent.includes('쇼핑몰') || lowerIntent.includes('e-commerce') || lowerIntent.includes('shopping')) {
    return WEBSITE_TYPE_PROMPTS.ecommerce;
  }
  if (lowerIntent.includes('부동산') || lowerIntent.includes('아파트') || lowerIntent.includes('분양') || lowerIntent.includes('real estate')) {
    return WEBSITE_TYPE_PROMPTS.realEstate;
  }
  if (lowerIntent.includes('레스토랑') || lowerIntent.includes('식당') || lowerIntent.includes('카페') || lowerIntent.includes('restaurant')) {
    return WEBSITE_TYPE_PROMPTS.restaurant;
  }
  if (lowerIntent.includes('포트폴리오') || lowerIntent.includes('portfolio') || lowerIntent.includes('에이전시')) {
    return WEBSITE_TYPE_PROMPTS.portfolio;
  }
  if (lowerIntent.includes('saas') || lowerIntent.includes('테크') || lowerIntent.includes('스타트업') || lowerIntent.includes('tech')) {
    return WEBSITE_TYPE_PROMPTS.saas;
  }
  if (lowerIntent.includes('병원') || lowerIntent.includes('의원') || lowerIntent.includes('clinic') || lowerIntent.includes('medical')) {
    return WEBSITE_TYPE_PROMPTS.medical;
  }

  // Default: return empty (use standard prompt)
  return '';
}

// ============================================================================
// ONE-SHOT LANDING PAGE GENERATOR
// ============================================================================

/**
 * Generates a COMPLETE premium landing page in one shot.
 * No AI required - uses pre-built templates.
 * Call this for "랜딩 페이지 만들어줘" type requests.
 */
export function generateOneShotLandingPage(brandName: string = 'InnovatePro'): {
  files: Array<{ path: string; content: string }>;
  plan: { goal: string; reasoning: string; steps: Array<{ description: string; tool: string; args: Record<string, string> }> };
} {
  // Complete App.jsx with ALL sections embedded
  const appJsx = `import { motion, AnimatePresence } from 'framer-motion';
import { useState, useEffect } from 'react';

// ============================================================================
// NAVBAR COMPONENT
// ============================================================================
const navLinks = [
  { name: 'Features', href: '#features' },
  { name: 'Pricing', href: '#pricing' },
  { name: 'Testimonials', href: '#testimonials' },
  { name: 'FAQ', href: '#faq' },
];

function Navbar() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <motion.nav
      initial={{ y: -100 }}
      animate={{ y: 0 }}
      className={\`fixed top-0 left-0 right-0 z-50 transition-all duration-300 \${
        isScrolled ? 'bg-slate-900/80 backdrop-blur-xl border-b border-white/10' : 'bg-transparent'
      }\`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 md:h-20">
          <motion.a href="#hero" className="text-2xl font-bold bg-gradient-to-r from-purple-400 to-pink-500 bg-clip-text text-transparent" whileHover={{ scale: 1.05 }}>
            ${brandName}
          </motion.a>
          <div className="hidden md:flex items-center gap-8">
            {navLinks.map((link) => (
              <motion.a key={link.name} href={link.href} className="text-white/70 hover:text-white transition-colors" whileHover={{ y: -2 }}>
                {link.name}
              </motion.a>
            ))}
            <motion.a href="#cta" className="px-5 py-2.5 bg-gradient-to-r from-purple-600 to-pink-600 rounded-full text-white font-medium" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
              Get Started
            </motion.a>
          </div>
          <button onClick={() => setIsMenuOpen(!isMenuOpen)} className="md:hidden text-white p-2">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              {isMenuOpen ? <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /> : <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />}
            </svg>
          </button>
        </div>
      </div>
      <AnimatePresence>
        {isMenuOpen && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="md:hidden bg-slate-900/95 backdrop-blur-xl border-b border-white/10">
            <div className="px-4 py-4 space-y-3">
              {navLinks.map((link) => (
                <a key={link.name} href={link.href} className="block text-white/70 hover:text-white py-2" onClick={() => setIsMenuOpen(false)}>{link.name}</a>
              ))}
              <a href="#cta" className="block px-5 py-2.5 bg-gradient-to-r from-purple-600 to-pink-600 rounded-full text-white font-medium text-center">Get Started</a>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.nav>
  );
}

// ============================================================================
// HERO COMPONENT
// ============================================================================
function Hero() {
  return (
    <section id="hero" className="relative min-h-screen flex items-center justify-center overflow-hidden bg-gradient-to-br from-slate-950 via-purple-950/30 to-slate-950">
      <motion.div className="absolute top-20 left-10 w-72 h-72 bg-purple-500/30 rounded-full blur-3xl" animate={{ y: [0, -30, 0], scale: [1, 1.1, 1] }} transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }} />
      <motion.div className="absolute bottom-20 right-10 w-96 h-96 bg-pink-500/20 rounded-full blur-3xl" animate={{ y: [0, 30, 0], scale: [1, 0.9, 1] }} transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }} />
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff08_1px,transparent_1px),linear-gradient(to_bottom,#ffffff08_1px,transparent_1px)] bg-[size:4rem_4rem]" />
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <motion.div initial={{ opacity: 0, y: 40, filter: 'blur(10px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} transition={{ duration: 0.8 }}>
          <span className="inline-flex items-center px-4 py-2 rounded-full bg-purple-500/20 text-purple-300 text-sm font-medium border border-purple-500/30 mb-6">✨ Welcome to the future</span>
        </motion.div>
        <motion.h1 initial={{ opacity: 0, y: 60, filter: 'blur(10px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} transition={{ duration: 0.8, delay: 0.2 }} className="text-4xl md:text-6xl lg:text-7xl font-bold mb-6 leading-tight">
          <span className="text-white">Build </span>
          <span className="bg-gradient-to-r from-purple-400 via-pink-500 to-red-500 bg-clip-text text-transparent">Amazing</span>
          <span className="text-white"> Products</span>
        </motion.h1>
        <motion.p initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.4 }} className="text-lg md:text-xl text-white/60 max-w-2xl mx-auto mb-10 leading-relaxed">
          Transform your ideas into reality with our powerful platform. Start building today and see the difference.
        </motion.p>
        <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.6 }} className="flex flex-col sm:flex-row gap-4 justify-center">
          <motion.button className="px-8 py-4 bg-gradient-to-r from-purple-600 to-pink-600 rounded-full text-white font-semibold text-lg shadow-lg shadow-purple-500/30" whileHover={{ scale: 1.05, boxShadow: '0 20px 40px rgba(139, 92, 246, 0.4)' }} whileTap={{ scale: 0.98 }}>
            Start Free Trial
          </motion.button>
          <motion.button className="px-8 py-4 bg-white/10 backdrop-blur-sm border border-white/20 rounded-full text-white font-semibold text-lg" whileHover={{ scale: 1.05, backgroundColor: 'rgba(255,255,255,0.15)' }} whileTap={{ scale: 0.98 }}>
            Watch Demo
          </motion.button>
        </motion.div>
      </div>
    </section>
  );
}

// ============================================================================
// FEATURES COMPONENT
// ============================================================================
const features = [
  { icon: '🚀', title: 'Lightning Fast', description: 'Optimized performance for the best user experience.' },
  { icon: '🔒', title: 'Secure', description: 'Enterprise-grade security to protect your data.' },
  { icon: '💡', title: 'Innovative', description: 'Cutting-edge technology at your fingertips.' },
  { icon: '🎯', title: 'Precise', description: 'Accurate results you can rely on.' },
  { icon: '🌐', title: 'Global', description: 'Available worldwide, anytime, anywhere.' },
  { icon: '💬', title: '24/7 Support', description: 'Expert help whenever you need it.' },
];

function Features() {
  return (
    <section id="features" className="py-20 md:py-32 bg-gradient-to-b from-slate-950 to-slate-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div initial={{ opacity: 0, y: 40 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-center mb-16">
          <span className="text-purple-400 font-semibold text-sm uppercase tracking-wider">Features</span>
          <h2 className="text-3xl md:text-5xl font-bold text-white mt-4 mb-6">
            Why Choose <span className="bg-gradient-to-r from-purple-400 to-pink-500 bg-clip-text text-transparent">Us</span>?
          </h2>
          <p className="text-white/60 text-lg max-w-2xl mx-auto">Everything you need to succeed in one powerful platform.</p>
        </motion.div>
        <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={{ visible: { transition: { staggerChildren: 0.1 } } }} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {features.map((feature, index) => (
            <motion.div key={index} variants={{ hidden: { opacity: 0, y: 30 }, visible: { opacity: 1, y: 0 } }} whileHover={{ y: -8, scale: 1.02 }} className="group relative bg-white/5 backdrop-blur-sm rounded-2xl p-8 border border-white/10 hover:border-purple-500/50 transition-all duration-500">
              <div className="absolute inset-0 bg-gradient-to-br from-purple-500/10 to-pink-500/10 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity" />
              <motion.span className="relative z-10 text-5xl mb-6 block" whileHover={{ scale: 1.1 }} transition={{ type: 'spring', stiffness: 400 }}>{feature.icon}</motion.span>
              <h3 className="relative z-10 text-xl font-semibold text-white mb-3">{feature.title}</h3>
              <p className="relative z-10 text-white/60">{feature.description}</p>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}

// ============================================================================
// PRICING COMPONENT
// ============================================================================
const pricingPlans = [
  { name: 'Starter', price: '$9', period: '/month', features: ['5 Projects', '10GB Storage', 'Basic Support', 'Analytics'], popular: false },
  { name: 'Pro', price: '$29', period: '/month', features: ['Unlimited Projects', '100GB Storage', 'Priority Support', 'Advanced Analytics', 'API Access'], popular: true },
  { name: 'Enterprise', price: '$99', period: '/month', features: ['Everything in Pro', 'Unlimited Storage', 'Dedicated Support', 'Custom Integrations', 'SLA Guarantee'], popular: false },
];

function Pricing() {
  return (
    <section id="pricing" className="py-20 md:py-32 bg-slate-950">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div initial={{ opacity: 0, y: 40 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-center mb-16">
          <span className="text-purple-400 font-semibold text-sm uppercase tracking-wider">Pricing</span>
          <h2 className="text-3xl md:text-5xl font-bold text-white mt-4 mb-6">Simple, Transparent <span className="bg-gradient-to-r from-purple-400 to-pink-500 bg-clip-text text-transparent">Pricing</span></h2>
        </motion.div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {pricingPlans.map((plan, index) => (
            <motion.div key={index} initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: index * 0.1 }} whileHover={{ y: -8 }} className={\`relative bg-white/5 backdrop-blur-sm rounded-2xl p-8 border \${plan.popular ? 'border-purple-500' : 'border-white/10'}\`}>
              {plan.popular && <div className="absolute -top-4 left-1/2 -translate-x-1/2 px-4 py-1 bg-gradient-to-r from-purple-600 to-pink-600 rounded-full text-white text-sm font-medium">Most Popular</div>}
              <h3 className="text-xl font-semibold text-white mb-2">{plan.name}</h3>
              <div className="mb-6"><span className="text-4xl font-bold text-white">{plan.price}</span><span className="text-white/50">{plan.period}</span></div>
              <ul className="space-y-3 mb-8">
                {plan.features.map((feature, i) => (<li key={i} className="flex items-center text-white/70"><svg className="w-5 h-5 text-purple-400 mr-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>{feature}</li>))}
              </ul>
              <motion.button className={\`w-full py-3 rounded-full font-medium \${plan.popular ? 'bg-gradient-to-r from-purple-600 to-pink-600 text-white' : 'bg-white/10 text-white border border-white/20'}\`} whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>Get Started</motion.button>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ============================================================================
// TESTIMONIALS COMPONENT
// ============================================================================
const testimonials = [
  { name: 'Sarah Johnson', role: 'CEO, TechCorp', content: 'This platform transformed how we work. Incredible results!', avatar: '👩‍💼' },
  { name: 'Michael Chen', role: 'CTO, StartupX', content: 'The best investment we made this year. Highly recommended.', avatar: '👨‍💻' },
  { name: 'Emily Davis', role: 'Designer, Creative Co', content: 'Intuitive, powerful, and beautifully designed. Love it!', avatar: '👩‍🎨' },
];

function Testimonials() {
  return (
    <section id="testimonials" className="py-20 md:py-32 bg-gradient-to-b from-slate-900 to-slate-950">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div initial={{ opacity: 0, y: 40 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-center mb-16">
          <span className="text-purple-400 font-semibold text-sm uppercase tracking-wider">Testimonials</span>
          <h2 className="text-3xl md:text-5xl font-bold text-white mt-4 mb-6">Loved by <span className="bg-gradient-to-r from-purple-400 to-pink-500 bg-clip-text text-transparent">Thousands</span></h2>
        </motion.div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {testimonials.map((t, index) => (
            <motion.div key={index} initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: index * 0.1 }} whileHover={{ y: -4 }} className="bg-white/5 backdrop-blur-sm rounded-2xl p-8 border border-white/10">
              <p className="text-white/70 mb-6 italic">"{t.content}"</p>
              <div className="flex items-center gap-4">
                <span className="text-4xl">{t.avatar}</span>
                <div><div className="text-white font-semibold">{t.name}</div><div className="text-white/50 text-sm">{t.role}</div></div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ============================================================================
// CTA COMPONENT
// ============================================================================
function CTA() {
  return (
    <section id="cta" className="py-20 md:py-32 bg-slate-950">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <motion.div initial={{ opacity: 0, y: 40 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="bg-gradient-to-r from-purple-900/50 to-pink-900/50 rounded-3xl p-12 border border-purple-500/20">
          <h2 className="text-3xl md:text-5xl font-bold text-white mb-6">Ready to Get <span className="bg-gradient-to-r from-purple-400 to-pink-500 bg-clip-text text-transparent">Started</span>?</h2>
          <p className="text-white/60 text-lg mb-8 max-w-2xl mx-auto">Join thousands of happy customers and transform your business today.</p>
          <motion.button className="px-8 py-4 bg-gradient-to-r from-purple-600 to-pink-600 rounded-full text-white font-semibold text-lg shadow-lg shadow-purple-500/30" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.98 }}>
            Start Your Free Trial
          </motion.button>
        </motion.div>
      </div>
    </section>
  );
}

// ============================================================================
// FOOTER COMPONENT
// ============================================================================
function Footer() {
  return (
    <footer className="bg-slate-950 border-t border-white/10 py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="text-2xl font-bold bg-gradient-to-r from-purple-400 to-pink-500 bg-clip-text text-transparent">${brandName}</div>
          <div className="flex gap-6">
            {['Privacy', 'Terms', 'Contact'].map((link) => (
              <a key={link} href="#" className="text-white/50 hover:text-white transition-colors text-sm">{link}</a>
            ))}
          </div>
          <p className="text-white/40 text-sm">© 2024 ${brandName}. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}

// ============================================================================
// MAIN APP COMPONENT
// ============================================================================
function App() {
  return (
    <div className="min-h-screen bg-slate-950">
      <Navbar />
      <Hero />
      <Features />
      <Pricing />
      <Testimonials />
      <CTA />
      <Footer />
    </div>
  );
}

export default App;
`;

  // Tailwind config
  const tailwindConfig = `/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
`;

  // PostCSS config
  const postcssConfig = `export default {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
};
`;

  // Main CSS
  const indexCss = `@tailwind base;
@tailwind components;
@tailwind utilities;

@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');

html {
  scroll-behavior: smooth;
}

body {
  font-family: 'Inter', system-ui, sans-serif;
  -webkit-font-smoothing: antialiased;
}
`;

  // Main entry
  const mainJsx = `import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
`;

  // Vite config with server.host required for WebContainer
  const viteConfigJs = `import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
  },
})
`;

  const files = [
    { path: 'vite.config.js', content: viteConfigJs },
    { path: 'tailwind.config.js', content: tailwindConfig },
    { path: 'postcss.config.js', content: postcssConfig },
    { path: 'src/index.css', content: indexCss },
    { path: 'src/main.jsx', content: mainJsx },
    { path: 'src/App.jsx', content: appJsx },
  ];

  const plan = {
    goal: `Create a complete Webflow/Framer-quality landing page for ${brandName}`,
    reasoning: 'Using pre-built premium templates with all sections: Navbar, Hero, Features, Pricing, Testimonials, CTA, Footer. Framer Motion animations included.',
    steps: files.map(f => ({
      description: `Write ${f.path}`,
      tool: 'write_file',
      args: { path: f.path, content: f.content },
    })),
  };

  return { files, plan };
}

/**
 * Check if intent is a landing page request
 */
export function isLandingPageRequest(intent: string): boolean {
  const patterns = [
    /랜딩\s*페이지/i,
    /landing\s*page/i,
    /홈페이지/i,
    /메인\s*페이지/i,
    /사이트\s*만들/i,
    /웹사이트/i,
    /페이지\s*만들/i,
    /웹\s*페이지/i,
    /homepage/i,
    /website/i,
    /full\s*page/i,
    /create\s*a?\s*page/i,
    /make\s*a?\s*page/i,
    /build\s*a?\s*page/i,
    /만들어\s*줘/i,  // "~만들어줘" general pattern when combined with page-like context
    /다크\s*테마/i,  // dark theme requests are almost always full pages
    /프리미엄/i,     // premium requests are full pages
  ];
  // Check if any pattern matches
  if (patterns.some(p => p.test(intent))) return true;
  // Also check for compound patterns: [theme/style] + [page-like word]
  const hasPageWord = /페이지|사이트|홈|page|site|home/i.test(intent);
  const hasCreateWord = /만들|생성|제작|create|make|build|generate/i.test(intent);
  return hasPageWord && hasCreateWord;
}

/**
 * Extract brand name from intent
 */
export function extractBrandName(intent: string): string {
  // Try to extract quoted name
  const quotedMatch = intent.match(/['""]([^'""]+)['""]/) || intent.match(/["']([^"']+)["']/);
  if (quotedMatch) return quotedMatch[1];

  // Try Korean patterns
  const koreanMatch = intent.match(/(.+?)\s*(?:랜딩|홈페이지|사이트|웹사이트)/);
  if (koreanMatch && koreanMatch[1].length < 20) return koreanMatch[1].trim();

  // Default
  return 'InnovatePro';
}

// ============================================================================
// DYNAMIC LANDING PAGE GENERATOR (AI-Powered)
// ============================================================================

/**
 * Landing page intent with parsed user requirements
 */
export interface LandingPageIntent {
  brandName: string;
  industry: 'hospital' | 'ecommerce' | 'startup' | 'saas' | 'restaurant' | 'education' | 'fitness' | 'realestate' | 'custom';
  targetAudience: string;
  primaryGoal: 'lead-gen' | 'sales' | 'awareness' | 'signup' | 'booking';
  stylePreference: 'modern' | 'minimalist' | 'bold' | 'elegant' | 'playful';
  colorScheme: string[];
  keyFeatures: string[];
  language: 'ko' | 'en';
}

/**
 * Industry-specific content templates
 */
export const INDUSTRY_CONTENT_TEMPLATES: Record<string, {
  heroTitle: string;
  heroSubtitle: string;
  navLinks: Array<{ name: string; href: string }>;
  features: Array<{ icon: string; title: string; description: string }>;
  ctaText: string;
  colorScheme: string[];
}> = {
  hospital: {
    heroTitle: '건강한 삶의 시작',
    heroSubtitle: '최신 의료 기술과 따뜻한 돌봄으로 환자분들의 건강을 지킵니다',
    navLinks: [
      { name: '진료과목', href: '#departments' },
      { name: '의료진', href: '#doctors' },
      { name: '시설안내', href: '#facilities' },
      { name: '예약', href: '#booking' },
    ],
    features: [
      { icon: '🏥', title: '최신 의료 시설', description: '첨단 의료 장비와 쾌적한 진료 환경' },
      { icon: '👨‍⚕️', title: '전문 의료진', description: '각 분야 최고의 전문의가 직접 진료' },
      { icon: '🕐', title: '24시간 응급실', description: '언제든 긴급 상황에 신속히 대응' },
      { icon: '💊', title: '종합 건강검진', description: '체계적인 건강관리 프로그램' },
      { icon: '🚑', title: '편리한 접근성', description: '주차장 완비, 대중교통 연계' },
      { icon: '💝', title: '환자 중심 서비스', description: '따뜻한 마음으로 정성껏 케어' },
    ],
    ctaText: '진료 예약하기',
    colorScheme: ['from-blue-600', 'to-cyan-500'],
  },
  ecommerce: {
    heroTitle: '특별한 쇼핑 경험',
    heroSubtitle: '프리미엄 제품을 합리적인 가격에, 빠르고 안전한 배송까지',
    navLinks: [
      { name: '신상품', href: '#new' },
      { name: '베스트', href: '#best' },
      { name: '특가', href: '#sale' },
      { name: '고객센터', href: '#support' },
    ],
    features: [
      { icon: '🛍️', title: '프리미엄 상품', description: '엄선된 고품질 제품만 취급' },
      { icon: '🚚', title: '빠른 배송', description: '주문 후 24시간 내 출고' },
      { icon: '💳', title: '안전한 결제', description: '다양한 결제 수단 지원' },
      { icon: '🔄', title: '무료 교환/반품', description: '30일 내 무료 반품 보장' },
      { icon: '⭐', title: '리뷰 적립', description: '리뷰 작성 시 포인트 적립' },
      { icon: '🎁', title: '회원 혜택', description: '가입 즉시 10% 할인 쿠폰' },
    ],
    ctaText: '지금 쇼핑하기',
    colorScheme: ['from-orange-500', 'to-pink-500'],
  },
  startup: {
    heroTitle: '혁신을 현실로',
    heroSubtitle: '차세대 기술로 비즈니스의 새로운 가능성을 열어갑니다',
    navLinks: [
      { name: '제품', href: '#product' },
      { name: '기술', href: '#tech' },
      { name: '팀', href: '#team' },
      { name: '투자', href: '#invest' },
    ],
    features: [
      { icon: '🚀', title: 'AI 기반 솔루션', description: '최신 인공지능 기술 적용' },
      { icon: '⚡', title: '10배 빠른 성능', description: '기존 대비 획기적인 속도 향상' },
      { icon: '🔒', title: '엔터프라이즈 보안', description: 'SOC2, ISO27001 인증' },
      { icon: '🌐', title: '글로벌 확장', description: '전 세계 어디서나 사용 가능' },
      { icon: '📊', title: '실시간 분석', description: '데이터 기반 의사결정 지원' },
      { icon: '🤝', title: '24/7 지원', description: '전담 고객 성공팀 운영' },
    ],
    ctaText: '무료 체험 시작',
    colorScheme: ['from-purple-600', 'to-pink-600'],
  },
  saas: {
    heroTitle: '업무 효율의 새로운 기준',
    heroSubtitle: '복잡한 업무를 단순하게, 팀 협업을 더 스마트하게',
    navLinks: [
      { name: '기능', href: '#features' },
      { name: '요금제', href: '#pricing' },
      { name: '고객사례', href: '#cases' },
      { name: '문서', href: '#docs' },
    ],
    features: [
      { icon: '📱', title: '크로스 플랫폼', description: '웹, 앱, 데스크톱 모두 지원' },
      { icon: '🔗', title: '통합 연동', description: 'Slack, Notion 등 100+ 앱 연동' },
      { icon: '📈', title: '자동 리포트', description: '주간/월간 자동 보고서 생성' },
      { icon: '👥', title: '무제한 멤버', description: '팀 규모 제한 없음' },
      { icon: '🔐', title: 'SSO 지원', description: '기업 SSO 로그인 지원' },
      { icon: '💡', title: 'API 제공', description: '개발자 친화적 API' },
    ],
    ctaText: '14일 무료 체험',
    colorScheme: ['from-indigo-600', 'to-violet-600'],
  },
  restaurant: {
    heroTitle: '미식의 새로운 발견',
    heroSubtitle: '신선한 재료와 셰프의 정성이 만나 특별한 요리가 됩니다',
    navLinks: [
      { name: '메뉴', href: '#menu' },
      { name: '셰프', href: '#chef' },
      { name: '공간', href: '#space' },
      { name: '예약', href: '#reservation' },
    ],
    features: [
      { icon: '🍽️', title: '시그니처 코스', description: '셰프 추천 특별 코스 요리' },
      { icon: '🥬', title: '신선한 재료', description: '매일 아침 직송되는 식재료' },
      { icon: '🍷', title: '와인 페어링', description: '소믈리에 추천 와인 셀렉션' },
      { icon: '🎂', title: '프라이빗 룸', description: '특별한 날을 위한 단독 공간' },
      { icon: '🚗', title: '발렛 파킹', description: '무료 주차 대행 서비스' },
      { icon: '🎁', title: '기프트 카드', description: '소중한 분께 미식 선물' },
    ],
    ctaText: '예약하기',
    colorScheme: ['from-amber-500', 'to-red-500'],
  },
  education: {
    heroTitle: '배움의 새로운 시작',
    heroSubtitle: '전문 강사진과 체계적인 커리큘럼으로 성장을 이끕니다',
    navLinks: [
      { name: '과정', href: '#courses' },
      { name: '강사진', href: '#instructors' },
      { name: '후기', href: '#reviews' },
      { name: '상담', href: '#consult' },
    ],
    features: [
      { icon: '📚', title: '체계적 커리큘럼', description: '단계별 맞춤 학습 프로그램' },
      { icon: '👨‍🏫', title: '전문 강사진', description: '현업 전문가 직강' },
      { icon: '💻', title: '온라인 강의', description: '언제 어디서나 수강 가능' },
      { icon: '📝', title: '1:1 피드백', description: '개인별 맞춤 학습 관리' },
      { icon: '🎓', title: '수료증 발급', description: '공인 수료증 제공' },
      { icon: '🤝', title: '취업 연계', description: '파트너사 취업 지원' },
    ],
    ctaText: '무료 상담 신청',
    colorScheme: ['from-emerald-500', 'to-teal-500'],
  },
  fitness: {
    heroTitle: '건강한 변화의 시작',
    heroSubtitle: '전문 트레이너와 함께 목표를 향한 여정을 시작하세요',
    navLinks: [
      { name: '프로그램', href: '#programs' },
      { name: '트레이너', href: '#trainers' },
      { name: '시설', href: '#facilities' },
      { name: '등록', href: '#join' },
    ],
    features: [
      { icon: '💪', title: '1:1 PT', description: '개인 맞춤 퍼스널 트레이닝' },
      { icon: '🏋️', title: '최신 장비', description: '프리미엄 피트니스 기구 완비' },
      { icon: '🧘', title: '그룹 수업', description: '요가, 필라테스, 스피닝 등' },
      { icon: '🥗', title: '식단 관리', description: '영양사 맞춤 식단 프로그램' },
      { icon: '📊', title: '체성분 분석', description: '정기적인 바디 체크' },
      { icon: '🚿', title: '편의시설', description: '락커, 샤워실, 사우나 완비' },
    ],
    ctaText: '무료 체험 신청',
    colorScheme: ['from-red-500', 'to-orange-500'],
  },
  realestate: {
    heroTitle: '꿈의 공간을 찾아서',
    heroSubtitle: '최적의 부동산을 찾는 가장 스마트한 방법',
    navLinks: [
      { name: '매물', href: '#listings' },
      { name: '서비스', href: '#services' },
      { name: '후기', href: '#reviews' },
      { name: '상담', href: '#contact' },
    ],
    features: [
      { icon: '🏠', title: '프리미엄 매물', description: '엄선된 우수 매물만 소개' },
      { icon: '🔍', title: 'AI 매물 추천', description: '조건에 맞는 맞춤 추천' },
      { icon: '📋', title: '법률 자문', description: '계약 시 법률 검토 제공' },
      { icon: '🚗', title: '현장 방문', description: '원하는 시간에 동행 투어' },
      { icon: '💰', title: '대출 상담', description: '금융 전문가 연계 서비스' },
      { icon: '🔑', title: '입주 지원', description: '이사부터 인테리어까지' },
    ],
    ctaText: '매물 상담받기',
    colorScheme: ['from-slate-600', 'to-zinc-700'],
  },
  custom: {
    heroTitle: 'Build Amazing Products',
    heroSubtitle: 'Transform your ideas into reality with our powerful platform',
    navLinks: [
      { name: 'Features', href: '#features' },
      { name: 'Pricing', href: '#pricing' },
      { name: 'Testimonials', href: '#testimonials' },
      { name: 'FAQ', href: '#faq' },
    ],
    features: [
      { icon: '🚀', title: 'Lightning Fast', description: 'Optimized performance for the best user experience.' },
      { icon: '🔒', title: 'Secure', description: 'Enterprise-grade security to protect your data.' },
      { icon: '💡', title: 'Innovative', description: 'Cutting-edge technology at your fingertips.' },
      { icon: '🎯', title: 'Precise', description: 'Accurate results you can rely on.' },
      { icon: '🌐', title: 'Global', description: 'Available worldwide, anytime, anywhere.' },
      { icon: '💬', title: '24/7 Support', description: 'Expert help whenever you need it.' },
    ],
    ctaText: 'Get Started',
    colorScheme: ['from-purple-600', 'to-pink-600'],
  },
};

/**
 * Parse landing page intent from user request
 * Extracts industry, style, brand name, and requirements
 */
export function parseLandingPageIntent(intent: string): LandingPageIntent {
  const lowerIntent = intent.toLowerCase();

  // Detect industry
  let industry: LandingPageIntent['industry'] = 'custom';
  const industryPatterns: Array<[RegExp, LandingPageIntent['industry']]> = [
    [/병원|의원|클리닉|의료|헬스케어|hospital|clinic|medical/i, 'hospital'],
    [/쇼핑몰|이커머스|온라인\s*스토어|mall|shop|ecommerce|store/i, 'ecommerce'],
    [/스타트업|테크|it\s*회사|startup|tech/i, 'startup'],
    [/saas|서비스|플랫폼|b2b|software/i, 'saas'],
    [/레스토랑|식당|카페|맛집|음식점|restaurant|cafe|food/i, 'restaurant'],
    [/교육|학원|강의|academy|education|course|학습/i, 'education'],
    [/피트니스|헬스|gym|fitness|운동|체육관/i, 'fitness'],
    [/부동산|아파트|매물|real\s*estate|property/i, 'realestate'],
  ];

  for (const [pattern, ind] of industryPatterns) {
    if (pattern.test(intent)) {
      industry = ind;
      break;
    }
  }

  // Detect primary goal
  let primaryGoal: LandingPageIntent['primaryGoal'] = 'lead-gen';
  if (/예약|booking|appointment/i.test(intent)) primaryGoal = 'booking';
  else if (/구매|판매|쇼핑|buy|sell|shop/i.test(intent)) primaryGoal = 'sales';
  else if (/가입|회원|signup|register/i.test(intent)) primaryGoal = 'signup';
  else if (/브랜드|인지|awareness|brand/i.test(intent)) primaryGoal = 'awareness';

  // Detect style preference
  let stylePreference: LandingPageIntent['stylePreference'] = 'modern';
  if (/미니멀|심플|minimalist|simple|clean/i.test(intent)) stylePreference = 'minimalist';
  else if (/bold|강렬|임팩트|impact/i.test(intent)) stylePreference = 'bold';
  else if (/우아|럭셔리|elegant|luxury|premium/i.test(intent)) stylePreference = 'elegant';
  else if (/밝은|활기|playful|fun|bright/i.test(intent)) stylePreference = 'playful';

  // Detect language
  const language: LandingPageIntent['language'] = /[가-힣]/.test(intent) ? 'ko' : 'en';

  // Extract brand name
  const brandName = extractBrandName(intent);

  // Get industry-specific color scheme
  const template = INDUSTRY_CONTENT_TEMPLATES[industry] || INDUSTRY_CONTENT_TEMPLATES.custom;

  return {
    brandName,
    industry,
    targetAudience: getTargetAudience(industry),
    primaryGoal,
    stylePreference,
    colorScheme: template.colorScheme,
    keyFeatures: template.features.map(f => f.title),
    language,
  };
}

function getTargetAudience(industry: string): string {
  const audiences: Record<string, string> = {
    hospital: '환자 및 건강 관심자',
    ecommerce: '온라인 쇼핑 고객',
    startup: '투자자 및 얼리어답터',
    saas: '비즈니스 전문가',
    restaurant: '미식가 및 외식 고객',
    education: '학습자 및 자기계발 관심자',
    fitness: '건강 및 운동 관심자',
    realestate: '주택 구매자 및 임차인',
    custom: 'General audience',
  };
  return audiences[industry] || audiences.custom;
}

/**
 * Generate dynamic landing page based on parsed intent
 * Uses AI-friendly templates with customized content
 */
export function generateDynamicLandingPage(parsedIntent: LandingPageIntent): {
  files: Array<{ path: string; content: string }>;
  plan: { goal: string; reasoning: string; steps: Array<{ description: string; tool: string; args: Record<string, string> }> };
} {
  const template = INDUSTRY_CONTENT_TEMPLATES[parsedIntent.industry] || INDUSTRY_CONTENT_TEMPLATES.custom;
  const { brandName, colorScheme, language } = parsedIntent;

  // Build dynamic content based on industry and intent
  const heroTitle = template.heroTitle;
  const heroSubtitle = template.heroSubtitle;
  const navLinks = JSON.stringify(template.navLinks);
  const features = JSON.stringify(template.features);
  const ctaText = template.ctaText;
  const gradientFrom = colorScheme[0];
  const gradientTo = colorScheme[1];

  // Generate dynamic App.jsx with industry-specific content
  const appJsx = generateDynamicAppJsx({
    brandName,
    heroTitle,
    heroSubtitle,
    navLinks: template.navLinks,
    features: template.features,
    ctaText,
    gradientFrom,
    gradientTo,
    language,
    industry: parsedIntent.industry,
  });

  const indexCss = generateDynamicIndexCss(gradientFrom, gradientTo);

  return {
    files: [
      { path: 'src/App.jsx', content: appJsx },
      { path: 'src/index.css', content: indexCss },
    ],
    plan: {
      goal: `Generate ${parsedIntent.industry} landing page for "${brandName}"`,
      reasoning: `Creating a ${parsedIntent.stylePreference} ${parsedIntent.industry} landing page with ${language === 'ko' ? 'Korean' : 'English'} content, optimized for ${parsedIntent.primaryGoal}`,
      steps: [
        {
          description: `Create main App.jsx with ${parsedIntent.industry}-specific content`,
          tool: 'write_file',
          args: { path: 'src/App.jsx', content: appJsx },
        },
        {
          description: 'Create index.css with custom styling',
          tool: 'write_file',
          args: { path: 'src/index.css', content: indexCss },
        },
      ],
    },
  };
}

interface DynamicAppJsxParams {
  brandName: string;
  heroTitle: string;
  heroSubtitle: string;
  navLinks: Array<{ name: string; href: string }>;
  features: Array<{ icon: string; title: string; description: string }>;
  ctaText: string;
  gradientFrom: string;
  gradientTo: string;
  language: 'ko' | 'en';
  industry: string;
}

function generateDynamicAppJsx(params: DynamicAppJsxParams): string {
  const { brandName, heroTitle, heroSubtitle, navLinks, features, ctaText, gradientFrom, gradientTo, language, industry } = params;

  return `import { motion, AnimatePresence } from 'framer-motion';
import { useState, useEffect } from 'react';

import { vibeLogger } from '../logger';
// ============================================================================
// DYNAMIC ${industry.toUpperCase()} LANDING PAGE - Generated by NCO AI
// ============================================================================

const navLinks = ${JSON.stringify(navLinks, null, 2)};

const features = ${JSON.stringify(features, null, 2)};

function Navbar() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <motion.nav
      initial={{ y: -100 }}
      animate={{ y: 0 }}
      className={\`fixed top-0 left-0 right-0 z-50 transition-all duration-300 \${
        isScrolled ? 'bg-slate-900/80 backdrop-blur-xl border-b border-white/10' : 'bg-transparent'
      }\`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 md:h-20">
          <motion.a href="#hero" className="text-2xl font-bold bg-gradient-to-r ${gradientFrom} ${gradientTo} bg-clip-text text-transparent" whileHover={{ scale: 1.05 }}>
            ${brandName}
          </motion.a>
          <div className="hidden md:flex items-center gap-8">
            {navLinks.map((link) => (
              <motion.a key={link.name} href={link.href} className="text-white/70 hover:text-white transition-colors" whileHover={{ y: -2 }}>
                {link.name}
              </motion.a>
            ))}
            <motion.a href="#cta" className="px-5 py-2.5 bg-gradient-to-r ${gradientFrom} ${gradientTo} rounded-full text-white font-medium" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
              ${ctaText}
            </motion.a>
          </div>
          <button onClick={() => setIsMenuOpen(!isMenuOpen)} className="md:hidden text-white p-2">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              {isMenuOpen ? <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /> : <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />}
            </svg>
          </button>
        </div>
      </div>
      <AnimatePresence>
        {isMenuOpen && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="md:hidden bg-slate-900/95 backdrop-blur-xl border-b border-white/10">
            <div className="px-4 py-4 space-y-3">
              {navLinks.map((link) => (
                <a key={link.name} href={link.href} className="block text-white/70 hover:text-white py-2" onClick={() => setIsMenuOpen(false)}>{link.name}</a>
              ))}
              <a href="#cta" className="block px-5 py-2.5 bg-gradient-to-r ${gradientFrom} ${gradientTo} rounded-full text-white font-medium text-center">${ctaText}</a>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.nav>
  );
}

function Hero() {
  return (
    <section id="hero" className="relative min-h-screen flex items-center justify-center overflow-hidden bg-gradient-to-br from-slate-950 via-purple-950/30 to-slate-950">
      <motion.div className="absolute top-20 left-10 w-72 h-72 bg-purple-500/30 rounded-full blur-3xl" animate={{ y: [0, -30, 0], scale: [1, 1.1, 1] }} transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }} />
      <motion.div className="absolute bottom-20 right-10 w-96 h-96 bg-pink-500/20 rounded-full blur-3xl" animate={{ y: [0, 30, 0], scale: [1, 0.9, 1] }} transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }} />
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff08_1px,transparent_1px),linear-gradient(to_bottom,#ffffff08_1px,transparent_1px)] bg-[size:4rem_4rem]" />
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <motion.div initial={{ opacity: 0, y: 40, filter: 'blur(10px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} transition={{ duration: 0.8 }}>
          <span className="inline-flex items-center px-4 py-2 rounded-full bg-purple-500/20 text-purple-300 text-sm font-medium border border-purple-500/30 mb-6">✨ ${language === 'ko' ? '새로운 시작' : 'Welcome'}</span>
        </motion.div>
        <motion.h1 initial={{ opacity: 0, y: 60, filter: 'blur(10px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} transition={{ duration: 0.8, delay: 0.2 }} className="text-4xl md:text-6xl lg:text-7xl font-bold mb-6 leading-tight">
          <span className="bg-gradient-to-r ${gradientFrom} ${gradientTo} bg-clip-text text-transparent">${heroTitle}</span>
        </motion.h1>
        <motion.p initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.4 }} className="text-lg md:text-xl text-white/60 max-w-2xl mx-auto mb-10 leading-relaxed">
          ${heroSubtitle}
        </motion.p>
        <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.6 }} className="flex flex-col sm:flex-row gap-4 justify-center">
          <motion.button className="px-8 py-4 bg-gradient-to-r ${gradientFrom} ${gradientTo} rounded-full text-white font-semibold text-lg shadow-lg shadow-purple-500/30" whileHover={{ scale: 1.05, boxShadow: '0 20px 40px rgba(139, 92, 246, 0.4)' }} whileTap={{ scale: 0.98 }}>
            ${ctaText}
          </motion.button>
          <motion.button className="px-8 py-4 bg-white/10 backdrop-blur-sm border border-white/20 rounded-full text-white font-semibold text-lg" whileHover={{ scale: 1.05, backgroundColor: 'rgba(255,255,255,0.15)' }} whileTap={{ scale: 0.98 }}>
            ${language === 'ko' ? '더 알아보기' : 'Learn More'}
          </motion.button>
        </motion.div>
      </div>
    </section>
  );
}

function Features() {
  return (
    <section id="features" className="py-20 md:py-32 bg-gradient-to-b from-slate-950 to-slate-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div initial={{ opacity: 0, y: 40 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-center mb-16">
          <span className="text-purple-400 font-semibold text-sm uppercase tracking-wider">${language === 'ko' ? '특징' : 'Features'}</span>
          <h2 className="text-3xl md:text-5xl font-bold text-white mt-4 mb-6">
            ${language === 'ko' ? '왜 ' : 'Why '}<span className="bg-gradient-to-r ${gradientFrom} ${gradientTo} bg-clip-text text-transparent">${brandName}</span>${language === 'ko' ? '인가요?' : '?'}
          </h2>
          <p className="text-white/60 text-lg max-w-2xl mx-auto">${language === 'ko' ? '성공을 위한 모든 것이 하나의 플랫폼에.' : 'Everything you need to succeed in one powerful platform.'}</p>
        </motion.div>
        <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={{ visible: { transition: { staggerChildren: 0.1 } } }} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {features.map((feature, index) => (
            <motion.div key={index} variants={{ hidden: { opacity: 0, y: 30 }, visible: { opacity: 1, y: 0 } }} whileHover={{ y: -8, scale: 1.02 }} className="group relative bg-white/5 backdrop-blur-sm rounded-2xl p-8 border border-white/10 hover:border-purple-500/50 transition-all duration-500">
              <div className="absolute inset-0 bg-gradient-to-br from-purple-500/10 to-pink-500/10 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity" />
              <motion.span className="relative z-10 text-5xl mb-6 block" whileHover={{ scale: 1.1 }} transition={{ type: 'spring', stiffness: 400 }}>{feature.icon}</motion.span>
              <h3 className="relative z-10 text-xl font-semibold text-white mb-3">{feature.title}</h3>
              <p className="relative z-10 text-white/60">{feature.description}</p>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}

function CTA() {
  return (
    <section id="cta" className="py-20 md:py-32 relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-br ${gradientFrom} ${gradientTo} opacity-90" />
      <motion.div className="absolute top-10 left-10 w-64 h-64 bg-white/10 rounded-full blur-3xl" animate={{ scale: [1, 1.2, 1] }} transition={{ duration: 4, repeat: Infinity }} />
      <motion.div className="absolute bottom-10 right-10 w-80 h-80 bg-white/10 rounded-full blur-3xl" animate={{ scale: [1, 0.8, 1] }} transition={{ duration: 5, repeat: Infinity }} />
      <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <motion.h2 initial={{ opacity: 0, y: 40 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-3xl md:text-5xl font-bold text-white mb-6">
          ${language === 'ko' ? '지금 바로 시작하세요' : 'Get Started Today'}
        </motion.h2>
        <motion.p initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: 0.1 }} className="text-xl text-white/80 mb-10 max-w-2xl mx-auto">
          ${language === 'ko' ? '더 이상 기다리지 마세요. 지금 첫 걸음을 내딛으세요.' : "Don't wait any longer. Take your first step today."}
        </motion.p>
        <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: 0.2 }} className="flex flex-col sm:flex-row gap-4 justify-center">
          <motion.button className="px-10 py-4 bg-white text-purple-600 rounded-full font-bold text-lg shadow-xl shadow-black/20" whileHover={{ scale: 1.05, boxShadow: '0 25px 50px rgba(0,0,0,0.3)' }} whileTap={{ scale: 0.98 }}>
            ${ctaText}
          </motion.button>
        </motion.div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="py-12 bg-slate-950 border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row justify-between items-center gap-6">
          <motion.a href="#hero" className="text-2xl font-bold bg-gradient-to-r ${gradientFrom} ${gradientTo} bg-clip-text text-transparent" whileHover={{ scale: 1.05 }}>
            ${brandName}
          </motion.a>
          <div className="flex gap-6">
            {navLinks.map((link) => (
              <a key={link.name} href={link.href} className="text-white/60 hover:text-white transition-colors text-sm">{link.name}</a>
            ))}
          </div>
          <p className="text-white/40 text-sm">© ${new Date().getFullYear()} ${brandName}. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}

export default function App() {
  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <Navbar />
      <Hero />
      <Features />
      <CTA />
      <Footer />
    </div>
  );
}
`;
}

function generateDynamicIndexCss(gradientFrom: string, gradientTo: string): string {
  return `@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  html {
    scroll-behavior: smooth;
  }

  body {
    @apply bg-slate-950 text-white antialiased;
  }

  ::selection {
    @apply bg-purple-500/30 text-white;
  }
}

@layer utilities {
  .text-gradient {
    @apply bg-gradient-to-r ${gradientFrom} ${gradientTo} bg-clip-text text-transparent;
  }

  .glass {
    @apply bg-white/5 backdrop-blur-xl border border-white/10;
  }

  .glass-hover {
    @apply hover:bg-white/10 hover:border-white/20 transition-all duration-300;
  }
}
`;
}

// ============================================================================
// MANDATORY DESIGN SYSTEM INJECTION (v2.0)
// Forces all AI prompts to use the design system - NOT OPTIONAL
// ============================================================================

/**
 * MANDATORY Animation preset strings that MUST be included in all AI prompts
 * These animations are required for Webflow/Framer quality output
 */
export const MANDATORY_ANIMATIONS = `
## MANDATORY FRAMER MOTION ANIMATIONS (COPY EXACTLY):

### Hero Section (REQUIRED):
\`\`\`jsx
// Title entrance with blur
initial={{ opacity: 0, y: 60, filter: 'blur(10px)' }}
animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
transition={{ duration: 0.8, delay: 0.2, ease: [0.25, 0.1, 0.25, 1] }}

// Floating orbs (ALWAYS include 2-3 in hero)
<motion.div
  className="absolute top-20 left-10 w-72 h-72 bg-purple-500/30 rounded-full blur-3xl"
  animate={{ y: [0, -30, 0], scale: [1, 1.1, 1] }}
  transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
/>
\`\`\`

### Cards & Interactive Elements (REQUIRED):
\`\`\`jsx
// Card hover - ALWAYS use for feature cards
whileHover={{ y: -8, scale: 1.02, boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}
whileTap={{ scale: 0.98 }}

// Button interactions - ALWAYS use
whileHover={{ scale: 1.05, boxShadow: '0 20px 40px rgba(139, 92, 246, 0.4)' }}
whileTap={{ scale: 0.98 }}
\`\`\`

### Stagger Animation (REQUIRED for grids):
\`\`\`jsx
// Container
<motion.div
  variants={{ visible: { transition: { staggerChildren: 0.1, delayChildren: 0.2 } } }}
  initial="hidden"
  whileInView="visible"
  viewport={{ once: true }}
>
  {items.map((item, i) => (
    <motion.div
      key={i}
      variants={{
        hidden: { opacity: 0, y: 30 },
        visible: { opacity: 1, y: 0, transition: { duration: 0.5 } }
      }}
    />
  ))}
</motion.div>
\`\`\`

### Scroll Animations (REQUIRED for all sections below hero):
\`\`\`jsx
// Basic scroll reveal
initial={{ opacity: 0, y: 60 }}
whileInView={{ opacity: 1, y: 0 }}
viewport={{ once: true, margin: '-100px' }}
transition={{ duration: 0.7, ease: 'easeOut' }}

// Scroll from left
initial={{ opacity: 0, x: -60 }}
whileInView={{ opacity: 1, x: 0 }}
viewport={{ once: true }}
\`\`\`
`;

/**
 * MANDATORY Quality Checklist that AI must follow
 * All items are REQUIRED for landing page generation
 */
export const MANDATORY_QUALITY_CHECKLIST = `
## QUALITY CHECKLIST - ALL ITEMS REQUIRED:

### Section Requirements (Minimum 6 for landing pages):
[ ] Hero section with animated title, subtitle, CTA buttons
[ ] Features/Services grid with hover effects (minimum 4 cards)
[ ] Testimonials section with stagger animation (minimum 3 testimonials)
[ ] Stats/Numbers section with counter animation
[ ] CTA section with gradient background and glow button
[ ] Footer with links, social icons, copyright

### Animation Requirements (Minimum 10 per page):
[ ] Hero title fade-in-up with blur
[ ] Hero buttons scale animation
[ ] Floating orbs (2-3 decorative elements)
[ ] Card hover lift effect (y: -8, scale: 1.02)
[ ] Stagger animation for grids
[ ] Scroll-triggered section reveals
[ ] Button glow on hover
[ ] Navigation backdrop blur on scroll
[ ] Mobile menu slide animation
[ ] Icon bounce on hover

### Visual Requirements:
[ ] Glassmorphism effect: bg-white/5 backdrop-blur-xl border border-white/10
[ ] Gradient text: bg-gradient-to-r from-purple-400 to-pink-500 bg-clip-text text-transparent
[ ] Premium buttons: rounded-full with shadow-lg shadow-purple-500/30
[ ] Floating orbs: absolute w-72 h-72 bg-purple-500/30 rounded-full blur-3xl
[ ] Grid pattern: bg-[linear-gradient(to_right,#ffffff08_1px,transparent_1px),...]

### Responsive Requirements:
[ ] Mobile-first design (base styles for mobile)
[ ] Breakpoints: sm:640px, md:768px, lg:1024px, xl:1280px
[ ] Typography scaling: text-3xl md:text-5xl lg:text-7xl
[ ] Padding scaling: px-4 sm:px-6 lg:px-8

### Code Requirements:
[ ] Complete code - NO placeholders, NO TODOs
[ ] All imports included (framer-motion, react hooks)
[ ] Mobile menu with AnimatePresence
[ ] Proper semantic HTML (section, header, footer)
`;

/**
 * Generate the MANDATORY design system injection for AI prompts
 * This must be included in ALL landing page and website generation prompts
 * @param intent User's intent string for context
 * @returns Formatted prompt injection string
 */
export function getMandatoryDesignSystemInjection(intent: string): string {
  const websiteTypePrompt = getEnhancedPromptForWebsiteType(intent);

  return `
## ================================================================================
## MANDATORY DESIGN SYSTEM INJECTION - DO NOT IGNORE
## ================================================================================

${MANDATORY_ANIMATIONS}

${MANDATORY_QUALITY_CHECKLIST}

${websiteTypePrompt ? `\n## INDUSTRY-SPECIFIC REQUIREMENTS:\n${websiteTypePrompt}` : ''}

## ANIMATION PRESETS REFERENCE:
Use these EXACT patterns from the design system:

### ANIMATION_PRESETS.heroTitle:
${JSON.stringify(ANIMATION_PRESETS.heroTitle, null, 2)}

### ANIMATION_PRESETS.cardHover:
${JSON.stringify(ANIMATION_PRESETS.cardHover, null, 2)}

### ANIMATION_PRESETS.scrollReveal:
${JSON.stringify(ANIMATION_PRESETS.scrollReveal, null, 2)}

### ANIMATION_PRESETS.staggerContainer:
${JSON.stringify(ANIMATION_PRESETS.staggerContainer, null, 2)}

### ANIMATION_PRESETS.buttonGlow:
${JSON.stringify(ANIMATION_PRESETS.buttonGlow, null, 2)}

## TAILWIND PATTERNS REFERENCE:
### Glass effect: ${TAILWIND_PATTERNS.glass}
### Glass card: ${TAILWIND_PATTERNS.glassCard}
### Gradient text: ${TAILWIND_PATTERNS.gradientText}
### Premium button: ${TAILWIND_PATTERNS.buttonPrimary}
### Floating orb: ${TAILWIND_PATTERNS.orbPurple}

## FAILURE CONDITIONS (Will reject output if not met):
1. Less than 6 sections in landing page
2. Less than 10 animations total
3. Missing floating orbs in hero
4. Missing hover effects on cards
5. Missing scroll animations
6. No glassmorphism effects
7. No gradient text anywhere
8. Incomplete code with placeholders

## ================================================================================
`;
}

/**
 * Validate that generated code meets Webflow/Framer quality standards
 * Enhanced with granular quality thresholds and actionable fix prompts
 * @param code The generated code to validate (all project files concatenated)
 * @returns Validation result with score, categories, and auto-fix prompt
 */
export function validateDesignSystemUsage(code: string): {
  isValid: boolean;
  score: number;
  maxScore: number;
  grade: 'S' | 'A' | 'B' | 'C' | 'F';
  missing: string[];
  suggestions: string[];
  categories: Record<string, { score: number; max: number; details: string[] }>;
  autoFixPrompt: string;
} {
  const missing: string[] = [];
  const suggestions: string[] = [];
  const categories: Record<string, { score: number; max: number; details: string[] }> = {};

  // ── Category 1: Framer Motion Animations (max 25) ──
  const animCat = { score: 0, max: 25, details: [] as string[] };
  if (code.includes("from 'framer-motion'") || code.includes('from "framer-motion"')) {
    animCat.score += 5;
  } else {
    missing.push('Framer Motion import');
    animCat.details.push('Missing framer-motion import');
  }
  const motionCount = (code.match(/<motion\./g) || []).length;
  if (motionCount >= 10) animCat.score += 8;
  else if (motionCount >= 5) animCat.score += 5;
  else { missing.push(`Motion components (found ${motionCount}, need 10+)`); animCat.details.push(`Only ${motionCount} <motion.> elements`); }

  if (code.includes('whileHover')) animCat.score += 3;
  else { missing.push('whileHover animations'); animCat.details.push('No hover animations'); }
  if (code.includes('whileInView')) animCat.score += 3;
  else { missing.push('whileInView scroll animations'); animCat.details.push('No scroll-triggered animations'); }
  if (code.includes('staggerChildren')) animCat.score += 3;
  else { missing.push('Stagger animations'); animCat.details.push('No stagger grid animations'); }
  if (code.includes('AnimatePresence')) animCat.score += 3;
  else { missing.push('AnimatePresence for conditional animations'); animCat.details.push('Missing AnimatePresence'); }
  categories['animations'] = animCat;

  // ── Category 2: Visual Design (max 25) ──
  const vizCat = { score: 0, max: 25, details: [] as string[] };
  if (code.includes('backdrop-blur')) { vizCat.score += 5; }
  else { missing.push('Glassmorphism backdrop-blur'); vizCat.details.push('No glassmorphism effect'); suggestions.push('Add: className="bg-white/5 backdrop-blur-xl border border-white/10"'); }

  if (code.includes('bg-clip-text') && code.includes('text-transparent')) { vizCat.score += 4; }
  else { missing.push('Gradient text'); vizCat.details.push('No gradient text'); suggestions.push('Add: className="bg-gradient-to-r from-purple-400 to-pink-500 bg-clip-text text-transparent"'); }

  if (code.includes('blur-3xl') && code.includes('rounded-full')) { vizCat.score += 4; }
  else { missing.push('Floating decorative orbs'); vizCat.details.push('No floating orbs in hero'); suggestions.push('Add: <motion.div className="absolute w-72 h-72 bg-purple-500/30 rounded-full blur-3xl" animate={{ y: [0, -30, 0] }} />'); }

  if (code.includes('shadow-lg') || code.includes('shadow-xl') || code.includes('shadow-2xl')) { vizCat.score += 3; }
  else { missing.push('Premium shadow effects'); vizCat.details.push('No premium shadows'); }

  const gradientCount = (code.match(/bg-gradient-to-/g) || []).length;
  if (gradientCount >= 5) vizCat.score += 4;
  else if (gradientCount >= 2) vizCat.score += 2;
  else { missing.push('Gradient backgrounds'); vizCat.details.push(`Only ${gradientCount} gradients`); }

  if (code.includes('from-purple-') || code.includes('from-violet-') || code.includes('from-indigo-')) { vizCat.score += 3; }
  else { vizCat.details.push('No premium color palette'); }

  if (code.includes('transition-all') || code.includes('transition-colors')) { vizCat.score += 2; }
  else { vizCat.details.push('No CSS transitions'); }
  categories['visual'] = vizCat;

  // ── Category 3: Responsive Design (max 15) ──
  const respCat = { score: 0, max: 15, details: [] as string[] };
  const responsiveCount = (code.match(/\b(sm|md|lg|xl|2xl):/g) || []).length;
  if (responsiveCount >= 20) respCat.score += 8;
  else if (responsiveCount >= 10) respCat.score += 5;
  else if (responsiveCount >= 5) respCat.score += 3;
  else { missing.push(`Responsive breakpoints (found ${responsiveCount}, need 20+)`); respCat.details.push(`Only ${responsiveCount} breakpoints`); }

  if (code.includes('max-w-7xl') || code.includes('max-w-6xl')) { respCat.score += 3; }
  else { respCat.details.push('No max-width container'); }
  if (code.includes('grid-cols-') && (code.includes('md:grid-cols-') || code.includes('lg:grid-cols-'))) { respCat.score += 4; }
  else { respCat.details.push('No responsive grid layout'); }
  categories['responsive'] = respCat;

  // ── Category 4: Section Completeness (max 20) ──
  const secCat = { score: 0, max: 20, details: [] as string[] };
  const sectionChecks = [
    { name: 'Navbar/Header', patterns: ['<nav', '<header', 'navbar', 'Navbar'], points: 3 },
    { name: 'Hero section', patterns: ['hero', 'Hero', 'h-screen', 'min-h-screen'], points: 4 },
    { name: 'Features/Services', patterns: ['feature', 'Feature', 'service', 'Service'], points: 3 },
    { name: 'Testimonials/Reviews', patterns: ['testimonial', 'Testimonial', 'review', 'Review', 'quote'], points: 2 },
    { name: 'CTA section', patterns: ['cta', 'CTA', 'call-to-action', 'Get Started', 'Sign Up', 'Try Free'], points: 3 },
    { name: 'Footer', patterns: ['<footer', 'Footer', 'footer'], points: 3 },
    { name: 'Stats/Numbers', patterns: ['stats', 'Stats', 'counter', '+', 'K+', 'M+'], points: 2 },
  ];
  let sectionCount = 0;
  for (const check of sectionChecks) {
    if (check.patterns.some(p => code.includes(p))) { secCat.score += check.points; sectionCount++; }
    else { secCat.details.push(`Missing: ${check.name}`); }
  }
  if (sectionCount < 6) missing.push(`Landing page sections (found ${sectionCount}/7, need 6+)`);
  categories['sections'] = secCat;

  // ── Category 5: Code Quality (max 15) ──
  const codeCat = { score: 0, max: 15, details: [] as string[] };
  if (code.includes('export default')) { codeCat.score += 3; }
  else { codeCat.details.push('Missing export default'); }
  if (code.includes("from 'react'") || code.includes('from "react"')) { codeCat.score += 2; }
  if (!code.includes('TODO') && !code.includes('FIXME') && !code.includes('// add more')) { codeCat.score += 3; }
  else { missing.push('Code has placeholders/TODOs'); codeCat.details.push('Contains TODO/placeholder comments'); }
  if (code.includes('<section') || code.includes('<main') || code.includes('<article')) { codeCat.score += 3; }
  else { codeCat.details.push('No semantic HTML elements'); }
  if (code.includes('aria-') || code.includes('role=')) { codeCat.score += 2; }
  else { codeCat.details.push('No accessibility attributes'); suggestions.push('Add aria-label to buttons and nav elements'); }
  if (code.includes('sr-only') || code.includes('screen reader')) { codeCat.score += 2; }
  else { codeCat.details.push('No screen-reader support'); }
  categories['codeQuality'] = codeCat;

  // ── Calculate total ──
  const maxScore = Object.values(categories).reduce((sum, c) => sum + c.max, 0);
  const score = Object.values(categories).reduce((sum, c) => sum + c.score, 0);
  const percentage = (score / maxScore) * 100;

  const grade: 'S' | 'A' | 'B' | 'C' | 'F' =
    percentage >= 90 ? 'S' :
    percentage >= 75 ? 'A' :
    percentage >= 60 ? 'B' :
    percentage >= 40 ? 'C' : 'F';

  // ── Build auto-fix prompt for AI to improve low-scoring areas ──
  const weakCategories = Object.entries(categories)
    .filter(([, c]) => (c.score / c.max) < 0.6)
    .map(([name, c]) => `${name} (${c.score}/${c.max}): ${c.details.join(', ')}`);

  const autoFixPrompt = weakCategories.length > 0
    ? `[Design System Quality Fix] The generated code scored ${score}/${maxScore} (Grade: ${grade}). ` +
      `The following areas need improvement:\n${weakCategories.map(w => `- ${w}`).join('\n')}\n\n` +
      `Missing elements: ${missing.slice(0, 5).join(', ')}\n\n` +
      `REQUIREMENTS:\n` +
      `${suggestions.slice(0, 5).map(s => `- ${s}`).join('\n')}\n` +
      `- Add framer-motion animations to ALL interactive elements\n` +
      `- Add whileInView scroll animations to ALL sections below hero\n` +
      `- Ensure minimum 6 distinct sections\n` +
      `- Add glassmorphism, gradient text, floating orbs\n` +
      `- Use responsive breakpoints (sm/md/lg/xl) for all layout elements`
    : '';

  return {
    isValid: grade === 'S' || grade === 'A',
    score,
    maxScore,
    grade,
    missing,
    suggestions,
    categories,
    autoFixPrompt,
  };
}

// ============================================================================
// EXPORT
// ============================================================================

export default {
  ANIMATION_PRESETS,
  TAILWIND_PATTERNS,
  COMPONENT_BLUEPRINTS,
  WEBFLOW_SYSTEM_PROMPT,
  WEBSITE_TYPE_PROMPTS,
  READY_TO_USE_COMPONENTS,
  INDUSTRY_CONTENT_TEMPLATES,
  getEnhancedPromptForWebsiteType,
  generateOneShotLandingPage,
  generateDynamicLandingPage,
  parseLandingPageIntent,
  isLandingPageRequest,
  extractBrandName,
  // NEW: Mandatory design system functions
  MANDATORY_ANIMATIONS,
  MANDATORY_QUALITY_CHECKLIST,
  getMandatoryDesignSystemInjection,
  validateDesignSystemUsage,
};
