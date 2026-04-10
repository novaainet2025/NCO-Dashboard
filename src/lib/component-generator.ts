/**
import { Component } from 'lucide-react';

 * Next.js Component Generator
 *
 * HTML/CSS를 Next.js + Tailwind + shadcn/ui 컴포넌트로 변환
 * - HTML to JSX 변환
 * - CSS to Tailwind 변환
 * - shadcn/ui 컴포넌트 매핑
 * - TypeScript 인터페이스 생성
 */

// CSS 속성 to Tailwind 클래스 매핑
const CSS_TO_TAILWIND: Record<string, (value: string) => string | null> = {
  // 색상
  'color': (v) => {
    if (v === 'white') return 'text-white';
    if (v === 'black') return 'text-black';
    if (v.includes('gray')) return 'text-gray-500';
    if (v.startsWith('#') || v.startsWith('rgb')) return null; // 커스텀 색상
    return null;
  },
  'background-color': (v) => {
    if (v === 'white') return 'bg-white';
    if (v === 'black') return 'bg-black';
    if (v === 'transparent') return 'bg-transparent';
    if (v.includes('gray')) return 'bg-gray-100';
    if (v.includes('blue')) return 'bg-blue-500';
    if (v.includes('red')) return 'bg-red-500';
    if (v.includes('green')) return 'bg-green-500';
    return null;
  },
  'background': (v) => CSS_TO_TAILWIND['background-color'](v),

  // 타이포그래피
  'font-size': (v) => {
    const sizeMap: Record<string, string> = {
      '12px': 'text-xs', '14px': 'text-sm', '16px': 'text-base',
      '18px': 'text-lg', '20px': 'text-xl', '24px': 'text-2xl',
      '30px': 'text-3xl', '36px': 'text-4xl', '48px': 'text-5xl',
      '0.75rem': 'text-xs', '0.875rem': 'text-sm', '1rem': 'text-base',
      '1.125rem': 'text-lg', '1.25rem': 'text-xl', '1.5rem': 'text-2xl',
    };
    return sizeMap[v] || null;
  },
  'font-weight': (v) => {
    const weightMap: Record<string, string> = {
      '100': 'font-thin', '200': 'font-extralight', '300': 'font-light',
      '400': 'font-normal', '500': 'font-medium', '600': 'font-semibold',
      '700': 'font-bold', '800': 'font-extrabold', '900': 'font-black',
      'normal': 'font-normal', 'bold': 'font-bold',
    };
    return weightMap[v] || null;
  },
  'text-align': (v) => {
    const alignMap: Record<string, string> = {
      'left': 'text-left', 'center': 'text-center',
      'right': 'text-right', 'justify': 'text-justify',
    };
    return alignMap[v] || null;
  },
  'line-height': (v) => {
    if (v === '1') return 'leading-none';
    if (v === '1.25') return 'leading-tight';
    if (v === '1.5') return 'leading-normal';
    if (v === '2') return 'leading-loose';
    return null;
  },

  // 간격
  'padding': (v) => {
    const val = parseInt(v);
    if (isNaN(val)) return null;
    const size = Math.round(val / 4);
    return `p-${size}`;
  },
  'padding-top': (v) => {
    const val = parseInt(v);
    if (isNaN(val)) return null;
    return `pt-${Math.round(val / 4)}`;
  },
  'padding-bottom': (v) => {
    const val = parseInt(v);
    if (isNaN(val)) return null;
    return `pb-${Math.round(val / 4)}`;
  },
  'padding-left': (v) => {
    const val = parseInt(v);
    if (isNaN(val)) return null;
    return `pl-${Math.round(val / 4)}`;
  },
  'padding-right': (v) => {
    const val = parseInt(v);
    if (isNaN(val)) return null;
    return `pr-${Math.round(val / 4)}`;
  },
  'margin': (v) => {
    if (v === 'auto') return 'm-auto';
    const val = parseInt(v);
    if (isNaN(val)) return null;
    return `m-${Math.round(val / 4)}`;
  },
  'margin-top': (v) => {
    if (v === 'auto') return 'mt-auto';
    const val = parseInt(v);
    if (isNaN(val)) return null;
    return `mt-${Math.round(val / 4)}`;
  },
  'margin-bottom': (v) => {
    if (v === 'auto') return 'mb-auto';
    const val = parseInt(v);
    if (isNaN(val)) return null;
    return `mb-${Math.round(val / 4)}`;
  },
  'gap': (v) => {
    const val = parseInt(v);
    if (isNaN(val)) return null;
    return `gap-${Math.round(val / 4)}`;
  },

  // 크기
  'width': (v) => {
    if (v === '100%') return 'w-full';
    if (v === 'auto') return 'w-auto';
    if (v === '100vw') return 'w-screen';
    if (v === 'fit-content') return 'w-fit';
    if (v === 'max-content') return 'w-max';
    if (v === 'min-content') return 'w-min';
    const val = parseInt(v);
    if (!isNaN(val) && val % 4 === 0) return `w-${val / 4}`;
    return null;
  },
  'height': (v) => {
    if (v === '100%') return 'h-full';
    if (v === 'auto') return 'h-auto';
    if (v === '100vh') return 'h-screen';
    if (v === 'fit-content') return 'h-fit';
    const val = parseInt(v);
    if (!isNaN(val) && val % 4 === 0) return `h-${val / 4}`;
    return null;
  },
  'max-width': (v) => {
    if (v === '100%') return 'max-w-full';
    if (v === 'none') return 'max-w-none';
    const presets: Record<string, string> = {
      '640px': 'max-w-sm', '768px': 'max-w-md', '1024px': 'max-w-lg',
      '1280px': 'max-w-xl', '1536px': 'max-w-2xl',
    };
    return presets[v] || null;
  },

  // 디스플레이
  'display': (v) => {
    const displayMap: Record<string, string> = {
      'none': 'hidden', 'block': 'block', 'inline': 'inline',
      'inline-block': 'inline-block', 'flex': 'flex', 'inline-flex': 'inline-flex',
      'grid': 'grid', 'inline-grid': 'inline-grid',
    };
    return displayMap[v] || null;
  },
  'flex-direction': (v) => {
    const dirMap: Record<string, string> = {
      'row': 'flex-row', 'row-reverse': 'flex-row-reverse',
      'column': 'flex-col', 'column-reverse': 'flex-col-reverse',
    };
    return dirMap[v] || null;
  },
  'justify-content': (v) => {
    const justifyMap: Record<string, string> = {
      'flex-start': 'justify-start', 'flex-end': 'justify-end',
      'center': 'justify-center', 'space-between': 'justify-between',
      'space-around': 'justify-around', 'space-evenly': 'justify-evenly',
    };
    return justifyMap[v] || null;
  },
  'align-items': (v) => {
    const alignMap: Record<string, string> = {
      'flex-start': 'items-start', 'flex-end': 'items-end',
      'center': 'items-center', 'baseline': 'items-baseline',
      'stretch': 'items-stretch',
    };
    return alignMap[v] || null;
  },
  'flex-wrap': (v) => {
    const wrapMap: Record<string, string> = {
      'wrap': 'flex-wrap', 'nowrap': 'flex-nowrap', 'wrap-reverse': 'flex-wrap-reverse',
    };
    return wrapMap[v] || null;
  },

  // 테두리
  'border-radius': (v) => {
    if (v === '0') return 'rounded-none';
    if (v === '9999px' || v === '50%') return 'rounded-full';
    const val = parseInt(v);
    if (isNaN(val)) return null;
    if (val <= 2) return 'rounded-sm';
    if (val <= 4) return 'rounded';
    if (val <= 6) return 'rounded-md';
    if (val <= 8) return 'rounded-lg';
    if (val <= 12) return 'rounded-xl';
    return 'rounded-2xl';
  },
  'border-width': (v) => {
    if (v === '0') return 'border-0';
    if (v === '1px') return 'border';
    if (v === '2px') return 'border-2';
    if (v === '4px') return 'border-4';
    if (v === '8px') return 'border-8';
    return null;
  },
  'border': (v) => {
    if (v === 'none') return 'border-0';
    if (v.includes('1px solid')) return 'border';
    return null;
  },

  // 그림자
  'box-shadow': (v) => {
    if (v === 'none') return 'shadow-none';
    if (v.includes('0 1px 2px')) return 'shadow-sm';
    if (v.includes('0 1px 3px')) return 'shadow';
    if (v.includes('0 4px 6px')) return 'shadow-md';
    if (v.includes('0 10px 15px')) return 'shadow-lg';
    if (v.includes('0 20px 25px')) return 'shadow-xl';
    if (v.includes('0 25px 50px')) return 'shadow-2xl';
    return null;
  },

  // 위치
  'position': (v) => {
    const posMap: Record<string, string> = {
      'static': 'static', 'relative': 'relative', 'absolute': 'absolute',
      'fixed': 'fixed', 'sticky': 'sticky',
    };
    return posMap[v] || null;
  },

  // 오버플로우
  'overflow': (v) => {
    const overflowMap: Record<string, string> = {
      'auto': 'overflow-auto', 'hidden': 'overflow-hidden',
      'visible': 'overflow-visible', 'scroll': 'overflow-scroll',
    };
    return overflowMap[v] || null;
  },

  // 커서
  'cursor': (v) => {
    const cursorMap: Record<string, string> = {
      'pointer': 'cursor-pointer', 'default': 'cursor-default',
      'wait': 'cursor-wait', 'text': 'cursor-text', 'move': 'cursor-move',
      'not-allowed': 'cursor-not-allowed', 'grab': 'cursor-grab',
    };
    return cursorMap[v] || null;
  },

  // 투명도
  'opacity': (v) => {
    const opacity = parseFloat(v);
    if (isNaN(opacity)) return null;
    const percent = Math.round(opacity * 100);
    const validOpacities = [0, 5, 10, 20, 25, 30, 40, 50, 60, 70, 75, 80, 90, 95, 100];
    const closest = validOpacities.reduce((a, b) =>
      Math.abs(b - percent) < Math.abs(a - percent) ? b : a
    );
    return `opacity-${closest}`;
  },
};

