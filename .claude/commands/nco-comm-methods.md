---
description: NCO AI 통신 방식 완전 가이드 (WebSocket, SSE, REST, Polling)
---

# NCO AI 통신 방식 선택 가이드


## 사용 예시

```bash
# 그냥 실행 - 통신 방식 선택 가이드를 표시합니다
/nco-comm-methods
```

> **옵션 없음** - WebSocket, SSE, REST, Polling 중 상황에 맞는 통신 방식을 선택하는 플로차트를 제공합니다.

## 통신 방식 요약

| 방식 | 포트 | 상태 | 용도 |
|------|------|------|------|
| **HTTP REST** | 6200 | ✅ 활성 | Task 제출, 설정, 조회 |
| **WebSocket** | 6201 | ✅ 활성 | Discussion, 실시간 업데이트 |
| **SSE (Chat Stream)** | 6200 | ✅ 활성 | AI 응답 스트리밍 |
| **Polling** | 6200 | ⚠️ 폴백 | WS/SSE 실패 시 |

---

## 상황별 선택 가이드

```
┌─ 실시간 업데이트 필요?
│   ├─ YES → 양방향 통신?
│   │   ├─ YES → WebSocket (ws://localhost:6201)
│   │   └─ NO  → SSE (/api/chat/stream)
│   │
│   └─ NO → HTTP REST (/api/*)
│
├─ WebSocket/SSE 실패?
│   └─ Polling 폴백
│
└─ 긴 응답 (>1초)?
    └─ SSE Streaming
```

---

## AI 협업 모드별 통신

| 모드 | 통신 방식 |
|------|----------|
| Individual | HTTP REST |
| Parallel | HTTP REST (병렬) + WebSocket |
| Discussion | WebSocket |
| Consensus | WebSocket |

---

## SSE vs WebSocket

| 기준 | SSE | WebSocket |
|------|-----|-----------|
| 방향 | 서버→클라이언트 | 양방향 |
| 권장 | AI 응답, 알림 | Discussion, Consensus |

---

## 성능 비교

| 상황 | 비권장 | 권장 | 효과 |
|------|--------|------|------|
| 응답 대기 | Polling | WebSocket | 지연 90%↓ |
| 긴 응답 | 전체 대기 | Streaming | 체감 5배↑ |

---

## 참조

- 상세 문서: `.nco-rules/NCO-COMMUNICATION-METHODS.md`
- 스킬: `.nco-workspace/skills/installed/nco-communication-methods/SKILL.md`
