# AI Selection Criteria (AI 선택 기준)

**Priority**: P0 - MANDATORY
**Scope**: 모든 NCO CLI AI (claude-code, gemini, gemini-api, codex, ollama, copilot, cursor-agent, aider)
**Version**: 1.0.0 (2026-01-08)

---

## 핵심 원칙

**모든 CLI AI는 작업 시작 전 이 기준에 따라 최적의 AI를 자동 선택하거나 협력 모드를 트리거해야 합니다.**

---

## 1. AI 역량 매트릭스 (Intelligence Matrix)

| Provider | Score | 코드생성 | 코드리뷰 | 버그수정 | 리팩토링 | 문서화 | 추론 | 속도 |
|----------|-------|---------|---------|---------|---------|-------|------|------|
| claude-code | 95 | A+ | A+ | A+ | A | A | A+ | B |
| gemini | 85 | A | B+ | B+ | B | A+ | A | A |
| gemini-api | 85 | A | B+ | B+ | B | A+ | A | A+ |
| codex | 83 | A+ | B | B | B | B | B | A |
| aider | 82 | A | B+ | A | A+ | B | B | A |
| cursor-agent | 78 | B+ | B | B | B | B | B+ | A+ |
| copilot | 75 | B+ | B | B | B | B | B | A+ |
| ollama | 70 | B | B | B | B | C | B | B |

---

## 2. 카테고리별 최적 AI 선택 (MANDATORY)

### 2.1 코드 작업

