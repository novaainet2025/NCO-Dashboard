/**
 * Element Type Classification
 * Client-side element type classification based on HTML/name
 */

export type ElementType =
  | 'NAVIGATION'
  | 'FOOTER'
  | 'HERO'
  | 'CARD'
  | 'BUTTON'
  | 'FORM'
  | 'LIST'
  | 'IMAGE'
  | 'SECTION'
  | 'SIDEBAR'
  | 'SOCIAL'
  | 'TESTIMONIAL'
  | 'PRICING'
  | 'STATS'
  | 'HEADING'
  | 'LINK'
  | 'TEXT'
  | 'CONTAINER'
  | 'OTHER';

export const MEANINGFUL_TYPES: ElementType[] = [
  'NAVIGATION',
  'FOOTER',
  'HERO',
  'CARD',
  'BUTTON',
  'FORM',
  'LIST',
  'IMAGE',
  'SECTION',
  'SIDEBAR',
  'SOCIAL',
  'TESTIMONIAL',
  'PRICING',
  'STATS',
  'HEADING',
  'LINK',
  'TEXT',
  'CONTAINER',
];

export function classifyElementType(html: string, name: string = ''): ElementType {
  if (!html) return 'OTHER';

  const lowerHtml = html.toLowerCase();
  const lowerName = name.toLowerCase();

  // Check tag name first
  const tagMatch = lowerHtml.match(/^<(\w+)/);
  const tagName = tagMatch?.[1] || '';

  // Extract class names (case-insensitive)
  const classMatch = html.match(/class=["']([^"']*)["']/i);
  const classes = classMatch?.[1]?.toLowerCase() || '';

  // Extract data-framer-name attribute (Framer sites)
  const framerNameMatch = html.match(/data-framer-name=["']([^"']*)["']/i);
  const framerName = framerNameMatch?.[1]?.toLowerCase() || '';

  // Extract ARIA role and label
  const roleMatch = html.match(/role=["']([^"']*)["']/i);
  const ariaRole = roleMatch?.[1]?.toLowerCase() || '';
  const ariaLabelMatch = html.match(/aria-label=["']([^"']*)["']/i);
  const ariaLabel = ariaLabelMatch?.[1]?.toLowerCase() || '';

  // Combined text for matching (name + framerName + ariaLabel)
  const combinedText = `${lowerName} ${framerName} ${ariaLabel}`.toLowerCase();

  // Navigation detection (expanded)
  if (
    tagName === 'nav' ||
    ariaRole === 'navigation' ||
    ariaRole === 'banner' ||
    classes.includes('nav') ||
    classes.includes('navbar') ||
    classes.includes('menu') ||
    combinedText.includes('navigation') ||
    combinedText.includes('navbar') ||
    combinedText.includes('menu') ||
    combinedText.includes('header') ||
    framerName.includes('nav')
  ) {
    return 'NAVIGATION';
  }

  // Footer detection (expanded)
  if (
    tagName === 'footer' ||
    ariaRole === 'contentinfo' ||
    classes.includes('footer') ||
    combinedText.includes('footer')
  ) {
    return 'FOOTER';
  }

  // Hero/Banner detection (expanded)
  if (
    classes.includes('hero') ||
    classes.includes('banner') ||
    classes.includes('jumbotron') ||
    classes.includes('masthead') ||
    combinedText.includes('hero') ||
    combinedText.includes('banner') ||
    combinedText.includes('masthead') ||
    combinedText.includes('intro') ||
    (framerName.includes('top') && framerName.includes('section'))
  ) {
    return 'HERO';
  }

  // Card detection (expanded)
  if (
    ariaRole === 'article' ||
    ariaRole === 'listitem' ||
    classes.includes('card') ||
    classes.includes('tile') ||
    classes.includes('box') ||
    classes.includes('item') ||
    combinedText.includes('card') ||
    combinedText.includes('tile') ||
    combinedText.includes('project') ||
    combinedText.includes('portfolio') ||
    combinedText.includes('work item') ||
    combinedText.includes('carousel')
  ) {
    return 'CARD';
  }

  // Button detection (expanded)
  if (
    tagName === 'button' ||
    ariaRole === 'button' ||
    (tagName === 'a' && (classes.includes('btn') || classes.includes('button') || classes.includes('cta'))) ||
    classes.includes('btn') ||
    classes.includes('button') ||
    classes.includes('cta') ||
    combinedText.includes('button') ||
    combinedText.includes('btn') ||
    combinedText.includes('cta') ||
    combinedText.includes('submit') ||
    combinedText.includes('action')
  ) {
    return 'BUTTON';
  }

  // Form detection (expanded)
  if (
    tagName === 'form' ||
    ariaRole === 'form' ||
    ariaRole === 'search' ||
    classes.includes('form') ||
    classes.includes('contact') ||
    classes.includes('subscribe') ||
    combinedText.includes('form') ||
    combinedText.includes('contact') ||
    combinedText.includes('subscribe') ||
    combinedText.includes('newsletter') ||
    combinedText.includes('signup')
  ) {
    return 'FORM';
  }

  // List detection (expanded)
  if (
    tagName === 'ul' ||
    tagName === 'ol' ||
    ariaRole === 'list' ||
    classes.includes('list') ||
    combinedText.includes('list') ||
    combinedText.includes('items') ||
    combinedText.includes('links')
  ) {
    return 'LIST';
  }

  // Image/Gallery detection (expanded)
  if (
    tagName === 'img' ||
    tagName === 'figure' ||
    tagName === 'picture' ||
    ariaRole === 'img' ||
    classes.includes('gallery') ||
    classes.includes('image') ||
    classes.includes('slider') ||
    classes.includes('carousel') ||
    classes.includes('media') ||
    combinedText.includes('image') ||
    combinedText.includes('gallery') ||
    combinedText.includes('photo') ||
    combinedText.includes('picture') ||
    combinedText.includes('media') ||
    combinedText.includes('carousel')
  ) {
    return 'IMAGE';
  }

  // Section detection (expanded)
  if (
    tagName === 'section' ||
    tagName === 'article' ||
    ariaRole === 'region' ||
    classes.includes('section') ||
    combinedText.includes('section') ||
    combinedText.includes('about') ||
    combinedText.includes('services') ||
    combinedText.includes('features') ||
    combinedText.includes('content')
  ) {
    return 'SECTION';
  }

  // Sidebar detection (expanded)
  if (
    tagName === 'aside' ||
    ariaRole === 'complementary' ||
    classes.includes('sidebar') ||
    classes.includes('aside') ||
    combinedText.includes('sidebar') ||
    combinedText.includes('aside')
  ) {
    return 'SIDEBAR';
  }

  // Social links detection (expanded)
  if (
    classes.includes('social') ||
    combinedText.includes('social') ||
    combinedText.includes('follow') ||
    combinedText.includes('connect')
  ) {
    return 'SOCIAL';
  }

  // Testimonials/Reviews detection (new)
  if (
    classes.includes('testimonial') ||
    classes.includes('review') ||
    classes.includes('quote') ||
    combinedText.includes('testimonial') ||
    combinedText.includes('review') ||
    combinedText.includes('quote') ||
    combinedText.includes('feedback') ||
    combinedText.includes('client')
  ) {
    return 'TESTIMONIAL';
  }

  // Pricing detection (new)
  if (
    classes.includes('pricing') ||
    classes.includes('plan') ||
    classes.includes('price') ||
    combinedText.includes('pricing') ||
    combinedText.includes('plan') ||
    combinedText.includes('price') ||
    combinedText.includes('package') ||
    combinedText.includes('tier')
  ) {
    return 'PRICING';
  }

  // Stats/Metrics detection (new)
  if (
    classes.includes('stat') ||
    classes.includes('metric') ||
    classes.includes('counter') ||
    combinedText.includes('stat') ||
    combinedText.includes('metric') ||
    combinedText.includes('number') ||
    combinedText.includes('counter') ||
    combinedText.includes('achievement')
  ) {
    return 'STATS';
  }

  // Default based on tag
  if (tagName === 'div') return 'CONTAINER';
  if (tagName === 'span' || tagName === 'p') return 'TEXT';
  if (tagName === 'a') return 'LINK';
  if (['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].includes(tagName)) return 'HEADING';

  return 'OTHER';
}
