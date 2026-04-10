#!/usr/bin/env node
/**
 * Phase 1 테스트 스크립트
 * Next.js 마이그레이션 분석 테스트
 */

import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');

// 테스트할 다운로드 프로젝트
const testProject = path.join(projectRoot, 'downloads', 'dl-1767161146279-homuyqv');

console.log('='.repeat(60));
console.log('Phase 1 테스트: Next.js 마이그레이션 분석');
console.log('='.repeat(60));
console.log(`\n테스트 프로젝트: ${testProject}\n`);

// ============================================
// 1. 파일 분류 테스트
// ============================================
console.log('📁 [Phase 1-1] 파일 분류 테스트...');

const jsFiles = [];
const collectFiles = (dir, files = []) => {
  if (!fs.existsSync(dir)) return files;

  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!['node_modules', '.next', '.git'].includes(entry.name)) {
        collectFiles(fullPath, files);
      }
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (['.js', '.jsx', '.ts', '.tsx', '.mjs'].includes(ext)) {
        files.push(fullPath);
      }
    }
  }
  return files;
};

const files = collectFiles(testProject);
console.log(`  - JS/TS 파일 수: ${files.length}개`);

// 파일 분류
const categories = {
  minified: [],
  gsap: [],
  cssInJs: [],
  dynamicImport: [],
  browserApi: [],
  normal: []
};

for (const file of files) {
  try {
    const content = fs.readFileSync(file, 'utf-8');
    const lines = content.split('\n');
    const avgLineLength = content.length / Math.max(lines.length, 1);
    const relativePath = path.relative(testProject, file);

    // Minified 감지
    if (avgLineLength > 500 || (lines.length < 10 && content.length > 5000)) {
      categories.minified.push(relativePath);
      continue;
    }

    // GSAP 감지
    if (/gsap|ScrollTrigger|ScrollSmoother/i.test(content)) {
      categories.gsap.push(relativePath);
      continue;
    }

    // CSS-in-JS 감지
    if (/styled-components|@emotion|styled\.[a-z]+`/.test(content)) {
      categories.cssInJs.push(relativePath);
      continue;
    }

    // 동적 import 감지
    if (/import\s*\(/.test(content)) {
      categories.dynamicImport.push(relativePath);
      continue;
    }

    // 브라우저 API 감지
    if (/\bwindow\.|document\.|localStorage\.|navigator\./.test(content)) {
      categories.browserApi.push(relativePath);
      continue;
    }

    categories.normal.push(relativePath);
  } catch (err) {
    console.error(`  ⚠️ 파일 읽기 실패: ${file}`);
  }
}

console.log('\n📊 분류 결과:');
console.log(`  - Minified: ${categories.minified.length}개`);
console.log(`  - GSAP/ScrollTrigger: ${categories.gsap.length}개`);
console.log(`  - CSS-in-JS: ${categories.cssInJs.length}개`);
console.log(`  - Dynamic Import: ${categories.dynamicImport.length}개`);
console.log(`  - Browser API: ${categories.browserApi.length}개`);
console.log(`  - Normal: ${categories.normal.length}개`);

// ============================================
// 2. 변환 가능성 평가
// ============================================
console.log('\n📈 [Phase 1-3] 변환 가능성 평가...');

const autoConvert = categories.normal.length + categories.dynamicImport.length;
const aiConvert = categories.gsap.length + categories.cssInJs.length + categories.minified.length;
const browserApiConvert = categories.browserApi.length;

const total = files.length;
const autoPercent = total > 0 ? ((autoConvert / total) * 100).toFixed(1) : 0;
const aiPercent = total > 0 ? ((aiConvert / total) * 100).toFixed(1) : 0;
const browserPercent = total > 0 ? ((browserApiConvert / total) * 100).toFixed(1) : 0;

console.log('\n📊 변환 가능성 요약:');
console.log(`  - 자동 변환 (Script): ${autoConvert}개 (${autoPercent}%)`);
console.log(`  - AI 변환 필요: ${aiConvert}개 (${aiPercent}%)`);
console.log(`  - Browser API (Script+검토): ${browserApiConvert}개 (${browserPercent}%)`);

// ============================================
// 3. 테스트 결과
// ============================================
console.log('\n' + '='.repeat(60));
console.log('테스트 결과');
console.log('='.repeat(60));

const tests = [
  { name: '파일 수집', pass: files.length > 0 },
  { name: '파일 분류', pass: Object.values(categories).some(arr => arr.length > 0) },
  { name: '변환 가능성 평가', pass: total > 0 },
];

let allPass = true;
for (const test of tests) {
  const status = test.pass ? '✅ PASS' : '❌ FAIL';
  console.log(`  ${status} - ${test.name}`);
  if (!test.pass) allPass = false;
}

console.log('\n' + '='.repeat(60));
if (allPass) {
  console.log('🎉 Phase 1 테스트 통과!');
  console.log('Phase 2 진행 가능합니다.');
} else {
  console.log('❌ Phase 1 테스트 실패');
  console.log('문제를 해결한 후 다시 시도하세요.');
}
console.log('='.repeat(60));

// 상세 결과 출력
if (categories.minified.length > 0) {
  console.log('\n📦 Minified 파일 (AI 재작성 필요):');
  categories.minified.slice(0, 5).forEach(f => console.log(`  - ${f}`));
  if (categories.minified.length > 5) {
    console.log(`  ... 외 ${categories.minified.length - 5}개`);
  }
}

if (categories.gsap.length > 0) {
  console.log('\n🎬 GSAP 파일 (AI 변환 필요):');
  categories.gsap.slice(0, 5).forEach(f => console.log(`  - ${f}`));
  if (categories.gsap.length > 5) {
    console.log(`  ... 외 ${categories.gsap.length - 5}개`);
  }
}

process.exit(allPass ? 0 : 1);