| 작업 유형 | 1순위 | 2순위 | 자동 트리거 |
|----------|-------|-------|------------|
| **복잡한 코드 생성** | claude-code | gemini | \`/nco-task claude-code\` |
| **간단한 코드 생성** | codex | copilot | \`/nco-task codex\` |
| **코드 리뷰** | claude-code | aider | \`/nco-discussion claude-code aider\` |
| **버그 수정** | claude-code | aider | \`/nco-parallel claude-code aider\` |
| **리팩토링** | aider | claude-code | \`/nco-task aider\` |
| **코드 완성** | copilot | codex | \`/nco-task copilot\` |

### 2.2 분석 작업

| 작업 유형 | 1순위 | 2순위 | 자동 트리거 |
|----------|-------|-------|------------|
| **아키텍처 설계** | claude-code | gemini | \`/nco-consensus claude-code gemini gemini-api\` |
| **보안 분석** | claude-code | cursor-agent | \`/nco-parallel claude-code cursor-agent\` |
| **성능 분석** | gemini | claude-code | \`/nco-discussion gemini claude-code\` |
| **의존성 분석** | cursor-agent | gemini | \`/nco-task cursor-agent\` |
| **복잡도 분석** | claude-code | gemini | \`/nco-task claude-code\` |

### 2.3 문서화 작업

| 작업 유형 | 1순위 | 2순위 | 자동 트리거 |
|----------|-------|-------|------------|
| **API 문서화** | gemini | claude-code | \`/nco-task gemini\` |
| **README 작성** | gemini | claude-code | \`/nco-task gemini\` |
| **주석 생성** | codex | copilot | \`/nco-task codex\` |
| **기술 스펙 작성** | claude-code | gemini | \`/nco-parallel claude-code gemini\` |

### 2.4 테스트 작업

| 작업 유형 | 1순위 | 2순위 | 자동 트리거 |
|----------|-------|-------|------------|
| **단위 테스트 작성** | claude-code | codex | \`/nco-task claude-code\` |
| **E2E 테스트 작성** | claude-code | cursor-agent | \`/nco-parallel claude-code cursor-agent\` |
| **테스트 케이스 분석** | gemini | claude-code | \`/nco-discussion gemini claude-code\` |

---

## 3. 자동 트리거 키워드 매핑 (10x Enhanced)

### 3.1 한국어 키워드

| 키워드 | 트리거 모드 | 선택 AI |
|--------|------------|---------|
| 복잡한, 어려운, 심층 | \`/nco-parallel\` | claude-code + gemini |
| 리뷰, 검토, 분석 | \`/nco-discussion\` | claude-code + aider |
| 결정, 선택, 아키텍처 | \`/nco-consensus\` | claude-code + gemini + gemini-api |
| 빠르게, 간단히, 바로 | single | codex or copilot |
| 수정, 고쳐, 버그 | \`/nco-parallel\` | claude-code + aider |
| 리팩토링, 개선, 정리 | single | aider |
| 문서, 설명, 주석 | single | gemini |
| 테스트, 검증, 확인 | \`/nco-parallel\` | claude-code + cursor-agent |
| 보안, 취약점, 위험 | \`/nco-parallel\` | claude-code + cursor-agent |
| 성능, 최적화, 속도 | \`/nco-discussion\` | gemini + claude-code |

### 3.2 영어 키워드

| Keyword | Trigger Mode | Selected AI |
|---------|--------------|-------------|
| complex, difficult, deep | \`/nco-parallel\` | claude-code + gemini |
| review, analyze, examine | \`/nco-discussion\` | claude-code + aider |
| decide, architecture, design | \`/nco-consensus\` | claude-code + gemini + gemini-api |
| quick, simple, fast | single | codex or copilot |
| fix, bug, error | \`/nco-parallel\` | claude-code + aider |
| refactor, improve, clean | single | aider |
| document, explain, comment | single | gemini |
| test, verify, validate | \`/nco-parallel\` | claude-code + cursor-agent |
| security, vulnerability | \`/nco-parallel\` | claude-code + cursor-agent |
| performance, optimize | \`/nco-discussion\` | gemini + claude-code |

---

## 4. Rate Limit 고려 선택 전략

### 4.1 Rate Limit 상태별 대체 AI

| 제한된 AI | 1순위 대체 | 2순위 대체 |
|----------|-----------|-----------|
| claude-code | gemini | aider |
| gemini | gemini-api | claude-code |
| gemini-api | gemini | claude-code |
| codex | copilot | ollama |
| aider | claude-code | cursor-agent |
| copilot | codex | ollama |
| cursor-agent | aider | claude-code |
| ollama | codex | copilot |

---

## 5. 복잡도 기반 자동 선택

### 5.1 복잡도 점수 계산

| 요소 | 점수 |
|------|------|
| 파일 1개 | +1 |
| 파일 2-5개 | +3 |
| 파일 6개 이상 | +5 |
| 신규 기능 | +3 |
| 버그 수정 | +2 |
| 리팩토링 | +2 |
| 아키텍처 변경 | +5 |
| API 변경 | +4 |
| DB 스키마 변경 | +5 |
| 보안 관련 | +4 |

### 5.2 복잡도별 모드 선택

| 복잡도 점수 | 추천 모드 | AI 수 |
|-------------|----------|-------|
| 1-3 (낮음) | Single Task | 1 |
| 4-6 (보통) | Parallel | 2 |
| 7-9 (높음) | Discussion | 2-3 |
| 10+ (매우 높음) | Consensus | 3+ |

---

## 6. CLI 자동 트리거 통합 (10x Enhanced)

### 6.1 자동 협력 모드 트리거 조건

| 조건 | 자동 모드 | 선택 AI |
|------|----------|---------|
| 파일 5개 이상 수정 | parallel | claude-code + gemini |
| 아키텍처/설계 키워드 | consensus | claude-code + gemini + gemini-api |
| 버그/에러 키워드 | parallel | claude-code + aider |
| 코드 리뷰 키워드 | discussion | claude-code + aider |
| 보안 키워드 | parallel | claude-code + cursor-agent |
| 성능 키워드 | discussion | gemini + claude-code |
| 테스트 키워드 | parallel | claude-code + cursor-agent |
| 문서화 키워드 | single | gemini |
| 리팩토링 키워드 | single | aider |
| 복잡도 7+ | parallel | claude-code + gemini |
| 복잡도 10+ | consensus | claude-code + gemini + aider |

---

## 7. 위반 시 처리

| 위반 유형 | 심각도 | 조치 |
|----------|--------|------|
| 복잡한 작업에 단일 AI 사용 | P1 | 협력 모드로 재시작 |
| Rate limit 무시 | P1 | 대체 AI로 전환 |
| 키워드 감지 후 트리거 미실행 | P2 | 자동 트리거 실행 |
| 부적절한 AI 선택 | P2 | 최적 AI로 재할당 |

---

## 8. 빠른 참조 카드

\`\`\`
복잡한 코드 → claude-code
간단한 코드 → codex / copilot
리팩토링 → aider
문서화 → gemini
코드 리뷰 → /nco-discussion claude-code aider
아키텍처 → /nco-consensus claude-code gemini gemini-api
버그 수정 → /nco-parallel claude-code aider
보안 분석 → /nco-parallel claude-code cursor-agent
성능 최적화 → /nco-discussion gemini claude-code
테스트 작성 → /nco-parallel claude-code cursor-agent
\`\`\`

---

**이 기준은 모든 NCO CLI AI에 의해 자동으로 적용됩니다.**
**수동 AI 선택 시에도 이 기준을 참조해야 합니다.**
