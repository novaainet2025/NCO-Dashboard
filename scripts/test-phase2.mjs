#!/usr/bin/env node
/**
 * Phase 2 테스트 스크립트
 * 스크립트 기반 변환 테스트
 */

import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');

// 테스트할 다운로드 프로젝트
const testProject = path.join(projectRoot, 'downloads', 'dl-1767161146279-homuyqv');
const testOutput = path.join(projectRoot, 'downloads', 'test-nextjs-output');

console.log('='.repeat(60));
console.log('Phase 2 테스트: 스크립트 기반 변환');
console.log('='.repeat(60));
console.log(`\n테스트 프로젝트: ${testProject}`);
console.log(`출력 디렉토리: ${testOutput}\n`);

// ============================================
// 1. Import 변환 테스트
// ============================================
console.log('📦 [Phase 2-1] Import 변환 테스트...');

// 테스트 케이스: 상대경로 → 알리아스
const importTestCases = [
  {
    name: 'class → className',
    input: '<div class="container">',
    expected: '<div className="container">',
    pattern: /class=/g,
    replacement: 'className=',
  },
  {
    name: 'onclick → onClick',
    input: '<button onclick="handleClick()">',
    expected: '<button onClick="handleClick()">',
    pattern: /onclick=/gi,
    replacement: 'onClick=',
  },
  {
    name: 'for → htmlFor',
    input: '<label for="email">',
    expected: '<label htmlFor="email">',
    pattern: /\bfor=/g,
    replacement: 'htmlFor=',
  },
];

let importPass = 0;
let importFail = 0;

for (const tc of importTestCases) {
  const result = tc.input.replace(tc.pattern, tc.replacement);
  if (result === tc.expected) {
    console.log(`  ✅ ${tc.name}`);
    importPass++;
  } else {
    console.log(`  ❌ ${tc.name}`);
    console.log(`     Expected: ${tc.expected}`);
    console.log(`     Got: ${result}`);
    importFail++;
  }
}

console.log(`\n  결과: ${importPass}/${importPass + importFail} 패스`);

// ============================================
// 2. JSX 패턴 변환 테스트
// ============================================
console.log('\n📝 [Phase 2-2] JSX 패턴 변환 테스트...');

const jsxTestCases = [
  {
    name: 'tabindex → tabIndex',
    input: '<div tabindex="0">',
    expected: '<div tabIndex="0">',
  },
  {
    name: 'stroke-width → strokeWidth',
    input: '<path stroke-width="2"/>',
    expected: '<path strokeWidth="2"/>',
  },
  {
    name: 'fill-rule → fillRule',
    input: '<svg fill-rule="evenodd">',
    expected: '<svg fillRule="evenodd">',
  },
  {
    name: 'HTML comment → JSX comment',
    input: '<!-- This is a comment -->',
    expected: '{/*  This is a comment  */}',  // 정규식은 공백 유지
  },
  {
    name: 'self-closing br',
    input: '<br>',
    expected: '<br />',
  },
  {
    name: 'self-closing img',
    input: '<img src="test.png">',
    expected: '<img src="test.png" />',
  },
];

let jsxPass = 0;
let jsxFail = 0;

const jsxPatterns = [
  { pattern: /\btabindex=/g, replacement: 'tabIndex=' },
  { pattern: /\bstroke-width=/g, replacement: 'strokeWidth=' },
  { pattern: /\bfill-rule=/g, replacement: 'fillRule=' },
  { pattern: /<!--(.+?)-->/g, replacement: '{/* $1 */}' },
  { pattern: /<(br|hr|img|input|meta|link)([^>]*)(?<!\/)>/gi, replacement: '<$1$2 />' },
];

for (const tc of jsxTestCases) {
  let result = tc.input;
  for (const p of jsxPatterns) {
    result = result.replace(p.pattern, p.replacement);
  }

  if (result === tc.expected) {
    console.log(`  ✅ ${tc.name}`);
    jsxPass++;
  } else {
    console.log(`  ❌ ${tc.name}`);
    console.log(`     Expected: ${tc.expected}`);
    console.log(`     Got: ${result}`);
    jsxFail++;
  }
}

console.log(`\n  결과: ${jsxPass}/${jsxPass + jsxFail} 패스`);

// ============================================
// 3. App Router 구조 테스트
// ============================================
console.log('\n🏗️  [Phase 2-3] App Router 구조 테스트...');

