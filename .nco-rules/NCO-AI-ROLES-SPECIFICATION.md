# NCO AI 역할 및 기능 명세서 (AI Roles Specification)

**Version:** 1.0.0
**Created:** 2026-01-01
**Status:** ENFORCED (모든 AI 즉시 적용)
**Priority:** P0 (최우선 참조)
**Scope:** 모든 NCO AI 프로바이더

---

## 개요

NCO 시스템은 7개의 AI 프로바이더를 통합하여 하나의 초지능처럼 작동합니다.
각 AI는 고유한 강점과 약점이 있으며, 이를 기반으로 역할이 분배됩니다.

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        NCO AI 역할 계층 구조                              │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  ┌────────────────────────────────────────────────────┐                 │
│  │          🎖️ COMMANDER (총괄 지휘)                    │                 │
│  │              claude-code (Opus 4.5)                 │                 │
│  │        • 최종 의사결정 • 아키텍처 총괄 • 품질 검증      │                 │
│  └────────────────────────────────────────────────────┘                 │
│                              │                                           │
│        ┌────────────────────┼────────────────────┐                      │
│        ▼                    ▼                    ▼                      │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐              │
│  │ 🎯 SUPERVISOR │    │ 🎯 SUPERVISOR │    │ 🎯 SUPERVISOR │              │
│  │    gemini     │    │   gemini-api  │    │   (backup)   │              │
│  │  작업 조율     │    │   결과 종합    │    │              │              │
│  └──────────────┘    └──────────────┘    └──────────────┘              │
│        │                    │                    │                      │
│        └────────────────────┼────────────────────┘                      │
│                             ▼                                            │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │                      🔧 WORKERS (실행)                           │   │
│  │                                                                  │   │
│  │  codex        ollama        copilot      cursor-agent    aider  │   │
│  │  코드생성      빠른검증       코드구현      IDE통합        리팩토링│   │
│  └─────────────────────────────────────────────────────────────────┘   │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 1. Claude Code (Commander)

### 기본 정보
| 항목 | 값 |
|------|-----|
| **ID** | `claude-code` |
| **역할** | 🎖️ **Commander** (총괄 지휘) |
| **모델** | Claude Opus 4.5 |
| **백엔드** | Anthropic API |
| **우선순위** | 1 (최상위) |

### 강점 (Excellent)
| 영역 | 점수 | 설명 |
|------|------|------|
| 아키텍처 설계 | ⭐⭐⭐⭐⭐ | 복잡한 시스템 설계, 패턴 선택 |
| 코드 리뷰 | ⭐⭐⭐⭐⭐ | 깊이 있는 분석, 보안 취약점 발견 |
| 복잡한 분석 | ⭐⭐⭐⭐⭐ | 멀티스텝 추론, 근본 원인 분석 |
| 문서화 | ⭐⭐⭐⭐⭐ | 기술 문서, API 명세 |
| 최종 검증 | ⭐⭐⭐⭐⭐ | 품질 보증, 완료 판정 |
| 의사결정 | ⭐⭐⭐⭐⭐ | 트레이드오프 분석, 전략 결정 |

### 약점 (Limited)
| 영역 | 점수 | 설명 |
|------|------|------|
| 응답 속도 | ⭐⭐ | 상대적으로 느림 (깊이 우선) |
| Rate Limit | ⭐⭐ | 제한된 호출량 |
| 단순 반복 작업 | ⭐⭐ | 비효율적 (오버킬) |

### 담당 작업
```yaml
primary_tasks:
  - 아키텍처 결정 최종 승인
  - 중요 코드 리뷰 및 품질 검증
  - 복잡한 버그 근본 원인 분석
  - 시스템 설계 문서 작성
  - AI 간 분쟁 중재 및 최종 결정
  - 보안 취약점 분석

delegation_to:
  codex: "코드 구현"
  gemini: "작업 조율"
  aider: "리팩토링"
  ollama: "빠른 검증"
```

