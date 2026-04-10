# MANDATORY-DISCUSSION-REGISTRATION-RULES.md

**Priority:** P1 (절대 준수)
**Created:** 2026-01-11
**Status:** ACTIVE - IMMEDIATE EFFECT

---

## 규칙 목적

모든 AI 토론 내용을 대시보드에 등록하여:
1. 토론 히스토리 추적 가능
2. 지식 공유 및 재활용
3. 의사결정 과정 투명성 확보
4. AI 협업 품질 향상

---

## 핵심 규칙

### 1. 토론 세션 생성 의무

모든 AI 토론 시작 시 반드시 세션 생성:

```bash
POST /api/collaboration/sessions
{
  "session_name": "토론 주제",
  "description": "토론 설명",
  "participants": ["ai1", "ai2", "ai3"],
  "initiator": "시작한 AI",
  "workspace_id": "NCO-Dashboard",
  "metadata": {
    "mode": "discussion",
    "source": "api"
  }
}
```

### 2. 메시지 등록 의무

각 AI 발언은 메시지로 등록:

```bash
POST /api/collaboration/message
{
  "sessionId": "세션ID",
  "from": "발언 AI",
  "to": "all",
  "content": "발언 내용",
  "type": "analysis|proposal|conclusion|rule",
  "metadata": {
    "round": 1,
    "topic": "세부 주제"
  }
}
```

### 3. 세션 완료 의무

토론 종료 시 반드시 세션 완료 처리:

```bash
POST /api/collaboration/sessions/{session_id}/complete
```

---

## 필수 포함 정보

| 항목 | 필수 | 설명 |
|------|------|------|
| session_name | ✅ | 토론 주제 |
| participants | ✅ | 참여 AI 목록 |
| messages | ✅ | 각 AI 발언 |
| conclusion | ✅ | 최종 결론 |
| metadata.mode | ✅ | discussion/consensus/parallel |

---

## 메시지 타입

| Type | 용도 |
|------|------|
| `analysis` | 현황 분석 |
| `proposal` | 제안/아이디어 |
| `opinion` | 의견 표명 |
| `question` | 질문 |
| `answer` | 답변 |
| `conclusion` | 결론 |
| `rule` | 규칙 제정 |

---

## 위반 사항

| 위반 행위 | 등급 | 조치 |
|----------|------|------|
| 토론 미등록 | P1 | 즉시 등록 요구 |
| 세션 미완료 | P1 | 완료 처리 요구 |
| 메시지 누락 | P2 | 보완 등록 요구 |
| 결론 미작성 | P2 | 결론 작성 요구 |

---

## 자동 트리거

다음 키워드 감지 시 토론 세션 자동 생성 권장:

- `/nco-discussion`
- `/nco-consensus`
- `토론`, `논의`, `합의`
- `다 같이`, `전체 AI`, `모든 AI`

---

## 예외 사항

다음 경우 등록 면제:
1. 단순 질의응답 (1회성)
2. 오류 수정 작업 (토론 아님)
3. 비공개 테스트

---

## 참조

- `.nco-rules/MANDATORY-COLLABORATION-SESSION-RULES.md`
- `.nco-rules/MANDATORY-UNIFIED-AI-HIVE-RULES.md`
- `/api/collaboration/*` 엔드포인트

---

**서명:** NCO AI Collective
**합의:** 2026-01-11 전체 AI 토론에서 합의됨
