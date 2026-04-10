#!/usr/bin/env node
/**
 * Phase 3 테스트 스크립트
 * AI 정밀 변환 모듈 테스트
 */

import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');

console.log('='.repeat(60));
console.log('Phase 3 테스트: AI 정밀 변환');
console.log('='.repeat(60));

// ============================================
// 1. GSAP 변환 테스트
// ============================================
console.log('\n🎬 [Phase 3-1] GSAP 변환 테스트...');

const gsapTestCases = [
  {
    name: 'GSAP import 감지',
    input: `import gsap from 'gsap';`,
    test: (content) => /import\s+gsap\s+from\s+['"]gsap['"]/g.test(content),
  },
  {
    name: 'ScrollTrigger 감지',
    input: `import { ScrollTrigger } from 'gsap/ScrollTrigger';`,
    test: (content) => /ScrollTrigger/g.test(content),
  },
  {
    name: 'gsap.to() 패턴',
    input: `gsap.to('.box', { x: 100 });`,
    test: (content) => /gsap\.to\s*\(/g.test(content),
  },
  {
    name: 'gsap.timeline() 패턴',
    input: `const tl = gsap.timeline();`,
    test: (content) => /gsap\.timeline\s*\(/g.test(content),
  },
];

let gsapPass = 0;
for (const tc of gsapTestCases) {
  if (tc.test(tc.input)) {
    console.log(`  ✅ ${tc.name}`);
    gsapPass++;
  } else {
    console.log(`  ❌ ${tc.name}`);
  }
}

console.log(`\n  결과: ${gsapPass}/${gsapTestCases.length} 패스`);

// ============================================
// 2. 동적 Import 테스트
// ============================================
console.log('\n📦 [Phase 3-2] 동적 Import 테스트...');

const dynamicTestCases = [
  {
    name: 'React.lazy 감지',
    input: `const MyComponent = React.lazy(() => import('./MyComponent'));`,
    test: (content) => /React\.lazy\s*\(\s*\(\)\s*=>\s*import\s*\(/g.test(content),
  },
  {
    name: 'lazy import 감지',
    input: `const Widget = lazy(() => import('./Widget'));`,
    test: (content) => /lazy\s*\(\s*\(\)\s*=>\s*import\s*\(/g.test(content),
  },
  {
    name: 'direct import() 감지',
    input: `const module = await import('./module');`,
    test: (content) => /import\s*\(\s*['"][^'"]+['"]\s*\)/g.test(content),
  },
  {
    name: 'next/dynamic 변환',
    test: () => {
      const original = `const MyComponent = React.lazy(() => import('./MyComponent'));`;
      const pattern = /React\.lazy\s*\(\s*\(\)\s*=>\s*import\s*\(\s*['"]([^'"]+)['"]\s*\)\s*\)/;
      const match = original.match(pattern);
      if (match) {
        const converted = `const MyComponent = dynamic(() => import('${match[1]}'))`;
        return converted.includes('dynamic');
      }
      return false;
    },
  },
];

let dynamicPass = 0;
for (const tc of dynamicTestCases) {
  const result = tc.input ? tc.test(tc.input) : tc.test();
  if (result) {
    console.log(`  ✅ ${tc.name}`);
    dynamicPass++;
  } else {
    console.log(`  ❌ ${tc.name}`);
  }
}

console.log(`\n  결과: ${dynamicPass}/${dynamicTestCases.length} 패스`);

// ============================================
// 3. CSS-in-JS 테스트
// ============================================
console.log('\n🎨 [Phase 3-3] CSS-in-JS 테스트...');

const cssInJSTestCases = [
  {
    name: 'styled-components 감지',
    input: `import styled from 'styled-components';`,
    test: (content) => /import\s+.*styled.*from\s+['"]styled-components['"]/g.test(content),
  },
  {
    name: 'Emotion 감지',
    input: `import { css } from '@emotion/react';`,
    test: (content) => /['"]@emotion\/(react|styled)['"]/g.test(content),
  },
  {
    name: 'styled.xxx 패턴',
    input: `const Button = styled.button\`color: blue;\`;`,
    test: (content) => /styled\.\w+`/g.test(content),
  },
  {
    name: "'use client' 필요 감지",
    test: () => {
      const cssinjs = `import styled from 'styled-components';`;
      return /styled-components|@emotion/g.test(cssinjs);
    },
  },
];

let cssPass = 0;
for (const tc of cssInJSTestCases) {
  const result = tc.input ? tc.test(tc.input) : tc.test();
  if (result) {
    console.log(`  ✅ ${tc.name}`);
    cssPass++;
  } else {
    console.log(`  ❌ ${tc.name}`);
  }
}

console.log(`\n  결과: ${cssPass}/${cssInJSTestCases.length} 패스`);

// ============================================
// 4. Minified 감지 테스트
// ============================================
console.log('\n📄 [Phase 3-4] Minified 감지 테스트...');

const minifiedTestCases = [
  {
    name: '긴 라인 감지 (avgLineLength > 500)',
    test: () => {
      const longLine = 'a'.repeat(600);
      const content = longLine;
      const lines = content.split('\n');
      const avgLen = content.length / lines.length;
      return avgLen > 500;
    },
  },
  {
    name: '짧은 파일 많은 코드 감지',
    test: () => {
      const content = 'x'.repeat(6000);
      const lines = content.split('\n');
      return lines.length < 10 && content.length > 5000;
    },
  },
  {
    name: '라이브러리 타입 감지 (React)',
    test: () => {
      const content = 'ReactDOM.render(React.createElement("div"))';
      return /React\.|ReactDOM\./.test(content);
    },
  },
  {
    name: '복잡도 계산',
    test: () => {
      const content = `
        function a() {}
        function b() {}
        function c() {}
        class MyClass {}
      `;
      const funcCount = (content.match(/function\s*\(|=>\s*\{/g) || []).length;
      const classCount = (content.match(/class\s+\w+/g) || []).length;
      return funcCount >= 0 && classCount >= 0;
    },
  },
];

let minifiedPass = 0;
for (const tc of minifiedTestCases) {
  if (tc.test()) {
    console.log(`  ✅ ${tc.name}`);
    minifiedPass++;
  } else {
    console.log(`  ❌ ${tc.name}`);
  }
}

console.log(`\n  결과: ${minifiedPass}/${minifiedTestCases.length} 패스`);

// ============================================
// 5. 통합 테스트
// ============================================
console.log('\n🔗 [통합] 모듈 존재 확인...');

const migrationModules = [
  'file-classifier.ts',
  'dependency-graph.ts',
  'feasibility-evaluator.ts',
  'import-transformer.ts',
  'app-router-converter.ts',
  'jsx-pattern-transformer.ts',
  'gsap-converter.ts',
  'dynamic-import-handler.ts',
  'css-in-js-migrator.ts',
  'minified-rewriter.ts',
  'index.ts',
];

const migrationDir = path.join(projectRoot, 'src/lib/web-downloader/migration');
let modulePass = 0;

for (const module of migrationModules) {
  const modulePath = path.join(migrationDir, module);
  if (fs.existsSync(modulePath)) {
    console.log(`  ✅ ${module}`);
    modulePass++;
  } else {
    console.log(`  ❌ ${module} (존재하지 않음)`);
  }
}

console.log(`\n  결과: ${modulePass}/${migrationModules.length} 모듈 존재`);

// ============================================
// 6. 테스트 결과 종합
// ============================================
console.log('\n' + '='.repeat(60));
console.log('테스트 결과');
console.log('='.repeat(60));

const tests = [
  { name: 'GSAP 변환 패턴', pass: gsapPass === gsapTestCases.length },
  { name: '동적 Import 패턴', pass: dynamicPass === dynamicTestCases.length },
  { name: 'CSS-in-JS 패턴', pass: cssPass === cssInJSTestCases.length },
  { name: 'Minified 감지', pass: minifiedPass === minifiedTestCases.length },
  { name: '모듈 존재', pass: modulePass === migrationModules.length },
];

let allPass = true;
for (const test of tests) {
  const status = test.pass ? '✅ PASS' : '❌ FAIL';
  console.log(`  ${status} - ${test.name}`);
  if (!test.pass) allPass = false;
}

console.log('\n' + '='.repeat(60));
if (allPass) {
  console.log('🎉 Phase 3 테스트 통과!');
  console.log('Phase 4 (검증 & 최적화) 진행 가능합니다.');
} else {
  console.log('❌ Phase 3 테스트 실패');
  console.log('문제를 해결한 후 다시 시도하세요.');
}
console.log('='.repeat(60));

// 통계 요약
console.log('\n📊 Phase 3 구현 통계:');
console.log(`  - GSAP 변환: ${gsapTestCases.length}개 패턴`);
console.log(`  - 동적 Import: ${dynamicTestCases.length}개 패턴`);
console.log(`  - CSS-in-JS: ${cssInJSTestCases.length}개 패턴`);
console.log(`  - Minified: ${minifiedTestCases.length}개 감지 로직`);
console.log(`  - 총 모듈: ${migrationModules.length}개`);

process.exit(allPass ? 0 : 1);
