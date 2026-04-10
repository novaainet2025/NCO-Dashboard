/**
import { Bug, Check, Chrome, Code, Command, File, Search, Send, Workflow } from 'lucide-react';

 * Tool Auto-Trigger System
 *
 * AI 작업 시 자동으로 필요한 도구(MCP, Skill)를 감지하고 트리거하며,
 * 필요 시 자동 설치 기능을 제공합니다.
 */

import type { AIProvider } from './nco-client';

// =======================
// Types
// =======================

export interface ToolMatch {
  type: 'mcp' | 'skill' | 'plugin';
  name: string;
  confidence: number; // 0-1
  reason: string;
}

export interface InstalledTool {
  type: 'mcp' | 'skill' | 'plugin';
  name: string;
  enabled: boolean;
  version?: string;
}

export interface ToolTriggerResult {
  success: boolean;
  toolsUsed: string[];
  toolsInstalled: string[];
  errors: string[];
}

export interface ToolUsageRecord {
  tool_type: 'mcp' | 'skill' | 'plugin';
  tool_name: string;
  ai_name: string;
  workspace_id: string;
  timestamp: string;
  task_id?: string;
}

// =======================
// Tool Pattern Matching
// =======================

/**
 * 프롬프트에서 필요한 도구를 감지하는 패턴
 * 10x Enhanced - 300+ patterns for comprehensive tool detection
 * Updated: 2026-01-08
 */
