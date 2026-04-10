# NCO Web Downloader Complete System - Master Plan

**Plan ID:** WD-COMPLETE-2025
**Created:** 2025-12-25
**Status:** Active
**Priority:** P0

---

## Executive Summary

NCO Web Downloader를 세계 최고 수준의 웹사이트 복제 및 변환 시스템으로 발전시키는 프로젝트입니다.

### 핵심 목표

1. **100% 피델리티 다운로드** - 모든 웹사이트를 로컬에서 완벽하게 재현
2. **Next.js 마이그레이션** - 다운로드된 사이트를 현대적 React 프로젝트로 변환
3. **자동 컴포넌트화** - 모든 UI 요소를 재사용 가능한 컴포넌트로 추출
4. **AI 학습 시스템** - 추출된 컴포넌트로 NCO의 UI 지식 강화

---

## Phase Overview

| Phase | Name | Status | Tasks |
|-------|------|--------|-------|
| 1 | Core Download Engine | Pending | 4 |
| 2 | Animation Fidelity | 70% | 3 |
| 3 | Next.js Migration | Pending | 3 |
| 4 | Auto Component Extraction | Pending | 3 |
| 5 | Component Library UI | Pending | 3 |
| 6 | Live Preview Editor | Pending | 4 |
| 7 | CI/CD Integration | Pending | 2 |
| 8 | AI Learning System | Pending | 3 |
| 9 | AI Modification Features | Pending | 4 |
| 10 | Test Sites Download | Pending | 5 |
| 11 | Final Integration Testing | Pending | 4 |

**Total: 11 Phases, 38 Tasks**

---

## Architecture Design

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         NCO Web Downloader System                            │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  ┌─────────────┐   ┌─────────────┐   ┌─────────────┐   ┌─────────────┐     │
│  │  Download   │   │  Verify     │   │  Migrate    │   │  Extract    │     │
│  │  Engine     │──▶│  Engine     │──▶│  Engine     │──▶│  Engine     │     │
│  └─────────────┘   └─────────────┘   └─────────────┘   └─────────────┘     │
│        │                 │                 │                 │              │
│        ▼                 ▼                 ▼                 ▼              │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                      Central Registry                                │   │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐             │   │
│  │  │Downloads │  │Components│  │Libraries │  │Learning  │             │   │
│  │  │Registry  │  │Registry  │  │Registry  │  │Data      │             │   │
│  │  └──────────┘  └──────────┘  └──────────┘  └──────────┘             │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│        │                 │                 │                 │              │
│        ▼                 ▼                 ▼                 ▼              │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                         UI Layer                                     │   │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐             │   │
│  │  │Download  │  │Component │  │Preview   │  │AI Edit   │             │   │
│  │  │Manager   │  │Browser   │  │Editor    │  │Interface │             │   │
│  │  └──────────┘  └──────────┘  └──────────┘  └──────────┘             │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## Key Technical Decisions

### 1. Download Engine
- **Playwright** for browser automation
- **Cheerio** for HTML parsing
- **Async Queue** for concurrent downloads

### 2. Verification Engine
- **3-Layer Verification** (Static, Dynamic, Visual)
- **Pixelmatch** for visual diff
- **GSAP ScrollTrigger** for animation testing

### 3. Migration Engine
- **parse5** for HTML parsing
- **@babel/generator** for JSX generation
- **postcss** for CSS processing

### 4. Component Extraction
- **Semantic analysis** based on HTML structure
- **AI-assisted** boundary detection
- **Automatic props** inference

### 5. AI Learning
- **Vector embeddings** for component similarity
- **Reinforcement learning** from user feedback
- **Natural language** command interface

---

## Test Sites (14 total)

### Webflow (8)
1. congra-temlis.webflow.io
2. oxbridge-template.webflow.io
3. vrtxs.webflow.io
4. awakeagency.webflow.io
5. vistraa.webflow.io
6. unusually.webflow.io
7. kitpro-audrey.webflow.io
8. ritovex.webflow.io

### Framer (6)
1. wallettemplate.framer.website
2. fitflow-template.framer.website
3. cryptix.framer.website
4. fizens.framer.ai
5. viral-sma.framer.website
6. pearl.framer.website

---

## Collaboration Requirements

- **Mode:** Required
- **Minimum AIs:** 3
- **Recommended:**
  - `/nco-parallel` for independent tasks
  - `/nco-discussion` for design decisions
  - `/nco-consensus` for architecture choices
- **Subagents:** Required for all complex tasks

---

## Success Criteria

1. [ ] All 14 test sites download successfully
2. [ ] 100% animation fidelity verified
3. [ ] Next.js projects build without errors
4. [ ] Components extracted and registered
5. [ ] Live editor works for all sites
6. [ ] AI modifications function correctly
7. [ ] CI/CD pipeline operational

---

## References

- **Task Master:** `.nco-workspace/tasks/active/task-master-web-downloader-complete.json`
- **Issue Log:** `.nco-workspace/issues/issue-log.json`
- **Rules:** `.nco-rules/WEB-DOWNLOADER-VERIFICATION-RULES.md`
- **Docs:** `.nco-workspace/docs/animation-comparison-engine.md`

---

*Last Updated: 2025-12-25*
*NCO Master Plan v1.0*
