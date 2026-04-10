# VibeCoding Refactor Planning Document

> **Summary**: VibeCoding 기능의 코드 품질 개선, 보안 취약점 수정, 성능 최적화를 위한 리팩토링
>
> **Project**: NCO-Dashboard
> **Version**: 2.0.0
> **Author**: claude-code (Architect)
> **Date**: 2026-01-31
> **Status**: Draft
> **Quality Score (Before)**: 48/100
> **Target Quality Score**: 85+/100

---

## 1. Overview

### 1.1 Purpose

VibeCoding 기능의 코드 분석 결과 품질 점수 48/100으로, CRITICAL 이슈 10건과 WARNING 20건이 발견되었다. `@ts-nocheck` 3개 파일, `postMessage('*')` 보안 취약점 9곳, God Hook/Store 패턴, 메모리 누수 위험 등 구조적 문제를 체계적으로 해결한다.

### 1.2 Background

- VibeCoding은 NCO Dashboard의 핵심 기능 (WebContainer 기반 AI 코딩 플랫폼)
- 18개 파일, 6개 파일이 1000줄 초과 (최대 4000줄+)
- TypeScript 검사가 3개 핵심 파일에서 완전 비활성화
- 보안, 성능, 유지보수성 모두 개선 필요

### 1.3 Related Documents

- Analysis: `/pdca analyze vibe-coding` 결과 (2026-01-31)
- Architecture: `CLAUDE.md` (NCO Dashboard 아키텍처)

---

## 2. Scope

### 2.1 In Scope

- [x] Phase 1: `@ts-nocheck` 제거 및 타입 에러 수정 (3개 파일)
- [x] Phase 2: `postMessage('*')` 보안 수정 (9곳)
- [x] Phase 3: God Hook 분리 (`useVibeProject.ts` → 4개 훅)
- [x] Phase 4: God Store 분리 (`vibe-store.ts` → 도메인 슬라이스)
- [x] Phase 5: 성능 최적화 (useCallback 의존성, 순차 I/O, 폴링)
- [x] Phase 6: 중복 코드 제거 및 유틸리티 추출

### 2.2 Out of Scope

- UI/UX 변경 (기능 동작 유지)
- 새 기능 추가
- nco-cognitive-loop.ts 완전 재작성 (별도 PDCA 사이클로 진행)
- 테스트 코드 작성 (별도 PDCA)

---

## 3. Requirements

### 3.1 Functional Requirements

| ID | Requirement | Priority | Status |
|----|-------------|----------|--------|
| FR-01 | `@ts-nocheck` 제거 후 모든 타입 에러 수정 | Critical | Pending |
| FR-02 | `postMessage` wildcard origin → 특정 origin으로 변경 | Critical | Pending |
| FR-03 | `useVibeProject.ts`를 4개 훅으로 분리 | High | Pending |
| FR-04 | `vibe-store.ts`를 도메인 슬라이스로 분리 | High | Pending |
| FR-05 | `useCallback` store 의존성 → `getState()` 패턴 적용 | High | Pending |
| FR-06 | 순차 파일 읽기 → `Promise.all` 병렬화 | Medium | Pending |
| FR-07 | Dev server URL 감지 중복 코드 유틸리티 추출 | Medium | Pending |
| FR-08 | `fileOriginals` Map → Record 변환 | Medium | Pending |
| FR-09 | iframe DOM 직접 조회 → React ref 변경 | Medium | Pending |
| FR-10 | 에러 감지 폴링 → MutationObserver 변경 | Low | Pending |

### 3.2 Non-Functional Requirements

| Category | Criteria | Measurement |
|----------|----------|-------------|
| Performance | useCallback 재생성 제거 → 렌더링 50% 감소 | React DevTools Profiler |
| Security | postMessage wildcard 0건 | grep 검색으로 확인 |
| Type Safety | @ts-nocheck 0건, any 타입 최소화 | tsc --noEmit |
| Maintainability | 모든 파일 500줄 이하 | wc -l |
| Bundle Size | 변경 없음 (기능 동일) | vite build 비교 |

---

## 4. Success Criteria

### 4.1 Definition of Done

- [ ] `@ts-nocheck` 0개 파일
- [ ] `postMessage('*')` 0건
- [ ] `tsc -b` 에러 없음
- [ ] 모든 기존 기능 정상 동작 (수동 검증)
- [ ] 코드 품질 점수 85+/100

### 4.2 Quality Criteria

