# UI Assets Skill Library

NCO에서 자동으로 관리하는 UI 자산 라이브러리입니다. 웹 다운로더에서 추출된 컴포넌트, 스타일, 애니메이션, 패턴 등을 AI가 인식하고 활용할 수 있도록 합니다.

## Overview

**Version**: 1.0.0
**Category**: ui-assets
**Auto-Updated**: Yes
**Last Sync**: (자동 업데이트)

## Categories

### Components (컴포넌트)
UI 컴포넌트: hero, navigation, footer, card, list, gallery 등
- 재사용 가능한 HTML/CSS/React 코드
- 접근성 정보 포함
- 반응형 변형 지원

### Styles (스타일)
디자인 시스템 요소: color-palette, typography, spacing, shadow, gradient
- 색상 팔레트
- 타이포그래피 스케일
- 간격 시스템
- 그림자/테두리 스타일

### Animations (애니메이션)
CSS/JS 애니메이션: transition, keyframes, hover-effect, scroll-animation
- 트랜지션 효과
- 키프레임 애니메이션
- 인터랙션 패턴

### Layouts (레이아웃)
레이아웃 패턴: flexbox, grid, container, section
- Flexbox 패턴
- Grid 시스템
- 반응형 레이아웃

### Patterns (패턴)
UI 패턴: form, button, modal, dropdown, tooltip
- 폼 컴포넌트
- 모달/드롭다운
- 입력 요소

### Utilities (유틸리티)
유틸리티 함수 및 헬퍼

## Usage

### AI Context Injection
AI가 UI 작업을 할 때 자동으로 관련 자산이 컨텍스트에 주입됩니다.

```typescript
import { getContextInjector } from '@/lib/web-downloader/context-injector';

const injector = getContextInjector();
const context = await injector.injectRelevantAssets({
  prompt: "hero section with gradient background",
  keywords: ['hero', 'gradient'],
});
```

### Manual Search
```typescript
import { getUnifiedSystem } from '@/lib/web-downloader/unified-system';

const system = getUnifiedSystem();
const assets = system.search({
  categories: ['hero', 'navigation'],
  minQuality: 70,
});
```

### Register New Asset as Skill
```typescript
import { getNCOSkillBridge } from '@/lib/web-downloader/nco-skill-bridge';

const bridge = getNCOSkillBridge();
const skillId = await bridge.registerAsSkill(extractedAsset);
```

## Triggers

자동 트리거 조건:

| Trigger | Condition | Action |
|---------|-----------|--------|
| `download_complete` | 다운로드 완료 | 자산 추출 및 등록 |
| `asset_registered` | 품질 >= 70 | NCO 스킬로 등록 |
| `scheduled` | 1시간마다 | NCO 동기화 |
| `duplicate_detected` | 중복 감지 | 중복 제거 |

## Quality Thresholds

| 항목 | 최소값 | 설명 |
|------|--------|------|
| Quality Score | 60 | 자산 등록 최소 품질 |
| Confidence | 0.6 | 추출 신뢰도 |
| Skill Registration | 70 | 스킬 등록 품질 |

## File Structure

```
.nco-workspace/skills/ui-assets/
├── SKILL.md                    # 이 파일
├── components/                 # 컴포넌트 스킬
│   ├── hero-*.skill.md
│   ├── card-*.skill.md
│   └── ...
├── styles/                     # 스타일 스킬
│   ├── colors-*.skill.md
│   ├── typography-*.skill.md
│   └── ...
├── animations/                 # 애니메이션 스킬
│   ├── transition-*.skill.md
│   └── ...
└── registry.json               # 등록된 스킬 인덱스
```

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/skills/register` | POST | 새 스킬 등록 |
| `/api/skills/search` | GET | 스킬 검색 |
| `/api/skills/sync` | POST | NCO 동기화 |

## Integration

### Web Downloader Integration
웹 다운로더에서 사이트를 다운로드하면 자동으로:
1. HTML/CSS/JS 분석
2. 자산 추출 (컴포넌트, 스타일, 애니메이션)
3. 품질 점수 계산
4. 통합 레지스트리에 등록
5. 조건 충족 시 NCO 스킬로 등록

### AI Chat Integration
AI 채팅에서 UI 관련 작업 시:
1. 프롬프트 분석
2. 관련 자산 검색
3. 컨텍스트 자동 주입
4. 예제 코드 제공

## Maintenance

### Auto-Update Rules
- 다운로드 완료 시 자동 추출
- 품질 높은 자산 자동 스킬 등록
- 1시간마다 NCO 동기화
- 중복 자산 자동 정리

### Manual Commands
```bash
# 수동 동기화
/nco-skills sync ui-assets

# 자산 목록 조회
/nco-skills list --category ui-assets

# 품질 재계산
/nco-skills recalculate ui-assets
```

## Notes

- 모든 자산은 IndexedDB에 저장됩니다
- 미리보기/썸네일은 클라이언트 또는 서버에서 생성됩니다
- 품질 점수는 접근성, 성능, 재사용성을 기반으로 계산됩니다
