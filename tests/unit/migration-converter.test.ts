/**
 * Migration Engine Unit Test
 *
 * HTMLToReactConverter 및 CSSPreserver 단위 테스트
 */

import { describe, test, expect } from 'vitest';
import {
  HTMLToReactConverter,
  CSSPreserver,
  LegacyIslandGenerator,
} from '../../src/lib/web-downloader/migration-engine';

describe('HTMLToReactConverter', () => {
  const converter = new HTMLToReactConverter();

  test('기본 HTML 변환', () => {
    const html = `
      <div class="container">
        <h1>Hello World</h1>
        <p>This is a test</p>
      </div>
    `;

    const result = converter.convert(html, 'TestComponent');

    expect(result.success).toBe(true);
    expect(result.component).toContain('className');
    expect(result.component).not.toContain(' class=');
    expect(result.confidence).toBeGreaterThan(80);
  });

  test('속성 변환 (class → className)', () => {
    const html = '<div class="test-class" for="input1" tabindex="0"></div>';
    const result = converter.convert(html, 'AttrTest');

    expect(result.component).toContain('className="test-class"');
    expect(result.component).toContain('htmlFor="input1"');
    expect(result.component).toContain('tabIndex={0}');
  });

  test('인라인 스타일 변환', () => {
    const html = '<div style="color: red; font-size: 14px; margin-top: 10px;"></div>';
    const result = converter.convert(html, 'StyleTest');

    expect(result.component).toContain('style={');
    expect(result.component).toContain('"color":"red"');
    expect(result.component).toContain('"fontSize":"14px"');
    expect(result.component).toContain('"marginTop":"10px"');
  });

  test('이벤트 핸들러 변환', () => {
    const html = '<button onclick="handleClick()">Click me</button>';
    const result = converter.convert(html, 'EventTest');

    expect(result.component).toContain('onClick=');
    expect(result.warnings.length).toBeGreaterThan(0);
    expect(result.legacyScripts?.length).toBeGreaterThan(0);
  });

  test('self-closing 태그 처리', () => {
    const html = '<img src="test.png" alt="test"><br><input type="text">';
    const result = converter.convert(html, 'SelfClosingTest');

    expect(result.component).toContain('<img');
    expect(result.component).toContain('/>');
    expect(result.component).toContain('<br />');
    expect(result.component).toContain('<input');
  });

  test('스크립트 추출 및 Legacy Island', () => {
    const html = `
      <body>
        <div>Content</div>
        <script>console.log('inline script');</script>
        <script src="external.js"></script>
      </body>
    `;
    const result = converter.convert(html, 'ScriptTest');

    expect(result.success).toBe(true);
    expect(result.legacyScripts?.length).toBeGreaterThan(0);
    expect(result.component).toContain('useEffect');
  });

  test('Framer 속성 → motion 요소 변환', () => {
    const html = '<div data-framer-appear-id="1" class="animated">Content</div>';
    const result = converter.convert(html, 'FramerTest');

    expect(result.component).toContain('motion.div');
    expect(result.component).toContain("from 'framer-motion'");
    expect(result.component).toContain('initial=');
    expect(result.component).toContain('animate=');
  });

  test('SVG 속성 변환', () => {
    const html = `
      <svg>
        <path stroke-width="2" fill-rule="evenodd" clip-path="url(#clip)"/>
      </svg>
    `;
    const result = converter.convert(html, 'SvgTest');

    expect(result.component).toContain('strokeWidth');
    expect(result.component).toContain('fillRule');
    expect(result.component).toContain('clipPath');
  });

  test('data-* 및 aria-* 속성 보존', () => {
    const html = '<div data-testid="test" aria-label="Label" data-custom="value"></div>';
    const result = converter.convert(html, 'DataAriaTest');

    expect(result.component).toContain('data-testid="test"');
    expect(result.component).toContain('aria-label="Label"');
    expect(result.component).toContain('data-custom="value"');
  });

  test('복잡한 HTML 문서 변환', () => {
    // Note: HTMLToReactConverter.getBodyContent() only processes <body> content
    // <head> elements like <link> tags are not processed, so CSS imports must be
    // placed within the body or handled separately by the migration pipeline
    const html = `
      <!DOCTYPE html>
      <html lang="ko">
      <head>
        <title>Test Page</title>
        <link rel="stylesheet" href="styles.css">
      </head>
      <body>
        <header class="header">
          <nav>
            <a href="/" class="logo">Logo</a>
          </nav>
        </header>
        <main>
          <section class="hero" style="background-color: #f0f0f0;">
            <h1>Welcome</h1>
            <p class="subtitle">Subtitle text</p>
          </section>
        </main>
        <footer>
          <p>&copy; 2025</p>
        </footer>
        <script>
          document.addEventListener('DOMContentLoaded', function() {
            console.log('Page loaded');
          });
        </script>
      </body>
      </html>
    `;

    const result = converter.convert(html, 'ComplexPage');

    expect(result.success).toBe(true);
    expect(result.confidence).toBeGreaterThan(50);
    expect(result.component).toContain('className="header"');
    expect(result.component).toContain('className="hero"');
    expect(result.component).toContain('style={');
    // <link> in <head> is NOT processed (only body content is converted)
    // Legacy scripts from body are extracted
    expect(result.legacyScripts).toBeDefined();
  });
});

