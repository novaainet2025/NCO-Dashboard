---
description: 사실 주장 검증 (파일 경로, 함수, API)
---

# /nco-verify-claim - Claim Verification


## 사용 예시

```bash
# 필수: 검증할 주장을 입력합니다
/nco-verify-claim "src/lib/utils.ts 파일에 formatDate 함수가 있다"
/nco-verify-claim "API 엔드포인트 /api/users가 GET을 지원한다"
/nco-verify-claim "package.json에 react 19 버전이 설치되어 있다"
```

> **필수 인자: 검증할 주장(문자열)** - 파일 경로, 함수 존재 여부, API 엔드포인트, 패키지 버전 등의 사실 여부를 검증합니다.

주장(claim)의 사실 여부를 검증합니다. 파일 경로, 함수/클래스 존재, API 엔드포인트 등을 확인합니다.

**사용법**: `/nco-verify-claim <claim>`

## EXECUTION INSTRUCTIONS

사용자가 제공한 주장: `$ARGUMENTS`

다음 단계를 순서대로 실행하세요:

### Step 1: 주장 분류

주장을 다음 카테고리로 분류합니다:
- **파일 존재**: "파일 X가 존재한다" -> Glob으로 확인
- **함수/클래스 존재**: "함수 Y가 있다" -> Grep으로 확인
- **API 동작**: "API /path가 동작한다" -> curl로 확인
- **패키지 존재**: "패키지 Z가 설치됨" -> package.json Read
- **설정 값**: "설정 X가 Y이다" -> 해당 파일 Read

### Step 2: 검증 실행

분류된 카테고리에 따라 적절한 도구를 사용합니다:

```
파일 존재 -> Glob("**/filename") + Read(결과 파일)
함수 존재 -> Grep("export.*functionName", type="ts")
클래스 존재 -> Grep("export class ClassName", type="ts")
API 확인 -> Bash("curl -s -o /dev/null -w '%{http_code}' URL")
패키지 확인 -> Read("package.json") + Grep("packageName")
```

### Step 3: 결과 보고

```markdown
## Claim Verification Report

| 항목 | 값 |
|------|---|
| **주장** | [원본 주장] |
| **카테고리** | [파일/함수/API/패키지/설정] |
| **검증 도구** | [사용한 도구] |
| **결과** | TRUE / FALSE / PARTIAL |
| **근거** | [검증 증거 - 파일:라인 또는 명령어 출력] |
| **신뢰도** | [0-100 점수] |

### 세부 사항
[검증 과정의 세부 내용]

### 권장 조치
[결과에 따른 다음 단계]
```

## Examples

```bash
/nco-verify-claim "src/lib/anti-hallucination/index.ts 파일이 존재한다"
/nco-verify-claim "nco-client.ts에 fetchProviders 함수가 있다"
/nco-verify-claim "localhost:6200/health 엔드포인트가 동작한다"
```
