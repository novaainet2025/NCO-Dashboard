# Checkpoint Feature Implementation Plan

## Overview
NCO Dashboard에 체크포인트 기능을 추가하여 테스트 성공 시 자동 커밋, 체크포인트 생성, 롤백 기능을 구현합니다.

## 1. Menu Location
**Integration 섹션** (Sidebar.tsx)에 추가
- 기존: MCP, Collaboration, Skills, Monitoring
- 추가: **Checkpoints** (GitBranch 아이콘)

### 타입 수정
```typescript
// src/types/app.ts
export type IntegrationPage = 'mcp' | 'collaboration' | 'skills' | 'monitoring' | 'checkpoints';
```

---

## 2. Architecture

### 2.1 Backend Plugin
`server/vite-checkpoints-plugin.ts` 생성

**Endpoints:**
| Method | Endpoint | 설명 |
|--------|----------|------|
| GET | `/api/checkpoints` | 체크포인트 목록 조회 |
| POST | `/api/checkpoints` | 새 체크포인트 생성 |
| POST | `/api/checkpoints/:id/restore` | 롤백 실행 |
| DELETE | `/api/checkpoints/:id` | 체크포인트 삭제 |
| GET | `/api/checkpoints/:id/diff` | 특정 체크포인트 변경사항 |

### 2.2 Data Storage
```
.nco-workspace/checkpoints/
├── index.json              # 체크포인트 목록
└── [checkpoint-id]/
    ├── metadata.json       # 메타데이터 (commit hash, timestamp, description)
    └── snapshot.json       # 파일 상태 스냅샷 (선택적)
```

### 2.3 Checkpoint Metadata Schema
```typescript
interface Checkpoint {
  id: string;                    // UUID
  commitHash: string;            // Git commit SHA
  shortHash: string;             // 7자리 축약 해시
  message: string;               // 커밋 메시지
  description: string;           // 사용자 설명
  timestamp: string;             // ISO 8601
  taskId?: string;               // 연관 태스크 ID
  provider?: string;             // AI 제공자 (gemini, claude-code 등)
  filesChanged: number;          // 변경된 파일 수
  additions: number;             // 추가된 라인
  deletions: number;             // 삭제된 라인
  tags: string[];                // 태그 (auto, manual, test-passed)
  lockedBy?: string;             // 동시성 제어용 락
}
```

---

## 3. Concurrent Work Conflict Prevention

### 3.1 Lock Mechanism
```typescript
// server/lib/checkpoint-lock.ts
interface CheckpointLock {
  lockFile: '.nco-workspace/checkpoints/.lock';
  timeout: 30000;  // 30초 타임아웃

  acquire(taskId: string): Promise<boolean>;
  release(taskId: string): void;
  isLocked(): boolean;
  getCurrentHolder(): string | null;
}
```

### 3.2 Queue-Based Commit Strategy
1. 태스크 완료 → 체크포인트 요청 큐에 추가
2. 큐 프로세서가 순차적으로 처리
3. `git stash` → `git commit` → `git stash pop` 패턴으로 충돌 방지

### 3.3 Conflict Detection
```typescript
// 커밋 전 충돌 검사
async function detectConflicts(taskId: string): Promise<ConflictResult> {
  const status = await git.status();

  return {
    hasUnstagedChanges: status.modified.length > 0,
    hasUntrackedFiles: status.not_added.length > 0,
    conflictingFiles: status.conflicted,
    canProceed: status.conflicted.length === 0
  };
}
```

### 3.4 Multi-AI Safety
| 상황 | 해결책 |
|------|--------|
| 동시 커밋 시도 | 큐 기반 순차 처리 |
| 같은 파일 수정 | 자동 stash + 경고 표시 |
| 롤백 중 새 커밋 | 락으로 차단 |
| 네트워크 장애 | 로컬 큐에 보관 후 재시도 |

---

## 4. Auto-Commit Trigger

### 4.1 Hook Integration
`src/lib/useTaskNotifications.ts` 수정

```typescript
// 태스크 성공 시 체크포인트 생성
useEffect(() => {
  if (task.status === 'completed' && task.result?.success) {
    if (settings.autoCheckpoint) {
      createCheckpoint({
        taskId: task.id,
        provider: task.provider,
        message: `Auto checkpoint: ${task.prompt.slice(0, 50)}...`,
        tags: ['auto', 'test-passed']
      });
    }
  }
}, [task.status]);
```