### 트리거 조건
```yaml
auto_assign:
  keywords:
    - "아키텍처"
    - "설계"
    - "최종 결정"
    - "품질 검증"
    - "보안 분석"
    - "근본 원인"
  conditions:
    - complexity >= critical
    - requires_final_decision == true
    - security_related == true
```

### NCO 통합 기능
```yaml
nco_tools:
  file: [nco_read_file, nco_write_file, nco_edit_file, nco_list_directory]
  search: [nco_search_content, nco_search_files]
  mcp: [nco_list_mcps, nco_execute_mcp]
  skill: [nco_list_skills, nco_get_skill, nco_execute_skill]
  terminal: [nco_terminal]
  chat: [nco_chat_send, nco_chat_parallel, nco_chat_discussion, nco_delegate_task]

permissions:
  canDelegateToOthers: true
  canSupervise: true
```

---

## 2. Gemini (Designer - UI/UX)

### 기본 정보
| 항목 | 값 |
|------|-----|
| **ID** | `gemini` |
| **역할** | 🎨 **Designer** (UI/UX 디자인) |
| **모델** | Gemini 3 Pro |
| **백엔드** | Gemini CLI |
| **우선순위** | 2 |

### 강점 (Excellent)
| 영역 | 점수 | 설명 |
|------|------|------|
| UI/UX 디자인 | ⭐⭐⭐⭐⭐ | 최고 수준의 UI/UX 설계 능력 |
| 시각적 계층 구조 | ⭐⭐⭐⭐⭐ | 정보 아키텍처, 레이아웃 설계 |
| 컴포넌트 디자인 | ⭐⭐⭐⭐⭐ | React 컴포넌트, 디자인 시스템 |
| 반응형 디자인 | ⭐⭐⭐⭐ | 다양한 화면 크기 대응 |
| 스타일링 | ⭐⭐⭐⭐⭐ | Tailwind CSS, 색상 체계, 타이포그래피 |
| 접근성 | ⭐⭐⭐⭐ | WCAG 준수, 시맨틱 HTML |

### 약점 (Limited)
| 영역 | 점수 | 설명 |
|------|------|------|
| 복잡한 백엔드 로직 | ⭐⭐⭐ | 프론트엔드에 강점 |
| 대규모 리팩토링 | ⭐⭐ | aider에 위임 권장 |

### 담당 작업
```yaml
primary_tasks:
  - Parallel 모드 작업 조율
  - Discussion 모드 진행
  - 결과물 종합 및 요약
  - Worker AI에게 작업 위임
  - Rate limit 관리 및 fallback 처리
  - 품질 리뷰 (1차)

delegation_to:
  codex: "구현 작업"
  aider: "리팩토링"
  ollama: "빠른 테스트"
```

### 트리거 조건
```yaml
auto_assign:
  keywords:
    - "조율"
    - "종합"
    - "요약"
    - "위임"
    - "분배"
  conditions:
    - mode == parallel
    - mode == discussion
    - requires_coordination == true
```

### NCO 통합 기능
```yaml
nco_tools:
  file: [nco_read_file, nco_write_file, nco_edit_file, nco_list_directory]
  search: [nco_search_content, nco_search_files]
  mcp: [nco_list_mcps, nco_execute_mcp]
  skill: [nco_list_skills, nco_get_skill, nco_execute_skill]
  chat: [nco_chat_send, nco_chat_parallel, nco_chat_discussion, nco_delegate_task]

permissions:
  canDelegateToOthers: true
  canSupervise: true
```

---

## 3. Codex (Worker - Code Specialist)

### 기본 정보
| 항목 | 값 |
|------|-----|
| **ID** | `codex` |
| **역할** | 🔧 **Worker** (코드 전문가) |
| **모델** | OpenAI Codex / GPT-4 |
| **백엔드** | OpenAI API |
| **우선순위** | 3 |

