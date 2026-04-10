---
description: NCO Workspace 초기화 (project)
---

# NCO Workspace 초기화

현재 디렉토리를 NCO workspace로 초기화합니다.

## 실행 과정

이 명령은 다음 작업을 수행합니다:

1. **NCO API 연결 확인** - localhost:6200 헬스체크
2. **워크스페이스 등록** - NCO Dashboard에 현재 프로젝트 등록
3. **로컬 설정 생성** - `.nco/config.json` 파일 생성
4. **디렉토리 구조 생성** - `.nco-workspace/` 디렉토리 구조 생성
5. **NCO 시스템 시작** - 필요시 NCO 서비스 자동 시작

## 실행

```bash
# NCO 글로벌 초기화 스크립트 실행
/mnt/d/NCO-Dashboard/scripts/nco-global-init.sh
```

## 결과

- `.nco/config.json` - 워크스페이스 설정 파일
- `.nco-workspace/` - 프로젝트별 NCO 디렉토리
- NCO Dashboard에 워크스페이스 등록 완료

## 설정 파일 예시

```json
{
  "workspace": {
    "id": "project-name",
    "name": "Project-Name",
    "path": "/mnt/d/Project-Name"
  },
  "nco": {
    "apiUrl": "http://localhost:6200",
    "wsUrl": "ws://localhost:6201"
  }
}
```

## 사용 가능한 NCO 명령어

초기화 후 다음 명령어를 사용할 수 있습니다:

- `/nco-status` - 시스템 상태 확인
- `/nco-task <provider> <prompt>` - AI에게 작업 요청
- `/nco-parallel` - 여러 AI에게 동시 요청
- `/nco-discussion` - AI간 토론 모드
- `/nco-consensus` - AI간 합의 모드