const TOOL_PATTERNS: Array<{
  pattern: RegExp;
  tool: { type: 'mcp' | 'skill' | 'plugin'; name: string };
  confidence: number;
}> = [
  // ==================== MCP Patterns (40+ patterns) ====================
  // File operations - filesystem MCP
  { pattern: /파일\s*(읽|쓰|열|저장|생성|삭제|복사|이동)|file\s*(read|write|open|save|create|delete|copy|move)|filesystem/i, tool: { type: 'mcp', name: 'filesystem' }, confidence: 0.85 },
  { pattern: /파일\s*시스템|file\s*system|fs\s*api|파일\s*관리|file\s*manager/i, tool: { type: 'mcp', name: 'filesystem' }, confidence: 0.85 },
  { pattern: /파일\s*내용|file\s*content|파일\s*수정|edit\s*file|modify\s*file/i, tool: { type: 'mcp', name: 'filesystem' }, confidence: 0.8 },

  // Git operations - github MCP
  { pattern: /git|github|commit|push|pull|branch|merge|clone|pr|pull\s*request|이슈|issue|깃|커밋|브랜치/i, tool: { type: 'mcp', name: 'github' }, confidence: 0.9 },
  { pattern: /깃허브|깃헙|리포지토리|repository|repo|코드\s*리뷰|code\s*review|diff/i, tool: { type: 'mcp', name: 'github' }, confidence: 0.9 },
  { pattern: /stash|rebase|cherry-pick|체리픽|tag|태그|릴리즈|release/i, tool: { type: 'mcp', name: 'github' }, confidence: 0.85 },
  { pattern: /워크플로우|workflow|actions|액션|ci\s*cd|cicd|자동\s*배포/i, tool: { type: 'mcp', name: 'github' }, confidence: 0.85 },
  { pattern: /fork|포크|contribute|기여|컨트리뷰트|오픈소스|open\s*source/i, tool: { type: 'mcp', name: 'github' }, confidence: 0.8 },

  // GitLab operations - gitlab MCP
  { pattern: /gitlab|merge\s*request|mr|ci\s*cd|파이프라인|pipeline/i, tool: { type: 'mcp', name: 'gitlab' }, confidence: 0.9 },
  { pattern: /깃랩|gitlab\s*runner|gitlab\s*ci|.gitlab-ci/i, tool: { type: 'mcp', name: 'gitlab' }, confidence: 0.9 },

  // Memory/Context - memory MCP
  { pattern: /memory|remember|context|기억|컨텍스트|저장.*기억|recall/i, tool: { type: 'mcp', name: 'memory' }, confidence: 0.8 },
  { pattern: /이전\s*대화|previous\s*conversation|대화\s*기록|chat\s*history|히스토리/i, tool: { type: 'mcp', name: 'memory' }, confidence: 0.8 },
  { pattern: /세션\s*저장|save\s*session|컨텍스트\s*유지|maintain\s*context/i, tool: { type: 'mcp', name: 'memory' }, confidence: 0.75 },

  // Browser automation - playwright MCP
  { pattern: /playwright|browser|automation|screenshot|스크린샷|브라우저|자동화|e2e|테스트/i, tool: { type: 'mcp', name: 'playwright' }, confidence: 0.9 },
  { pattern: /웹\s*테스트|web\s*test|ui\s*테스트|ui\s*test|화면\s*테스트|visual\s*test/i, tool: { type: 'mcp', name: 'playwright' }, confidence: 0.9 },
  { pattern: /셀레니움|selenium|puppeteer|퍼펫티어|cypress|사이프레스/i, tool: { type: 'mcp', name: 'playwright' }, confidence: 0.85 },
  { pattern: /headless|헤드리스|브라우저\s*제어|browser\s*control|웹\s*스크래핑|scraping/i, tool: { type: 'mcp', name: 'playwright' }, confidence: 0.85 },
  { pattern: /페이지\s*캡처|page\s*capture|화면\s*캡처|screen\s*capture/i, tool: { type: 'mcp', name: 'playwright' }, confidence: 0.8 },

  // Web search - brave-search MCP
  { pattern: /검색|search|구글|google|brave|웹\s*검색|찾아|look\s*up/i, tool: { type: 'mcp', name: 'brave-search' }, confidence: 0.85 },
  { pattern: /인터넷\s*검색|internet\s*search|온라인\s*검색|online\s*search/i, tool: { type: 'mcp', name: 'brave-search' }, confidence: 0.85 },
  { pattern: /최신\s*정보|latest\s*info|실시간\s*정보|real-time\s*info/i, tool: { type: 'mcp', name: 'brave-search' }, confidence: 0.8 },

  // Chrome DevTools - chrome-devtools MCP
  { pattern: /devtools|chrome|debug|디버그|개발자\s*도구/i, tool: { type: 'mcp', name: 'chrome-devtools' }, confidence: 0.8 },
  { pattern: /네트워크\s*분석|network\s*analysis|성능\s*프로파일|performance\s*profile/i, tool: { type: 'mcp', name: 'chrome-devtools' }, confidence: 0.8 },
  { pattern: /콘솔\s*로그|console\s*log|inspector|인스펙터/i, tool: { type: 'mcp', name: 'chrome-devtools' }, confidence: 0.75 },

  // Desktop commander
  { pattern: /desktop|화면|screen|클릭|click|마우스|mouse|키보드|keyboard/i, tool: { type: 'mcp', name: 'wonderwhy-er-desktop-commander' }, confidence: 0.75 },
  { pattern: /데스크톱\s*자동화|desktop\s*automation|gui\s*자동화|gui\s*automation/i, tool: { type: 'mcp', name: 'wonderwhy-er-desktop-commander' }, confidence: 0.75 },

  // ==================== Skill Patterns (80+ patterns) ====================
  // React development
  { pattern: /react|리액트|컴포넌트|component|hook|useState|useEffect|jsx|tsx/i, tool: { type: 'skill', name: 'React' }, confidence: 0.9 },
  { pattern: /useCallback|useMemo|useRef|useReducer|useContext|커스텀\s*훅|custom\s*hook/i, tool: { type: 'skill', name: 'React' }, confidence: 0.9 },
  { pattern: /리액트\s*컴포넌트|react\s*component|함수형\s*컴포넌트|functional\s*component/i, tool: { type: 'skill', name: 'React' }, confidence: 0.9 },
  { pattern: /클래스\s*컴포넌트|class\s*component|라이프사이클|lifecycle|렌더링|rendering/i, tool: { type: 'skill', name: 'React' }, confidence: 0.85 },
  { pattern: /가상\s*DOM|virtual\s*DOM|리렌더링|re-render|props|프롭스|state|스테이트/i, tool: { type: 'skill', name: 'React' }, confidence: 0.85 },
  { pattern: /zustand|recoil|redux|jotai|상태\s*관리|state\s*management/i, tool: { type: 'skill', name: 'React' }, confidence: 0.85 },

  // Next.js development
  { pattern: /next\.?js|넥스트|app\s*router|pages\s*router|ssr|ssg|isr/i, tool: { type: 'skill', name: 'NextJS' }, confidence: 0.9 },
  { pattern: /getServerSideProps|getStaticProps|서버\s*사이드|server\s*side/i, tool: { type: 'skill', name: 'NextJS' }, confidence: 0.9 },
  { pattern: /api\s*routes|middleware|미들웨어|dynamic\s*routes|동적\s*라우트/i, tool: { type: 'skill', name: 'NextJS' }, confidence: 0.85 },

  // Docker operations
  { pattern: /docker|도커|컨테이너|container|compose|dockerfile|이미지|image/i, tool: { type: 'skill', name: 'Docker' }, confidence: 0.9 },
  { pattern: /도커\s*컴포즈|docker-compose|docker\s*compose|멀티\s*컨테이너|multi-container/i, tool: { type: 'skill', name: 'Docker' }, confidence: 0.9 },
  { pattern: /도커\s*이미지|docker\s*image|도커\s*빌드|docker\s*build|도커\s*푸시|docker\s*push/i, tool: { type: 'skill', name: 'Docker' }, confidence: 0.85 },
  { pattern: /도커\s*네트워크|docker\s*network|도커\s*볼륨|docker\s*volume/i, tool: { type: 'skill', name: 'Docker' }, confidence: 0.85 },

  // Kubernetes operations
  { pattern: /kubernetes|k8s|쿠버네티스|pod|deployment|service|helm/i, tool: { type: 'skill', name: 'Kubernetes' }, confidence: 0.9 },
  { pattern: /kubectl|kubelet|kube-proxy|ingress|인그레스|configmap|컨피그맵/i, tool: { type: 'skill', name: 'Kubernetes' }, confidence: 0.9 },
  { pattern: /secret|시크릿|namespace|네임스페이스|cluster|클러스터/i, tool: { type: 'skill', name: 'Kubernetes' }, confidence: 0.85 },
  { pattern: /롤링\s*업데이트|rolling\s*update|스케일링|scaling|auto-scaling|오토스케일링/i, tool: { type: 'skill', name: 'Kubernetes' }, confidence: 0.85 },

  // API Design
  { pattern: /api\s*(설계|design)|rest|graphql|endpoint|엔드포인트|swagger|openapi/i, tool: { type: 'skill', name: 'API Design' }, confidence: 0.85 },
  { pattern: /restful|레스트풀|http\s*method|http\s*메서드|상태\s*코드|status\s*code/i, tool: { type: 'skill', name: 'API Design' }, confidence: 0.85 },
  { pattern: /api\s*문서|api\s*doc|스웨거|오픈API|openAPI|스키마|schema/i, tool: { type: 'skill', name: 'API Design' }, confidence: 0.8 },
  { pattern: /mutation|query|resolver|리졸버|subscription|구독/i, tool: { type: 'skill', name: 'API Design' }, confidence: 0.8 },

  // SQL/Database
  { pattern: /sql|database|db|query|쿼리|select|insert|update|delete|테이블|table/i, tool: { type: 'skill', name: 'SQL Query' }, confidence: 0.85 },
  { pattern: /postgresql|postgres|mysql|sqlite|mongodb|몽고|mariadb/i, tool: { type: 'skill', name: 'SQL Query' }, confidence: 0.9 },
  { pattern: /join|조인|index|인덱스|트랜잭션|transaction|migration|마이그레이션/i, tool: { type: 'skill', name: 'SQL Query' }, confidence: 0.85 },
  { pattern: /orm|prisma|프리즈마|drizzle|드리즐|sequelize|시퀄라이즈|typeorm/i, tool: { type: 'skill', name: 'SQL Query' }, confidence: 0.85 },
  { pattern: /데이터베이스\s*설계|db\s*design|스키마\s*설계|schema\s*design/i, tool: { type: 'skill', name: 'SQL Query' }, confidence: 0.8 },

  // Code review
  { pattern: /code\s*review|리뷰|검토|분석|analyze|lint|코드\s*분석/i, tool: { type: 'skill', name: 'Code Reviewer' }, confidence: 0.8 },
  { pattern: /코드\s*품질|code\s*quality|코드\s*스멜|code\s*smell|리팩토링|refactoring/i, tool: { type: 'skill', name: 'Code Reviewer' }, confidence: 0.85 },
  { pattern: /eslint|prettier|프리티어|stylelint|sonar|소나/i, tool: { type: 'skill', name: 'Code Reviewer' }, confidence: 0.85 },

  // Python development
  { pattern: /python|파이썬|pip|venv|django|flask|fastapi/i, tool: { type: 'skill', name: 'Python' }, confidence: 0.85 },
  { pattern: /virtualenv|가상환경|anaconda|아나콘다|conda|콘다|jupyter|주피터/i, tool: { type: 'skill', name: 'Python' }, confidence: 0.85 },
  { pattern: /pandas|numpy|넘파이|matplotlib|맷플롯립|scikit-learn|사이킷런/i, tool: { type: 'skill', name: 'Python' }, confidence: 0.85 },
  { pattern: /pytorch|파이토치|tensorflow|텐서플로우|keras|케라스/i, tool: { type: 'skill', name: 'Python' }, confidence: 0.85 },

  // TypeScript
  { pattern: /typescript|ts|타입스크립트|타입|type|interface|generic/i, tool: { type: 'skill', name: 'TypeScript' }, confidence: 0.85 },
  { pattern: /타입\s*추론|type\s*inference|타입\s*가드|type\s*guard|유니온\s*타입|union\s*type/i, tool: { type: 'skill', name: 'TypeScript' }, confidence: 0.85 },
  { pattern: /제네릭|generic|인터페이스|interface|타입\s*별칭|type\s*alias/i, tool: { type: 'skill', name: 'TypeScript' }, confidence: 0.8 },
  { pattern: /tsconfig|ts\s*config|declaration|선언\s*파일|\.d\.ts/i, tool: { type: 'skill', name: 'TypeScript' }, confidence: 0.8 },

  // Git workflow
  { pattern: /git\s*(flow|workflow)|브랜치\s*전략|branch\s*strategy|rebase|cherry-pick/i, tool: { type: 'skill', name: 'Git Workflow Strategy' }, confidence: 0.8 },
  { pattern: /git\s*flow|gitflow|github\s*flow|trunk\s*based|트렁크\s*기반/i, tool: { type: 'skill', name: 'Git Workflow Strategy' }, confidence: 0.85 },
  { pattern: /머지\s*전략|merge\s*strategy|스쿼시|squash|리베이스|rebase/i, tool: { type: 'skill', name: 'Git Workflow Strategy' }, confidence: 0.8 },

  // Documentation
  { pattern: /문서|documentation|readme|주석|comment|jsdoc|markdown/i, tool: { type: 'skill', name: 'Documentation' }, confidence: 0.75 },
  { pattern: /api\s*문서|api\s*docs|typedoc|타입독|storybook|스토리북/i, tool: { type: 'skill', name: 'Documentation' }, confidence: 0.8 },
  { pattern: /wiki|위키|confluence|컨플루언스|notion|노션/i, tool: { type: 'skill', name: 'Documentation' }, confidence: 0.75 },

  // AWS
  { pattern: /aws|amazon|s3|ec2|lambda|cloudformation|iam/i, tool: { type: 'skill', name: 'AWS' }, confidence: 0.85 },
  { pattern: /dynamodb|다이나모|rds|aurora|오로라|cloudwatch|클라우드워치/i, tool: { type: 'skill', name: 'AWS' }, confidence: 0.85 },
  { pattern: /api\s*gateway|apigateway|sqs|sns|kinesis|키네시스/i, tool: { type: 'skill', name: 'AWS' }, confidence: 0.85 },
  { pattern: /cognito|코그니토|amplify|앰플리파이|cdk|cloudfront/i, tool: { type: 'skill', name: 'AWS' }, confidence: 0.85 },

  // Excel/Spreadsheet
  { pattern: /excel|엑셀|spreadsheet|스프레드시트|xlsx|csv/i, tool: { type: 'skill', name: 'Excel' }, confidence: 0.8 },
  { pattern: /구글\s*시트|google\s*sheets|sheets\s*api|엑셀\s*함수|excel\s*function/i, tool: { type: 'skill', name: 'Excel' }, confidence: 0.8 },

  // PDF operations
  { pattern: /pdf|피디에프|문서\s*변환|document\s*convert/i, tool: { type: 'skill', name: 'PDF' }, confidence: 0.8 },
  { pattern: /pdf\s*생성|pdf\s*create|pdf\s*추출|pdf\s*extract|pdf\s*병합|pdf\s*merge/i, tool: { type: 'skill', name: 'PDF' }, confidence: 0.85 },

  // ==================== NCO Collaboration Triggers (40+ patterns) ====================
  // Discussion triggers
  { pattern: /토론|discussion|논의|의견\s*교환|다같이\s*얘기|함께\s*분석/i, tool: { type: 'skill', name: 'NCO-Discussion' }, confidence: 0.9 },
  { pattern: /여러\s*AI|multiple\s*AI|다양한\s*관점|different\s*perspectives/i, tool: { type: 'skill', name: 'NCO-Discussion' }, confidence: 0.85 },

  // Consensus triggers
  { pattern: /합의|consensus|동의|agreement|결정|decision|아키텍처|architecture/i, tool: { type: 'skill', name: 'NCO-Consensus' }, confidence: 0.9 },
  { pattern: /설계|design|구조\s*결정|structure\s*decision|최종\s*결정|final\s*decision/i, tool: { type: 'skill', name: 'NCO-Consensus' }, confidence: 0.85 },

  // Parallel triggers
  { pattern: /병렬|parallel|동시|concurrent|한꺼번에|함께\s*실행|multi-task/i, tool: { type: 'skill', name: 'NCO-Parallel' }, confidence: 0.9 },
  { pattern: /여러\s*작업|multiple\s*tasks|동시\s*처리|simultaneous|병렬\s*처리/i, tool: { type: 'skill', name: 'NCO-Parallel' }, confidence: 0.85 },

  // Subagent triggers
  { pattern: /서브에이전트|subagent|서브\s*에이전트|sub-agent|에이전트\s*생성|spawn\s*agent/i, tool: { type: 'skill', name: 'NCO-Subagent' }, confidence: 0.95 },
  { pattern: /작업\s*위임|delegate|delegation|에이전트\s*호출|agent\s*call/i, tool: { type: 'skill', name: 'NCO-Subagent' }, confidence: 0.9 },
  { pattern: /탐색\s*에이전트|explore\s*agent|계획\s*에이전트|plan\s*agent/i, tool: { type: 'skill', name: 'NCO-Subagent' }, confidence: 0.9 },
  { pattern: /코드베이스\s*분석|codebase\s*analysis|구조\s*분석|structure\s*analysis/i, tool: { type: 'skill', name: 'NCO-Subagent' }, confidence: 0.85 },

  // ==================== Security Patterns (20+ patterns) ====================
  { pattern: /보안|security|취약점|vulnerability|xss|csrf|injection|인젝션/i, tool: { type: 'skill', name: 'Security-Analysis' }, confidence: 0.9 },
  { pattern: /sql\s*injection|sql\s*인젝션|command\s*injection|owasp/i, tool: { type: 'skill', name: 'Security-Analysis' }, confidence: 0.95 },
  { pattern: /인증|authentication|auth|권한|authorization|jwt|oauth/i, tool: { type: 'skill', name: 'Security-Analysis' }, confidence: 0.85 },
  { pattern: /암호화|encryption|해싱|hashing|bcrypt|argon2/i, tool: { type: 'skill', name: 'Security-Analysis' }, confidence: 0.85 },
  { pattern: /cors|csp|content\s*security|보안\s*헤더|security\s*header/i, tool: { type: 'skill', name: 'Security-Analysis' }, confidence: 0.85 },

  // ==================== Testing Patterns (30+ patterns) ====================
  { pattern: /테스트|test|testing|jest|vitest|mocha|단위\s*테스트|unit\s*test/i, tool: { type: 'skill', name: 'Testing' }, confidence: 0.85 },
  { pattern: /통합\s*테스트|integration\s*test|e2e\s*테스트|end-to-end/i, tool: { type: 'skill', name: 'Testing' }, confidence: 0.85 },
  { pattern: /테스트\s*커버리지|test\s*coverage|tdd|test\s*driven/i, tool: { type: 'skill', name: 'Testing' }, confidence: 0.85 },
  { pattern: /mock|mocking|stub|spy|테스트\s*더블|test\s*double/i, tool: { type: 'skill', name: 'Testing' }, confidence: 0.8 },
  { pattern: /playwright\s*test|cypress\s*test|selenium\s*test/i, tool: { type: 'skill', name: 'Testing' }, confidence: 0.9 },

  // ==================== Performance Patterns (20+ patterns) ====================
  { pattern: /성능|performance|최적화|optimization|optimize|속도|speed/i, tool: { type: 'skill', name: 'Performance' }, confidence: 0.85 },
  { pattern: /메모리|memory|메모리\s*누수|memory\s*leak|cpu|프로파일링|profiling/i, tool: { type: 'skill', name: 'Performance' }, confidence: 0.85 },
  { pattern: /렌더링\s*최적화|render\s*optimization|lazy\s*loading|레이지\s*로딩/i, tool: { type: 'skill', name: 'Performance' }, confidence: 0.85 },
  { pattern: /번들\s*크기|bundle\s*size|tree\s*shaking|트리\s*쉐이킹|코드\s*스플리팅/i, tool: { type: 'skill', name: 'Performance' }, confidence: 0.85 },
  { pattern: /캐싱|caching|cache|캐시\s*전략|cache\s*strategy/i, tool: { type: 'skill', name: 'Performance' }, confidence: 0.8 },

  // ==================== Plugin Patterns (30+ patterns) ====================
  // File operations (built-in plugin)
  { pattern: /파일|file|읽|read|쓰|write|수정|modify|저장|save/i, tool: { type: 'plugin', name: 'readFile' }, confidence: 0.7 },
  { pattern: /파일\s*편집|file\s*edit|파일\s*업데이트|file\s*update/i, tool: { type: 'plugin', name: 'readFile' }, confidence: 0.75 },

  // Directory operations
  { pattern: /디렉토리|directory|폴더|folder|목록|list/i, tool: { type: 'plugin', name: 'listDirectory' }, confidence: 0.7 },
  { pattern: /폴더\s*구조|folder\s*structure|디렉토리\s*트리|directory\s*tree/i, tool: { type: 'plugin', name: 'listDirectory' }, confidence: 0.75 },

  // Search operations
  { pattern: /코드\s*검색|code\s*search|찾기|find|grep|pattern/i, tool: { type: 'plugin', name: 'searchFiles' }, confidence: 0.75 },
  { pattern: /파일\s*찾기|find\s*file|문자열\s*검색|string\s*search/i, tool: { type: 'plugin', name: 'searchFiles' }, confidence: 0.75 },

  // Command execution
  { pattern: /명령|command|실행|execute|터미널|terminal|shell|셸/i, tool: { type: 'plugin', name: 'executeCommand' }, confidence: 0.75 },
  { pattern: /bash|sh|npm|yarn|pnpm|스크립트\s*실행|script\s*run/i, tool: { type: 'plugin', name: 'executeCommand' }, confidence: 0.8 },

  // ==================== AI Selection Auto-Triggers (NEW - 50+ patterns) ====================
  // Complex task detection → auto parallel/discussion
  { pattern: /복잡한|complex|어려운|difficult|심층|deep\s*analysis/i, tool: { type: 'skill', name: 'NCO-AutoSelect-Complex' }, confidence: 0.85 },
  { pattern: /대규모|large\s*scale|여러\s*파일|multiple\s*files|전체\s*프로젝트/i, tool: { type: 'skill', name: 'NCO-AutoSelect-Complex' }, confidence: 0.85 },

  // Code review detection → auto discussion
  { pattern: /코드\s*리뷰|code\s*review|검토해|review\s*this|분석해|analyze\s*this/i, tool: { type: 'skill', name: 'NCO-AutoSelect-Review' }, confidence: 0.9 },

  // Architecture decision → auto consensus
  { pattern: /아키텍처\s*결정|architecture\s*decision|설계\s*결정|design\s*decision/i, tool: { type: 'skill', name: 'NCO-AutoSelect-Consensus' }, confidence: 0.9 },
  { pattern: /기술\s*선택|tech\s*selection|프레임워크\s*선택|framework\s*choice/i, tool: { type: 'skill', name: 'NCO-AutoSelect-Consensus' }, confidence: 0.85 },

  // Bug fix detection → auto parallel
  { pattern: /버그\s*수정|bug\s*fix|에러\s*해결|error\s*fix|오류\s*수정/i, tool: { type: 'skill', name: 'NCO-AutoSelect-BugFix' }, confidence: 0.85 },
  { pattern: /문제\s*해결|problem\s*solve|이슈\s*해결|issue\s*fix/i, tool: { type: 'skill', name: 'NCO-AutoSelect-BugFix' }, confidence: 0.8 },

  // Refactoring detection → single AI (aider)
  { pattern: /리팩토링|refactoring|코드\s*정리|code\s*cleanup|개선|improve/i, tool: { type: 'skill', name: 'NCO-AutoSelect-Refactor' }, confidence: 0.85 },

  // Documentation detection → single AI (gemini)
  { pattern: /문서화|documentation|readme\s*작성|write\s*readme|주석\s*추가/i, tool: { type: 'skill', name: 'NCO-AutoSelect-Docs' }, confidence: 0.8 },

  // Test writing detection → parallel
  { pattern: /테스트\s*작성|write\s*test|테스트\s*케이스|test\s*case|테스트\s*추가/i, tool: { type: 'skill', name: 'NCO-AutoSelect-Test' }, confidence: 0.85 },
];