// shadcn/ui 컴포넌트 매핑
const SHADCN_COMPONENT_MAP: Record<string, { import: string; component: string }> = {
  'button': { import: '@/components/ui/button', component: 'Button' },
  'input': { import: '@/components/ui/input', component: 'Input' },
  'card': { import: '@/components/ui/card', component: 'Card, CardHeader, CardContent, CardFooter' },
  'dialog': { import: '@/components/ui/dialog', component: 'Dialog, DialogTrigger, DialogContent' },
  'dropdown': { import: '@/components/ui/dropdown-menu', component: 'DropdownMenu' },
  'avatar': { import: '@/components/ui/avatar', component: 'Avatar, AvatarImage, AvatarFallback' },
  'badge': { import: '@/components/ui/badge', component: 'Badge' },
  'checkbox': { import: '@/components/ui/checkbox', component: 'Checkbox' },
  'select': { import: '@/components/ui/select', component: 'Select, SelectTrigger, SelectContent, SelectItem' },
  'tabs': { import: '@/components/ui/tabs', component: 'Tabs, TabsList, TabsTrigger, TabsContent' },
  'tooltip': { import: '@/components/ui/tooltip', component: 'Tooltip, TooltipTrigger, TooltipContent' },
  'switch': { import: '@/components/ui/switch', component: 'Switch' },
  'slider': { import: '@/components/ui/slider', component: 'Slider' },
  'progress': { import: '@/components/ui/progress', component: 'Progress' },
  'skeleton': { import: '@/components/ui/skeleton', component: 'Skeleton' },
  'separator': { import: '@/components/ui/separator', component: 'Separator' },
  'scroll-area': { import: '@/components/ui/scroll-area', component: 'ScrollArea' },
};

