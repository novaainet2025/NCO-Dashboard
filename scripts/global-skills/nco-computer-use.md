---
description: Windows PC 제어 - 화면 캡처 및 UI 자동화 (project) (user)
---

# NCO Computer Use

AI를 사용하여 Windows PC를 직접 제어합니다.

## 기능

- **화면 캡처**: 현재 화면 상태 캡처
- **UI 분석**: 클릭 가능한 요소 감지
- **마우스 제어**: 클릭, 드래그, 스크롤
- **키보드 제어**: 텍스트 입력, 핫키
- **안전 기능**: Kill Switch, Rate Limiter

## 사용법

```bash
# 스크린샷 캡처
curl http://localhost:6280/screenshot

# UI 분석
curl http://localhost:6280/ui/analyze

# 액션 실행
curl -X POST http://localhost:6280/action \
  -H "Content-Type: application/json" \
  -d '{"action": "click", "x": 100, "y": 200}'

# AI 에이전트 실행 (자연어 명령)
curl -X POST http://localhost:6280/agent/execute \
  -H "Content-Type: application/json" \
  -d '{"command": "크롬 열고 구글 검색", "scope": "extended"}'
```

## 지원 액션

| 액션 | 설명 | 파라미터 |
|------|------|----------|
| `click` | 마우스 클릭 | x, y, button |
| `double_click` | 더블 클릭 | x, y |
| `right_click` | 우클릭 | x, y |
| `type` | 텍스트 입력 | text |
| `press` | 키 입력 | keys |
| `hotkey` | 핫키 조합 | keys |
| `scroll` | 스크롤 | x, y, amount |
| `drag` | 드래그 | x, y, end_x, end_y |

## 안전 기능

### Kill Switch
- **단축키**: `Ctrl + Alt + Shift + Escape`
- **API**: `POST /safety/kill`

### Rate Limiter
- **제한**: 초당 5개 액션
- **버스트**: 최대 10개

## 서비스 시작

```bash
cd /mnt/d/Computer-Use
./scripts/start.sh
```

## API 엔드포인트

### 핵심 API
| 엔드포인트 | 메서드 | 설명 |
|-----------|--------|------|
| `/health` | GET | 상태 확인 |
| `/screenshot` | GET | 화면 캡처 |
| `/action` | POST | 액션 실행 |
| `/action/batch` | POST | **배치 액션** (여러 액션 연속 실행) |
| `/ui/analyze` | GET | UI 분석 |
| `/safety/kill` | POST | 긴급 정지 |
| `/safety/resume` | POST | 재개 |

### AI 에이전트 API
| 엔드포인트 | 메서드 | 설명 |
|-----------|--------|------|
| `/agent/execute` | POST | 자연어 명령 실행 |
| `/agent/chat` | POST | AI 채팅 (화면 분석 포함) |
| `/agent/status` | GET | 에이전트 상태 |
| `/agent/stop` | POST | 실행 중지 |
| `/agent/target-chrome` | POST | Chrome 자동 타겟팅 |

### 슈퍼 제어 API (신규)
| 엔드포인트 | 메서드 | 설명 |
|-----------|--------|------|
| `/super/diagnose` | GET | **전체 시스템 진단** |
| `/nco/diagnose` | GET | NCO AI Provider 진단 |
| `/nco/reset-websocket` | POST | WebSocket 연결 리셋 |

## 예시

### Chrome 열고 검색하기

```json
// 1. 시작 메뉴 클릭
{"action": "click", "x": 25, "y": 1060}

// 2. "chrome" 입력
{"action": "type", "text": "chrome"}

// 3. Enter 키
{"action": "press", "keys": ["enter"]}

// 4. 주소창 클릭 (화면 분석 후)
{"action": "click", "x": 500, "y": 50}

// 5. URL 입력
{"action": "type", "text": "https://google.com"}

// 6. Enter
{"action": "press", "keys": ["enter"]}
```