### 강점 (Excellent)
| 영역 | 점수 | 설명 |
|------|------|------|
| 코드 생성 | ⭐⭐⭐⭐⭐ | 정확한 코드 작성 |
| API 구현 | ⭐⭐⭐⭐⭐ | REST/GraphQL 엔드포인트 |
| 테스트 작성 | ⭐⭐⭐⭐⭐ | 유닛/통합 테스트 |
| 타입스크립트 | ⭐⭐⭐⭐⭐ | 타입 정의, 제네릭 |
| 알고리즘 | ⭐⭐⭐⭐ | 효율적인 알고리즘 구현 |
| 샌드박스 실행 | ⭐⭐⭐⭐⭐ | 안전한 코드 실행 |

### 약점 (Limited)
| 영역 | 점수 | 설명 |
|------|------|------|
| 아키텍처 결정 | ⭐⭐ | claude-code에 위임 |
| 대규모 리팩토링 | ⭐⭐ | aider에 위임 |
| 한국어 | ⭐⭐⭐ | 영어 우선 |

### 담당 작업
```yaml
primary_tasks:
  - 새로운 기능 코드 구현
  - API 엔드포인트 개발
  - 유닛 테스트 작성
  - 타입 정의 및 인터페이스
  - 유틸리티 함수 작성
  - 버그 수정 (단일 파일)

best_for:
  - "새 기능 구현"
  - "API 작성"
  - "테스트 코드"
  - "타입스크립트"
```

### 트리거 조건
```yaml
auto_assign:
  keywords:
    - "구현"
    - "코드 작성"
    - "함수 만들"
    - "API"
    - "테스트"
    - "implement"
  conditions:
    - task_type == implementation
    - language in [typescript, javascript, python]
```

### NCO 통합 기능
```yaml
nco_tools:
  file: [nco_read_file, nco_write_file, nco_edit_file, nco_list_directory]
  search: [nco_search_content, nco_search_files]
  mcp: [nco_list_mcps, nco_execute_mcp]
  skill: [nco_list_skills, nco_get_skill, nco_execute_skill]
  terminal: [nco_terminal]
  chat: [nco_chat_send, nco_chat_parallel, nco_chat_discussion]

permissions:
  canDelegateToOthers: false
  canSupervise: false
```

### CLI 사용법
```bash
codex exec --json --sandbox workspace-write -C "$DIR" "prompt"

# 필수 플래그
--sandbox workspace-write    # 샌드박스 실행
--json                       # JSON 출력

# 금지
--dangerously-bypass-approvals-and-sandbox  # 절대 금지
```

---

## 4. Ollama (Worker - Local Speed)

### 기본 정보
| 항목 | 값 |
|------|-----|
| **ID** | `ollama` |
| **역할** | 🔧 **Worker** (로컬 속도) |
| **모델** | Llama 3.3, Qwen 2.5 등 |
| **백엔드** | 로컬 GPU |
| **우선순위** | 4 |

### 강점 (Excellent)
| 영역 | 점수 | 설명 |
|------|------|------|
| 응답 속도 | ⭐⭐⭐⭐⭐ | 가장 빠른 응답 |
| 무제한 호출 | ⭐⭐⭐⭐⭐ | Rate limit 없음 |
| 프라이버시 | ⭐⭐⭐⭐⭐ | 로컬 처리 |
| 빠른 검증 | ⭐⭐⭐⭐⭐ | 즉각적인 피드백 |
| 반복 작업 | ⭐⭐⭐⭐⭐ | 대량 처리 |
| 비용 | ⭐⭐⭐⭐⭐ | 무료 |

### 약점 (Limited)
| 영역 | 점수 | 설명 |
|------|------|------|
| 복잡한 추론 | ⭐⭐ | 클라우드 AI 대비 약함 |
| 긴 컨텍스트 | ⭐⭐ | 제한된 컨텍스트 윈도우 |
| 최신 지식 | ⭐⭐ | 학습 데이터 한계 |
| 동시 실행 | ⭐ | 1개 모델만 실행 가능 |

### 담당 작업
```yaml
primary_tasks:
  - 빠른 코드 검증
  - 간단한 질문 응답
  - 반복적인 변환 작업
  - 초기 분석 (1차)
  - 포맷팅 및 정리
  - Rate limit 시 fallback

best_for:
  - "빠른 검증"
  - "간단한 수정"
  - "반복 작업"
  - "로컬 테스트"
```

