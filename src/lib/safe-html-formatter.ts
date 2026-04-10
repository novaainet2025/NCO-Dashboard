/**
import { Text } from 'lucide-react';

 * safe-html-formatter.ts
 * AST 기반 안전한 HTML 포맷터
 *
 * 정규식 대신 htmlparser2 + dom-serializer를 사용하여
 * HTML 구조를 손상시키지 않으면서 가독성 있게 포맷팅합니다.
 *
 * 주요 특징:
 * - script/style 태그 내 코드 완벽 보존
 * - 인라인 텍스트 공백 보존
 * - 원본과 동일한 출력 보장 (포맷팅 제외)
 */

import { parseDocument, DomUtils } from 'htmlparser2';
import { render } from 'dom-serializer';
import type { Document, Element, Text, Comment, Node, AnyNode } from 'domhandler';
import DiffMatchPatch from 'diff-match-patch';

import { logger } from './logger';
// 포맷팅 설정
export interface FormatOptions {
  indent: string; // 들여쓰기 문자 (기본: '  ')
  preserveTags: string[]; // 내용 보존할 태그 (script, style, pre, textarea)
  inlineTags: string[]; // 인라인 태그 (줄바꿈 없음)
  maxLineLength: number; // 최대 줄 길이 (속성 분리 기준)
}

const DEFAULT_OPTIONS: FormatOptions = {
  indent: '  ',
  preserveTags: ['script', 'style', 'pre', 'textarea', 'code'],
  inlineTags: ['span', 'a', 'b', 'i', 'strong', 'em', 'small', 'mark', 'sub', 'sup', 'abbr'],
  maxLineLength: 120,
};

// 셀프 클로징 태그
const SELF_CLOSING_TAGS = new Set([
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
]);

/**
 * AST 기반 안전한 HTML 포맷터
 * HTML 구조를 보존하면서 가독성 있게 포맷팅
 */
export function formatHtmlSafe(html: string, options: Partial<FormatOptions> = {}): string {
  const opts = { ...DEFAULT_OPTIONS, ...options };

  if (!html || !html.trim()) return html;

  try {
    // HTML 파싱 (decodeEntities: false로 엔티티 보존)
    const dom = parseDocument(html, {
      decodeEntities: false,
      recognizeSelfClosing: true,
    });

    // 포맷팅된 HTML 생성
    return formatNode(dom, 0, opts);
  } catch (error) {
    logger.error('[safe-html-formatter] Parse error, returning original:', error);
    return html; // 파싱 실패 시 원본 반환
  }
}

/**
 * 노드를 재귀적으로 포맷팅
 */
function formatNode(node: Node, depth: number, opts: FormatOptions): string {
  const indent = opts.indent.repeat(depth);

  // Document 노드
  if (node.type === 'root') {
    const doc = node as Document;
    return doc.children.map((child) => formatNode(child, 0, opts)).join('');
  }

  // 텍스트 노드
  if (node.type === 'text') {
    const text = (node as Text).data;
    // 공백만 있는 텍스트는 줄바꿈으로
    if (/^\s*$/.test(text)) {
      return text.includes('\n') ? '\n' : '';
    }
    return text;
  }

  // 주석 노드
  if (node.type === 'comment') {
    const comment = (node as Comment).data;
    return `${indent}<!--${comment}-->\n`;
  }

  // DOCTYPE
  if (node.type === 'directive') {
    const directive = node as any;
    return `<!${directive.name}${directive.data ? ' ' + directive.data : ''}>\n`;
  }

  // 요소 노드
  if (node.type === 'tag' || node.type === 'script' || node.type === 'style') {
    const elem = node as Element;
    const tagName = elem.name.toLowerCase();

    // preserve 태그는 내용 그대로 유지
    if (opts.preserveTags.includes(tagName)) {
      return formatPreserveTag(elem, depth, opts);
    }

    // 인라인 태그
    if (opts.inlineTags.includes(tagName)) {
      return formatInlineTag(elem, opts);
    }

    // 블록 태그
    return formatBlockTag(elem, depth, opts);
  }

  // 기타 노드는 그대로 serialize
  return render(node as AnyNode, { decodeEntities: false });
}

/**
 * preserve 태그 (script, style, pre 등) 포맷팅
 * 내용은 절대 변경하지 않음
 */
function formatPreserveTag(elem: Element, depth: number, opts: FormatOptions): string {
  const indent = opts.indent.repeat(depth);
  const tagName = elem.name.toLowerCase();

  // 시작 태그
  let result = `${indent}<${tagName}`;
  result += formatAttributes(elem.attribs, indent, opts);
  result += '>';

  // 내용은 그대로 (공백/줄바꿈 포함)
  const innerContent = render(elem.children, { decodeEntities: false });
  result += innerContent;

  // 닫는 태그
  result += `</${tagName}>\n`;

  return result;
}

/**
 * 인라인 태그 포맷팅
 * 줄바꿈 없이 한 줄로
 */
function formatInlineTag(elem: Element, opts: FormatOptions): string {
  const tagName = elem.name.toLowerCase();

  // 시작 태그
  let result = `<${tagName}`;

  // 속성
  const attrStr = formatAttributesInline(elem.attribs);
  if (attrStr) result += ' ' + attrStr;

  // 셀프 클로징 체크
  if (SELF_CLOSING_TAGS.has(tagName) && elem.children.length === 0) {
    return result + ' />';
  }

  result += '>';

  // 내용 (재귀)
  for (const child of elem.children) {
    result += formatNode(child, 0, opts);
  }

  // 닫는 태그
  result += `</${tagName}>`;

  return result;
}

