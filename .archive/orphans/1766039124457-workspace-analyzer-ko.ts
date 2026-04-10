/**
 * Korean localization for Workspace Analyzer
 * 워크스페이스 분석기 한글 지역화
 */

export const WORKSPACE_ANALYZER_KO = {
  // 헤더 및 기본 텍스트
  title: '워크스페이스 분석기',
  searchPlaceholder: '파일, 클래스, 함수 검색...',
  reanalyze: '다시 분석',
  analyzing: '분석 중...',
  aiDiagnosis: 'AI 진단',
  resetPositions: '위치 초기화',

  // 뷰 모드
  viewModes: {
    topology: '시스템 토폴로지',
    dependency: '의존성 다이어그램',
    uml: 'UML 클래스 다이어그램',
    flow: '데이터 흐름도'
  },

  // 이슈 타입
  issues: {
    orphans: '고아 파일',
    duplicates: '중복 코드',
    bottlenecks: '병목 지점',
    mockData: 'Mock 데이터',
    conflicts: '충돌 위험'
  },

  // 노드 상세정보 섹션
  nodeDetails: {
    fileInfo: '파일 기본 정보',
    codeStructure: '코드 구조',
    qualityMetrics: '품질 지표',
    aiAnalysis: 'AI 분석 결과',

    // 파일 기본 정보
    filePath: '파일 경로',
    fileSize: '파일 크기',
    linesOfCode: '코드 라인 수',
    modifiedDate: '수정 날짜',
    createdDate: '생성 날짜',
    author: '작성자',

    // 코드 구조
    functions: '함수 목록',
    classes: '클래스',
    interfaces: '인터페이스',
    imports: '가져오기',
    exports: '내보내기',
    methods: '메서드',
    properties: '속성',

    // 품질 지표
    complexity: '복잡도',
    cyclomaticComplexity: '순환 복잡도',
    cognitiveComplexity: '인지 복잡도',
    duplication: '중복률',
    testCoverage: '테스트 커버리지',
    issueCount: '이슈 개수',
    critical: '치명적',
    warning: '경고',
    info: '정보',

    // AI 분석
    summary: '요약',
    suggestions: '개선 제안',
    confidence: '신뢰도',
    autoFix: '자동 수정',
  },

  // 엣지 타입 설명
  edgeTypes: {
    inheritance: '상속 관계',
    composition: '구성 관계',
    aggregation: '집합 관계',
    dependency: '의존 관계',
    import: '가져오기 관계',
    uses: '사용',
    calls: '호출',
  },

  // AI 진단 기능 설명
  aiDiagnosisInfo: {
    title: 'AI 진단',
    description: '6개 AI(Gemini, Claude, Codex, Copilot, Ollama, Cursor)가 코드를 병렬로 분석하여 문제점을 발견하고 자동 수정을 제안합니다.',
    features: {
      orphanDetection: '고아 파일 탐지: 사용되지 않는 파일을 식별합니다',
      duplicateDetection: '중복 코드 탐지: 유사한 코드 패턴을 찾습니다',
      bottleneckDetection: '병목 지점 탐지: 과도한 의존성을 가진 파일을 발견합니다',
      conflictDetection: '충돌 위험 탐지: 전역 상태를 변경하는 코드를 추적합니다',
      mockDataDetection: 'Mock 데이터 탐지: 하드코딩된 테스트 데이터를 찾습니다',
      autoRepair: '자동 수정: 높은 신뢰도(90%+)의 문제를 자동으로 수정합니다'
    }
  },

  // 패널 관련
  panels: {
    issuesSummary: '이슈 요약',
    nodeInfo: '노드 정보',
    edgeInfo: '엣지 정보',
    metrics: '메트릭',
  },

  // 버튼 및 액션
  actions: {
    analyze: '분석',
    reanalyze: '다시 분석',
    export: '내보내기',
    import: '가져오기',
    copy: '복사',
    close: '닫기',
    reset: '초기화',
    apply: '적용',
    cancel: '취소',
    confirm: '확인',
  },

  // 알림 메시지
  notifications: {
    positionsReset: '모든 노드가 원래 위치로 복원되었습니다',
    analysisComplete: '분석이 완료되었습니다',
    pathCopied: '경로가 클립보드에 복사되었습니다',
    autoRepairApplied: '자동 수정이 적용되었습니다',
    fileNotFound: '파일을 찾을 수 없습니다',
    analysisError: '분석 중 오류가 발생했습니다',
    pleaseWait: '잠시만 기다려주세요...',
    noResults: '검색 결과가 없습니다',
    selectNode: '노드를 선택하여 상세정보를 봅니다',
  },

  // 상태 메시지
  status: {
    pending: '대기 중',
    analyzing: '분석 중',
    completed: '완료',
    failed: '실패',
    offline: '오프라인',
    idle: '대기',
    working: '작동 중',
    error: '오류',
  },

  // 메트릭 바
  metricsBar: {
    workspace: '워크스페이스',
    health: '건강도',
    orphans: '고아',
    duplicates: '중복',
    bottlenecks: '병목',
    mockData: 'Mock',
    files: '파일',
    complexity: '복잡도',
    coverage: '커버리지',
  },

  // 100-Agent 분석
  parallelAnalysis: {
    title: '병렬 분석',
    startAnalysis: '분석 시작',
    overall: '전체',
    agents: '에이전트',
    completed: '완료',
    pending: '대기',
    analyzing: '분석 중',
    failed: '실패',
    filesAnalyzed: '분석된 파일',
    estimatedTime: '예상 시간',
    progress: '진행률',
  },

  // 필터 및 검색
  filters: {
    search: '검색',
    filter: '필터',
    type: '유형',
    status: '상태',
    all: '전체',
    custom: '사용자 정의',
  },

  // 데이터 양식
  formatting: {
    bytes: '바이트',
    kb: 'KB',
    mb: 'MB',
    gb: 'GB',
    lines: '라인',
    percentage: '%',
  },

  // 에러 메시지
  errors: {
    networkError: '네트워크 오류입니다. 연결을 확인하세요.',
    analysisError: '분석 중 오류가 발생했습니다. 나중에 다시 시도하세요.',
    fileAccessError: '파일에 접근할 수 없습니다.',
    permissionDenied: '권한이 없습니다.',
    notFound: '찾을 수 없습니다.',
    timeoutError: '시간 초과. 더 작은 프로젝트를 시도하세요.',
  },

  // 도움말
  help: {
    searchTip: '파일명, 클래스명, 함수명으로 검색할 수 있습니다.',
    dragTip: '노드를 드래그하여 위치를 조정할 수 있습니다.',
    zoomTip: '마우스 휠로 확대/축소할 수 있습니다.',
    resetTip: '"위치 초기화" 버튼으로 모든 노드를 원래 위치로 되돌릴 수 있습니다.',
    clickTip: '노드를 클릭하여 상세정보를 봅니다.',
  },

  // 복잡도 수준
  complexityLevels: {
    low: '낮음',
    medium: '보통',
    high: '높음',
    veryHigh: '매우 높음',
  },

  // 신뢰도 수준
  confidenceLevels: {
    low: '낮음',
    medium: '중간',
    high: '높음',
    veryHigh: '매우 높음',
  },
};

// 타입 정의
export type WorkspaceAnalyzerTranslations = typeof WORKSPACE_ANALYZER_KO;