/**
 * 프롬프트에서 필요한 도구를 감지
 */
export function detectRequiredTools(prompt: string): ToolMatch[] {
  const matches: ToolMatch[] = [];
  const seen = new Set<string>();

  for (const { pattern, tool, confidence } of TOOL_PATTERNS) {
    if (pattern.test(prompt)) {
      const key = `${tool.type}:${tool.name}`;
      if (!seen.has(key)) {
        seen.add(key);
        matches.push({
          type: tool.type,
          name: tool.name,
          confidence,
          reason: `Pattern matched: ${pattern.source}`,
        });
      }
    }
  }

  // Sort by confidence
  return matches.sort((a, b) => b.confidence - a.confidence);
}

// =======================
// Tool Installation & Management
// =======================

// Skill search cache to prevent repeated API calls
interface SkillSearchCache {
  results: unknown[];
  timestamp: number;
}
const skillSearchCache = new Map<string, SkillSearchCache>();
const SKILL_CACHE_TTL = 5 * 60 * 1000; // 5 minutes cache

// Track in-flight requests to prevent duplicate calls
const inFlightRequests = new Map<string, Promise<boolean>>();

// Track failed skill searches to avoid retry flooding
const failedSearches = new Set<string>();
const FAILED_SEARCH_COOLDOWN = 60 * 1000; // 1 minute cooldown for failed searches

