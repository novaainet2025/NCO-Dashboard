/**
import { Container, Images, Layout, Navigation, Video } from 'lucide-react';

import { systemLogger } from '../logger';
 * Web Downloader Preview Utilities
 *
 * 미리보기 관련 공통 유틸리티 함수들
 * - HTML 보안 처리 (XSS 방지)
 * - CSS 격리 및 리셋
 * - Webflow 클래스 완전 지원
 * - 반응형 뷰포트 지원
 */

// ============================================================================
// P0: HTML 보안 처리 (XSS 방지)
// ============================================================================

/**
 * HTML 문자열에서 위험한 스크립트 및 이벤트 핸들러 제거
 */
export interface SanitizeOptions {
  allowScripts?: boolean;
  allowEventHandlers?: boolean;
}

export function sanitizeHtml(html: string, options: SanitizeOptions = {}): string {
  if (!html) return '';

  const allowScripts = options.allowScripts === true;
  const allowEventHandlers = options.allowEventHandlers === true;

  let sanitized = html;

  if (!allowScripts) {
    // script 태그 제거
    sanitized = sanitized.replace(
      /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
      ''
    );
  }

  if (!allowEventHandlers) {
    // on* 이벤트 핸들러 제거
    sanitized = sanitized
      .replace(/\s*on\w+\s*=\s*["'][^"']*["']/gi, '')
      .replace(/\s*on\w+\s*=\s*[^\s>]*/gi, '');
  }

  return sanitized
    // javascript: URL 제거
    .replace(/href\s*=\s*["']javascript:[^"']*["']/gi, 'href="#"')
    .replace(/src\s*=\s*["']javascript:[^"']*["']/gi, 'src=""')
    // data: URL 제거 (이미지는 허용)
    .replace(/src\s*=\s*["']data:(?!image\/)[^"']*["']/gi, 'src=""')
    // SVG onload 등 제거
    .replace(/<svg[^>]*\s+on\w+\s*=\s*["'][^"']*["'][^>]*>/gi, (match) =>
      match.replace(/\s+on\w+\s*=\s*["'][^"']*["']/gi, '')
    )
    // iframe 제거 (내부에서 사용하는 것이므로 중첩 방지)
    .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '')
    // object, embed 태그 제거
    .replace(/<object\b[^<]*(?:(?!<\/object>)<[^<]*)*<\/object>/gi, '')
    .replace(/<embed\b[^>]*\/?>/gi, '');
}

// ============================================================================
// P0: CSS 격리 강화 + P2: Webflow 클래스 완전 지원
// ============================================================================

/**
 * 최소한의 CSS 리셋 (Tailwind 침투만 방지, 브라우저 기본값 유지)
 *
 * 중요: 브라우저 기본 스타일을 유지해야 원본 컴포넌트가 올바르게 렌더링됨
 */
export const CSS_FULL_RESET = `
  /* ===== 최소 리셋 (Tailwind 침투 방지만) ===== */
  *, *::before, *::after {
    box-sizing: border-box;
  }

  /* iframe 내부에서는 Tailwind 클래스가 적용되지 않도록 초기화 */
  /* 브라우저 기본 스타일은 유지 */
`;

/**
 * Webflow 공통 클래스 완전 지원
 */