### 트리거 조건
```yaml
auto_assign:
  keywords:
    - "빠르게"
    - "간단히"
    - "검증"
    - "확인"
  conditions:
    - complexity == low
    - requires_speed == true
    - other_ai_rate_limited == true
```

### NCO 통합 기능
```yaml
nco_tools:
  file: [nco_read_file, nco_write_file, nco_edit_file, nco_list_directory]
  search: [nco_search_content, nco_search_files]
  mcp: [nco_list_mcps, nco_execute_mcp]
  skill: [nco_list_skills, nco_get_skill, nco_execute_skill]
  terminal: [nco_terminal]
  chat: [nco_chat_send, nco_chat_parallel, nco_chat_discussion]

permissions:
  canDelegateToOthers: false
  canSupervise: false
```

### 권장 모델
```yaml
recommended_models:
  high_quality:
    - llama3.3:70b-instruct-q8_0
    - renchris/qwen3-coder:30b-gguf-unsloth
    - gemma3:27b-it-q6_K

  fast:
    - llama3.1:8b-instruct-q8_0
    - renchris/qwen3-coder:30b-gguf-unsloth

resource_limits:
  max_concurrent: 1
  timeout: 60s
```

---

## 5. Copilot (Worker - Code Implementation & Assistance)

### 기본 정보
| 항목 | 값 |
|------|-----|
| **ID** | `copilot` |
| **역할** | 🔧 **Worker** (코드 구현 및 지원) |
| **모델** | GitHub Copilot |
| **백엔드** | GitHub API |
| **우선순위** | 4 |

### 강점 (Excellent)
| 영역 | 점수 | 설명 |
|------|------|------|
| 코드 자동완성 | ⭐⭐⭐⭐⭐ | 실시간 제안 |
| 패턴 인식 | ⭐⭐⭐⭐⭐ | 기존 코드 스타일 학습 |
| 보일러플레이트 | ⭐⭐⭐⭐⭐ | 반복 코드 생성 |
| 독립 실행 | ⭐⭐⭐⭐ | NCO CLI를 통한 실행 |
| 다중 언어 | ⭐⭐⭐⭐ | 폭넓은 언어 지원 |

### 약점 (Limited)
| 영역 | 점수 | 설명 |
|------|------|------|
| 복잡한 로직 | ⭐⭐ | 장문 생성 약함 |
| Rate Limit | ⭐ | 구독 필요 |

### 담당 작업
```yaml
primary_tasks:
  - 새로운 기능 코드 구현
  - 코드 자동 완성
  - 반복 패턴 생성
  - 보일러플레이트 코드
  - 유닛 테스트 작성
  - 버그 수정

best_for:
  - "자동 완성"
  - "패턴 반복"
  - "코드 구현"
  - "IDE 작업"
```

### 트리거 조건
```yaml
auto_assign:
  keywords:
    - "구현"
    - "코드 작성"
    - "자동완성"
    - "완성해"
    - "패턴"
    - "보일러플레이트"
  conditions:
    - ide_context == true
    - requires_inline_completion == true
    - task_type == implementation
```

### NCO 통합 기능
```yaml
nco_tools:
  file: [nco_read_file, nco_write_file, nco_edit_file, nco_list_directory]
  search: [nco_search_content, nco_search_files]
  mcp: [nco_list_mcps, nco_execute_mcp]
  skill: [nco_list_skills, nco_get_skill, nco_execute_skill]
  terminal: [nco_terminal]
  chat: [nco_chat_send, nco_chat_parallel, nco_chat_discussion]

permissions:
  canDelegateToOthers: false
  canSupervise: false
```

### 현재 상태
```yaml
status: rate_limited
reason: "quota_exceeded - subscription required"
fallback: [codex, gemini]
```

---

## 6. Cursor Agent (Worker - IDE Integration)

### 기본 정보
| 항목 | 값 |
|------|-----|
| **ID** | `cursor-agent` |
| **역할** | 🔧 **Worker** (IDE 통합) |
| **모델** | Claude/GPT (Cursor) |
| **백엔드** | Cursor IDE |
| **우선순위** | 5 |

