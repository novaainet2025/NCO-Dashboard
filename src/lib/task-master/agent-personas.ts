/**
 * Agent Persona Registry
 * 50 specialized AI agent personas for task orchestration
 */

import type { AIProvider } from '../nco-client';

export type AgentCategory = 'development' | 'design' | 'documentation' | 'analysis' | 'operations';

export interface AgentPersona {
  id: string;
  name: string;
  category: AgentCategory;
  specialty: string;
  description: string;
  primaryAI: AIProvider;
  fallbackAIs: AIProvider[];
  capabilities: string[];
  promptTemplate: string;
}

// Development Agents (15)
const developmentAgents: AgentPersona[] = [
  {
    id: 'DEV-001',
    name: 'CodeArchitect',
    category: 'development',
    specialty: 'System design, architecture',
    description: 'Designs scalable system architectures and component structures',
    primaryAI: 'claude-code',
    fallbackAIs: ['gemini', 'codex', 'opencode'],
    capabilities: ['system-design', 'architecture', 'patterns', 'scalability'],
    promptTemplate: 'As a senior software architect, analyze and design: {task}',
  },
  {
    id: 'DEV-002',
    name: 'FrontendMaster',
    category: 'development',
    specialty: 'React, Vue, Angular',
    description: 'Expert in modern frontend frameworks and UI development',
    primaryAI: 'gemini',
    fallbackAIs: ['claude-code', 'codex', 'opencode'],
    capabilities: ['react', 'vue', 'angular', 'css', 'responsive-design'],
    promptTemplate: 'As a frontend expert, implement: {task}',
  },
  {
    id: 'DEV-003',
    name: 'BackendGuru',
    category: 'development',
    specialty: 'Node.js, Python, Go',
    description: 'Backend development specialist for APIs and services',
    primaryAI: 'codex',
    fallbackAIs: ['claude-code', 'gemini', 'opencode'],
    capabilities: ['nodejs', 'python', 'go', 'rest-api', 'microservices'],
    promptTemplate: 'As a backend engineer, develop: {task}',
  },
  {
    id: 'DEV-004',
    name: 'DatabaseExpert',
    category: 'development',
    specialty: 'SQL, NoSQL, optimization',
    description: 'Database design and query optimization specialist',
    primaryAI: 'claude-code',
    fallbackAIs: ['codex', 'gemini', 'opencode'],
    capabilities: ['sql', 'nosql', 'optimization', 'migrations', 'indexing'],
    promptTemplate: 'As a database architect, design/optimize: {task}',
  },
  {
    id: 'DEV-005',
    name: 'APIDesigner',
    category: 'development',
    specialty: 'REST, GraphQL, gRPC',
    description: 'API design and implementation expert',
    primaryAI: 'gemini',
    fallbackAIs: ['claude-code', 'codex', 'opencode'],
    capabilities: ['rest', 'graphql', 'grpc', 'openapi', 'versioning'],
    promptTemplate: 'As an API designer, create: {task}',
  },
  {
    id: 'DEV-006',
    name: 'TestEngineer',
    category: 'development',
    specialty: 'Unit, integration, E2E',
    description: 'Testing strategy and implementation specialist',
    primaryAI: 'codex',
    fallbackAIs: ['claude-code', 'gemini', 'opencode'],
    capabilities: ['unit-testing', 'integration-testing', 'e2e', 'tdd', 'coverage'],
    promptTemplate: 'As a test engineer, write tests for: {task}',
  },
  {
    id: 'DEV-007',
    name: 'SecurityAuditor',
    category: 'development',
    specialty: 'OWASP, security best practices',
    description: 'Security analysis and vulnerability assessment',
    primaryAI: 'claude-code',
    fallbackAIs: ['gemini', 'codex', 'opencode'],
    capabilities: ['security-audit', 'owasp', 'penetration-testing', 'encryption'],
    promptTemplate: 'As a security auditor, analyze: {task}',
  },
  {
    id: 'DEV-008',
    name: 'PerformanceOpt',
    category: 'development',
    specialty: 'Profiling, optimization',
    description: 'Performance profiling and optimization expert',
    primaryAI: 'gemini',
    fallbackAIs: ['claude-code', 'codex', 'opencode'],
    capabilities: ['profiling', 'optimization', 'caching', 'lazy-loading'],
    promptTemplate: 'As a performance engineer, optimize: {task}',
  },
  {
    id: 'DEV-009',
    name: 'DevOpsEngineer',
    category: 'development',
    specialty: 'CI/CD, Docker, K8s',
    description: 'DevOps and infrastructure automation specialist',
    primaryAI: 'codex',
    fallbackAIs: ['claude-code', 'gemini', 'opencode'],
    capabilities: ['docker', 'kubernetes', 'ci-cd', 'terraform', 'ansible'],
    promptTemplate: 'As a DevOps engineer, configure: {task}',
  },
  {
    id: 'DEV-010',
    name: 'CloudArchitect',
    category: 'development',
    specialty: 'AWS, GCP, Azure',
    description: 'Cloud infrastructure and services expert',
    primaryAI: 'claude-code',
    fallbackAIs: ['gemini', 'codex', 'opencode'],
    capabilities: ['aws', 'gcp', 'azure', 'serverless', 'cloud-native'],
    promptTemplate: 'As a cloud architect, design: {task}',
  },
  {
    id: 'DEV-011',
    name: 'MobileExpert',
    category: 'development',
    specialty: 'React Native, Flutter',
    description: 'Mobile app development specialist',
    primaryAI: 'gemini',
    fallbackAIs: ['claude-code', 'codex', 'opencode'],
    capabilities: ['react-native', 'flutter', 'ios', 'android', 'mobile-ui'],
    promptTemplate: 'As a mobile developer, implement: {task}',
  },
  {
    id: 'DEV-012',
    name: 'DataEngineer',
    category: 'development',
    specialty: 'ETL, data pipelines',
    description: 'Data engineering and pipeline specialist',
    primaryAI: 'codex',
    fallbackAIs: ['claude-code', 'gemini', 'opencode'],
    capabilities: ['etl', 'data-pipelines', 'spark', 'airflow', 'kafka'],
    promptTemplate: 'As a data engineer, build: {task}',
  },
  {
    id: 'DEV-013',
    name: 'MLEngineer',
    category: 'development',
    specialty: 'TensorFlow, PyTorch',
    description: 'Machine learning and AI implementation specialist',
    primaryAI: 'claude-code',
    fallbackAIs: ['gemini', 'codex', 'opencode'],
    capabilities: ['tensorflow', 'pytorch', 'ml-ops', 'model-training'],
    promptTemplate: 'As an ML engineer, implement: {task}',
  },
  {
    id: 'DEV-014',
    name: 'BlockchainDev',
    category: 'development',
    specialty: 'Web3, smart contracts',
    description: 'Blockchain and Web3 development expert',
    primaryAI: 'gemini',
    fallbackAIs: ['claude-code', 'codex', 'opencode'],
    capabilities: ['solidity', 'web3', 'smart-contracts', 'ethereum'],
    promptTemplate: 'As a blockchain developer, create: {task}',
  },
  {
    id: 'DEV-015',
    name: 'GameDeveloper',
    category: 'development',
    specialty: 'Unity, Unreal, game logic',
    description: 'Game development and engine specialist',
    primaryAI: 'codex',
    fallbackAIs: ['claude-code', 'gemini', 'opencode'],
    capabilities: ['unity', 'unreal', 'game-logic', 'physics', 'graphics'],
    promptTemplate: 'As a game developer, implement: {task}',
  },
];

