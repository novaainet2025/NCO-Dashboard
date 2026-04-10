/**
import { Component, Delete, Layout, Navigation } from 'lucide-react';

 * NCO Natural Language UI Generator
 *
 * Converts natural language instructions to UI components:
 * 1. NL → Intent Classification (parse user request)
 * 2. Intent → DSL (JSON component structure)
 * 3. DSL → React Code (generate component code)
 * 4. Sandbox Preview (render in iframe)
 */

// Component DSL Types
export interface ComponentDSL {
  component: string;
  props: Record<string, unknown>;
  className?: string;
  style?: Record<string, string>;
  children?: ComponentDSL[] | string;
}

export interface GenerationResult {
  success: boolean;
  dsl: ComponentDSL;
  reactCode: string;
  cssCode: string;
  htmlPreview: string;
  intent: ParsedIntent;
  suggestions?: string[];
  error?: string;
}

export interface ParsedIntent {
  action: 'create' | 'modify' | 'delete' | 'style';
  componentType: string;
  description: string;
  properties: Record<string, unknown>;
  modifiers: string[];
}

// Component Catalog - Available components
export const COMPONENT_CATALOG = {
  // Layout
  container: {
    name: 'Container',
    description: '콘텐츠 래퍼',
    props: ['maxWidth', 'padding', 'centered'],
  },
  section: {
    name: 'Section',
    description: '페이지 섹션',
    props: ['background', 'padding', 'id'],
  },
  grid: {
    name: 'Grid',
    description: '그리드 레이아웃',
    props: ['columns', 'gap', 'responsive'],
  },
  flex: {
    name: 'Flex',
    description: '플렉스 레이아웃',
    props: ['direction', 'justify', 'align', 'gap'],
  },

  // Form Elements
  button: {
    name: 'Button',
    description: '버튼 컴포넌트',
    props: ['variant', 'size', 'disabled', 'icon'],
  },
  input: {
    name: 'Input',
    description: '입력 필드',
    props: ['type', 'placeholder', 'label', 'required'],
  },
  textarea: {
    name: 'Textarea',
    description: '여러 줄 입력',
    props: ['placeholder', 'rows', 'label'],
  },
  select: {
    name: 'Select',
    description: '선택 드롭다운',
    props: ['options', 'placeholder', 'label'],
  },
  checkbox: {
    name: 'Checkbox',
    description: '체크박스',
    props: ['label', 'checked'],
  },
  form: {
    name: 'Form',
    description: '폼 래퍼',
    props: ['onSubmit', 'action'],
  },

  // Content
  card: {
    name: 'Card',
    description: '카드 컴포넌트',
    props: ['title', 'description', 'image', 'footer'],
  },
  heading: {
    name: 'Heading',
    description: '제목',
    props: ['level', 'text', 'centered'],
  },
  text: {
    name: 'Text',
    description: '텍스트',
    props: ['size', 'color', 'weight'],
  },
  image: {
    name: 'Image',
    description: '이미지',
    props: ['src', 'alt', 'rounded', 'shadow'],
  },
  icon: {
    name: 'Icon',
    description: '아이콘',
    props: ['name', 'size', 'color'],
  },
  link: {
    name: 'Link',
    description: '링크',
    props: ['href', 'external', 'underline'],
  },

  // Navigation
  navbar: {
    name: 'Navbar',
    description: '네비게이션 바',
    props: ['logo', 'links', 'sticky'],
  },
  menu: {
    name: 'Menu',
    description: '메뉴',
    props: ['items', 'vertical'],
  },
  breadcrumb: {
    name: 'Breadcrumb',
    description: '브레드크럼',
    props: ['items', 'separator'],
  },

  // Feedback
  modal: {
    name: 'Modal',
    description: '모달 다이얼로그',
    props: ['title', 'open', 'onClose'],
  },
  toast: {
    name: 'Toast',
    description: '토스트 알림',
    props: ['message', 'type', 'duration'],
  },
  alert: {
    name: 'Alert',
    description: '알림 박스',
    props: ['type', 'title', 'message', 'dismissible'],
  },

  // Composite
  hero: {
    name: 'Hero',
    description: '히어로 섹션',
    props: ['title', 'subtitle', 'cta', 'image', 'background'],
  },
  footer: {
    name: 'Footer',
    description: '푸터',
    props: ['links', 'copyright', 'social'],
  },
  testimonial: {
    name: 'Testimonial',
    description: '후기/추천글',
    props: ['quote', 'author', 'role', 'avatar'],
  },
  pricing: {
    name: 'Pricing',
    description: '가격 카드',
    props: ['name', 'price', 'features', 'cta', 'popular'],
  },
};

