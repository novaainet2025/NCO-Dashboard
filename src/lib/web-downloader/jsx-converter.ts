/**
import { Framer } from 'lucide-react';

import { systemLogger } from '../logger';
 * JSX Converter - HTML to JSX/TSX Transformation
 *
 * Full JSX 변환을 위한 핵심 모듈
 * - HTML 속성 → JSX 속성 변환
 * - style 문자열 → 객체 변환
 * - 이벤트 핸들러 케이싱
 * - SVG 속성 처리
 */

// ============================================
// Types
// ============================================

export interface JSXConvertOptions {
  /** 컴포넌트 이름 (기본: Page) */
  componentName?: string;
  /** TypeScript 사용 여부 */
  typescript?: boolean;
  /** 'use client' 지시어 추가 */
  useClient?: boolean;
  /** CSS Modules 사용 */
  cssModules?: boolean;
  /** 이미지 최적화 (next/image) */
  optimizeImages?: boolean;
  /** 폰트 최적화 (next/font) */
  optimizeFonts?: boolean;
  /** 디버그 모드 */
  debug?: boolean;
}

export interface ConversionResult {
  /** 변환된 JSX/TSX 코드 */
  code: string;
  /** 추출된 CSS */
  css: string;
  /** 필요한 import 문 */
  imports: string[];
  /** 변환 통계 */
  stats: ConversionStats;
  /** 경고 목록 */
  warnings: string[];
  /** 에러 목록 */
  errors: string[];
}

export interface ConversionStats {
  /** 총 요소 수 */
  totalElements: number;
  /** class → className 변환 수 */
  classToClassName: number;
  /** style 문자열 → 객체 변환 수 */
  styleStringToObject: number;
  /** 이벤트 핸들러 변환 수 */
  eventHandlers: number;
  /** SVG 속성 변환 수 */
  svgAttributes: number;
  /** HTML 주석 → JSX 주석 변환 수 */
  commentsConverted: number;
  /** boolean 속성 변환 수 */
  booleanAttributes: number;
}

// ============================================
// Attribute Mappings
// ============================================

/** HTML → JSX 속성 매핑 */
const ATTRIBUTE_MAP: Record<string, string> = {
  class: 'className',
  for: 'htmlFor',
  tabindex: 'tabIndex',
  readonly: 'readOnly',
  maxlength: 'maxLength',
  minlength: 'minLength',
  colspan: 'colSpan',
  rowspan: 'rowSpan',
  cellpadding: 'cellPadding',
  cellspacing: 'cellSpacing',
  frameborder: 'frameBorder',
  allowfullscreen: 'allowFullScreen',
  autocomplete: 'autoComplete',
  autofocus: 'autoFocus',
  autoplay: 'autoPlay',
  enctype: 'encType',
  formaction: 'formAction',
  formenctype: 'formEncType',
  formmethod: 'formMethod',
  formnovalidate: 'formNoValidate',
  formtarget: 'formTarget',
  novalidate: 'noValidate',
  crossorigin: 'crossOrigin',
  datetime: 'dateTime',
  srclang: 'srcLang',
  srcset: 'srcSet',
  usemap: 'useMap',
  charset: 'charSet',
  httpequiv: 'httpEquiv',
  'http-equiv': 'httpEquiv',
  acceptcharset: 'acceptCharset',
  'accept-charset': 'acceptCharset',
  accesskey: 'accessKey',
  contenteditable: 'contentEditable',
  contextmenu: 'contextMenu',
  spellcheck: 'spellCheck',
  inputmode: 'inputMode',
  controlslist: 'controlsList',
  playsinline: 'playsInline',
  disablepictureinpicture: 'disablePictureInPicture',
  disableremoteplayback: 'disableRemotePlayback',
};

