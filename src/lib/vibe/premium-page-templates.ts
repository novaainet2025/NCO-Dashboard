/**
 * Premium Page Templates v2.0 - Dynamic Generation Only
 *
 * NO HARDCODED CONTENT - All content generated dynamically by AI
 *
 * This file provides STRUCTURE GUIDANCE only, not actual code templates.
 * AI generates all code based on user's specific request.
 */

// ============================================
// IMPORTANT: NO HARDCODED TEMPLATES
// ============================================

/**
 * @deprecated - Do not use hardcoded templates
 * All templates removed in v2.0
 * AI generates everything dynamically based on user intent
 */

// Page structure guidance only (no code)
export interface PageStructure {
  name: string;
  path: string;
  description: string;
  requiredComponents: string[];
}

export const PAGE_STRUCTURES: PageStructure[] = [
  {
    name: 'Home',
    path: '/',
    description: 'Landing page with hero, features, testimonials, CTA',
    requiredComponents: ['Hero', 'Features', 'Services', 'Testimonials', 'CTA', 'Footer'],
  },
  {
    name: 'About',
    path: '/about',
    description: 'Company/team information',
    requiredComponents: ['Hero', 'Story', 'Team', 'Values', 'Footer'],
  },
  {
    name: 'Services',
    path: '/services',
    description: 'Service offerings and pricing',
    requiredComponents: ['Hero', 'ServiceGrid', 'Pricing', 'FAQ', 'Footer'],
  },
  {
    name: 'Contact',
    path: '/contact',
    description: 'Contact form and info',
    requiredComponents: ['Hero', 'ContactForm', 'ContactInfo', 'Map', 'Footer'],
  },
  {
    name: 'Gallery',
    path: '/gallery',
    description: 'Portfolio or image gallery',
    requiredComponents: ['Hero', 'GalleryGrid', 'Lightbox', 'Footer'],
  },
];

// Component types guidance (no code)
export interface ComponentGuidance {
  name: string;
  purpose: string;
  keyFeatures: string[];
  animations: string[];
}

export const COMPONENT_GUIDANCE: Record<string, ComponentGuidance> = {
  Navbar: {
    name: 'Navigation Bar',
    purpose: 'Site navigation with mobile menu',
    keyFeatures: ['Logo', 'Nav links', 'Mobile hamburger', 'Scroll effect'],
    animations: ['backdrop-blur on scroll', 'mobile menu slide'],
  },
  Hero: {
    name: 'Hero Section',
    purpose: 'First impression with main value proposition',
    keyFeatures: ['Gradient background', 'Headline', 'Subheadline', 'CTA buttons', 'Scroll indicator'],
    animations: ['fade-in-up', 'floating orbs', 'text reveal'],
  },
  Features: {
    name: 'Features Grid',
    purpose: 'Showcase key features or benefits',
    keyFeatures: ['Section header', 'Feature cards', 'Icons', 'Descriptions'],
    animations: ['stagger-fade-in', 'hover-lift', 'icon bounce'],
  },
  Services: {
    name: 'Services Section',
    purpose: 'Display service offerings',
    keyFeatures: ['Service cards', 'Pricing (optional)', 'CTAs'],
    animations: ['slide-in', 'hover-glow'],
  },
  Testimonials: {
    name: 'Testimonials',
    purpose: 'Social proof from customers',
    keyFeatures: ['Quote cards', 'Avatars', 'Ratings', 'Company logos'],
    animations: ['carousel', 'fade transition'],
  },
  CTA: {
    name: 'Call to Action',
    purpose: 'Convert visitors',
    keyFeatures: ['Compelling headline', 'Action button', 'Animated background'],
    animations: ['gradient-shift', 'button-glow'],
  },
  Footer: {
    name: 'Footer',
    purpose: 'Site footer with links and info',
    keyFeatures: ['Logo', 'Nav columns', 'Newsletter', 'Social links', 'Copyright'],
    animations: ['link hover'],
  },
  ContactForm: {
    name: 'Contact Form',
    purpose: 'Capture user inquiries',
    keyFeatures: ['Form fields', 'Validation', 'Submit button', 'Success state'],
    animations: ['input focus', 'submit animation', 'success feedback'],
  },
  Gallery: {
    name: 'Image Gallery',
    purpose: 'Showcase images or portfolio',
    keyFeatures: ['Grid layout', 'Filters', 'Lightbox', 'Captions'],
    animations: ['masonry load', 'hover zoom', 'lightbox transition'],
  },
  Pricing: {
    name: 'Pricing Section',
    purpose: 'Display pricing tiers',
    keyFeatures: ['Pricing cards', 'Feature lists', 'Toggle (monthly/yearly)', 'CTAs'],
    animations: ['card hover', 'price counter'],
  },
};

// ============================================
// Animation Patterns (Reference Only)
// ============================================

export const ANIMATION_PATTERNS = {
  fadeInUp: {
    initial: { opacity: 0, y: 30 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.6, ease: 'easeOut' },
  },
  staggerChildren: {
    transition: { staggerChildren: 0.1 },
  },
  hoverLift: {
    whileHover: { y: -5, scale: 1.02 },
    transition: { duration: 0.2 },
  },
  hoverScale: {
    whileHover: { scale: 1.05 },
    whileTap: { scale: 0.98 },
  },
  scrollReveal: {
    initial: { opacity: 0, y: 50 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, margin: '-100px' },
  },
  floatingOrb: {
    animate: { y: [0, -20, 0], scale: [1, 1.1, 1] },
    transition: { duration: 5, repeat: Infinity },
  },
};

// ============================================
// Color Schemes (Reference Only)
// ============================================

export const COLOR_SCHEMES = {
  medical: {
    primary: '#0891b2', // teal
    secondary: '#10b981', // green
    accent: '#ffffff',
    background: '#0f172a', // dark
  },
  restaurant: {
    primary: '#f97316', // orange
    secondary: '#92400e', // brown
    accent: '#22c55e', // green
    background: '#0c0a09', // dark
  },
  education: {
    primary: '#2563eb', // blue
    secondary: '#16a34a', // green
    accent: '#eab308', // yellow
    background: '#0f172a',
  },
  tech: {
    primary: '#4f46e5', // indigo
    secondary: '#06b6d4', // cyan
    accent: '#22c55e', // green
    background: '#030712',
  },
  creative: {
    primary: '#a855f7', // purple
    secondary: '#ec4899', // pink
    accent: '#ffffff',
    background: '#0a0a0a',
  },
};

// ============================================
// Exports
// ============================================

export default {
  PAGE_STRUCTURES,
  COMPONENT_GUIDANCE,
  ANIMATION_PATTERNS,
  COLOR_SCHEMES,
};
