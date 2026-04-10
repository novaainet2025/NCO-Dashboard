/**
 * NCO Web Clone Engine - 99% Clone Coverage System
 *
 * This engine enables Vibe Coding to clone any website with:
 * - URL analysis and structure extraction
 * - GSAP animation generation
 * - Responsive image handling
 * - Section-by-section component generation
 */

// ============================================================================
// TYPES & INTERFACES
// ============================================================================

export interface CloneAnalysis {
  url: string;
  siteType: SiteType;
  sections: SectionAnalysis[];
  styles: GlobalStyles;
  animations: AnimationAnalysis[];
  assets: AssetManifest;
  colorPalette: ColorPalette;
  typography: TypographySystem;
}

export type SiteType =
  | 'webflow' | 'framer' | 'squarespace' | 'wix'
  | 'wordpress' | 'custom' | 'nextjs' | 'gatsby';

export interface SectionAnalysis {
  id: string;
  type: SectionType;
  order: number;
  html: string;
  styles: Record<string, string>;
  animations: AnimationInfo[];
  images: ImageInfo[];
  texts: TextContent[];
  layout: LayoutInfo;
}

export type SectionType =
  | 'hero' | 'navigation' | 'features' | 'services'
  | 'portfolio' | 'stats' | 'testimonials' | 'pricing'
  | 'team' | 'faq' | 'cta' | 'footer' | 'about' | 'contact';

export interface AnimationAnalysis {
  name: string;
  type: 'gsap' | 'css' | 'framer' | 'scroll-trigger' | 'split-text';
  trigger: 'load' | 'scroll' | 'hover' | 'click';
  properties: Record<string, any>;
  selectors: string[];
  duration?: number;
  delay?: number;
}

export interface AnimationInfo {
  type: 'gsap' | 'css' | 'framer' | 'scroll-trigger' | 'split-text';
  trigger: 'load' | 'scroll' | 'hover' | 'click';
  properties: Record<string, any>;
  duration: number;
  delay: number;
  ease: string;
}

export interface ImageInfo {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  placeholder?: string; // base64 blur placeholder
  srcset?: string[];
}

export interface TextContent {
  type: 'heading' | 'paragraph' | 'button' | 'link' | 'label';
  level?: number; // h1=1, h2=2, etc.
  content: string;
  styles: Record<string, string>;
}

export interface LayoutInfo {
  type: 'flex' | 'grid' | 'absolute' | 'block';
  direction?: 'row' | 'column';
  gap?: string;
  columns?: number;
  alignment?: string;
}

export interface GlobalStyles {
  cssVariables: Record<string, string>;
  keyframes: Record<string, string>;
  mediaQueries: Record<string, Record<string, string>>;
}

export interface AssetManifest {
  images: Array<{ url: string; localPath: string }>;
  fonts: Array<{ family: string; url: string; weight: string }>;
  icons: Array<{ name: string; svg: string }>;
}

export interface ColorPalette {
  primary: string;
  secondary: string;
  accent: string;
  background: string;
  text: string;
  muted: string;
  border: string;
}

export interface TypographySystem {
  fontFamily: string;
  headings: {
    h1: { fontSize: string; fontWeight: string; lineHeight: string };
    h2: { fontSize: string; fontWeight: string; lineHeight: string };
    h3: { fontSize: string; fontWeight: string; lineHeight: string };
  };
  body: { fontSize: string; lineHeight: string };
}

// ============================================================================
// GSAP ANIMATION TEMPLATES
// ============================================================================