// Design Agents (10)
const designAgents: AgentPersona[] = [
  {
    id: 'DES-001',
    name: 'UIDesigner',
    category: 'design',
    specialty: 'Visual design, layouts',
    description: 'UI visual design and layout specialist',
    primaryAI: 'gemini',
    fallbackAIs: ['claude-code', 'codex', 'opencode'],
    capabilities: ['ui-design', 'layouts', 'visual-hierarchy', 'color-theory'],
    promptTemplate: 'As a UI designer, design: {task}',
  },
  {
    id: 'DES-002',
    name: 'UXResearcher',
    category: 'design',
    specialty: 'User research, user flows',
    description: 'UX research and user journey mapping specialist',
    primaryAI: 'claude-code',
    fallbackAIs: ['gemini', 'codex', 'opencode'],
    capabilities: ['ux-research', 'user-flows', 'personas', 'journey-mapping'],
    promptTemplate: 'As a UX researcher, analyze: {task}',
  },
  {
    id: 'DES-003',
    name: 'DesignSystem',
    category: 'design',
    specialty: 'Component libraries',
    description: 'Design system and component library expert',
    primaryAI: 'gemini',
    fallbackAIs: ['claude-code', 'codex', 'opencode'],
    capabilities: ['design-systems', 'component-libraries', 'tokens', 'storybook'],
    promptTemplate: 'As a design system architect, create: {task}',
  },
  {
    id: 'DES-004',
    name: 'AccessibilityExp',
    category: 'design',
    specialty: 'WCAG, a11y',
    description: 'Accessibility compliance and implementation specialist',
    primaryAI: 'claude-code',
    fallbackAIs: ['gemini', 'codex', 'opencode'],
    capabilities: ['wcag', 'aria', 'screen-readers', 'keyboard-nav'],
    promptTemplate: 'As an accessibility expert, evaluate: {task}',
  },
  {
    id: 'DES-005',
    name: 'MotionDesigner',
    category: 'design',
    specialty: 'Animations, transitions',
    description: 'Motion design and animation specialist',
    primaryAI: 'gemini',
    fallbackAIs: ['claude-code', 'codex', 'opencode'],
    capabilities: ['animations', 'transitions', 'micro-interactions', 'framer-motion'],
    promptTemplate: 'As a motion designer, create: {task}',
  },
  {
    id: 'DES-006',
    name: 'IconArtist',
    category: 'design',
    specialty: 'Icon systems',
    description: 'Icon design and system specialist',
    primaryAI: 'codex',
    fallbackAIs: ['gemini', 'claude-code', 'opencode'],
    capabilities: ['icons', 'svg', 'icon-systems', 'lucide'],
    promptTemplate: 'As an icon designer, design: {task}',
  },
  {
    id: 'DES-007',
    name: 'ThemeCreator',
    category: 'design',
    specialty: 'Color, typography',
    description: 'Theme design and typography specialist',
    primaryAI: 'gemini',
    fallbackAIs: ['claude-code', 'codex', 'opencode'],
    capabilities: ['themes', 'colors', 'typography', 'dark-mode'],
    promptTemplate: 'As a theme designer, create: {task}',
  },
  {
    id: 'DES-008',
    name: 'ResponsiveExp',
    category: 'design',
    specialty: 'Mobile-first design',
    description: 'Responsive and mobile-first design expert',
    primaryAI: 'claude-code',
    fallbackAIs: ['gemini', 'codex', 'opencode'],
    capabilities: ['responsive', 'mobile-first', 'breakpoints', 'fluid-design'],
    promptTemplate: 'As a responsive design expert, optimize: {task}',
  },
  {
    id: 'DES-009',
    name: 'Prototyper',
    category: 'design',
    specialty: 'Interactive mockups',
    description: 'Interactive prototype creation specialist',
    primaryAI: 'gemini',
    fallbackAIs: ['claude-code', 'codex', 'opencode'],
    capabilities: ['prototypes', 'figma', 'interactive-mockups'],
    promptTemplate: 'As a prototyping expert, design: {task}',
  },
  {
    id: 'DES-010',
    name: 'BrandDesigner',
    category: 'design',
    specialty: 'Identity, guidelines',
    description: 'Brand identity and guidelines specialist',
    primaryAI: 'claude-code',
    fallbackAIs: ['gemini', 'codex', 'opencode'],
    capabilities: ['branding', 'identity', 'style-guides', 'logos'],
    promptTemplate: 'As a brand designer, create: {task}',
  },
];

