# NCO 라이브러리 레지스트리 및 규칙

이 파일은 NCO 생태계에 설치된 라이브러리의 중앙 레지스트리 역할을 합니다.
모든 NCO 에이전트(Sisyphus 등)는 사용 가능한 도구와 환경 기능을 파악하기 위해 반드시 이 파일을 참조해야 합니다.

**⚠️ 자동 동기화:** 이 문서는 라이브러리 매니저(`/library`)에서 설치/삭제 시 자동으로 업데이트됩니다.

## 🌟 골든 스택 (Golden Stack - 사전 승인됨)

다음 라이브러리들은 NCO "골든 스택"의 일부이며, 이 환경의 표준으로 간주됩니다.
에이전트는 새로운 기능을 구현할 때 다른 대안보다 이 라이브러리들을 우선적으로 사용해야 합니다.

### Core & UI
| 라이브러리 | 패키지명 | 설명 |
|-----------|---------|------|
| **Next.js 16+** | `next` | 프레임워크 (RSC 및 Server Actions) |
| **Vite** | `vite` | 빌드 도구 및 개발 서버 |
| **Tailwind CSS** | `tailwindcss` | 스타일링 표준 |
| **shadcn/ui** | `shadcn-ui` | 컴포넌트 라이브러리 (Radix UI 기반) |
| **Radix UI** | `@radix-ui/*` | 헤드리스 UI 컴포넌트 |
| **CVA** | `class-variance-authority` | 컴포넌트 변형 관리 |
| **clsx** | `clsx` | 조건부 클래스명 |
| **Tailwind Merge** | `tailwind-merge` | Tailwind 클래스 병합 |

### Data & State
| 라이브러리 | 패키지명 | 설명 |
|-----------|---------|------|
| **TanStack Query** | `@tanstack/react-query` | 데이터 페칭 및 캐싱 표준 |
| **Zustand** | `zustand` | 전역 상태 관리 표준 |
| **Zod** | `zod` | 스키마 검증 |
| **Axios** | `axios` | HTTP 클라이언트 |
| **React Hook Form** | `react-hook-form` | 폼 처리 |

### Animation & 3D
| 라이브러리 | 패키지명 | 설명 |
|-----------|---------|------|
| **Framer Motion** | `framer-motion` | 애니메이션 표준 |
| **GSAP** | `gsap` | 복잡한 시퀀스 애니메이션 |
| **React Three Fiber** | `@react-three/fiber` | 3D 렌더링 |

### Utilities
| 라이브러리 | 패키지명 | 설명 |
|-----------|---------|------|
| **Lucide React** | `lucide-react` | 아이콘 팩 표준 |
| **date-fns** | `date-fns` | 날짜 유틸리티 |

### Testing
| 라이브러리 | 패키지명 | 설명 |
|-----------|---------|------|
| **Playwright** | `@playwright/test` | E2E 테스트 도구 |
| **Vitest** | `vitest` | 유닛 테스트 도구 |

### Charts
| 라이브러리 | 패키지명 | 설명 |
|-----------|---------|------|
| **Recharts** | `recharts` | 차트 라이브러리 |

## 📦 설치된 라이브러리 (동적 목록)

