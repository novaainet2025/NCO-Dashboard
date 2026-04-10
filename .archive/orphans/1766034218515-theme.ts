/**
 * NCO 중앙화 테마 시스템
 * 모든 UI 컴포넌트가 이 테마를 사용합니다.
 */

// 다크 테마 색상 팔레트
export const colors = {
  // 배경색
  background: {
    primary: 'bg-gray-900',      // 메인 배경
    secondary: 'bg-gray-800',    // 카드, 패널 배경
    tertiary: 'bg-gray-750',     // 호버 상태
    modal: 'bg-gray-800',        // 모달 배경
    input: 'bg-gray-800',        // 입력 필드 배경
  },

  // 텍스트 색상
  text: {
    primary: 'text-gray-100',    // 주요 텍스트
    secondary: 'text-gray-300',  // 부가 텍스트
    tertiary: 'text-gray-400',   // 보조 텍스트
    muted: 'text-gray-500',      // 흐린 텍스트
    placeholder: 'placeholder-gray-400',
  },

  // 테두리 색상
  border: {
    default: 'border-gray-700',
    focus: 'border-blue-500',
    hover: 'border-gray-600',
  },

  // 상태 색상
  status: {
    // Daemon status
    running: 'bg-green-500/20 text-green-400 border-green-500/50',
    stopped: 'bg-gray-500/20 text-gray-400 border-gray-500/50',
    error: 'bg-red-500/20 text-red-400 border-red-500/50',
    warning: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/50',

    // Issue status
    open: 'bg-blue-600/20 text-blue-300',
    investigating: 'bg-purple-600/20 text-purple-300',
    resolved: 'bg-green-600/20 text-green-300',
    wontfix: 'bg-gray-600/20 text-gray-300',
  },

  // 심각도 색상 (Issue severity)
  severity: {
    low: 'bg-green-600/20 text-green-300',
    medium: 'bg-yellow-600/20 text-yellow-300',
    high: 'bg-orange-600/20 text-orange-300',
    critical: 'bg-red-600/20 text-red-300',
  },

  // 버튼 색상
  button: {
    primary: 'bg-blue-600 hover:bg-blue-700 text-white',
    secondary: 'bg-gray-700 hover:bg-gray-600 text-white',
    success: 'bg-green-600 hover:bg-green-700 text-white',
    danger: 'bg-red-600 hover:bg-red-700 text-white',
    warning: 'bg-yellow-600 hover:bg-yellow-700 text-white',
    ghost: 'bg-transparent hover:bg-gray-800 text-gray-300 border border-gray-700',
  },

  // 알림/경고 색상
  alert: {
    info: 'bg-blue-900/50 border-blue-700 text-blue-200',
    success: 'bg-green-900/50 border-green-700 text-green-200',
    warning: 'bg-yellow-900/50 border-yellow-700 text-yellow-200',
    error: 'bg-red-900/50 border-red-700 text-red-200',
  },
};

// 공통 컴포넌트 스타일
export const components = {
  // 카드
  card: `${colors.background.secondary} ${colors.border.default} border rounded-lg p-4`,
  cardHover: `${colors.background.secondary} ${colors.border.default} border rounded-lg p-4 hover:${colors.background.tertiary} transition-colors cursor-pointer`,

  // 입력 필드
  input: `${colors.background.input} ${colors.border.default} ${colors.text.primary} ${colors.text.placeholder} border rounded px-4 py-2 focus:outline-none focus:${colors.border.focus}`,
  select: `${colors.background.input} ${colors.border.default} ${colors.text.primary} border rounded px-3 py-2 focus:outline-none focus:${colors.border.focus}`,
  textarea: `${colors.background.input} ${colors.border.default} ${colors.text.primary} ${colors.text.placeholder} border rounded px-4 py-2 focus:outline-none focus:${colors.border.focus}`,

  // 모달
  modal: `${colors.background.modal} rounded-lg p-6 shadow-2xl border ${colors.border.default}`,
  modalOverlay: 'fixed inset-0 bg-black/70 flex items-center justify-center z-50',

  // 배지
  badge: `px-2 py-1 rounded text-xs font-medium`,

  // 버튼
  button: {
    base: 'px-4 py-2 rounded font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2',
    primary: `${colors.button.primary} focus:ring-blue-500`,
    secondary: `${colors.button.secondary} focus:ring-gray-500`,
    success: `${colors.button.success} focus:ring-green-500`,
    danger: `${colors.button.danger} focus:ring-red-500`,
    warning: `${colors.button.warning} focus:ring-yellow-500`,
    ghost: `${colors.button.ghost} focus:ring-gray-500`,
  },

  // 로딩 스피너
  spinner: 'inline-block animate-spin rounded-full border-b-2 border-blue-500',

  // 구분선
  divider: `border-t ${colors.border.default} my-4`,

  // 헤더
  header: `${colors.text.primary} text-2xl font-bold mb-4`,
  subheader: `${colors.text.secondary} text-lg font-semibold mb-2`,
};

// 레이아웃 유틸리티
export const layout = {
  page: `${colors.background.primary} min-h-screen p-6`,
  container: 'max-w-7xl mx-auto',
  section: 'mb-6',
  grid: {
    cols2: 'grid grid-cols-1 md:grid-cols-2 gap-4',
    cols3: 'grid grid-cols-1 md:grid-cols-3 gap-4',
    cols4: 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4',
  },
  flex: {
    row: 'flex items-center gap-2',
    col: 'flex flex-col gap-2',
    between: 'flex justify-between items-center',
    center: 'flex justify-center items-center',
  },
};

// 상태별 스타일 헬퍼 함수
export const getStatusColor = (status: string): string => {
  const statusMap: Record<string, string> = {
    running: colors.status.running,
    stopped: colors.status.stopped,
    error: colors.status.error,
    warning: colors.status.warning,
    open: colors.status.open,
    investigating: colors.status.investigating,
    resolved: colors.status.resolved,
    wontfix: colors.status.wontfix,
  };
  return statusMap[status] || colors.status.stopped;
};

// 심각도별 스타일 헬퍼 함수
export const getSeverityColor = (severity: string): string => {
  const severityMap: Record<string, string> = {
    low: colors.severity.low,
    medium: colors.severity.medium,
    high: colors.severity.high,
    critical: colors.severity.critical,
  };
  return severityMap[severity] || colors.severity.medium;
};

// 통합 테마 객체
export const theme = {
  colors,
  components,
  layout,
  getStatusColor,
  getSeverityColor,
};

export default theme;