export const WEBFLOW_COMMON_CLASSES = `
  /* ===== Webflow 공통 클래스 ===== */

  /* Inline & Block */
  .w-inline-block { display: inline-block; max-width: 100%; }
  .w-block { display: block; }

  /* Container */
  .w-container {
    margin-left: auto;
    margin-right: auto;
    max-width: 940px;
  }
  @media screen and (max-width: 991px) {
    .w-container { max-width: 728px; }
  }
  @media screen and (max-width: 767px) {
    .w-container { max-width: none; }
  }

  /* Row & Column */
  .w-row {
    margin-left: -10px;
    margin-right: -10px;
  }
  .w-row::before, .w-row::after {
    content: " ";
    display: table;
    grid-column-start: 1;
    grid-row-start: 1;
    grid-column-end: 2;
    grid-row-end: 2;
  }
  .w-row::after { clear: both; }
  .w-col {
    position: relative;
    float: left;
    width: 100%;
    min-height: 1px;
    padding-left: 10px;
    padding-right: 10px;
  }

  /* Clearfix */
  .w-clearfix::before, .w-clearfix::after {
    content: " ";
    display: table;
    grid-column-start: 1;
    grid-row-start: 1;
    grid-column-end: 2;
    grid-row-end: 2;
  }
  .w-clearfix::after { clear: both; }

  /* Hidden */
  .w-hidden { display: none !important; }
  .w-hidden-main { display: none !important; }
  @media screen and (max-width: 991px) {
    .w-hidden-medium { display: none !important; }
  }
  @media screen and (max-width: 767px) {
    .w-hidden-small { display: none !important; }
  }
  @media screen and (max-width: 479px) {
    .w-hidden-tiny { display: none !important; }
  }

  /* ===== Form Elements ===== */
  .w-form {
    margin: 0 0 15px;
  }
  .w-form-done {
    display: none;
    padding: 20px;
    text-align: center;
    background-color: #dddddd;
  }
  .w-form-fail {
    display: none;
    margin-top: 10px;
    padding: 10px;
    background-color: #ffdede;
  }
  .w-input, .w-select {
    display: block;
    width: 100%;
    height: 38px;
    padding: 8px 12px;
    margin-bottom: 10px;
    font-size: 14px;
    line-height: 1.42857143;
    color: #333333;
    vertical-align: middle;
    background-color: #ffffff;
    border: 1px solid #cccccc;
  }
  .w-input::placeholder {
    color: #999;
  }
  .w-input:focus, .w-select:focus {
    border-color: #3898ec;
    outline: 0;
  }
  .w-input[disabled], .w-select[disabled],
  .w-input[readonly], .w-select[readonly] {
    cursor: not-allowed;
    background-color: #eeeeee;
  }
  textarea.w-input {
    height: auto;
  }
  .w-select {
    background-color: #f3f3f3;
  }
  .w-checkbox, .w-radio {
    display: block;
    margin-bottom: 5px;
    padding-left: 20px;
  }
  .w-checkbox-input, .w-radio-input {
    margin: 4px 0 0;
    margin-top: 1px;
    margin-left: -20px;
    line-height: normal;
  }
  .w-checkbox-input--inputType-custom,
  .w-radio-input--inputType-custom {
    border-top-width: 1px;
    border-bottom-width: 1px;
    border-left-width: 1px;
    border-right-width: 1px;
    border-top-color: #ccc;
    border-bottom-color: #ccc;
    border-left-color: #ccc;
    border-right-color: #ccc;
    border-top-style: solid;
    border-bottom-style: solid;
    border-left-style: solid;
    border-right-style: solid;
    width: 12px;
    height: 12px;
    border-bottom-left-radius: 2px;
    border-bottom-right-radius: 2px;
    border-top-left-radius: 2px;
    border-top-right-radius: 2px;
  }
  .w-radio-input--inputType-custom {
    border-radius: 50%;
  }

  /* ===== Navigation ===== */
  .w-nav {
    position: relative;
    background: #dddddd;
    z-index: 1000;
  }
  .w-nav::before, .w-nav::after {
    content: " ";
    display: table;
    grid-column-start: 1;
    grid-row-start: 1;
    grid-column-end: 2;
    grid-row-end: 2;
  }
  .w-nav::after { clear: both; }
  .w-nav-brand {
    position: relative;
    float: left;
    text-decoration: none;
    color: #333333;
  }
  .w-nav-link {
    position: relative;
    display: inline-block;
    vertical-align: top;
    text-decoration: none;
    color: #222222;
    padding: 20px;
    text-align: left;
    margin-left: auto;
    margin-right: auto;
  }
  .w-nav-link.w--current {
    color: #0082f3;
  }
  .w-nav-menu {
    position: relative;
    float: right;
  }
  .w-nav-button {
    position: relative;
    float: right;
    padding: 18px;
    font-size: 24px;
    display: none;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
    tap-highlight-color: transparent;
    user-select: none;
  }
  .w-nav-overlay {
    position: absolute;
    overflow: hidden;
    display: none;
    top: 100%;
    left: 0;
    right: 0;
    width: 100%;
  }

  /* ===== Tabs ===== */
  .w-tabs {
    position: relative;
  }
  .w-tabs::before, .w-tabs::after {
    content: " ";
    display: table;
    grid-column-start: 1;
    grid-row-start: 1;
    grid-column-end: 2;
    grid-row-end: 2;
  }
  .w-tabs::after { clear: both; }
  .w-tab-menu {
    position: relative;
  }
  .w-tab-link {
    position: relative;
    display: inline-block;
    vertical-align: top;
    text-decoration: none;
    padding: 9px 30px;
    text-align: left;
    cursor: pointer;
    color: #222222;
    background-color: #dddddd;
  }
  .w-tab-link.w--current {
    background-color: #c8c8c8;
  }
  .w-tab-content {
    position: relative;
    display: block;
    overflow: hidden;
  }
  .w-tab-pane {
    position: relative;
    display: none;
  }
  .w-tab-pane.w--tab-active {
    display: block;
  }

  /* ===== Slider ===== */
  .w-slider {
    position: relative;
    height: 300px;
    text-align: center;
    background: #dddddd;
    clear: both;
    -webkit-tap-highlight-color: transparent;
    tap-highlight-color: transparent;
  }
  .w-slider-mask {
    position: relative;
    display: block;
    overflow: hidden;
    z-index: 1;
    left: 0;
    right: 0;
    height: 100%;
    white-space: nowrap;
  }
  .w-slide {
    position: relative;
    display: inline-block;
    vertical-align: top;
    width: 100%;
    height: 100%;
    white-space: normal;
    text-align: left;
  }
  .w-slider-nav {
    position: absolute;
    z-index: 2;
    top: auto;
    right: 0;
    bottom: 0;
    left: 0;
    margin: auto;
    padding-top: 10px;
    height: 40px;
    text-align: center;
    -webkit-tap-highlight-color: transparent;
    tap-highlight-color: transparent;
  }
  .w-slider-nav-invert {
    color: #fff;
  }
  .w-slider-dot {
    position: relative;
    display: inline-block;
    width: 1em;
    height: 1em;
    background-color: rgba(34, 34, 34, 0.4);
    cursor: pointer;
    margin: 0 3px 0.5em;
    transition: background-color 100ms, color 100ms;
  }
  .w-slider-dot.w--active {
    background-color: #222;
  }
  .w-slider-arrow-left, .w-slider-arrow-right {
    position: absolute;
    width: 80px;
    top: 0;
    right: 0;
    bottom: 0;
    left: 0;
    margin: auto;
    cursor: pointer;
    overflow: hidden;
    color: white;
    font-size: 40px;
    -webkit-tap-highlight-color: transparent;
    tap-highlight-color: transparent;
    user-select: none;
  }
  .w-slider-arrow-left {
    z-index: 3;
    right: auto;
  }
  .w-slider-arrow-right {
    z-index: 4;
    left: auto;
  }

  /* ===== Dropdown ===== */
  .w-dropdown {
    display: inline-block;
    position: relative;
    text-align: left;
    margin-left: auto;
    margin-right: auto;
    z-index: 900;
  }
  .w-dropdown-toggle {
    position: relative;
    vertical-align: top;
    text-decoration: none;
    color: #222222;
    padding: 20px;
    text-align: left;
    margin-left: auto;
    margin-right: auto;
    white-space: nowrap;
  }
  .w-dropdown-list {
    position: absolute;
    background: #dddddd;
    display: none;
    min-width: 100%;
  }
  .w-dropdown-list.w--open {
    display: block;
  }
  .w-dropdown-link {
    padding: 10px 20px;
    display: block;
    color: #222222;
  }

  /* ===== Lightbox ===== */
  .w-lightbox-backdrop {
    position: fixed;
    top: 0;
    right: 0;
    bottom: 0;
    left: 0;
    background: rgba(0, 0, 0, 0.9);
    cursor: auto;
    z-index: 10000;
  }
  .w-lightbox-content {
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    left: 0;
    overflow: auto;
    -webkit-overflow-scrolling: touch;
  }
  .w-lightbox-view {
    position: absolute;
    width: 100vw;
    height: 100vh;
    opacity: 0;
  }

  /* ===== Dynamic Lists ===== */
  .w-dyn-list {
    padding: 0;
    margin: 0;
    list-style: none;
  }
  .w-dyn-item {
    display: block;
  }
  .w-dyn-items {
    display: flex;
    flex-wrap: wrap;
  }
  .w-dyn-empty {
    padding: 10px;
    background-color: #dddddd;
  }
  .w-dyn-bind-empty {
    display: none !important;
  }
  .w-condition-invisible {
    display: none !important;
  }

  /* ===== Rich Text ===== */
  .w-richtext > :first-child { margin-top: 0; }
  .w-richtext > :last-child { margin-bottom: 0; }
  .w-richtext h1 { font-size: 2em; margin: 0.67em 0; }
  .w-richtext h2 { font-size: 1.5em; margin: 0.83em 0; }
  .w-richtext h3 { font-size: 1.17em; margin: 1em 0; }
  .w-richtext h4 { margin: 1.33em 0; }
  .w-richtext h5 { font-size: 0.83em; margin: 1.67em 0; }
  .w-richtext h6 { font-size: 0.67em; margin: 2.33em 0; }
  .w-richtext p { margin: 1em 0; }
  .w-richtext ul, .w-richtext ol { margin: 1em 0; padding-left: 40px; }
  .w-richtext li { margin-bottom: 0.5em; }
  .w-richtext blockquote {
    margin: 1em 0 1em 40px;
    padding-left: 20px;
    border-left: 5px solid #e2e2e2;
  }
  .w-richtext figure { margin: 1em 0; }
  .w-richtext figure img { max-width: 100%; }
  .w-richtext figcaption {
    margin-top: 0.5em;
    text-align: center;
    font-size: 0.8em;
    color: #666;
  }

  /* ===== Embed ===== */
  .w-embed { display: block; }
  .w-embed::before, .w-embed::after {
    content: " ";
    display: table;
    grid-column-start: 1;
    grid-row-start: 1;
    grid-column-end: 2;
    grid-row-end: 2;
  }
  .w-embed::after { clear: both; }

  /* ===== Video ===== */
  .w-video {
    width: 100%;
    position: relative;
    padding: 0;
  }
  .w-video iframe, .w-video object, .w-video embed {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    border: 0;
  }
  .w-video-wrapper {
    width: 100%;
    position: relative;
    padding-top: 56.25%; /* 16:9 */
  }

  /* ===== Background Video ===== */
  .w-background-video {
    position: relative;
    overflow: hidden;
    height: 500px;
    color: white;
  }
  .w-background-video > video {
    background-size: cover;
    background-position: 50% 50%;
    position: absolute;
    margin: auto;
    width: 100%;
    height: 100%;
    right: -100%;
    bottom: -100%;
    top: -100%;
    left: -100%;
    object-fit: cover;
    z-index: -100;
  }

  /* ===== Layout ===== */
  .w-layout-grid {
    display: grid;
    grid-auto-columns: 1fr;
    grid-template-columns: 1fr 1fr;
    grid-template-rows: auto auto;
    grid-row-gap: 16px;
    grid-column-gap: 16px;
  }
  .w-layout-hflex {
    display: flex;
    flex-direction: row;
    align-items: flex-start;
  }
  .w-layout-vflex {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
  }
  .w-layout-cell { flex: 0 0 auto; }
  .w-layout-blockcontainer {
    max-width: 940px;
    margin-left: auto;
    margin-right: auto;
    display: block;
  }
  @media screen and (max-width: 991px) {
    .w-layout-blockcontainer { max-width: 728px; }
  }
  @media screen and (max-width: 767px) {
    .w-layout-blockcontainer { max-width: none; }
  }
`;