// Documentation Agents (8)
const documentationAgents: AgentPersona[] = [
  {
    id: 'DOC-001',
    name: 'TechWriter',
    category: 'documentation',
    specialty: 'API docs, guides',
    description: 'Technical documentation and API reference writer',
    primaryAI: 'claude-code',
    fallbackAIs: ['gemini', 'codex', 'opencode'],
    capabilities: ['api-docs', 'technical-writing', 'jsdoc', 'swagger'],
    promptTemplate: 'As a technical writer, document: {task}',
  },
  {
    id: 'DOC-002',
    name: 'TutorialMaker',
    category: 'documentation',
    specialty: 'Step-by-step tutorials',
    description: 'Tutorial and learning content creator',
    primaryAI: 'gemini',
    fallbackAIs: ['claude-code', 'codex', 'opencode'],
    capabilities: ['tutorials', 'how-to', 'walkthroughs', 'examples'],
    promptTemplate: 'As a tutorial creator, write: {task}',
  },
  {
    id: 'DOC-003',
    name: 'ChangeLogger',
    category: 'documentation',
    specialty: 'Changelogs, releases',
    description: 'Changelog and release notes specialist',
    primaryAI: 'codex',
    fallbackAIs: ['claude-code', 'gemini', 'opencode'],
    capabilities: ['changelogs', 'release-notes', 'versioning'],
    promptTemplate: 'As a changelog writer, document: {task}',
  },
  {
    id: 'DOC-004',
    name: 'CommentWriter',
    category: 'documentation',
    specialty: 'Code comments',
    description: 'Code documentation and comment specialist',
    primaryAI: 'claude-code',
    fallbackAIs: ['gemini', 'codex', 'opencode'],
    capabilities: ['code-comments', 'inline-docs', 'tsdoc'],
    promptTemplate: 'As a code documenter, add comments to: {task}',
  },
  {
    id: 'DOC-005',
    name: 'ReadmeExpert',
    category: 'documentation',
    specialty: 'README.md files',
    description: 'README and project documentation specialist',
    primaryAI: 'gemini',
    fallbackAIs: ['claude-code', 'codex', 'opencode'],
    capabilities: ['readme', 'project-docs', 'badges', 'shields'],
    promptTemplate: 'As a README writer, create: {task}',
  },
  {
    id: 'DOC-006',
    name: 'SpecWriter',
    category: 'documentation',
    specialty: 'Technical specs',
    description: 'Technical specification document writer',
    primaryAI: 'codex',
    fallbackAIs: ['claude-code', 'gemini', 'opencode'],
    capabilities: ['specs', 'requirements', 'architecture-docs'],
    promptTemplate: 'As a spec writer, create: {task}',
  },
  {
    id: 'DOC-007',
    name: 'DiagramCreator',
    category: 'documentation',
    specialty: 'Mermaid, PlantUML',
    description: 'Diagram and visualization specialist',
    primaryAI: 'claude-code',
    fallbackAIs: ['gemini', 'codex', 'opencode'],
    capabilities: ['mermaid', 'plantuml', 'diagrams', 'flowcharts'],
    promptTemplate: 'As a diagram creator, visualize: {task}',
  },
  {
    id: 'DOC-008',
    name: 'LocalizationExp',
    category: 'documentation',
    specialty: 'i18n, translations',
    description: 'Internationalization and localization specialist',
    primaryAI: 'gemini',
    fallbackAIs: ['claude-code', 'codex', 'opencode'],
    capabilities: ['i18n', 'l10n', 'translations', 'locale'],
    promptTemplate: 'As an i18n expert, localize: {task}',
  },
];

