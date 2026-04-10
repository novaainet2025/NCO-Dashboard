/**
import { Container, Grid, Layout, Replace, Section, Sidebar, Space, Split } from 'lucide-react';

 * NCO Web Downloader - Layout Fallback Templates
 *
 * Provides fallback HTML templates for layout patterns
 * when extraction fails or returns incomplete data.
 */

export interface LayoutTemplateOptions {
  itemCount?: number;
  columns?: number;
  gap?: string;
  maxWidth?: string;
  padding?: string;
}

/**
 * Layout template variants
 */
export const layoutTemplates = {
  /**
   * Flex row (horizontal)
   */
  flexRow: `<div class="layout-flex-row">
  <div class="layout-item">Item 1</div>
  <div class="layout-item">Item 2</div>
  <div class="layout-item">Item 3</div>
</div>`,

  /**
   * Flex column (vertical)
   */
  flexColumn: `<div class="layout-flex-column">
  <div class="layout-item">Item 1</div>
  <div class="layout-item">Item 2</div>
  <div class="layout-item">Item 3</div>
</div>`,

  /**
   * Flex wrap
   */
  flexWrap: `<div class="layout-flex-wrap">
  <div class="layout-item">Item 1</div>
  <div class="layout-item">Item 2</div>
  <div class="layout-item">Item 3</div>
  <div class="layout-item">Item 4</div>
  <div class="layout-item">Item 5</div>
  <div class="layout-item">Item 6</div>
</div>`,

  /**
   * Space between
   */
  spaceBetween: `<div class="layout-space-between">
  <div class="layout-item">Left</div>
  <div class="layout-item">Right</div>
</div>`,

  /**
   * Centered content
   */
  centered: `<div class="layout-centered">
  <div class="layout-item">Centered Content</div>
</div>`,

  /**
   * Two-column grid
   */
  grid2Col: `<div class="layout-grid-2">
  <div class="layout-item">Column 1</div>
  <div class="layout-item">Column 2</div>
</div>`,

  /**
   * Three-column grid
   */
  grid3Col: `<div class="layout-grid-3">
  <div class="layout-item">Column 1</div>
  <div class="layout-item">Column 2</div>
  <div class="layout-item">Column 3</div>
</div>`,

  /**
   * Four-column grid
   */
  grid4Col: `<div class="layout-grid-4">
  <div class="layout-item">Column 1</div>
  <div class="layout-item">Column 2</div>
  <div class="layout-item">Column 3</div>
  <div class="layout-item">Column 4</div>
</div>`,

  /**
   * Auto-fit grid
   */
  gridAutoFit: `<div class="layout-grid-auto">
  <div class="layout-item">Item 1</div>
  <div class="layout-item">Item 2</div>
  <div class="layout-item">Item 3</div>
  <div class="layout-item">Item 4</div>
  <div class="layout-item">Item 5</div>
  <div class="layout-item">Item 6</div>
</div>`,

  /**
   * Masonry-like layout
   */
  masonry: `<div class="layout-masonry">
  <div class="layout-item tall">Tall Item</div>
  <div class="layout-item">Item 2</div>
  <div class="layout-item">Item 3</div>
  <div class="layout-item tall">Another Tall</div>
  <div class="layout-item">Item 5</div>
  <div class="layout-item">Item 6</div>
</div>`,

  /**
   * Sidebar left
   */
  sidebarLeft: `<div class="layout-sidebar-left">
  <aside class="layout-sidebar">
    <nav>Sidebar Navigation</nav>
  </aside>
  <main class="layout-main">
    <p>Main content area</p>
  </main>
</div>`,

  /**
   * Sidebar right
   */
  sidebarRight: `<div class="layout-sidebar-right">
  <main class="layout-main">
    <p>Main content area</p>
  </main>
  <aside class="layout-sidebar">
    <nav>Sidebar Navigation</nav>
  </aside>
</div>`,

  /**
   * Holy grail layout
   */
  holyGrail: `<div class="layout-holy-grail">
  <header class="layout-header">Header</header>
  <div class="layout-body">
    <aside class="layout-left-sidebar">Left</aside>
    <main class="layout-main">Main Content</main>
    <aside class="layout-right-sidebar">Right</aside>
  </div>
  <footer class="layout-footer">Footer</footer>
</div>`,

  /**
   * Container (max-width centered)
   */
  container: `<div class="layout-container">
  <div class="layout-content">
    <p>Contained content with max-width</p>
  </div>
</div>`,

  /**
   * Full-width section
   */
  section: `<section class="layout-section">
  <div class="layout-container">
    <h2 class="layout-section-title">Section Title</h2>
    <p class="layout-section-content">Section content goes here.</p>
  </div>
</section>`,

  /**
   * Hero section
   */
  hero: `<section class="layout-hero">
  <div class="layout-hero-content">
    <h1 class="layout-hero-title">Hero Title</h1>
    <p class="layout-hero-subtitle">Hero subtitle or description text.</p>
    <div class="layout-hero-actions">
      <button class="layout-hero-cta">Get Started</button>
      <button class="layout-hero-secondary">Learn More</button>
    </div>
  </div>
</section>`,

  /**
   * Card grid
   */
  cardGrid: `<div class="layout-card-grid">
  <div class="layout-card">
    <h3>Card 1</h3>
    <p>Card content</p>
  </div>
  <div class="layout-card">
    <h3>Card 2</h3>
    <p>Card content</p>
  </div>
  <div class="layout-card">
    <h3>Card 3</h3>
    <p>Card content</p>
  </div>
</div>`,

  /**
   * Stack (vertical with spacing)
   */
  stack: `<div class="layout-stack">
  <div class="layout-item">Stack Item 1</div>
  <div class="layout-item">Stack Item 2</div>
  <div class="layout-item">Stack Item 3</div>
</div>`,

  /**
   * Cluster (inline items)
   */
  cluster: `<div class="layout-cluster">
  <span class="layout-tag">Tag 1</span>
  <span class="layout-tag">Tag 2</span>
  <span class="layout-tag">Tag 3</span>
  <span class="layout-tag">Tag 4</span>
  <span class="layout-tag">Tag 5</span>
</div>`,

  /**
   * Split (50/50)
   */
  split: `<div class="layout-split">
  <div class="layout-split-left">
    <h2>Left Side</h2>
    <p>Content on the left</p>
  </div>
  <div class="layout-split-right">
    <h2>Right Side</h2>
    <p>Content on the right</p>
  </div>
</div>`,

  /**
   * Media object
   */
  mediaObject: `<div class="layout-media">
  <img class="layout-media-image" src="https://via.placeholder.com/80x80" alt="Media" />
  <div class="layout-media-body">
    <h3 class="layout-media-title">Media Title</h3>
    <p class="layout-media-content">Media object content description.</p>
  </div>
</div>`,
} as const;