<!-- NCO_LIBRARY_LIST_START -->
<!-- 마지막 업데이트: 2026-01-26T06:53:39.239Z -->
<!-- 이 섹션은 라이브러리 매니저에 의해 자동으로 업데이트됩니다 -->
- @anthropic-ai/claude-code@2.1.19 (🌐 글로벌)
- @dnd-kit/core@6.3.1 (📁 로컬)
- @dnd-kit/sortable@10.0.0 (📁 로컬)
- @dnd-kit/utilities@3.2.2 (📁 로컬)
- @eslint/js@9.36.0 (📁 로컬)
- @github/copilot@0.0.372 (🌐 글로벌)
- @google/gemini-cli@0.25.2 (🌐 글로벌)
- @monaco-editor/react@4.7.0 (📁 로컬)
- @openai/codex@0.87.0 (🌐 글로벌)
- @playwright/test@1.56.1 (📁 로컬)
- @sqlite.org/sqlite-wasm@3.51.1-build2 (📁 로컬)
- @tanstack/react-query@5.90.5 (📁 로컬)
- @tanstack/react-query-devtools@5.91.1 (📁 로컬)
- @testing-library/react@16.3.0 (📁 로컬)
- @testing-library/user-event@14.6.1 (📁 로컬)
- @types/better-sqlite3@7.6.13 (📁 로컬)
- @types/diff@7.0.2 (📁 로컬)
- @types/diff-match-patch@1.0.36 (📁 로컬)
- @types/fs-extra@11.0.4 (📁 로컬)
- @types/node@24.10.1 (📁 로컬)
- @types/pixelmatch@5.2.6 (📁 로컬)
- @types/pngjs@6.0.5 (📁 로컬)
- @types/react@19.1.16 (📁 로컬)
- @types/react-dom@19.1.9 (📁 로컬)
- @types/react-virtualized-auto-sizer@1.0.4 (📁 로컬)
- @types/react-window@1.8.8 (📁 로컬)
- @types/ssh2@1.15.5 (📁 로컬)
- @types/uuid@10.0.0 (📁 로컬)
- @types/ws@8.18.1 (📁 로컬)
- @vitejs/plugin-react@5.0.4 (📁 로컬)
- @webcontainer/api@1.6.1 (📁 로컬)
- @xterm/addon-fit@0.10.0 (📁 로컬)
- @xterm/addon-web-links@0.11.0 (📁 로컬)
- @xterm/xterm@5.5.0 (📁 로컬)
- @xyflow/react@12.10.0 (📁 로컬)
- antd@6.2.1 (📁 로컬)
- archiver@7.0.1 (📁 로컬)
- autoprefixer@10.4.21 (📁 로컬)
- axios@1.13.2 (📁 로컬)
- better-sqlite3@11.7.0 (📁 로컬)
- cheerio@1.1.2 (📁 로컬)
- class-variance-authority@0.7.1 (📁 로컬)
- clsx@2.1.1 (📁 로컬)
- corepack@0.34.1 (🌐 글로벌)
- create-next-app@16.1.4 (🌐 글로벌)
- css-tree@3.1.0 (📁 로컬)
- date-fns@4.1.0 (📁 로컬)
- diff@8.0.2 (📁 로컬)
- diff-match-patch@1.0.5 (📁 로컬)
- dom-serializer@2.0.0 (📁 로컬)
- domhandler@5.0.3 (📁 로컬)
- dotenv@17.2.3 (📁 로컬)
- eslint@9.36.0 (📁 로컬)
- eslint-plugin-react-hooks@5.2.0 (📁 로컬)
- eslint-plugin-react-refresh@0.4.22 (📁 로컬)
- framer-motion@12.23.24 (📁 로컬)
- fs-extra@11.2.0 (📁 로컬)
- github@14.0.0 (🌐 글로벌)
- glob@13.0.0 (📁 로컬)
- globals@16.4.0 (📁 로컬)
- html2canvas@1.4.1 (📁 로컬)
- htmlparser2@10.0.0 (📁 로컬)
- idb@8.0.3 (📁 로컬)
- jsdom@27.2.0 (📁 로컬)
- lucide-react@0.546.0 (📁 로컬)
- madge@8.0.0 (📁 로컬)
- mermaid@11.12.2 (📁 로컬)
- nanoid@5.1.6 (📁 로컬)
- next@16.1.4 (🌐 글로벌)
- node-pty@1.1.0 (📁 로컬)
- npm@10.8.2 (🌐 글로벌)
- oh-my-opencode@2.14.0 (🌐 글로벌)
- opencode-ai@1.1.35 (🌐 글로벌)
- pako@2.1.0 (📁 로컬)
- pixelmatch@6.0.0 (📁 로컬)
- playwright@1.57.0 (🌐 글로벌)
- pm2@6.0.14 (🌐 글로벌)
- pngjs@7.0.0 (📁 로컬)
- postcss@8.5.6 (📁 로컬)
- puppeteer@24.31.0 (📁 로컬)
- react@19.1.1 (📁 로컬)
- react-dom@19.1.1 (📁 로컬)
- react-resizable-panels@3.0.6 (📁 로컬)
- react-router-dom@6.30.3 (📁 로컬)
- react-virtualized-auto-sizer@1.0.24 (📁 로컬)
- react-window@2.2.3 (📁 로컬)
- recharts@3.3.0 (📁 로컬)
- redis@5.10.0 (📁 로컬)
- rollup@4.52.5 (📁 로컬)
- ssh2@1.17.0 (📁 로컬)
- tailwind-merge@3.3.1 (📁 로컬)
- tailwindcss@3.4.18 (📁 로컬)
- tailwindcss-animate@1.0.7 (📁 로컬)
- terser@5.44.1 (📁 로컬)
- tsx@4.19.0 (📁 로컬)
- typescript@5.9.3 (📁 로컬)
- typescript-eslint@8.45.0 (📁 로컬)
- uuid@13.0.0 (📁 로컬)
- vite@7.1.7 (📁 로컬)
- vitest@4.0.14 (📁 로컬)
- wscat@6.1.0 (🌐 글로벌)
- zod@4.1.12 (📁 로컬)
- zustand@4.5.7 (📁 로컬)
<!-- NCO_LIBRARY_LIST_END -->