- [ ] 단일 파일 최대 500줄 (분리 후)
- [ ] `useCallback` 의존성에 store 객체 없음
- [ ] React ref 사용 (DOM 직접 조회 제거)
- [ ] 중복 코드 제거 확인

---

## 5. Risks and Mitigation

| Risk | Impact | Likelihood | Mitigation |
|------|--------|------------|------------|
| @ts-nocheck 제거 시 대량 타입 에러 | High | High | 단계적 수정, `@ts-expect-error` 임시 사용 후 점진 제거 |
| Hook 분리 시 상태 공유 깨짐 | High | Medium | Zustand store를 공유 계층으로 유지, 단위 테스트 |
| Store 분리 시 persist 호환성 | Medium | Medium | 마이그레이션 함수 작성, 기존 데이터 백업 |
| postMessage origin 변경 시 iframe 통신 실패 | High | Low | WebContainer origin 런타임 감지, 폴백 로직 |
| 기존 기능 regression | High | Medium | 각 Phase 완료 후 수동 E2E 검증 |

---

## 6. Architecture Considerations

### 6.1 Project Level Selection

| Level | Characteristics | Selected |
|-------|-----------------|:--------:|
| **Starter** | Simple structure | |
| **Dynamic** | Feature-based modules, services layer | :white_check_mark: |
| **Enterprise** | Strict layer separation, DI | |

### 6.2 Key Architectural Decisions

| Decision | Current | Target | Rationale |
|----------|---------|--------|-----------|
| Hook 구조 | God Hook (1개, 2000줄) | 4개 분리 훅 | SRP, 테스트 용이 |
| Store 구조 | 단일 store (1091줄, 20+관심사) | 5개 도메인 슬라이스 | SRP, 선택적 구독 |
| 타입 시스템 | @ts-nocheck 3개 | 완전한 TypeScript | 타입 안전성 |
| iframe 통신 | postMessage('*') | 특정 origin | 보안 |
| DOM 접근 | querySelector | React ref | React 패턴 준수 |

### 6.3 Target Structure

```
src/hooks/vibe/
  useVibeProject.ts        (프로젝트 CRUD, ~300줄)
  useVibeToolExecution.ts   (AI 도구 실행, ~400줄)
  useVibeDevServer.ts       (dev server 관리, ~300줄)
  useVibeAIChat.ts          (AI 채팅/메시지, ~400줄)
  useVibeAutoRecovery.ts    (자동 복구, ~400줄)
  useVibeKeyboard.ts        (키보드 단축키, ~300줄)

src/stores/vibe/
  index.ts                  (통합 export)
  project-slice.ts          (프로젝트 상태)
  editor-slice.ts           (에디터 상태)
  terminal-slice.ts         (터미널 상태)
  preview-slice.ts          (프리뷰 상태)
  ai-slice.ts               (AI 상태)

src/lib/vibe/
  iframe-bridge.ts          (postMessage 보안 래퍼)
  dev-server-utils.ts       (URL 감지 유틸리티)
  svg-generator.ts          (SVG 생성 유틸리티)
```

---

## 7. Implementation Phases

### Phase 1: TypeScript 안전성 복원 (Critical)
- `@ts-nocheck` 제거 (3파일)
- 타입 에러 수정
- `WebContainerInstance` any → 실제 타입

### Phase 2: 보안 수정 (Critical)
- `postMessage('*')` → iframe origin 감지
- iframe ref 도입
- bridge script 보안 검토

### Phase 3: Hook 분리 (High)
- `useVibeProject.ts` → 4개 훅
- `handleToolCall` → strategy 패턴
- `sendMessage` → 별도 훅

### Phase 4: Store 분리 (High)
- `vibe-store.ts` → 5개 슬라이스
- `fileOriginals` Map → Record
- persist 마이그레이션

### Phase 5: 성능 최적화 (Medium)
- `useCallback` store 의존성 수정
- 순차 I/O → Promise.all
- 폴링 → MutationObserver

### Phase 6: 코드 정리 (Medium)
- 중복 코드 유틸리티 추출
- 미구현 이미지 첨부 UI 제거
- deprecated 코드 정리

---

## 8. Next Steps

1. [ ] `/pdca design vibe-coding-refactor` — 상세 설계 문서 작성
2. [ ] 팀 리뷰 및 승인
3. [ ] Phase 1부터 순차 구현 시작

---

## Version History

| Version | Date | Changes | Author |
|---------|------|---------|--------|
| 0.1 | 2026-01-31 | Initial draft based on code analysis (48/100) | claude-code |
