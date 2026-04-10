# NCO Dashboard Phase 4: 실시간 토론 페이지

## 개요

실시간 AI 토론 기능을 위한 페이지 및 컴포넌트가 구현되었습니다.

## 생성된 파일

### 1. 페이지 (Pages)

#### `src/pages/DiscussionLobby.tsx`
- **경로**: `/discussion-lobby`
- **기능**: 토론 생성 및 설정
- **주요 기능**:
  - 토론 주제 입력
  - AI 참가자 선택 (2개 이상 필수)
  - 고급 설정 (라운드 수, 시간 제한, 토큰 예산)
  - 토론 모드 선택 (Structured / Freeform)
  - Chat Supervisor 활성화 옵션
  - 최근 토론 목록 (localStorage 저장)

#### `src/pages/RealtimeDiscussionPage.tsx`
- **경로**: `/discussion?sessionId=...`
- **기능**: 실시간 토론 진행 페이지
- **레이아웃**:
  - **Desktop**: 3열 레이아웃 (참가자 | 채팅 | 분석)
  - **Mobile**: 탭 전환 방식
- **주요 기능**:
  - 실시간 메시지 표시
  - AI 참가자 상태 모니터링
  - 토론 제어 (일시정지, 재개, 중지)
  - 실시간 분석 패널

### 2. 컴포넌트 (Components)

#### `src/components/discussion/ParticipantList.tsx`
- AI 참가자 목록 표시
- 각 AI의 상태 (speaking, thinking, listening, etc.)
- 통계 (turns, messages, tokens)

#### `src/components/discussion/DiscussionHeader.tsx`
- 토론 세션 정보
- 토론 상태 배지
- 제어 버튼 (일시정지, 재개, 중지)
- 경과 시간 및 라운드 정보

#### `src/components/discussion/MessageList.tsx`
- 토론 메시지 표시
- AI 아바타 및 타임스탬프
- 메타데이터 표시 (intervention, sentiment)
- 자동 스크롤

#### `src/components/discussion/UserInput.tsx`
- 사용자 메시지 입력
- 자동 크기 조절 textarea
- Enter to send, Shift+Enter for new line

#### `src/components/discussion/AnalysisPanel.tsx`
- 실시간 감정 분석 (Sentiment Analysis)
- 토픽 트래킹 (Topic Tracking)
- 수렴도 점수 (Convergence Score)
- 메트릭 표시 (메시지 수, 턴 수, 라운드 수, 평균 응답 시간)

### 3. 훅 (Hooks)

#### `src/hooks/useRealtimeDiscussion.ts`
- WebSocket 기반 실시간 토론 관리
- 자동 재연결 (exponential backoff)
- 메시지 스트리밍
- 세션 상태 관리
- 실시간 메트릭 업데이트

### 4. 타입 (Types)

#### `src/types/realtime-discussion.ts`
- `DiscussionSession`: 토론 세션 정보
- `Participant`: AI 참가자 정보
- `DiscussionMessage`: 토론 메시지
- `StreamingMessage`: 스트리밍 메시지
- `SentimentData`: 감정 분석 데이터
- `TopicData`: 토픽 트래킹 데이터
- `SessionMetrics`: 세션 메트릭
- WebSocket 이벤트 타입들

### 5. 라우팅 업데이트

#### `src/App.tsx`
```typescript
// Lazy loaded pages
const RealtimeDiscussionPage = lazy(() => import('./pages/RealtimeDiscussionPage'));
const DiscussionLobby = lazy(() => import('./pages/DiscussionLobby'));

// Routes
case 'discussion-lobby':
  return <DiscussionLobby />;
case 'discussion':
  return <RealtimeDiscussionPage />;
```

#### `src/types/app.ts`
```typescript
export type IntegrationPage =
  | 'mcp' | 'checkpoints' | 'settings'
  | 'n8n' | 'workflow-editor' | 'web-downloader'
  | 'bolt-diy' | 'computer-use' | 'benchmark'
  | 'discussion-lobby' | 'discussion';
```

## 사용 방법

### 1. 토론 시작하기

1. `/discussion-lobby` 페이지 접속
2. 토론 주제 입력
3. 참가할 AI 선택 (최소 2개)
4. 필요시 고급 설정 조정
5. "Start Discussion" 버튼 클릭

### 2. 토론 진행

- **Desktop**: 3개 패널 동시 표시
  - 왼쪽: 참가자 목록
  - 중앙: 채팅 메시지
  - 오른쪽: 실시간 분석

- **Mobile**: 탭 전환
  - Participants 탭
  - Chat 탭
  - Analysis 탭

### 3. 토론 제어

- **Pause**: 토론 일시정지
- **Resume**: 토론 재개
- **Stop**: 토론 종료

## 기술 스택

- **React 19**: UI 프레임워크
- **TypeScript 5.9**: 타입 안정성
- **Tailwind CSS 3.4**: 스타일링
- **WebSocket**: 실시간 통신
- **localStorage**: 최근 토론 저장

## 특징

### 반응형 디자인
- Desktop: 3열 레이아웃
- Tablet/Mobile: 탭 기반 네비게이션

### 실시간 업데이트
- WebSocket 기반 메시지 스트리밍
- 자동 재연결
- 실시간 감정 분석
- 실시간 토픽 트래킹

### 사용자 경험
- 직관적인 UI
- 반응형 디자인
- 자동 스크롤
- 상태 표시
- 에러 핸들링

## 향후 개선 사항

1. **WebSocket 서버 구현**: 현재는 클라이언트 측만 구현됨
2. **실시간 분석 로직**: 감정 분석 및 토픽 트래킹 알고리즘 고도화
3. **녹화 기능**: 토론 내용 저장 및 재생
4. **내보내기**: 토론 결과를 Markdown, PDF 등으로 내보내기
5. **템플릿**: 토론 주제 템플릿 제공

## 테스트

타입 체크 통과:
```bash
npx tsc --noEmit
```

## 파일 위치 요약

```
src/
├── pages/
│   ├── DiscussionLobby.tsx           # 토론 로비
│   └── RealtimeDiscussionPage.tsx    # 실시간 토론 페이지
├── components/
│   └── discussion/
│       ├── ParticipantList.tsx       # 참가자 목록
│       ├── DiscussionHeader.tsx      # 토론 헤더
│       ├── MessageList.tsx           # 메시지 목록
│       ├── UserInput.tsx             # 사용자 입력
│       ├── AnalysisPanel.tsx         # 분석 패널
│       └── index.ts                  # 컴포넌트 export
├── hooks/
│   └── useRealtimeDiscussion.ts      # 실시간 토론 훅
└── types/
    └── realtime-discussion.ts        # 타입 정의
```

## 접근 URL

- **토론 로비**: http://localhost:6260/discussion-lobby
- **토론 페이지**: http://localhost:6260/discussion?sessionId={sessionId}