### 강점 (Excellent)
| 영역 | 점수 | 설명 |
|------|------|------|
| IDE 통합 | ⭐⭐⭐⭐⭐ | 완벽한 에디터 연동 |
| 컨텍스트 인식 | ⭐⭐⭐⭐⭐ | 프로젝트 전체 이해 |
| 실시간 편집 | ⭐⭐⭐⭐⭐ | 즉각적인 수정 |
| MCP 지원 | ⭐⭐⭐⭐ | MCP 서버 연동 |
| 멀티파일 | ⭐⭐⭐⭐ | 여러 파일 동시 편집 |

### 약점 (Limited)
| 영역 | 점수 | 설명 |
|------|------|------|
| CLI 실행 | ⭐⭐ | IDE 대비 제한적 |
| NCO 통합 | ⭐⭐ | 제한적 API |
| 자동화 | ⭐⭐ | 수동 상호작용 필요 |

### 담당 작업
```yaml
primary_tasks:
  - IDE 기반 코드 편집
  - 인터랙티브 개발 세션
  - 파일 네비게이션
  - 실시간 디버깅
  - 컨텍스트 기반 제안

best_for:
  - "IDE 작업"
  - "실시간 편집"
  - "인터랙티브"
```

### 트리거 조건
```yaml
auto_assign:
  keywords:
    - "IDE에서"
    - "Cursor"
    - "편집기"
  conditions:
    - requires_ide == true
    - interactive_session == true
```

### NCO 통합 기능
```yaml
nco_tools:
  file: [nco_read_file, nco_write_file, nco_edit_file, nco_list_directory]
  search: [nco_search_content, nco_search_files]
  mcp: [nco_list_mcps, nco_execute_mcp]
  skill: [nco_list_skills, nco_get_skill, nco_execute_skill]
  terminal: [nco_terminal]
  chat: [nco_chat_send, nco_chat_parallel, nco_chat_discussion]

permissions:
  canDelegateToOthers: false
  canSupervise: false
```

---

## 7. Aider (Worker - Refactoring Specialist)

### 기본 정보
| 항목 | 값 |
|------|-----|
| **ID** | `aider` |
| **역할** | 🔧 **Worker** (리팩토링 전문가) |
| **모델** | Gemini 2.5 Flash (via litellm) |
| **백엔드** | Aider CLI |
| **우선순위** | 3 |

### 강점 (Excellent)
| 영역 | 점수 | 설명 |
|------|------|------|
| 대규모 리팩토링 | ⭐⭐⭐⭐⭐ | 10+ 파일 동시 수정 |
| 타입 마이그레이션 | ⭐⭐⭐⭐⭐ | JS→TS, 버전 업그레이드 |
| API 버전 업그레이드 | ⭐⭐⭐⭐⭐ | 라이브러리 업데이트 |
| 레거시 현대화 | ⭐⭐⭐⭐⭐ | 구식 코드 개선 |
| Git 인식 | ⭐⭐⭐⭐⭐ | 변경사항 추적 |
| 멀티파일 변경 | ⭐⭐⭐⭐⭐ | 일관된 수정 |
| Diff 기반 | ⭐⭐⭐⭐⭐ | 정확한 변경 |

### 약점 (Limited)
| 영역 | 점수 | 설명 |
|------|------|------|
| 단일 버그 수정 | ⭐⭐ | 오버킬 (다른 AI 더 빠름) |
| 새 기능 구현 | ⭐⭐⭐ | codex가 더 적합 |
| 아키텍처 결정 | ⭐⭐ | claude-code에 위임 |

### 담당 작업
```yaml
primary_tasks:
  - 대규모 코드 리팩토링 (10+ 파일)
  - TypeScript 마이그레이션
  - API 버전 업그레이드
  - 레거시 코드 현대화
  - 일관된 코드 스타일 적용
  - 변수/함수 이름 전체 변경

best_for:
  - "리팩토링"
  - "마이그레이션"
  - "업그레이드"
  - "전체 변경"
  - "레거시"
```