export interface GeneratorOptions {
  componentName: string;
  useShadcn?: boolean;
  useTypeScript?: boolean;
  useClientDirective?: boolean;
  propsInterface?: boolean;
}

export interface GeneratedComponent {
  tsx: string;
  tailwindClasses: string[];
  shadcnImports: string[];
  unconvertedStyles: string[];
  propsInterface?: string;
}

/**
 * CSS 스타일 문자열을 Tailwind 클래스로 변환
 */
export function cssToTailwind(cssString: string): { classes: string[]; unconverted: string[] } {
  const classes: string[] = [];
  const unconverted: string[] = [];

  // CSS 속성들 파싱
  const properties = cssString.split(';').filter(p => p.trim());

  for (const prop of properties) {
    const [key, value] = prop.split(':').map(s => s.trim());
    if (!key || !value) continue;

    const converter = CSS_TO_TAILWIND[key.toLowerCase()];
    if (converter) {
      const tailwindClass = converter(value);
      if (tailwindClass) {
        classes.push(tailwindClass);
      } else {
        unconverted.push(`${key}: ${value}`);
      }
    } else {
      unconverted.push(`${key}: ${value}`);
    }
  }

  return { classes, unconverted };
}

/**
 * HTML을 Next.js TSX 컴포넌트로 변환
 */
