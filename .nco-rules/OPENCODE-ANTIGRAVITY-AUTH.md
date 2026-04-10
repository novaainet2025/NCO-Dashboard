# OpenCode Antigravity Auth 설정 가이드

**Last Updated:** 2026-01-10

## 개요

OpenCode + Antigravity 플러그인을 통해 Google OAuth로 인증하여 Claude/Gemini 모델을 무료 쿼터로 사용할 수 있습니다.

## 파일 위치

### Windows
| 파일 | 경로 | 설명 |
|------|------|------|
| 설정 | `%USERPROFILE%\.config\opencode\opencode.json` | 플러그인 및 모델 설정 |
| 패키지 | `%USERPROFILE%\.config\opencode\package.json` | npm 의존성 |
| **계정 마스터** | `%APPDATA%\opencode\antigravity-accounts.json` | **13개 Google 계정 (중요!)** |
| 활성 캐시 | `%USERPROFILE%\.local\share\opencode\auth.json` | 현재 활성 계정 캐시 |

### WSL/Linux
| 파일 | 경로 | 설명 |
|------|------|------|
| 설정 | `~/.config/opencode/opencode.json` | 플러그인 및 모델 설정 |
| 패키지 | `~/.config/opencode/package.json` | npm 의존성 |
| **계정 마스터** | `~/.local/share/opencode/antigravity-accounts.json` | Google 계정 목록 |
| 활성 캐시 | `~/.local/share/opencode/auth.json` | 현재 활성 계정 캐시 |

## 등록된 Google 계정 (13개)

| # | 이메일 | Project ID | 비고 |
|---|--------|------------|------|
| 1 | nova2025.07.01@gmail.com | inner-algebra-m9st9 | 활성 |
| 2 | nova.2025.0702@gmail.com | - | |
| 3 | nova2025.0703@gmail.com | - | |
| 4 | nova2025.0704@gmail.com | - | |
| 5 | nova2025.0705@gmail.com | - | |
| 6 | nova2025.0706@gmail.com | - | |
| 7 | nova2025.0707@gmail.com | - | |
| 8 | nova2025.0708@gmail.com | - | **자격 없음 (삭제 대상)** |
| 9 | nova2025.0709@gmail.com | - | |
| 10 | nova2025.0711@gmail.com | - | |
| 11 | nova2025.0712@gmail.com | - | |
| 12 | nova2025.0713@gmail.com | - | |
| 13 | lovecat0501.3@gmail.com | - | |

## 사용 가능한 모델

### Antigravity 모델 (Google 쿼터 사용)
```
google/antigravity-claude-sonnet-4-5-thinking  # Claude Sonnet 4.5 + Thinking
google/antigravity-gemini-3-pro                # Gemini 3 Pro
```

### 일반 Gemini 모델
```
google/gemini-2.5-flash
google/gemini-2.5-pro
google/gemini-2.0-flash
```

## 설정 파일 내용

### opencode.json
```json
{
  "$schema": "https://opencode.ai/config.json",
  "plugin": ["./node_modules/opencode-antigravity-auth"],
  "provider": {
    "google": {
      "models": {
        "antigravity-claude-sonnet-4-5-thinking": {
          "name": "Claude Sonnet 4.5 Thinking",
          "limit": { "context": 200000, "output": 64000 },
          "modalities": { "input": ["text", "image", "pdf"], "output": ["text"] }
        },
        "antigravity-gemini-3-pro": {
          "name": "Gemini 3 Pro",
          "limit": { "context": 1048576, "output": 65536 },
          "modalities": { "input": ["text", "image", "pdf", "audio", "video"], "output": ["text"] }
        }
      }
    }
  }
}
```

### package.json
```json
{
  "dependencies": {
    "@opencode-ai/plugin": "1.1.8",
    "opencode-antigravity-auth": "^1.2.9-beta.1"
  }
}
```

## 계정 로테이션

Antigravity 플러그인은 자동으로 계정을 로테이션합니다:
- Rate limit 발생 시 다음 계정으로 자동 전환
- `activeIndex` 및 `activeIndexByFamily`로 Claude/Gemini별 활성 계정 관리
- `rateLimitResetTimes`로 계정별 쿨다운 추적

## 설치 명령어

### Windows (PowerShell)
```powershell
# opencode 설치
npm i -g opencode-ai opencode-windows-x64

# Windows 바이너리 복사 (필수!)
Copy-Item "$env:USERPROFILE\.local\node_modules\opencode-windows-x64\bin\opencode.exe" `
  "$env:USERPROFILE\.local\node_modules\opencode-ai\node_modules\opencode-windows-x64\bin\" -Force

# 플러그인 설치
cd ~/.config/opencode && npm install
```

### WSL/Linux
```bash
# opencode 설치
sudo npm i -g opencode-ai

# 플러그인 설치
cd ~/.config/opencode && npm install
```

## 계정 관리

### 계정 추가
```bash
opencode auth login
# Google 선택 → 브라우저 OAuth
```

### 자격 없는 계정 삭제
`antigravity-accounts.json`에서 해당 계정 항목을 직접 삭제

## 문제 해결

### "Your account is not eligible for Gemini Code Assist"
- 해당 Google 계정이 Gemini Code Assist 자격이 없음
- 다른 계정으로 자동 로테이션됨
- 자격 없는 계정은 `antigravity-accounts.json`에서 제거 권장

### Windows에서 "opencode-windows-x64" 오류
```powershell
# 바이너리 수동 복사
Copy-Item "$env:USERPROFILE\.local\node_modules\opencode-windows-x64" `
  "$env:USERPROFILE\.local\node_modules\opencode-ai\node_modules\" -Recurse -Force
```

## 참고 링크

- GitHub: https://github.com/NoeFabris/opencode-antigravity-auth
- npm: https://www.npmjs.com/package/opencode-antigravity-auth
