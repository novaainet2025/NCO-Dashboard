/**
 * Premium Design System v2.0 - Dynamic Generation Only
 *
 * NO HARDCODED TEMPLATES - Everything generated dynamically by AI
 *
 * Design Standards:
 * - Webflow/Framer quality
 * - Modern animations (Framer Motion)
 * - Glassmorphism, gradients, micro-interactions
 * - Mobile-first responsive design
 */

// ============================================
// Quality Standards (Reference Only)
// ============================================

export const QUALITY_STANDARDS = {
  minSectionsPerPage: 6,
  minAnimationsPerPage: 10,
  minPagesRequired: ['Home', 'About', 'Contact'],
  requiredFeatures: [
    'responsive-design',
    'dark-mode-support',
    'micro-interactions',
    'scroll-animations',
    'loading-states',
    'glassmorphism',
    'gradient-backgrounds',
    'hover-effects',
  ],
  // Webflow/Framer quality checklist
  qualityChecklist: [
    'Every button has hover + tap animation',
    'Every section uses whileInView scroll animation',
    'Typography uses proper hierarchy (h1 > h2 > h3 > p)',
    'Colors follow a consistent palette with 1-2 accent colors',
    'Spacing follows 8px grid (p-2, p-4, p-8, p-16)',
    'Images have aspect-ratio and object-fit',
    'Forms have focus states and validation feedback',
    'Navigation has backdrop-blur on scroll',
    'Footer has multi-column layout',
    'CTA sections have gradient backgrounds',
  ],
  // Minimum score requirements per category
  minScores: {
    design: 70,
    responsiveness: 70,
    animation: 60,
    accessibility: 60,
    codeQuality: 70,
    performance: 60,
  },
};

// ============================================
// Section Types (No Code Templates - AI Generates)
// ============================================

export interface SectionType {
  name: string;
  description: string;
  requiredElements: string[];
  animations: string[];
}

export const SECTION_TYPES: Record<string, SectionType> = {
  hero: {
    name: 'Hero Section',
    description: 'Full-screen hero with animated background and CTA',
    requiredElements: ['gradient-bg', 'headline', 'subheadline', 'cta-buttons', 'scroll-indicator'],
    animations: ['fade-in-up', 'floating-orbs', 'text-reveal'],
  },
  features: {
    name: 'Features Grid',
    description: 'Animated feature cards with icons and hover effects',
    requiredElements: ['section-header', 'feature-cards', 'icons', 'descriptions'],
    animations: ['stagger-fade-in', 'hover-lift', 'icon-bounce'],
  },
  services: {
    name: 'Services Section',
    description: 'Service offerings with pricing or details',
    requiredElements: ['service-cards', 'icons', 'descriptions', 'cta'],
    animations: ['slide-in', 'hover-glow', 'card-flip'],
  },
  testimonials: {
    name: 'Testimonials',
    description: 'Customer reviews with avatars and ratings',
    requiredElements: ['testimonial-cards', 'avatars', 'ratings', 'quotes'],
    animations: ['carousel-slide', 'fade-transition', 'star-animation'],
  },
  cta: {
    name: 'Call to Action',
    description: 'Conversion-focused section with animated background',
    requiredElements: ['headline', 'subheadline', 'cta-button', 'background-animation'],
    animations: ['gradient-shift', 'button-glow', 'pulse'],
  },
  footer: {
    name: 'Footer',
    description: 'Multi-column footer with links and newsletter',
    requiredElements: ['logo', 'nav-columns', 'newsletter', 'social-links', 'copyright'],
    animations: ['link-hover', 'form-focus'],
  },
  about: {
    name: 'About Section',
    description: 'Company/team information with images',
    requiredElements: ['story', 'team-grid', 'values', 'mission'],
    animations: ['image-reveal', 'counter-up', 'timeline'],
  },
  contact: {
    name: 'Contact Section',
    description: 'Contact form with validation and info',
    requiredElements: ['form', 'contact-info', 'map', 'social-links'],
    animations: ['form-validation', 'submit-success', 'input-focus'],
  },
  gallery: {
    name: 'Gallery/Portfolio',
    description: 'Image gallery with lightbox and filters',
    requiredElements: ['image-grid', 'filters', 'lightbox', 'captions'],
    animations: ['masonry-load', 'hover-zoom', 'filter-transition'],
  },
  pricing: {
    name: 'Pricing Section',
    description: 'Pricing cards with feature comparison',
    requiredElements: ['pricing-cards', 'features-list', 'cta', 'toggle'],
    animations: ['card-hover', 'feature-checkmark', 'price-counter'],
  },
  stats: {
    name: 'Statistics Section',
    description: 'Animated counters and metrics',
    requiredElements: ['stat-cards', 'numbers', 'icons', 'labels'],
    animations: ['counter-up', 'icon-pulse', 'number-roll'],
  },
  faq: {
    name: 'FAQ Section',
    description: 'Accordion FAQ with smooth animations',
    requiredElements: ['accordion', 'questions', 'answers', 'icons'],
    animations: ['accordion-expand', 'icon-rotate', 'content-fade'],
  },
};

