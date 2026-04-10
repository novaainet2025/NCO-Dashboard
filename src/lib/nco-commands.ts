export interface NCOCommand {
  id: string;
  name: string; // The command text, e.g., "nco-init"
  description: string;
  placeholder?: string; // Optional placeholder for arguments
}

export const NCO_COMMANDS: NCOCommand[] = [
  { id: 'nco-init', name: 'nco-init', description: '프로젝트 초기화' },
  { id: 'nco-start', name: 'nco-start', description: 'NCO 시작' },
  { id: 'nco-stop', name: 'nco-stop', description: 'NCO 중지' },
  { id: 'nco-status', name: 'nco-status', description: '상태 확인' },
  { id: 'nco-task', name: 'nco-task', description: '태스크 제출', placeholder: '<provider> <prompt>' },
  { id: 'nco-broadcast', name: 'nco-broadcast', description: '모든 AI에게 동시 전송', placeholder: '<prompt>' },
  { id: 'nco-parallel', name: 'nco-parallel', description: '여러 AI에게 병렬 실행', placeholder: '<provider1> <provider2> <prompt>' },
  { id: 'nco-discussion', name: 'nco-discussion', description: 'AI들 간 토론', placeholder: '<topic>' },
  { id: 'nco-consensus', name: 'nco-consensus', description: 'AI들이 합의', placeholder: '<topic>' },
  { id: 'nco-providers', name: 'nco-providers', description: '사용 가능한 AI 목록' },
  { id: 'nco-daemons', name: 'nco-daemons', description: 'AI 데몬 관리 (list, start, stop, restart)', placeholder: '[command]' },
  { id: 'nco-workspace', name: 'nco-workspace', description: '워크스페이스 관리 (list, add, remove)', placeholder: '[command]' },
  { id: 'nco-skills', name: 'nco-skills', description: '스킬 설치 및 관리' },
  { id: 'nco-logs', name: 'nco-logs', description: '로그 보기', placeholder: '[command]' },
  { id: 'nco-help', name: 'nco-help', description: '모든 NCO 명령어 참고', placeholder: '[command]' },
];
