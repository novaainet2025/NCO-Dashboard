/**
 * PreviewEditor Utilities
 * VIBE-1: PreviewEditor 컴포넌트 분리
 */

import { DEFAULT_INDENT_SIZE } from './constants';

/**
 * HTML 코드를 들여쓰기하여 포맷팅
 */
export function formatHtmlCode(html: string, indentSize: number = DEFAULT_INDENT_SIZE): string {
  if (!html) return '';

  // 이미 포맷팅된 경우 그대로 반환
  if (html.includes('\n') && html.match(/^\s+</m)) return html;

  let formatted = '';
  let indent = 0;
  const selfClosingTags = [
    'area',
    'base',
    'br',
    'col',
    'embed',
    'hr',
    'img',
    'input',
    'link',
    'meta',
    'param',
    'source',
    'track',
    'wbr',
  ];

  // 태그를 기준으로 분리
  const tokens = html.replace(/>\s*</g, '>\n<').split('\n');

  tokens.forEach((token) => {
    const trimmed = token.trim();
    if (!trimmed) return;

    // 닫는 태그인지 확인
    const isClosingTag = trimmed.startsWith('</');
    const isSelfClosing = selfClosingTags.some(
      (tag) => trimmed.toLowerCase().startsWith(`<${tag}`) || trimmed.endsWith('/>')
    );

    // 닫는 태그면 들여쓰기 감소
    if (isClosingTag) {
      indent = Math.max(0, indent - 1);
    }

    // 현재 줄 추가
    formatted += ' '.repeat(indent * indentSize) + trimmed + '\n';

    // 열리는 태그면 들여쓰기 증가 (self-closing 제외)
    if (!isClosingTag && !isSelfClosing && trimmed.match(/^<[a-zA-Z]/)) {
      indent++;
    }
  });

  return formatted.trim();
}

/**
 * DOM 경로에서 고유 선택자 생성
 */
export function generateUniqueSelector(path: string[]): string {
  return path.join(' > ');
}

/**
 * HTML에서 스타일 태그 추출
 */
export function extractStylesFromHtml(html: string): string {
  const styleMatches = html.match(/<style[^>]*>([\s\S]*?)<\/style>/gi);
  if (!styleMatches) return '';

  return styleMatches
    .map(match => {
      const content = match.replace(/<\/?style[^>]*>/gi, '');
      return content.trim();
    })
    .join('\n\n');
}

/**
 * CSS 속성 문자열을 객체로 변환
 */
export function parseStyleString(styleString: string): Record<string, string> {
  const styles: Record<string, string> = {};

  styleString.split(';').forEach(rule => {
    const [property, value] = rule.split(':').map(s => s.trim());
    if (property && value) {
      styles[property] = value;
    }
  });

  return styles;
}

/**
 * 객체를 CSS 속성 문자열로 변환
 */
export function styleObjectToString(styles: Record<string, string>): string {
  return Object.entries(styles)
    .map(([property, value]) => `${property}: ${value}`)
    .join('; ');
}
