/**
import { Image, Replace } from 'lucide-react';

 * NCO Web Downloader - Card Fallback Templates
 *
 * Provides fallback HTML templates for card components
 * when extraction fails or returns incomplete data.
 */

export interface CardTemplateOptions {
  title?: string;
  content?: string;
  imageSrc?: string;
  imageAlt?: string;
  footer?: string;
  href?: string;
}

/**
 * Card template variants
 */
export const cardTemplates = {
  /**
   * Basic card with title and content
   */
  basic: `<div class="card">
  <h3 class="card-title">Card Title</h3>
  <p class="card-content">Card content goes here. This is a basic card component.</p>
</div>`,

  /**
   * Card with image header
   */
  image: `<div class="card card-image">
  <img src="https://via.placeholder.com/400x200" alt="Card image" class="card-img" />
  <div class="card-body">
    <h3 class="card-title">Card Title</h3>
    <p class="card-content">Card content with image header.</p>
  </div>
</div>`,

  /**
   * Horizontal card layout
   */
  horizontal: `<div class="card card-horizontal">
  <img src="https://via.placeholder.com/200x200" alt="Card image" class="card-img-side" />
  <div class="card-body">
    <h3 class="card-title">Card Title</h3>
    <p class="card-content">Horizontal card layout with side image.</p>
  </div>
</div>`,

  /**
   * Card with footer
   */
  footer: `<div class="card">
  <div class="card-body">
    <h3 class="card-title">Card Title</h3>
    <p class="card-content">Card content with footer section.</p>
  </div>
  <div class="card-footer">
    <span class="card-footer-text">Footer text</span>
  </div>
</div>`,

  /**
   * Interactive/clickable card
   */
  interactive: `<a href="#" class="card card-interactive">
  <h3 class="card-title">Interactive Card</h3>
  <p class="card-content">Click anywhere on this card to navigate.</p>
  <span class="card-arrow">&rarr;</span>
</a>`,

  /**
   * Stats/metric card
   */
  stats: `<div class="card card-stats">
  <div class="card-stat-value">1,234</div>
  <div class="card-stat-label">Total Users</div>
  <div class="card-stat-change positive">+12.5%</div>
</div>`,

  /**
   * Profile card
   */
  profile: `<div class="card card-profile">
  <img src="https://via.placeholder.com/80x80" alt="Avatar" class="card-avatar" />
  <h3 class="card-name">John Doe</h3>
  <p class="card-role">Software Engineer</p>
  <div class="card-actions">
    <button class="card-action-btn">Follow</button>
    <button class="card-action-btn-secondary">Message</button>
  </div>
</div>`,

  /**
   * Pricing card
   */
  pricing: `<div class="card card-pricing">
  <h3 class="card-plan-name">Pro Plan</h3>
  <div class="card-price">
    <span class="card-price-amount">$29</span>
    <span class="card-price-period">/month</span>
  </div>
  <ul class="card-features">
    <li>Unlimited projects</li>
    <li>Priority support</li>
    <li>Advanced analytics</li>
  </ul>
  <button class="card-cta">Get Started</button>
</div>`,

  /**
   * Testimonial card
   */
  testimonial: `<div class="card card-testimonial">
  <blockquote class="card-quote">
    "This product has completely transformed how we work. Highly recommended!"
  </blockquote>
  <div class="card-author">
    <img src="https://via.placeholder.com/48x48" alt="Author" class="card-author-avatar" />
    <div class="card-author-info">
      <span class="card-author-name">Jane Smith</span>
      <span class="card-author-title">CEO, TechCorp</span>
    </div>
  </div>
</div>`,

  /**
   * Feature card
   */
  feature: `<div class="card card-feature">
  <div class="card-icon">
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
      <path d="M12 2L2 7l10 5 10-5-10-5z"/>
      <path d="M2 17l10 5 10-5"/>
      <path d="M2 12l10 5 10-5"/>
    </svg>
  </div>
  <h3 class="card-title">Feature Name</h3>
  <p class="card-content">Description of this amazing feature and its benefits.</p>
</div>`,

  /**
   * Notification card
   */
  notification: `<div class="card card-notification">
  <div class="card-notification-icon info">
    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
      <circle cx="12" cy="12" r="10"/>
      <line x1="12" y1="16" x2="12" y2="12"/>
      <line x1="12" y1="8" x2="12.01" y2="8"/>
    </svg>
  </div>
  <div class="card-notification-content">
    <h4 class="card-notification-title">Information</h4>
    <p class="card-notification-message">This is an informational notification.</p>
  </div>
  <button class="card-notification-close">&times;</button>
</div>`,
} as const;

/**
 * Default CSS for card templates
 */