/** SVG 속성 매핑 */
const SVG_ATTRIBUTE_MAP: Record<string, string> = {
  'xlink:href': 'xlinkHref',
  'xlink:title': 'xlinkTitle',
  'xlink:show': 'xlinkShow',
  'xlink:role': 'xlinkRole',
  'xlink:arcrole': 'xlinkArcrole',
  'xlink:actuate': 'xlinkActuate',
  'xlink:type': 'xlinkType',
  'xml:base': 'xmlBase',
  'xml:lang': 'xmlLang',
  'xml:space': 'xmlSpace',
  'fill-rule': 'fillRule',
  'clip-rule': 'clipRule',
  'stroke-width': 'strokeWidth',
  'stroke-linecap': 'strokeLinecap',
  'stroke-linejoin': 'strokeLinejoin',
  'stroke-dasharray': 'strokeDasharray',
  'stroke-dashoffset': 'strokeDashoffset',
  'stroke-miterlimit': 'strokeMiterlimit',
  'stroke-opacity': 'strokeOpacity',
  'fill-opacity': 'fillOpacity',
  'font-family': 'fontFamily',
  'font-size': 'fontSize',
  'font-weight': 'fontWeight',
  'font-style': 'fontStyle',
  'text-anchor': 'textAnchor',
  'text-decoration': 'textDecoration',
  'dominant-baseline': 'dominantBaseline',
  'alignment-baseline': 'alignmentBaseline',
  'baseline-shift': 'baselineShift',
  'stop-color': 'stopColor',
  'stop-opacity': 'stopOpacity',
  'color-interpolation': 'colorInterpolation',
  'color-interpolation-filters': 'colorInterpolationFilters',
  'flood-color': 'floodColor',
  'flood-opacity': 'floodOpacity',
  'lighting-color': 'lightingColor',
  'marker-start': 'markerStart',
  'marker-mid': 'markerMid',
  'marker-end': 'markerEnd',
  'paint-order': 'paintOrder',
  'vector-effect': 'vectorEffect',
  'shape-rendering': 'shapeRendering',
  'image-rendering': 'imageRendering',
  'color-profile': 'colorProfile',
  'glyph-ref': 'glyphRef',
  'vert-adv-y': 'vertAdvY',
  'vert-origin-x': 'vertOriginX',
  'vert-origin-y': 'vertOriginY',
  'horiz-adv-x': 'horizAdvX',
  'horiz-origin-x': 'horizOriginX',
  'horiz-origin-y': 'horizOriginY',
  'clip-path': 'clipPath',
  'enable-background': 'enableBackground',
  viewbox: 'viewBox',
  preserveaspectratio: 'preserveAspectRatio',
  patternunits: 'patternUnits',
  patterncontentunits: 'patternContentUnits',
  patterntransform: 'patternTransform',
  gradientunits: 'gradientUnits',
  gradienttransform: 'gradientTransform',
  spreadmethod: 'spreadMethod',
  filterunits: 'filterUnits',
  primitiveunits: 'primitiveUnits',
  maskcontentunits: 'maskContentUnits',
  maskunits: 'maskUnits',
  clippathunits: 'clipPathUnits',
};

/** 이벤트 핸들러 매핑 */
const EVENT_HANDLER_MAP: Record<string, string> = {
  onclick: 'onClick',
  ondblclick: 'onDoubleClick',
  onmousedown: 'onMouseDown',
  onmouseup: 'onMouseUp',
  onmousemove: 'onMouseMove',
  onmouseenter: 'onMouseEnter',
  onmouseleave: 'onMouseLeave',
  onmouseover: 'onMouseOver',
  onmouseout: 'onMouseOut',
  onkeydown: 'onKeyDown',
  onkeyup: 'onKeyUp',
  onkeypress: 'onKeyPress',
  onfocus: 'onFocus',
  onblur: 'onBlur',
  onchange: 'onChange',
  oninput: 'onInput',
  onsubmit: 'onSubmit',
  onreset: 'onReset',
  onscroll: 'onScroll',
  onwheel: 'onWheel',
  ondrag: 'onDrag',
  ondragstart: 'onDragStart',
  ondragend: 'onDragEnd',
  ondragenter: 'onDragEnter',
  ondragleave: 'onDragLeave',
  ondragover: 'onDragOver',
  ondrop: 'onDrop',
  ontouchstart: 'onTouchStart',
  ontouchmove: 'onTouchMove',
  ontouchend: 'onTouchEnd',
  ontouchcancel: 'onTouchCancel',
  onload: 'onLoad',
  onerror: 'onError',
  onanimationstart: 'onAnimationStart',
  onanimationend: 'onAnimationEnd',
  onanimationiteration: 'onAnimationIteration',
  ontransitionend: 'onTransitionEnd',
  oncontextmenu: 'onContextMenu',
  oncopy: 'onCopy',
  oncut: 'onCut',
  onpaste: 'onPaste',
  onselect: 'onSelect',
  onpointerdown: 'onPointerDown',
  onpointermove: 'onPointerMove',
  onpointerup: 'onPointerUp',
  onpointercancel: 'onPointerCancel',
  onpointerenter: 'onPointerEnter',
  onpointerleave: 'onPointerLeave',
  onpointerover: 'onPointerOver',
  onpointerout: 'onPointerOut',
  ongotpointercapture: 'onGotPointerCapture',
  onlostpointercapture: 'onLostPointerCapture',
};