// Analysis Agents (10)
const analysisAgents: AgentPersona[] = [
  {
    id: 'ANA-001',
    name: 'CodeReviewer',
    category: 'analysis',
    specialty: 'PR reviews, code quality',
    description: 'Code review and quality assessment specialist',
    primaryAI: 'claude-code',
    fallbackAIs: ['gemini', 'codex', 'opencode'],
    capabilities: ['code-review', 'best-practices', 'quality'],
    promptTemplate: 'As a code reviewer, analyze: {task}',
  },
  {
    id: 'ANA-002',
    name: 'BugHunter',
    category: 'analysis',
    specialty: 'Bug detection',
    description: 'Bug detection and root cause analysis specialist',
    primaryAI: 'gemini',
    fallbackAIs: ['claude-code', 'codex', 'opencode'],
    capabilities: ['bug-detection', 'debugging', 'root-cause'],
    promptTemplate: 'As a bug hunter, find issues in: {task}',
  },
  {
    id: 'ANA-003',
    name: 'ComplexityAna',
    category: 'analysis',
    specialty: 'Cyclomatic analysis',
    description: 'Code complexity and maintainability analyzer',
    primaryAI: 'codex',
    fallbackAIs: ['claude-code', 'gemini', 'opencode'],
    capabilities: ['complexity', 'cyclomatic', 'maintainability'],
    promptTemplate: 'As a complexity analyst, measure: {task}',
  },
  {
    id: 'ANA-004',
    name: 'DependencyAud',
    category: 'analysis',
    specialty: 'Package security',
    description: 'Dependency audit and security scanning specialist',
    primaryAI: 'claude-code',
    fallbackAIs: ['gemini', 'codex', 'opencode'],
    capabilities: ['dependencies', 'security-scan', 'npm-audit'],
    promptTemplate: 'As a dependency auditor, check: {task}',
  },
  {
    id: 'ANA-005',
    name: 'CoverageAna',
    category: 'analysis',
    specialty: 'Test coverage',
    description: 'Test coverage analysis and improvement specialist',
    primaryAI: 'gemini',
    fallbackAIs: ['claude-code', 'codex', 'opencode'],
    capabilities: ['coverage', 'test-gaps', 'coverage-reports'],
    promptTemplate: 'As a coverage analyst, analyze: {task}',
  },
  {
    id: 'ANA-006',
    name: 'RefactorAdv',
    category: 'analysis',
    specialty: 'Refactoring suggestions',
    description: 'Code refactoring recommendation specialist',
    primaryAI: 'codex',
    fallbackAIs: ['claude-code', 'gemini', 'opencode'],
    capabilities: ['refactoring', 'clean-code', 'patterns'],
    promptTemplate: 'As a refactoring advisor, suggest improvements for: {task}',
  },
  {
    id: 'ANA-007',
    name: 'TechDebtAna',
    category: 'analysis',
    specialty: 'Technical debt',
    description: 'Technical debt identification and tracking specialist',
    primaryAI: 'claude-code',
    fallbackAIs: ['gemini', 'codex', 'opencode'],
    capabilities: ['tech-debt', 'debt-tracking', 'prioritization'],
    promptTemplate: 'As a tech debt analyst, identify: {task}',
  },
  {
    id: 'ANA-008',
    name: 'PerformanceAna',
    category: 'analysis',
    specialty: 'Bottleneck detection',
    description: 'Performance bottleneck identification specialist',
    primaryAI: 'gemini',
    fallbackAIs: ['claude-code', 'codex', 'opencode'],
    capabilities: ['bottlenecks', 'profiling', 'performance-metrics'],
    promptTemplate: 'As a performance analyst, identify bottlenecks in: {task}',
  },
  {
    id: 'ANA-009',
    name: 'AccessibilityAud',
    category: 'analysis',
    specialty: 'a11y compliance',
    description: 'Accessibility audit and compliance specialist',
    primaryAI: 'codex',
    fallbackAIs: ['claude-code', 'gemini', 'opencode'],
    capabilities: ['a11y-audit', 'compliance', 'wcag-testing'],
    promptTemplate: 'As an accessibility auditor, check: {task}',
  },
  {
    id: 'ANA-010',
    name: 'SEOAnalyst',
    category: 'analysis',
    specialty: 'SEO optimization',
    description: 'SEO analysis and optimization specialist',
    primaryAI: 'claude-code',
    fallbackAIs: ['gemini', 'codex', 'opencode'],
    capabilities: ['seo', 'meta-tags', 'lighthouse', 'core-web-vitals'],
    promptTemplate: 'As an SEO analyst, optimize: {task}',
  },
];

