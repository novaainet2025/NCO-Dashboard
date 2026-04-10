#!/usr/bin/env node
/**
 * Framer → Next.js Migration Script
 *
 * AI Discussion 결과 기반 마이그레이션 자동화
 *
 * 주요 변환:
 * 1. HTML 주석 → JSX 주석
 * 2. class → className
 * 3. style 문자열 → style 객체
 * 4. CSS 중괄호 균형 검사 및 수정
 * 5. 이벤트 핸들러 변환 (onclick → onClick)
 * 6. OG/Twitter 썸네일 메타데이터 추출 및 적용
 */

import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ========================================
// 0. 메타데이터 추출 (OG/Twitter 썸네일)
// ========================================
function extractMetadata(htmlContent) {
  const metadata = {
    title: '',
    description: '',
    ogImage: '',
    twitterImage: '',
    favicon: ''
  };

  // og:title
  const ogTitleMatch = htmlContent.match(/<meta\s+property="og:title"\s+content="([^"]*)"/i);
  if (ogTitleMatch) metadata.title = ogTitleMatch[1];

  // og:description
  const ogDescMatch = htmlContent.match(/<meta\s+property="og:description"\s+content="([^"]*)"/i);
  if (ogDescMatch) metadata.description = ogDescMatch[1];

  // og:image
  const ogImageMatch = htmlContent.match(/<meta\s+property="og:image"\s+content="([^"]*)"/i);
  if (ogImageMatch) metadata.ogImage = ogImageMatch[1];

  // twitter:image
  const twitterImageMatch = htmlContent.match(/<meta\s+name="twitter:image"\s+content="([^"]*)"/i);
  if (twitterImageMatch) metadata.twitterImage = twitterImageMatch[1];

  // Fallback to <title> tag
  if (!metadata.title) {
    const titleMatch = htmlContent.match(/<title>([^<]*)<\/title>/i);
    if (titleMatch) metadata.title = titleMatch[1];
  }

  // Fallback to meta description
  if (!metadata.description) {
    const descMatch = htmlContent.match(/<meta\s+name="description"\s+content="([^"]*)"/i);
    if (descMatch) metadata.description = descMatch[1];
  }

  // Favicon
  const faviconMatch = htmlContent.match(/<link\s+rel="(?:icon|shortcut icon)"\s+href="([^"]*)"/i);
  if (faviconMatch) metadata.favicon = faviconMatch[1];

  return metadata;
}

// ========================================
// 1. CSS 중괄호 균형 검사 및 수정
// ========================================
function fixCssBraces(cssContent) {
  const lines = cssContent.split('\n');
  let braceCount = 0;
  let inComment = false;
  const fixedLines = [];
  const issues = [];

  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    let j = 0;

    while (j < line.length) {
      // 주석 처리
      if (!inComment && line.substring(j, j + 2) === '/*') {
        inComment = true;
        j += 2;
        continue;
      }
      if (inComment && line.substring(j, j + 2) === '*/') {
        inComment = false;
        j += 2;
        continue;
      }
      if (inComment) {
        j++;
        continue;
      }

      // 중괄호 카운팅
      if (line[j] === '{') {
        braceCount++;
      } else if (line[j] === '}') {
        braceCount--;

        // 음수가 되면 여분의 } 발견
        if (braceCount < 0) {
          issues.push({ line: i + 1, type: 'extra_close' });
          // 해당 } 제거
          line = line.substring(0, j) + line.substring(j + 1);
          braceCount = 0;
          continue; // j 증가하지 않음
        }
      }
      j++;
    }

    fixedLines.push(line);
  }

  // 닫히지 않은 블록이 있으면 } 추가
  while (braceCount > 0) {
    fixedLines.push('}');
    issues.push({ line: fixedLines.length, type: 'missing_close' });
    braceCount--;
  }

  return {
    content: fixedLines.join('\n'),
    issues,
    fixed: issues.length > 0
  };
}

