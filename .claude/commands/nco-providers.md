---
description: 사용 가능한 NCO AI 프로바이더 목록
---

# NCO AI Providers


## 사용 예시

```bash
# 그냥 실행 - 사용 가능한 AI 프로바이더 목록을 표시합니다
/nco-providers
```

> **옵션 없음** - 9개 AI 프로바이더의 상태, 점수, 역할을 한눈에 확인합니다.

| Provider | Role | Description |
|----------|------|-------------|
| claude-code | ★ Commander | Claude Code (주력, 복잡한 작업) |
| opencode | 📐 Architect | OpenCode (75+ LLM, 설계) |
| gemini | 🎨 Designer | Google Gemini 3 Pro (UI/UX 디자인) |
| gemini-api | 📊 Analyst | Gemini API (데이터 분석) |
| codex | ⚙ Engineer | OpenAI Codex (코드 생성) |
| aider | ⚙ Engineer | Aider (코드 편집, 리팩토링) |
| copilot | 🔍 Researcher | GitHub Copilot (패턴 인식, 검색) |
| cursor-agent | 📝 Reviewer | Cursor AI (코드 리뷰) |
| ollama | ✅ Validator | Ollama (로컬 검증) |

Check queue status: `curl -s http://localhost:6200/api/queues`