// Korean to English intent mapping
const KOREAN_INTENT_MAP: Record<string, { action: string; type: string }> = {
  // Create actions
  만들: { action: 'create', type: '' },
  추가: { action: 'create', type: '' },
  생성: { action: 'create', type: '' },
  넣: { action: 'create', type: '' },
  // Modify actions
  수정: { action: 'modify', type: '' },
  변경: { action: 'modify', type: '' },
  바꾸: { action: 'modify', type: '' },
  // Delete actions
  삭제: { action: 'delete', type: '' },
  제거: { action: 'delete', type: '' },
  지우: { action: 'delete', type: '' },
  // Style actions
  스타일: { action: 'style', type: '' },
  색상: { action: 'style', type: '' },
  크기: { action: 'style', type: '' },
  정렬: { action: 'style', type: '' },
};

// Component type mapping
const COMPONENT_TYPE_MAP: Record<string, string> = {
  // Korean to component type
  버튼: 'button',
  입력: 'input',
  폼: 'form',
  카드: 'card',
  제목: 'heading',
  텍스트: 'text',
  이미지: 'image',
  로그인: 'form',
  회원가입: 'form',
  검색: 'input',
  네비게이션: 'navbar',
  메뉴: 'menu',
  모달: 'modal',
  팝업: 'modal',
  알림: 'alert',
  히어로: 'hero',
  배너: 'hero',
  푸터: 'footer',
  후기: 'testimonial',
  리뷰: 'testimonial',
  가격: 'pricing',
  가격표: 'pricing',
  그리드: 'grid',
  레이아웃: 'flex',
  섹션: 'section',
  컨테이너: 'container',
};

/**
 * Parse natural language input to intent
 */