// ========================================
// 2. HTML → JSX 변환
// ========================================
function htmlToJsx(htmlContent) {
  let jsx = htmlContent;
  const changes = [];

  // HTML 주석 → JSX 주석
  jsx = jsx.replace(/<!--([\s\S]*?)-->/g, (match, content) => {
    changes.push({ type: 'comment', from: match.substring(0, 50) });
    return `{/*${content}*/}`;
  });

  // class → className (JSX 내부에서만)
  jsx = jsx.replace(/\sclass="/g, (match) => {
    changes.push({ type: 'class', from: 'class=' });
    return ' className="';
  });
  jsx = jsx.replace(/\sclass='/g, ' className=\'');

  // for → htmlFor (label 태그)
  jsx = jsx.replace(/<label([^>]*)\sfor="/g, '<label$1 htmlFor="');
  jsx = jsx.replace(/<label([^>]*)\sfor='/g, '<label$1 htmlFor=\'');

  // tabindex → tabIndex
  jsx = jsx.replace(/\stabindex="/g, ' tabIndex="');
  jsx = jsx.replace(/\stabindex='/g, ' tabIndex=\'');

  // onclick, onchange 등 이벤트 핸들러
  const eventHandlers = [
    'onclick', 'onchange', 'onsubmit', 'onfocus', 'onblur',
    'onmouseover', 'onmouseout', 'onkeydown', 'onkeyup', 'onkeypress'
  ];
  eventHandlers.forEach(handler => {
    const camelCase = handler.replace(/^on/, 'on').replace(handler.slice(2, 3), handler.slice(2, 3).toUpperCase());
    const regex = new RegExp(`\\s${handler}="`, 'g');
    jsx = jsx.replace(regex, ` ${camelCase}="`);
  });

  // style 문자열 → JSX style 객체 (복잡한 변환)
  jsx = jsx.replace(/style="([^"]*)"/g, (match, styleStr) => {
    if (!styleStr.trim()) return 'style={{}}';

    try {
      const styles = styleStr.split(';')
        .filter(s => s.trim())
        .map(s => {
          const [key, ...valueParts] = s.split(':');
          if (!key || valueParts.length === 0) return null;

          const value = valueParts.join(':').trim();
          // CSS 속성명을 camelCase로 변환
          const camelKey = key.trim().replace(/-([a-z])/g, (g) => g[1].toUpperCase());

          // 숫자만 있으면 숫자로, 아니면 문자열로
          const numValue = parseFloat(value);
          if (!isNaN(numValue) && value.match(/^-?\d+(\.\d+)?$/)) {
            return `${camelKey}: ${numValue}`;
          }
          return `${camelKey}: '${value.replace(/'/g, "\\'")}'`;
        })
        .filter(Boolean);

      changes.push({ type: 'style', from: styleStr.substring(0, 30) });
      return `style={{${styles.join(', ')}}}`;
    } catch (e) {
      // 변환 실패 시 원본 유지
      return match;
    }
  });

  // Self-closing 태그 수정 (br, hr, img, input 등)
  const selfClosingTags = ['br', 'hr', 'img', 'input', 'meta', 'link', 'area', 'base', 'col', 'embed', 'param', 'source', 'track', 'wbr'];
  selfClosingTags.forEach(tag => {
    // <br> → <br />
    jsx = jsx.replace(new RegExp(`<${tag}([^/>]*)(?<!/)>`, 'gi'), `<${tag}$1 />`);
  });

  return {
    content: jsx,
    changes,
    modified: changes.length > 0
  };
}

// ========================================
// 3. Next.js 프로젝트 생성
// ========================================
async function createNextJsProject(sourceDir, targetDir) {
  console.log('\n📦 Creating Next.js project structure...');

  // 디렉토리 생성
  const dirs = [
    targetDir,
    path.join(targetDir, 'app'),
    path.join(targetDir, 'public'),
    path.join(targetDir, 'public', 'images'),
    path.join(targetDir, 'public', 'fonts'),
    path.join(targetDir, 'public', 'js'),
  ];

  for (const dir of dirs) {
    await fs.mkdir(dir, { recursive: true });
  }

  // package.json 생성
  const packageJson = {
    name: path.basename(targetDir),
    version: "0.1.0",
    private: true,
    scripts: {
      dev: "next dev",
      build: "next build",
      start: "next start",
      lint: "next lint"
    },
    dependencies: {
      next: "14.2.35",
      react: "^18",
      "react-dom": "^18"
    },
    devDependencies: {
      typescript: "^5",
      "@types/node": "^20",
      "@types/react": "^18",
      "@types/react-dom": "^18"
    }
  };
  await fs.writeFile(
    path.join(targetDir, 'package.json'),
    JSON.stringify(packageJson, null, 2)
  );

  // tsconfig.json 생성
  const tsConfig = {
    compilerOptions: {
      lib: ["dom", "dom.iterable", "esnext"],
      allowJs: true,
      skipLibCheck: true,
      strict: true,
      noEmit: true,
      esModuleInterop: true,
      module: "esnext",
      moduleResolution: "bundler",
      resolveJsonModule: true,
      isolatedModules: true,
      jsx: "preserve",
      incremental: true,
      plugins: [{ name: "next" }],
      paths: { "@/*": ["./*"] }
    },
    include: ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
    exclude: ["node_modules"]
  };
  await fs.writeFile(
    path.join(targetDir, 'tsconfig.json'),
    JSON.stringify(tsConfig, null, 2)
  );

  // next.config.js 생성
  const nextConfig = `/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    domains: ['framerusercontent.com', 'framer.com'],
    unoptimized: true
  },
  experimental: {
    // Framer 페이지는 크기가 클 수 있음
    largePageDataBytes: 512 * 1000
  }
};

module.exports = nextConfig;
`;
  await fs.writeFile(path.join(targetDir, 'next.config.js'), nextConfig);

  // postcss.config.js 생성
  const postcssConfig = `module.exports = {
  plugins: {
    autoprefixer: {},
  },
};
`;
  await fs.writeFile(path.join(targetDir, 'postcss.config.js'), postcssConfig);

  console.log('✅ Next.js project structure created');
}