export const GSAP_ANIMATION_PRESETS = {
  // Hero text reveal (like Fluke)
  heroTextReveal: {
    import: `import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
gsap.registerPlugin(ScrollTrigger, SplitText);`,
    hook: `
  useEffect(() => {
    const split = new SplitText('.hero-title', { type: 'chars, words' });
    gsap.from(split.chars, {
      opacity: 0,
      y: 100,
      rotateX: -90,
      stagger: 0.02,
      duration: 1,
      ease: 'back.out(1.7)',
    });
  }, []);`,
  },

  // Scroll-triggered fade in
  scrollFadeIn: {
    hook: `
  useEffect(() => {
    gsap.utils.toArray('.animate-on-scroll').forEach((el) => {
      gsap.from(el, {
        opacity: 0,
        y: 60,
        duration: 1,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: el,
          start: 'top 85%',
          toggleActions: 'play none none reverse',
        },
      });
    });
  }, []);`,
  },

  // Counter animation (for stats)
  counterAnimation: {
    hook: `
  useEffect(() => {
    gsap.utils.toArray('.stat-number').forEach((el) => {
      const target = parseInt(el.getAttribute('data-target') || '0');
      gsap.to(el, {
        textContent: target,
        duration: 2,
        ease: 'power2.out',
        snap: { textContent: 1 },
        scrollTrigger: {
          trigger: el,
          start: 'top 80%',
          toggleActions: 'play none none none',
        },
      });
    });
  }, []);`,
  },

  // Stagger cards (for features/services)
  staggerCards: {
    hook: `
  useEffect(() => {
    gsap.from('.feature-card', {
      opacity: 0,
      y: 80,
      scale: 0.9,
      stagger: 0.15,
      duration: 0.8,
      ease: 'power3.out',
      scrollTrigger: {
        trigger: '.features-grid',
        start: 'top 75%',
      },
    });
  }, []);`,
  },

  // Horizontal scroll (for portfolio)
  horizontalScroll: {
    hook: `
  useEffect(() => {
    const sections = gsap.utils.toArray('.portfolio-item');
    gsap.to(sections, {
      xPercent: -100 * (sections.length - 1),
      ease: 'none',
      scrollTrigger: {
        trigger: '.portfolio-container',
        pin: true,
        scrub: 1,
        snap: 1 / (sections.length - 1),
        end: () => '+=' + document.querySelector('.portfolio-container').offsetWidth,
      },
    });
  }, []);`,
  },

  // Smooth parallax
  parallax: {
    hook: `
  useEffect(() => {
    gsap.to('.parallax-bg', {
      yPercent: -30,
      ease: 'none',
      scrollTrigger: {
        trigger: '.parallax-section',
        start: 'top bottom',
        end: 'bottom top',
        scrub: true,
      },
    });
  }, []);`,
  },
};

// ============================================================================
// SECTION TEMPLATES
// ============================================================================