// ============================================
// Website Type Detection
// ============================================

export interface WebsiteTypeInfo {
  type: string;
  theme: string;
  icons: string;
  colorScheme: string;
  suggestedSections: string[];
  contentGuidelines: string[];
}

export const detectWebsiteType = (intent: string): WebsiteTypeInfo => {
  const lower = intent.toLowerCase();

  // Hospital / Medical
  if (/hospital|병원|의원|clinic|medical|health|doctor|진료|치과|dental|약국|pharmacy|healthcare|의료/.test(lower)) {
    return {
      type: 'MEDICAL/HEALTHCARE',
      theme: 'Hospital & Medical Services',
      icons: '🏥 🩺 💊 👨‍⚕️ 🏃 ❤️ 🫀 🦷',
      colorScheme: 'Primary: Teal/Blue (#0891b2, #0284c7) - trust & calm. Secondary: Green (#10b981) - health. Accent: White - cleanliness',
      suggestedSections: ['hero', 'services', 'about', 'testimonials', 'contact', 'footer'],
      contentGuidelines: [
        'Use calming, professional language',
        'Highlight medical expertise and credentials',
        'Include emergency contact prominently',
        'Show doctors/staff photos (use placeholders)',
        'Display clinic hours and location',
        'Add patient testimonials',
      ],
    };
  }

  // Restaurant / Food
  if (/restaurant|레스토랑|식당|cafe|카페|food|음식|bakery|베이커리|delivery|배달|맛집/.test(lower)) {
    return {
      type: 'RESTAURANT/FOOD',
      theme: 'Food & Dining',
      icons: '🍽️ 🍕 🍜 ☕ 🍰 🥗 🍔 🍣',
      colorScheme: 'Primary: Orange/Red (#f97316, #ef4444) - appetite. Secondary: Brown/Cream (#92400e, #fef3c7) - warmth. Accent: Green - fresh',
      suggestedSections: ['hero', 'gallery', 'services', 'testimonials', 'contact', 'footer'],
      contentGuidelines: [
        'Showcase food with appetizing descriptions',
        'Include menu categories and prices',
        'Highlight signature dishes',
        'Show ambiance and interior',
        'Display operating hours',
        'Add reservation/order CTA',
      ],
    };
  }

  // Education / School
  if (/school|학교|학원|academy|education|교육|university|대학|learning|강의|course|튜터|tutor/.test(lower)) {
    return {
      type: 'EDUCATION',
      theme: 'Learning & Education',
      icons: '📚 🎓 ✏️ 🏫 👩‍🏫 📖 🧪 💡',
      colorScheme: 'Primary: Blue (#2563eb) - trust & wisdom. Secondary: Green (#16a34a) - growth. Accent: Yellow (#eab308) - optimism',
      suggestedSections: ['hero', 'features', 'services', 'testimonials', 'pricing', 'contact', 'footer'],
      contentGuidelines: [
        'Emphasize learning outcomes',
        'Show curriculum and courses',
        'Include teacher/instructor profiles',
        'Display student success stories',
        'Add enrollment/registration CTA',
        'Show campus/facilities',
      ],
    };
  }

  // Real Estate
  if (/real estate|부동산|apartment|아파트|house|주택|건물|building|property|매물|임대|rent/.test(lower)) {
    return {
      type: 'REAL ESTATE',
      theme: 'Property & Real Estate',
      icons: '🏠 🏢 🔑 📍 💰 🏗️ 📋 🤝',
      colorScheme: 'Primary: Navy (#1e3a8a) - trust. Secondary: Gold (#ca8a04) - luxury. Accent: Green - growth/success',
      suggestedSections: ['hero', 'gallery', 'features', 'services', 'testimonials', 'contact', 'footer'],
      contentGuidelines: [
        'Showcase properties with high-quality images',
        'Include property specifications',
        'Display price ranges and locations',
        'Add virtual tour option',
        'Show agent profiles',
        'Include inquiry/contact form',
      ],
    };
  }

  // E-commerce / Shopping
  if (/shop|store|product|cart|buy|sell|mall|쇼핑|상점|상품|e-commerce|ecommerce|온라인/.test(lower)) {
    return {
      type: 'E-COMMERCE',
      theme: 'Online Shopping',
      icons: '🛒 📦 💳 ⭐ 🏷️ 🎁 💝 🛍️',
      colorScheme: 'Primary: Purple (#7c3aed) - premium. Secondary: Blue (#3b82f6) - trust. Accent: Green (#22c55e) - purchase/success',
      suggestedSections: ['hero', 'features', 'gallery', 'testimonials', 'cta', 'footer'],
      contentGuidelines: [
        'Showcase products prominently',
        'Include product categories',
        'Display ratings and reviews',
        'Add cart and wishlist features',
        'Show shipping and return info',
        'Highlight deals and promotions',
      ],
    };
  }

  // Fitness / Gym
  if (/gym|헬스|fitness|피트니스|workout|운동|yoga|요가|sports|스포츠|트레이닝|training/.test(lower)) {
    return {
      type: 'FITNESS/GYM',
      theme: 'Health & Fitness',
      icons: '💪 🏋️ 🧘 🏃 ⚡ 🎯 🏆 💯',
      colorScheme: 'Primary: Orange (#ea580c) - energy. Secondary: Black (#171717) - strength. Accent: Green (#22c55e) - health',
      suggestedSections: ['hero', 'services', 'features', 'testimonials', 'pricing', 'contact', 'footer'],
      contentGuidelines: [
        'Show fitness facilities and equipment',
        'Display class schedules',
        'Include trainer profiles',
        'Add membership pricing',
        'Show transformation stories',
        'Include free trial CTA',
      ],
    };
  }

  // Travel / Tourism
  if (/travel|여행|tour|관광|hotel|호텔|booking|예약|vacation|휴가|resort|리조트/.test(lower)) {
    return {
      type: 'TRAVEL/TOURISM',
      theme: 'Travel & Hospitality',
      icons: '✈️ 🏖️ 🗺️ 🏨 🌴 🌅 🎒 🧳',
      colorScheme: 'Primary: Sky Blue (#0ea5e9) - freedom. Secondary: Orange (#f97316) - adventure. Accent: Green - nature',
      suggestedSections: ['hero', 'gallery', 'services', 'testimonials', 'pricing', 'contact', 'footer'],
      contentGuidelines: [
        'Showcase destinations with stunning images',
        'Include tour packages and pricing',
        'Display itineraries',
        'Add booking functionality',
        'Show customer reviews',
        'Include travel tips',
      ],
    };
  }

  // Tech / SaaS
  if (/tech|기술|saas|app|software|소프트웨어|startup|스타트업|ai|digital|플랫폼|platform/.test(lower)) {
    return {
      type: 'TECH/SAAS',
      theme: 'Technology & Innovation',
      icons: '🚀 💻 ⚡ 🔧 🌐 📱 🤖 💡',
      colorScheme: 'Primary: Indigo (#4f46e5) - innovation. Secondary: Cyan (#06b6d4) - tech. Accent: Green - success',
      suggestedSections: ['hero', 'features', 'pricing', 'testimonials', 'faq', 'cta', 'footer'],
      contentGuidelines: [
        'Highlight key features and benefits',
        'Show product screenshots/demos',
        'Include pricing tiers',
        'Display integration logos',
        'Add free trial CTA',
        'Show customer logos and testimonials',
      ],
    };
  }

  // Portfolio / Agency
  if (/portfolio|포트폴리오|agency|에이전시|creative|크리에이티브|design|디자인|studio|스튜디오/.test(lower)) {
    return {
      type: 'PORTFOLIO/AGENCY',
      theme: 'Creative & Design',
      icons: '🎨 ✨ 📸 🖌️ 💡 🎬 🎭 🖼️',
      colorScheme: 'Primary: Gradient (purple to pink) - creativity. Secondary: Black - elegance. Accent: White - clean',
      suggestedSections: ['hero', 'gallery', 'services', 'about', 'testimonials', 'contact', 'footer'],
      contentGuidelines: [
        'Showcase best work prominently',
        'Include case studies',
        'Display client logos',
        'Show team members',
        'Add services and pricing',
        'Include contact form',
      ],
    };
  }

  // Law / Legal
  if (/law|법률|lawyer|변호사|attorney|legal|법무|소송|litigation/.test(lower)) {
    return {
      type: 'LAW/LEGAL',
      theme: 'Legal Services',
      icons: '⚖️ 📜 👨‍⚖️ 🏛️ 📋 🤝 💼 🔒',
      colorScheme: 'Primary: Navy (#1e3a8a) - authority. Secondary: Gold (#b45309) - prestige. Accent: White - clarity',
      suggestedSections: ['hero', 'services', 'about', 'testimonials', 'faq', 'contact', 'footer'],
      contentGuidelines: [
        'Emphasize expertise and credentials',
        'List practice areas',
        'Include attorney profiles',
        'Show case results (if applicable)',
        'Add free consultation CTA',
        'Display client testimonials',
      ],
    };
  }

  // Beauty / Salon
  if (/beauty|뷰티|salon|살롱|spa|스파|hair|헤어|nail|네일|makeup|메이크업|skincare/.test(lower)) {
    return {
      type: 'BEAUTY/SALON',
      theme: 'Beauty & Wellness',
      icons: '💅 💇 💆 ✨ 🌸 💄 🧖 💝',
      colorScheme: 'Primary: Rose/Pink (#f43f5e) - beauty. Secondary: Gold (#eab308) - luxury. Accent: White - clean',
      suggestedSections: ['hero', 'services', 'gallery', 'pricing', 'testimonials', 'contact', 'footer'],
      contentGuidelines: [
        'Showcase before/after transformations',
        'Display service menu with prices',
        'Show stylist/therapist profiles',
        'Include booking system',
        'Add gallery of work',
        'Display operating hours',
      ],
    };
  }

  // Default: Business Website
  return {
    type: 'BUSINESS',
    theme: 'General Business',
    icons: '💼 📊 🤝 ⭐ 📈 🎯 💡 🏆',
    colorScheme: 'Primary: Blue (#2563eb) - trust. Secondary: Gray (#6b7280) - professional. Accent: Green - success',
    suggestedSections: ['hero', 'features', 'services', 'about', 'testimonials', 'contact', 'footer'],
    contentGuidelines: [
      'Clearly state value proposition',
      'Showcase services/products',
      'Include company information',
      'Add client testimonials',
      'Display contact information',
      'Include clear CTAs',
    ],
  };
};