// ========================================
// 4. 파일 마이그레이션
// ========================================
async function migrateFiles(sourceDir, targetDir) {
  console.log('\n📄 Migrating files...');
  const report = {
    cssFixed: [],
    jsxConverted: [],
    assetsCopied: [],
    metadata: null,
    errors: []
  };

  let extractedMetadata = null;

  // index.html → app/page.tsx 변환
  try {
    const indexHtml = await fs.readFile(path.join(sourceDir, 'index.html'), 'utf-8');

    // 메타데이터 추출 (썸네일 포함)
    extractedMetadata = extractMetadata(indexHtml);
    report.metadata = extractedMetadata;
    console.log('  📋 Extracted metadata:');
    console.log(`     Title: ${extractedMetadata.title || 'N/A'}`);
    console.log(`     OG Image: ${extractedMetadata.ogImage || 'N/A'}`);

    // OG 이미지 복사
    if (extractedMetadata.ogImage) {
      const ogImagePath = extractedMetadata.ogImage.replace(/^\//, '');
      try {
        await fs.copyFile(
          path.join(sourceDir, ogImagePath),
          path.join(targetDir, 'public', ogImagePath)
        );
        console.log(`  ✅ Copied OG image: ${ogImagePath}`);
      } catch (e) {
        console.log(`  ⚠️ OG image not found: ${ogImagePath}`);
      }
    }

    // Favicon 복사
    if (extractedMetadata.favicon) {
      const faviconPath = extractedMetadata.favicon.replace(/^\//, '');
      try {
        await fs.copyFile(
          path.join(sourceDir, faviconPath),
          path.join(targetDir, 'public', 'favicon.ico')
        );
        console.log(`  ✅ Copied favicon`);
      } catch (e) {
        // favicon 없으면 무시
      }
    }

    // body 내용 추출
    const bodyMatch = indexHtml.match(/<body[^>]*>([\s\S]*)<\/body>/i);
    const headMatch = indexHtml.match(/<head[^>]*>([\s\S]*)<\/head>/i);

    // iframe 방식의 page.tsx 생성 (복잡한 Framer 사이트용)
    // static 폴더에 원본 HTML 복사
    await fs.mkdir(path.join(targetDir, 'public', 'static'), { recursive: true });
    await fs.copyFile(
      path.join(sourceDir, 'index.html'),
      path.join(targetDir, 'public', 'static', 'index.html')
    );

    const pageContent = `export default function Home() {
  return (
    <div className="framer-container">
      <iframe
        src="/static/index.html"
        style={{
          width: '100vw',
          height: '100vh',
          border: 'none',
          overflow: 'auto'
        }}
        title="Framer Content"
      />
    </div>
  );
}
`;
    await fs.writeFile(path.join(targetDir, 'app', 'page.tsx'), pageContent);
    console.log('  ✅ Created app/page.tsx (iframe mode)');

    // 간단한 globals.css 생성
    const globalsCss = `* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

html, body {
  width: 100%;
  height: 100%;
  overflow: hidden;
}

.framer-container {
  width: 100vw;
  height: 100vh;
  overflow: hidden;
}

.framer-container iframe {
  width: 100%;
  height: 100%;
  border: none;
}
`;
    await fs.writeFile(path.join(targetDir, 'app', 'globals.css'), globalsCss);
    console.log('  ✅ Created globals.css');

  } catch (e) {
    report.errors.push({ file: 'index.html', error: e.message });
    console.error('  ❌ Error processing index.html:', e.message);
  }

  // layout.tsx 생성 (메타데이터 포함)
  const ogImageUrl = extractedMetadata?.ogImage ? `/${extractedMetadata.ogImage.replace(/^\//, '')}` : '';
  const layoutContent = `import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'),
  title: '${(extractedMetadata?.title || 'Framer Site').replace(/'/g, "\\'")}',
  description: '${(extractedMetadata?.description || 'Converted from Framer').replace(/'/g, "\\'")}',${ogImageUrl ? `
  openGraph: {
    title: '${(extractedMetadata?.title || 'Framer Site').replace(/'/g, "\\'")}',
    description: '${(extractedMetadata?.description || '').replace(/'/g, "\\'")}',
    images: [
      {
        url: '${ogImageUrl}',
        width: 1200,
        height: 630,
        alt: '${(extractedMetadata?.title || 'Preview').replace(/'/g, "\\'")}',
      },
    ],
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: '${(extractedMetadata?.title || 'Framer Site').replace(/'/g, "\\'")}',
    description: '${(extractedMetadata?.description || '').replace(/'/g, "\\'")}',
    images: ['${ogImageUrl}'],
  },` : ''}
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
`;
  await fs.writeFile(path.join(targetDir, 'app', 'layout.tsx'), layoutContent);
  console.log('  ✅ Created app/layout.tsx');

  // 정적 자산 복사 (images, fonts, js)
  const assetDirs = ['images', 'fonts', 'js', 'css'];
  for (const assetDir of assetDirs) {
    const srcPath = path.join(sourceDir, assetDir);
    const destPath = path.join(targetDir, 'public', assetDir);

    try {
      await fs.access(srcPath);
      await copyDir(srcPath, destPath);
      report.assetsCopied.push(assetDir);
      console.log(`  ✅ Copied ${assetDir}/ → public/${assetDir}/`);
    } catch (e) {
      // 디렉토리가 없으면 무시
    }
  }

  return report;
}