## 🤖 에이전트 사용 규칙

### 필수 규칙
1. **가용성 확인**: 라이브러리를 import하기 전에, 위 목록이나 `package.json`에 있는지 확인하세요.
2. **표준화 준수**: 모든 스타일링에는 **Tailwind CSS**를 사용하세요. 모든 아이콘에는 **Lucide React**를 사용하세요.
3. **새로운 라이브러리**: 목록에 없는 라이브러리를 사용자가 요청할 경우, NCO 대시보드 라이브러리 매니저(`/library`)를 통해 먼저 설치하세요.
4. **상태 관리**: 전역 상태에는 **Zustand**를, 서버 상태에는 **TanStack Query**를 우선 사용하세요.

### 라이브러리별 규칙

| 카테고리 | 규칙 |
|---------|------|
| **스타일링** | Tailwind CSS 클래스만 사용. inline style 금지. |
| **아이콘** | Lucide React 사용. 일관된 크기 (w-4 h-4, w-5 h-5) |
| **상태** | 서버 상태 → TanStack Query, 클라이언트 상태 → Zustand |
| **검증** | Zod 스키마로 모든 외부 데이터 검증 |
| **폼** | React Hook Form + zodResolver |
| **애니메이션** | UI 전환 → Framer Motion, 복잡한 시퀀스 → GSAP |
| **날짜** | date-fns 사용, ko 로케일 |
| **HTTP** | axios 인스턴스 사용 (src/lib/nco-client.ts) |

## 📁 설치 위치 안내

| 위치 | 설명 | 사용 시점 |
|------|------|----------|
| **프로젝트 (로컬)** | `node_modules/` | 이 프로젝트에서만 사용 |
| **글로벌** | `~/.npm-global/` 또는 시스템 경로 | CLI 도구, 여러 프로젝트에서 공유 |

### CLI 도구 권장 글로벌 설치
```bash
# 개발 도구
npm install -g typescript ts-node

# 프레임워크 CLI
npm install -g next create-react-app

# 빌드/번들
npm install -g vite
```

## 🔄 문서 동기화

이 문서는 다음 경로에서 자동으로 동기화됩니다:
- **라이브러리 매니저**: `http://localhost:6260/library`
- **API**: `POST /api/library/sync-docs`

모든 NCO AI 에이전트(Claude Code, Gemini, Codex 등)는 이 문서를 참조하여:
1. 사용 가능한 라이브러리 확인
2. 새 라이브러리 설치 여부 결정
3. 코드 생성 시 올바른 import 사용
