# NCO TIER 2: 세션 규칙


## 사용 예시

```bash
# 그냥 실행 - TIER 2 세션 규칙을 로드합니다
/nco-tier2
```

> **옵션 없음** - 작업 유형(코딩, 버그 수정, 리팩토링, 문서화, 협업)에 맞는 세션 규칙을 자동 로드합니다.

TIER 2는 **세션 규칙**입니다. 작업 유형에 따라 자동으로 로드됩니다.

## 작업 유형별 규칙

### 코드 작성 시
```
1. 테스트 먼저 확인 (TDD 권장)
2. 기존 패턴 따르기
3. 과도한 주석 금지
4. 타입 안전성 유지
```

### 버그 수정 시
```
1. 재현 단계 확인
2. 근본 원인 분석
3. 회귀 테스트 추가
4. 수정 후 검증
```

### 리팩토링 시
```
1. 기능 변경 없이
2. 작은 단위로 커밋
3. 테스트 커버리지 유지
4. 성능 영향 확인
```

### 문서 작성 시
```
1. 간결하고 명확하게
2. 예제 코드 포함
3. 최신 상태 유지
4. 대상 독자 고려
```

## 협업 규칙

### 다중 AI 작업 시
```
1. /nco-discussion 사용 권장
2. 컨텍스트 공유 필수
3. 결과 동기화
4. 중복 작업 방지
```

### 파일 수정 시
```
1. 락 확인 (file lock)
2. 독립 브랜치 사용
3. 충돌 시 협의
4. 변경 사항 기록
```

## 품질 기준

| 항목 | 기준 |
|------|------|
| TypeScript | tsc -b 통과 |
| Lint | npm run lint 0 errors |
| Tests | 관련 테스트 통과 |
| Build | npm run build 성공 |

## 자동 로드 조건

| 키워드 감지 | 로드되는 규칙 |
|-------------|---------------|
| "fix", "bug" | 버그 수정 규칙 |
| "refactor" | 리팩토링 규칙 |
| "implement", "add" | 코드 작성 규칙 |
| "document", "docs" | 문서 작성 규칙 |
| "collaborate", "discuss" | 협업 규칙 |

## 관련 파일

- `.nco-rules/TIER2-SESSION-RULES.md` - 전체 규칙
- `.nco-rules/MANDATORY-AI-COLLABORATION-RULES.md` - 협업 규칙
- `.nco-rules/KANBAN-BOARD-RULES.md` - 칸반 규칙
- `.nco-rules/PLAN-BOARD-RULES.md` - 플랜 규칙

## Usage

세션 시작 시 자동 로드됩니다.
명시적으로 로드하려면:

```bash
/nco-tier2  # 이 명령
```

전체 규칙 확인:
```bash
cat .nco-rules/TIER2-SESSION-RULES.md
```