### 4.2 Settings
```typescript
interface CheckpointSettings {
  autoCheckpoint: boolean;        // 자동 체크포인트 활성화
  autoCommitOnTestPass: boolean;  // 테스트 성공 시 커밋
  commitMessageTemplate: string;  // 커밋 메시지 템플릿
  maxCheckpoints: number;         // 최대 보관 개수 (기본 50)
  excludePatterns: string[];      // 제외 패턴 (node_modules 등)
}
```

---

## 5. Rollback Implementation

### 5.1 Rollback Strategy
1. **Soft Rollback**: `git checkout <commit>` - 임시 확인용
2. **Hard Rollback**: `git reset --hard <commit>` - 완전 복원
3. **Safe Rollback**: 현재 상태를 백업 브랜치에 저장 후 복원

### 5.2 Rollback API
```typescript
POST /api/checkpoints/:id/restore
{
  "strategy": "safe" | "soft" | "hard",
  "createBackup": true,
  "backupBranchName": "backup-before-rollback-{timestamp}"
}
```

### 5.3 Rollback Process
```
1. 현재 변경사항 확인
2. 백업 브랜치 생성 (선택적)
3. git reset --hard <checkpoint-commit>
4. 결과 검증
5. 성공/실패 알림
```

---

## 6. UI Components

### 6.1 CheckpointsPage
```
src/components/integration/CheckpointsPage.tsx
├── CheckpointList        # 체크포인트 목록
├── CheckpointCard        # 개별 카드 (commit info, actions)
├── CheckpointTimeline    # 시각적 타임라인
├── CreateCheckpointModal # 수동 생성 모달
├── RestoreConfirmDialog  # 롤백 확인 다이얼로그
└── CheckpointSettings    # 설정 패널
```

### 6.2 Features
- 체크포인트 타임라인 시각화
- 커밋 diff 뷰어 (파일별 변경사항)
- 드래그 앤 드롭 롤백 (타임라인에서)
- 태그 필터링 (auto, manual, test-passed)
- 검색 (커밋 메시지, 설명)

---

## 7. Implementation Phases

### Phase 1: Core Backend (Day 1)
- [ ] `vite-checkpoints-plugin.ts` 생성
- [ ] Checkpoint CRUD API 구현
- [ ] Git integration (`git-proxy.ts` 활용)

### Phase 2: Concurrent Safety (Day 2)
- [ ] Lock mechanism 구현
- [ ] Queue-based commit processor
- [ ] Conflict detection

### Phase 3: Auto-Commit Hook (Day 2)
- [ ] `useTaskNotifications.ts` 수정
- [ ] Settings UI 추가
- [ ] 테스트 성공 이벤트 연동

### Phase 4: UI Components (Day 3)
- [ ] CheckpointsPage 컴포넌트
- [ ] Timeline visualization
- [ ] Diff viewer

### Phase 5: Rollback (Day 3)
- [ ] Rollback API 구현
- [ ] Safe rollback with backup
- [ ] Confirmation dialogs

### Phase 6: Testing (Day 4)
- [ ] E2E tests (Playwright)
- [ ] Concurrent access tests
- [ ] Rollback recovery tests

---

## 8. Existing Git Infrastructure

### Available APIs (git-proxy.ts)
| Endpoint | 용도 |
|----------|------|
| `GET /api/git/status` | Git 상태 조회 |
| `POST /api/git/commit` | 커밋 생성 |
| `GET /api/git/log` | 커밋 히스토리 |
| `POST /api/git/checkout` | 브랜치/커밋 체크아웃 |
| `POST /api/git/stash` | Stash 작업 |
| `GET /api/git/diff` | Diff 조회 |

---

## 9. Risk Mitigation

| 리스크 | 대응책 |
|--------|--------|
| 롤백 후 데이터 손실 | 자동 백업 브랜치 생성 |
| 동시 커밋 충돌 | 락 + 큐 기반 처리 |
| 대용량 repo 성능 | 증분 스냅샷 + 지연 로딩 |
| Git 명령 실패 | 재시도 로직 + 상세 에러 로깅 |

---

## 10. AI Consultation Summary

IPC-Redis를 통해 모든 AI에게 협의 요청을 보냈습니다.
주요 권장사항:
- **Lock mechanism** 필수 (동시성 제어)
- **Queue-based processing** (순차 처리)
- **Safe rollback** (백업 후 복원)
- **Integration section** 메뉴 배치

---

## Approval Required

이 계획을 승인하시면 구현을 시작합니다.