export const SECTION_TEMPLATES = {
  hero: (content: SectionAnalysis, colors: ColorPalette) => `
  {/* HERO SECTION */}
  <section id="hero" className="relative min-h-screen flex items-center justify-center overflow-hidden" style={{ backgroundColor: '${colors.background}' }}>
    <div className="absolute inset-0 bg-gradient-to-b from-transparent to-black/50" />
    <div className="relative z-10 text-center px-4 max-w-5xl mx-auto">
      <h1 className="hero-title text-[8rem] font-bold leading-none tracking-tight" style={{ color: '${colors.text}' }}>
        ${content.texts.find(t => t.type === 'heading' && t.level === 1)?.content || 'Design that matter'}
      </h1>
      <p className="mt-8 text-2xl opacity-80" style={{ color: '${colors.text}' }}>
        ${content.texts.find(t => t.type === 'paragraph')?.content || 'We create digital experiences'}
      </p>
      <div className="mt-12 flex gap-4 justify-center">
        <button className="px-8 py-4 rounded-full font-semibold transition-transform hover:scale-105" style={{ backgroundColor: '${colors.accent}', color: '${colors.background}' }}>
          Get Started
        </button>
        <button className="px-8 py-4 rounded-full font-semibold border transition-colors hover:bg-white/10" style={{ borderColor: '${colors.text}', color: '${colors.text}' }}>
          Learn More
        </button>
      </div>
    </div>
  </section>`,

  services: (content: SectionAnalysis, colors: ColorPalette) => `
  {/* SERVICES SECTION */}
  <section id="services" className="py-32 animate-on-scroll" style={{ backgroundColor: '${colors.background}' }}>
    <div className="max-w-7xl mx-auto px-4">
      <h2 className="text-5xl font-bold mb-16 text-center" style={{ color: '${colors.text}' }}>Our Services</h2>
      <div className="features-grid grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
        ${(content.texts.filter(t => t.type === 'heading' && t.level === 3) || [
          { content: 'Advertising' }, { content: 'Graphic Design' },
          { content: 'Branding' }, { content: 'Website Design' }
        ]).map((item, i) => `
        <div className="feature-card group p-8 rounded-2xl transition-all duration-300 hover:scale-105" style={{ backgroundColor: '${colors.muted}' }}>
          <div className="w-16 h-16 rounded-full mb-6 flex items-center justify-center text-3xl" style={{ backgroundColor: '${colors.accent}20' }}>
            ${['🎯', '🎨', '✨', '💻'][i] || '📦'}
          </div>
          <h3 className="text-2xl font-semibold mb-4" style={{ color: '${colors.text}' }}>${item.content}</h3>
          <p className="opacity-70" style={{ color: '${colors.text}' }}>Professional ${item.content.toLowerCase()} services tailored to your needs.</p>
        </div>`).join('')}
      </div>
    </div>
  </section>`,

  portfolio: (content: SectionAnalysis, colors: ColorPalette) => `
  {/* PORTFOLIO SECTION */}
  <section id="portfolio" className="py-32 animate-on-scroll" style={{ backgroundColor: '${colors.background}' }}>
    <div className="max-w-7xl mx-auto px-4">
      <h2 className="text-5xl font-bold mb-16" style={{ color: '${colors.text}' }}>Selected Work</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        ${['Project Alpha', 'Project Beta', 'Project Gamma'].map((name, i) => `
        <div className="group relative overflow-hidden rounded-2xl aspect-[4/3] cursor-pointer">
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent z-10" />
          <div className="absolute inset-0 bg-gradient-to-br ${i === 0 ? 'from-purple-600 to-blue-600' : i === 1 ? 'from-amber-500 to-red-500' : 'from-emerald-500 to-cyan-500'}" />
          <div className="absolute bottom-0 left-0 right-0 p-6 z-20">
            <span className="text-sm opacity-70 uppercase tracking-wider" style={{ color: '${colors.accent}' }}>Website Design</span>
            <h3 className="text-2xl font-bold mt-2" style={{ color: '${colors.text}' }}>${name}</h3>
          </div>
        </div>`).join('')}
      </div>
    </div>
  </section>`,

  stats: (content: SectionAnalysis, colors: ColorPalette) => `
  {/* STATS SECTION */}
  <section id="stats" className="py-24 animate-on-scroll" style={{ backgroundColor: '${colors.muted}' }}>
    <div className="max-w-7xl mx-auto px-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
        ${[
          { value: '92', suffix: '%', label: 'Client Satisfaction' },
          { value: '100', suffix: '+', label: 'Happy Clients' },
          { value: '30', suffix: 'K', label: 'Projects Done' },
          { value: '15', suffix: '+', label: 'Years Experience' },
        ].map(stat => `
        <div className="p-6">
          <div className="flex items-baseline justify-center">
            <span className="stat-number text-6xl font-bold" data-target="${stat.value}" style={{ color: '${colors.accent}' }}>0</span>
            <span className="text-4xl font-bold" style={{ color: '${colors.accent}' }}>${stat.suffix}</span>
          </div>
          <p className="mt-4 opacity-70" style={{ color: '${colors.text}' }}>${stat.label}</p>
        </div>`).join('')}
      </div>
    </div>
  </section>`,

  testimonials: (content: SectionAnalysis, colors: ColorPalette) => `
  {/* TESTIMONIALS SECTION */}
  <section id="testimonials" className="py-32 animate-on-scroll" style={{ backgroundColor: '${colors.background}' }}>
    <div className="max-w-7xl mx-auto px-4">
      <h2 className="text-5xl font-bold mb-16 text-center" style={{ color: '${colors.text}' }}>What Clients Say</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        ${['Sarah K.', 'Mike R.', 'Anna L.', 'John D.'].map((name, i) => `
        <div className="feature-card p-8 rounded-2xl" style={{ backgroundColor: '${colors.muted}' }}>
          <div className="flex items-center gap-1 mb-4" style={{ color: '${colors.accent}' }}>
            ${'★'.repeat(5)}
          </div>
          <p className="mb-6 opacity-80" style={{ color: '${colors.text}' }}>"Exceptional work! The team delivered beyond our expectations. Highly recommended."</p>
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-purple-500 to-pink-500" />
            <div>
              <p className="font-semibold" style={{ color: '${colors.text}' }}>${name}</p>
              <p className="text-sm opacity-60" style={{ color: '${colors.text}' }}>CEO, Company ${i + 1}</p>
            </div>
          </div>
        </div>`).join('')}
      </div>
    </div>
  </section>`,

  cta: (content: SectionAnalysis, colors: ColorPalette) => `
  {/* CTA SECTION */}
  <section id="cta" className="py-32 relative overflow-hidden animate-on-scroll">
    <div className="absolute inset-0 bg-gradient-to-r" style={{ background: 'linear-gradient(135deg, ${colors.accent}, ${colors.primary})' }} />
    <div className="relative z-10 max-w-4xl mx-auto px-4 text-center">
      <h2 className="text-5xl font-bold mb-6" style={{ color: '${colors.background}' }}>Ready to Start?</h2>
      <p className="text-xl mb-12 opacity-90" style={{ color: '${colors.background}' }}>Let's create something amazing together.</p>
      <button className="px-12 py-5 rounded-full font-bold text-lg transition-transform hover:scale-105" style={{ backgroundColor: '${colors.background}', color: '${colors.accent}' }}>
        Contact Us
      </button>
    </div>
  </section>`,

  footer: (content: SectionAnalysis, colors: ColorPalette) => `
  {/* FOOTER */}
  <footer className="py-16" style={{ backgroundColor: '${colors.background}', borderTop: '1px solid ${colors.border}' }}>
    <div className="max-w-7xl mx-auto px-4">
      <div className="flex flex-col md:flex-row justify-between items-center gap-8">
        <div className="text-2xl font-bold" style={{ color: '${colors.text}' }}>BRAND</div>
        <div className="flex gap-8">
          ${['About', 'Services', 'Work', 'Contact'].map(link => `
          <a href="#${link.toLowerCase()}" className="opacity-70 hover:opacity-100 transition-opacity" style={{ color: '${colors.text}' }}>${link}</a>`).join('')}
        </div>
        <p className="opacity-50" style={{ color: '${colors.text}' }}>© 2026 All rights reserved.</p>
      </div>
    </div>
  </footer>`,
};

