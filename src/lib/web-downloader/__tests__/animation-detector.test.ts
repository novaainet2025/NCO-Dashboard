/**
import { Framer } from 'lucide-react';

 * Animation Detector Tests
 *
 * VIBE 원칙 적용:
 * - Verify: 모든 패턴 감지 및 변환 검증
 * - Isolate: 각 테스트는 독립적으로 실행
 * - Benchmark: 효율적인 테스트 실행
 * - Eliminate: 중복 제거 및 명확한 테스트 구조
 */

import { describe, it, expect } from 'vitest';
import {
  detectAnimations,
  detectJavaScriptAnimations,
  detectCSSAnimations,
  generateFramerMotionComponent,
  type AnimationDetectionResult,
} from '../animation-detector';

describe('Animation Detector', () => {
  describe('GSAP Detection', () => {
    it('should detect gsap.to() animations', () => {
      const code = `
        gsap.to('.element', {
          opacity: 1,
          x: 100,
          duration: 1,
          ease: 'power2.out'
        });
      `;

      const result = detectJavaScriptAnimations('test.js', code);

      expect(result.library).toBe('gsap');
      expect(result.animations.length).toBeGreaterThan(0);
      expect(result.animations[0].type).toBe('gsap');
      expect(result.canConvert).toBe(true);
    });

    it('should detect gsap.from() animations', () => {
      const code = `
        gsap.from('.element', {
          opacity: 0,
          y: -50,
          duration: 0.5
        });
      `;

      const result = detectJavaScriptAnimations('test.js', code);

      expect(result.animations.some((anim) => anim.type === 'gsap')).toBe(true);
      expect(result.framerMotionSuggestions.length).toBeGreaterThan(0);
    });

    it('should detect gsap.timeline() animations', () => {
      const code = `
        const tl = gsap.timeline();
        tl.to('.element1', { x: 100 })
          .to('.element2', { y: 200 });
      `;

      const result = detectJavaScriptAnimations('test.js', code);

      expect(result.conversionComplexity).toBe('medium');
    });
  });

  describe('Lottie Detection', () => {
    it('should detect lottie.loadAnimation() calls', () => {
      const code = `
        lottie.loadAnimation({
          container: document.getElementById('lottie'),
          path: 'animation.json',
          autoplay: true,
          loop: true
        });
      `;

      const result = detectJavaScriptAnimations('test.js', code);

      expect(result.library).toBe('lottie');
      expect(result.animations.some((anim) => anim.type === 'lottie')).toBe(true);
      expect(result.canConvert).toBe(false);
      expect(result.conversionComplexity).toBe('impossible');
      expect(result.legacyIslandSuggestions.length).toBeGreaterThan(0);
    });

    it('should detect lottie method calls', () => {
      const code = `
        const anim = lottie.loadAnimation({ path: 'anim.json' });
        anim.play();
        anim.setSpeed(2);
      `;

      const result = detectJavaScriptAnimations('test.js', code);

      expect(result.animations.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe('ScrollTrigger Detection', () => {
    it('should detect ScrollTrigger.create() calls', () => {
      const code = `
        ScrollTrigger.create({
          trigger: '.element',
          start: 'top center',
          end: 'bottom center',
          scrub: true,
          pin: true
        });
      `;

      const result = detectJavaScriptAnimations('test.js', code);

      expect(result.library).toBe('scrolltrigger');
      expect(result.animations.some((anim) => anim.type === 'scrolltrigger')).toBe(true);
      expect(result.conversionComplexity).toBe('high');
      expect(result.legacyIslandSuggestions.length).toBeGreaterThan(0);
    });

    it('should detect gsap.to() with scrollTrigger option', () => {
      const code = `
        gsap.to('.element', {
          x: 500,
          scrollTrigger: {
            trigger: '.element',
            start: 'top center',
            scrub: true
          }
        });
      `;

      const result = detectJavaScriptAnimations('test.js', code);

      expect(result.animations.some((anim) => anim.type === 'scrolltrigger')).toBe(true);
    });
  });

  describe('CSS Keyframes Detection', () => {
    it('should detect @keyframes animations', () => {
      const css = `
        @keyframes fadeIn {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }

        .element {
          animation: fadeIn 1s ease-in-out;
        }
      `;

      const result = detectCSSAnimations('test.css', css);

      expect(result.library).toBe('css-keyframes');
      expect(result.animations.length).toBeGreaterThan(0);
      expect(result.animations[0].type).toBe('css-keyframes');
      expect(result.canConvert).toBe(true);
      expect(result.framerMotionSuggestions.length).toBeGreaterThan(0);
    });

    it('should parse keyframe steps correctly', () => {
      const css = `
        @keyframes slide {
          0% {
            transform: translateX(0);
          }
          50% {
            transform: translateX(100px);
          }
          100% {
            transform: translateX(200px);
          }
        }
      `;

      const result = detectCSSAnimations('test.css', css);

      const keyframeAnim = result.animations.find((anim) => anim.type === 'css-keyframes');
      expect(keyframeAnim).toBeDefined();
      if (keyframeAnim && keyframeAnim.type === 'css-keyframes') {
        expect(keyframeAnim.keyframes.length).toBe(3);
        expect(keyframeAnim.keyframes[0].offset).toBe('0%');
        expect(keyframeAnim.keyframes[2].offset).toBe('100%');
      }
    });
  });

  describe('CSS Transition Detection', () => {
    it('should detect CSS transitions', () => {
      const css = `
        .element {
          transition: opacity 0.3s ease-in-out;
        }
      `;

      const result = detectCSSAnimations('test.css', css);

      expect(result.animations.some((anim) => anim.type === 'css-transition')).toBe(true);
      expect(result.framerMotionSuggestions.length).toBeGreaterThan(0);
    });

    it('should parse transition properties correctly', () => {
      const css = `
        .element {
          transition: transform 0.5s cubic-bezier(0.4, 0, 0.2, 1) 0.1s;
        }
      `;

      const result = detectCSSAnimations('test.css', css);

      const transitionAnim = result.animations.find((anim) => anim.type === 'css-transition');
      expect(transitionAnim).toBeDefined();
      if (transitionAnim && transitionAnim.type === 'css-transition') {
        expect(transitionAnim.property).toBe('transform');
        expect(transitionAnim.duration).toBe('0.5s');
        expect(transitionAnim.delay).toBe('0.1s');
      }
    });
  });

  describe('File Extension Detection', () => {
    it('should detect JavaScript files', () => {
      const code = 'gsap.to(".element", { x: 100 });';
      const result = detectAnimations('test.js', code);

      expect(result.library).toBe('gsap');
    });

    it('should detect TypeScript files', () => {
      const code = 'gsap.to(".element", { x: 100 });';
      const result = detectAnimations('test.ts', code);

      expect(result.library).toBe('gsap');
    });

    it('should detect CSS files', () => {
      const css = '@keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }';
      const result = detectAnimations('test.css', css);

      expect(result.library).toBe('css-keyframes');
    });

    it('should handle unknown file types', () => {
      const content = 'some content';
      const result = detectAnimations('test.txt', content);

      expect(result.canConvert).toBe(false);
      expect(result.conversionComplexity).toBe('impossible');
    });
  });

  describe('Framer Motion Conversion', () => {
    it('should convert GSAP to animation to Framer Motion variant', () => {
      const code = `
        gsap.to('.element', {
          opacity: 1,
          x: 100,
          duration: 1,
          ease: 'power2.out'
        });
      `;

      const result = detectJavaScriptAnimations('test.js', code);

      expect(result.framerMotionSuggestions.length).toBeGreaterThan(0);
      const variant = result.framerMotionSuggestions[0];
      expect(variant.variants.animate).toBeDefined();
      expect(variant.transition).toBeDefined();
    });

    it('should convert CSS keyframes to Framer Motion variant', () => {
      const css = `
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
      `;

      const result = detectCSSAnimations('test.css', css);

      expect(result.framerMotionSuggestions.length).toBeGreaterThan(0);
      const variant = result.framerMotionSuggestions[0];
      expect(variant.name).toBe('fadeIn');
      expect(variant.variants.animate).toBeDefined();
    });

    it('should generate React component code', () => {
      const variant = {
        name: 'fadeIn',
        variants: {
          initial: { opacity: 0 },
          animate: { opacity: 1 },
        },
        transition: {
          duration: 1,
          ease: 'easeOut',
        },
      };

      const componentCode = generateFramerMotionComponent(variant, 'FadeInComponent');

      expect(componentCode).toContain("import { motion } from 'framer-motion'");
      expect(componentCode).toContain('FadeInComponent');
      expect(componentCode).toContain('fadeInVariants');
      expect(componentCode).toContain('motion.div');
    });
  });

  describe('Legacy Island Pattern Generation', () => {
    it('should generate legacy island for Lottie', () => {
      const code = `
        lottie.loadAnimation({
          container: document.getElementById('lottie'),
          path: 'animation.json'
        });
      `;

      const result = detectJavaScriptAnimations('test.js', code);

      expect(result.legacyIslandSuggestions.length).toBeGreaterThan(0);
      const island = result.legacyIslandSuggestions[0];
      expect(island.componentName).toContain('Lottie');
      expect(island.originalLibrary).toBe('lottie');
      expect(island.dependencies).toContain('lottie-react');
      expect(island.suggestedImplementation).toContain('Lottie');
    });

    it('should generate legacy island for ScrollTrigger', () => {
      const code = `
        ScrollTrigger.create({
          trigger: '.element',
          start: 'top center'
        });
      `;

      const result = detectJavaScriptAnimations('test.js', code);

      expect(result.legacyIslandSuggestions.length).toBeGreaterThan(0);
      const island = result.legacyIslandSuggestions[0];
      expect(island.componentName).toContain('ScrollTrigger');
      expect(island.originalLibrary).toBe('scrolltrigger');
      expect(island.suggestedImplementation).toContain('useScroll');
    });
  });

  describe('Complexity Evaluation', () => {
    it('should mark Lottie as impossible', () => {
      const code = 'lottie.loadAnimation({ path: "anim.json" });';
      const result = detectJavaScriptAnimations('test.js', code);

      expect(result.conversionComplexity).toBe('impossible');
      expect(result.canConvert).toBe(false);
    });

    it('should mark ScrollTrigger as high complexity', () => {
      const code = 'ScrollTrigger.create({ trigger: ".element" });';
      const result = detectJavaScriptAnimations('test.js', code);

      expect(result.conversionComplexity).toBe('high');
    });

    it('should mark CSS animations as low complexity', () => {
      const css = '@keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }';
      const result = detectCSSAnimations('test.css', css);

      expect(result.conversionComplexity).toBe('low');
    });

    it('should mark GSAP timeline as medium complexity', () => {
      const code = 'gsap.timeline().to(".el1", {}).to(".el2", {});';
      const result = detectJavaScriptAnimations('test.js', code);

      expect(result.conversionComplexity).toBe('medium');
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty code', () => {
      const result = detectJavaScriptAnimations('test.js', '');

      expect(result.animations.length).toBe(0);
      expect(result.framerMotionSuggestions.length).toBe(0);
    });

    it('should handle code without animations', () => {
      const code = 'const x = 10; console.log(x);';
      const result = detectJavaScriptAnimations('test.js', code);

      expect(result.animations.length).toBe(0);
    });

    it('should handle malformed CSS', () => {
      const css = '@keyframes { invalid }';
      const result = detectCSSAnimations('test.css', css);

      // Should not throw, but may return empty results
      expect(result).toBeDefined();
    });

    it('should handle multiple animations in one file', () => {
      const code = `
        gsap.to('.el1', { x: 100 });
        gsap.from('.el2', { y: 50 });
        lottie.loadAnimation({ path: 'anim.json' });
      `;

      const result = detectJavaScriptAnimations('test.js', code);

      expect(result.animations.length).toBeGreaterThan(1);
      expect(result.conversionComplexity).toBe('impossible'); // Lottie makes it impossible
    });
  });
});