/** Boolean 속성 목록 */
const BOOLEAN_ATTRIBUTES = new Set([
  'checked',
  'disabled',
  'selected',
  'readonly',
  'multiple',
  'hidden',
  'required',
  'autofocus',
  'autoplay',
  'controls',
  'loop',
  'muted',
  'default',
  'defer',
  'async',
  'novalidate',
  'formnovalidate',
  'open',
  'reversed',
  'scoped',
  'seamless',
  'allowfullscreen',
  'itemscope',
  'nomodule',
  'playsinline',
  'disablepictureinpicture',
  'disableremoteplayback',
]);

/** Framer 전용 속성 - 제거해야 함 */
const FRAMER_ATTRIBUTES_TO_REMOVE = new Set([
  'parentsize',
  '_constraints',
  'rotation',
  'shadows',
  'data-framer-component-type',
  'data-framer-cursor',
]);

/** 속성명 변환 맵 (소문자 → data- 속성) */
const CUSTOM_ATTRIBUTE_MAP: Record<string, string> = {
  routeid: 'data-routeid',
};

// ============================================
// Style Parser
// ============================================

/**
 * CSS 속성명을 camelCase로 변환
 */
function kebabToCamel(str: string): string {
  return str.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
}

/**
 * style 문자열을 객체로 변환
 */
export function parseStyleString(styleStr: string): Record<string, string> {
  const result: Record<string, string> = {};

  if (!styleStr || typeof styleStr !== 'string') {
    return result;
  }

  // 세미콜론으로 분리하되, url() 내부의 세미콜론은 보존
  const declarations = styleStr.split(/;(?![^(]*\))/);

  for (const declaration of declarations) {
    const trimmed = declaration.trim();
    if (!trimmed) continue;

    // 콜론으로 분리 (첫 번째 콜론만)
    const colonIndex = trimmed.indexOf(':');
    if (colonIndex === -1) continue;

    const property = trimmed.slice(0, colonIndex).trim();
    let value = trimmed.slice(colonIndex + 1).trim();

    if (!property || !value) continue;

    // CSS 변수 처리
    if (property.startsWith('--')) {
      result[property] = value;
      continue;
    }

    // Framer 내부 CSS 변수 (-로 시작하는 비표준 변수) 처리
    // -ExtractedR6o4lv, -FramerLinkTextColor 등
    if (property.startsWith('-') && !property.startsWith('--')) {
      // 표준 CSS 변수로 변환 (-- 접두사 추가)
      const cssVarName = '-' + property; // -X → --X
      result[cssVarName] = value;
      continue;
    }

    // !important 처리 (React에서는 지원하지 않으므로 경고)
    if (value.includes('!important')) {
      value = value.replace(/\s*!important\s*/g, '');
    }

    // camelCase로 변환
    const camelProperty = kebabToCamel(property);

    // 숫자 값 처리 (px 단위가 없는 순수 숫자)
    if (/^-?\d+(\.\d+)?$/.test(value) && !['opacity', 'zIndex', 'order', 'flexGrow', 'flexShrink', 'fontWeight', 'lineHeight'].includes(camelProperty)) {
      // 특정 속성은 단위가 필요 없음, 그 외에는 그대로 유지
      result[camelProperty] = value;
    } else {
      result[camelProperty] = value;
    }
  }

  return result;
}

/**
 * style 객체를 JSX 문자열로 변환
 */