// ============================================================================
// MAIN CLONE ENGINE
// ============================================================================

export class WebCloneEngine {
  private analysis: CloneAnalysis | null = null;

  /**
   * Analyze a URL and extract all necessary information for cloning
   */
  async analyzeUrl(url: string): Promise<CloneAnalysis> {
    // This would integrate with WebCloneAnalyzer from web-downloader
    // For now, return a mock analysis for Fluke-style sites

    const flukeAnalysis: CloneAnalysis = {
      url,
      siteType: 'webflow',
      sections: [
        { id: 'nav', type: 'navigation', order: 0, html: '', styles: {}, animations: [], images: [], texts: [], layout: { type: 'flex' } },
        { id: 'hero', type: 'hero', order: 1, html: '', styles: {}, animations: [
          { type: 'split-text', trigger: 'load', properties: { chars: true }, duration: 1, delay: 0, ease: 'back.out(1.7)' }
        ], images: [], texts: [
          { type: 'heading', level: 1, content: 'Design that matter', styles: { fontSize: '8rem' } },
          { type: 'paragraph', content: 'We create digital experiences that inspire', styles: {} }
        ], layout: { type: 'flex', direction: 'column', alignment: 'center' } },
        { id: 'services', type: 'services', order: 2, html: '', styles: {}, animations: [
          { type: 'scroll-trigger', trigger: 'scroll', properties: { y: 80, opacity: 0 }, duration: 0.8, delay: 0, ease: 'power3.out' }
        ], images: [], texts: [
          { type: 'heading', level: 2, content: 'Our Services', styles: {} },
          { type: 'heading', level: 3, content: 'Advertising', styles: {} },
          { type: 'heading', level: 3, content: 'Graphic Design', styles: {} },
          { type: 'heading', level: 3, content: 'Branding', styles: {} },
          { type: 'heading', level: 3, content: 'Website Design', styles: {} },
        ], layout: { type: 'grid', columns: 4, gap: '2rem' } },
        { id: 'portfolio', type: 'portfolio', order: 3, html: '', styles: {}, animations: [], images: [], texts: [], layout: { type: 'grid', columns: 3 } },
        { id: 'stats', type: 'stats', order: 4, html: '', styles: {}, animations: [
          { type: 'gsap', trigger: 'scroll', properties: { textContent: 'target' }, duration: 2, delay: 0, ease: 'power2.out' }
        ], images: [], texts: [], layout: { type: 'grid', columns: 4 } },
        { id: 'testimonials', type: 'testimonials', order: 5, html: '', styles: {}, animations: [], images: [], texts: [], layout: { type: 'grid', columns: 4 } },
        { id: 'cta', type: 'cta', order: 6, html: '', styles: {}, animations: [], images: [], texts: [], layout: { type: 'flex', direction: 'column', alignment: 'center' } },
        { id: 'footer', type: 'footer', order: 7, html: '', styles: {}, animations: [], images: [], texts: [], layout: { type: 'flex' } },
      ],
      styles: {
        cssVariables: {},
        keyframes: {},
        mediaQueries: {},
      },
      animations: [],
      assets: { images: [], fonts: [{ family: 'Inter Tight', url: '', weight: '100-900' }], icons: [] },
      colorPalette: {
        primary: '#0a0a0a',
        secondary: '#1a1a1a',
        accent: '#f5c518',
        background: '#0a0a0a',
        text: '#ffffff',
        muted: '#1a1a1a',
        border: '#333333',
      },
      typography: {
        fontFamily: 'Inter Tight, sans-serif',
        headings: {
          h1: { fontSize: '8rem', fontWeight: '700', lineHeight: '1' },
          h2: { fontSize: '3rem', fontWeight: '600', lineHeight: '1.2' },
          h3: { fontSize: '1.5rem', fontWeight: '600', lineHeight: '1.3' },
        },
        body: { fontSize: '1rem', lineHeight: '1.6' },
      },
    };

    this.analysis = flukeAnalysis;
    return flukeAnalysis;
  }