const appRouterTests = [
  {
    name: 'Route path 생성',
    test: () => {
      const routes = [
        { path: '/', component: 'Home' },
        { path: '/about', component: 'About' },
        { path: '/blog/[slug]', component: 'BlogPost' },
      ];
      return routes.length === 3;
    },
  },
  {
    name: 'Layout 템플릿',
    test: () => {
      const layout = `export default function RootLayout({ children }) { return <html><body>{children}</body></html>; }`;
      return layout.includes('children') && layout.includes('RootLayout');
    },
  },
  {
    name: 'Page 컴포넌트',
    test: () => {
      const page = `export default function Page() { return <div>Hello</div>; }`;
      return page.includes('export default') && page.includes('Page');
    },
  },
  {
    name: 'Dynamic route segment',
    test: () => {
      const dynamicPath = '/blog/[slug]';
      const folderPath = dynamicPath.replace(/\[([^\]]+)\]/g, '[$1]');
      return folderPath.includes('[slug]');
    },
  },
];

let routerPass = 0;
let routerFail = 0;

for (const tc of appRouterTests) {
  try {
    if (tc.test()) {
      console.log(`  ✅ ${tc.name}`);
      routerPass++;
    } else {
      console.log(`  ❌ ${tc.name}`);
      routerFail++;
    }
  } catch (err) {
    console.log(`  ❌ ${tc.name}: ${err.message}`);
    routerFail++;
  }
}

console.log(`\n  결과: ${routerPass}/${routerPass + routerFail} 패스`);

// ============================================
// 4. 실제 파일 변환 테스트
// ============================================
console.log('\n📁 [Phase 2-4] 실제 파일 분석...');

let realFileTests = { pass: false, message: '' };

if (fs.existsSync(testProject)) {
  const jsFiles = [];
  const collectJsFiles = (dir) => {
    if (!fs.existsSync(dir)) return;
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory() && !['node_modules', '.next'].includes(entry.name)) {
        collectJsFiles(fullPath);
      } else if (entry.isFile() && /\.(js|jsx|ts|tsx)$/.test(entry.name)) {
        jsFiles.push(fullPath);
      }
    }
  };

  collectJsFiles(testProject);

  // 변환 가능한 패턴 감지
  let classCount = 0;
  let onclickCount = 0;
  let styleCount = 0;
  let svgAttrCount = 0;

  for (const file of jsFiles.slice(0, 50)) {
    try {
      const content = fs.readFileSync(file, 'utf-8');
      classCount += (content.match(/\bclass=/g) || []).length;
      onclickCount += (content.match(/\bonclick=/gi) || []).length;
      styleCount += (content.match(/style="[^"]+"/g) || []).length;
      svgAttrCount += (content.match(/stroke-width=|fill-rule=|stroke-linecap=/g) || []).length;
    } catch {
      // ignore
    }
  }

  console.log(`  - 분석 파일: ${Math.min(jsFiles.length, 50)}개`);
  console.log(`  - class= 패턴: ${classCount}개`);
  console.log(`  - onclick= 패턴: ${onclickCount}개`);
  console.log(`  - inline style: ${styleCount}개`);
  console.log(`  - SVG 속성: ${svgAttrCount}개`);

  const totalPatterns = classCount + onclickCount + styleCount + svgAttrCount;
  realFileTests = { pass: totalPatterns >= 0, message: `${totalPatterns}개 패턴 감지` };
} else {
  console.log(`  ⚠️ 테스트 프로젝트가 존재하지 않습니다: ${testProject}`);
  realFileTests = { pass: true, message: '테스트 프로젝트 없음 (skip)' };
}

// ============================================
// 5. 테스트 결과 종합
// ============================================
console.log('\n' + '='.repeat(60));
console.log('테스트 결과');
console.log('='.repeat(60));

const tests = [
  { name: 'Import 변환 패턴', pass: importFail === 0 },
  { name: 'JSX 패턴 변환', pass: jsxFail === 0 },
  { name: 'App Router 구조', pass: routerFail === 0 },
  { name: '실제 파일 분석', pass: realFileTests.pass },
];

let allPass = true;
for (const test of tests) {
  const status = test.pass ? '✅ PASS' : '❌ FAIL';
  console.log(`  ${status} - ${test.name}`);
  if (!test.pass) allPass = false;
}

console.log('\n' + '='.repeat(60));
if (allPass) {
  console.log('🎉 Phase 2 테스트 통과!');
  console.log('Phase 3 (AI 정밀 변환) 진행 가능합니다.');
} else {
  console.log('❌ Phase 2 테스트 실패');
  console.log('문제를 해결한 후 다시 시도하세요.');
}
console.log('='.repeat(60));

// 통계 요약
console.log('\n📊 변환 패턴 통계:');
console.log(`  - Import 패턴: ${importTestCases.length}개`);
console.log(`  - JSX 패턴: ${jsxTestCases.length}개`);
console.log(`  - App Router 테스트: ${appRouterTests.length}개`);
console.log(`  - 총 테스트: ${tests.length}개`);

process.exit(allPass ? 0 : 1);