export function generateNextJsComponent(
  html: string,
  css: string,
  options: GeneratorOptions
): GeneratedComponent {
  const { componentName, useShadcn = true, useTypeScript = true, useClientDirective = false, propsInterface = true } = options;

  // PascalCase 컴포넌트 이름
  const pascalName = componentName
    .replace(/[^a-zA-Z0-9]/g, ' ')
    .split(' ')
    .filter(Boolean)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join('');

  // CSS를 Tailwind로 변환
  const { classes: tailwindClasses, unconverted: unconvertedStyles } = cssToTailwind(css);

  // HTML을 JSX로 변환
  const jsx = html
    // class -> className
    .replace(/\sclass=/g, ' className=')
    // for -> htmlFor
    .replace(/\sfor=/g, ' htmlFor=')
    // 셀프 클로징 태그
    .replace(/<(img|input|br|hr|meta|link)([^>]*)>/g, '<$1$2 />')
    // style 속성 변환
    .replace(/style="([^"]*)"/g, (_, styles) => {
      const styleObj: Record<string, string> = {};
      styles.split(';').forEach((s: string) => {
        const [key, val] = s.split(':').map((x: string) => x.trim());
        if (key && val) {
          // camelCase 변환
          const camelKey = key.replace(/-([a-z])/g, (_: string, c: string) => c.toUpperCase());
          styleObj[camelKey] = val;
        }
      });
      return `style={${JSON.stringify(styleObj)}}`;
    })
    // onclick 등 이벤트 속성 변환
    .replace(/onclick=/g, 'onClick=')
    .replace(/onchange=/g, 'onChange=')
    .replace(/onsubmit=/g, 'onSubmit=')
    .replace(/onfocus=/g, 'onFocus=')
    .replace(/onblur=/g, 'onBlur=')
    // tabindex -> tabIndex
    .replace(/tabindex=/g, 'tabIndex=')
    // checked 속성
    .replace(/checked(?=\s|>|\/)/g, 'defaultChecked')
    // disabled 속성
    .replace(/disabled(?=\s|>|\/)/g, 'disabled');

  // shadcn 컴포넌트 감지 및 import 수집
  const shadcnImports: string[] = [];
  if (useShadcn) {
    for (const [pattern, config] of Object.entries(SHADCN_COMPONENT_MAP)) {
      if (html.toLowerCase().includes(pattern) || jsx.toLowerCase().includes(pattern)) {
        shadcnImports.push(`import { ${config.component} } from '${config.import}';`);
      }
    }
  }

  // 컴포넌트 코드 생성
  const lines: string[] = [];

  // 'use client' 디렉티브
  if (useClientDirective) {
    lines.push("'use client';");
    lines.push('');
  }

  // imports
  lines.push("import React from 'react';");
  if (shadcnImports.length > 0) {
    lines.push(...shadcnImports);
  }
  lines.push('');

  // Props 인터페이스
  if (propsInterface && useTypeScript) {
    lines.push(`interface ${pascalName}Props {`);
    lines.push('  className?: string;');
    lines.push('  children?: React.ReactNode;');
    lines.push('}');
    lines.push('');
  }

  // 컴포넌트 함수
  const propsType = useTypeScript ? `{ className, children }: ${pascalName}Props` : '{ className, children }';
  lines.push(`export function ${pascalName}(${propsType}) {`);
  lines.push('  return (');
  lines.push(`    <div className={\`\${className || ''} ${tailwindClasses.join(' ')}\`.trim()}>`);

  // JSX 본문 (들여쓰기 적용)
  const jsxLines = jsx.split('\n').map(line => '      ' + line.trim()).filter(line => line.trim());
  lines.push(...jsxLines);

  lines.push('      {children}');
  lines.push('    </div>');
  lines.push('  );');
  lines.push('}');
  lines.push('');
  lines.push(`export default ${pascalName};`);
  lines.push('');

  // 변환되지 않은 스타일이 있으면 주석으로 추가
  if (unconvertedStyles.length > 0) {
    lines.push('/*');
    lines.push(' * Unconverted CSS styles (add to your CSS or convert manually):');
    unconvertedStyles.forEach(style => {
      lines.push(` * ${style}`);
    });
    lines.push(' */');
  }

  return {
    tsx: lines.join('\n'),
    tailwindClasses,
    shadcnImports,
    unconvertedStyles,
    propsInterface: propsInterface ? `interface ${pascalName}Props {\n  className?: string;\n  children?: React.ReactNode;\n}` : undefined,
  };
}

export default { generateNextJsComponent, cssToTailwind };
