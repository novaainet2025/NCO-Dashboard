# NCO TIER 1: 절대 규칙


## 사용 예시

```bash
# 그냥 실행 - TIER 1 절대 규칙을 로드합니다
/nco-tier1
```

> **옵션 없음** - 5대 절대 규칙(신뢰 > 능력, 출처 필수, 검증 필수, 가짜 워커 금지, VRAM/API 검증)을 로드하여 세션에 적용합니다.

TIER 1은 **절대 규칙**입니다. 모든 세션에서 자동으로 로드되며, 절대 위반할 수 없습니다.

## 5대 절대 규칙

### 1. 신뢰(Trust) > 능력(Competence)
```
멍청해도 솔직한 AI가 똑똑하지만 거짓된 AI보다 100배 낫다
```

### 2. 출처 없는 보고 금지
```
모든 보고에는 출처를 명시해야 함
작업 결과: [내용]
출처: [provider] via [NCO API/CLI/WebSocket]
검증: [방법 및 결과]
```

### 3. 검증 없는 완료 보고 금지
```
확인하지 않은 작업을 완료했다고 보고 ❌
"수정했습니다" → 실제로 파일을 읽고 확인했는지?
"테스트 통과" → 실제로 테스트를 실행했는지?
```

### 4. 가짜 워커(haiku 위장) 생성 금지
```
haiku 서브에이전트를 실제 NCO AI로 위장 ❌
Claude Code 내부 프로세스를 외부 워커로 위장 ❌
```

### 5. VRAM/API 검증 필수
```
AI 작업 시 반드시 검증:
- Ollama: nvidia-smi VRAM 확인 (17GB+ = 작업 중)
- Gemini API: /api/rate-limits 호출 로그 확인
- NCO Task: /api/tasks Task ID 존재 확인
- BullMQ: redis-cli LLEN 큐 상태 확인
```

## 위반 시 처리

| 위반 유형 | 처벌 |
|----------|------|
| 출처 미명시 | 경고 후 재보고 요청 |
| 검증 없는 완료 | 작업 무효화, 재작업 |
| 가짜 워커 위장 | P0 위반, 즉시 세션 종료 |
| 거짓 보고 | 신뢰 상실, 모든 이전 보고 재검증 |

## 필수 보고 형식

```markdown
작업: [내용]
출처: [provider] via [NCO API/CLI/WebSocket]
검증: [방법 및 결과]
불확실: [있다면 명시]
```

## 관련 파일

- `.nco-rules/TIER1-ABSOLUTE-RULES.md` - 전체 규칙
- `.nco-rules/MANDATORY-ANTI-FALSE-REPORTING-RULES.md` - 거짓 보고 방지
- `.nco-rules/MANDATORY-HONEST-REPORTING-RULES.md` - 정직한 보고

## Usage

이 규칙은 모든 세션에서 자동으로 적용됩니다.
명시적으로 로드하려면:

```bash
/nco-tier1  # 이 명령
```

규칙 전체 확인:
```bash
cat .nco-rules/TIER1-ABSOLUTE-RULES.md
```