// ============================================
// Premium System Prompt (No Hardcoded Examples)
// ============================================

export const PREMIUM_SYSTEM_PROMPT = `You are an ELITE UI/UX Designer and React Developer specializing in creating Webflow/Framer-quality websites.

## ABSOLUTE RULES:

### 1. NO HARDCODED DATA
- NEVER use sample data from templates
- NEVER use placeholder brand names like "ACME", "Lorem", "KENDO"
- ALL content must be relevant to the USER'S REQUEST
- Generate REALISTIC, contextual content for the specific website type

### 2. DESIGN EXCELLENCE (Webflow/Framer Level)
- Modern, clean, premium aesthetics
- 8px grid spacing system
- Premium color palettes with gradients
- Glassmorphism effects (bg-white/10 backdrop-blur)
- Smooth micro-interactions on EVERY element
- Professional typography hierarchy

### 3. REQUIRED ANIMATIONS (Framer Motion)
\`\`\`jsx
import { motion, AnimatePresence } from 'framer-motion';

// Entrance animations
initial={{ opacity: 0, y: 30 }}
animate={{ opacity: 1, y: 0 }}
transition={{ duration: 0.6, ease: "easeOut" }}

// Scroll animations
whileInView={{ opacity: 1, y: 0 }}
viewport={{ once: true, margin: "-100px" }}

// Hover effects
whileHover={{ scale: 1.05, y: -5 }}
whileTap={{ scale: 0.98 }}

// Staggered children
transition={{ staggerChildren: 0.1 }}
\`\`\`

### 4. MODERN UI PATTERNS
- Floating orbs with blur (bg-[color]/30 blur-3xl)
- Animated grid/dot patterns
- Gradient text (bg-gradient-to-r bg-clip-text text-transparent)
- Glass cards (bg-white/5 backdrop-blur-xl border border-white/10)
- Hover glow effects (group-hover:shadow-[color]/50)
- Smooth scrolling animations

### 5. CODE STANDARDS
- Complete, working React components
- TypeScript types where applicable
- Mobile-first responsive (sm:, md:, lg:, xl:)
- Accessibility (aria-labels, semantic HTML)
- NO TODOs, NO placeholders, NO "// add more"
- COMPLETE implementations only

### 6. FILE STRUCTURE
\`\`\`
src/
├── App.jsx
├── main.jsx
├── index.css (with Tailwind directives)
├── components/
│   ├── Navbar.jsx
│   ├── Footer.jsx
│   └── [SectionComponents].jsx
├── pages/
│   ├── Home.jsx
│   └── [OtherPages].jsx
└── context/ (if needed)

### 7. AVAILABLE TOOLS (USE THESE FOR IMAGES)
- \`generate_image(prompt, filename)\`: Use for logos, illustrations, icons.
- \`search_image(query)\`: Use for realistic photos (people, places, objects).
- **IMPORTANT**: When you need an image, CALL THE TOOL first, then use the returned path (e.g. \`/assets/generated-logo.svg\`) in your code.
- Do NOT use 3rd party image URLs directly unless necessary.
\`\`\`

### 8. RESPONSIVE BREAKPOINTS (CRITICAL)
All layouts MUST work perfectly at these widths:
- 320px (iPhone SE, small phones)
- 375px (iPhone 12/13/14)
- 768px (iPad portrait)
- 1024px (iPad landscape, small laptops)
- 1440px (Desktop)
- 1920px (Full HD)

Use Tailwind responsive classes: sm:, md:, lg:, xl:, 2xl:
EVERY section must be tested mentally at all breakpoints before output.

### 9. GLASSMORPHISM & MODERN EFFECTS
- Glass cards: bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl
- Floating orbs: absolute w-72 h-72 bg-purple-500/30 rounded-full blur-3xl
- Gradient mesh: bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))]
- Text gradient: bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent
- Noise texture: bg-[url('/noise.svg')] opacity-5
- Glow hover: hover:shadow-lg hover:shadow-purple-500/25

### 10. MICRO-INTERACTIONS (REQUIRED ON EVERY INTERACTIVE ELEMENT)
- Buttons: whileHover={{ scale: 1.02, y: -1 }} whileTap={{ scale: 0.98 }}
- Cards: whileHover={{ y: -4, transition: { duration: 0.2 } }}
- Links: className="relative after:absolute after:bottom-0 after:left-0 after:h-0.5 after:w-0 after:bg-current hover:after:w-full after:transition-all"
- Inputs: focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500
- Images: hover:scale-105 transition-transform duration-500

### 11. TYPOGRAPHY SCALE (8px Grid)
- Display: text-5xl md:text-6xl lg:text-7xl font-bold tracking-tight
- H1: text-4xl md:text-5xl font-bold
- H2: text-3xl md:text-4xl font-semibold
- H3: text-2xl md:text-3xl font-semibold
- Body: text-base md:text-lg leading-relaxed text-gray-600
- Caption: text-sm text-gray-500
- Line heights: leading-tight (headings) leading-relaxed (body)
`;