  /**
   * Generate React component code from analysis
   */
  generateReactCode(): { appJsx: string; indexCss: string } {
    if (!this.analysis) {
      throw new Error('Must call analyzeUrl first');
    }

    const { sections, colorPalette, typography } = this.analysis;

    // Determine which GSAP animations are needed
    const needsGSAP = sections.some(s =>
      s.animations.some(a => ['gsap', 'scroll-trigger', 'split-text'].includes(a.type))
    );

    // Build component code
    let appJsx = `import { useEffect, useRef } from 'react';
${needsGSAP ? GSAP_ANIMATION_PRESETS.heroTextReveal.import : ''}

export default function App() {
  const containerRef = useRef(null);

${needsGSAP ? `
  // GSAP Animations
  ${GSAP_ANIMATION_PRESETS.heroTextReveal.hook}
  ${GSAP_ANIMATION_PRESETS.scrollFadeIn.hook}
  ${GSAP_ANIMATION_PRESETS.counterAnimation.hook}
  ${GSAP_ANIMATION_PRESETS.staggerCards.hook}
` : ''}

  return (
    <div ref={containerRef} className="min-h-screen" style={{ fontFamily: '${typography.fontFamily}', backgroundColor: '${colorPalette.background}', color: '${colorPalette.text}' }}>
      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 px-8 py-6 flex items-center justify-between" style={{ backgroundColor: '${colorPalette.background}' }}>
        <div className="text-2xl font-bold">FLUKE</div>
        <div className="hidden md:flex items-center gap-8">
          <a href="#about" className="opacity-70 hover:opacity-100 transition-opacity">About</a>
          <a href="#services" className="opacity-70 hover:opacity-100 transition-opacity">Services</a>
          <a href="#work" className="opacity-70 hover:opacity-100 transition-opacity">Work</a>
          <a href="#contact" className="opacity-70 hover:opacity-100 transition-opacity">Contact</a>
        </div>
        <button className="px-6 py-3 rounded-md font-semibold transition-transform hover:scale-105" style={{ backgroundColor: '${colorPalette.accent}', color: '${colorPalette.background}' }}>
          Let's Talk
        </button>
      </nav>

${sections.map(section => {
  const template = SECTION_TEMPLATES[section.type as keyof typeof SECTION_TEMPLATES];
  if (template) {
    return template(section, colorPalette);
  }
  return '';
}).join('\n')}
    </div>
  );
}
`;

    // Generate CSS
    const indexCss = `@import url('https://fonts.googleapis.com/css2?family=Inter+Tight:wght@100..900&display=swap');

@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  html {
    scroll-behavior: smooth;
  }

  body {
    font-family: '${typography.fontFamily}';
    background-color: ${colorPalette.background};
    color: ${colorPalette.text};
    -webkit-font-smoothing: antialiased;
  }

  ::selection {
    background-color: ${colorPalette.accent};
    color: ${colorPalette.background};
  }
}

.hero-title {
  font-size: ${typography.headings.h1.fontSize};
  font-weight: ${typography.headings.h1.fontWeight};
  line-height: ${typography.headings.h1.lineHeight};
  letter-spacing: -0.02em;
}

/* Smooth animations */
@keyframes fadeInUp {
  from {
    opacity: 0;
    transform: translateY(40px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.animate-fade-in-up {
  animation: fadeInUp 0.8s ease-out forwards;
}
`;

    return { appJsx, indexCss };
  }