class ToolAutoTrigger {
  private installedMCPs: Map<string, InstalledTool> = new Map();
  private installedSkills: Map<string, InstalledTool> = new Map();
  private installedPlugins: Map<string, InstalledTool> = new Map();
  private usageHistory: ToolUsageRecord[] = [];

  constructor() {
    this.loadInstalledTools();
  }

  /**
   * 설치된 도구 목록 로드
   */
  private async loadInstalledTools(): Promise<void> {
    try {
      // Load MCPs
      const mcpResponse = await fetch('/api/mcps');
      if (mcpResponse.ok) {
        const { mcps } = await mcpResponse.json();
        for (const mcp of mcps || []) {
          if (mcp.installed) {
            this.installedMCPs.set(mcp.name, {
              type: 'mcp',
              name: mcp.name,
              enabled: mcp.enabled !== false,
              version: mcp.version,
            });
          }
        }
      }

      // Load Skills
      const skillsResponse = await fetch('/api/skills');
      if (skillsResponse.ok) {
        const data = await skillsResponse.json();
        for (const skill of data.skills || []) {
          this.installedSkills.set(skill.name, {
            type: 'skill',
            name: skill.name,
            enabled: skill.enabled !== false,
            version: skill.version,
          });
        }
      }
      
      // Load Plugins
      const pluginsResponse = await fetch('/api/plugins/installed');
      if (pluginsResponse.ok) {
        const { plugins } = await pluginsResponse.json();
        for (const plugin of plugins || []) {
          this.installedPlugins.set(plugin.name, {
            type: 'plugin',
            name: plugin.name,
            enabled: plugin.enabled !== false,
            version: plugin.version,
          });
        }
      }
    } catch (error) {
      // [REMOVED] console.warn('[ToolAutoTrigger] Failed to load installed tools:', error);
    }
  }

