/**
 * Real Browser Verifier
 * 실제 Chrome 브라우저를 CDP로 연결하여 시각 검증 수행
 *
 * 특징:
 * - Headless가 아닌 실제 브라우저 제어
 * - 기존 Chrome 세션에 연결 가능
 * - 사용자가 보는 것과 동일한 렌더링 결과
 *
 * 사용법:
 * 1. Chrome을 디버깅 모드로 실행: chrome --remote-debugging-port=9222
 * 2. RealBrowserVerifier.connect() 호출
 */

import { chromium, Browser, BrowserContext, Page } from 'playwright';

import { systemLogger } from '../logger';
export interface RealBrowserConfig {
  debuggingUrl?: string;
  debuggingPort?: number;
  launchIfNotRunning?: boolean;
  timeout?: number;
}

export interface VerificationResult {
  success: boolean;
  screenshot?: Buffer;
  url?: string;
  title?: string;
  error?: string;
  metrics?: {
    loadTime: number;
    domContentLoaded: number;
    firstPaint?: number;
  };
}

export interface ComparisonResult {
  match: boolean;
  similarity: number;
  screenshots: {
    original: Buffer;
    current: Buffer;
    diff?: Buffer;
  };
  details: {
    pixelsDifferent: number;
    totalPixels: number;
    threshold: number;
  };
}

const DEFAULT_CONFIG: Required<RealBrowserConfig> = {
  debuggingUrl: 'http://localhost:9222',
  debuggingPort: 9222,
  launchIfNotRunning: false,
  timeout: 30000,
};

/**
 * 실제 Chrome 브라우저 제어 클래스
 */
export class RealBrowserVerifier {
  private config: Required<RealBrowserConfig>;
  private browser: Browser | null = null;
  private isConnected = false;