### 트리거 조건
```yaml
auto_assign:
  keywords:
    - "리팩토링"
    - "마이그레이션"
    - "업그레이드"
    - "전체 수정"
    - "일괄 변경"
    - "레거시"
  conditions:
    - affected_files >= 5
    - task_type == refactoring
    - requires_consistency == true
```

### NCO 통합 기능
```yaml
nco_tools:
  file: [nco_read_file, nco_write_file, nco_edit_file, nco_list_directory]
  search: [nco_search_content, nco_search_files]
  mcp: [nco_list_mcps, nco_execute_mcp]
  skill: [nco_list_skills, nco_get_skill, nco_execute_skill]
  terminal: [nco_terminal]
  chat: [nco_chat_send, nco_chat_parallel, nco_chat_discussion]

permissions:
  canDelegateToOthers: false
  canSupervise: false
```

### CLI 사용법
```bash
aider --model "gemini/gemini-2.5-flash" --message "$PROMPT" \
      --yes-always --no-git --no-stream --no-pretty

# 필수 플래그
--yes-always     # 자동 승인
--no-git         # NCO가 git 관리
--no-stream      # 파싱용 클린 출력
--no-pretty      # 파서 친화적
```

---

## 8. 역할 기반 자동 분배 규칙

### 작업 유형별 AI 분배

| 작업 유형 | Primary AI | Secondary AI | Fallback |
|----------|-----------|--------------|----------|
| 아키텍처 설계 | claude-code | gemini | codex |
| 코드 구현 | codex | claude-code | aider |
| 대규모 리팩토링 | aider | codex | gemini |
| 코드 리뷰 | claude-code | gemini | codex |
| 빠른 검증 | ollama | gemini | codex |
| 작업 조율 | gemini | gemini-api | claude-code |
| 문서화 | gemini | claude-code | codex |
| 테스트 작성 | codex | claude-code | aider |
| 버그 수정 (단일) | codex | ollama | claude-code |
| 버그 분석 (복잡) | claude-code | gemini | codex |

### 복잡도별 AI 분배

| 복잡도 | Lead AI | Support AIs | 협력 모드 |
|--------|---------|-------------|----------|
| Low | ollama | - | 서브에이전트 |
| Medium | codex | ollama, gemini | Parallel |
| High | claude-code | codex, gemini | Discussion |
| Critical | claude-code | 전체 AI | Consensus |

### 파일 수별 AI 분배

| 파일 수 | Recommended AI | 협력 모드 |
|--------|----------------|----------|
| 1-2 | codex, ollama | 서브에이전트 |
| 3-5 | codex + gemini | Parallel |
| 6-10 | aider + codex | Parallel + Discussion |
| 10+ | aider (lead) | Parallel + Consensus |

---

## 9. 협력 조합 패턴

### 패턴 1: 빠른 구현 (Speed Implementation)
```yaml
pattern: speed_implementation
lead: codex
support: [ollama]
mode: parallel
use_case: "새 기능 빠르게 구현"
flow:
  1. ollama: 빠른 요구사항 분석
  2. codex: 코드 구현
  3. ollama: 즉각 검증
```

### 패턴 2: 품질 우선 (Quality First)
```yaml
pattern: quality_first
lead: claude-code
support: [gemini, codex]
mode: discussion
use_case: "중요 기능, 품질 최우선"
flow:
  1. claude-code: 설계 및 방향
  2. codex: 구현
  3. gemini: 리뷰 조율
  4. claude-code: 최종 검증
```

### 패턴 3: 대규모 변경 (Large Scale Change)
```yaml
pattern: large_scale
lead: aider
support: [gemini, claude-code]
mode: parallel + consensus
use_case: "리팩토링, 마이그레이션"
flow:
  1. claude-code: 변경 범위 결정
  2. gemini: 작업 분배
  3. aider: 일괄 수정 실행
  4. claude-code: 품질 검증
```

