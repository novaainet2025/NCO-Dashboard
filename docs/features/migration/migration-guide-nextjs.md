# Next.js 마이그레이션 가이드: HTML/CSS/JS → Next.js 100% 시각적 동일 마이그레이션

> **목표**: 웹 다운로더로 받은 HTML/CSS/JS를 Next.js로 완벽하게 마이그레이션하면서 시각적 동일성과 기능을 100% 보존

---

## 📋 목차

1. [전략 개요](#전략-개요)
2. [1. Framer/Webflow 애니메이션 보존](#1-framerwebflow-애니메이션-보존)
3. [2. 에셋 처리](#2-에셋-처리)
4. [3. 반응형 유지](#3-반응형-유지)
5. [4. SEO 최적화](#4-seo-최적화)
6. [5. 컴포넌트 분리](#5-컴포넌트-분리)
7. [6. CSS-in-JS vs Tailwind](#6-css-in-js-vs-tailwind)
8. [7. 동적 기능](#7-동적-기능)
9. [마이그레이션 체크리스트](#마이그레이션-체크리스트)

---

## 전략 개요

### 핵심 원칙

1. **점진적 마이그레이션**: 한 번에 모든 것을 바꾸지 않고 단계적으로 진행
2. **시각적 픽셀 퍼펙트**: 원본과 100% 동일한 시각적 결과 보장
3. **성능 우선**: Next.js의 SSR/SSG를 활용한 성능 최적화
4. **유지보수성**: 컴포넌트 기반 구조로 확장성 확보

### 마이그레이션 단계

```
1단계: 프로젝트 셋업 및 기본 구조
  ↓
2단계: 정적 에셋 및 스타일 마이그레이션
  ↓
3단계: 컴포넌트 분리 및 변환
  ↓
4단계: 애니메이션 통합
  ↓
5단계: 동적 기능 구현
  ↓
6단계: SEO 및 성능 최적화
  ↓
7단계: 테스트 및 검증
```

---

## 1. Framer/Webflow 애니메이션 보존

### 1.1 Framer Motion 마이그레이션 전략

**현재 프로젝트 사용 패턴** (NCO Dashboard 기준):
- `framer-motion` v12.23.24 사용 중
- `motion`, `AnimatePresence` 활용
- Tailwind와 조합 사용

#### ✅ 권장 접근법: Framer Motion 유지

```typescript
// ✅ Next.js에서 Framer Motion 사용 (권장)
'use client'; // Client Component 필수

import { motion, AnimatePresence } from 'framer-motion';

export default function AnimatedComponent() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      transition={{ duration: 0.3 }}
      className="w-full h-full"
    >
      {/* 컨텐츠 */}
    </motion.div>
  );
}
```

#### 🔄 Webflow → Framer Motion 변환 가이드

**Webflow 애니메이션 분석 도구**:
```typescript
// scripts/analyze-webflow-animations.ts
interface WebflowAnimation {
  element: string;
  trigger: 'hover' | 'scroll' | 'click' | 'load';
  properties: {
    opacity?: number;
    transform?: string;
    duration?: number;
    easing?: string;
  };
}

// Webflow CSS 애니메이션을 Framer Motion variants로 변환
const convertWebflowToFramer = (webflowAnim: WebflowAnimation) => {
  return {
    initial: { opacity: 0 },
    animate: { 
      opacity: webflowAnim.properties.opacity || 1,
      // transform 파싱 필요
    },
    transition: {
      duration: webflowAnim.properties.duration || 0.3,
      ease: webflowAnim.properties.easing || 'easeOut',
    },
  };
};
```

#### 📦 Framer Motion 최적화 (Next.js)

```typescript
// lib/motion-config.ts - 공통 애니메이션 설정
export const fadeInUp = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -20 },
  transition: { duration: 0.3, ease: [0.4, 0, 0.2, 1] },
};

export const staggerContainer = {
  initial: {},
  animate: {
    transition: {
      staggerChildren: 0.1,
    },
  },
};

// 사용 예시
<motion.div variants={staggerContainer} initial="initial" animate="animate">
  {items.map((item) => (
    <motion.div key={item.id} variants={fadeInUp}>
      {item.content}
    </motion.div>
  ))}
</motion.div>
```

#### ⚠️ 주의사항

1. **Hydration 오류 방지**:
```typescript
// ❌ 잘못된 사용
<motion.div initial={{ opacity: 0 }}> {/* SSR에서 hydration mismatch */}

// ✅ 올바른 사용
const [mounted, setMounted] = useState(false);
useEffect(() => setMounted(true), []);

if (!mounted) return <div>Loading...</div>; // SSR fallback
return <motion.div initial={{ opacity: 0 }}>...</motion.div>;
```

2. **성능 최적화**:
```typescript
// layout.tsx - Framer Motion 최적화
import { LazyMotion, domAnimation } from 'framer-motion';

export default function RootLayout({ children }) {
  return (
    <LazyMotion features={domAnimation} strict>
      {children}
    </LazyMotion>
  );
}
```

### 1.2 CSS 애니메이션 보존

원본 HTML에 CSS `@keyframes`가 있다면:

```typescript
// styles/animations.css - 원본 CSS 애니메이션 보존
@keyframes slideInFromLeft {
  from {
    transform: translateX(-100%);
    opacity: 0;
  }
  to {
    transform: translateX(0);
    opacity: 1;
  }
}

// Tailwind로 변환
// tailwind.config.js
module.exports = {
  theme: {
    extend: {
      keyframes: {
        'slide-in-left': {
          '0%': { transform: 'translateX(-100%)', opacity: '0' },
          '100%': { transform: 'translateX(0)', opacity: '1' },
        },
      },
      animation: {
        'slide-in-left': 'slide-in-left 0.5s ease-out',
      },
    },
  },
};
```

---

## 2. 에셋 처리

### 2.1 이미지 최적화 (Next.js Image)

```typescript
// ❌ 일반 img 태그
<img src="/images/hero.jpg" alt="Hero" />

// ✅ Next.js Image 컴포넌트
import Image from 'next/image';

<Image
  src="/images/hero.jpg"
  alt="Hero"
  width={1920}
  height={1080}
  priority // Above-the-fold 이미지
  placeholder="blur" // blurDataURL 필요
  quality={90}
  sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
/>
```

### 2.2 에셋 마이그레이션 스크립트

```typescript
// scripts/migrate-assets.ts
import fs from 'fs';
import path from 'path';

interface AssetMapping {
  originalPath: string;
  nextPath: string;
  type: 'image' | 'font' | 'video' | 'other';
}

const migrateAssets = async (sourceDir: string, targetDir: string) => {
  const assets: AssetMapping[] = [];
  
  // 1. 이미지 파일 찾기
  const imageExtensions = ['.jpg', '.jpeg', '.png', '.webp', '.svg', '.gif'];
  const files = fs.readdirSync(sourceDir, { recursive: true });
  
  files.forEach((file) => {
    const ext = path.extname(file).toLowerCase();
    if (imageExtensions.includes(ext)) {
      const originalPath = path.join(sourceDir, file);
      const nextPath = `public/images/${path.basename(file)}`;
      
      // 파일 복사
      fs.copyFileSync(originalPath, path.join(targetDir, nextPath));
      
      assets.push({
        originalPath: file,
        nextPath: `/images/${path.basename(file)}`,
        type: 'image',
      });
    }
  });
  
  // 2. 매핑 파일 생성 (자동 import용)
  fs.writeFileSync(
    path.join(targetDir, 'lib/asset-mapping.json'),
    JSON.stringify(assets, null, 2)
  );
  
  return assets;
};
```

### 2.3 폰트 최적화

```typescript
// app/layout.tsx
import { Inter, Roboto } from 'next/font/google';

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
});

const roboto = Roboto({
  weight: ['400', '500', '700'],
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-roboto',
});

export default function RootLayout({ children }) {
  return (
    <html lang="ko" className={`${inter.variable} ${roboto.variable}`}>
      <body>{children}</body>
    </html>
  );
}

// tailwind.config.js
module.exports = {
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-inter)', 'sans-serif'],
        roboto: ['var(--font-roboto)', 'sans-serif'],
      },
    },
  },
};
```

### 2.4 SVG 최적화

```typescript
// components/icons/Icon.tsx
import { ReactSVG } from 'react-svg';

// ❌ 인라인 SVG (번들 크기 증가)
<svg>...</svg>

// ✅ SVG 컴포넌트화
export const Icon = ({ name, className }: { name: string; className?: string }) => {
  return (
    <ReactSVG
      src={`/icons/${name}.svg`}
      className={className}
      beforeInjection={(svg) => {
        svg.setAttribute('class', className || '');
      }}
    />
  );
};

// 또는 SVGR 사용 (권장)
// next.config.js
module.exports = {
  webpack(config) {
    config.module.rules.push({
      test: /\.svg$/,
      use: ['@svgr/webpack'],
    });
    return config;
  },
};

// 사용
import Icon from '@/icons/icon.svg';
<Icon className="w-6 h-6" />
```

---

## 3. 반응형 유지

### 3.1 Tailwind 반응형 전략

```typescript
// 원본 CSS 미디어 쿼리 분석
@media (max-width: 768px) { ... }
@media (min-width: 769px) and (max-width: 1024px) { ... }

// Tailwind로 변환
<div className="
  w-full                    // 기본 (모바일)
  md:w-1/2                  // 768px 이상
  lg:w-1/3                  // 1024px 이상
  xl:w-1/4                  // 1280px 이상
">
```

### 3.2 커스텀 브레이크포인트

```typescript
// tailwind.config.js
module.exports = {
  theme: {
    screens: {
      'xs': '475px',   // 원본과 동일한 브레이크포인트
      'sm': '640px',
      'md': '768px',
      'lg': '1024px',
      'xl': '1280px',
      '2xl': '1536px',
    },
  },
};
```

### 3.3 반응형 컴포넌트 패턴

```typescript
// components/ResponsiveLayout.tsx
'use client';

import { useMediaQuery } from '@/hooks/use-media-query';

export default function ResponsiveLayout({ children }) {
  const isMobile = useMediaQuery('(max-width: 768px)');
  const isTablet = useMediaQuery('(min-width: 769px) and (max-width: 1024px)');
  
  if (isMobile) {
    return <MobileLayout>{children}</MobileLayout>;
  }
  
  if (isTablet) {
    return <TabletLayout>{children}</TabletLayout>;
  }
  
  return <DesktopLayout>{children}</DesktopLayout>;
}

// hooks/use-media-query.ts
import { useState, useEffect } from 'react';

export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(false);
  
  useEffect(() => {
    const media = window.matchMedia(query);
    if (media.matches !== matches) {
      setMatches(media.matches);
    }
    
    const listener = () => setMatches(media.matches);
    media.addEventListener('change', listener);
    return () => media.removeEventListener('change', listener);
  }, [matches, query]);
  
  return matches;
}
```

### 3.4 반응형 테스트

```typescript
// tests/responsive.spec.ts (Playwright)
import { test, expect } from '@playwright/test';

const viewports = [
  { width: 375, height: 667, name: 'Mobile' },
  { width: 768, height: 1024, name: 'Tablet' },
  { width: 1920, height: 1080, name: 'Desktop' },
];

viewports.forEach(({ width, height, name }) => {
  test(`Layout matches original on ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    
    // 시각적 회귀 테스트
    await expect(page).toHaveScreenshot(`layout-${name.toLowerCase()}.png`);
  });
});
```

---

## 4. SEO 최적화

### 4.1 메타데이터 설정

```typescript
// app/layout.tsx
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: {
    default: '사이트 제목',
    template: '%s | 사이트 제목',
  },
  description: '사이트 설명',
  keywords: ['키워드1', '키워드2'],
  authors: [{ name: '작성자' }],
  openGraph: {
    type: 'website',
    locale: 'ko_KR',
    url: 'https://example.com',
    siteName: '사이트 이름',
    title: 'OG 제목',
    description: 'OG 설명',
    images: [
      {
        url: '/og-image.jpg',
        width: 1200,
        height: 630,
        alt: 'OG 이미지',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Twitter 제목',
    description: 'Twitter 설명',
    images: ['/twitter-image.jpg'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
};
```

### 4.2 동적 메타데이터

```typescript
// app/products/[id]/page.tsx
import type { Metadata } from 'next';

export async function generateMetadata({ params }): Promise<Metadata> {
  const product = await getProduct(params.id);
  
  return {
    title: product.name,
    description: product.description,
    openGraph: {
      images: [product.image],
    },
  };
}
```

### 4.3 구조화된 데이터 (JSON-LD)

```typescript
// components/StructuredData.tsx
export function StructuredData({ data }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}

// 사용 예시
<StructuredData
  data={{
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: '사이트 이름',
    url: 'https://example.com',
  }}
/>
```

### 4.4 사이트맵 및 robots.txt

```typescript
// app/sitemap.ts
import { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: 'https://example.com',
      lastModified: new Date(),
      changeFrequency: 'yearly',
      priority: 1,
    },
    {
      url: 'https://example.com/about',
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.8,
    },
  ];
}

// app/robots.ts
import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: '/private/',
    },
    sitemap: 'https://example.com/sitemap.xml',
  };
}
```

---

## 5. 컴포넌트 분리

### 5.1 컴포넌트 분리 전략

**원칙**: 단일 책임 원칙 (SRP) 적용

```typescript
// ❌ 거대한 단일 컴포넌트
function HomePage() {
  return (
    <div>
      {/* 헤더 */}
      {/* 히어로 섹션 */}
      {/* 기능 섹션 */}
      {/* 푸터 */}
    </div>
  );
}

// ✅ 컴포넌트 분리
// components/layout/Header.tsx
export function Header() { ... }

// components/sections/HeroSection.tsx
export function HeroSection() { ... }

// components/sections/FeaturesSection.tsx
export function FeaturesSection() { ... }

// app/page.tsx
import { Header } from '@/components/layout/Header';
import { HeroSection } from '@/components/sections/HeroSection';
import { FeaturesSection } from '@/components/sections/FeaturesSection';

export default function HomePage() {
  return (
    <>
      <Header />
      <HeroSection />
      <FeaturesSection />
    </>
  );
}
```

### 5.2 HTML → React 컴포넌트 변환

```typescript
// scripts/html-to-react-converter.ts
import { parse } from 'node-html-parser';
import fs from 'fs';

interface ComponentMapping {
  htmlSelector: string;
  componentName: string;
  props: string[];
}

const convertHTMLToComponent = (html: string, mapping: ComponentMapping) => {
  const root = parse(html);
  const element = root.querySelector(mapping.htmlSelector);
  
  // JSX 변환 로직
  const jsx = `
    export default function ${mapping.componentName}({ ${mapping.props.join(', ')} }) {
      return (
        ${convertToJSX(element)}
      );
    }
  `;
  
  return jsx;
};
```

### 5.3 컴포넌트 구조 예시

```
components/
├── layout/
│   ├── Header.tsx
│   ├── Footer.tsx
│   └── Navigation.tsx
├── sections/
│   ├── HeroSection.tsx
│   ├── FeaturesSection.tsx
│   └── TestimonialsSection.tsx
├── ui/
│   ├── Button.tsx
│   ├── Card.tsx
│   └── Modal.tsx
└── shared/
    ├── Logo.tsx
    └── SocialLinks.tsx
```

### 5.4 재사용 가능한 컴포넌트 패턴

```typescript
// components/ui/Button.tsx
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:bg-primary/90',
        destructive: 'bg-destructive text-destructive-foreground hover:bg-destructive/90',
        outline: 'border border-input bg-background hover:bg-accent',
      },
      size: {
        default: 'h-10 px-4 py-2',
        sm: 'h-9 rounded-md px-3',
        lg: 'h-11 rounded-md px-8',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return (
    <button
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}
```

---

## 6. CSS-in-JS vs Tailwind

### 6.1 현재 프로젝트 기준: Tailwind 권장 ✅

**이유**:
1. 이미 Tailwind 사용 중 (NCO Dashboard)
2. Next.js와 최적화된 통합
3. 번들 크기 최소화
4. 개발 생산성 향상

### 6.2 Tailwind 전략

```typescript
// ✅ Tailwind 사용 (권장)
<div className="flex items-center justify-between p-4 bg-white rounded-lg shadow-md">
  <h2 className="text-2xl font-bold text-gray-900">제목</h2>
  <button className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600">
    버튼
  </button>
</div>
```

### 6.3 CSS-in-JS가 필요한 경우

**제한적 사용 시나리오**:
- 동적 스타일링이 복잡한 경우
- 테마 시스템이 복잡한 경우

```typescript
// styled-components 사용 (선택적)
'use client';

import styled from 'styled-components';

const DynamicButton = styled.button<{ $isActive: boolean }>`
  background-color: ${props => props.$isActive ? '#blue' : '#gray'};
  transition: background-color 0.3s;
`;

// 또는 CSS Modules (권장)
// components/Button.module.css
.button {
  background-color: var(--primary);
}

.active {
  background-color: var(--primary-active);
}

// components/Button.tsx
import styles from './Button.module.css';
<button className={`${styles.button} ${isActive ? styles.active : ''}`}>
```

### 6.4 하이브리드 접근법

```typescript
// Tailwind + CSS Modules 조합
// components/ComplexComponent.tsx
import styles from './ComplexComponent.module.css';

export function ComplexComponent() {
  return (
    <div className="flex items-center p-4"> {/* Tailwind */}
      <div className={styles.customAnimation}> {/* CSS Modules */}
        컨텐츠
      </div>
    </div>
  );
}

// ComplexComponent.module.css
.customAnimation {
  animation: complex-keyframe 2s infinite;
}

@keyframes complex-keyframe {
  /* 복잡한 애니메이션 */
}
```

---

## 7. 동적 기능

### 7.1 클라이언트 컴포넌트 전략

```typescript
// ✅ 클라이언트 컴포넌트 (인터랙션 필요 시)
'use client';

import { useState } from 'react';

export default function InteractiveComponent() {
  const [count, setCount] = useState(0);
  
  return (
    <button onClick={() => setCount(count + 1)}>
      클릭: {count}
    </button>
  );
}
```

### 7.2 서버 컴포넌트 우선

```typescript
// ✅ 서버 컴포넌트 (기본)
// app/products/page.tsx
import { getProducts } from '@/lib/products';

export default async function ProductsPage() {
  const products = await getProducts(); // 서버에서 데이터 페칭
  
  return (
    <div>
      {products.map(product => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}
```

### 7.3 폼 처리

```typescript
// app/contact/page.tsx
'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

const contactSchema = z.object({
  name: z.string().min(1, '이름을 입력하세요'),
  email: z.string().email('올바른 이메일을 입력하세요'),
  message: z.string().min(10, '메시지는 최소 10자 이상이어야 합니다'),
});

export default function ContactPage() {
  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(contactSchema),
  });
  
  const onSubmit = async (data) => {
    // 서버 액션 또는 API 라우트 호출
    await submitContact(data);
  };
  
  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      {/* 폼 필드 */}
    </form>
  );
}
```

### 7.4 서버 액션

```typescript
// app/actions/contact.ts
'use server';

import { z } from 'zod';

const contactSchema = z.object({
  name: z.string(),
  email: z.string().email(),
  message: z.string(),
});

export async function submitContact(formData: FormData) {
  const data = contactSchema.parse({
    name: formData.get('name'),
    email: formData.get('email'),
    message: formData.get('message'),
  });
  
  // 데이터베이스 저장 또는 이메일 발송
  await saveContact(data);
  
  return { success: true };
}

// 사용
// app/contact/page.tsx
import { submitContact } from '@/app/actions/contact';

export default function ContactPage() {
  return (
    <form action={submitContact}>
      <input name="name" />
      <input name="email" type="email" />
      <textarea name="message" />
      <button type="submit">제출</button>
    </form>
  );
}
```

### 7.5 API 라우트

```typescript
// app/api/products/route.ts
import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const category = searchParams.get('category');
  
  const products = await getProducts({ category });
  
  return NextResponse.json(products);
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const product = await createProduct(body);
  
  return NextResponse.json(product, { status: 201 });
}
```

---

## 마이그레이션 체크리스트

### ✅ Phase 1: 준비 단계

- [ ] Next.js 프로젝트 생성 (`npx create-next-app@latest`)
- [ ] 원본 HTML/CSS/JS 분석 및 문서화
- [ ] 에셋 목록 작성 및 분류
- [ ] 컴포넌트 구조 설계
- [ ] 브레이크포인트 및 반응형 기준 정의

### ✅ Phase 2: 기본 구조

- [ ] 레이아웃 컴포넌트 생성 (Header, Footer, Navigation)
- [ ] 글로벌 스타일 설정 (Tailwind)
- [ ] 폰트 및 에셋 마이그레이션
- [ ] 기본 페이지 라우팅 설정

### ✅ Phase 3: 컴포넌트 변환

- [ ] 섹션별 컴포넌트 분리
- [ ] UI 컴포넌트 라이브러리 구축
- [ ] 스타일 변환 (CSS → Tailwind)
- [ ] 반응형 클래스 적용

### ✅ Phase 4: 애니메이션 통합

- [ ] Framer Motion 설치 및 설정
- [ ] CSS 애니메이션 → Framer Motion 변환
- [ ] Webflow 애니메이션 분석 및 재현
- [ ] 성능 최적화 (LazyMotion)

### ✅ Phase 5: 동적 기능

- [ ] 클라이언트 컴포넌트 식별 및 변환
- [ ] 폼 처리 구현
- [ ] API 라우트 또는 서버 액션 설정
- [ ] 상태 관리 (필요 시)

### ✅ Phase 6: SEO 및 성능

- [ ] 메타데이터 설정
- [ ] 구조화된 데이터 추가
- [ ] 이미지 최적화 (Next.js Image)
- [ ] 사이트맵 및 robots.txt 생성

### ✅ Phase 7: 테스트 및 검증

- [ ] 시각적 회귀 테스트 (Playwright)
- [ ] 반응형 테스트 (다양한 디바이스)
- [ ] 성능 테스트 (Lighthouse)
- [ ] SEO 검증 (Google Search Console)
- [ ] 접근성 테스트 (a11y)

### ✅ Phase 8: 배포

- [ ] 프로덕션 빌드 테스트
- [ ] 환경 변수 설정
- [ ] 배포 파이프라인 구성
- [ ] 모니터링 설정

---

## 🎯 최종 권장사항

### 기술 스택

1. **프레임워크**: Next.js 14+ (App Router)
2. **스타일링**: Tailwind CSS (주) + CSS Modules (보조)
3. **애니메이션**: Framer Motion
4. **타입 안전성**: TypeScript
5. **폼 처리**: React Hook Form + Zod
6. **테스트**: Playwright (E2E) + Vitest (단위)

### 성능 최적화

1. **이미지**: Next.js Image 컴포넌트 필수 사용
2. **폰트**: next/font로 자동 최적화
3. **코드 분할**: 동적 import 활용
4. **캐싱**: ISR (Incremental Static Regeneration) 활용

### 유지보수성

1. **컴포넌트**: 단일 책임 원칙 준수
2. **타입**: 엄격한 TypeScript 설정
3. **문서화**: JSDoc 주석 추가
4. **테스트**: 핵심 기능 80% 이상 커버리지

---

## 📚 참고 자료

- [Next.js 공식 문서](https://nextjs.org/docs)
- [Framer Motion 문서](https://www.framer.com/motion/)
- [Tailwind CSS 문서](https://tailwindcss.com/docs)
- [Next.js Image 최적화 가이드](https://nextjs.org/docs/app/building-your-application/optimizing/images)

---

**작성일**: 2025-01-28  
**작성자**: AI Assistant  
**프로젝트**: NCO Dashboard 마이그레이션 가이드