  constructor(config: RealBrowserConfig = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Chrome 디버깅 포트 연결 확인
   */
  async isDebugPortAvailable(): Promise<boolean> {
    try {
      const response = await fetch(`${this.config.debuggingUrl}/json/version`);
      return response.ok;
    } catch {
      return false;
    }
  }

  /**
   * Chrome 버전 정보 조회
   */
  async getChromeVersion(): Promise<{
    browser: string;
    protocolVersion: string;
    userAgent: string;
    webSocketDebuggerUrl: string;
  } | null> {
    try {
      const response = await fetch(`${this.config.debuggingUrl}/json/version`);
      if (!response.ok) return null;
      return await response.json();
    } catch {
      return null;
    }
  }

  /**
   * 열려있는 탭 목록 조회
   */
  async getOpenTabs(): Promise<Array<{
    id: string;
    title: string;
    url: string;
    type: string;
    webSocketDebuggerUrl: string;
  }>> {
    try {
      const response = await fetch(`${this.config.debuggingUrl}/json/list`);
      if (!response.ok) return [];
      return await response.json();
    } catch {
      return [];
    }
  }

  /**
   * 실제 Chrome 브라우저에 연결
   */
  async connect(): Promise<void> {
    if (this.isConnected && this.browser) {
      systemLogger.info('[RealBrowserVerifier] Already connected');
      return;
    }

    // 디버깅 포트 확인
    const isAvailable = await this.isDebugPortAvailable();
    if (!isAvailable) {
      throw new Error(
        `Chrome debugging port not available at ${this.config.debuggingUrl}.\n` +
        `Start Chrome with: chrome --remote-debugging-port=${this.config.debuggingPort}`
      );
    }

    try {
      // CDP로 연결
      this.browser = await chromium.connectOverCDP(this.config.debuggingUrl, {
        timeout: this.config.timeout,
      });
      this.isConnected = true;

      const version = await this.getChromeVersion();
      systemLogger.info(`[RealBrowserVerifier] Connected to Chrome: ${version?.browser || 'unknown'}`);

      // 연결 해제 이벤트 핸들링
      this.browser.on('disconnected', () => {
        systemLogger.info('[RealBrowserVerifier] Browser disconnected');
        this.isConnected = false;
        this.browser = null;
      });
    } catch (error) {
      this.isConnected = false;
      throw new Error(`Failed to connect to Chrome: ${error}`);
    }
  }

  /**
   * 연결 해제
   */
  async disconnect(): Promise<void> {
    if (this.browser) {
      // connectOverCDP로 연결한 경우 close()는 브라우저를 종료하지 않음
      await this.browser.close();
      this.browser = null;
      this.isConnected = false;
      systemLogger.info('[RealBrowserVerifier] Disconnected from Chrome');
    }
  }

  /**
   * 현재 활성 페이지 가져오기
   */
  async getCurrentPage(): Promise<Page | null> {
    if (!this.browser) return null;

    const contexts = this.browser.contexts();
    if (contexts.length === 0) return null;

    const pages = contexts[0].pages();
    return pages.length > 0 ? pages[0] : null;
  }

  /**
   * 모든 페이지 가져오기
   */
  async getAllPages(): Promise<Page[]> {
    if (!this.browser) return [];

    const pages: Page[] = [];
    for (const context of this.browser.contexts()) {
      pages.push(...context.pages());
    }
    return pages;
  }

  /**
   * 특정 URL의 페이지 찾기
   */
  async findPageByUrl(urlPattern: string | RegExp): Promise<Page | null> {
    const pages = await this.getAllPages();

    for (const page of pages) {
      const url = page.url();
      if (typeof urlPattern === 'string') {
        if (url.includes(urlPattern)) return page;
      } else {
        if (urlPattern.test(url)) return page;
      }
    }
    return null;
  }

  /**
   * 새 탭 열기
   */
  async openNewTab(url?: string): Promise<Page> {
    if (!this.browser) {
      throw new Error('Not connected to browser');
    }

    const contexts = this.browser.contexts();
    const context = contexts.length > 0 ? contexts[0] : await this.browser.newContext();
    const page = await context.newPage();

    if (url) {
      await page.goto(url, { waitUntil: 'networkidle', timeout: this.config.timeout });
    }

    return page;
  }

  /**
   * 현재 페이지 스크린샷 캡처
   */
  async captureCurrentPage(options?: {
    fullPage?: boolean;
    selector?: string;
  }): Promise<VerificationResult> {
    const page = await this.getCurrentPage();
    if (!page) {
      return { success: false, error: 'No active page found' };
    }

    try {
      const startTime = Date.now();

      let screenshot: Buffer;
      if (options?.selector) {
        const element = page.locator(options.selector).first();
        await element.waitFor({ timeout: 5000 });
        screenshot = await element.screenshot();
      } else {
        screenshot = await page.screenshot({ fullPage: options?.fullPage ?? false });
      }

      const loadTime = Date.now() - startTime;

      return {
        success: true,
        screenshot,
        url: page.url(),
        title: await page.title(),
        metrics: {
          loadTime,
          domContentLoaded: loadTime,
        },
      };
    } catch (error) {
      return {
        success: false,
        error: `Screenshot failed: ${error}`,
        url: page.url(),
      };
    }
  }

  /**
   * URL로 이동 후 스크린샷
   */
  async navigateAndCapture(url: string, options?: {
    waitUntil?: 'load' | 'domcontentloaded' | 'networkidle';
    fullPage?: boolean;
    waitForSelector?: string;
    delay?: number;
  }): Promise<VerificationResult> {
    if (!this.browser) {
      return { success: false, error: 'Not connected to browser' };
    }

    let page = await this.getCurrentPage();
    if (!page) {
      page = await this.openNewTab();
    }

    try {
      const startTime = Date.now();

      await page.goto(url, {
        waitUntil: options?.waitUntil || 'networkidle',
        timeout: this.config.timeout,
      });

      const domContentLoaded = Date.now() - startTime;

      // 특정 요소 대기
      if (options?.waitForSelector) {
        await page.waitForSelector(options.waitForSelector, { timeout: 10000 });
      }

      // 추가 지연 (애니메이션 완료 대기)
      if (options?.delay) {
        await page.waitForTimeout(options.delay);
      }

      const screenshot = await page.screenshot({ fullPage: options?.fullPage ?? false });
      const loadTime = Date.now() - startTime;

      return {
        success: true,
        screenshot,
        url: page.url(),
        title: await page.title(),
        metrics: {
          loadTime,
          domContentLoaded,
        },
      };
    } catch (error) {
      return {
        success: false,
        error: `Navigation failed: ${error}`,
        url,
      };
    }
  }

  /**
   * 두 URL 시각 비교
   */
  async compareUrls(
    url1: string,
    url2: string,
    options?: {
      threshold?: number;
      fullPage?: boolean;
      delay?: number;
    }
  ): Promise<ComparisonResult> {
    const threshold = options?.threshold ?? 0.1;

    // 첫 번째 URL 캡처
    const result1 = await this.navigateAndCapture(url1, {
      fullPage: options?.fullPage,
      delay: options?.delay || 2000,
    });

    if (!result1.success || !result1.screenshot) {
      throw new Error(`Failed to capture ${url1}: ${result1.error}`);
    }

    // 두 번째 URL 캡처
    const result2 = await this.navigateAndCapture(url2, {
      fullPage: options?.fullPage,
      delay: options?.delay || 2000,
    });

    if (!result2.success || !result2.screenshot) {
      throw new Error(`Failed to capture ${url2}: ${result2.error}`);
    }

    // 픽셀 비교 (간단한 버전)
    const comparison = await this.compareBuffers(
      result1.screenshot,
      result2.screenshot,
      threshold
    );

    return {
      match: comparison.similarity >= (1 - threshold),
      similarity: comparison.similarity,
      screenshots: {
        original: result1.screenshot,
        current: result2.screenshot,
      },
      details: {
        pixelsDifferent: comparison.pixelsDifferent,
        totalPixels: comparison.totalPixels,
        threshold,
      },
    };
  }

  /**
   * 버퍼 비교 (간단한 픽셀 비교)
   */
  private async compareBuffers(
    buf1: Buffer,
    buf2: Buffer,
    _threshold: number
  ): Promise<{
    similarity: number;
    pixelsDifferent: number;
    totalPixels: number;
  }> {
    // PNG 디코딩을 위해 pngjs 사용
    const { PNG } = await import('pngjs');

    const img1 = PNG.sync.read(buf1);
    const img2 = PNG.sync.read(buf2);

    // 크기가 다르면 리사이즈 필요 (여기서는 간단히 처리)
    const width = Math.min(img1.width, img2.width);
    const height = Math.min(img1.height, img2.height);
    const totalPixels = width * height;

    let pixelsDifferent = 0;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx1 = (img1.width * y + x) << 2;
        const idx2 = (img2.width * y + x) << 2;

        const r1 = img1.data[idx1];
        const g1 = img1.data[idx1 + 1];
        const b1 = img1.data[idx1 + 2];

        const r2 = img2.data[idx2];
        const g2 = img2.data[idx2 + 1];
        const b2 = img2.data[idx2 + 2];

        // 색상 차이 계산
        const diff = Math.abs(r1 - r2) + Math.abs(g1 - g2) + Math.abs(b1 - b2);
        if (diff > 30) {
          // 임계값
          pixelsDifferent++;
        }
      }
    }