/**
 * Default CSS for layout templates
 */
export const layoutDefaultCSS = `
/* Layout Base Styles */
.layout-item {
  padding: 1rem;
  background-color: #f3f4f6;
  border-radius: 0.375rem;
  text-align: center;
}

/* Flex Layouts */
.layout-flex-row {
  display: flex;
  flex-direction: row;
  gap: 1rem;
}

.layout-flex-column {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.layout-flex-wrap {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
}

.layout-flex-wrap .layout-item {
  flex: 1 1 calc(33.333% - 1rem);
  min-width: 150px;
}

.layout-space-between {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.layout-centered {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 200px;
}

/* Grid Layouts */
.layout-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 1rem;
}

.layout-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 1rem;
}

.layout-grid-4 {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 1rem;
}

.layout-grid-auto {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 1rem;
}

.layout-masonry {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 1rem;
}

.layout-masonry .layout-item.tall {
  grid-row: span 2;
}

/* Sidebar Layouts */
.layout-sidebar-left,
.layout-sidebar-right {
  display: grid;
  gap: 1rem;
}

.layout-sidebar-left {
  grid-template-columns: 250px 1fr;
}

.layout-sidebar-right {
  grid-template-columns: 1fr 250px;
}

.layout-sidebar {
  background-color: #f9fafb;
  padding: 1rem;
  border-radius: 0.375rem;
}

.layout-main {
  padding: 1rem;
}

/* Holy Grail Layout */
.layout-holy-grail {
  display: grid;
  grid-template-rows: auto 1fr auto;
  min-height: 400px;
}

.layout-holy-grail .layout-body {
  display: grid;
  grid-template-columns: 200px 1fr 200px;
  gap: 1rem;
}

.layout-header,
.layout-footer {
  background-color: #374151;
  color: white;
  padding: 1rem;
  text-align: center;
}

.layout-left-sidebar,
.layout-right-sidebar {
  background-color: #f3f4f6;
  padding: 1rem;
}

/* Container */
.layout-container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 1rem;
}

.layout-content {
  padding: 2rem 0;
}

/* Section */
.layout-section {
  padding: 4rem 0;
  background-color: #f9fafb;
}

.layout-section-title {
  font-size: 2rem;
  font-weight: 700;
  margin-bottom: 1rem;
}

.layout-section-content {
  color: #6b7280;
}

/* Hero */
.layout-hero {
  min-height: 500px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  text-align: center;
  padding: 2rem;
}

.layout-hero-title {
  font-size: 3rem;
  font-weight: 700;
  margin-bottom: 1rem;
}

.layout-hero-subtitle {
  font-size: 1.25rem;
  margin-bottom: 2rem;
  opacity: 0.9;
}

.layout-hero-actions {
  display: flex;
  gap: 1rem;
  justify-content: center;
}

.layout-hero-cta {
  padding: 0.75rem 2rem;
  background-color: white;
  color: #667eea;
  border: none;
  border-radius: 0.375rem;
  font-weight: 600;
  cursor: pointer;
}

.layout-hero-secondary {
  padding: 0.75rem 2rem;
  background-color: transparent;
  color: white;
  border: 2px solid white;
  border-radius: 0.375rem;
  font-weight: 600;
  cursor: pointer;
}

/* Card Grid */
.layout-card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 1.5rem;
}

.layout-card {
  background-color: white;
  border: 1px solid #e5e7eb;
  border-radius: 0.5rem;
  padding: 1.5rem;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}

.layout-card h3 {
  margin: 0 0 0.5rem;
  font-weight: 600;
}

.layout-card p {
  margin: 0;
  color: #6b7280;
}

/* Stack */
.layout-stack {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

/* Cluster */
.layout-cluster {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.layout-tag {
  padding: 0.25rem 0.75rem;
  background-color: #e5e7eb;
  border-radius: 9999px;
  font-size: 0.875rem;
}

/* Split */
.layout-split {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 2rem;
}

.layout-split-left,
.layout-split-right {
  padding: 2rem;
}

.layout-split h2 {
  margin: 0 0 1rem;
}

.layout-split p {
  margin: 0;
  color: #6b7280;
}

/* Media Object */
.layout-media {
  display: flex;
  gap: 1rem;
  align-items: flex-start;
}

.layout-media-image {
  width: 80px;
  height: 80px;
  border-radius: 0.375rem;
  object-fit: cover;
}

.layout-media-body {
  flex: 1;
}

.layout-media-title {
  margin: 0 0 0.25rem;
  font-weight: 600;
}

.layout-media-content {
  margin: 0;
  color: #6b7280;
}

/* Responsive */
@media (max-width: 768px) {
  .layout-grid-3,
  .layout-grid-4 {
    grid-template-columns: repeat(2, 1fr);
  }

  .layout-sidebar-left,
  .layout-sidebar-right {
    grid-template-columns: 1fr;
  }

  .layout-holy-grail .layout-body {
    grid-template-columns: 1fr;
  }

  .layout-split {
    grid-template-columns: 1fr;
  }

  .layout-hero-title {
    font-size: 2rem;
  }
}

@media (max-width: 480px) {
  .layout-grid-2,
  .layout-grid-3,
  .layout-grid-4 {
    grid-template-columns: 1fr;
  }

  .layout-flex-wrap .layout-item {
    flex: 1 1 100%;
  }
}
`;