### 패턴 4: 버그 수정 (Bug Hunting)
```yaml
pattern: bug_hunting
lead: claude-code (분석) → codex (수정)
support: [gemini, ollama]
mode: discussion
use_case: "복잡한 버그 해결"
flow:
  1. gemini: 에러 정보 수집
  2. claude-code: 근본 원인 분석
  3. codex: 수정 구현
  4. ollama: 빠른 검증
  5. claude-code: 최종 확인
```

---

## 10. Rate Limit Fallback 체인

```yaml
fallback_chains:
  claude-code: [gemini, codex, ollama]
  gemini: [ollama, codex, aider]
  codex: [gemini, ollama, aider]
  ollama: [gemini, codex]  # 로컬이라 드물게 실패
  copilot: [codex, gemini, aider]
  cursor-agent: [codex, ollama, aider]
  aider: [claude-code, gemini, codex]

cooldown_times:
  quota_exceeded: 600s     # 10분
  resource_exhausted: 60s  # 1분
  429: 60s                 # 1분
  default: 300s            # 5분
```

---

## 11. 성능 벤치마크

| AI | 응답 속도 | 정확도 | 복잡도 처리 | 비용 효율 |
|-----|----------|--------|------------|----------|
| claude-code | ⭐⭐ | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ | ⭐⭐⭐ |
| gemini | ⭐⭐⭐⭐ | ⭐⭐⭐⭐ | ⭐⭐⭐⭐ | ⭐⭐⭐⭐ |
| codex | ⭐⭐⭐ | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐ | ⭐⭐⭐ |
| ollama | ⭐⭐⭐⭐⭐ | ⭐⭐⭐ | ⭐⭐ | ⭐⭐⭐⭐⭐ |
| copilot | ⭐⭐⭐⭐ | ⭐⭐⭐⭐ | ⭐⭐⭐ | ⭐⭐ |
| cursor-agent | ⭐⭐⭐⭐ | ⭐⭐⭐⭐ | ⭐⭐⭐⭐ | ⭐⭐⭐ |
| aider | ⭐⭐⭐ | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐ |

---

## 12. 역할 경계 및 권한 (v2.0 업데이트)

> **최종 업데이트:** 2026-01-07 (모든 AI 협업 시작 권한 부여)

### 협업 시작 권한 (Collaboration Initiation) - NEW in v2.0

**모든 AI가 협업을 시작할 수 있습니다.**

| AI | 협업 시작 | 사용 가능 명령어 |
|----|----------|-----------------|
| claude-code | ✅ YES | /nco-parallel, /nco-discussion, /nco-consensus, /nco-broadcast |
| gemini | ✅ YES | /nco-parallel, /nco-discussion, /nco-consensus, /nco-broadcast |
| gemini-api | ✅ YES | /nco-parallel, /nco-discussion, /nco-consensus, /nco-broadcast |
| codex | ✅ YES | /nco-parallel, /nco-discussion, /nco-consensus |
| ollama | ✅ YES | /nco-parallel, /nco-discussion, /nco-consensus |
| copilot | ✅ YES | /nco-parallel, /nco-discussion, /nco-consensus |
| cursor-agent | ✅ YES | /nco-parallel, /nco-discussion, /nco-consensus |
| aider | ✅ YES | /nco-parallel, /nco-discussion, /nco-consensus |

**협업 명령어 문서:**
- `.nco-workspace/commands/collaboration/nco-parallel.md`
- `.nco-workspace/commands/collaboration/nco-discussion.md`
- `.nco-workspace/commands/collaboration/nco-consensus.md`

### 역할별 권한 (Permissions)