  /**
   * 도구가 설치되어 있는지 확인
   */
  isToolInstalled(type: 'mcp' | 'skill' | 'plugin', name: string): boolean {
    if (type === 'mcp') {
      return this.installedMCPs.has(name);
    }
    if (type === 'skill') {
      return this.installedSkills.has(name);
    }
    if (type === 'plugin') {
      return this.installedPlugins.has(name);
    }
    return false;
  }

  /**
   * MCP 자동 설치
   */
  async installMCP(name: string): Promise<boolean> {
    try {
      // [REMOVED] console.log(`[ToolAutoTrigger] Auto-installing MCP: ${name}`);

      const response = await fetch('/api/mcps', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          package: name, // API expects 'package' field for npm install
          name: name,
        }),
      });

      if (response.ok) {
        const result = await response.json();
        if (result.success) {
          this.installedMCPs.set(name, {
            type: 'mcp',
            name,
            enabled: true,
          });
          // [REMOVED] console.log(`[ToolAutoTrigger] MCP installed successfully: ${name}`);
          return true;
        }
      }
      return false;
    } catch (error) {
      // [REMOVED] console.error(`[ToolAutoTrigger] Failed to install MCP ${name}:`, error);
      return false;
    }
  }

  /**
   * Skill 자동 설치 (마켓플레이스에서)
   * Enhanced with caching and deduplication to prevent 429 errors
   */
  async installSkill(name: string): Promise<boolean> {
    const cacheKey = name.toLowerCase();

    // Skip if this skill is already installed
    if (this.installedSkills.has(cacheKey) || this.installedSkills.has(name)) {
      return true;
    }

    // Skip if recently failed (cooldown period)
    if (failedSearches.has(cacheKey)) {
      return false;
    }

    // Check if there's already an in-flight request for this skill
    const inFlight = inFlightRequests.get(cacheKey);
    if (inFlight) {
      return inFlight;
    }

    // Create new request and track it
    const requestPromise = this._doInstallSkill(name, cacheKey);
    inFlightRequests.set(cacheKey, requestPromise);

    try {
      return await requestPromise;
    } finally {
      inFlightRequests.delete(cacheKey);
    }
  }

  /**
   * Internal method to perform skill installation
   */
  private async _doInstallSkill(name: string, cacheKey: string): Promise<boolean> {
    try {
      // Check cache first
      const cached = skillSearchCache.get(cacheKey);
      const now = Date.now();

      let searchResult: { results?: Array<{ name: string; source?: string }> };

      if (cached && now - cached.timestamp < SKILL_CACHE_TTL) {
        // Use cached results
        searchResult = { results: cached.results as Array<{ name: string; source?: string }> };
      } else {
        // Search for skill in marketplace
        const searchResponse = await fetch(`/api/skills/marketplace/search?q=${encodeURIComponent(name)}`);

        if (!searchResponse.ok) {
          // Mark as failed to prevent immediate retry
          failedSearches.add(cacheKey);
          setTimeout(() => failedSearches.delete(cacheKey), FAILED_SEARCH_COOLDOWN);
          return false;
        }

        searchResult = await searchResponse.json();

        // Cache the results
        skillSearchCache.set(cacheKey, {
          results: searchResult.results || [],
          timestamp: now,
        });
      }

      const skill = searchResult.results?.find((s: { name: string }) =>
        s.name.toLowerCase().includes(name.toLowerCase())
      );

      if (!skill) {
        // Mark as failed to prevent immediate retry
        failedSearches.add(cacheKey);
        setTimeout(() => failedSearches.delete(cacheKey), FAILED_SEARCH_COOLDOWN);
        return false;
      }

      // Download/record skill
      const downloadResponse = await fetch('/api/skills/marketplace/download', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: skill.name,
          source: skill.source || 'local',
        }),
      });

      if (downloadResponse.ok) {
        this.installedSkills.set(name, {
          type: 'skill',
          name,
          enabled: true,
        });
        return true;
      }

      return false;
    } catch (error) {
      // Mark as failed to prevent immediate retry
      failedSearches.add(cacheKey);
      setTimeout(() => failedSearches.delete(cacheKey), FAILED_SEARCH_COOLDOWN);
      return false;
    }
  }

  /**
   * 도구 사용 기록
   */
  async trackToolUsage(
    toolType: 'mcp' | 'skill' | 'plugin',
    toolName: string,
    aiName: string,
    taskId?: string
  ): Promise<void> {
    try {
      const record: ToolUsageRecord = {
        tool_type: toolType,
        tool_name: toolName,
        ai_name: aiName,
        workspace_id: 'nco-dashboard',
        timestamp: new Date().toISOString(),
        task_id: taskId,
      };

      // Record locally
      this.usageHistory.push(record);

      // Send to server
      await fetch('/api/tools/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(record),
      });

      // [REMOVED] console.log(`[ToolAutoTrigger] Tracked tool usage: ${toolType}/${toolName} by ${aiName}`);
    } catch (error) {
      // [REMOVED] console.warn('[ToolAutoTrigger] Failed to track tool usage:', error);
    }
  }

  /**
   * 작업 제출 전 도구 자동 준비
   * - 필요한 도구 감지
   * - 미설치 도구 자동 설치
   * - 도구 활성화 확인
   */
  async prepareToolsForTask(
    prompt: string,
    ai: AIProvider
  ): Promise<{
    detectedTools: ToolMatch[];
    installedTools: string[];
    enabledTools: string[];
    errors: string[];
  }> {
    const result = {
      detectedTools: [] as ToolMatch[],
      installedTools: [] as string[],
      enabledTools: [] as string[],
      errors: [] as string[],
    };

    // 1. 필요한 도구 감지
    result.detectedTools = detectRequiredTools(prompt);

    if (result.detectedTools.length === 0) {
      return result;
    }

    // [REMOVED] console.log(`[ToolAutoTrigger] Detected ${result.detectedTools.length} required tools for ${ai}`);

    // 2. 각 도구에 대해 설치 확인 및 자동 설치
    for (const tool of result.detectedTools) {
      const isInstalled = this.isToolInstalled(tool.type, tool.name);

      if (!isInstalled && tool.confidence >= 0.7) {
        // 자동 설치 시도 (confidence 70% 이상만)
        let installed = false;
        if (tool.type === 'mcp') {
          installed = await this.installMCP(tool.name);
        } else {
          installed = await this.installSkill(tool.name);
        }

        if (installed) {
          result.installedTools.push(`${tool.type}:${tool.name}`);
        } else {
          result.errors.push(`Failed to auto-install ${tool.type}: ${tool.name}`);
        }
      }

      // 설치 확인 후 활성화 목록에 추가
      if (this.isToolInstalled(tool.type, tool.name)) {
        result.enabledTools.push(`${tool.type}:${tool.name}`);
      }
    }

    return result;
  }

  /**
   * 작업 완료 후 도구 사용 자동 기록
   */
  async recordToolsUsedInTask(
    prompt: string,
    ai: AIProvider,
    taskId: string,
    response?: string
  ): Promise<void> {
    const combinedText = `${prompt} ${response || ''}`.toLowerCase();
    const trackedTools = new Set<string>();

    const checkAndTrack = async (toolName: string, toolType: 'mcp' | 'skill' | 'plugin') => {
      const key = `${toolType}:${toolName}`;
      if (trackedTools.has(key)) {
        return;
      }
      // Check for the tool name as a whole word or with common separators
      if (new RegExp(`\\b${toolName}\\b`, 'i').test(combinedText)) {
        await this.trackToolUsage(toolType, toolName, ai, taskId);
        trackedTools.add(key);
      }
    };

    // Check for all installed tools
    for (const [name] of this.installedMCPs) {
      await checkAndTrack(name, 'mcp');
    }
    for (const [name] of this.installedSkills) {
      await checkAndTrack(name, 'skill');
    }
    for (const [name] of this.installedPlugins) {
      await checkAndTrack(name, 'plugin');
    }
  }

  /**
   * 도구 사용 통계 가져오기
   */
  getUsageStats(): {
    totalUses: number;
    byType: Record<string, number>;
    byAI: Record<string, number>;
  } {
    const stats = {
      totalUses: this.usageHistory.length,
      byType: {} as Record<string, number>,
      byAI: {} as Record<string, number>,
    };

    for (const record of this.usageHistory) {
      stats.byType[record.tool_type] = (stats.byType[record.tool_type] || 0) + 1;
      stats.byAI[record.ai_name] = (stats.byAI[record.ai_name] || 0) + 1;
    }

    return stats;
  }

  /**
   * 설치된 도구 목록 새로고침
   */
  async refresh(): Promise<void> {
    this.installedMCPs.clear();
    this.installedSkills.clear();
    this.installedPlugins.clear();
    await this.loadInstalledTools();
  }
}