export function parseIntent(input: string): ParsedIntent {
  const lowerInput = input.toLowerCase();

  // Detect action
  let action: 'create' | 'modify' | 'delete' | 'style' = 'create';
  for (const [keyword, mapping] of Object.entries(KOREAN_INTENT_MAP)) {
    if (input.includes(keyword)) {
      action = mapping.action as 'create' | 'modify' | 'delete' | 'style';
      break;
    }
  }

  // Detect component type
  let componentType = 'card'; // default
  for (const [keyword, type] of Object.entries(COMPONENT_TYPE_MAP)) {
    if (input.includes(keyword)) {
      componentType = type;
      break;
    }
  }

  // Extract properties from input
  const properties: Record<string, unknown> = {};

  // Color detection
  const colorMatch = input.match(/([가-힣]+)색|#[0-9a-fA-F]{6}|rgb\([^)]+\)/);
  if (colorMatch) {
    const colorMap: Record<string, string> = {
      빨간: '#ef4444',
      빨강: '#ef4444',
      파란: '#3b82f6',
      파랑: '#3b82f6',
      초록: '#22c55e',
      녹색: '#22c55e',
      노란: '#eab308',
      노랑: '#eab308',
      보라: '#8b5cf6',
      보라색: '#8b5cf6',
      검은: '#000000',
      검정: '#000000',
      흰: '#ffffff',
      흰색: '#ffffff',
      회색: '#6b7280',
    };
    properties.color = colorMap[colorMatch[1]] || colorMatch[0];
  }

  // Size detection
  const sizeMatch = input.match(/(작은|중간|큰|크게|작게|sm|md|lg|xl)/);
  if (sizeMatch) {
    const sizeMap: Record<string, string> = {
      작은: 'sm',
      작게: 'sm',
      sm: 'sm',
      중간: 'md',
      md: 'md',
      큰: 'lg',
      크게: 'lg',
      lg: 'lg',
      xl: 'xl',
    };
    properties.size = sizeMap[sizeMatch[1]] || 'md';
  }

  // Alignment detection
  if (input.includes('가운데') || input.includes('중앙')) {
    properties.centered = true;
  }
  if (input.includes('왼쪽')) {
    properties.align = 'left';
  }
  if (input.includes('오른쪽')) {
    properties.align = 'right';
  }

  // Extract modifiers
  const modifiers: string[] = [];
  if (input.includes('그림자') || input.includes('shadow')) modifiers.push('shadow');
  if (input.includes('둥근') || input.includes('라운드')) modifiers.push('rounded');
  if (input.includes('테두리') || input.includes('border')) modifiers.push('bordered');
  if (input.includes('애니메이션') || input.includes('움직이')) modifiers.push('animated');

  return {
    action,
    componentType,
    description: input,
    properties,
    modifiers,
  };
}

/**
 * Generate DSL from parsed intent
 */
export function generateDSL(intent: ParsedIntent): ComponentDSL {
  const { componentType, properties, modifiers } = intent;

  // Build className from modifiers
  const classNames: string[] = [];
  if (modifiers.includes('shadow')) classNames.push('shadow-lg');
  if (modifiers.includes('rounded')) classNames.push('rounded-lg');
  if (modifiers.includes('bordered')) classNames.push('border border-gray-200');
  if (modifiers.includes('animated')) classNames.push('transition-all duration-300');
  if (properties.centered) classNames.push('mx-auto text-center');

  // Component-specific DSL generation
  switch (componentType) {
    case 'button':
      return {
        component: 'Button',
        props: {
          variant: properties.variant || 'primary',
          size: properties.size || 'md',
        },
        className: `px-4 py-2 font-medium rounded-lg bg-blue-500 text-white hover:bg-blue-600 ${classNames.join(' ')}`,
        children: '버튼',
      };

    case 'input':
      return {
        component: 'Input',
        props: {
          type: properties.type || 'text',
          placeholder: properties.placeholder || '입력하세요...',
        },
        className: `w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${classNames.join(' ')}`,
      };

    case 'card':
      return {
        component: 'Card',
        props: {
          title: properties.title || '카드 제목',
        },
        className: `p-6 bg-white rounded-lg ${classNames.join(' ')}`,
        children: [
          {
            component: 'Heading',
            props: { level: 3 },
            className: 'text-lg font-semibold mb-2',
            children: '카드 제목',
          },
          {
            component: 'Text',
            props: {},
            className: 'text-gray-600',
            children: '카드 내용을 입력하세요.',
          },
        ],
      };

    case 'form':
      return {
        component: 'Form',
        props: {},
        className: `space-y-4 p-6 bg-white rounded-lg ${classNames.join(' ')}`,
        children: [
          {
            component: 'Heading',
            props: { level: 2 },
            className: 'text-xl font-bold mb-4',
            children: intent.description.includes('로그인') ? '로그인' : '폼',
          },
          {
            component: 'Input',
            props: { type: 'email', placeholder: '이메일' },
            className: 'w-full px-4 py-2 border rounded-lg',
          },
          {
            component: 'Input',
            props: { type: 'password', placeholder: '비밀번호' },
            className: 'w-full px-4 py-2 border rounded-lg',
          },
          {
            component: 'Button',
            props: { type: 'submit' },
            className: 'w-full px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600',
            children: '제출',
          },
        ],
      };

    case 'hero':
      return {
        component: 'Section',
        props: {},
        className: `py-20 px-8 bg-gradient-to-r from-blue-500 to-purple-600 text-white ${classNames.join(' ')}`,
        children: [
          {
            component: 'Container',
            props: {},
            className: 'max-w-4xl mx-auto text-center',
            children: [
              {
                component: 'Heading',
                props: { level: 1 },
                className: 'text-5xl font-bold mb-6',
                children: '멋진 헤드라인',
              },
              {
                component: 'Text',
                props: {},
                className: 'text-xl mb-8 opacity-90',
                children: '서브 헤드라인이 여기에 들어갑니다.',
              },
              {
                component: 'Button',
                props: {},
                className:
                  'px-8 py-3 bg-white text-blue-600 font-semibold rounded-lg hover:bg-gray-100',
                children: '시작하기',
              },
            ],
          },
        ],
      };

    case 'navbar':
      return {
        component: 'Nav',
        props: {},
        className: `flex items-center justify-between px-6 py-4 bg-white shadow ${classNames.join(' ')}`,
        children: [
          {
            component: 'Text',
            props: {},
            className: 'text-xl font-bold',
            children: 'Logo',
          },
          {
            component: 'Flex',
            props: {},
            className: 'flex items-center gap-6',
            children: [
              {
                component: 'Link',
                props: { href: '#' },
                className: 'hover:text-blue-500',
                children: '홈',
              },
              {
                component: 'Link',
                props: { href: '#' },
                className: 'hover:text-blue-500',
                children: '소개',
              },
              {
                component: 'Link',
                props: { href: '#' },
                className: 'hover:text-blue-500',
                children: '서비스',
              },
              {
                component: 'Link',
                props: { href: '#' },
                className: 'hover:text-blue-500',
                children: '연락처',
              },
            ],
          },
        ],
      };

    default:
      return {
        component: 'Div',
        props: {},
        className: `p-4 ${classNames.join(' ')}`,
        children: intent.description,
      };
  }
}

/**
 * Generate React code from DSL
 */
export function generateReactCode(
  dsl: ComponentDSL,
  componentName: string = 'GeneratedComponent'
): string {
  const renderDSL = (node: ComponentDSL | string, indent: number = 2): string => {
    if (typeof node === 'string') {
      return `${'  '.repeat(indent)}${node}`;
    }

    const { component, props, className, style, children } = node;
    const propsStr = Object.entries(props || {})
      .map(([k, v]) => `${k}={${JSON.stringify(v)}}`)
      .join(' ');

    const classStr = className ? `className="${className}"` : '';
    const styleStr = style ? `style={${JSON.stringify(style)}}` : '';

    const allProps = [propsStr, classStr, styleStr].filter(Boolean).join(' ');
    const openTag = `<${component}${allProps ? ' ' + allProps : ''}>`;

    if (!children) {
      return `${'  '.repeat(indent)}<${component}${allProps ? ' ' + allProps : ''} />`;
    }

    if (typeof children === 'string') {
      return `${'  '.repeat(indent)}${openTag}${children}</${component}>`;
    }

    const childrenCode = children.map((child) => renderDSL(child, indent + 1)).join('\n');

    return `${'  '.repeat(indent)}${openTag}\n${childrenCode}\n${'  '.repeat(indent)}</${component}>`;
  };

  const componentCode = renderDSL(dsl, 2);

  return `import React from 'react';

export function ${componentName}() {
  return (
${componentCode}
  );
}

export default ${componentName};
`;
}

/**
 * Generate CSS from DSL (extract Tailwind to regular CSS)
 */
export function generateCSS(_dsl: ComponentDSL): string {
  // For now, we rely on Tailwind classes
  // This could be expanded to generate custom CSS
  return `/* Tailwind CSS is used for styling */
/* Add custom styles below if needed */

.generated-component {
  /* Custom styles */
}
`;
}

/**
 * Generate HTML preview from DSL
 */
export function generateHTMLPreview(dsl: ComponentDSL): string {
  const renderHTML = (node: ComponentDSL | string): string => {
    if (typeof node === 'string') {
      return node;
    }

    const { component, className, children } = node;
    const tag = component.toLowerCase();
    const htmlTag =
      tag === 'heading'
        ? 'h2'
        : tag === 'text'
          ? 'p'
          : tag === 'section'
            ? 'section'
            : tag === 'container'
              ? 'div'
              : tag === 'flex'
                ? 'div'
                : tag === 'button'
                  ? 'button'
                  : tag === 'input'
                    ? 'input'
                    : tag === 'form'
                      ? 'form'
                      : tag === 'nav'
                        ? 'nav'
                        : tag === 'link'
                          ? 'a'
                          : 'div';

    const classAttr = className ? ` class="${className}"` : '';

    if (!children) {
      return `<${htmlTag}${classAttr}></${htmlTag}>`;
    }

    if (typeof children === 'string') {
      return `<${htmlTag}${classAttr}>${children}</${htmlTag}>`;
    }

    const childrenHTML = children.map(renderHTML).join('\n');
    return `<${htmlTag}${classAttr}>\n${childrenHTML}\n</${htmlTag}>`;
  };

  return renderHTML(dsl);
}

/**
 * Main generation function
 */
export async function generateUIFromNL(input: string): Promise<GenerationResult> {
  try {
    // Step 1: Parse intent
    const intent = parseIntent(input);

    // Step 2: Generate DSL
    const dsl = generateDSL(intent);

    // Step 3: Generate React code
    const reactCode = generateReactCode(dsl);

    // Step 4: Generate CSS
    const cssCode = generateCSS(dsl);

    // Step 5: Generate HTML preview
    const htmlPreview = generateHTMLPreview(dsl);

    // Suggestions based on component type
    const suggestions = getSuggestions(intent.componentType);

    return {
      success: true,
      dsl,
      reactCode,
      cssCode,
      htmlPreview,
      intent,
      suggestions,
    };
  } catch (error) {
    return {
      success: false,
      dsl: { component: 'Div', props: {}, children: '' },
      reactCode: '',
      cssCode: '',
      htmlPreview: '',
      intent: {
        action: 'create',
        componentType: 'unknown',
        description: input,
        properties: {},
        modifiers: [],
      },
      error: String(error),
    };
  }
}

/**
 * Get suggestions based on component type
 */
function getSuggestions(componentType: string): string[] {
  const suggestions: Record<string, string[]> = {
    button: ['버튼 색상을 파란색으로 변경', '버튼 크기를 크게', '그림자 추가', '둥근 모서리 추가'],
    form: [
      '이메일 입력 필드 추가',
      '비밀번호 확인 필드 추가',
      '회원가입 버튼으로 변경',
      '소셜 로그인 버튼 추가',
    ],
    card: ['이미지 추가', '카드 제목 변경', '버튼 추가', '그림자 효과 추가'],
    hero: ['배경색 변경', '서브타이틀 수정', 'CTA 버튼 추가', '이미지 추가'],
    navbar: ['로고 이미지로 변경', '메뉴 항목 추가', '검색창 추가', '로그인 버튼 추가'],
  };

  return suggestions[componentType] || ['색상 변경', '크기 조정', '스타일 수정', '내용 변경'];
}

export default {
  parseIntent,
  generateDSL,
  generateReactCode,
  generateCSS,
  generateHTMLPreview,
  generateUIFromNL,
  COMPONENT_CATALOG,
};