export function styleObjectToJSX(styleObj: Record<string, string>): string {
  const entries = Object.entries(styleObj);
  if (entries.length === 0) return '{{}}';

  const props = entries.map(([key, value]) => {
    // CSS 변수는 따옴표로 감싸야 함
    const propKey = key.startsWith('--') ? `'${key}'` : key;
    // 값 처리
    const propValue = typeof value === 'number' ? value : `'${value.replace(/'/g, "\\'")}'`;
    return `${propKey}: ${propValue}`;
  });

  return `{{ ${props.join(', ')} }}`;
}

// ============================================
// HTML to JSX Converter
// ============================================

/**
 * HTML 주석을 JSX 주석으로 변환
 */
export function convertComments(html: string): { html: string; count: number } {
  let count = 0;
  const converted = html.replace(/<!--([\s\S]*?)-->/g, (_, content) => {
    count++;
    const trimmed = content.trim();
    // 빈 주석 제거
    if (!trimmed) return '';
    // JSX 주석으로 변환
    return `{/* ${trimmed} */}`;
  });

  return { html: converted, count };
}

/**
 * HTML 속성을 JSX 속성으로 변환
 */
export function convertAttributes(
  tag: string,
  attributes: string,
  stats: ConversionStats
): string {
  if (!attributes) return '';

  const isSvgElement = isSVGTag(tag);
  let result = attributes;

  // 1. class → className
  result = result.replace(/\bclass=/g, () => {
    stats.classToClassName++;
    return 'className=';
  });

  // 2. for → htmlFor
  result = result.replace(/\bfor=/g, 'htmlFor=');

  // 3. 일반 속성 변환
  for (const [html, jsx] of Object.entries(ATTRIBUTE_MAP)) {
    const regex = new RegExp(`\\b${html}=`, 'gi');
    result = result.replace(regex, `${jsx}=`);
  }

  // 4. SVG 속성 변환
  if (isSvgElement) {
    for (const [html, jsx] of Object.entries(SVG_ATTRIBUTE_MAP)) {
      const regex = new RegExp(`\\b${html.replace(/-/g, '\\-').replace(/:/g, '\\:')}=`, 'gi');
      const before = result;
      result = result.replace(regex, `${jsx}=`);
      if (before !== result) stats.svgAttributes++;
    }
  }

  // 5. 이벤트 핸들러 변환
  for (const [html, jsx] of Object.entries(EVENT_HANDLER_MAP)) {
    const regex = new RegExp(`\\b${html}=`, 'gi');
    const before = result;
    result = result.replace(regex, `${jsx}=`);
    if (before !== result) stats.eventHandlers++;
  }

  // 6. style 문자열 → 객체 변환
  result = result.replace(
    /style="([^"]*)"/g,
    (_, styleStr) => {
      stats.styleStringToObject++;
      const styleObj = parseStyleString(styleStr);
      // CSS 변수는 따옴표로 감싸야 하므로 styleObjectToJSX 사용
      return `style=${styleObjectToJSX(styleObj)}`;
    }
  );

  // 7. Boolean 속성 변환
  for (const attr of BOOLEAN_ATTRIBUTES) {
    // boolean="true" → boolean={true}
    const trueRegex = new RegExp(`\\b${attr}="(true|${attr})"`, 'gi');
    const before = result;
    result = result.replace(trueRegex, `${ATTRIBUTE_MAP[attr] || attr}={true}`);

    // boolean="false" → boolean={false}
    const falseRegex = new RegExp(`\\b${attr}="false"`, 'gi');
    result = result.replace(falseRegex, `${ATTRIBUTE_MAP[attr] || attr}={false}`);

    // standalone boolean (checked) → checked={true}
    const standaloneRegex = new RegExp(`\\b${attr}(?=\\s|>|\\/)(?!=)`, 'gi');
    result = result.replace(standaloneRegex, `${ATTRIBUTE_MAP[attr] || attr}={true}`);

    if (before !== result) stats.booleanAttributes++;
  }

  // 8. 숫자 속성 변환 (tabIndex, colSpan 등)
  const numericAttrs = ['tabIndex', 'colSpan', 'rowSpan', 'size', 'maxLength', 'minLength', 'cols', 'rows'];
  for (const attr of numericAttrs) {
    const regex = new RegExp(`${attr}="(\\d+)"`, 'gi');
    result = result.replace(regex, (_, num) => `${attr}={${num}}`);
  }

  // 9. Framer 전용 속성 제거 (JSX에서 유효하지 않음)
  for (const attr of FRAMER_ATTRIBUTES_TO_REMOVE) {
    // attr="value" 형태 제거
    const quotedRegex = new RegExp(`\\s*${attr}="[^"]*"`, 'gi');
    result = result.replace(quotedRegex, '');
    // attr={value} 형태 제거
    const bracedRegex = new RegExp(`\\s*${attr}=\\{[^}]*\\}`, 'gi');
    result = result.replace(bracedRegex, '');
    // 단독 attr 형태 제거
    const standaloneRegex = new RegExp(`\\s*${attr}(?=\\s|>|\\/)`, 'gi');
    result = result.replace(standaloneRegex, '');
  }

  // 10. 커스텀 속성명 변환 (routeid → data-routeid 등)
  for (const [from, to] of Object.entries(CUSTOM_ATTRIBUTE_MAP)) {
    const regex = new RegExp(`\\b${from}=`, 'gi');
    result = result.replace(regex, `${to}=`);
  }

  return result;
}

