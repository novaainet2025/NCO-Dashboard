# NCO Web Downloader 시스템 미완성 기능 설계 제안서

**작성일:** 2025-12-28  
**버전:** 1.0.0  
**상태:** 설계 제안 (Design Proposal)

---

## 목차

1. [컴포넌트 단독 실행 및 미리보기 시스템 설계](#1-컴포넌트-단독-실행-및-미리보기-시스템-설계)
2. [CI/CD 자동 빌드/배포 파이프라인 아키텍처](#2-cicd-자동-빌드배포-파이프라인-아키텍처)
3. [강화학습 기반 UI 지식 축적 시스템](#3-강화학습-기반-ui-지식-축적-시스템)
4. [자연어 기반 UI 생성 인터페이스](#4-자연어-기반-ui-생성-인터페이스)

---

## 1. 컴포넌트 단독 실행 및 미리보기 시스템 설계

### 1.1 개요

추출된 컴포넌트를 독립적으로 실행하고 실시간으로 미리보기할 수 있는 시스템입니다. 컴포넌트의 격리된 실행 환경을 제공하여 개발자가 의존성 없이 컴포넌트를 테스트하고 수정할 수 있습니다.

### 1.2 핵심 요구사항

- ✅ **격리된 실행 환경**: 컴포넌트가 원본 프로젝트와 독립적으로 실행
- ✅ **실시간 미리보기**: 코드 변경 시 즉시 반영
- ✅ **의존성 자동 해결**: 필요한 CSS, JS, 폰트 자동 로드
- ✅ **Props 인터페이스**: 컴포넌트 속성 동적 조정
- ✅ **반응형 미리보기**: 다양한 화면 크기 테스트
- ✅ **스냅샷 비교**: 변경 전후 시각적 비교

### 1.3 아키텍처 설계

```
┌─────────────────────────────────────────────────────────────────┐
│              Component Isolation & Preview System                │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌──────────────────┐      ┌──────────────────┐                │
│  │  Component       │      │  Preview         │                │
│  │  Registry        │─────▶│  Engine          │                │
│  └──────────────────┘      └──────────────────┘                │
│         │                          │                            │
│         │                          ▼                            │
│         │              ┌──────────────────────────┐              │
│         │              │  Isolated Runtime        │              │
│         │              │  ┌────────────────────┐  │              │
│         │              │  │  Component         │  │              │
│         │              │  │  Renderer          │  │              │
│         │              │  └────────────────────┘  │              │
│         │              │  ┌────────────────────┐  │              │
│         │              │  │  Dependency        │  │              │
│         │              │  │  Resolver          │  │              │
│         │              │  └────────────────────┘  │              │
│         │              │  ┌────────────────────┐  │              │
│         │              │  │  Props Editor      │  │              │
│         │              │  └────────────────────┘  │              │
│         │              └──────────────────────────┘              │
│         │                          │                            │
│         │                          ▼                            │
│         │              ┌──────────────────────────┐              │
│         │              │  Preview UI              │              │
│         │              │  ┌────────────────────┐ │              │
│         │              │  │  Live Preview       │ │              │
│         │              │  │  (iframe)           │ │              │
│         │              │  └────────────────────┘ │              │
│         │              │  ┌────────────────────┐ │              │
│         │              │  │  Props Panel       │ │              │
│         │              │  └────────────────────┘ │              │
│         │              │  ┌────────────────────┐ │              │
│         │              │  │  Responsive        │ │              │
│         │              │  │  Controls          │ │              │
│         │              │  └────────────────────┘ │              │
│         │              └──────────────────────────┘              │
│         │                                                         │
│         └─────────────────────────────────────────────────────────┘
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### 1.4 구현 설계

#### 1.4.1 컴포넌트 격리 런타임

```typescript
// src/lib/web-downloader/component-isolation-runtime.ts

interface ComponentIsolationConfig {
  componentId: string;
  componentCode: string;
  dependencies: {
    css: string[];
    js: string[];
    fonts: string[];
  };
  props: Record<string, any>;
  viewport: {
    width: number;
    height: number;
  };
}

class ComponentIsolationRuntime {
  private iframe: HTMLIFrameElement;
  private componentCode: string;
  private dependencies: ComponentIsolationConfig['dependencies'];
  
  constructor(config: ComponentIsolationConfig) {
    this.componentCode = config.componentCode;
    this.dependencies = config.dependencies;
    this.iframe = this.createIsolatedIframe();
  }
  
  /**
   * 격리된 iframe 생성
   * - CSP 정책으로 외부 스크립트 차단
   * - 샌드박스 속성으로 보안 강화
   */
  private createIsolatedIframe(): HTMLIFrameElement {
    const iframe = document.createElement('iframe');
    iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin');
    iframe.style.width = '100%';
    iframe.style.height = '100%';
    iframe.style.border = 'none';
    return iframe;
  }
  
  /**
   * 컴포넌트 실행 환경 구축
   */
  async initialize(): Promise<void> {
    const html = this.generateIsolatedHTML();
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    
    this.iframe.src = url;
    
    return new Promise((resolve) => {
      this.iframe.onload = () => resolve();
    });
  }
  
  /**
   * 격리된 HTML 생성
   * - 필요한 CSS/JS 자동 주입
   * - 컴포넌트 코드 실행
   */
  private generateIsolatedHTML(): string {
    const cssLinks = this.dependencies.css
      .map(css => `<link rel="stylesheet" href="${css}">`)
      .join('\n');
    
    const jsScripts = this.dependencies.js
      .map(js => `<script src="${js}"></script>`)
      .join('\n');
    
    const fontLinks = this.dependencies.fonts
      .map(font => `<link rel="preload" href="${font}" as="font" crossorigin>`)
      .join('\n');
    
    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  ${cssLinks}
  ${fontLinks}
  <style>
    body {
      margin: 0;
      padding: 0;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    }
  </style>
</head>
<body>
  <div id="component-root"></div>
  ${jsScripts}
  <script>
    // 컴포넌트 실행 코드
    (function() {
      ${this.componentCode}
      
      // 컴포넌트를 DOM에 렌더링
      const root = document.getElementById('component-root');
      if (typeof renderComponent === 'function') {
        renderComponent(root);
      } else if (typeof Component !== 'undefined') {
        // React 컴포넌트인 경우
        const React = window.React || window.ReactDOM;
        if (React && ReactDOM) {
          ReactDOM.render(React.createElement(Component), root);
        }
      }
    })();
  </script>
</body>
</html>`;
  }
  
  /**
   * Props 업데이트
   */
  updateProps(props: Record<string, any>): void {
    this.iframe.contentWindow?.postMessage({
      type: 'UPDATE_PROPS',
      props
    }, '*');
  }
  
  /**
   * 뷰포트 크기 변경
   */
  setViewport(width: number, height: number): void {
    this.iframe.style.width = `${width}px`;
    this.iframe.style.height = `${height}px`;
  }
  
  /**
   * 스냅샷 캡처
   */
  async captureSnapshot(): Promise<string> {
    // html2canvas 또는 dom-to-image 사용
    const canvas = await html2canvas(this.iframe.contentDocument?.body || document.body);
    return canvas.toDataURL('image/png');
  }
  
  /**
   * 정리
   */
  destroy(): void {
    if (this.iframe.src.startsWith('blob:')) {
      URL.revokeObjectURL(this.iframe.src);
    }
    this.iframe.remove();
  }
}
```

#### 1.4.2 실시간 미리보기 컴포넌트

```typescript
// src/components/web-downloader/ComponentPreview.tsx

import { useState, useEffect, useRef } from 'react';
import { ComponentIsolationRuntime } from '@/lib/web-downloader/component-isolation-runtime';
import { useComponentRegistry } from '@/hooks/useComponentRegistry';

interface ComponentPreviewProps {
  componentId: string;
  onPropsChange?: (props: Record<string, any>) => void;
}

export function ComponentPreview({ componentId, onPropsChange }: ComponentPreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const runtimeRef = useRef<ComponentIsolationRuntime | null>(null);
  const { getComponent } = useComponentRegistry();
  
  const [props, setProps] = useState<Record<string, any>>({});
  const [viewport, setViewport] = useState({ width: 375, height: 667 });
  const [isLoading, setIsLoading] = useState(true);
  
  useEffect(() => {
    const component = getComponent(componentId);
    if (!component) return;
    
    const runtime = new ComponentIsolationRuntime({
      componentId,
      componentCode: component.code,
      dependencies: {
        css: component.dependencies.css || [],
        js: component.dependencies.js || [],
        fonts: component.dependencies.fonts || []
      },
      props,
      viewport
    });
    
    runtimeRef.current = runtime;
    
    if (containerRef.current) {
      containerRef.current.appendChild(runtime.iframe);
      runtime.initialize().then(() => setIsLoading(false));
    }
    
    return () => {
      runtime.destroy();
    };
  }, [componentId]);
  
  useEffect(() => {
    if (runtimeRef.current) {
      runtimeRef.current.updateProps(props);
      onPropsChange?.(props);
    }
  }, [props]);
  
  useEffect(() => {
    if (runtimeRef.current) {
      runtimeRef.current.setViewport(viewport.width, viewport.height);
    }
  }, [viewport]);
  
  return (
    <div className="component-preview">
      <div className="preview-controls">
        <ViewportSelector value={viewport} onChange={setViewport} />
        <PropsEditor componentId={componentId} value={props} onChange={setProps} />
      </div>
      <div ref={containerRef} className="preview-container" />
    </div>
  );
}
```

#### 1.4.3 Props 에디터

```typescript
// src/components/web-downloader/PropsEditor.tsx

interface PropsEditorProps {
  componentId: string;
  value: Record<string, any>;
  onChange: (props: Record<string, any>) => void;
}

export function PropsEditor({ componentId, value, onChange }: PropsEditorProps) {
  const { getComponent } = useComponentRegistry();
  const component = getComponent(componentId);
  const propsSchema = component?.propsSchema || {};
  
  const updateProp = (key: string, newValue: any) => {
    onChange({ ...value, [key]: newValue });
  };
  
  return (
    <div className="props-editor">
      <h3>Props</h3>
      {Object.entries(propsSchema).map(([key, schema]) => (
        <PropField
          key={key}
          name={key}
          schema={schema}
          value={value[key]}
          onChange={(newValue) => updateProp(key, newValue)}
        />
      ))}
    </div>
  );
}
```

### 1.5 데이터 흐름

```
Component Registry
    │
    ├─▶ Component Metadata (code, dependencies, propsSchema)
    │
    ▼
ComponentIsolationRuntime
    │
    ├─▶ Generate Isolated HTML
    ├─▶ Inject Dependencies (CSS/JS/Fonts)
    ├─▶ Execute Component Code
    │
    ▼
Isolated Iframe
    │
    ├─▶ Render Component
    ├─▶ Handle Props Updates
    ├─▶ Capture Snapshots
    │
    ▼
Preview UI
    │
    ├─▶ Live Preview Display
    ├─▶ Props Editor
    └─▶ Viewport Controls
```

### 1.6 성능 최적화

- **Lazy Loading**: 컴포넌트 코드를 필요할 때만 로드
- **Code Splitting**: 의존성을 청크로 분리하여 캐싱 최적화
- **Virtual Scrolling**: 많은 컴포넌트 목록에서 가상 스크롤 적용
- **Debounced Updates**: Props 변경 시 디바운싱으로 렌더링 최적화

### 1.7 보안 고려사항

- **CSP (Content Security Policy)**: iframe 내부에서 외부 스크립트 실행 제한
- **Sandbox 속성**: iframe sandbox로 보안 강화
- **XSS 방지**: 사용자 입력 값의 이스케이프 처리
- **Blob URL 관리**: 메모리 누수 방지를 위한 URL 정리

---

## 2. CI/CD 자동 빌드/배포 파이프라인 아키텍처

### 2.1 개요

다운로드된 웹사이트를 Next.js 프로젝트로 변환한 후, 자동으로 빌드하고 배포하는 CI/CD 파이프라인입니다. 여러 플랫폼(Vercel, Netlify, GitHub Pages)을 지원하며, 빌드 실패 시 자동 복구를 시도합니다.

### 2.2 핵심 요구사항

- ✅ **멀티 플랫폼 지원**: Vercel, Netlify, GitHub Pages, Docker
- ✅ **자동 빌드**: 다운로드 완료 시 자동 빌드 트리거
- ✅ **에러 감지 및 복구**: 빌드 실패 시 자동 수정 시도
- ✅ **배포 전 검증**: 빌드 성공 후 자동 배포
- ✅ **롤백 지원**: 배포 실패 시 이전 버전으로 롤백
- ✅ **알림 시스템**: 빌드/배포 상태 실시간 알림

### 2.3 아키텍처 설계

```
┌─────────────────────────────────────────────────────────────────┐
│              CI/CD Build & Deployment Pipeline                  │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌──────────────┐      ┌──────────────┐      ┌──────────────┐   │
│  │  Download    │─────▶│  Migration   │─────▶│  Build      │   │
│  │  Complete    │      │  Complete    │      │  Trigger    │   │
│  └──────────────┘      └──────────────┘      └──────────────┘   │
│                                                      │           │
│                                                      ▼           │
│                                          ┌────────────────────┐  │
│                                          │  Build Pipeline    │  │
│                                          │  ┌──────────────┐  │  │
│                                          │  │  Pre-build   │  │  │
│                                          │  │  Validation  │  │  │
│                                          │  └──────────────┘  │  │
│                                          │  ┌──────────────┐  │  │
│                                          │  │  Dependency  │  │  │
│                                          │  │  Install     │  │  │
│                                          │  └──────────────┘  │  │
│                                          │  ┌──────────────┐  │  │
│                                          │  │  TypeScript  │  │  │
│                                          │  │  Compile     │  │  │
│                                          │  └──────────────┘  │  │
│                                          │  ┌──────────────┐  │  │
│                                          │  │  Next.js     │  │  │
│                                          │  │  Build       │  │  │
│                                          │  └──────────────┘  │  │
│                                          │  ┌──────────────┐  │  │
│                                          │  │  Post-build  │  │  │
│                                          │  │  Validation  │  │  │
│                                          │  └──────────────┘  │  │
│                                          └────────────────────┘  │
│                                                      │           │
│                                                      ▼           │
│                                          ┌────────────────────┐  │
│                                          │  Error Detection   │  │
│                                          │  & Auto-Fix       │  │
│                                          └────────────────────┘  │
│                                                      │           │
│                                                      ▼           │
│                                          ┌────────────────────┐  │
│                                          │  Deployment        │  │
│                                          │  ┌──────────────┐  │  │
│                                          │  │  Vercel      │  │  │
│                                          │  ├──────────────┤  │  │
│                                          │  │  Netlify     │  │  │
│                                          │  ├──────────────┤  │  │
│                                          │  │  GitHub Pages│  │  │
│                                          │  ├──────────────┤  │  │
│                                          │  │  Docker      │  │  │
│                                          │  └──────────────┘  │  │
│                                          └────────────────────┘  │
│                                                      │           │
│                                                      ▼           │
│                                          ┌────────────────────┐  │
│                                          │  Health Check      │  │
│                                          │  & Monitoring      │  │
│                                          └────────────────────┘  │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### 2.4 구현 설계

#### 2.4.1 빌드 파이프라인 코어

```typescript
// src/lib/web-downloader/build-pipeline.ts (확장)

interface BuildPipelineConfig {
  projectPath: string;
  buildCommand?: string;
  outputDir?: string;
  env?: Record<string, string>;
  deploymentPlatform?: 'vercel' | 'netlify' | 'github-pages' | 'docker' | 'none';
  autoFix?: boolean;
  retryCount?: number;
}

interface BuildResult {
  success: boolean;
  duration: number;
  outputSize?: number;
  errors: BuildError[];
  warnings: string[];
  stats?: BuildStats;
  deploymentUrl?: string;
  deploymentId?: string;
}

interface BuildError {
  type: 'syntax' | 'type' | 'runtime' | 'dependency' | 'config';
  file?: string;
  line?: number;
  column?: number;
  message: string;
  suggestion?: string;
  autoFixable?: boolean;
}

class BuildPipeline {
  private config: BuildPipelineConfig;
  private autoFixEngine: AutoFixEngine;
  
  constructor(config: BuildPipelineConfig) {
    this.config = {
      autoFix: true,
      retryCount: 3,
      ...config
    };
    this.autoFixEngine = new AutoFixEngine();
  }
  
  /**
   * 빌드 실행 (에러 감지 및 자동 수정 포함)
   */
  async executeBuild(): Promise<BuildResult> {
    const startTime = Date.now();
    let attempt = 0;
    let lastError: BuildError[] = [];
    
    while (attempt < this.config.retryCount!) {
      attempt++;
      
      try {
        // 1. Pre-build 검증
        await this.validateProject();
        
        // 2. 의존성 설치
        await this.installDependencies();
        
        // 3. 빌드 실행
        const buildOutput = await this.runBuild();
        
        // 4. 에러 파싱
        const errors = this.parseBuildErrors(buildOutput);
        
        if (errors.length === 0) {
          // 빌드 성공
          const stats = await this.analyzeBuildOutput();
          return {
            success: true,
            duration: Date.now() - startTime,
            outputSize: stats.totalSize,
            errors: [],
            warnings: buildOutput.warnings,
            stats
          };
        }
        
        // 에러가 있지만 자동 수정 가능한 경우
        if (this.config.autoFix && errors.some(e => e.autoFixable)) {
          const fixed = await this.autoFixEngine.fixErrors(errors, this.config.projectPath);
          if (fixed) {
            lastError = errors;
            continue; // 재시도
          }
        }
        
        // 자동 수정 불가능한 에러
        lastError = errors;
        break;
        
      } catch (error) {
        lastError = [{
          type: 'runtime',
          message: error instanceof Error ? error.message : String(error),
          autoFixable: false
        }];
        break;
      }
    }
    
    return {
      success: false,
      duration: Date.now() - startTime,
      errors: lastError,
      warnings: []
    };
  }
  
  /**
   * 자동 배포
   */
  async deploy(): Promise<DeploymentResult> {
    const buildResult = await this.executeBuild();
    
    if (!buildResult.success) {
      throw new Error('Build failed. Cannot deploy.');
    }
    
    switch (this.config.deploymentPlatform) {
      case 'vercel':
        return await this.deployToVercel();
      case 'netlify':
        return await this.deployToNetlify();
      case 'github-pages':
        return await this.deployToGitHubPages();
      case 'docker':
        return await this.deployToDocker();
      default:
        throw new Error('No deployment platform specified');
    }
  }
  
  /**
   * Vercel 배포
   */
  private async deployToVercel(): Promise<DeploymentResult> {
    const { exec } = require('child_process');
    const { promisify } = require('util');
    const execAsync = promisify(exec);
    
    try {
      // Vercel CLI 설치 확인
      await execAsync('which vercel || npm install -g vercel');
      
      // 배포 실행
      const { stdout } = await execAsync('vercel --prod --yes', {
        cwd: this.config.projectPath,
        env: { ...process.env, ...this.config.env }
      });
      
      // 배포 URL 추출
      const urlMatch = stdout.match(/https:\/\/[\w-]+\.vercel\.app/);
      const deploymentUrl = urlMatch ? urlMatch[0] : undefined;
      
      return {
        success: true,
        url: deploymentUrl,
        platform: 'vercel'
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        platform: 'vercel'
      };
    }
  }
  
  /**
   * 빌드 에러 파싱
   */
  private parseBuildErrors(output: BuildOutput): BuildError[] {
    const errors: BuildError[] = [];
    
    // TypeScript 에러 패턴
    const tsErrorPattern = /(.+?)\((\d+),(\d+)\):\s+error\s+TS(\d+):\s+(.+)/g;
    let match;
    while ((match = tsErrorPattern.exec(output.stderr)) !== null) {
      errors.push({
        type: 'type',
        file: match[1],
        line: parseInt(match[2]),
        column: parseInt(match[3]),
        message: match[5],
        autoFixable: this.isAutoFixable(match[4], match[5])
      });
    }
    
    // 의존성 에러 패턴
    const depErrorPattern = /Cannot find module ['"](.+?)['"]/g;
    while ((match = depErrorPattern.exec(output.stderr)) !== null) {
      errors.push({
        type: 'dependency',
        message: `Missing module: ${match[1]}`,
        suggestion: `Run: npm install ${match[1]}`,
        autoFixable: true
      });
    }
    
    return errors;
  }
  
  /**
   * 자동 수정 가능 여부 판단
   */
  private isAutoFixable(errorCode: string, message: string): boolean {
    // 자동 수정 가능한 에러 코드 목록
    const autoFixableCodes = [
      'TS2307', // Cannot find module
      'TS2339', // Property does not exist
      'TS2345', // Argument of type is not assignable
    ];
    
    return autoFixableCodes.includes(errorCode);
  }
}
```

#### 2.4.2 자동 수정 엔진

```typescript
// src/lib/web-downloader/auto-fix-engine.ts

class AutoFixEngine {
  /**
   * 에러 자동 수정
   */
  async fixErrors(errors: BuildError[], projectPath: string): Promise<boolean> {
    let fixed = false;
    
    for (const error of errors) {
      if (!error.autoFixable) continue;
      
      switch (error.type) {
        case 'dependency':
          fixed = await this.fixDependencyError(error, projectPath) || fixed;
          break;
        case 'type':
          fixed = await this.fixTypeError(error, projectPath) || fixed;
          break;
        case 'syntax':
          fixed = await this.fixSyntaxError(error, projectPath) || fixed;
          break;
      }
    }
    
    return fixed;
  }
  
  /**
   * 의존성 에러 수정
   */
  private async fixDependencyError(error: BuildError, projectPath: string): Promise<boolean> {
    const moduleMatch = error.message.match(/Cannot find module ['"](.+?)['"]/);
    if (!moduleMatch) return false;
    
    const moduleName = moduleMatch[1];
    
    try {
      const { exec } = require('child_process');
      const { promisify } = require('util');
      const execAsync = promisify(exec);
      
      await execAsync(`npm install ${moduleName}`, { cwd: projectPath });
      return true;
    } catch {
      return false;
    }
  }
  
  /**
   * 타입 에러 수정
   */
  private async fixTypeError(error: BuildError, projectPath: string): Promise<boolean> {
    if (!error.file || !error.line) return false;
    
    const filePath = path.join(projectPath, error.file);
    const content = await fs.readFile(filePath, 'utf-8');
    const lines = content.split('\n');
    
    // 타입 에러에 따른 자동 수정 로직
    // 예: any 타입 추가, 타입 단언 추가 등
    
    return false; // 구현 필요
  }
}
```

#### 2.4.3 CI/CD 통합

```typescript
// src/lib/web-downloader/cicd-integration.ts

interface CICDConfig {
  provider: 'github-actions' | 'gitlab-ci' | 'circleci' | 'custom';
  config: Record<string, any>;
}

class CICDIntegration {
  /**
   * GitHub Actions 워크플로우 생성
   */
  generateGitHubActionsWorkflow(config: BuildPipelineConfig): string {
    return `
name: Build and Deploy

on:
  push:
    branches: [ main ]
  workflow_dispatch:

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      
      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '18'
          
      - name: Install dependencies
        run: npm ci
        
      - name: Build
        run: npm run build
        
      - name: Deploy to Vercel
        uses: amondnet/vercel-action@v20
        with:
          vercel-token: \${{ secrets.VERCEL_TOKEN }}
          vercel-org-id: \${{ secrets.VERCEL_ORG_ID }}
          vercel-project-id: \${{ secrets.VERCEL_PROJECT_ID }}
`;
  }
}
```

### 2.5 배포 플랫폼별 구현

#### Vercel
- Vercel CLI를 통한 자동 배포
- 환경 변수 자동 설정
- 프리뷰 배포 지원

#### Netlify
- Netlify CLI 또는 Git 연동
- 빌드 설정 자동 생성
- 폼 처리 및 함수 지원

#### GitHub Pages
- GitHub Actions 워크플로우 생성
- 정적 사이트 자동 배포
- 커스텀 도메인 지원

#### Docker
- Dockerfile 자동 생성
- 컨테이너 이미지 빌드
- 레지스트리 푸시

### 2.6 모니터링 및 알림

- **빌드 상태 추적**: 실시간 빌드 진행 상황 모니터링
- **배포 상태 확인**: 배포 완료 후 헬스 체크
- **알림 시스템**: Slack, Discord, 이메일 알림
- **롤백 자동화**: 배포 실패 시 자동 롤백

---

## 3. 강화학습 기반 UI 지식 축적 시스템

### 3.1 개요

사용자의 피드백과 컴포넌트 추출 결과를 학습하여, 더 나은 컴포넌트 추출 및 UI 생성 능력을 갖추는 강화학습 시스템입니다. 시간이 지날수록 더 정확하고 유용한 컴포넌트를 추출할 수 있도록 개선됩니다.

### 3.2 핵심 요구사항

- ✅ **패턴 학습**: 성공적인 컴포넌트 추출 패턴 학습
- ✅ **피드백 반영**: 사용자 피드백을 통한 모델 개선
- ✅ **벡터 임베딩**: 컴포넌트 유사도 계산을 위한 임베딩
- ✅ **추천 시스템**: 과거 성공 사례 기반 추천
- ✅ **A/B 테스트**: 다양한 추출 전략 비교
- ✅ **지식 공유**: 팀 간 학습 데이터 공유

### 3.3 아키텍처 설계

```
┌─────────────────────────────────────────────────────────────────┐
│          Reinforcement Learning UI Knowledge System              │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌──────────────────┐      ┌──────────────────┐                 │
│  │  Component       │      │  Extraction      │                 │
│  │  Extraction      │─────▶│  Agent           │                 │
│  │  Request         │      │  (RL Model)      │                 │
│  └──────────────────┘      └──────────────────┘                 │
│         │                          │                            │
│         │                          ▼                            │
│         │              ┌──────────────────────────┐              │
│         │              │  Action Selection       │              │
│         │              │  ┌────────────────────┐ │              │
│         │              │  │  Strategy:         │ │              │
│         │              │  │  - Boundary        │ │              │
│         │              │  │    Detection      │ │              │
│         │              │  │  - Pattern         │ │              │
│         │              │  │    Matching       │ │              │
│         │              │  │  - Props          │ │              │
│         │              │  │    Inference      │ │              │
│         │              │  └────────────────────┘ │              │
│         │              └──────────────────────────┘              │
│         │                          │                            │
│         │                          ▼                            │
│         │              ┌──────────────────────────┐              │
│         │              │  Component Extraction   │              │
│         │              │  Result                 │              │
│         │              └──────────────────────────┘              │
│         │                          │                            │
│         │                          ▼                            │
│         │              ┌──────────────────────────┐              │
│         │              │  Reward Calculation      │              │
│         │              │  ┌────────────────────┐  │              │
│         │              │  │  User Feedback    │  │              │
│         │              │  │  Quality Score    │  │              │
│         │              │  │  Usage Frequency  │  │              │
│         │              │  └────────────────────┘  │              │
│         │              └──────────────────────────┘              │
│         │                          │                            │
│         │                          ▼                            │
│         │              ┌──────────────────────────┐              │
│         │              │  Model Update           │              │
│         │              │  ┌────────────────────┐ │              │
│         │              │  │  Q-Learning        │ │              │
│         │              │  │  Policy Gradient   │ │              │
│         │              │  │  Experience Replay │ │              │
│         │              │  └────────────────────┘ │              │
│         │              └──────────────────────────┘              │
│         │                                                         │
│         └─────────────────────────────────────────────────────────┘
│                                                                  │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │  Knowledge Base                                           │   │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐    │   │
│  │  │  Component    │  │  Pattern     │  │  Embedding  │    │   │
│  │  │  Database     │  │  Library     │  │  Vectors    │    │   │
│  │  └──────────────┘  └──────────────┘  └──────────────┘    │   │
│  └──────────────────────────────────────────────────────────┘   │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### 3.4 구현 설계

#### 3.4.1 강화학습 에이전트

```typescript
// src/lib/web-downloader/rl-agent.ts

interface RLState {
  htmlStructure: string;
  extractedComponents: Component[];
  currentBoundary: DOMRect;
  context: ExtractionContext;
}

interface RLAction {
  type: 'extract' | 'skip' | 'merge' | 'split';
  parameters: Record<string, any>;
}

interface RLReward {
  value: number; // -1 to 1
  factors: {
    userFeedback: number;
    qualityScore: number;
    usageFrequency: number;
    similarityToKnown: number;
  };
}

class RLExtractionAgent {
  private qTable: Map<string, Map<string, number>>;
  private experienceBuffer: Array<{
    state: RLState;
    action: RLAction;
    reward: RLReward;
    nextState: RLState;
  }>;
  private learningRate: number = 0.1;
  private discountFactor: number = 0.9;
  private epsilon: number = 0.1; // Exploration rate
  
  constructor() {
    this.qTable = new Map();
    this.experienceBuffer = [];
  }
  
  /**
   * 상태를 문자열 키로 변환
   */
  private stateToKey(state: RLState): string {
    // HTML 구조의 해시 + 현재 경계 정보
    const structureHash = this.hashString(state.htmlStructure);
    const boundaryKey = `${state.currentBoundary.x},${state.currentBoundary.y},${state.currentBoundary.width},${state.currentBoundary.height}`;
    return `${structureHash}:${boundaryKey}`;
  }
  
  /**
   * 액션 선택 (ε-greedy)
   */
  selectAction(state: RLState): RLAction {
    const stateKey = this.stateToKey(state);
    
    // Exploration: 랜덤 액션 선택
    if (Math.random() < this.epsilon) {
      return this.getRandomAction();
    }
    
    // Exploitation: 최적 액션 선택
    const actions = this.getAvailableActions(state);
    const qValues = this.qTable.get(stateKey) || new Map();
    
    let bestAction = actions[0];
    let bestQValue = qValues.get(actions[0].type) || 0;
    
    for (const action of actions) {
      const qValue = qValues.get(action.type) || 0;
      if (qValue > bestQValue) {
        bestQValue = qValue;
        bestAction = action;
      }
    }
    
    return bestAction;
  }
  
  /**
   * 보상 계산
   */
  calculateReward(
    action: RLAction,
    result: Component,
    userFeedback?: UserFeedback
  ): RLReward {
    const factors = {
      userFeedback: userFeedback?.rating || 0,
      qualityScore: this.calculateQualityScore(result),
      usageFrequency: this.getUsageFrequency(result.id),
      similarityToKnown: this.calculateSimilarityToKnown(result)
    };
    
    // 가중 평균으로 최종 보상 계산
    const reward = (
      factors.userFeedback * 0.4 +
      factors.qualityScore * 0.3 +
      factors.usageFrequency * 0.2 +
      factors.similarityToKnown * 0.1
    );
    
    return {
      value: Math.max(-1, Math.min(1, reward)), // -1 to 1 범위로 클리핑
      factors
    };
  }
  
  /**
   * Q-Learning 업데이트
   */
  updateQValue(
    state: RLState,
    action: RLAction,
    reward: RLReward,
    nextState: RLState
  ): void {
    const stateKey = this.stateToKey(state);
    const nextStateKey = this.stateToKey(nextState);
    
    if (!this.qTable.has(stateKey)) {
      this.qTable.set(stateKey, new Map());
    }
    
    const qTableEntry = this.qTable.get(stateKey)!;
    const currentQ = qTableEntry.get(action.type) || 0;
    
    // 다음 상태의 최대 Q 값
    const nextQTable = this.qTable.get(nextStateKey) || new Map();
    const maxNextQ = Math.max(
      ...Array.from(nextQTable.values()),
      0
    );
    
    // Q-Learning 업데이트 공식
    const newQ = currentQ + this.learningRate * (
      reward.value + this.discountFactor * maxNextQ - currentQ
    );
    
    qTableEntry.set(action.type, newQ);
    
    // 경험 버퍼에 저장 (Experience Replay용)
    this.experienceBuffer.push({
      state,
      action,
      reward,
      nextState
    });
    
    // 버퍼가 너무 커지면 오래된 경험 제거
    if (this.experienceBuffer.length > 10000) {
      this.experienceBuffer.shift();
    }
  }
  
  /**
   * 경험 리플레이로 배치 학습
   */
  async trainFromExperience(batchSize: number = 32): Promise<void> {
    if (this.experienceBuffer.length < batchSize) return;
    
    // 랜덤 샘플링
    const batch = this.sampleRandomBatch(batchSize);
    
    for (const experience of batch) {
      this.updateQValue(
        experience.state,
        experience.action,
        experience.reward,
        experience.nextState
      );
    }
  }
  
  /**
   * 컴포넌트 품질 점수 계산
   */
  private calculateQualityScore(component: Component): number {
    let score = 0;
    
    // 재사용 가능성 (props 수)
    score += Math.min(component.props.length / 10, 0.3);
    
    // 복잡도 적정성 (너무 단순하거나 복잡하지 않음)
    const complexity = component.html.length / 1000;
    score += complexity > 0.5 && complexity < 5 ? 0.2 : 0;
    
    // 의미 있는 이름
    score += component.name.length > 3 ? 0.1 : 0;
    
    // 카테고리 분류
    score += component.category ? 0.2 : 0;
    
    // 태그 존재
    score += component.tags.length > 0 ? 0.2 : 0;
    
    return Math.min(1, score);
  }
  
  /**
   * 알려진 컴포넌트와의 유사도 계산
   */
  private calculateSimilarityToKnown(component: Component): number {
    // 벡터 임베딩 기반 유사도 계산
    // 구현 필요: 컴포넌트를 벡터로 변환하고 코사인 유사도 계산
    return 0.5; // Placeholder
  }
  
  /**
   * 사용 빈도 조회
   */
  private getUsageFrequency(componentId: string): number {
    // 컴포넌트 사용 이력에서 빈도 계산
    // 구현 필요: 데이터베이스 또는 캐시에서 조회
    return 0.5; // Placeholder
  }
}
```

#### 3.4.2 벡터 임베딩 시스템

```typescript
// src/lib/web-downloader/component-embedding.ts

import * as tf from '@tensorflow/tfjs-node';

class ComponentEmbedding {
  private model: tf.LayersModel;
  
  constructor() {
    this.model = this.createEmbeddingModel();
  }
  
  /**
   * 컴포넌트를 벡터로 변환
   */
  async embed(component: Component): Promise<number[]> {
    // 컴포넌트의 다양한 특성을 특징 벡터로 변환
    const features = this.extractFeatures(component);
    
    // 신경망을 통한 임베딩
    const input = tf.tensor2d([features]);
    const output = this.model.predict(input) as tf.Tensor;
    const embedding = await output.array();
    
    return embedding[0];
  }
  
  /**
   * 컴포넌트 특징 추출
   */
  private extractFeatures(component: Component): number[] {
    return [
      component.html.length / 1000, // HTML 길이 (정규화)
      component.props.length / 10, // Props 수 (정규화)
      component.children.length / 20, // 자식 수 (정규화)
      component.tags.length / 10, // 태그 수 (정규화)
      // 추가 특징들...
    ];
  }
  
  /**
   * 유사도 계산 (코사인 유사도)
   */
  cosineSimilarity(embedding1: number[], embedding2: number[]): number {
    const dotProduct = embedding1.reduce((sum, a, i) => sum + a * embedding2[i], 0);
    const magnitude1 = Math.sqrt(embedding1.reduce((sum, a) => sum + a * a, 0));
    const magnitude2 = Math.sqrt(embedding2.reduce((sum, a) => sum + a * a, 0));
    
    return dotProduct / (magnitude1 * magnitude2);
  }
  
  /**
   * 유사한 컴포넌트 검색
   */
  async findSimilar(
    targetComponent: Component,
    candidates: Component[],
    threshold: number = 0.7
  ): Promise<Array<{ component: Component; similarity: number }>> {
    const targetEmbedding = await this.embed(targetComponent);
    
    const similarities = await Promise.all(
      candidates.map(async (candidate) => {
        const candidateEmbedding = await this.embed(candidate);
        const similarity = this.cosineSimilarity(targetEmbedding, candidateEmbedding);
        return { component: candidate, similarity };
      })
    );
    
    return similarities
      .filter(({ similarity }) => similarity >= threshold)
      .sort((a, b) => b.similarity - a.similarity);
  }
  
  /**
   * 임베딩 모델 생성
   */
  private createEmbeddingModel(): tf.LayersModel {
    const model = tf.sequential({
      layers: [
        tf.layers.dense({ inputShape: [10], units: 64, activation: 'relu' }),
        tf.layers.dense({ units: 32, activation: 'relu' }),
        tf.layers.dense({ units: 16, activation: 'linear' }) // 임베딩 차원
      ]
    });
    
    model.compile({
      optimizer: 'adam',
      loss: 'meanSquaredError'
    });
    
    return model;
  }
}
```

#### 3.4.3 학습 데이터 관리

```typescript
// src/lib/web-downloader/learning-data-manager.ts

interface LearningData {
  components: Component[];
  feedback: UserFeedback[];
  extractionHistory: ExtractionRecord[];
  patterns: ComponentPattern[];
}

class LearningDataManager {
  private dataPath: string;
  private data: LearningData;
  
  constructor(dataPath: string = '.nco-workspace/web-downloader-learning.json') {
    this.dataPath = dataPath;
    this.data = {
      components: [],
      feedback: [],
      extractionHistory: [],
      patterns: []
    };
  }
  
  /**
   * 학습 데이터 로드
   */
  async load(): Promise<void> {
    try {
      const content = await fs.readFile(this.dataPath, 'utf-8');
      this.data = JSON.parse(content, this.dateReviver);
    } catch {
      // 파일이 없으면 빈 데이터로 시작
    }
  }
  
  /**
   * 학습 데이터 저장
   */
  async save(): Promise<void> {
    await fs.mkdir(path.dirname(this.dataPath), { recursive: true });
    await fs.writeFile(
      this.dataPath,
      JSON.stringify(this.data, null, 2),
      'utf-8'
    );
  }
  
  /**
   * 컴포넌트 추가
   */
  async addComponent(component: Component): Promise<void> {
    this.data.components.push(component);
    await this.save();
  }
  
  /**
   * 피드백 기록
   */
  async recordFeedback(feedback: UserFeedback): Promise<void> {
    this.data.feedback.push(feedback);
    await this.save();
  }
  
  /**
   * 패턴 학습
   */
  async learnPattern(pattern: ComponentPattern): Promise<void> {
    // 기존 패턴과 병합 또는 새로 추가
    const existing = this.data.patterns.find(p => p.id === pattern.id);
    if (existing) {
      // 성공률 업데이트
      existing.successRate = (
        existing.successRate * existing.usageCount + pattern.successRate
      ) / (existing.usageCount + 1);
      existing.usageCount++;
    } else {
      this.data.patterns.push(pattern);
    }
    
    await this.save();
  }
  
  /**
   * Date reviver for JSON parsing
   */
  private dateReviver(key: string, value: any): any {
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value)) {
      return new Date(value);
    }
    return value;
  }
}
```

### 3.5 학습 전략

1. **온라인 학습**: 실시간 피드백을 통한 즉시 업데이트
2. **오프라인 학습**: 경험 리플레이를 통한 배치 학습
3. **전이 학습**: 다른 도메인에서 학습한 패턴 활용
4. **앙상블 학습**: 여러 모델의 예측 결합

### 3.6 평가 메트릭

- **추출 정확도**: 사용자 피드백 기반 정확도
- **재사용률**: 추출된 컴포넌트의 실제 사용 빈도
- **품질 점수**: 컴포넌트의 구조적 품질
- **학습 속도**: 새로운 패턴 학습 속도

---

## 4. 자연어 기반 UI 생성 인터페이스

### 4.1 개요

사용자가 자연어로 UI 수정 요청을 하면, AI가 이를 해석하여 자동으로 컴포넌트를 수정하거나 생성하는 시스템입니다. 예를 들어 "헤더를 고정하고 로고를 왼쪽으로 이동"과 같은 명령을 이해하고 실행합니다.

### 4.2 핵심 요구사항

- ✅ **의도 파싱**: 자연어 명령을 구조화된 액션으로 변환
- ✅ **요소 감지**: 대상 UI 요소 자동 식별
- ✅ **변경 실행**: 파싱된 명령을 실제 코드 변경으로 변환
- ✅ **미리보기**: 변경 사항 실시간 미리보기
- ✅ **되돌리기**: 변경 사항 롤백 지원
- ✅ **대화형 인터페이스**: 명령에 대한 확인 및 피드백

### 4.3 아키텍처 설계

```
┌─────────────────────────────────────────────────────────────────┐
│            Natural Language UI Generation Interface               │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌──────────────────┐      ┌──────────────────┐                  │
│  │  User Input      │─────▶│  NL Parser       │                  │
│  │  (Natural Lang)  │      │  (Intent +       │                  │
│  └──────────────────┘      │   Entities)      │                  │
│                            └──────────────────┘                  │
│                                   │                              │
│                                   ▼                              │
│                            ┌──────────────────┐                  │
│                            │  Intent           │                  │
│                            │  Classification   │                  │
│                            │  ┌──────────────┐ │                  │
│                            │  │  remove      │ │                  │
│                            │  │  replace     │ │                  │
│                            │  │  modify      │ │                  │
│                            │  │  extract     │ │                  │
│                            │  │  create      │ │                  │
│                            │  └──────────────┘ │                  │
│                            └──────────────────┘                  │
│                                   │                              │
│                                   ▼                              │
│                            ┌──────────────────┐                  │
│                            │  Entity           │                  │
│                            │  Extraction       │                  │
│                            │  ┌──────────────┐ │                  │
│                            │  │  target      │ │                  │
│                            │  │  property    │ │                  │
│                            │  │  value       │ │                  │
│                            │  │  position    │ │                  │
│                            │  └──────────────┘ │                  │
│                            └──────────────────┘                  │
│                                   │                              │
│                                   ▼                              │
│                            ┌──────────────────┐                  │
│                            │  Element          │                  │
│                            │  Detection        │                  │
│                            │  ┌──────────────┐ │                  │
│                            │  │  Selector   │ │                  │
│                            │  │  Generation │ │                  │
│                            │  │  Matching   │ │                  │
│                            │  └──────────────┘ │                  │
│                            └──────────────────┘                  │
│                                   │                              │
│                                   ▼                              │
│                            ┌──────────────────┐                  │
│                            │  Code            │                  │
│                            │  Generator       │                  │
│                            │  ┌──────────────┐ │                  │
│                            │  │  CSS         │ │                  │
│                            │  │  Changes     │ │                  │
│                            │  └──────────────┘ │                  │
│                            │  ┌──────────────┐ │                  │
│                            │  │  JSX         │ │                  │
│                            │  │  Changes     │ │                  │
│                            │  └──────────────┘ │                  │
│                            └──────────────────┘                  │
│                                   │                              │
│                                   ▼                              │
│                            ┌──────────────────┐                  │
│                            │  Preview         │                  │
│                            │  & Validation    │                  │
│                            └──────────────────┘                  │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### 4.4 구현 설계

#### 4.4.1 자연어 파서

```typescript
// src/lib/web-downloader/nl-parser.ts

interface ParsedCommand {
  raw: string;
  intent: Intent;
  entities: Entity[];
  confidence: number;
  alternatives?: ParsedCommand[];
}

type Intent = 
  | 'remove'
  | 'replace'
  | 'modify'
  | 'extract'
  | 'create'
  | 'move'
  | 'resize'
  | 'style';

interface Entity {
  type: 'target' | 'property' | 'value' | 'position' | 'color' | 'size';
  value: string;
  confidence: number;
  alternatives?: string[];
}

class NLParser {
  private intentPatterns: Map<Intent, RegExp[]>;
  private entityExtractors: Map<string, RegExp[]>;
  
  constructor() {
    this.intentPatterns = this.initializeIntentPatterns();
    this.entityExtractors = this.initializeEntityExtractors();
  }
  
  /**
   * 자연어 명령 파싱
   */
  parse(command: string): ParsedCommand {
    const normalized = this.normalize(command);
    
    // 의도 분류
    const intent = this.classifyIntent(normalized);
    
    // 엔티티 추출
    const entities = this.extractEntities(normalized, intent);
    
    // 신뢰도 계산
    const confidence = this.calculateConfidence(intent, entities);
    
    return {
      raw: command,
      intent,
      entities,
      confidence
    };
  }
  
  /**
   * 텍스트 정규화
   */
  private normalize(text: string): string {
    return text
      .toLowerCase()
      .trim()
      .replace(/\s+/g, ' ')
      .replace(/[^\w\s]/g, '');
  }
  
  /**
   * 의도 분류
   */
  private classifyIntent(text: string): Intent {
    const intentScores = new Map<Intent, number>();
    
    for (const [intent, patterns] of this.intentPatterns) {
      let score = 0;
      for (const pattern of patterns) {
        if (pattern.test(text)) {
          score += 1;
        }
      }
      intentScores.set(intent, score);
    }
    
    // 가장 높은 점수의 의도 반환
    let bestIntent: Intent = 'modify';
    let bestScore = 0;
    
    for (const [intent, score] of intentScores) {
      if (score > bestScore) {
        bestScore = score;
        bestIntent = intent;
      }
    }
    
    return bestIntent;
  }
  
  /**
   * 엔티티 추출
   */
  private extractEntities(text: string, intent: Intent): Entity[] {
    const entities: Entity[] = [];
    
    // 타겟 요소 추출
    const targetPatterns = [
      /(?:the\s+)?(header|footer|navbar|sidebar|button|link|image|text|logo|menu|banner|card|modal|form|input)/gi,
      /(?:the\s+)?(navigation|navigation bar|nav bar)/gi,
    ];
    
    for (const pattern of targetPatterns) {
      const matches = text.match(pattern);
      if (matches) {
        entities.push({
          type: 'target',
          value: matches[0],
          confidence: 0.8
        });
      }
    }
    
    // 속성 추출
    const propertyPatterns = [
      /(?:set|make|change)\s+(?:the\s+)?(color|background|width|height|size|font|position|margin|padding|border|opacity|z-index)/gi,
      /(?:to|as)\s+(?:be\s+)?(sticky|fixed|absolute|relative|static)/gi,
    ];
    
    for (const pattern of propertyPatterns) {
      const matches = text.match(pattern);
      if (matches) {
        entities.push({
          type: 'property',
          value: matches[0],
          confidence: 0.7
        });
      }
    }
    
    // 값 추출
    const valuePatterns = [
      /(?:to|as|with)\s+(?:the\s+)?(left|right|center|top|bottom|blue|red|green|black|white|\d+px|\d+%)/gi,
      /(?:color|background)\s+(?:to|as)\s+([a-z]+)/gi,
    ];
    
    for (const pattern of valuePatterns) {
      const matches = text.match(pattern);
      if (matches) {
        entities.push({
          type: 'value',
          value: matches[0],
          confidence: 0.6
        });
      }
    }
    
    return entities;
  }
  
  /**
   * 의도 패턴 초기화
   */
  private initializeIntentPatterns(): Map<Intent, RegExp[]> {
    return new Map([
      ['remove', [
        /remove|delete|hide|get rid of|eliminate/gi
      ]],
      ['replace', [
        /replace|swap|change|substitute/gi
      ]],
      ['modify', [
        /modify|change|update|alter|adjust|set|make/gi
      ]],
      ['extract', [
        /extract|get|pull|isolate/gi
      ]],
      ['create', [
        /create|add|insert|new|make/gi
      ]],
      ['move', [
        /move|shift|relocate|position/gi
      ]],
      ['resize', [
        /resize|scale|size|width|height/gi
      ]],
      ['style', [
        /style|design|appearance|look/gi
      ]]
    ]);
  }
  
  /**
   * 엔티티 추출기 초기화
   */
  private initializeEntityExtractors(): Map<string, RegExp[]> {
    return new Map([
      ['target', [
        /(header|footer|navbar|button|link|image)/gi
      ]],
      ['property', [
        /(color|background|position|size|font)/gi
      ]],
      ['value', [
        /(left|right|center|blue|red|\d+px)/gi
      ]]
    ]);
  }
  
  /**
   * 신뢰도 계산
   */
  private calculateConfidence(intent: Intent, entities: Entity[]): number {
    let confidence = 0.5; // 기본값
    
    // 의도가 명확하면 점수 증가
    if (intent !== 'modify') {
      confidence += 0.2;
    }
    
    // 타겟이 있으면 점수 증가
    if (entities.some(e => e.type === 'target')) {
      confidence += 0.2;
    }
    
    // 속성과 값이 모두 있으면 점수 증가
    const hasProperty = entities.some(e => e.type === 'property');
    const hasValue = entities.some(e => e.type === 'value');
    if (hasProperty && hasValue) {
      confidence += 0.1;
    }
    
    return Math.min(1, confidence);
  }
}
```

#### 4.4.2 요소 감지 시스템

```typescript
// src/lib/web-downloader/element-detector.ts

interface ElementMatch {
  element: HTMLElement;
  selector: string;
  confidence: number;
  reason: string;
}

class ElementDetector {
  /**
   * 자연어 설명으로 요소 찾기
   */
  findElementByDescription(
    description: string,
    root: HTMLElement = document.body
  ): ElementMatch[] {
    const matches: ElementMatch[] = [];
    
    // 키워드 기반 검색
    const keywords = this.extractKeywords(description);
    
    for (const keyword of keywords) {
      const candidates = this.findByKeyword(keyword, root);
      matches.push(...candidates);
    }
    
    // 시맨틱 태그 기반 검색
    const semanticMatches = this.findBySemanticTags(description, root);
    matches.push(...semanticMatches);
    
    // 클래스/ID 기반 검색
    const classMatches = this.findByClassOrId(description, root);
    matches.push(...classMatches);
    
    // 텍스트 내용 기반 검색
    const textMatches = this.findByTextContent(description, root);
    matches.push(...textMatches);
    
    // 중복 제거 및 정렬
    return this.deduplicateAndSort(matches);
  }
  
  /**
   * 키워드 추출
   */
  private extractKeywords(description: string): string[] {
    const keywords: string[] = [];
    
    // 일반적인 UI 요소 키워드
    const uiKeywords = [
      'header', 'footer', 'navbar', 'sidebar', 'button', 'link',
      'image', 'logo', 'menu', 'banner', 'card', 'modal', 'form'
    ];
    
    for (const keyword of uiKeywords) {
      if (description.toLowerCase().includes(keyword)) {
        keywords.push(keyword);
      }
    }
    
    return keywords;
  }
  
  /**
   * 키워드로 요소 찾기
   */
  private findByKeyword(keyword: string, root: HTMLElement): ElementMatch[] {
    const matches: ElementMatch[] = [];
    
    // 태그 이름으로 검색
    const tagName = this.keywordToTagName(keyword);
    if (tagName) {
      const elements = root.querySelectorAll(tagName);
      elements.forEach(el => {
        matches.push({
          element: el as HTMLElement,
          selector: tagName,
          confidence: 0.6,
          reason: `Matched tag name: ${tagName}`
        });
      });
    }
    
    // 클래스 이름으로 검색
    const classSelectors = [
      `.${keyword}`,
      `[class*="${keyword}"]`
    ];
    
    for (const selector of classSelectors) {
      try {
        const elements = root.querySelectorAll(selector);
        elements.forEach(el => {
          matches.push({
            element: el as HTMLElement,
            selector,
            confidence: 0.7,
            reason: `Matched class: ${selector}`
          });
        });
      } catch {
        // Invalid selector
      }
    }
    
    return matches;
  }
  
  /**
   * 시맨틱 태그로 검색
   */
  private findBySemanticTags(description: string, root: HTMLElement): ElementMatch[] {
    const matches: ElementMatch[] = [];
    
    const semanticTags = ['header', 'footer', 'nav', 'main', 'article', 'section', 'aside'];
    
    for (const tag of semanticTags) {
      if (description.toLowerCase().includes(tag)) {
        const elements = root.querySelectorAll(tag);
        elements.forEach(el => {
          matches.push({
            element: el as HTMLElement,
            selector: tag,
            confidence: 0.8,
            reason: `Matched semantic tag: ${tag}`
          });
        });
      }
    }
    
    return matches;
  }
  
  /**
   * 키워드를 태그 이름으로 변환
   */
  private keywordToTagName(keyword: string): string | null {
    const mapping: Record<string, string> = {
      'button': 'button',
      'link': 'a',
      'image': 'img',
      'form': 'form',
      'input': 'input'
    };
    
    return mapping[keyword.toLowerCase()] || null;
  }
  
  /**
   * 중복 제거 및 정렬
   */
  private deduplicateAndSort(matches: ElementMatch[]): ElementMatch[] {
    const seen = new Set<HTMLElement>();
    const unique: ElementMatch[] = [];
    
    for (const match of matches) {
      if (!seen.has(match.element)) {
        seen.add(match.element);
        unique.push(match);
      }
    }
    
    // 신뢰도 순으로 정렬
    return unique.sort((a, b) => b.confidence - a.confidence);
  }
}
```

#### 4.4.3 코드 생성기

```typescript
// src/lib/web-downloader/code-generator.ts

interface CodeChange {
  type: 'css' | 'jsx' | 'html';
  file: string;
  changes: Array<{
    action: 'add' | 'modify' | 'remove';
    selector?: string;
    property?: string;
    value?: any;
    code?: string;
  }>;
}

class CodeGenerator {
  /**
   * 파싱된 명령을 코드 변경으로 변환
   */
  generateChanges(
    command: ParsedCommand,
    targetElement: HTMLElement,
    projectPath: string
  ): CodeChange[] {
    const changes: CodeChange[] = [];
    
    switch (command.intent) {
      case 'remove':
        changes.push(...this.generateRemoveChanges(targetElement, projectPath));
        break;
      case 'modify':
        changes.push(...this.generateModifyChanges(command, targetElement, projectPath));
        break;
      case 'replace':
        changes.push(...this.generateReplaceChanges(command, targetElement, projectPath));
        break;
      case 'move':
        changes.push(...this.generateMoveChanges(command, targetElement, projectPath));
        break;
    }
    
    return changes;
  }
  
  /**
   * 요소 제거 변경 생성
   */
  private generateRemoveChanges(
    element: HTMLElement,
    projectPath: string
  ): CodeChange[] {
    const selector = this.generateSelector(element);
    
    return [{
      type: 'css',
      file: 'styles/components.css',
      changes: [{
        action: 'add',
        selector,
        property: 'display',
        value: 'none'
      }]
    }];
  }
  
  /**
   * 요소 수정 변경 생성
   */
  private generateModifyChanges(
    command: ParsedCommand,
    element: HTMLElement,
    projectPath: string
  ): CodeChange[] {
    const changes: CodeChange[] = [];
    const selector = this.generateSelector(element);
    
    const propertyEntity = command.entities.find(e => e.type === 'property');
    const valueEntity = command.entities.find(e => e.type === 'value');
    
    if (propertyEntity && valueEntity) {
      changes.push({
        type: 'css',
        file: 'styles/components.css',
        changes: [{
          action: 'modify',
          selector,
          property: this.normalizePropertyName(propertyEntity.value),
          value: this.normalizeValue(valueEntity.value)
        }]
      });
    }
    
    return changes;
  }
  
  /**
   * CSS 선택자 생성
   */
  private generateSelector(element: HTMLElement): string {
    // ID가 있으면 ID 선택자 사용
    if (element.id) {
      return `#${element.id}`;
    }
    
    // 클래스가 있으면 클래스 선택자 사용
    if (element.className) {
      const classes = element.className.split(' ').filter(c => c);
      if (classes.length > 0) {
        return `.${classes[0]}`;
      }
    }
    
    // 태그 이름 사용
    return element.tagName.toLowerCase();
  }
  
  /**
   * 속성 이름 정규화
   */
  private normalizePropertyName(name: string): string {
    const mapping: Record<string, string> = {
      'background': 'background-color',
      'bg': 'background-color',
      'font': 'font-family',
      'size': 'font-size'
    };
    
    return mapping[name.toLowerCase()] || name;
  }
  
  /**
   * 값 정규화
   */
  private normalizeValue(value: string): string {
    // 색상 이름을 hex로 변환
    const colorMap: Record<string, string> = {
      'blue': '#007bff',
      'red': '#dc3545',
      'green': '#28a745',
      'black': '#000000',
      'white': '#ffffff'
    };
    
    if (colorMap[value.toLowerCase()]) {
      return colorMap[value.toLowerCase()];
    }
    
    // 위치 키워드를 CSS 값으로 변환
    const positionMap: Record<string, string> = {
      'left': 'left',
      'right': 'right',
      'center': 'center'
    };
    
    if (positionMap[value.toLowerCase()]) {
      return positionMap[value.toLowerCase()];
    }
    
    return value;
  }
}
```

#### 4.4.4 자연어 UI 인터페이스

```typescript
// src/components/web-downloader/NaturalLanguageEditor.tsx

export function NaturalLanguageEditor({ projectPath }: { projectPath: string }) {
  const [command, setCommand] = useState('');
  const [parsedCommand, setParsedCommand] = useState<ParsedCommand | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  
  const parser = useMemo(() => new NLParser(), []);
  const detector = useMemo(() => new ElementDetector(), []);
  const generator = useMemo(() => new CodeGenerator(), []);
  
  const handleSubmit = async () => {
    setIsProcessing(true);
    
    try {
      // 1. 명령 파싱
      const parsed = parser.parse(command);
      setParsedCommand(parsed);
      
      // 2. 타겟 요소 찾기
      const targetEntity = parsed.entities.find(e => e.type === 'target');
      if (!targetEntity) {
        throw new Error('Target element not found');
      }
      
      const matches = detector.findElementByDescription(targetEntity.value);
      if (matches.length === 0) {
        throw new Error('No matching elements found');
      }
      
      const targetElement = matches[0].element;
      
      // 3. 코드 변경 생성
      const changes = generator.generateChanges(parsed, targetElement, projectPath);
      
      // 4. 미리보기 생성
      const previewHtml = await generatePreview(changes);
      setPreview(previewHtml);
      
    } catch (error) {
      console.error('Error processing command:', error);
    } finally {
      setIsProcessing(false);
    }
  };
  
  return (
    <div className="natural-language-editor">
      <div className="input-section">
        <textarea
          value={command}
          onChange={(e) => setCommand(e.target.value)}
          placeholder="예: 헤더를 고정하고 로고를 왼쪽으로 이동"
          rows={3}
        />
        <button onClick={handleSubmit} disabled={isProcessing}>
          {isProcessing ? '처리 중...' : '실행'}
        </button>
      </div>
      
      {parsedCommand && (
        <div className="parsed-command">
          <h3>파싱 결과</h3>
          <p>의도: {parsedCommand.intent}</p>
          <p>신뢰도: {(parsedCommand.confidence * 100).toFixed(0)}%</p>
          <ul>
            {parsedCommand.entities.map((entity, i) => (
              <li key={i}>
                {entity.type}: {entity.value} ({(entity.confidence * 100).toFixed(0)}%)
              </li>
            ))}
          </ul>
        </div>
      )}
      
      {preview && (
        <div className="preview-section">
          <h3>미리보기</h3>
          <iframe srcDoc={preview} />
        </div>
      )}
    </div>
  );
}
```

### 4.5 지원 명령 예시

| 명령 | 의도 | 예상 동작 |
|------|------|----------|
| "헤더 제거" | remove | 헤더 요소 숨기기 또는 삭제 |
| "로고를 왼쪽으로 이동" | move | 로고의 위치를 왼쪽으로 변경 |
| "버튼 색상을 파란색으로 변경" | modify | 버튼의 배경색을 파란색으로 변경 |
| "네비게이션을 고정" | modify | 네비게이션에 position: fixed 적용 |
| "카드 컴포넌트 추출" | extract | 카드 요소를 독립 컴포넌트로 추출 |

### 4.6 확장 가능성

- **다중 언어 지원**: 영어 외 다른 언어 지원
- **컨텍스트 이해**: 대화 맥락을 고려한 명령 해석
- **학습 기능**: 사용자 피드백을 통한 파서 개선
- **음성 입력**: 음성 명령 지원

---

## 결론

이 문서는 NCO Web Downloader 시스템의 4가지 미완성 기능에 대한 상세한 설계 제안을 제시했습니다:

1. **컴포넌트 단독 실행 및 미리보기 시스템**: 격리된 환경에서 컴포넌트를 독립적으로 실행하고 실시간으로 미리보기할 수 있는 시스템
2. **CI/CD 자동 빌드/배포 파이프라인**: 다운로드된 사이트를 자동으로 빌드하고 여러 플랫폼에 배포하는 파이프라인
3. **강화학습 기반 UI 지식 축적 시스템**: 사용자 피드백을 학습하여 더 나은 컴포넌트 추출 능력을 갖추는 시스템
4. **자연어 기반 UI 생성 인터페이스**: 자연어 명령으로 UI를 수정하거나 생성하는 인터페이스

각 시스템은 독립적으로 구현 가능하며, 함께 사용하면 더욱 강력한 기능을 제공할 수 있습니다.

---

**다음 단계:**

1. 각 시스템의 프로토타입 구현
2. 사용자 테스트 및 피드백 수집
3. 성능 최적화 및 개선
4. 문서화 및 API 정리