    const similarity = 1 - pixelsDifferent / totalPixels;

    return {
      similarity,
      pixelsDifferent,
      totalPixels,
    };
  }

  /**
   * 페이지에서 JavaScript 실행
   */
  async executeScript<T>(script: string): Promise<T | null> {
    const page = await this.getCurrentPage();
    if (!page) return null;

    return await page.evaluate(script) as T;
  }

  /**
   * 요소 클릭
   */
  async click(selector: string): Promise<boolean> {
    const page = await this.getCurrentPage();
    if (!page) return false;

    try {
      await page.click(selector, { timeout: 5000 });
      return true;
    } catch {
      return false;
    }
  }

  /**
   * 텍스트 입력
   */
  async fill(selector: string, text: string): Promise<boolean> {
    const page = await this.getCurrentPage();
    if (!page) return false;

    try {
      await page.fill(selector, text, { timeout: 5000 });
      return true;
    } catch {
      return false;
    }
  }

  /**
   * 스크롤
   */
  async scroll(options: { x?: number; y?: number; selector?: string }): Promise<void> {
    const page = await this.getCurrentPage();
    if (!page) return;

    if (options.selector) {
      await page.locator(options.selector).scrollIntoViewIfNeeded();
    } else {
      await page.evaluate(({ x, y }) => {
        window.scrollTo(x ?? 0, y ?? 0);
      }, { x: options.x, y: options.y });
    }
  }

  /**
   * 네트워크 요청 모니터링 시작
   */
  async startNetworkMonitoring(): Promise<{
    requests: Array<{ url: string; method: string; status?: number }>;
    stop: () => void;
  }> {
    const page = await this.getCurrentPage();
    if (!page) {
      throw new Error('No active page');
    }

    const requests: Array<{ url: string; method: string; status?: number }> = [];

    const onRequest = (request: { url: () => string; method: () => string }) => {
      requests.push({
        url: request.url(),
        method: request.method(),
      });
    };

    const onResponse = (response: { url: () => string; status: () => number }) => {
      const req = requests.find(r => r.url === response.url());
      if (req) {
        req.status = response.status();
      }
    };

    page.on('request', onRequest);
    page.on('response', onResponse);

    return {
      requests,
      stop: () => {
        page.off('request', onRequest);
        page.off('response', onResponse);
      },
    };
  }

  /**
   * 콘솔 메시지 모니터링
   */
  async startConsoleMonitoring(): Promise<{
    messages: Array<{ type: string; text: string }>;
    stop: () => void;
  }> {
    const page = await this.getCurrentPage();
    if (!page) {
      throw new Error('No active page');
    }

    const messages: Array<{ type: string; text: string }> = [];

    const onConsole = (msg: { type: () => string; text: () => string }) => {
      messages.push({
        type: msg.type(),
        text: msg.text(),
      });
    };

    page.on('console', onConsole);

    return {
      messages,
      stop: () => {
        page.off('console', onConsole);
      },
    };
  }

  /**
   * 연결 상태 확인
   */
  get connected(): boolean {
    return this.isConnected && this.browser !== null;
  }
}