/**
 * SVG 태그 여부 확인
 */
function isSVGTag(tag: string): boolean {
  const svgTags = new Set([
    'svg', 'path', 'circle', 'ellipse', 'line', 'polyline', 'polygon',
    'rect', 'g', 'defs', 'use', 'symbol', 'clipPath', 'mask', 'pattern',
    'image', 'text', 'tspan', 'textPath', 'switch', 'foreignObject',
    'linearGradient', 'radialGradient', 'stop', 'filter', 'feBlend',
    'feColorMatrix', 'feComponentTransfer', 'feComposite', 'feConvolveMatrix',
    'feDiffuseLighting', 'feDisplacementMap', 'feDistantLight', 'feFlood',
    'feFuncA', 'feFuncB', 'feFuncG', 'feFuncR', 'feGaussianBlur', 'feImage',
    'feMerge', 'feMergeNode', 'feMorphology', 'feOffset', 'fePointLight',
    'feSpecularLighting', 'feSpotLight', 'feTile', 'feTurbulence',
    'animate', 'animateMotion', 'animateTransform', 'set', 'mpath',
    'marker', 'metadata', 'desc', 'title', 'view',
  ]);
  return svgTags.has(tag.toLowerCase());
}

/**
 * Self-closing 태그 여부 확인
 */
function isSelfClosingTag(tag: string): boolean {
  const selfClosing = new Set([
    'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input',
    'link', 'meta', 'param', 'source', 'track', 'wbr',
    // SVG self-closing
    'circle', 'ellipse', 'line', 'path', 'polygon', 'polyline', 'rect',
    'stop', 'use', 'image', 'animate', 'animateMotion', 'animateTransform', 'set',
  ]);
  return selfClosing.has(tag.toLowerCase());
}

/**
 * HTML을 JSX로 변환
 */
