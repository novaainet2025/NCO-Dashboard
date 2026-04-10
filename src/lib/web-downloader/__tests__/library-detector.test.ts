/**
import { Library } from 'lucide-react';

 * Library Detector Tests
 */

import { describe, it, expect } from 'vitest';
import {
  detectLibraries,
  generateDetectionReport,
  injectCDNScripts,
  type DetectedLibrary,
} from '../library-detector';

describe('Library Detector', () => {
  describe('detectLibraries', () => {
    it('should detect GSAP from script tag', () => {
      const html = `
        <html>
          <head>
            <script src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js"></script>
          </head>
          <body></body>
        </html>
      `;

      const result = detectLibraries({ html });

      expect(result.detected).toHaveLength(1);
      expect(result.detected[0].type).toBe('gsap');
      expect(result.detected[0].version).toBe('3.12.5');
      expect(result.detected[0].detectionMethod).toBe('script-tag');
    });

    it('should detect jQuery from script tag', () => {
      const html = `
        <html>
          <head>
            <script src="https://code.jquery.com/jquery-3.7.1.min.js"></script>
          </head>
          <body></body>
        </html>
      `;

      const result = detectLibraries({ html });

      expect(result.detected).toHaveLength(1);
      expect(result.detected[0].type).toBe('jquery');
    });

    it('should detect Lottie from inline code', () => {
      const html = '<html><body></body></html>';
      const js = `
        const animation = lottie.loadAnimation({
          container: document.getElementById('lottie'),
          path: 'animation.json',
          autoplay: true
        });
      `;

      const result = detectLibraries({ html, js });

      expect(result.detected.length).toBeGreaterThan(0);
      expect(result.detected.some((d) => d.type === 'lottie')).toBe(true);
    });

    it('should detect multiple libraries', () => {
      const html = `
        <html>
          <head>
            <script src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js"></script>
            <script src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/ScrollTrigger.min.js"></script>
            <script src="https://code.jquery.com/jquery-3.7.1.min.js"></script>
          </head>
          <body></body>
        </html>
      `;

      const result = detectLibraries({ html });

      expect(result.detected.length).toBeGreaterThanOrEqual(2);
      expect(result.detected.some((d) => d.type === 'gsap')).toBe(true);
      expect(result.detected.some((d) => d.type === 'jquery')).toBe(true);
    });

    it('should detect from window objects', () => {
      const html = '<html><body></body></html>';
      const windowObjects = ['gsap', 'jQuery', '$'];

      const result = detectLibraries({ html, windowObjects });

      expect(result.detected.length).toBeGreaterThan(0);
      expect(result.detected.some((d) => d.type === 'gsap')).toBe(true);
      expect(result.detected.some((d) => d.type === 'jquery')).toBe(true);
    });
  });

  describe('NCO Library Mapping', () => {
    it('should map detected libraries to NCO Suite', () => {
      const html = `
        <html>
          <head>
            <script src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js"></script>
          </head>
          <body></body>
        </html>
      `;

      const result = detectLibraries({ html });

      expect(result.mappings).toHaveLength(1);
      expect(result.mappings[0].detected.type).toBe('gsap');
      expect(result.mappings[0].compatibility).toBe('compatible');
      expect(result.mappings[0].ncoLibrary).toBeDefined();
    });

    it('should identify libraries needing addition', () => {
      const html = '<html><body></body></html>';
      const js = `
        gsap.to('.element', { x: 100 });
      `;

      const result = detectLibraries({ html, js });

      expect(result.summary.needsAddition).toBeGreaterThan(0);
    });

    it('should detect missing recommended libraries', () => {
      const html = `
        <html>
          <head>
            <script src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js"></script>
          </head>
          <body></body>
        </html>
      `;

      const result = detectLibraries({ html });

      // GSAP이 감지되면 ScrollTrigger 등 추천 플러그인이 missing에 포함되어야 함
      expect(result.missing.length).toBeGreaterThan(0);
    });
  });

  describe('CDN Script Generation', () => {
    it('should generate CDN script tags for missing libraries', () => {
      const html = '<html><body></body></html>';
      const js = `
        gsap.to('.element', { x: 100 });
      `;

      const result = detectLibraries({ html, js });

      expect(result.cdnScriptTags.length).toBeGreaterThan(0);
      expect(result.cdnScriptTags[0]).toContain('<script');
      expect(result.cdnScriptTags[0]).toContain('src=');
    });

    it('should inject CDN scripts into HTML', () => {
      const html = `
        <html>
          <head>
            <title>Test</title>
          </head>
          <body></body>
        </html>
      `;
      const scriptTags = [
        '<script src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js"></script>',
      ];

      const result = injectCDNScripts(html, scriptTags);

      expect(result).toContain('NCO Suite');
      expect(result).toContain('gsap.min.js');
      expect(result.indexOf('gsap.min.js')).toBeLessThan(result.indexOf('</head>'));
    });
  });

  describe('Version Conflicts', () => {
    it('should detect version conflicts', () => {
      const html = `
        <html>
          <head>
            <script src="https://code.jquery.com/jquery-2.0.0.min.js"></script>
          </head>
          <body></body>
        </html>
      `;

      const result = detectLibraries({ html });

      // jQuery 2.0.0은 권장 버전(3.7.1)보다 낮으므로 충돌 경고
      expect(result.versionConflicts.length).toBeGreaterThan(0);
      expect(result.versionConflicts[0].severity).toBe('warning');
    });
  });

  describe('Detection Report', () => {
    it('should generate human-readable report', () => {
      const html = `
        <html>
          <head>
            <script src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js"></script>
            <script src="https://code.jquery.com/jquery-3.7.1.min.js"></script>
          </head>
          <body></body>
        </html>
      `;

      const result = detectLibraries({ html });
      const report = generateDetectionReport(result);

      expect(report).toContain('Library Detection Report');
      expect(report).toContain('Summary');
      expect(report).toContain('Detected Libraries');
      expect(report).toContain('GSAP');
      expect(report).toContain('jQuery');
    });
  });

  describe('Framework Detection', () => {
    it('should detect React as incompatible', () => {
      const html = '<html><body><div id="root"></div></body></html>';
      const js = `
        import React from 'react';
        import ReactDOM from 'react-dom';
      `;

      const result = detectLibraries({ html, js });

      const reactMapping = result.mappings.find((m) => m.detected.type === 'react');
      expect(reactMapping).toBeDefined();
      expect(reactMapping?.compatibility).toBe('incompatible');
      expect(reactMapping?.action).toBe('not-supported');
    });

    it('should detect Vue as incompatible', () => {
      const html = '<html><body></body></html>';
      const js = `
        import { createApp } from 'vue';
        createApp(App).mount('#app');
      `;

      const result = detectLibraries({ html, js });

      const vueMapping = result.mappings.find((m) => m.detected.type === 'vue');
      expect(vueMapping).toBeDefined();
      expect(vueMapping?.compatibility).toBe('incompatible');
    });
  });

  describe('Animation Libraries', () => {
    it('should detect GSAP ScrollTrigger plugin', () => {
      const html = `
        <html>
          <head>
            <script src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/ScrollTrigger.min.js"></script>
          </head>
          <body></body>
        </html>
      `;

      const result = detectLibraries({ html });

      expect(result.detected.some((d) => d.type === 'gsap-scrolltrigger')).toBe(true);
    });

    it('should detect Lenis smooth scroll', () => {
      const html = '<html><body></body></html>';
      const js = `
        const lenis = new Lenis({
          duration: 1.2,
          easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t))
        });
      `;

      const result = detectLibraries({ html, js });

      expect(result.detected.some((d) => d.type === 'lenis')).toBe(true);
    });

    it('should detect Locomotive Scroll', () => {
      const html = '<html><body></body></html>';
      const js = `
        const scroll = new LocomotiveScroll({
          el: document.querySelector('[data-scroll-container]'),
          smooth: true
        });
      `;

      const result = detectLibraries({ html, js });

      expect(result.detected.some((d) => d.type === 'locomotive-scroll')).toBe(true);
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty HTML', () => {
      const result = detectLibraries({ html: '' });

      expect(result.detected).toHaveLength(0);
      expect(result.mappings).toHaveLength(0);
    });

    it('should handle HTML without script tags', () => {
      const html = '<html><body><h1>Hello World</h1></body></html>';

      const result = detectLibraries({ html });

      expect(result.detected).toHaveLength(0);
    });

    it('should deduplicate libraries detected from multiple sources', () => {
      const html = `
        <html>
          <head>
            <script src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js"></script>
          </head>
          <body></body>
        </html>
      `;
      const js = `gsap.to('.element', { x: 100 });`;
      const windowObjects = ['gsap'];

      const result = detectLibraries({ html, js, windowObjects });

      // GSAP이 3가지 방법으로 감지되지만 결과는 1개만
      const gsapLibs = result.detected.filter((d) => d.type === 'gsap');
      expect(gsapLibs).toHaveLength(1);
    });

    it('should handle malformed script tags', () => {
      const html = `
        <html>
          <head>
            <script src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js>
          </head>
        </html>
      `;

      const result = detectLibraries({ html });

      // 에러 없이 정상 처리
      expect(result).toBeDefined();
    });
  });
});