/**
 * 기본 스타일 (폰트, 색상 등)
 */
export function getBaseStyles(options: {
  isDarkMode?: boolean;
  primaryColor?: string;
  fontFamily?: string;
  backgroundColor?: string;
} = {}): string {
  const {
    isDarkMode = false,
    primaryColor = '#6366f1',
    fontFamily = "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    backgroundColor,
  } = options;

  const bgColor = backgroundColor || (isDarkMode ? '#1a1a2e' : '#f8fafc');
  const textColor = isDarkMode ? '#e2e8f0' : '#1e293b';
  const cardBg = isDarkMode ? '#1e293b' : '#ffffff';
  const borderColor = isDarkMode ? '#374151' : '#e2e8f0';

  return `
    /* ===== 기본 스타일 ===== */
    html {
      font-size: 16px;
      -webkit-font-smoothing: antialiased;
      -moz-osx-font-smoothing: grayscale;
      height: 100%;
    }

    body {
      font-family: ${fontFamily};
      font-size: 16px;
      line-height: 1.6;
      color: ${textColor};
      background: ${bgColor};
      min-height: 100%;
      padding: 16px;
      margin: 0;
      position: relative;
      overflow-x: hidden;
    }

    .preview-wrapper {
      position: relative;
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
    }

    body:has(> .preview-wrapper > :only-child) .preview-wrapper {
      align-items: center;
      justify-content: center;
    }

    body {
      font-family: ${fontFamily};
      font-size: 16px;
      line-height: 1.6;
      color: ${textColor};
      background: ${bgColor};
      min-height: 100%;
      padding: 16px;
      margin: 0;
      position: relative; /* Contain absolute elements */
      overflow-x: hidden; /* Prevent horizontal scroll from overflowing elements */
    }

    /* Wrap content to ensure proper stacking and isolation */
    .preview-wrapper {
      position: relative;
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
      align-items: flex-start; /* Default align */
    }

    /* Center single elements for better presentation */
    body:has(> .preview-wrapper > :only-child) .preview-wrapper {
      align-items: center;
      justify-content: center;
    }

    /* Typography */
    h1, h2, h3, h4, h5, h6 {
      font-weight: 600;
      line-height: 1.3;
      color: ${isDarkMode ? '#f8fafc' : '#0f172a'};
      margin-bottom: 0.5em;
    }
    h1 { font-size: 2.5rem; }
    h2 { font-size: 2rem; }
    h3 { font-size: 1.5rem; }
    h4 { font-size: 1.25rem; }
    h5 { font-size: 1rem; }
    h6 { font-size: 0.875rem; }

    p {
      margin-bottom: 1em;
      line-height: 1.6;
    }

    /* Links */
    a {
      color: ${primaryColor};
      text-decoration: none;
      transition: color 0.2s;
    }
    a:hover {
      text-decoration: underline;
    }

    /* Images */
    img {
      max-width: 100%;
      height: auto;
      display: block;
      border-radius: 8px;
    }

    /* Buttons */
    button, .button, .btn, .w-button,
    [class*="button"]:not(body),
    [class*="btn"]:not(body) {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 12px 24px;
      background: ${isDarkMode ? `linear-gradient(135deg, ${primaryColor} 0%, #8b5cf6 100%)` : primaryColor};
      color: white !important;
      text-decoration: none !important;
      border-radius: 8px;
      font-weight: 500;
      font-size: 14px;
      border: none;
      cursor: pointer;
      transition: all 0.2s ease;
      gap: 8px;
    }
    button:hover, .button:hover, .btn:hover, .w-button:hover,
    [class*="button"]:hover:not(body),
    [class*="btn"]:hover:not(body) {
      transform: translateY(-2px);
      box-shadow: 0 4px 12px rgba(99, 102, 241, 0.4);
    }

    /* Forms */
    input, select, textarea {
      display: block;
      width: 100%;
      padding: 10px 14px;
      font-size: 14px;
      line-height: 1.5;
      color: ${textColor};
      background: ${isDarkMode ? '#374151' : '#ffffff'};
      border: 1px solid ${borderColor};
      border-radius: 6px;
      transition: border-color 0.2s, box-shadow 0.2s;
    }
    input:focus, select:focus, textarea:focus {
      outline: none;
      border-color: ${primaryColor};
      box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.2);
    }
    input::placeholder, textarea::placeholder {
      color: ${isDarkMode ? '#9ca3af' : '#94a3b8'};
    }

    /* Cards */
    [class*="card"] {
      background: ${cardBg};
      border-radius: 12px;
      padding: 20px;
      box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
      border: 1px solid ${borderColor};
    }

    /* Navigation */
    nav, .navbar, .w-nav {
      display: flex;
      align-items: center;
      padding: 12px 24px;
      background: ${isDarkMode ? '#1e1e2e' : '#ffffff'};
      border-radius: 8px;
    }
    .nav-link, .w-nav-link {
      color: ${isDarkMode ? '#e2e8f0' : '#64748b'};
      text-decoration: none;
      padding: 8px 16px;
      font-size: 14px;
      transition: color 0.2s;
    }
    .nav-link:hover, .w-nav-link:hover {
      color: ${primaryColor};
    }

    /* Social Links */
    [class*="social-link"], .social-link {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      color: ${primaryColor};
      text-decoration: none;
      padding: 8px;
    }
    [class*="social"] {
      display: flex;
      gap: 12px;
      align-items: center;
    }

    /* Tabs */
    [class*="tab-link"], .tab-link {
      padding: 12px 20px;
      background: ${isDarkMode ? '#374151' : '#f1f5f9'};
      color: ${isDarkMode ? '#e2e8f0' : '#64748b'};
      text-decoration: none;
      border-radius: 8px 8px 0 0;
      cursor: pointer;
      transition: background 0.2s;
    }
    [class*="tab-link"]:hover, .tab-link:hover {
      background: ${isDarkMode ? '#4b5563' : '#e2e8f0'};
    }
    [class*="tab-link"].active, .tab-link.active,
    [class*="tab-link"].w--current, .tab-link.w--current {
      background: ${primaryColor};
      color: white;
    }

    /* Lists */
    ul, ol {
      padding-left: 1.5em;
      margin-bottom: 1em;
    }
    li {
      margin-bottom: 0.5em;
    }

    /* Utilities */
    .flex { display: flex; }
    .flex-wrap { flex-wrap: wrap; }
    .items-center { align-items: center; }
    .justify-center { justify-content: center; }
    .gap-2 { gap: 8px; }
    .gap-4 { gap: 16px; }
    .text-center { text-align: center; }
  `;
}

// ============================================================================
// P3: 반응형 미리보기 지원
// ============================================================================

export type Viewport = 'desktop' | 'tablet' | 'mobile';

export interface ViewportDimensions {
  width: number;
  height: number;
}

/**
 * 뷰포트 타입별 크기 반환
 */
export function getViewportDimensions(viewport: Viewport): ViewportDimensions {
  switch (viewport) {
    case 'desktop':
      return { width: 1440, height: 900 };
    case 'tablet':
      return { width: 768, height: 1024 };
    case 'mobile':
      return { width: 375, height: 667 };
    default:
      return { width: 1440, height: 900 };
  }
}

/**
 * 뷰포트에 맞는 meta 태그 생성
 */
export function getViewportMeta(viewport: Viewport): string {
  const { width } = getViewportDimensions(viewport);
  return `<meta name="viewport" content="width=${width}, initial-scale=1.0">`;
}

// ============================================================================
// 미리보기 HTML 생성 (통합)
// ============================================================================

export interface PreviewOptions {
  html: string;
  css: string;
  isDarkMode?: boolean;
  viewport?: Viewport;
  primaryColor?: string;
  fontFamily?: string;
  backgroundColor?: string;
  additionalCss?: string;
  /** Inline JS for preview */
  js?: string;
  /** 원본 사이트 URL - base 태그 및 외부 리소스 로드에 사용 */
  sourceUrl?: string;
  /** 다운로드된 태스크 ID - 로컬 CSS 파일 로드에 사용 */
  taskId?: string;
  /** 추가 CSS 파일 경로들 */
  cssFiles?: string[];
  /** 추가 JS 파일 경로들 */
  scriptFiles?: string[];
  /** Allow inline scripts in HTML */
  allowScripts?: boolean;
  /** Allow inline event handlers in HTML */
  allowEventHandlers?: boolean;
}

/**
 * 안전하고 격리된 미리보기 HTML 생성
 *
 * CSS 적용 순서:
 * 1. 최소 리셋 (box-sizing만)
 * 2. Webflow 공통 클래스 (폴백용)
 * 3. 기본 스타일 (원본 CSS가 없을 때만 적용되는 폴백)
 * 4. 원본 컴포넌트 CSS (최우선)
 */
export function generatePreviewHtml(options: PreviewOptions): string {
  const {
    html,
    css,
    isDarkMode = false,
    viewport = 'desktop',
    primaryColor,
    fontFamily,
    backgroundColor,
    additionalCss = '',
    js = '',
    sourceUrl,
    taskId,
    cssFiles = [],
    scriptFiles = [],
    allowScripts = false,
    allowEventHandlers = false,
  } = options;

  // HTML 보안 처리
  let sanitizedHtml = sanitizeHtml(html, { allowScripts, allowEventHandlers });

  // [P16] Resolve relative asset paths to absolute proxy URLs for fidelity
  if (taskId) {
    const proxyBase = `/api/downloader/preview/${taskId}/`;
    sanitizedHtml = sanitizedHtml.replace(/(src|href)=["'](?!http|https|data:|mailto:|#)([^"']+)["']/gi, (match, attr, path) => {
      const cleanPath = path.startsWith('/') ? path.slice(1) : path;
      return `${attr}="${proxyBase}${cleanPath}"`;
    });

    // Also fix background-image URLs in style attributes
    sanitizedHtml = sanitizedHtml.replace(/style=["']([^"']*background-image\s*:\s*url\(['"]?)(?!http|https|data:)([^'")]*)(['"]?\)[^"']*)["']/gi, (match, prefix, path, suffix) => {
      const cleanPath = path.startsWith('/') ? path.slice(1) : path;
      return `style="${prefix}${proxyBase}${cleanPath}${suffix}"`;
    });
  }

  // 원본 CSS가 실제 스타일을 포함하는지 확인 (/* styles */ 같은 placeholder 제외)
  const cssWithoutComments = (css || '').replace(/\/\*[\s\S]*?\*\//g, '').trim();
  const hasOriginalCss = cssWithoutComments.length > 20 && !cssWithoutComments.match(/^\s*\.\S+\s*\{\s*\}\s*$/gm);

  let processedCss = css || '';

  // [P16] Resolve relative asset paths in CSS
  if (taskId) {
    const proxyBase = `/api/downloader/preview/${taskId}/`;
    processedCss = processedCss.replace(/url\(['"]?(?!http|https|data:)([^'")]+)['"]?\)/gi, (match, path) => {
      const cleanPath = path.startsWith('/') ? path.slice(1) : path;
      return `url("${proxyBase}${cleanPath}")`;
    });
  }

  // base 태그 생성 (원본 URL 또는 로컬 preview 경로)
  let baseTag = '';
  if (taskId) {
    // 로컬 다운로드된 파일 사용
    baseTag = `<base href="/api/downloader/preview/${taskId}/">`;
  } else if (sourceUrl) {
    // 원본 사이트 URL 사용
    try {
      const url = new URL(sourceUrl);
      baseTag = `<base href="${url.origin}/">`;
    } catch {
      // Invalid URL, skip base tag
    }
  }

  // 외부 CSS 파일 링크 생성
  const cssLinks = cssFiles.map(file => {
    if (taskId) {
      return `<link rel="stylesheet" href="/api/downloader/preview/${taskId}/${file}">`;
    }
    return `<link rel="stylesheet" href="${file}">`;
  }).join('\n        ');

  const scriptLinks = scriptFiles.map(file => {
    if (taskId) {
      return `<script src="/api/downloader/preview/${taskId}/${file}"></script>`;
    }
    return `<script src="${file}"></script>`;
  }).join('\n        ');

  // Inject NCO Animation Fix Script (Safe MutationObserver)
  const ncoAnimationFix = `
    <script>
      (function() {
        // Safe MutationObserver wrapper to prevent errors
        const OriginalMutationObserver = window.MutationObserver;
        window.MutationObserver = function(callback) {
          const observer = new OriginalMutationObserver(callback);
          const originalObserve = observer.observe.bind(observer);
          observer.observe = function(target, options) {
            if (target && target instanceof Node) {
              return originalObserve(target, options);
            } else {
              systemLogger.warn('[NCO Preview] MutationObserver: Target is not a Node, skipping observe.', target);
            }
          };
          return observer;
        };
      })();
    </script>
  `;

  return `
    <!DOCTYPE html>
    <html lang="ko">
      <head>
        <meta charset="UTF-8">
        ${getViewportMeta(viewport)}
        ${baseTag}
        ${cssLinks}
        ${scriptLinks}
        ${ncoAnimationFix}
        <style>
          ${CSS_FULL_RESET}
          ${WEBFLOW_COMMON_CLASSES}

          /* 기본 스타일 - 인라인 스타일 우선 */
          html { font-size: 16px; }
          body {
            font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            font-size: 14px;
            line-height: 1.5;
            padding: 16px;
            margin: 0;
            background: ${isDarkMode ? '#1a1a2e' : '#ffffff'};
            color: ${isDarkMode ? '#e2e8f0' : '#1e293b'};
          }
          /* 인라인 스타일이 우선하도록 낮은 특이성 유지 */
          a { color: inherit; }
          img { max-width: 100%; height: auto; }
          ${hasOriginalCss ? '' : getBaseStyles({ isDarkMode, primaryColor, fontFamily, backgroundColor })}

          /* ===== 원본 컴포넌트 CSS (최우선) ===== */
          ${processedCss || ''}

          /* 추가 CSS */
          ${additionalCss}
        </style>
      </head>
      <body>
        <div class="preview-wrapper">
          ${sanitizedHtml || '<div style="text-align:center;color:#666;padding:20px;">미리보기할 HTML이 없습니다</div>'}
        </div>
        ${js ? `<script>${js}</script>` : ''}
      </body>
    </html>
  `;
}

/**
 * 카드/썸네일용 간소화된 미리보기 HTML 생성
 */
export function generateThumbnailPreviewHtml(html: string, css: string): string {
  const sanitizedHtml = sanitizeHtml(html);

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <style>
          * { box-sizing: border-box; margin: 0; padding: 0; }
          body {
            font-family: system-ui, -apple-system, sans-serif;
            font-size: 12px;
            line-height: 1.4;
            background: #f8fafc;
            color: #1e293b;
            min-height: 100%;
            padding: 8px;
            display: flex;
            align-items: center;
            justify-content: center;
            flex-wrap: wrap;
            gap: 4px;
          }

          /* 간소화된 Webflow 클래스 */
          .w-inline-block { display: inline-block; }
          .w-button, [class*="button"], [class*="btn"] {
            background: linear-gradient(135deg, #6366f1, #8b5cf6);
            color: white !important;
            padding: 8px 16px;
            border-radius: 6px;
            border: none;
            font-weight: 500;
            font-size: 12px;
            cursor: pointer;
            text-decoration: none;
            display: inline-flex;
            align-items: center;
          }
          .w-nav, .navbar, nav {
            display: flex;
            align-items: center;
            padding: 8px 12px;
            background: #1e1e2e;
            border-radius: 6px;
            width: 100%;
          }
          .nav-link, .w-nav-link {
            color: #e2e8f0;
            padding: 4px 8px;
            font-size: 11px;
            text-decoration: none;
          }
          a { color: #6366f1; text-decoration: none; }
          img { max-width: 100%; height: auto; border-radius: 4px; }
          h1, h2, h3, h4 { color: #0f172a; font-weight: 600; }
          input, select, textarea {
            background: white;
            border: 1px solid #e2e8f0;
            padding: 6px 10px;
            border-radius: 4px;
            font-size: 12px;
          }
          [class*="card"] {
            background: white;
            border: 1px solid #e2e8f0;
            border-radius: 8px;
            padding: 12px;
            box-shadow: 0 1px 3px rgba(0,0,0,0.1);
          }
          [class*="social"] { display: flex; gap: 8px; align-items: center; }
          [class*="tab"] {
            padding: 8px 12px;
            background: #f1f5f9;
            border-radius: 4px;
            cursor: pointer;
          }

          /* 원본 CSS */
          ${css || ''}
        </style>
      </head>
      <body>${sanitizedHtml}</body>
    </html>
  `;
}

