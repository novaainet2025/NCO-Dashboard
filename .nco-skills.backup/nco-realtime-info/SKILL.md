---
name: NCO Realtime Information Rules
description: Rules and guidelines for handling queries that require latest/realtime information
version: 1.0.0
category: nco-core
author: NCO Team
tags: [nco, realtime, latest, rules, guidelines]
---

# NCO 실시간 정보 처리 규칙

## 개요

이 스킬은 최신/실시간 정보가 필요한 질의를 처리하는 규칙을 정의합니다.

## 최신 정보가 필요한 질의 유형

### 1. 가격/시세 관련 (자동 트리거)
```
- 비트코인 가격 → bitcoin-price-checker 스킬 트리거
- 암호화폐 시세 → 관련 API 호출
- 환율 조회 → 웹 검색 추천
- 주가 조회 → 웹 검색 추천
```

### 2. 날씨/기상 정보 (웹 검색 추천)
```
- 오늘/내일 날씨
- 현재 기온
- 주간 예보
```

### 3. 뉴스/소식 (웹 검색 추천)
```
- 최신 뉴스
- 특정 주제 속보
- 업계 동향
```

### 4. 기술 문서/API (웹 검색 추천)
```
- 최신 버전 확인
- API 변경 사항
- 릴리스 노트
```

## 트리거 패턴

### 키워드 패턴
```javascript
const REALTIME_PATTERNS = {
  // 시간 관련
  timeKeywords: ['최신', 'latest', '현재', 'current', '지금', 'now', '오늘', 'today'],

  // 가격 관련
  priceKeywords: ['가격', 'price', '시세', 'rate', '환율'],

  // 뉴스 관련
  newsKeywords: ['뉴스', 'news', '소식', '속보'],

  // 날씨 관련
  weatherKeywords: ['날씨', 'weather', '기온', '예보'],

  // 주식/코인
  financeKeywords: ['주가', 'stock', '주식', '비트코인', 'btc', '코인'],
};
```

### 스킬 자동 트리거 매핑
```javascript
const SKILL_TRIGGERS = {
  'bitcoin-price-checker': ['비트코인', 'btc', 'bitcoin price', '코인 가격'],
  // 추가 스킬은 여기에 정의
};
```

## 응답 규칙

### 1. 최신 정보 표시
```
✅ 좋은 예:
"[2024-12-12 기준] 비트코인 현재 가격은 $42,000 입니다."

❌ 나쁜 예:
"비트코인 가격은 $30,000 입니다." (날짜 없음)
```

### 2. 정보 출처 명시
```
✅ 좋은 예:
"CoinGecko API에 따르면 현재 BTC 가격은..."
"최신 정보를 확인하려면 [공식 사이트]를 방문하세요."

❌ 나쁜 예:
단순히 가격만 제시 (출처 없음)
```

### 3. 불확실성 인정
```
✅ 좋은 예:
"제가 가진 정보는 2024년 1월까지입니다. 최신 정보는 웹 검색을 추천합니다."
"실시간 가격은 API 호출이 필요합니다."

❌ 나쁜 예:
오래된 정보를 최신인 것처럼 제시
```

## 구현 체크리스트

### 채팅 시스템
- [x] `detectRealtimeInfoNeed()` 함수로 질의 분석
- [x] 실시간 스킬 필요 여부 UI 표시
- [x] API 요청에 `requireLatestInfo` 플래그 포함
- [x] 스킬 자동 트리거 매핑

### 백엔드 (향후)
- [ ] 웹 검색 API 통합
- [ ] 스킬별 캐시 전략 (짧은 TTL)
- [ ] 실시간 데이터 소스 연동

## 사용 예시

### UI 동작
1. 사용자가 "비트코인 가격 알려줘" 입력
2. 입력창 위에 `스킬: bitcoin-price-checker` 배지 표시
3. 전송 시 스킬 자동 트리거
4. 응답에 날짜/출처 포함

### 슬래시 명령어
```bash
# 실시간 정보 직접 요청
/nco-task gemini "현재 비트코인 가격 조회" --require-latest

# 웹 검색 포함
/nco-task gemini "2024 React 베스트 프랙티스" --web-search
```

## 관련 파일

- `src/lib/nco-system-context.ts` - 실시간 정보 감지 함수
- `src/components/chat/UnifiedAgentChat.tsx` - UI 통합
- `.nco-skills/bitcoin-price-checker/SKILL.md` - 가격 조회 스킬

---
**Last Updated**: 2024-12-12
