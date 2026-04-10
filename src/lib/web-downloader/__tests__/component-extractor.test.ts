/**
import { Code, Component, Section } from 'lucide-react';

 * Component Extractor Tests
 *
 * Tests for automatic component extraction functionality
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentExtractor, extractComponents } from '../component-extractor';
import type { ExtractionOptions } from '../component-extractor';

describe('ComponentExtractor', () => {
  describe('Semantic Section Detection', () => {
    it('should detect hero section', async () => {
      const html = `
        <html>
          <body>
            <section class="hero-section">
              <h1>Welcome to Our Site</h1>
              <p>This is the hero section</p>
              <button>Get Started</button>
            </section>
          </body>
        </html>
      `;

      const result = await extractComponents(html);

      expect(result.components.length).toBeGreaterThan(0);
      const hero = result.components.find((c) => c.category === 'hero');
      expect(hero).toBeDefined();
      expect(hero?.props.variables.length).toBeGreaterThan(0);
    });

    it('should detect navigation', async () => {
      const html = `
        <html>
          <body>
            <nav class="navbar">
              <ul>
                <li><a href="/">Home</a></li>
                <li><a href="/about">About</a></li>
                <li><a href="/contact">Contact</a></li>
              </ul>
            </nav>
          </body>
        </html>
      `;

      const result = await extractComponents(html);

      const nav = result.components.find((c) => c.category === 'navigation');
      expect(nav).toBeDefined();
      expect(nav?.props.variables.some((v) => v.type === 'link')).toBe(true);
    });

    it('should detect footer', async () => {
      const html = `
        <html>
          <body>
            <footer class="site-footer">
              <p>&copy; 2024 Company Name</p>
              <div class="social-links">
                <a href="#">Facebook</a>
                <a href="#">Twitter</a>
              </div>
            </footer>
          </body>
        </html>
      `;

      const result = await extractComponents(html);

      const footer = result.components.find((c) => c.category === 'footer');
      expect(footer).toBeDefined();
    });
  });

  describe('Pattern Detection', () => {
    it('should detect repeating card pattern', async () => {
      const html = `
        <html>
          <body>
            <div class="cards-container">
              <div class="card">
                <img src="image1.jpg" alt="Card 1">
                <h3>Card Title 1</h3>
                <p>Card description 1</p>
              </div>
              <div class="card">
                <img src="image2.jpg" alt="Card 2">
                <h3>Card Title 2</h3>
                <p>Card description 2</p>
              </div>
              <div class="card">
                <img src="image3.jpg" alt="Card 3">
                <h3>Card Title 3</h3>
                <p>Card description 3</p>
              </div>
            </div>
          </body>
        </html>
      `;

      const result = await extractComponents(html, {
        detectPatterns: true,
        minPatternCount: 2,
      });

      const repeating = result.components.find((c) => c.props.structure.isRepeating);
      expect(repeating).toBeDefined();
      expect(repeating?.props.structure.repeatCount).toBe(3);
      expect(repeating?.tags).toContain('repeating');
    });

    it('should detect grid patterns', async () => {
      const html = `
        <html>
          <body>
            <div class="grid">
              <div class="item">Item 1</div>
              <div class="item">Item 2</div>
              <div class="item">Item 3</div>
              <div class="item">Item 4</div>
            </div>
          </body>
        </html>
      `;

      const result = await extractComponents(html, {
        detectPatterns: true,
      });

      expect(result.patterns.length).toBeGreaterThan(0);
      const gridPattern = result.patterns.find((p) => p.type === 'grid');
      expect(gridPattern).toBeDefined();
    });
  });

  describe('Props Extraction', () => {
    it('should extract text props', async () => {
      const html = `
        <html>
          <body>
            <div class="component">
              <h1>Main Title</h1>
              <p>Description text</p>
              <button>Click Me</button>
            </div>
          </body>
        </html>
      `;

      const extractor = new ComponentExtractor(html);
      const result = extractor.extract();

      const comp = result.components[0];
      expect(comp.props.variables.some((v) => v.type === 'string')).toBe(true);
      expect(comp.props.variables.some((v) => v.defaultValue === 'Main Title')).toBe(true);
    });

    it('should extract image props', async () => {
      const html = `
        <html>
          <body>
            <div class="component">
              <img src="/images/logo.png" alt="Company Logo">
              <img src="/images/hero.jpg" alt="Hero Image">
            </div>
          </body>
        </html>
      `;

      const extractor = new ComponentExtractor(html);
      const result = extractor.extract();

      const comp = result.components[0];
      const imageProps = comp.props.variables.filter((v) => v.type === 'image');
      expect(imageProps.length).toBe(2);
      expect(imageProps[0].defaultValue.src).toContain('logo.png');
      expect(imageProps[0].defaultValue.alt).toBe('Company Logo');
    });

    it('should extract link props', async () => {
      const html = `
        <html>
          <body>
            <div class="component">
              <a href="/about">About Us</a>
              <a href="/contact">Contact</a>
            </div>
          </body>
        </html>
      `;

      const extractor = new ComponentExtractor(html);
      const result = extractor.extract();

      const comp = result.components[0];
      const linkProps = comp.props.variables.filter((v) => v.type === 'link');
      expect(linkProps.length).toBe(2);
      expect(linkProps[0].defaultValue.href).toBe('/about');
      expect(linkProps[0].defaultValue.text).toBe('About Us');
    });
  });

  describe('Complexity Calculation', () => {
    it('should calculate low complexity for simple components', async () => {
      const html = `
        <html>
          <body>
            <div class="simple">
              <p>Simple text</p>
            </div>
          </body>
        </html>
      `;

      const result = await extractComponents(html);

      const comp = result.components[0];
      expect(comp.metadata.complexity).toBeLessThanOrEqual(3);
      expect(comp.tags).toContain('simple');
    });

    it('should calculate high complexity for complex components', async () => {
      const html = `
        <html>
          <body>
            <div class="complex">
              <header>
                <nav>
                  <ul>
                    <li><a href="#">Link 1</a></li>
                    <li><a href="#">Link 2</a></li>
                  </ul>
                </nav>
              </header>
              <main>
                <section>
                  <h1>Title</h1>
                  <p>Text</p>
                  <img src="image.jpg" alt="Image">
                  <video src="video.mp4"></video>
                </section>
                <form>
                  <input type="text" name="field1">
                  <input type="email" name="field2">
                  <select name="field3">
                    <option>Option 1</option>
                    <option>Option 2</option>
                  </select>
                  <button type="submit">Submit</button>
                </form>
              </main>
              <footer>
                <p>Footer text</p>
              </footer>
            </div>
          </body>
        </html>
      `;

      const result = await extractComponents(html);

      const comp = result.components[0];
      expect(comp.metadata.complexity).toBeGreaterThan(5);
    });
  });

  describe('Deduplication', () => {
    it('should deduplicate identical components', async () => {
      const html = `
        <html>
          <body>
            <div class="card">
              <h3>Card 1</h3>
              <p>Description</p>
            </div>
            <div class="card">
              <h3>Card 2</h3>
              <p>Description</p>
            </div>
            <div class="card">
              <h3>Card 3</h3>
              <p>Description</p>
            </div>
          </body>
        </html>
      `;

      const result = await extractComponents(html, {
        detectPatterns: true,
      });

      // Should have only one unique card component
      const cards = result.components.filter((c) => c.category === 'card');
      expect(cards.length).toBe(1);
      expect(cards[0].props.structure.isRepeating).toBe(true);
    });
  });

  describe('Filtering', () => {
    it('should filter by category', async () => {
      const html = `
        <html>
          <body>
            <nav class="navbar">Nav</nav>
            <section class="hero">Hero</section>
            <footer class="footer">Footer</footer>
          </body>
        </html>
      `;

      const result = await extractComponents(html, {
        includeCategories: ['navigation', 'footer'],
      });

      expect(
        result.components.every((c) => c.category === 'navigation' || c.category === 'footer')
      ).toBe(true);
      expect(result.components.some((c) => c.category === 'hero')).toBe(false);
    });

    it('should filter by complexity', async () => {
      const html = `
        <html>
          <body>
            <div class="simple"><p>Simple</p></div>
            <div class="complex">
              <header><nav><ul><li><a href="#">Link</a></li></ul></nav></header>
              <main><section><h1>Title</h1><p>Text</p></section></main>
              <footer><p>Footer</p></footer>
            </div>
          </body>
        </html>
      `;

      const result = await extractComponents(html, {
        minComplexity: 5,
      });

      expect(result.components.every((c) => c.metadata.complexity >= 5)).toBe(true);
    });
  });

  describe('React Code Generation', () => {
    it('should generate valid React component code', async () => {
      const html = `
        <html>
          <body>
            <div class="card">
              <h3>Card Title</h3>
              <p>Card description</p>
              <button>Action</button>
            </div>
          </body>
        </html>
      `;

      const result = await extractComponents(html);

      const comp = result.components[0];
      expect(comp.reactCode).toContain('import React from');
      expect(comp.reactCode).toContain(`export interface ${comp.name}Props`);
      expect(comp.reactCode).toContain(`export const ${comp.name}`);
      expect(comp.reactCode).toContain('React.FC');
    });

    it('should include props in generated code', async () => {
      const html = `
        <html>
          <body>
            <div class="card">
              <img src="image.jpg" alt="Image">
              <h3>Title</h3>
              <a href="/link">Link</a>
            </div>
          </body>
        </html>
      `;

      const result = await extractComponents(html);

      const comp = result.components[0];
      expect(comp.reactCode).toContain('image');
      expect(comp.reactCode).toContain('string');
      expect(comp.reactCode).toContain('link');
    });
  });

  describe('Accessibility Detection', () => {
    it('should detect good accessibility', async () => {
      const html = `
        <html>
          <body>
            <section aria-label="Main content">
              <header>
                <nav aria-label="Main navigation">
                  <ul>
                    <li><a href="/">Home</a></li>
                  </ul>
                </nav>
              </header>
              <main>
                <img src="image.jpg" alt="Descriptive text">
              </main>
              <footer>Footer</footer>
            </section>
          </body>
        </html>
      `;

      const result = await extractComponents(html);

      const comp = result.components[0];
      expect(comp.metadata.accessibility.hasAltTexts).toBe(true);
      expect(comp.metadata.accessibility.hasAriaLabels).toBe(true);
      expect(comp.metadata.accessibility.hasSemanticHTML).toBe(true);
    });

    it('should detect accessibility issues', async () => {
      const html = `
        <html>
          <body>
            <div class="nav">
              <img src="image.jpg">
              <div class="content">Content</div>
            </div>
          </body>
        </html>
      `;

      const result = await extractComponents(html);

      const comp = result.components[0];
      expect(comp.metadata.accessibility.hasAltTexts).toBe(false);
      expect(comp.metadata.accessibility.hasSemanticHTML).toBe(false);
    });
  });

  describe('Statistics Generation', () => {
    it('should generate correct statistics', async () => {
      const html = `
        <html>
          <body>
            <nav class="navbar">Nav</nav>
            <section class="hero">Hero</section>
            <div class="card">Card 1</div>
            <div class="card">Card 2</div>
            <footer class="footer">Footer</footer>
          </body>
        </html>
      `;

      const result = await extractComponents(html);

      expect(result.statistics.totalComponents).toBeGreaterThan(0);
      expect(result.statistics.byCategory).toBeDefined();
      expect(result.statistics.averageComplexity).toBeGreaterThan(0);
    });
  });
});
