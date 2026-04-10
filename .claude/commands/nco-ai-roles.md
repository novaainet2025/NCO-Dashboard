# NCO AI 역할 - 8개 AI 역할 참조


## 사용 예시

```bash
# 그냥 실행 - 8개 AI 역할과 계층 구조를 표시합니다
/nco-ai-roles
```

> **옵션 없음** - 각 AI의 역할(Commander, Architect, Researcher 등)과 최적 사용 시나리오를 확인합니다.

NCO 시스템의 8개 AI 프로바이더 역할과 협업 방법을 확인합니다.

## 빠른 참조

| AI | 역할 | 핵심 기능 | 상태 |
|----|------|----------|------|
| **claude-code** | Commander | 전체 지휘, 최종 결정, 복잡한 분석 | Active |
| **gemini** | Designer (🎨) | UI/UX 디자인, 스타일링, 컴포넌트 설계 (Gemini 3 Pro) | Active |
| **gemini-api** | Supervisor | API 기반, 14키 로테이션 | Active |
| **codex** | Worker | 코드 생성, 알고리즘 구현 | Active |
| **ollama** | Worker | 빠른 추론, 로컬 실행 | Active |
| **copilot** | Researcher (🔍) | 코드 완성, 패턴 인식, 검색 | Rate Limited |
| **cursor-agent** | Analyst | 코드 리뷰, 분석 | Active |
| **aider** | Worker | 대규모 리팩토링, 다중 파일 | Active |

## 역할 계층

```
Commander (claude-code) - ★ 지휘관
    ↓ 관리
Architect (opencode) - 📐 아키텍트
    ↓ 정보
Researcher (copilot) + Analyst (gemini-api) - 🔍📊 정보 수집/분석
    ↓ 실행
Engineer (codex/aider) + Designer (gemini/Gemini 3 Pro) - ⚙🎨 구현/디자인
    ↓ 검증
Reviewer (cursor-agent) + Validator (ollama) - 📝✅ 리뷰/검증
```

## 협업 모드별 역할

### Parallel 모드
- **Commander**: 분석/계획 → 최종 승인
- **Supervisor**: 작업 분배 → 결과 종합
- **Workers**: 병렬 실행

### Discussion 모드
- **Supervisor**: 토론 주재
- **All AIs**: 라운드별 의견 제시
- **Commander**: 최종 결론

### Consensus 모드
- **Supervisor**: 안건 제시
- **All AIs**: 투표 참여
- **Commander**: 최종 결정

## 작업별 최적 AI

| 작업 | 1순위 | 2순위 |
|-----|------|------|
| 코드 생성 | codex | aider |
| 리팩토링 | aider | codex |
| 코드 리뷰 | cursor-agent | claude-code |
| 버그 분석 | claude-code | cursor-agent |
| UI/UX 디자인 | gemini | copilot |
| 작업 조율 | claude-code | gemini-api |

## 상세 문서

전체 정보: `.nco-workspace/docs/NCO-AI-COMPREHENSIVE-GUIDE.md`