// ============================================================================
// P3: Error Boundary 지원용 컴포넌트
// ============================================================================

/**
 * 미리보기 에러 폴백 HTML
 */
export function getPreviewErrorFallback(error?: string): string {
  return `
    <!DOCTYPE html>
    <html>
      <head>
        <style>
          * { box-sizing: border-box; margin: 0; padding: 0; }
          body {
            font-family: system-ui, sans-serif;
            display: flex;
            align-items: center;
            justify-content: center;
            min-height: 100%;
            padding: 20px;
            background: #fef2f2;
            color: #991b1b;
          }
          .error-container {
            text-align: center;
            padding: 24px;
            background: white;
            border-radius: 8px;
            border: 1px solid #fecaca;
            max-width: 400px;
          }
          .error-icon {
            font-size: 32px;
            margin-bottom: 12px;
          }
          .error-title {
            font-weight: 600;
            margin-bottom: 8px;
          }
          .error-message {
            font-size: 14px;
            color: #dc2626;
          }
        </style>
      </head>
      <body>
        <div class="error-container">
          <div class="error-icon">⚠️</div>
          <div class="error-title">미리보기 렌더링 실패</div>
          <div class="error-message">${error || '컴포넌트를 렌더링하는 중 오류가 발생했습니다.'}</div>
        </div>
      </body>
    </html>
  `;
}

export default {
  sanitizeHtml,
  CSS_FULL_RESET,
  WEBFLOW_COMMON_CLASSES,
  getBaseStyles,
  getViewportDimensions,
  getViewportMeta,
  generatePreviewHtml,
  generateThumbnailPreviewHtml,
  getPreviewErrorFallback,
};