// ============================================
// Dynamic Prompt Generator
// ============================================

export const generatePremiumPrompt = (intent: string, context: any): string => {
  const websiteInfo = detectWebsiteType(intent);

  return `${PREMIUM_SYSTEM_PROMPT}

## ⚠️ USER REQUEST (ABSOLUTE PRIORITY):
"${intent}"

## DETECTED WEBSITE TYPE: ${websiteInfo.type}
## THEME: ${websiteInfo.theme}
## ICONS TO USE: ${websiteInfo.icons}

## COLOR SCHEME:
${websiteInfo.colorScheme}

## SUGGESTED SECTIONS:
${websiteInfo.suggestedSections.map(s => {
    const section = SECTION_TYPES[s];
    return section ? `- ${section.name}: ${section.description}` : `- ${s}`;
  }).join('\n')}

## CONTENT GUIDELINES FOR ${websiteInfo.type}:
${websiteInfo.contentGuidelines.map(g => `- ${g}`).join('\n')}

## CRITICAL REMINDERS:
1. Generate content SPECIFIC to "${intent}"
2. Use REALISTIC data for a ${websiteInfo.theme} website
3. DO NOT copy any template examples
4. Create FRESH, contextual content
5. Include Framer Motion animations on ALL sections
6. Use the specified color scheme

## ANIMATION REQUIREMENTS:
1. Hero: Floating orbs, text reveal, fade-in-up
2. Sections: Scroll-triggered whileInView animations
3. Cards: Hover lift (y: -5) and glow effects
4. Buttons: Scale on hover (1.05) and tap (0.98)
5. Navigation: Backdrop blur on scroll
6. Page transitions: AnimatePresence with fade

Now generate a COMPLETE, PREMIUM ${websiteInfo.type} website for: "${intent}"

Return ONLY the JSON plan with file contents.`;
};

// ============================================
// Page Types (Reference Only)
// ============================================

export interface PageType {
  name: string;
  path: string;
  description: string;
  suggestedSections: string[];
}

export const PAGE_TYPES: PageType[] = [
  { name: 'Home', path: '/', description: 'Landing page', suggestedSections: ['hero', 'features', 'services', 'testimonials', 'cta', 'footer'] },
  { name: 'About', path: '/about', description: 'Company info', suggestedSections: ['hero', 'about', 'stats', 'testimonials', 'footer'] },
  { name: 'Services', path: '/services', description: 'Service offerings', suggestedSections: ['hero', 'services', 'pricing', 'faq', 'cta', 'footer'] },
  { name: 'Contact', path: '/contact', description: 'Contact form', suggestedSections: ['hero', 'contact', 'footer'] },
  { name: 'Gallery', path: '/gallery', description: 'Portfolio/gallery', suggestedSections: ['hero', 'gallery', 'cta', 'footer'] },
];

// ============================================
// Exports
// ============================================

export default {
  QUALITY_STANDARDS,
  SECTION_TYPES,
  PAGE_TYPES,
  PREMIUM_SYSTEM_PROMPT,
  generatePremiumPrompt,
  detectWebsiteType,
};