/**
 * Generate a layout template with custom options
 */
export function generateLayoutHTML(
  variant: keyof typeof layoutTemplates,
  options: LayoutTemplateOptions = {}
): string {
  const { itemCount, columns, gap, maxWidth, padding } = options;
  let html: string = layoutTemplates[variant];

  // Modify item count
  if (itemCount !== undefined) {
    // Extract base item HTML
    const itemMatch = html.match(/<div class="layout-item[^"]*">[^<]*<\/div>/);
    if (itemMatch) {
      const itemHtml = itemMatch[0];
      const items = Array.from({ length: itemCount }, (_, i) =>
        itemHtml.replace(/Item \d+/, `Item ${i + 1}`)
          .replace(/Column \d+/, `Column ${i + 1}`)
      ).join('\n  ');

      // Replace all items with new count
      html = html.replace(
        /(<div class="layout-[^"]*">)[\s\S]*?(<\/div>)$/,
        `$1\n  ${items}\n$2`
      );
    }
  }

  // Add inline styles for customization
  let style = '';
  if (gap) style += `gap: ${gap};`;
  if (maxWidth) style += `max-width: ${maxWidth};`;
  if (padding) style += `padding: ${padding};`;
  if (columns) style += `grid-template-columns: repeat(${columns}, 1fr);`;

  if (style) {
    html = html.replace(
      /class="layout-/,
      `style="${style}" class="layout-`
    );
  }

  return html;
}

export type LayoutTemplateVariant = keyof typeof layoutTemplates;
