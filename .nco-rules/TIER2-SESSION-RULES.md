# TIER 2: SESSION RULES (세션별 규칙)

**Priority: P1 - LOADED AT SESSION START**
**Token Budget: MAX 500 tokens**
**Loading: Automatic via session-start hook**

---

## AUTO-LOAD CONDITIONS

| 작업 유형 감지 | 로드할 규칙 |
|---------------|------------|
| `code`, `implement`, `fix` | CODING-RULES |
| `discuss`, `parallel`, `consensus` | COLLABORATION-RULES |
| `kanban`, `task`, `plan` | TASK-MANAGEMENT-RULES |
| `security`, `vulnerability` | SECURITY-RULES |
| `test`, `build`, `deploy` | VERIFICATION-RULES |

---

## CODING-RULES (코딩 시 자동 로드)

```
1. 플러그인 우선 아키텍처
   - src/core/fixed/ 수정 금지
   - .nco-workspace/plugins/ 사용

2. 파일 위치 규칙
   - 루트 폴더 보호 (허용된 파일만)
   - 문서 → docs/, 스크립트 → scripts/

3. 빌드 검증 필수
   - tsc -b && npm run lint
```

---

## COLLABORATION-RULES (협업 시 자동 로드)

```
1. 실시간 우선 (/nco-discussion 권장)
2. 세션 완료 처리 필수
3. 컨텍스트 공유 (Redis + SQLite)
4. 9개 AI = 1개 NCO AI (Hive Mind)
```

---

## TASK-MANAGEMENT-RULES (작업 관리 시 자동 로드)

```
1. Kanban 필수 필드: title, workspace, assignedTo
2. Plan 필수: 실행 전 계획 생성
3. 상태 동기화: pending → in_progress → completed
```

---

## SECURITY-RULES (보안 작업 시 자동 로드)

```
1. .env, credentials 파일 커밋 금지
2. 입력 검증 필수 (XSS, SQL Injection 방지)
3. 보안 취약점 발견 시 즉시 보고
```

---

## VERIFICATION-RULES (검증 작업 시 자동 로드)

```
1. 테스트 실행 없이 "통과" 보고 금지
2. 빌드 로그 확인 없이 "성공" 보고 금지
3. 실패 시 솔직히 보고
```

---

**로드 방법:**
```bash
# session-start hook에서 자동 실행
# 키워드 감지 → 해당 규칙 섹션만 컨텍스트에 추가
```
