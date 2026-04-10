# NCO Model Selection & Collaboration Guidelines (v2026.01)

이 문서는 NCO(Neural CLI Orchestrator) 시스템에서 최신 AI 모델을 선택하고, 협업 모드(Consensus, Discussion, Parallel, Review 등)를 적용하는 표준 가이드를 정의합니다.

---

## 1. AI 프로바이더 및 최신 모델 맵핑 (2026 기준)

NCO는 다음 프로바이더와 모델을 최적의 용도에 맞춰 자동 라우팅합니다.

| 프로바이더 | 권장 최신 모델 | 추론 능력 | 속도 | 주요 용도 |
| :--- | :--- | :--- | :--- | :--- |
| **claude-code** | `Claude Opus 4.5` | ⭐⭐⭐⭐⭐ | Medium | **Commander**, 복잡한 아키텍처, 에이전틱 코딩 |
| **opencode** | `GPT-5.2` / `Claude Opus 4.5` | ⭐⭐⭐⭐⭐ | Fast | **Fallback Commander**, 논리적 난제 해결 |
| **gemini** | `Gemini 2.5 Pro` | ⭐⭐⭐⭐⭐ | Medium | **Supervisor**, 1M+ 대규모 컨텍스트 분석 및 종합 |
| **gemini-api** | `Gemini 2.5 Flash` | ⭐⭐⭐⭐ | Very Fast | **Worker**, 실시간 피드백, 병렬 작업 (163 tps) |
| **codex** | `GPT-4.1` | ⭐⭐⭐⭐ | Fast | **Worker**, 정밀한 코드 생성 및 보안 검사 |
| **aider** | `Claude 3.5 Sonnet` | ⭐⭐⭐⭐ | Very Fast | **Coder**, 대규모 리팩토링, 스타일 교정 |
| **copilot** | `o4-mini` | ⭐⭐⭐⭐ | Very Fast | **Worker**, 보일러플레이트, 저지연 응답 |
| **ollama** | `Llama 3.2`, `Phi-3` | ⭐⭐⭐ | Fast | **Local Worker**, 민감 데이터 처리, 빠른 로컬 검증 |
| **super-low** | `Gemini 1.5 Flash-8B` | ⭐⭐⭐ | Ultra Fast | **Batch Worker**, 대량의 병렬 데이터 전처리 |

---

## 2. NCO 협업 모드별 선택 기준 및 모델 조합

### 2.1. Consensus (합의 모드)
*   **목적**: 고위험 결정, 복잡한 버그 원인 분석, 보안 취약점 최종 판별.
*   **모델 조합 (Ensemble)**: `GPT-5.2` + `Claude Opus 4.5` + `Gemini 2.5 Pro`.
*   **선택 기준**: 최상위 추론 모델 3개 이상 참여. `Artificial Analysis` 지표 기준 상위 3개 모델 필수 포함.

### 2.2. Discussion (토론 모드)
*   **목적**: 시스템 설계, 아키텍처 토론, 기술 스택 선정.
*   **모델 조합**: 
    *   **Lead**: `Claude Opus 4.5` (논리 전개)
    *   **Moderator**: `Gemini 2.5 Pro` (컨텍스트 유지 및 요약)
    *   **Contributor**: `GPT-4.1` (대안 제시)

### 2.3. Parallel (병렬 모드)
*   **목적**: 대량 파일 변환, 유닛 테스트 대량 생성, 문서화.
*   **모델 조합**:
    *   **Supervisor**: `Gemini 2.5 Pro` (태스크 분할)
    *   **Workers**: `Gemini 2.5 Flash`, `o4-mini` (고속 처리)
    *   **Batch Utility**: `Gemini 1.5 Flash-8B` (저비용 대량 처리)

### 2.4. Review / Criticism (검토 및 비판)
*   **목적**: 구현 코드 검증, 보안 리뷰, 성능 최적화 비판.
*   **모델 조합**: 
    *   **Analyst**: `Claude 3.5 Sonnet` (높은 결함 탐지율 82%)
    *   **Final Reviewer**: `Claude Opus 4.5` (최종 승인)

---

## 3. 작업 성격별 가중치 (Selection Matrix)

| 작업 유형 | 최우선 가치 | 권장 모델 |
| :--- | :--- | :--- |
| **브레인스토밍** | 속도 / 창의성 | `Gemini 2.5 Flash`, `Claude 3.5 Sonnet` |
| **코드 리뷰 (보안)** | 정확도 | `Claude Opus 4.5`, `GPT-5.2` |
| **대규모 리팩토링** | 컨텍스트 크기 | `Gemini 2.5 Pro` |
| **긴급 버그 수정** | 추론 / 속도 | `GPT-5.2`, `Claude 3.5 Sonnet` |
| **단순 반복 작업** | 비용 효율성 | `Gemini 1.5 Flash-8B` |

---

## 4. 참조 및 링크

*   [NCO Global Config](config/nco-global.json)
*   [AI Provider Metadata](plugins/vite-shared-constants.ts)
*   [Rate Limit Policies](config/rate-limits.yaml)
*   [Model Selection Criteria (Old)](.nco-rules/AI-SELECTION-CRITERIA.md)

---

**NCO Rule ID**: `NCO-MODEL-GUIDE-2026`
**Version**: 2.0.0
**Updated**: 2026-01-09
