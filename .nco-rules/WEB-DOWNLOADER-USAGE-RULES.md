# Web Downloader Usage Rules

> **Version:** 2.0.0
> **Last Updated:** 2025-12-26
> **Priority:** P1

---

## 1. Download Rules

### 1.1 Before Download
- NCO 시스템이 실행 중인지 확인 (`curl http://localhost:6200/health`)
- 대상 사이트가 접근 가능한지 확인
- 충분한 디스크 공간 확인 (최소 1GB 권장)

### 1.2 Download Options
```typescript
interface DownloadOptions {
  maxDepth: number;        // 기본: 3, 권장: 2-5
  maxConcurrency: number;  // 기본: 50, 권장: 30-50
  maxPages: number;        // 기본: 100, 권장: 50-200
  crawlSubpages: boolean;  // 기본: true
  enableVisualComparison: boolean; // 기본: true
}
```

### 1.3 Site-Specific Settings
| Site Type | maxDepth | maxConcurrency | Notes |
|-----------|----------|----------------|-------|
| Framer | 2 | 30 | 동적 콘텐츠 주의 |
| Webflow | 3 | 50 | 표준 설정 |
| WordPress | 4 | 40 | 플러그인 리소스 주의 |
| SPA | 2 | 30 | JavaScript 렌더링 대기 |

---

## 2. Verification Rules

### 2.1 3-Layer Verification Required
모든 다운로드 후 3계층 검증 필수:

```bash
# Quick compare first
POST /api/downloader/quick-compare

# If score < 95%, run full compare
POST /api/downloader/animation-compare
```

### 2.2 Threshold Standards
| Mode | Threshold | Use Case |
|------|-----------|----------|
| strict | 0.5% | 프로덕션 배포 전 |
| lenient | 1% | 일반 검증 |
| structural | 2% | 구조적 변경 확인 |
| relaxed | 15% | Framer/동적 사이트 |

### 2.3 Verification Checklist
- [ ] 모든 이미지 로드 확인
- [ ] 폰트 렌더링 확인
- [ ] 애니메이션 동작 확인
- [ ] 반응형 레이아웃 확인
- [ ] 링크 동작 확인

---

## 3. Migration Rules

### 3.1 Next.js Migration
```bash
# 마이그레이션 전 검증 통과 필수
1. Visual comparison score >= 95%
2. 모든 리소스 다운로드 완료
3. 링크 변환 완료
```

### 3.2 Component Extraction
```bash
# 컴포넌트 추출 순서
1. 버튼, 네비게이션 (기본 요소)
2. 히어로, 카드, 푸터 (섹션)
3. 폼, 모달, 캐러셀 (인터랙티브)
```

---

## 4. AI Modification Rules

### 4.1 Allowed Modifications
- 뱃지/워터마크 삭제
- 로고/이미지 변경
- 텍스트 내용 변경
- 색상 테마 변경
- 레이아웃 조정

### 4.2 Scope Options
| Scope | Description |
|-------|-------------|
| current-page | 현재 페이지만 |
| all-pages | 모든 페이지 |
| matching-elements | 매칭되는 요소만 |

### 4.3 Backup Required
모든 AI 수정 전 자동 백업 생성

---

## 5. Collaboration Rules

### 5.1 Complex Tasks
다음 작업은 AI 협업 모드 필수:
- 14개 이상 사이트 동시 다운로드
- 대규모 컴포넌트 추출
- CI/CD 파이프라인 설계
- 강화학습 시스템 구현

### 5.2 Collaboration Modes
```bash
# 설계 토론
/nco-discussion "컴포넌트 자동 분류 알고리즘 설계"

# 합의 도출
/nco-consensus "CI/CD 파이프라인 아키텍처"

# 병렬 작업
/nco-parallel "14개 사이트 다운로드"
```

---

## 6. Storage Rules

### 6.1 File Locations
| Type | Location |
|------|----------|
| Downloads | `/downloads/dl-{timestamp}-{id}/` |
| Tasks | `/.nco-workspace/web-downloader-tasks.json` |
| Components | `/.nco-workspace/components/registry.json` |
| Next.js | `/nextjs-projects/` |

### 6.2 Cleanup
```bash
# 7일 이상 된 다운로드 정리
npm run cleanup:downloads

# 실패한 작업 정리
npm run cleanup:failed-tasks
```

---

## 7. Error Handling

### 7.1 Common Errors
| Error | Cause | Solution |
|-------|-------|----------|
| TIMEOUT | 사이트 응답 지연 | timeout 증가 |
| RESOURCE_NOT_FOUND | CDN 리소스 없음 | CDN fallback 사용 |
| RATE_LIMIT | 요청 제한 | maxConcurrency 감소 |
| MEMORY_LIMIT | 메모리 초과 | maxPages 감소 |

### 7.2 Auto-Fix System
자동 오류 수정 시스템 활성화:
```typescript
options: {
  enableAutoFix: true,
  maxRetries: 3
}
```

---

## 8. Testing Rules

### 8.1 E2E Tests
```bash
# 전체 테스트
npm run test:e2e -- --grep "web-downloader"

# 특정 테스트
npx playwright test tests/e2e/web-downloader-*.spec.ts
```

### 8.2 Test Sites
14개 공식 테스트 사이트 사용:
- 7개 Webflow 사이트
- 7개 Framer 사이트

---

## 9. Monitoring

### 9.1 Dashboard
- 대시보드: http://localhost:6260/downloads
- 상태 모니터링: `/api/web-downloader/tasks`
- WebSocket: `ws://localhost:6260/ws/web-downloader`

### 9.2 Logs
```bash
# NCO 로그
/nco-logs --filter=web-downloader

# PM2 로그
pm2 logs nco-backend
```

---

## 10. Best Practices

1. **항상 검증**: 다운로드 후 반드시 3계층 검증 실행
2. **백업 유지**: AI 수정 전 자동 백업 확인
3. **점진적 마이그레이션**: 한 번에 모든 사이트 마이그레이션 금지
4. **협업 우선**: 복잡한 작업은 AI 협업 모드 사용
5. **문서화**: 모든 작업 Task Master에 기록