export function convertHTMLToJSX(
  html: string,
  options: JSXConvertOptions = {}
): ConversionResult {
  const {
    componentName = 'Page',
    typescript = true,
    useClient = true,
    debug = false,
  } = options;

  const stats: ConversionStats = {
    totalElements: 0,
    classToClassName: 0,
    styleStringToObject: 0,
    eventHandlers: 0,
    svgAttributes: 0,
    commentsConverted: 0,
    booleanAttributes: 0,
  };

  const warnings: string[] = [];
  const errors: string[] = [];
  const imports: string[] = [];

  let jsx = html;

  // 1. DOCTYPE 제거
  jsx = jsx.replace(/<!DOCTYPE[^>]*>/gi, '');

  // 2. HTML 주석 → JSX 주석
  const commentResult = convertComments(jsx);
  jsx = commentResult.html;
  stats.commentsConverted = commentResult.count;

  // 3. script/style 태그 내용 보존 (임시 치환)
  const scriptContents: string[] = [];
  const styleContents: string[] = [];

  jsx = jsx.replace(/<script[^>]*>([\s\S]*?)<\/script>/gi, (match, content) => {
    scriptContents.push(match);
    return `__SCRIPT_PLACEHOLDER_${scriptContents.length - 1}__`;
  });

  jsx = jsx.replace(/<style[^>]*>([\s\S]*?)<\/style>/gi, (match, content) => {
    styleContents.push(content);
    return `__STYLE_PLACEHOLDER_${styleContents.length - 1}__`;
  });

  // 4. 태그별 속성 변환
  jsx = jsx.replace(
    /<(\w+)([^>]*)>/g,
    (match, tag, attrs) => {
      stats.totalElements++;
      const convertedAttrs = convertAttributes(tag, attrs, stats);
      return `<${tag}${convertedAttrs}>`;
    }
  );

  // 5. Self-closing 태그 수정
  jsx = jsx.replace(
    /<(\w+)([^>]*)\s*\/?>/g,
    (match, tag, attrs) => {
      if (isSelfClosingTag(tag) && !match.endsWith('/>')) {
        const convertedAttrs = convertAttributes(tag, attrs, stats);
        return `<${tag}${convertedAttrs} />`;
      }
      return match;
    }
  );

  // 6. script 태그 복원 (dangerouslySetInnerHTML 또는 Script 컴포넌트)
  scriptContents.forEach((script, i) => {
    const srcMatch = script.match(/src="([^"]+)"/);
    if (srcMatch) {
      // 외부 스크립트 → Script 컴포넌트
      imports.push("import Script from 'next/script';");
      const replacement = `<Script src="${srcMatch[1]}" strategy="afterInteractive" />`;
      jsx = jsx.replace(`__SCRIPT_PLACEHOLDER_${i}__`, replacement);
    } else {
      // 인라인 스크립트 → dangerouslySetInnerHTML
      const content = script.match(/<script[^>]*>([\s\S]*?)<\/script>/i)?.[1] || '';
      const replacement = `<script dangerouslySetInnerHTML={{ __html: \`${content.replace(/`/g, '\\`')}\` }} />`;
      jsx = jsx.replace(`__SCRIPT_PLACEHOLDER_${i}__`, replacement);
    }
  });

  // 7. style 태그 복원
  styleContents.forEach((content, i) => {
    const replacement = `<style dangerouslySetInnerHTML={{ __html: \`${content.replace(/`/g, '\\`')}\` }} />`;
    jsx = jsx.replace(`__STYLE_PLACEHOLDER_${i}__`, replacement);
  });

  // 8. 중복 import 제거
  const uniqueImports = [...new Set(imports)];

  // 9. 컴포넌트 래핑
  const clientDirective = useClient ? "'use client';\n\n" : '';
  const importStatements = uniqueImports.length > 0 ? uniqueImports.join('\n') + '\n\n' : '';

  const componentCode = `${clientDirective}${importStatements}export default function ${componentName}() {
  return (
    <>
${jsx.split('\n').map(line => '      ' + line).join('\n')}
    </>
  );
}
`;

  // CSS 추출 (globals.css용)
  let extractedCSS = '';
  styleContents.forEach(content => {
    extractedCSS += content + '\n';
  });

  if (debug) {
    systemLogger.info('[JSXConverter] Conversion stats:', stats);
  }

  return {
    code: componentCode,
    css: extractedCSS,
    imports: uniqueImports,
    stats,
    warnings,
    errors,
  };
}

/**
 * body 내용만 추출하여 JSX로 변환
 */
export function extractAndConvertBody(
  html: string,
  options: JSXConvertOptions = {}
): ConversionResult {
  // body 내용 추출
  const bodyMatch = html.match(/<body[^>]*>([\s\S]*)<\/body>/i);
  const bodyContent = bodyMatch ? bodyMatch[1] : html;

  // head에서 필요한 정보 추출 (메타데이터용)
  const headMatch = html.match(/<head[^>]*>([\s\S]*)<\/head>/i);
  const headContent = headMatch ? headMatch[1] : '';

  // title 추출
  const titleMatch = headContent.match(/<title>([^<]*)<\/title>/i);
  const title = titleMatch ? titleMatch[1] : '';

  // 변환 실행
  const result = convertHTMLToJSX(bodyContent, options);

  // 메타데이터 추가
  if (title) {
    result.warnings.push(`Page title detected: "${title}". Consider adding to metadata.`);
  }

  return result;
}

// ============================================
// Export
// ============================================

export {
  ATTRIBUTE_MAP,
  SVG_ATTRIBUTE_MAP,
  EVENT_HANDLER_MAP,
  BOOLEAN_ATTRIBUTES,
  isSVGTag,
  isSelfClosingTag,
};