/**
 * 싱글톤 인스턴스
 */
let instance: RealBrowserVerifier | null = null;

export function getRealBrowserVerifier(config?: RealBrowserConfig): RealBrowserVerifier {
  if (!instance) {
    instance = new RealBrowserVerifier(config);
  }
  return instance;
}

/**
 * Chrome 디버깅 모드 시작 명령어 생성
 */
export function getChromeDebugCommand(options?: {
  port?: number;
  userDataDir?: string;
  platform?: 'windows' | 'macos' | 'linux';
}): string {
  const port = options?.port ?? 9222;
  const platform = options?.platform ?? (process.platform === 'win32' ? 'windows' : process.platform === 'darwin' ? 'macos' : 'linux');

  const userDataDir = options?.userDataDir ?? (
    platform === 'windows' ? 'C:\\Temp\\ChromeDebug' :
    platform === 'macos' ? '/tmp/chrome-debug' :
    '/tmp/chrome-debug'
  );

  const commands: Record<string, string> = {
    windows: `"C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe" --remote-debugging-port=${port} --user-data-dir="${userDataDir}"`,
    macos: `"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --remote-debugging-port=${port} --user-data-dir="${userDataDir}"`,
    linux: `google-chrome --remote-debugging-port=${port} --user-data-dir="${userDataDir}"`,
  };

  return commands[platform];
}

export default RealBrowserVerifier;