describe('CSSPreserver', () => {
  const preserver = new CSSPreserver();

  test('기본 CSS 보존', () => {
    const css = `
      .container { display: flex; }
      .header { background: #fff; }
    `;

    const result = preserver.convert(css, { strategy: 'preserve' });

    expect(result.confidence).toBeGreaterThan(80);
    expect(result.css).toContain('.container');
    expect(result.css).toContain('.header');
  });

  test('@keyframes 추출', () => {
    const css = `
      @keyframes fadeIn {
        from { opacity: 0; }
        to { opacity: 1; }
      }
      .animated { animation: fadeIn 0.3s; }
    `;

    const result = preserver.convert(css, { strategy: 'preserve' });

    expect(result.animations.length).toBeGreaterThan(0);
    expect(result.animations[0].type).toBe('css-animation');
    expect(result.animations[0].keyframes).toContain('@keyframes fadeIn');
  });

  test('CSS Modules 변환', () => {
    const css = `
      .button { background: blue; }
      .button:hover { background: darkblue; }
    `;

    const result = preserver.convert(css, { strategy: 'modules' });

    expect(result.moduleClasses).toBeDefined();
    expect(Object.keys(result.moduleClasses || {}).length).toBeGreaterThan(0);
  });
});

describe('LegacyIslandGenerator', () => {
  const generator = new LegacyIslandGenerator();

  test('Legacy Island 컴포넌트 생성', () => {
    const scripts = [
      'console.log("script 1");',
      'document.getElementById("test").innerHTML = "Hello";',
    ];

    const component = generator.generateIsland(scripts);

    expect(component).toContain("'use client'");
    expect(component).toContain('useEffect');
    expect(component).toContain('useRef');
    expect(component).toContain('createElement');
  });

  test('외부 스크립트 로더 생성', () => {
    const sources = ['/js/jquery.js', '/js/app.js'];

    const component = generator.generateExternalScriptLoader(sources);

    expect(component).toContain('next/script');
    expect(component).toContain('Script');
    expect(component).toContain('/js/jquery.js');
    expect(component).toContain('/js/app.js');
    expect(component).toContain('afterInteractive');
  });
});

// 실행용 스크립트
if (typeof window === 'undefined') {
  console.log('Running migration engine unit tests...');

  const converter = new HTMLToReactConverter();
  const preserver = new CSSPreserver();
  const generator = new LegacyIslandGenerator();

  // 간단한 테스트 실행
  const testHtml = `
    <div class="test" onclick="alert('hi')" style="color: red;">
      <span data-framer-appear-id="1">Hello</span>
      <img src="test.png" />
    </div>
    <script>console.log('test');</script>
  `;

  const result = converter.convert(testHtml, 'TestComponent');

  console.log('Conversion result:');
  console.log('  Success:', result.success);
  console.log('  Confidence:', result.confidence);
  console.log('  Warnings:', result.warnings.length);
  console.log('  Legacy Scripts:', result.legacyScripts?.length);
  console.log('  Has className:', result.component.includes('className'));
  console.log('  Has motion:', result.component.includes('motion.'));
  console.log('  Has useEffect:', result.component.includes('useEffect'));
  console.log('  Has style object:', result.component.includes('style={'));

  console.log('\nGenerated component (first 500 chars):');
  console.log(result.component.substring(0, 500));
}