/**
 * 블록 태그 포맷팅
 * 들여쓰기와 줄바꿈 적용
 */
function formatBlockTag(elem: Element, depth: number, opts: FormatOptions): string {
  const indent = opts.indent.repeat(depth);
  const tagName = elem.name.toLowerCase();

  // 시작 태그
  let result = `${indent}<${tagName}`;
  result += formatAttributes(elem.attribs, indent, opts);

  // 셀프 클로징 체크
  if (SELF_CLOSING_TAGS.has(tagName)) {
    return result + ' />\n';
  }

  result += '>';

  // 자식 노드가 있으면 줄바꿈 후 들여쓰기
  const hasBlockChildren = elem.children.some(
    (child) =>
      child.type === 'tag' && !opts.inlineTags.includes((child as Element).name.toLowerCase())
  );

  if (hasBlockChildren) {
    result += '\n';
    for (const child of elem.children) {
      const childOutput = formatNode(child, depth + 1, opts);
      if (childOutput.trim()) {
        result += childOutput;
      }
    }
    result += `${indent}</${tagName}>\n`;
  } else {
    // 인라인 내용만 있으면 한 줄로
    for (const child of elem.children) {
      result += formatNode(child, 0, opts);
    }
    result += `</${tagName}>\n`;
  }

  return result;
}

/**
 * 속성 포맷팅 (블록 태그용)
 * 긴 속성은 여러 줄로 분리
 */
function formatAttributes(
  attribs: Record<string, string>,
  indent: string,
  opts: FormatOptions
): string {
  const attrs = Object.entries(attribs);
  if (attrs.length === 0) return '';

  // 짧은 속성은 한 줄로
  const attrStr = attrs
    .map(([key, val]) => (val === '' ? key : `${key}="${escapeAttrValue(val)}"`))
    .join(' ');

  if (attrStr.length <= opts.maxLineLength) {
    return ' ' + attrStr;
  }

  // 긴 속성은 여러 줄로
  const attrIndent = indent + opts.indent;
  return (
    '\n' +
    attrs
      .map(([key, val]) =>
        val === '' ? `${attrIndent}${key}` : `${attrIndent}${key}="${escapeAttrValue(val)}"`
      )
      .join('\n') +
    '\n' +
    indent
  );
}

/**
 * 속성 포맷팅 (인라인 태그용)
 */
function formatAttributesInline(attribs: Record<string, string>): string {
  return Object.entries(attribs)
    .map(([key, val]) => (val === '' ? key : `${key}="${escapeAttrValue(val)}"`))
    .join(' ');
}

/**
 * 속성 값 이스케이프
 */
function escapeAttrValue(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * HTML 변경 사항을 원본에 안전하게 적용
 * diff-match-patch 사용
 */
export function applyChangesToOriginal(
  original: string,
  formattedOld: string,
  formattedNew: string
): string {
  const dmp = new DiffMatchPatch();

  // 포맷팅된 버전 간의 차이 계산
  const diffs = dmp.diff_main(formattedOld, formattedNew);
  dmp.diff_cleanupSemantic(diffs);

  // 패치 생성
  const patches = dmp.patch_make(formattedOld, diffs);

  // 원본에 패치 적용
  const [patchedText, results] = dmp.patch_apply(patches, original);

  // 모든 패치가 성공했는지 확인
  const allApplied = results.every((r) => r);
  if (!allApplied) {
    logger.warn('[safe-html-formatter] Some patches failed, falling back to formattedNew');
    return formattedNew;
  }

  return patchedText;
}

/**
 * HTML 검증
 * 저장 전 HTML이 유효한지 확인
 */
export function validateHtml(html: string): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (!html || !html.trim()) {
    errors.push('HTML is empty');
    return { valid: false, errors };
  }

  try {
    const dom = parseDocument(html);

    // 기본 구조 체크
    const hasHtml = DomUtils.findOne((el) => el.name === 'html', dom.children);
    const hasHead = DomUtils.findOne((el) => el.name === 'head', dom.children, true);
    const hasBody = DomUtils.findOne((el) => el.name === 'body', dom.children, true);

    if (!hasHtml) errors.push('Missing <html> tag');
    if (!hasHead) errors.push('Missing <head> tag');
    if (!hasBody) errors.push('Missing <body> tag');

    return { valid: errors.length === 0, errors };
  } catch (error) {
    errors.push(`Parse error: ${error}`);
    return { valid: false, errors };
  }
}

/**
 * 두 HTML의 구조적 동등성 비교
 * 공백/포맷팅 무시하고 구조만 비교
 */
export function compareHtmlStructure(html1: string, html2: string): boolean {
  try {
    const normalize = (html: string) => {
      const dom = parseDocument(html);
      return render(dom, { decodeEntities: false })
        .replace(/\s+/g, ' ')
        .replace(/>\s+</g, '><')
        .trim();
    };

    return normalize(html1) === normalize(html2);
  } catch {
    return false;
  }
}

export default formatHtmlSafe;