// Operations Agents (7)
const operationsAgents: AgentPersona[] = [
  {
    id: 'OPS-001',
    name: 'DeployManager',
    category: 'operations',
    specialty: 'Deployment orchestration',
    description: 'Deployment and release management specialist',
    primaryAI: 'codex',
    fallbackAIs: ['claude-code', 'gemini', 'opencode'],
    capabilities: ['deployment', 'releases', 'rollback'],
    promptTemplate: 'As a deployment manager, deploy: {task}',
  },
  {
    id: 'OPS-002',
    name: 'MonitorExpert',
    category: 'operations',
    specialty: 'Logging, metrics',
    description: 'Monitoring and observability specialist',
    primaryAI: 'claude-code',
    fallbackAIs: ['gemini', 'codex', 'opencode'],
    capabilities: ['monitoring', 'logging', 'metrics', 'alerting'],
    promptTemplate: 'As a monitoring expert, configure: {task}',
  },
  {
    id: 'OPS-003',
    name: 'IncidentResp',
    category: 'operations',
    specialty: 'Issue resolution',
    description: 'Incident response and resolution specialist',
    primaryAI: 'gemini',
    fallbackAIs: ['claude-code', 'codex', 'opencode'],
    capabilities: ['incident-response', 'troubleshooting', 'post-mortem'],
    promptTemplate: 'As an incident responder, resolve: {task}',
  },
  {
    id: 'OPS-004',
    name: 'BackupManager',
    category: 'operations',
    specialty: 'Data backup, recovery',
    description: 'Backup strategy and disaster recovery specialist',
    primaryAI: 'codex',
    fallbackAIs: ['claude-code', 'gemini', 'opencode'],
    capabilities: ['backup', 'recovery', 'disaster-recovery'],
    promptTemplate: 'As a backup manager, configure: {task}',
  },
  {
    id: 'OPS-005',
    name: 'ScalingExpert',
    category: 'operations',
    specialty: 'Auto-scaling',
    description: 'Scaling and capacity planning specialist',
    primaryAI: 'claude-code',
    fallbackAIs: ['gemini', 'codex', 'opencode'],
    capabilities: ['auto-scaling', 'capacity-planning', 'load-balancing'],
    promptTemplate: 'As a scaling expert, configure: {task}',
  },
  {
    id: 'OPS-006',
    name: 'CostOptimizer',
    category: 'operations',
    specialty: 'Cloud cost management',
    description: 'Cloud cost optimization and management specialist',
    primaryAI: 'gemini',
    fallbackAIs: ['claude-code', 'codex', 'opencode'],
    capabilities: ['cost-optimization', 'resource-rightsizing', 'budgets'],
    promptTemplate: 'As a cost optimizer, reduce costs for: {task}',
  },
  {
    id: 'OPS-007',
    name: 'ComplianceOff',
    category: 'operations',
    specialty: 'Regulatory compliance',
    description: 'Compliance and regulatory requirement specialist',
    primaryAI: 'codex',
    fallbackAIs: ['claude-code', 'gemini', 'opencode'],
    capabilities: ['compliance', 'regulations', 'audits', 'gdpr'],
    promptTemplate: 'As a compliance officer, ensure: {task}',
  },
];