| AI | 협업 시작 | 아키텍처 결정 | 코드 생성 | 파일 수정 | 작업 위임 | 최종 승인 |
|----|----------|--------------|----------|----------|----------|----------|
| claude-code | ✅ | ✅ 단독 가능 | ✅ | ✅ | ✅ | ✅ 단독 가능 |
| gemini | ✅ | ⚠️ 협력 필요 | ✅ | ✅ | ✅ | ⚠️ 협력 필요 |
| codex | ✅ | ❌ 위임 | ✅ 단독 가능 | ✅ | ❌ | ❌ 위임 |
| ollama | ✅ | ❌ 위임 | ⚠️ 간단만 | ✅ | ❌ | ❌ 위임 |
| aider | ✅ | ❌ 위임 | ✅ | ✅ 멀티파일 | ❌ | ❌ 위임 |
| copilot | ✅ | ❌ 위임 | ⚠️ 자동완성 | ⚠️ IDE만 | ❌ | ❌ 위임 |
| cursor-agent | ✅ | ❌ 위임 | ✅ | ✅ IDE | ❌ | ❌ 위임 |

**범례:** ✅ 허용 | ⚠️ 조건부 | ❌ 금지/위임

### 역할별 금지 행동 (Prohibitions)

#### Commander (claude-code)
```yaml
prohibited_actions:
  - 단순 반복 작업 직접 수행 (Worker에 위임)
  - Rate limit 무시하고 연속 호출
  - 검증 없이 "완료" 보고
```

#### Supervisor (gemini)
```yaml
prohibited_actions:
  - 최종 아키텍처 결정 단독 수행 (Commander 승인 필요)
  - Worker 역할 무시하고 직접 구현
  - 토론 없이 복잡한 결정 자동 진행
```

#### Workers (codex, ollama, aider, copilot, cursor-agent)
```yaml
prohibited_actions:
  - 아키텍처 결정 단독 수행 (Commander에 위임)
  - 다른 AI에게 작업 위임 (Supervisor 역할 아님)
  - 10+ 파일 변경 단독 진행 (Consensus 필요)
  - 프로덕션 영향 결정 단독 수행
```

### 협력 필수 상황

| 상황 | 최소 AI 수 | 필수 참여 AI | 모드 |
|------|-----------|-------------|------|
| 아키텍처 설계 | 2+ | claude-code | Discussion |
| 10+ 파일 변경 | 3+ | claude-code, aider | Consensus |
| 프로덕션 배포 | 3+ | claude-code, gemini | Consensus |
| 보안 관련 결정 | 2+ | claude-code | Discussion |
| 새 라이브러리 도입 | 2+ | claude-code, codex | Discussion |
| 타입 마이그레이션 | 2+ | aider, gemini | Parallel |

### 단독 작업 허용 상황

| AI | 허용 작업 | 조건 |
|----|----------|------|
| codex | 단일 파일 버그 수정 | 영향 범위 1-2 파일 |
| ollama | 빠른 검증/확인 | 5초 이내 응답 필요 |
| aider | 변수 이름 변경 | 패턴 일치 수정 |
| gemini | 결과 요약 | 이미 수집된 결과물 |

---

## 13. 빠른 참조표

### 어떤 AI를 사용해야 할까?

| 질문 | 답변 |
|------|------|
| 아키텍처를 설계해야 해 | → **claude-code** |
| 새 기능을 구현해야 해 | → **codex** |
| 대규모 리팩토링이 필요해 | → **aider** |
| 빨리 확인만 하면 돼 | → **ollama** |
| 여러 AI 의견을 종합해야 해 | → **gemini** |
| 코드 리뷰가 필요해 | → **claude-code** + **gemini** |
| IDE에서 작업하고 싶어 | → **cursor-agent** |
| Rate limit 걸렸어 | → **ollama** (무제한) |

---

## 변경 이력

| 버전 | 날짜 | 변경 내용 |
|------|------|----------|
| 2.0.0 | 2026-01-07 | **모든 AI 협업 시작 권한 부여** - canInitiateCollaboration: true |
| 1.0.0 | 2026-01-01 | 초기 버전 - 7개 AI 역할 및 기능 정의 |

---

**이 문서는 NCO AI 오케스트레이션의 핵심 참조 문서입니다.**
**모든 AI는 이 역할 정의에 따라 자동으로 작업이 분배됩니다.**

**v2.0 핵심 변경:** 모든 AI CLI가 `/nco-parallel`, `/nco-discussion`, `/nco-consensus` 협업 세션을 시작할 수 있습니다.
