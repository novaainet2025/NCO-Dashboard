/**
 * CSS Property Validation & Sanitization
 * PDCA #3: XSS 방지, 속성명 검증, 단위 자동완성
 */

/**
 * CSS 속성명 유효성 검증
 * 벤더 프리픽스 (-webkit-, -moz-) 및 CSS 변수 (--my-variable) 허용
 */
export function isValidCssPropertyName(name: string): boolean {
  if (!name || typeof name !== 'string') return false;
  // CSS 변수
  if (/^--[a-zA-Z0-9_-]+$/.test(name)) return true;
  // 일반 속성 (벤더 프리픽스 포함)
  return /^(-webkit-|-moz-|-ms-|-o-)?[a-zA-Z][a-zA-Z0-9-]*$/.test(name);
}

/**
 * 숫자만 입력 시 px 단위를 자동 추가할 속성 목록
 */
const LENGTH_PROPERTIES = new Set([
  'width', 'height', 'min-width', 'max-width', 'min-height', 'max-height',
  'margin', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
  'padding', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
  'top', 'right', 'bottom', 'left',
  'font-size', 'line-height', 'text-indent', 'letter-spacing', 'word-spacing',
  'border-width', 'border-top-width', 'border-right-width', 'border-bottom-width', 'border-left-width',
  'border-radius', 'border-top-left-radius', 'border-top-right-radius',
  'border-bottom-left-radius', 'border-bottom-right-radius',
  'gap', 'row-gap', 'column-gap',
  'outline-width', 'outline-offset',
  'flex-basis',
]);

/**
 * 색상 관련 속성
 */
const COLOR_PROPERTIES = new Set([
  'color', 'background-color', 'border-color',
  'border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color',
  'outline-color', 'caret-color', 'fill', 'stroke',
]);

/**
 * XSS 위험 패턴 정규식
 */
const XSS_PATTERNS = [
  /\bexpression\s*\(/i,
  /\b-moz-binding\s*\(/i,
  /\burl\s*\(\s*['"]?\s*javascript:/i,
  /\burl\s*\(\s*['"]?\s*vbscript:/i,
  /\burl\s*\(\s*['"]?\s*data:(?!image\/)/i,
];

/**
 * CSS 값 검증 및 정제
 * @returns { valid, sanitized, warning? }
 */
export function sanitizeCssValue(
  property: string,
  value: string
): { valid: boolean; sanitized: string; warning?: string } {
  const trimmed = value.trim();

  // 빈 값 허용 (속성 제거 용도)
  if (!trimmed) {
    return { valid: true, sanitized: '' };
  }

  // 1. XSS 패턴 차단
  for (const pattern of XSS_PATTERNS) {
    if (pattern.test(trimmed)) {
      return {
        valid: false,
        sanitized: '',
        warning: `위험한 CSS 값이 감지되어 차단되었습니다: ${pattern.source}`,
      };
    }
  }

  // 2. 숫자만 입력 시 px 자동 추가
  const lowerProp = property.toLowerCase();
  if (LENGTH_PROPERTIES.has(lowerProp) && /^-?\d+(\.\d+)?$/.test(trimmed)) {
    return {
      valid: true,
      sanitized: `${trimmed}px`,
      warning: '단위 없는 숫자에 "px"를 자동 추가했습니다.',
    };
  }

  // 3. 색상 속성 기본 검증 (경고만, 차단하지 않음)
  if (COLOR_PROPERTIES.has(lowerProp)) {
    const isValidColor =
      /^#([0-9a-fA-F]{3,4}){1,2}$/.test(trimmed) ||                    // hex
      /^rgba?\(.+\)$/.test(trimmed) ||                                   // rgb/rgba
      /^hsla?\(.+\)$/.test(trimmed) ||                                   // hsl/hsla
      /^[a-zA-Z]+$/.test(trimmed) ||                                     // named color
      trimmed === 'transparent' || trimmed === 'currentColor' ||
      trimmed === 'inherit' || trimmed === 'initial' || trimmed === 'unset';

    if (!isValidColor) {
      return {
        valid: true,
        sanitized: trimmed,
        warning: `색상 형식이 올바르지 않을 수 있습니다: "${trimmed}"`,
      };
    }
  }

  return { valid: true, sanitized: trimmed };
}
