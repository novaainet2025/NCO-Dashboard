/**
import { Check, Component, Focus, Framer, Layout, Split } from 'lucide-react';

 * NCO Web Downloader - Animation Extractor
 *
 * Extracts animations: CSS transitions, keyframes, GSAP, Lottie, ScrollTrigger
 */

import type {
  ExtractedSkill,
  AnimationInfo,
  AnimationType,
  KeyframeInfo,
  TransitionInfo,
  GSAPAnimation,
  ScrollTriggerConfig,
  LottieAnimation,
  SkillMetadata,
  SkillVariant,
} from './types';

// Animation property patterns
const TRANSITION_PROPERTIES = [
  'transition',
  'transition-property',
  'transition-duration',
  'transition-timing-function',
  'transition-delay',
];

const ANIMATION_PROPERTIES = [
  'animation',
  'animation-name',
  'animation-duration',
  'animation-timing-function',
  'animation-delay',
  'animation-iteration-count',
  'animation-direction',
  'animation-fill-mode',
  'animation-play-state',
];

// GSAP detection patterns (Enhanced for multiline/whitespace)
const GSAP_PATTERNS = {
  to: /gsap\.to\s*\(\s*(['"`][^'"`]+['"`]|[^,]+)\s*,\s*(\{[\s\S]+?\})\s*\)/g,
  from: /gsap\.from\s*\(\s*(['"`][^'"`]+['"`]|[^,]+)\s*,\s*(\{[\s\S]+?\})\s*\)/g,
  fromTo: /gsap\.fromTo\s*\(\s*(['"`][^'"`]+['"`]|[^,]+)\s*,\s*(\{[\s\S]+?\})\s*,\s*(\{[\s\S]+?\})\s*\)/g,
  set: /gsap\.set\s*\(\s*(['"`][^'"`]+['"`]|[^,]+)\s*,\s*(\{[\s\S]+?\})\s*\)/g,
  timeline: /gsap\.timeline\s*\(\s*\{?([\s\S]*?)\}?\s*\)/g,
  scrollTrigger: /scrollTrigger\s*:\s*(\{[\s\S]+?\})/g,
};

// Lottie detection patterns
const LOTTIE_PATTERNS = {
  loadAnimation: /lottie\.loadAnimation\s*\(\s*(\{[\s\S]+?\})\s*\)/g,
  bodymovin: /bodymovin\.loadAnimation\s*\(\s*(\{[\s\S]+?\})\s*\)/g,
  lottieWeb: /LottiePlayer|lottie-player/g,
  dotLottie: /\.lottie/g,
};

// P1-1: Framer Motion detection patterns (Enhanced)
const FRAMER_MOTION_PATTERNS = {
  // Component patterns
  motionComponent: /<motion\.(div|span|section|article|header|footer|nav|ul|li|button|a|img|p|h[1-6])[^>]*>/g,
  animatePresence: /<AnimatePresence[^>]*>/g,
  layoutGroup: /<LayoutGroup[^>]*>/g,
  motionConfig: /<MotionConfig[^>]*>/g,
  lazyMotion: /<LazyMotion[^>]*>/g,

  // Animation props (Enhanced for multiline objects)
  initial: /initial\s*=\s*\{?\s*(\{[\s\S]+?\})\s*\}?/g,
  animate: /animate\s*=\s*\{?\s*(\{[\s\S]+?\})\s*\}?/g,
  exit: /exit\s*=\s*\{?\s*(\{[\s\S]+?\})\s*\}?/g,
  transition: /transition\s*=\s*\{?\s*(\{[\s\S]+?\})\s*\}?/g,
  whileHover: /whileHover\s*=\s*\{?\s*(\{[\s\S]+?\})\s*\}?/g,
  whileTap: /whileTap\s*=\s*\{?\s*(\{[\s\S]+?\})\s*\}?/g,
  whileInView: /whileInView\s*=\s*\{?\s*(\{[\s\S]+?\})\s*\}?/g,
  whileFocus: /whileFocus\s*=\s*\{?\s*(\{[\s\S]+?\})\s*\}?/g,
  whileDrag: /whileDrag\s*=\s*\{?\s*(\{[\s\S]+?\})\s*\}?/g,

  // Variants
  variants: /variants\s*=\s*\{?\s*(\{[\s\S]+?\})\s*\}?/g,
  variantsObject: /const\s+(\w+)\s*=\s*\{[^}]*initial\s*:|const\s+(\w+)\s*=\s*\{[^}]*animate\s*:/g,

  // Layout animations
  layout: /layout\s*=\s*["']?(true|"position"|"size"|"preserve-aspect")["']?/g,
  layoutId: /layoutId\s*=\s*["']([^"']+)["']/g,

  // Gestures
  drag: /drag\s*=\s*["']?(true|"x"|"y")["']?/g,
  dragConstraints: /dragConstraints\s*=\s*\{?\s*(\{[\s\S]+?\})\s*\}?/g,

  // Springs and keyframes
  spring: /type\s*:\s*["']spring["']/g,
  tween: /type\s*:\s*["']tween["']/g,
  inertia: /type\s*:\s*["']inertia["']/g,
  keyframes: /keyframes\s*:\s*\[([\s\S]+?)\]/g,
};

// Framer Motion animation info interface
interface FramerMotionAnimation {
  type: 'motion-component' | 'animate-presence' | 'layout' | 'gesture' | 'variants';
  element?: string;
  props: Record<string, string | object>;
  variants?: Record<string, object>;
}

export class AnimationExtractor {
  private css: string;
  private html: string;
  private js: string;
  private keyframes: Map<string, KeyframeInfo[]> = new Map();
  private transitions: TransitionInfo[] = [];
  private gsapAnimations: GSAPAnimation[] = [];
  private lottieAnimations: LottieAnimation[] = [];

  constructor(html: string, css: string, js: string = '') {
    this.html = html;
    this.css = css;
    this.js = js;
  }

  /**
   * Extract all CSS keyframe animations
   */
  extractKeyframes(): Map<string, KeyframeInfo[]> {
    // [FIX] Handle vendor prefixes for keyframes
    const keyframesRegex = /@(-webkit-|-moz-|-o-)?keyframes\s+([\w-]+)\s*\{/g;
    let match;

    while ((match = keyframesRegex.exec(this.css)) !== null) {
      const name = match[2];
      const startIndex = match.index + match[0].length;
      let openBraces = 1;
      let endIndex = -1;

      for (let i = startIndex; i < this.css.length; i++) {
        if (this.css[i] === '{') {
          openBraces++;
        } else if (this.css[i] === '}') {
          openBraces--;
          if (openBraces === 0) {
            endIndex = i;
            break;
          }
        }
      }

      if (endIndex !== -1) {
        const content = this.css.substring(startIndex, endIndex);
        const frames = this.parseKeyframeContent(content);
        this.keyframes.set(name, frames);
        // Set the regex's next search position
        keyframesRegex.lastIndex = endIndex + 1;
      }
    }

    return this.keyframes;
  }

  private parseKeyframeContent(content: string): KeyframeInfo[] {
    const frames: KeyframeInfo[] = [];

    // Enhanced regex to handle:
    // - Multiple percentages: "0%, 50% { ... }"
    // - from/to keywords
    // - Minified CSS without whitespace
    const frameStartRegex = /((?:[\d.]+%\s*,?\s*)+|from|to)\s*\{/g;
    let match;

    while ((match = frameStartRegex.exec(content)) !== null) {
      const offsetStr = match[1].trim();
      const startIndex = match.index + match[0].length;

      // Find matching closing brace using brace counting (handles nested parens)
      let braceCount = 1;
      let endIndex = startIndex;

      for (let i = startIndex; i < content.length && braceCount > 0; i++) {
        if (content[i] === '{') braceCount++;
        else if (content[i] === '}') braceCount--;
        if (braceCount === 0) endIndex = i;
      }

      const propsStr = content.substring(startIndex, endIndex);
      const properties = this.parseProperties(propsStr);

      // Parse offset(s) - handle "0%, 50%" format
      const offsets = this.parseKeyframeOffsets(offsetStr);

      if (Object.keys(properties).length > 0) {
        for (const offset of offsets) {
          frames.push({ offset, properties: { ...properties } });
        }
      }

      // Move regex position past the closing brace
      frameStartRegex.lastIndex = endIndex + 1;
    }

    return frames.sort((a, b) => a.offset - b.offset);
  }

  private parseKeyframeOffsets(offsetStr: string): number[] {
    const offsets: number[] = [];

    // Handle "from" and "to" keywords
    if (offsetStr.toLowerCase() === 'from') return [0];
    if (offsetStr.toLowerCase() === 'to') return [100];

    // Handle multiple percentages: "0%, 50%, 100%"
    const percentages = offsetStr.split(',');
    for (const pct of percentages) {
      const cleaned = pct.trim().replace('%', '');
      const num = parseFloat(cleaned);
      if (!isNaN(num)) {
        offsets.push(num);
      }
    }

    return offsets.length > 0 ? offsets : [0];
  }

  /**
   * Extract CSS transitions from rules
   */
  extractTransitions(): TransitionInfo[] {
    const transitions: TransitionInfo[] = [];
    const ruleRegex = /([^{}]+)\{([^{}]+)\}/g;
    let match;

    while ((match = ruleRegex.exec(this.css)) !== null) {
      const selector = match[1].trim();
      const propsStr = match[2];

      // Parse transition properties
      const props = this.parseProperties(propsStr);

      if (props['transition']) {
        const transitionParts = this.parseTransitionShorthand(props['transition']);
        for (const part of transitionParts) {
          transitions.push({
            ...part,
            trigger: this.detectTrigger(selector),
          });
        }
      } else if (props['transition-property']) {
        transitions.push({
          property: props['transition-property'],
          duration: props['transition-duration'] || '0.3s',
          timingFunction: props['transition-timing-function'] || 'ease',
          delay: props['transition-delay'],
          trigger: this.detectTrigger(selector),
        });
      }
    }

    this.transitions = transitions;
    return transitions;
  }

  private parseProperties(propsStr: string): Record<string, string> {
    const props: Record<string, string> = {};
    const lines = propsStr.split(';');

    for (const line of lines) {
      const colonIdx = line.indexOf(':');
      if (colonIdx > 0) {
        const prop = line.slice(0, colonIdx).trim();
        const value = line.slice(colonIdx + 1).trim();
        if (prop && value) {
          props[prop] = value;
        }
      }
    }

    return props;
  }

  private parseTransitionShorthand(
    value: string
  ): Array<Omit<TransitionInfo, 'trigger'>> {
    const transitions: Array<Omit<TransitionInfo, 'trigger'>> = [];

    // Split by comma for multiple transitions
    const parts = value.split(',');

    for (const part of parts) {
      const tokens = part.trim().split(/\s+/);
      let property = 'all';
      let duration = '0.3s';
      let timingFunction = 'ease';
      let delay: string | undefined;

      for (const token of tokens) {
        if (/^[\d.]+m?s$/.test(token)) {
          if (!duration || duration === '0.3s') {
            duration = token;
          } else {
            delay = token;
          }
        } else if (
          [
            'ease',
            'ease-in',
            'ease-out',
            'ease-in-out',
            'linear',
            'step-start',
            'step-end',
          ].includes(token) ||
          token.startsWith('cubic-bezier')
        ) {
          timingFunction = token;
        } else if (
          ![
            'all',
            'none',
            'initial',
            'inherit',
            'unset',
          ].includes(token.toLowerCase())
        ) {
          property = token;
        }
      }

      transitions.push({ property, duration, timingFunction, delay });
    }

    return transitions;
  }

  private detectTrigger(selector: string): TransitionInfo['trigger'] {
    const lower = selector.toLowerCase();
    if (lower.includes(':hover')) return 'hover';
    if (lower.includes(':focus')) return 'focus';
    if (lower.includes(':active')) return 'active';
    if (lower.includes('.active') || lower.includes('.is-active')) return 'click';
    return 'other';
  }

  /**
   * Extract animation usage from CSS rules
   */
  extractAnimationUsage(): AnimationInfo[] {
    const animations: AnimationInfo[] = [];
    const ruleRegex = /([^{}]+)\{([^{}]+)\}/g;
    let match;

    while ((match = ruleRegex.exec(this.css)) !== null) {
      const selector = match[1].trim();
      const propsStr = match[2];
      const props = this.parseProperties(propsStr);

      if (props['animation'] || props['animation-name']) {
        const animInfo = this.parseAnimationProperty(props, selector);
        if (animInfo) {
          animations.push(animInfo);
        }
      }
    }

    return animations;
  }

  private parseAnimationProperty(
    props: Record<string, string>,
    selector: string
  ): AnimationInfo | null {
    let name = '';
    let duration = '1s';
    let timingFunction = 'ease';
    let delay: string | undefined;
    let iterationCount: string | undefined;
    let direction: string | undefined;
    let fillMode: string | undefined;

    if (props['animation']) {
      const parts = props['animation'].split(/\s+/);

      for (const part of parts) {
        if (/^[\d.]+m?s$/.test(part)) {
          if (!duration || duration === '1s') {
            duration = part;
          } else {
            delay = part;
          }
        } else if (
          ['ease', 'ease-in', 'ease-out', 'ease-in-out', 'linear'].includes(part) ||
          part.startsWith('cubic-bezier')
        ) {
          timingFunction = part;
        } else if (/^\d+$/.test(part) || part === 'infinite') {
          iterationCount = part;
        } else if (['normal', 'reverse', 'alternate', 'alternate-reverse'].includes(part)) {
          direction = part;
        } else if (['none', 'forwards', 'backwards', 'both'].includes(part)) {
          fillMode = part;
        } else if (!/^(running|paused)$/.test(part)) {
          name = part;
        }
      }
    } else {
      name = props['animation-name'] || '';
      duration = props['animation-duration'] || '1s';
      timingFunction = props['animation-timing-function'] || 'ease';
      delay = props['animation-delay'];
      iterationCount = props['animation-iteration-count'];
      direction = props['animation-direction'];
      fillMode = props['animation-fill-mode'];
    }

    if (!name) return null;

    const keyframes = this.keyframes.get(name);

    return {
      name,
      type: 'css-keyframes',
      duration,
      timingFunction,
      delay,
      iterationCount,
      direction,
      fillMode,
      keyframes,
    };
  }

  /**
   * Extract GSAP animations from JavaScript
   */
  extractGSAP(): GSAPAnimation[] {
    if (!this.js) return [];

    const animations: GSAPAnimation[] = [];

    // gsap.to
    let match;
    while ((match = GSAP_PATTERNS.to.exec(this.js)) !== null) {
      const target = match[1].replace(/['"` ]/g, '');
      const properties = this.parseGSAPProperties(match[2]);
      animations.push({ type: 'to', target, ...properties });
    }

    // gsap.from
    GSAP_PATTERNS.from.lastIndex = 0;
    while ((match = GSAP_PATTERNS.from.exec(this.js)) !== null) {
      const target = match[1].replace(/['"` ]/g, '');
      const properties = this.parseGSAPProperties(match[2]);
      animations.push({ type: 'from', target, ...properties });
    }

    // gsap.fromTo
    GSAP_PATTERNS.fromTo.lastIndex = 0;
    while ((match = GSAP_PATTERNS.fromTo.exec(this.js)) !== null) {
      const target = match[1].replace(/['"` ]/g, '');
      const fromProps = this.parseGSAPProperties(match[2]);
      const toProps = this.parseGSAPProperties(match[3]);
      animations.push({
        type: 'fromTo',
        target,
        properties: { from: fromProps.properties, to: toProps.properties },
        duration: toProps.duration,
        ease: toProps.ease,
        scrollTrigger: toProps.scrollTrigger,
      });
    }

    // gsap.set
    GSAP_PATTERNS.set.lastIndex = 0;
    while ((match = GSAP_PATTERNS.set.exec(this.js)) !== null) {
      const target = match[1].replace(/['"` ]/g, '');
      const properties = this.parseGSAPProperties(match[2]);
      animations.push({ type: 'set', target, ...properties });
    }

    this.gsapAnimations = animations;
    return animations;
  }

  private parseGSAPProperties(propsStr: string): Omit<GSAPAnimation, 'type' | 'target'> {
    const properties: Record<string, any> = {};
    let duration: number | undefined;
    let ease: string | undefined;
    let scrollTrigger: ScrollTriggerConfig | undefined;

    // Simple property parsing (not full JS parsing)
    const propPairs = propsStr.split(',');

    for (const pair of propPairs) {
      const colonIdx = pair.indexOf(':');
      if (colonIdx > 0) {
        const key = pair.slice(0, colonIdx).trim();
        let value = pair.slice(colonIdx + 1).trim();

        // Remove quotes
        value = value.replace(/^['"]|['"]$/g, '');

        if (key === 'duration') {
          duration = parseFloat(value);
        } else if (key === 'ease') {
          ease = value;
        } else if (key === 'scrollTrigger') {
          scrollTrigger = this.parseScrollTrigger(value);
        } else {
          properties[key] = isNaN(Number(value)) ? value : Number(value);
        }
      }
    }

    return { properties, duration, ease, scrollTrigger };
  }

  private parseScrollTrigger(value: string): ScrollTriggerConfig | undefined {
    // Basic ScrollTrigger parsing
    if (typeof value !== 'string') return undefined;

    const config: ScrollTriggerConfig = { trigger: '' };

    // Extract trigger
    const triggerMatch = /trigger\s*:\s*['"`]([^'"`]+)['"`]/.exec(value);
    if (triggerMatch) {
      config.trigger = triggerMatch[1];
    }

    // Extract start
    const startMatch = /start\s*:\s*['"`]([^'"`]+)['"`]/.exec(value);
    if (startMatch) {
      config.start = startMatch[1];
    }

    // Extract end
    const endMatch = /end\s*:\s*['"`]([^'"`]+)['"`]/.exec(value);
    if (endMatch) {
      config.end = endMatch[1];
    }

    // Extract scrub
    const scrubMatch = /scrub\s*:\s*(true|false|\d+)/.exec(value);
    if (scrubMatch) {
      config.scrub = scrubMatch[1] === 'true' ? true : scrubMatch[1] === 'false' ? false : Number(scrubMatch[1]);
    }

    // Extract pin
    const pinMatch = /pin\s*:\s*(true|false|['"`][^'"`]+['"`])/.exec(value);
    if (pinMatch) {
      config.pin = pinMatch[1] === 'true' ? true : pinMatch[1] === 'false' ? false : pinMatch[1].replace(/['"` ]/g, '');
    }

    return config;
  }

  /**
   * Extract Lottie animations
   */
  extractLottie(): LottieAnimation[] {
    const animations: LottieAnimation[] = [];

    // Check HTML for lottie-player elements
    const playerRegex = /<lottie-player[^>]*src=["']([^"']+)["'][^>]*>/gi;
    let match;

    while ((match = playerRegex.exec(this.html)) !== null) {
      animations.push({
        path: match[1],
        name: this.extractLottieName(match[1]),
        autoplay: match[0].toLowerCase().includes('autoplay'),
        loop: match[0].toLowerCase().includes('loop'),
      });
    }

    // Check JS for lottie.loadAnimation
    if (this.js) {
      const loadAnimRegex = /lottie\.loadAnimation\s*\(\s*\{([^}]+)\}/g;
      while ((match = loadAnimRegex.exec(this.js)) !== null) {
        const config = match[1];

        const pathMatch = /path\s*:\s*['"`]([^'"`]+)['"`]/.exec(config);
        const autoplayMatch = /autoplay\s*:\s*(true|false)/.exec(config);
        const loopMatch = /loop\s*:\s*(true|false)/.exec(config);
        const rendererMatch = /renderer\s*:\s*['"`](svg|canvas|html)['"`]/.exec(config);

        if (pathMatch) {
          animations.push({
            path: pathMatch[1],
            name: this.extractLottieName(pathMatch[1]),
            autoplay: autoplayMatch ? autoplayMatch[1] === 'true' : true,
            loop: loopMatch ? loopMatch[1] === 'true' : true,
            renderer: rendererMatch ? (rendererMatch[1] as 'svg' | 'canvas' | 'html') : 'svg',
          });
        }
      }
    }

    this.lottieAnimations = animations;
    return animations;
  }

  private extractLottieName(path: string): string {
    const filename = path.split('/').pop() || 'animation';
    return filename.replace(/\.(json|lottie)$/i, '');
  }

  /**
   * Extract hover/focus animations from CSS
   */
  extractHoverAnimations(): AnimationInfo[] {
    const hoverAnimations: AnimationInfo[] = [];
    const hoverRuleRegex = /([^{}]+:hover[^{]*)\{([^{}]+)\}/g;
    const focusRuleRegex = /([^{}]+:focus[^{]*)\{([^{}]+)\}/g;
    let match;

    // Hover animations
    while ((match = hoverRuleRegex.exec(this.css)) !== null) {
      const selector = match[1].trim();
      const propsStr = match[2];
      const props = this.parseProperties(propsStr);

      const animatedProps = this.detectAnimatedProperties(props);
      if (animatedProps.length > 0) {
        hoverAnimations.push({
          name: `hover-${selector.replace(/[^a-zA-Z0-9]/g, '-')}`,
          type: 'css-transition',
          duration: props['transition-duration'] || '0.3s',
          timingFunction: props['transition-timing-function'] || 'ease',
          properties: animatedProps.map((p) => ({
            property: p,
            to: props[p],
          })),
        });
      }
    }

    // Focus animations
    while ((match = focusRuleRegex.exec(this.css)) !== null) {
      const selector = match[1].trim();
      const propsStr = match[2];
      const props = this.parseProperties(propsStr);

      const animatedProps = this.detectAnimatedProperties(props);
      if (animatedProps.length > 0) {
        hoverAnimations.push({
          name: `focus-${selector.replace(/[^a-zA-Z0-9]/g, '-')}`,
          type: 'css-transition',
          duration: props['transition-duration'] || '0.3s',
          timingFunction: props['transition-timing-function'] || 'ease',
          properties: animatedProps.map((p) => ({
            property: p,
            to: props[p],
          })),
        });
      }
    }

    return hoverAnimations;
  }

  private detectAnimatedProperties(props: Record<string, string>): string[] {
    const animatableProps = [
      'transform',
      'opacity',
      'background-color',
      'color',
      'border-color',
      'box-shadow',
      'filter',
      'scale',
      'rotate',
      'translate',
      'width',
      'height',
      'padding',
      'margin',
      'top',
      'left',
      'right',
      'bottom',
    ];

    return Object.keys(props).filter(
      (p) =>
        animatableProps.some((ap) => p.includes(ap)) &&
        !TRANSITION_PROPERTIES.includes(p) &&
        !ANIMATION_PROPERTIES.includes(p)
    );
  }

  /**
   * Convert extracted animations to ExtractedSkill format
   */
  toSkills(): ExtractedSkill[] {
    const skills: ExtractedSkill[] = [];
    const timestamp = Date.now();

    // Extract all animation data first
    this.extractKeyframes();
    this.extractTransitions();
    const cssAnimations = this.extractAnimationUsage();
    const hoverAnimations = this.extractHoverAnimations();
    this.extractGSAP();
    this.extractLottie();

    // CSS Keyframe animations
    for (const [name, frames] of this.keyframes) {
      const cssAnimation = cssAnimations.find((a) => a.name === name);

      skills.push({
        id: `keyframes-${name}-${timestamp}`,
        name: `Animation: ${name}`,
        type: 'animation',
        category: this.categorizeAnimation(name, frames),
        description: `CSS keyframe animation with ${frames.length} keyframes`,
        css: this.generateKeyframeCSS(name, frames, cssAnimation),
        tags: ['animation', 'keyframes', ...this.generateAnimationTags(name)],
        metadata: this.createMetadata(5),
        variants: this.generateAnimationVariants(name, frames),
        confidence: 0.9,
        createdAt: timestamp,
      });
    }

    // CSS Transitions as skills
    const uniqueTransitions = this.deduplicateTransitions(this.transitions);
    for (const transition of uniqueTransitions) {
      skills.push({
        id: `transition-${transition.property}-${timestamp}`,
        name: `Transition: ${transition.property}`,
        type: 'animation',
        category: 'transition',
        description: `${transition.duration} ${transition.timingFunction} transition on ${transition.trigger}`,
        css: this.generateTransitionCSS(transition),
        tags: ['transition', transition.trigger, transition.property],
        metadata: this.createMetadata(2),
        confidence: 0.85,
        createdAt: timestamp,
      });
    }

    // Hover/Focus animations
    for (const anim of hoverAnimations) {
      skills.push({
        id: `${anim.name}-${timestamp}`,
        name: anim.name.replace(/-/g, ' ').replace(/^(hover|focus)/, (m) => m.charAt(0).toUpperCase() + m.slice(1)),
        type: 'animation',
        category: 'hover-effect',
        description: `${anim.type} animation with ${anim.properties?.length || 0} animated properties`,
        css: this.generateHoverAnimationCSS(anim),
        tags: ['animation', 'hover', 'interactive'],
        metadata: this.createMetadata(3),
        confidence: 0.8,
        createdAt: timestamp,
      });
    }

    // GSAP animations
    for (const gsap of this.gsapAnimations) {
      skills.push({
        id: `gsap-${gsap.type}-${gsap.target.replace(/[^a-zA-Z0-9]/g, '-')}-${timestamp}`,
        name: `GSAP ${gsap.type}: ${gsap.target}`,
        type: 'animation',
        category: gsap.scrollTrigger ? 'scroll-animation' : 'entrance',
        description: `GSAP ${gsap.type} animation${gsap.scrollTrigger ? ' with ScrollTrigger' : ''}`,
        js: this.generateGSAPCode(gsap),
        tags: ['gsap', gsap.type, ...(gsap.scrollTrigger ? ['scroll-trigger'] : [])],
        metadata: this.createMetadata(6),
        confidence: 0.75,
        createdAt: timestamp,
      });
    }

    // Lottie animations
    for (const lottie of this.lottieAnimations) {
      skills.push({
        id: `lottie-${lottie.name}-${timestamp}`,
        name: `Lottie: ${lottie.name}`,
        type: 'animation',
        category: 'entrance',
        description: `Lottie animation (${lottie.autoplay ? 'autoplay' : 'manual'}, ${lottie.loop ? 'loop' : 'once'})`,
        html: this.generateLottieHTML(lottie),
        js: this.generateLottieJS(lottie),
        tags: ['lottie', 'svg', 'animation'],
        metadata: {
          complexity: 4,
          dependencies: ['lottie-web'],
        },
        confidence: 0.95,
        createdAt: timestamp,
      });
    }

    return skills;
  }

  private categorizeAnimation(
    name: string,
    frames: KeyframeInfo[]
  ): ExtractedSkill['category'] {
    const lower = name.toLowerCase();

    // Entrance animations
    if (
      lower.includes('fade-in') ||
      lower.includes('fadein') ||
      lower.includes('slide-in') ||
      lower.includes('slidein') ||
      lower.includes('zoom-in') ||
      lower.includes('zoomin') ||
      lower.includes('appear') ||
      lower.includes('enter')
    ) {
      return 'entrance';
    }

    // Exit animations
    if (
      lower.includes('fade-out') ||
      lower.includes('fadeout') ||
      lower.includes('slide-out') ||
      lower.includes('slideout') ||
      lower.includes('zoom-out') ||
      lower.includes('zoomout') ||
      lower.includes('disappear') ||
      lower.includes('exit') ||
      lower.includes('leave')
    ) {
      return 'exit';
    }

    // Attention animations
    if (
      lower.includes('pulse') ||
      lower.includes('shake') ||
      lower.includes('bounce') ||
      lower.includes('swing') ||
      lower.includes('wobble') ||
      lower.includes('flash') ||
      lower.includes('tada') ||
      lower.includes('heartbeat')
    ) {
      return 'attention';
    }

    // Check keyframe content for categorization
    if (frames.length >= 2) {
      const first = frames[0].properties;
      const last = frames[frames.length - 1].properties;

      // Entrance detection by opacity
      if (first['opacity'] === '0' && (last['opacity'] === '1' || !last['opacity'])) {
        return 'entrance';
      }

      // Exit detection by opacity
      if ((first['opacity'] === '1' || !first['opacity']) && last['opacity'] === '0') {
        return 'exit';
      }
    }

    return 'keyframes';
  }

  private generateAnimationTags(name: string): string[] {
    const tags: string[] = [];
    const lower = name.toLowerCase();

    if (lower.includes('fade')) tags.push('fade');
    if (lower.includes('slide')) tags.push('slide');
    if (lower.includes('zoom') || lower.includes('scale')) tags.push('scale');
    if (lower.includes('rotate') || lower.includes('spin')) tags.push('rotate');
    if (lower.includes('bounce')) tags.push('bounce');
    if (lower.includes('pulse')) tags.push('pulse');
    if (lower.includes('shake')) tags.push('shake');

    return tags;
  }

  private createMetadata(complexity: number): SkillMetadata {
    return {
      complexity,
      usageCount: 0,
      dependencies: [],
    };
  }

  private generateKeyframeCSS(
    name: string,
    frames: KeyframeInfo[],
    animation?: AnimationInfo
  ): string {
    const lines: string[] = [];

    // If frames are empty, generate default frames based on animation name
    const effectiveFrames = frames.length > 0 ? frames : this.generateDefaultFrames(name);

    // Keyframes definition
    lines.push(`@keyframes ${name} {`);
    for (const frame of effectiveFrames) {
      const offset = frame.offset === 0 ? 'from' : frame.offset === 100 ? 'to' : `${frame.offset}%`;
      lines.push(`  ${offset} {`);
      for (const [prop, value] of Object.entries(frame.properties)) {
        lines.push(`    ${prop}: ${value};`);
      }
      lines.push('  }');
    }
    lines.push('}');

    // Usage example
    lines.push('');
    lines.push(`.animate-${name} {`);
    lines.push(`  animation: ${name} ${animation?.duration || '0.5s'} ${animation?.timingFunction || 'ease'} ${animation?.fillMode || 'forwards'};`);
    lines.push('}');

    return lines.join('\n');
  }

  /**
   * Generate default keyframes based on common animation name patterns
   */
  private generateDefaultFrames(name: string): KeyframeInfo[] {
    const lower = name.toLowerCase();

    // Fade animations
    if (lower.includes('fade-in') || lower.includes('fadein')) {
      return [
        { offset: 0, properties: { opacity: '0' } },
        { offset: 100, properties: { opacity: '1' } },
      ];
    }
    if (lower.includes('fade-out') || lower.includes('fadeout')) {
      return [
        { offset: 0, properties: { opacity: '1' } },
        { offset: 100, properties: { opacity: '0' } },
      ];
    }

    // Slide animations
    if (lower.includes('slide-in-up') || lower.includes('slideinup') || lower.includes('fade-in-up')) {
      return [
        { offset: 0, properties: { opacity: '0', transform: 'translateY(20px)' } },
        { offset: 100, properties: { opacity: '1', transform: 'translateY(0)' } },
      ];
    }
    if (lower.includes('slide-in-down') || lower.includes('slideindown') || lower.includes('fade-in-down')) {
      return [
        { offset: 0, properties: { opacity: '0', transform: 'translateY(-20px)' } },
        { offset: 100, properties: { opacity: '1', transform: 'translateY(0)' } },
      ];
    }
    if (lower.includes('slide-in-left') || lower.includes('slideinleft') || lower.includes('fade-in-left')) {
      return [
        { offset: 0, properties: { opacity: '0', transform: 'translateX(-20px)' } },
        { offset: 100, properties: { opacity: '1', transform: 'translateX(0)' } },
      ];
    }
    if (lower.includes('slide-in-right') || lower.includes('slideinright') || lower.includes('fade-in-right')) {
      return [
        { offset: 0, properties: { opacity: '0', transform: 'translateX(20px)' } },
        { offset: 100, properties: { opacity: '1', transform: 'translateX(0)' } },
      ];
    }

    // Scale animations
    if (lower.includes('scale-in') || lower.includes('scalein') || lower.includes('zoom-in')) {
      return [
        { offset: 0, properties: { opacity: '0', transform: 'scale(0.9)' } },
        { offset: 100, properties: { opacity: '1', transform: 'scale(1)' } },
      ];
    }
    if (lower.includes('scale-out') || lower.includes('scaleout') || lower.includes('zoom-out')) {
      return [
        { offset: 0, properties: { opacity: '1', transform: 'scale(1)' } },
        { offset: 100, properties: { opacity: '0', transform: 'scale(0.9)' } },
      ];
    }

    // Rotate animations
    if (lower.includes('rotate-in') || lower.includes('rotatein')) {
      return [
        { offset: 0, properties: { opacity: '0', transform: 'rotate(-180deg)' } },
        { offset: 100, properties: { opacity: '1', transform: 'rotate(0deg)' } },
      ];
    }
    if (lower.includes('spin') || lower.includes('rotate-360')) {
      return [
        { offset: 0, properties: { transform: 'rotate(0deg)' } },
        { offset: 100, properties: { transform: 'rotate(360deg)' } },
      ];
    }

    // Bounce animations
    if (lower.includes('bounce')) {
      return [
        { offset: 0, properties: { transform: 'translateY(0)' } },
        { offset: 50, properties: { transform: 'translateY(-15px)' } },
        { offset: 100, properties: { transform: 'translateY(0)' } },
      ];
    }

    // Pulse animations
    if (lower.includes('pulse')) {
      return [
        { offset: 0, properties: { transform: 'scale(1)' } },
        { offset: 50, properties: { transform: 'scale(1.05)' } },
        { offset: 100, properties: { transform: 'scale(1)' } },
      ];
    }

    // Shake animations
    if (lower.includes('shake')) {
      return [
        { offset: 0, properties: { transform: 'translateX(0)' } },
        { offset: 25, properties: { transform: 'translateX(-5px)' } },
        { offset: 50, properties: { transform: 'translateX(5px)' } },
        { offset: 75, properties: { transform: 'translateX(-5px)' } },
        { offset: 100, properties: { transform: 'translateX(0)' } },
      ];
    }

    // Generic default (simple opacity fade)
    return [
      { offset: 0, properties: { opacity: '0' } },
      { offset: 100, properties: { opacity: '1' } },
    ];
  }

  private generateAnimationVariants(
    name: string,
    frames: KeyframeInfo[]
  ): SkillVariant[] {
    const variants: SkillVariant[] = [];

    // Duration variants
    const durations = ['0.2s', '0.3s', '0.5s', '0.8s', '1s'];
    for (const duration of durations) {
      variants.push({
        id: `${name}-${duration}`,
        name: `${duration} duration`,
        css: `.animate-${name}-${duration.replace('.', '')} { animation: ${name} ${duration} ease forwards; }`,
      });
    }

    // Timing function variants
    const timings = ['ease-in', 'ease-out', 'ease-in-out', 'linear'];
    for (const timing of timings) {
      variants.push({
        id: `${name}-${timing}`,
        name: timing,
        css: `.animate-${name}-${timing} { animation: ${name} 0.5s ${timing} forwards; }`,
      });
    }

    return variants;
  }

  private deduplicateTransitions(transitions: TransitionInfo[]): TransitionInfo[] {
    const seen = new Set<string>();
    return transitions.filter((t) => {
      const key = `${t.property}-${t.duration}-${t.timingFunction}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  private generateTransitionCSS(transition: TransitionInfo): string {
    const lines = [
      `.transition-${transition.property} {`,
      `  transition-property: ${transition.property};`,
      `  transition-duration: ${transition.duration};`,
      `  transition-timing-function: ${transition.timingFunction};`,
    ];

    if (transition.delay) {
      lines.push(`  transition-delay: ${transition.delay};`);
    }

    lines.push('}');
    return lines.join('\n');
  }

  private generateHoverAnimationCSS(anim: AnimationInfo): string {
    const lines: string[] = [];

    lines.push('.element {');
    lines.push(`  transition: all ${anim.duration} ${anim.timingFunction};`);
    lines.push('}');
    lines.push('');
    lines.push('.element:hover {');

    for (const prop of anim.properties || []) {
      if (prop.to) {
        lines.push(`  ${prop.property}: ${prop.to};`);
      }
    }

    lines.push('}');
    return lines.join('\n');
  }

  private generateGSAPCode(gsap: GSAPAnimation): string {
    const lines: string[] = [];

    if (gsap.type === 'to') {
      lines.push(`gsap.to("${gsap.target}", {`);
    } else if (gsap.type === 'from') {
      lines.push(`gsap.from("${gsap.target}", {`);
    } else if (gsap.type === 'set') {
      lines.push(`gsap.set("${gsap.target}", {`);
    }

    for (const [key, value] of Object.entries(gsap.properties)) {
      if (typeof value === 'string') {
        lines.push(`  ${key}: "${value}",`);
      } else {
        lines.push(`  ${key}: ${JSON.stringify(value)},`);
      }
    }

    if (gsap.duration) {
      lines.push(`  duration: ${gsap.duration},`);
    }

    if (gsap.ease) {
      lines.push(`  ease: "${gsap.ease}",`);
    }

    if (gsap.scrollTrigger) {
      lines.push('  scrollTrigger: {');
      lines.push(`    trigger: "${gsap.scrollTrigger.trigger}",`);
      if (gsap.scrollTrigger.start) {
        lines.push(`    start: "${gsap.scrollTrigger.start}",`);
      }
      if (gsap.scrollTrigger.end) {
        lines.push(`    end: "${gsap.scrollTrigger.end}",`);
      }
      if (gsap.scrollTrigger.scrub !== undefined) {
        lines.push(`    scrub: ${gsap.scrollTrigger.scrub},`);
      }
      lines.push('  },');
    }

    lines.push('});');
    return lines.join('\n');
  }

  private generateLottieHTML(lottie: LottieAnimation): string {
    return `<lottie-player
  src="${lottie.path}"
  background="transparent"
  speed="1"
  style="width: 300px; height: 300px"
  ${lottie.loop ? 'loop' : ''}
  ${lottie.autoplay ? 'autoplay' : ''}
></lottie-player>`;
  }

  private generateLottieJS(lottie: LottieAnimation): string {
    return `import lottie from 'lottie-web';

const animation = lottie.loadAnimation({
  container: document.getElementById('lottie-container'),
  renderer: '${lottie.renderer || 'svg'}',
  loop: ${lottie.loop ?? true},
  autoplay: ${lottie.autoplay ?? true},
  path: '${lottie.path}'
});`;
  }

  // ============================================
  // P1-1: Framer Motion 패턴 추출 메서드
  // ============================================

  /**
   * P1-1: Extract Framer Motion animations from HTML/JSX
   */
  extractFramerMotion(): FramerMotionAnimation[] {
    const animations: FramerMotionAnimation[] = [];
    const content = this.html + '\n' + this.js;

    // Extract motion components
    const motionMatches = content.matchAll(FRAMER_MOTION_PATTERNS.motionComponent);
    for (const match of motionMatches) {
      const element = match[1];
      const fullTag = match[0];
      const props = this.parseFramerProps(fullTag);

      animations.push({
        type: 'motion-component',
        element,
        props,
      });
    }

    // Extract AnimatePresence usage
    const presenceMatches = content.matchAll(FRAMER_MOTION_PATTERNS.animatePresence);
    for (const match of presenceMatches) {
      animations.push({
        type: 'animate-presence',
        props: this.parseFramerProps(match[0]),
      });
    }

    // Extract layout animations
    const layoutMatches = content.matchAll(FRAMER_MOTION_PATTERNS.layout);
    for (const match of layoutMatches) {
      animations.push({
        type: 'layout',
        props: { layout: match[1] },
      });
    }

    // Extract gesture-based animations
    const gesturePatterns = [
      { pattern: FRAMER_MOTION_PATTERNS.whileHover, name: 'whileHover' },
      { pattern: FRAMER_MOTION_PATTERNS.whileTap, name: 'whileTap' },
      { pattern: FRAMER_MOTION_PATTERNS.whileInView, name: 'whileInView' },
      { pattern: FRAMER_MOTION_PATTERNS.whileDrag, name: 'whileDrag' },
    ];

    for (const { pattern, name } of gesturePatterns) {
      const matches = content.matchAll(pattern);
      for (const match of matches) {
        animations.push({
          type: 'gesture',
          props: { [name]: match[1] },
        });
      }
    }

    return animations;
  }

  /**
   * Parse Framer Motion props from a tag string
   */
  private parseFramerProps(tagString: string): Record<string, string | object> {
    const props: Record<string, string | object> = {};

    // Extract common animation props
    const propPatterns = [
      { name: 'initial', pattern: /initial\s*=\s*\{?\s*\{([^}]+)\}/ },
      { name: 'animate', pattern: /animate\s*=\s*\{?\s*\{([^}]+)\}/ },
      { name: 'exit', pattern: /exit\s*=\s*\{?\s*\{([^}]+)\}/ },
      { name: 'transition', pattern: /transition\s*=\s*\{?\s*\{([^}]+)\}/ },
      { name: 'variants', pattern: /variants\s*=\s*\{?\s*(\w+)\}?/ },
      { name: 'whileHover', pattern: /whileHover\s*=\s*\{?\s*\{([^}]+)\}/ },
      { name: 'whileTap', pattern: /whileTap\s*=\s*\{?\s*\{([^}]+)\}/ },
    ];

    for (const { name, pattern } of propPatterns) {
      const match = pattern.exec(tagString);
      if (match) {
        props[name] = match[1].trim();
      }
    }

    return props;
  }

  /**
   * P1-1: Convert Framer Motion to CSS keyframes
   */
  framerToCSS(animation: FramerMotionAnimation): string {
    const lines: string[] = [];

    if (animation.type === 'motion-component' && animation.props) {
      const initial = animation.props.initial as string;
      const animate = animation.props.animate as string;
      const transition = animation.props.transition as string;

      // Generate keyframes from initial -> animate
      if (initial && animate) {
        const animationName = `framer-${Date.now()}`;
        lines.push(`@keyframes ${animationName} {`);
        lines.push(`  from { ${this.parseFramerObjectToCSS(initial)} }`);
        lines.push(`  to { ${this.parseFramerObjectToCSS(animate)} }`);
        lines.push('}');
        lines.push('');

        // Generate animation class
        const duration = this.extractTransitionDuration(transition) || '0.3s';
        const easing = this.extractTransitionEasing(transition) || 'ease-out';
        lines.push(`.${animationName} {`);
        lines.push(`  animation: ${animationName} ${duration} ${easing} forwards;`);
        lines.push('}');
      }
    }

    if (animation.type === 'gesture' && animation.props) {
      // Generate hover/tap states
      for (const [propName, value] of Object.entries(animation.props)) {
        if (propName === 'whileHover') {
          lines.push('.element:hover {');
          lines.push(`  ${this.parseFramerObjectToCSS(value as string)}`);
          lines.push('}');
        } else if (propName === 'whileTap') {
          lines.push('.element:active {');
          lines.push(`  ${this.parseFramerObjectToCSS(value as string)}`);
          lines.push('}');
        }
      }
    }

    return lines.join('\n');
  }

  /**
   * Parse Framer Motion object notation to CSS
   */
  private parseFramerObjectToCSS(objectStr: string): string {
    const cssProps: string[] = [];
    // Simple parsing of key: value pairs
    const pairs = objectStr.split(',').map((p) => p.trim());

    for (const pair of pairs) {
      const [key, value] = pair.split(':').map((s) => s.trim());
      if (key && value) {
        // Convert camelCase to kebab-case
        const cssKey = key.replace(/([A-Z])/g, '-$1').toLowerCase();
        // Handle common transformations
        if (cssKey === 'x') {
          cssProps.push(`transform: translateX(${value})`);
        } else if (cssKey === 'y') {
          cssProps.push(`transform: translateY(${value})`);
        } else if (cssKey === 'scale') {
          cssProps.push(`transform: scale(${value})`);
        } else if (cssKey === 'rotate') {
          cssProps.push(`transform: rotate(${value}deg)`);
        } else {
          cssProps.push(`${cssKey}: ${value}`);
        }
      }
    }

    return cssProps.join('; ');
  }

  private extractTransitionDuration(transition?: string): string | null {
    if (!transition) return null;
    const match = /duration\s*:\s*([\d.]+)/.exec(transition);
    return match ? `${match[1]}s` : null;
  }

  private extractTransitionEasing(transition?: string): string | null {
    if (!transition) return null;
    if (/type\s*:\s*['"]spring['"]/.test(transition)) {
      return 'cubic-bezier(0.175, 0.885, 0.32, 1.275)'; // Spring approximation
    }
    const easeMatch = /ease\s*:\s*['"]([^'"]+)['"]/.exec(transition);
    return easeMatch ? easeMatch[1] : null;
  }

  /**
   * P1-1: Check if content has Framer Motion
   */
  hasFramerMotion(): boolean {
    const content = this.html + '\n' + this.js;
    return (
      FRAMER_MOTION_PATTERNS.motionComponent.test(content) ||
      FRAMER_MOTION_PATTERNS.animatePresence.test(content) ||
      /from\s+['"]framer-motion['"]/.test(content)
    );
  }
}