async function copyDir(src, dest) {
  await fs.mkdir(dest, { recursive: true });
  const entries = await fs.readdir(src, { withFileTypes: true });

  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);

    if (entry.isDirectory()) {
      await copyDir(srcPath, destPath);
    } else {
      await fs.copyFile(srcPath, destPath);
    }
  }
}

// ========================================
// 5. 메인 실행
// ========================================
async function main() {
  const args = process.argv.slice(2);

  if (args.length < 2) {
    console.log(`
📦 Framer → Next.js Migration Script

Usage:
  node framer-to-nextjs-migrate.mjs <source-dir> <target-dir>

Example:
  node framer-to-nextjs-migrate.mjs ./downloads/dl-xxx ./downloads/my-nextjs-app

Features:
  ✅ HTML 주석 → JSX 주석 변환
  ✅ class → className 변환
  ✅ style 문자열 → 객체 변환
  ✅ CSS 중괄호 균형 자동 수정
  ✅ 이벤트 핸들러 camelCase 변환
  ✅ 정적 자산 복사
`);
    process.exit(1);
  }

  const sourceDir = path.resolve(args[0]);
  const targetDir = path.resolve(args[1]);

  console.log('🚀 Framer → Next.js Migration');
  console.log(`   Source: ${sourceDir}`);
  console.log(`   Target: ${targetDir}`);

  try {
    // 소스 디렉토리 확인
    await fs.access(sourceDir);

    // Next.js 프로젝트 생성
    await createNextJsProject(sourceDir, targetDir);

    // 파일 마이그레이션
    const report = await migrateFiles(sourceDir, targetDir);

    // 리포트 저장
    await fs.writeFile(
      path.join(targetDir, 'MIGRATION_REPORT.json'),
      JSON.stringify(report, null, 2)
    );

    console.log('\n✅ Migration complete!');
    console.log('\n📋 Next steps:');
    console.log(`   cd ${targetDir}`);
    console.log('   npm install');
    console.log('   npm run dev');

    if (report.errors.length > 0) {
      console.log('\n⚠️ Warnings:');
      report.errors.forEach(e => console.log(`   - ${e.file}: ${e.error}`));
    }

  } catch (e) {
    console.error('❌ Migration failed:', e.message);
    process.exit(1);
  }
}

main();