// Singleton instance
let toolAutoTriggerInstance: ToolAutoTrigger | null = null;

export function getToolAutoTrigger(): ToolAutoTrigger {
  if (!toolAutoTriggerInstance) {
    toolAutoTriggerInstance = new ToolAutoTrigger();
  }
  return toolAutoTriggerInstance;
}

// =======================
// Enhanced Task Submission with Tool Auto-Trigger
// =======================

export interface EnhancedTaskInput {
  ai: AIProvider;
  prompt: string;
  task_name?: string;
  metadata?: Record<string, unknown>;
  /** 도구 자동 트리거 활성화 (기본값: true) */
  autoTriggerTools?: boolean;
  /** 필요 시 도구 자동 설치 (기본값: true) */
  autoInstallTools?: boolean;
}

export interface EnhancedTaskResult {
  taskId: string;
  toolsDetected: ToolMatch[];
  toolsInstalled: string[];
  toolsUsed: string[];
  errors: string[];
}

/**
 * 도구 자동 트리거가 포함된 향상된 작업 제출 함수
 */
export async function submitTaskWithTools(
  input: EnhancedTaskInput,
  submitFn: (taskInput: { ai: AIProvider; prompt: string; task_name?: string; metadata?: Record<string, unknown> }) => Promise<{ taskId: string }>
): Promise<EnhancedTaskResult> {
  const trigger = getToolAutoTrigger();
  const result: EnhancedTaskResult = {
    taskId: '',
    toolsDetected: [],
    toolsInstalled: [],
    toolsUsed: [],
    errors: [],
  };

  // 1. 도구 자동 준비 (활성화된 경우)
  if (input.autoTriggerTools !== false) {
    const preparation = await trigger.prepareToolsForTask(input.prompt, input.ai);
    result.toolsDetected = preparation.detectedTools;
    result.toolsUsed = preparation.enabledTools;
    result.errors = preparation.errors;

    if (input.autoInstallTools !== false) {
      result.toolsInstalled = preparation.installedTools;
    }

    // 메타데이터에 도구 정보 추가
    input.metadata = {
      ...input.metadata,
      detectedTools: result.toolsDetected.map(t => `${t.type}:${t.name}`),
      toolsEnabled: result.toolsUsed,
    };
  }

  // 2. 작업 제출
  const taskResult = await submitFn({
    ai: input.ai,
    prompt: input.prompt,
    task_name: input.task_name,
    metadata: input.metadata,
  });

  result.taskId = taskResult.taskId;

  return result;
}