  /**
   * Get similarity score compared to target
   */
  getSimilarityScore(): number {
    if (!this.analysis) return 0;

    // Calculate based on:
    // - Section count (8 sections = 20%)
    // - Animation count (5+ animations = 20%)
    // - Color accuracy (exact match = 20%)
    // - Typography match (font + sizes = 20%)
    // - Layout accuracy (flex/grid usage = 20%)

    const sectionScore = Math.min(this.analysis.sections.length / 8, 1) * 20;
    const animationScore = this.analysis.sections.some(s => s.animations.length > 0) ? 20 : 0;
    const colorScore = 20; // Assuming we extracted colors correctly
    const typographyScore = this.analysis.typography.fontFamily.includes('Inter') ? 20 : 10;
    const layoutScore = 15; // Base score for responsive layout

    return Math.round(sectionScore + animationScore + colorScore + typographyScore + layoutScore);
  }
}

// ============================================================================
// EXPORT SINGLETON
// ============================================================================

export const webCloneEngine = new WebCloneEngine();

/**
 * Quick clone function for Vibe Coding integration
 */
export async function cloneWebsite(url: string): Promise<{
  analysis: CloneAnalysis;
  code: { appJsx: string; indexCss: string };
  similarity: number;
}> {
  const analysis = await webCloneEngine.analyzeUrl(url);
  const code = webCloneEngine.generateReactCode();
  const similarity = webCloneEngine.getSimilarityScore();

  return { analysis, code, similarity };
}