export const cardDefaultCSS = `
/* Card Base Styles */
.card {
  background-color: white;
  border-radius: 0.5rem;
  border: 1px solid #e5e7eb;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  overflow: hidden;
}

.card-body {
  padding: 1rem;
}

.card-title {
  font-size: 1.125rem;
  font-weight: 600;
  margin: 0 0 0.5rem 0;
  color: #111827;
}

.card-content {
  color: #6b7280;
  margin: 0;
  line-height: 1.5;
}

/* Image Card */
.card-image .card-img {
  width: 100%;
  height: auto;
  display: block;
}

/* Horizontal Card */
.card-horizontal {
  display: flex;
  flex-direction: row;
}

.card-img-side {
  width: 200px;
  height: auto;
  object-fit: cover;
}

/* Footer Card */
.card-footer {
  padding: 0.75rem 1rem;
  background-color: #f9fafb;
  border-top: 1px solid #e5e7eb;
}

.card-footer-text {
  color: #6b7280;
  font-size: 0.875rem;
}

/* Interactive Card */
.card-interactive {
  display: block;
  text-decoration: none;
  color: inherit;
  transition: transform 0.2s, box-shadow 0.2s;
  padding: 1rem;
}

.card-interactive:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

.card-arrow {
  display: block;
  margin-top: 0.5rem;
  color: #3b82f6;
}

/* Stats Card */
.card-stats {
  padding: 1.5rem;
  text-align: center;
}

.card-stat-value {
  font-size: 2rem;
  font-weight: 700;
  color: #111827;
}

.card-stat-label {
  color: #6b7280;
  font-size: 0.875rem;
  margin-top: 0.25rem;
}

.card-stat-change {
  font-size: 0.875rem;
  margin-top: 0.5rem;
}

.card-stat-change.positive {
  color: #10b981;
}

.card-stat-change.negative {
  color: #ef4444;
}

/* Profile Card */
.card-profile {
  padding: 1.5rem;
  text-align: center;
}

.card-avatar {
  width: 80px;
  height: 80px;
  border-radius: 50%;
  margin-bottom: 1rem;
}

.card-name {
  font-size: 1.125rem;
  font-weight: 600;
  margin: 0;
}

.card-role {
  color: #6b7280;
  margin: 0.25rem 0 1rem;
}

.card-actions {
  display: flex;
  gap: 0.5rem;
  justify-content: center;
}

.card-action-btn {
  padding: 0.5rem 1rem;
  background-color: #3b82f6;
  color: white;
  border: none;
  border-radius: 0.375rem;
  cursor: pointer;
}

.card-action-btn-secondary {
  padding: 0.5rem 1rem;
  background-color: transparent;
  border: 1px solid #d1d5db;
  border-radius: 0.375rem;
  cursor: pointer;
}

/* Pricing Card */
.card-pricing {
  padding: 2rem;
  text-align: center;
}

.card-plan-name {
  font-size: 1.25rem;
  font-weight: 600;
  margin: 0 0 1rem;
}

.card-price {
  margin-bottom: 1.5rem;
}

.card-price-amount {
  font-size: 3rem;
  font-weight: 700;
}

.card-price-period {
  color: #6b7280;
}

.card-features {
  list-style: none;
  padding: 0;
  margin: 0 0 1.5rem;
  text-align: left;
}

.card-features li {
  padding: 0.5rem 0;
  border-bottom: 1px solid #e5e7eb;
}

.card-cta {
  width: 100%;
  padding: 0.75rem;
  background-color: #3b82f6;
  color: white;
  border: none;
  border-radius: 0.375rem;
  font-weight: 500;
  cursor: pointer;
}

/* Testimonial Card */
.card-testimonial {
  padding: 1.5rem;
}

.card-quote {
  font-style: italic;
  color: #374151;
  margin: 0 0 1rem;
  line-height: 1.6;
}

.card-author {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.card-author-avatar {
  width: 48px;
  height: 48px;
  border-radius: 50%;
}

.card-author-name {
  display: block;
  font-weight: 600;
}

.card-author-title {
  display: block;
  color: #6b7280;
  font-size: 0.875rem;
}

/* Feature Card */
.card-feature {
  padding: 1.5rem;
}

.card-icon {
  width: 48px;
  height: 48px;
  background-color: #eff6ff;
  border-radius: 0.5rem;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #3b82f6;
  margin-bottom: 1rem;
}

/* Notification Card */
.card-notification {
  display: flex;
  align-items: flex-start;
  padding: 1rem;
  gap: 0.75rem;
}

.card-notification-icon {
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.card-notification-icon.info {
  background-color: #dbeafe;
  color: #3b82f6;
}

.card-notification-content {
  flex: 1;
}

.card-notification-title {
  font-weight: 600;
  margin: 0 0 0.25rem;
}

.card-notification-message {
  color: #6b7280;
  margin: 0;
  font-size: 0.875rem;
}

.card-notification-close {
  background: none;
  border: none;
  font-size: 1.25rem;
  color: #9ca3af;
  cursor: pointer;
  padding: 0;
  line-height: 1;
}
`;

/**
 * Generate a card template with custom options
 */
export function generateCardHTML(
  variant: keyof typeof cardTemplates,
  options: CardTemplateOptions = {}
): string {
  const { title, content, imageSrc, imageAlt, footer, href } = options;
  let html: string = cardTemplates[variant];

  // Replace title
  if (title) {
    html = html.replace(/>Card Title</g, `>${title}<`);
    html = html.replace(/>Interactive Card</g, `>${title}<`);
    html = html.replace(/>Feature Name</g, `>${title}<`);
    html = html.replace(/>Pro Plan</g, `>${title}<`);
    html = html.replace(/>John Doe</g, `>${title}<`);
  }

  // Replace content
  if (content) {
    html = html.replace(
      /Card content[^<]*/g,
      content
    );
    html = html.replace(
      /Description of this amazing feature[^<]*/g,
      content
    );
    html = html.replace(
      /Click anywhere on this card[^<]*/g,
      content
    );
  }

  // Replace image source
  if (imageSrc) {
    html = html.replace(/https:\/\/via\.placeholder\.com\/[^"]+/g, imageSrc);
  }

  // Replace image alt
  if (imageAlt) {
    html = html.replace(/alt="[^"]*"/g, `alt="${imageAlt}"`);
  }

  // Replace footer text
  if (footer) {
    html = html.replace(/>Footer text</g, `>${footer}<`);
  }

  // Replace href
  if (href) {
    html = html.replace(/href="#"/g, `href="${href}"`);
  }

  return html;
}

export type CardTemplateVariant = keyof typeof cardTemplates;
