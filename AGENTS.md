# NCO Dashboard - Agent Guidelines

## 🎯 Project Overview
**NCO Dashboard** is a real-time AI discussion platform (v2.3+) that serves as a pure frontend client for the Neural CLI Orchestrator (NCO).
- **Architecture**: Headless frontend (React 19 + Vite 7). No local backend logic; relies on NCO Engine via WebSocket/HTTP proxies.
- **Core Focus**: Real-time multi-AI collaboration, streaming responses, and consensus generation.

## 🛠 Tech Stack
- **Framework**: React 19, Vite 7, TypeScript 5.9
- **Styling**: Tailwind CSS 3.4, Framer Motion, `class-variance-authority`
- **State**: Zustand, TanStack Query
- **Real-time**: Native WebSocket (`src/lib/nco-websocket.ts`) + SSE fallback
- **Testing**: Playwright (E2E)
- **Visualization**: Recharts, Mermaid

## 📂 Project Structure
- `src/components/`: UI components (PascalCase).
  - `chat/modes/`: Specific chat modes (Discussion, Consensus, Parallel).
- `src/hooks/`: Custom hooks (camelCase, e.g., `useNCOTask.ts`).
- `src/lib/`: Business logic, API clients, utilities (kebab-case preferred).
- `src/stores/`: Global state (Zustand).
- `src/pages/`: Route entry points.
- `tests/e2e/`: Playwright test specs.

## 🚀 Common Commands

### Development
- `npm run dev`: Start Vite dev server (clears cache).
- `npm run lint`: Run ESLint.
- `tsc -b`: Run TypeScript type checking only.
- `npm run preview`: Serve `dist/` production build locally.

### Build
- `npm run build`: Full production build (Type check + Vite build + Service Worker).
- `npm run analyze:bundle`: Generate bundle size report.

### Testing (Playwright)
- `npm run test`: Run all E2E tests (Headless).
- `npm run test:ui`: Run tests with interactive UI runner.
- `npm run test:headed`: Run tests with visible browser.
- **Single File**: `npx playwright test tests/e2e/path/to/test.spec.ts`
- **Report**: `npm run test:report`

## 💎 Code Style & Conventions

### Naming
- **Components**: `PascalCase.tsx` (e.g., `DiscussionChat.tsx`)
- **Hooks**: `useCamelCase.ts` (e.g., `useChatSession.ts`)
- **Utilities/Lib**: `kebab-case.ts` (e.g., `unified-chat-engine.ts`) preferred, though some legacy `camelCase` exists.
- **Variables/Functions**: `camelCase`.

### TypeScript
- **Strictness**: Pragmatic. The project uses a permissive config (`no-explicit-any: off` in ESLint).
- **Guideline**: Prefer explicit types where possible, but `any` is acceptable for complex legacy integrations or rapid prototyping if commented.
- **No TS Check Comments**: Minimize `// @ts-nocheck` usage.

### Styling (Tailwind)
- Use **Tailwind CSS** for layout, spacing, and typography.
- Use `clsx` and `class-variance-authority` (CVA) for conditional styling.
- **Animations**: Use `framer-motion` for complex interactions.

### Imports
- Use path aliases: `@/` maps to `src/`.
- Group imports: React/External first, Internal (`@/lib`, `@/components`) second, Styles last.

## 🧪 Testing Guidelines
- **E2E First**: Logic flows are tested via Playwright in `tests/e2e/`.
- **Location**: Place new test specs near related features (e.g., rate limit tests near `rate-limit*.spec.ts`).
- **Regression**: Always run `rate-limit*.spec.ts` and `check-console-errors.spec.ts` when modifying core logic.
- **Snapshots**: If UI changes, update screenshots and check reports.

## ⚠️ Critical Architecture Rules
1.  **No Backend Logic**: Do not add Express servers or DB connections directly to this repo. Everything goes through NCO Engine proxies.
2.  **WebSocket First**: Real-time features MUST use `src/lib/nco-websocket.ts`.
3.  **Env Variables**: Never commit `.env` files. Use `VITE_` prefix for client-side variables.
4.  **AI Limits**: Central rate limits are defined in `config/rate-limits.yaml`. Changes there require running migration scripts.
5.  **Library Usage**: Refer to `LIBRARIES.md` for the approved "Golden Stack" and available tools. Always check this registry before suggesting new dependencies.

## 📝 Commit & PR
- **Commits**: Conventional Commits (`feat:`, `fix:`, `docs:`, `refactor:`).
- **PRs**: meaningful description, visual evidence (screenshots) for UI changes, and confirmation of `npm run lint` & `npm run test`.

## 🌐 Language Protocol (한국어 사용 규칙)
- **Primary Language**: **Korean (한국어)**.
- **Rule**: All AI responses, reasoning, status reports, and explanations MUST be in **Korean**.
- **Exception**: Code comments, commit messages, and technical terms should follow the project's existing convention (mostly English).
- **Enforcement**: This rule overrides any previous language defaults. Always report progress and findings in Korean.

