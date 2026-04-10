#!/bin/bash
# Next.js 프로젝트 자동 수정 스크립트
# Framer/Webflow 사이트를 iframe 방식으로 변환

DOWNLOADS_DIR="/mnt/d/NCO-Dashboard/downloads"

fix_project() {
    local PROJECT_PATH="$1"
    local PROJECT_NAME=$(basename "$PROJECT_PATH")

    echo "=========================================="
    echo "🔧 Fixing: $PROJECT_NAME"
    echo "=========================================="

    # 프로젝트 유효성 확인
    if [ ! -d "$PROJECT_PATH/app" ]; then
        echo "❌ Not a valid Next.js App Router project, skipping..."
        return
    fi

    # public/static/index.html 확인 (원본 HTML)
    if [ ! -f "$PROJECT_PATH/public/static/index.html" ]; then
        echo "❌ No static/index.html found, skipping..."
        return
    fi

    echo "1️⃣ Backing up original files..."
    mkdir -p "$PROJECT_PATH/.backup"
    cp -r "$PROJECT_PATH/app" "$PROJECT_PATH/.backup/app_original" 2>/dev/null || true

    echo "2️⃣ Cleaning app folder (keeping only essential files)..."
    # app 폴더 내 서브디렉토리 및 불필요한 파일 삭제
    find "$PROJECT_PATH/app" -mindepth 1 -maxdepth 1 -type d -exec rm -rf {} \; 2>/dev/null || true
    rm -f "$PROJECT_PATH/app/index.module.css" 2>/dev/null || true
    rm -f "$PROJECT_PATH/app/page.module.css" 2>/dev/null || true
    rm -f "$PROJECT_PATH/app/favicon.ico" 2>/dev/null || true

    echo "3️⃣ Creating minimal layout.tsx with OG metadata..."

    # URL에서 사이트 이름 추출 시도
    local SITE_NAME=$(echo "$PROJECT_NAME" | sed 's/-nextjs$//' | sed 's/-/ /g' | sed 's/\b\w/\u&/g')

    cat > "$PROJECT_PATH/app/layout.tsx" << 'LAYOUT_EOF'
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL('http://localhost:3000'),
  title: 'SITE_NAME_PLACEHOLDER',
  description: 'Migrated from Framer/Webflow',
  openGraph: {
    title: 'SITE_NAME_PLACEHOLDER',
    description: 'Migrated from Framer/Webflow',
    images: [
      {
        url: '/images/og-image.png',
        width: 1200,
        height: 630,
      }
    ],
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'SITE_NAME_PLACEHOLDER',
    images: ['/images/og-image.png'],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ko">
      <body style={{ margin: 0, padding: 0, overflow: 'hidden' }}>
        {children}
      </body>
    </html>
  );
}
LAYOUT_EOF

    # 사이트 이름 대체
    sed -i "s/SITE_NAME_PLACEHOLDER/$SITE_NAME/g" "$PROJECT_PATH/app/layout.tsx"

    echo "4️⃣ Creating simple iframe page.tsx..."
    cat > "$PROJECT_PATH/app/page.tsx" << 'PAGE_EOF'
export default function Home() {
  return (
    <iframe
      src="/static/index.html"
      style={{
        width: '100vw',
        height: '100vh',
        border: 'none',
        overflow: 'auto',
        display: 'block',
      }}
      title="Site Preview"
    />
  );
}
PAGE_EOF

    echo "5️⃣ Creating minimal globals.css..."
    cat > "$PROJECT_PATH/app/globals.css" << 'CSS_EOF'
/* Minimal CSS for iframe approach */
* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

html, body {
  width: 100%;
  height: 100%;
  overflow: hidden;
}
CSS_EOF

    echo "6️⃣ Creating postcss.config.js (prevent inheritance issues)..."
    cat > "$PROJECT_PATH/postcss.config.js" << 'POSTCSS_EOF'
module.exports = { plugins: { autoprefixer: {} } };
POSTCSS_EOF

    echo "7️⃣ Checking OG image..."
    if [ ! -f "$PROJECT_PATH/public/images/og-image.png" ]; then
        echo "   ⚠️ No OG image found, attempting to generate..."
        # 첫 번째 PNG 이미지를 OG 이미지로 복사
        local FIRST_PNG=$(find "$PROJECT_PATH/public/images" -name "*.png" -type f | head -1)
        if [ -n "$FIRST_PNG" ]; then
            cp "$FIRST_PNG" "$PROJECT_PATH/public/images/og-image.png"
            echo "   ✅ Created og-image.png from: $(basename $FIRST_PNG)"
        else
            echo "   ⚠️ No PNG images found to use as OG image"
        fi
    else
        echo "   ✅ OG image already exists"
    fi

    echo "8️⃣ Cleaning .next cache..."
    rm -rf "$PROJECT_PATH/.next"

    echo "9️⃣ Testing build..."
    cd "$PROJECT_PATH"
    if npm run build > /tmp/build-${PROJECT_NAME}.log 2>&1; then
        echo "   ✅ Build successful!"
    else
        echo "   ❌ Build failed! Check /tmp/build-${PROJECT_NAME}.log"
        cat /tmp/build-${PROJECT_NAME}.log | tail -20
    fi

    echo "✅ Done: $PROJECT_NAME"
    echo ""
}

# 모든 nextjs 프로젝트 수정
echo "🚀 Starting Next.js project fixes..."
echo ""

for PROJECT_DIR in "$DOWNLOADS_DIR"/*-nextjs; do
    if [ -d "$PROJECT_DIR" ]; then
        fix_project "$PROJECT_DIR"
    fi
done

echo "=========================================="
echo "🎉 All projects processed!"
echo "=========================================="