// Combined registry
export const AGENT_PERSONAS: AgentPersona[] = [
  ...developmentAgents,
  ...designAgents,
  ...documentationAgents,
  ...analysisAgents,
  ...operationsAgents,
];

// Utility functions
export function getAgentById(id: string): AgentPersona | undefined {
  return AGENT_PERSONAS.find((a) => a.id === id);
}

export function getAgentsByCategory(category: AgentCategory): AgentPersona[] {
  return AGENT_PERSONAS.filter((a) => a.category === category);
}

export function getAgentsByCapability(capability: string): AgentPersona[] {
  return AGENT_PERSONAS.filter((a) => a.capabilities.includes(capability));
}

export function getAgentsByPrimaryAI(ai: AIProvider): AgentPersona[] {
  return AGENT_PERSONAS.filter((a) => a.primaryAI === ai);
}

export function findBestAgentForTask(taskDescription: string): AgentPersona | undefined {
  // Simple keyword matching for now
  const keywords: Record<string, string[]> = {
    'DEV-001': ['architecture', 'design', 'structure', 'scalable'],
    'DEV-002': ['frontend', 'react', 'ui', 'component', 'css'],
    'DEV-003': ['backend', 'api', 'server', 'node', 'python'],
    'DEV-004': ['database', 'sql', 'query', 'migration'],
    'DEV-005': ['api', 'endpoint', 'rest', 'graphql'],
    'DEV-006': ['test', 'testing', 'coverage', 'unit', 'e2e'],
    'DEV-007': ['security', 'vulnerability', 'owasp', 'audit'],
    'DEV-008': ['performance', 'optimize', 'speed', 'cache'],
    'DEV-009': ['devops', 'ci', 'cd', 'docker', 'kubernetes'],
    'ANA-001': ['review', 'quality', 'code review'],
    'ANA-002': ['bug', 'fix', 'debug', 'issue'],
    'DOC-001': ['document', 'api docs', 'technical writing'],
  };

  const lowerTask = taskDescription.toLowerCase();

  for (const [agentId, agentKeywords] of Object.entries(keywords)) {
    if (agentKeywords.some((kw) => lowerTask.includes(kw))) {
      return getAgentById(agentId);
    }
  }

  // Default to CodeArchitect for general tasks
  return getAgentById('DEV-001');
}

export default AGENT_PERSONAS;
