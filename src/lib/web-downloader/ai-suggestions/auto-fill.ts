/**
 * Auto-Fill Module - AI-based Content Generation
 *
 * 컴포넌트 props 자동 감지, 컨텍스트 기반 값 제안,
 * 이미지/텍스트 플레이스홀더 생성
 */

import type {
  PropValue,
  AutoFillResult,
  AutoFillRequest,
  AutoFillResponse,
} from './types';

import { systemLogger } from '../../logger';
// ============================================
// Constants
// ============================================

const NCO_API_BASE = 'http://localhost:6200';

// 플레이스홀더 이미지 서비스
const PLACEHOLDER_SERVICES = {
  picsum: (w: number, h: number) => `https://picsum.photos/${w}/${h}`,
  placeholder: (w: number, h: number) => `https://via.placeholder.com/${w}x${h}`,
  dummyimage: (w: number, h: number) => `https://dummyimage.com/${w}x${h}/cccccc/666666`,
};

// Lorem Ipsum 텍스트
const LOREM_SENTENCES = [
  'Lorem ipsum dolor sit amet, consectetur adipiscing elit.',
  'Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.',
  'Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris.',
  'Duis aute irure dolor in reprehenderit in voluptate velit esse cillum.',
  'Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia.',
];

const LOREM_WORDS = [
  'Lorem', 'ipsum', 'dolor', 'sit', 'amet', 'consectetur', 'adipiscing',
  'elit', 'sed', 'do', 'eiusmod', 'tempor', 'incididunt', 'labore',
];

// ============================================
// Auto-Fill Class
// ============================================

export class AutoFiller {
  private preferredProvider: string = 'gemini';

  constructor(options?: { provider?: string }) {
    if (options?.provider) {
      this.preferredProvider = options.provider;
    }
  }

  /**
   * 컴포넌트 자동 채우기
   */
  async autoFill(request: AutoFillRequest): Promise<AutoFillResponse> {
    const startTime = Date.now();

    // 1. Props 감지
    const detectedProps = this.detectProps(request.componentHtml);

    // 2. 값 생성
    const filledProps = await this.generateValues(detectedProps, request);

    // 3. HTML 업데이트
    const filledHtml = this.applyProps(request.componentHtml, filledProps);

    return {
      results: [
        {
          selector: this.extractRootSelector(request.componentHtml),
          props: filledProps,
          html: filledHtml,
        },
      ],
      filledHtml,
      processingTime: Date.now() - startTime,
      provider: 'local',
    };
  }

  /**
   * AI 기반 컨텍스트 인식 자동 채우기
   */
  async autoFillWithAI(request: AutoFillRequest): Promise<AutoFillResponse> {
    const startTime = Date.now();

    // 먼저 로컬 감지
    const detectedProps = this.detectProps(request.componentHtml);

    // AI에 컨텍스트 기반 값 요청
    try {
      const prompt = this.buildAIPrompt(request, detectedProps);

      const token = typeof import.meta !== 'undefined' && (import.meta as { env?: { VITE_NCO_API_TOKEN?: string } }).env?.VITE_NCO_API_TOKEN;
      const response = await fetch(`${NCO_API_BASE}/api/chat/individual`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          provider: this.preferredProvider,
          message: prompt,
          options: { maxTokens: 1000, temperature: 0.7 },
        }),
      });

      if (response.ok) {
        const data = await response.json();
        const aiValues = this.parseAIValues(data.response || data.message);

        // AI 값으로 props 업데이트
        const mergedProps = detectedProps.map((prop) => {
          const aiValue = aiValues[prop.name];
          if (aiValue) {
            return {
              ...prop,
              suggestedValue: aiValue,
              source: 'ai' as const,
              confidence: 0.9,
            };
          }
          return prop;
        });

        const filledHtml = this.applyProps(request.componentHtml, mergedProps);

        return {
          results: [
            {
              selector: this.extractRootSelector(request.componentHtml),
              props: mergedProps,
              html: filledHtml,
            },
          ],
          filledHtml,
          processingTime: Date.now() - startTime,
          provider: this.preferredProvider,
        };
      }
    } catch (error) {
      systemLogger.warn('[AutoFiller] AI auto-fill failed:', error);
    }

    // 폴백: 로컬 생성
    return this.autoFill(request);
  }

  /**
   * Props 감지
   */
  private detectProps(html: string): PropValue[] {
    const props: PropValue[] = [];
    const parser = new DOMParser();
    const doc = parser.parseFromString(`<div>${html}</div>`, 'text/html');
    const root = doc.body.firstElementChild;

    if (!root) return props;

    // 텍스트 콘텐츠 감지
    const textElements = root.querySelectorAll('h1, h2, h3, h4, h5, h6, p, span, a, button, label');
    let textIndex = 0;
    textElements.forEach((el) => {
      const text = el.textContent?.trim();
      if (text && text.length < 200) {
        props.push({
          name: `text_${textIndex++}`,
          type: 'text',
          currentValue: text,
          suggestedValue: this.generatePlaceholderText(text.length),
          confidence: 0.8,
          source: 'default',
        });
      }
    });

    // 이미지 감지
    const images = root.querySelectorAll('img');
    let imgIndex = 0;
    images.forEach((img) => {
      const src = img.getAttribute('src') || '';
      const width = img.getAttribute('width') || '400';
      const height = img.getAttribute('height') || '300';

      props.push({
        name: `image_${imgIndex++}`,
        type: 'image',
        currentValue: src,
        suggestedValue: this.generatePlaceholderImage(parseInt(width), parseInt(height)),
        confidence: 0.9,
        source: 'default',
      });
    });

    // 링크 감지
    const links = root.querySelectorAll('a[href]');
    let linkIndex = 0;
    links.forEach((a) => {
      const href = a.getAttribute('href') || '';
      if (!href.startsWith('#')) {
        props.push({
          name: `link_${linkIndex++}`,
          type: 'link',
          currentValue: href,
          suggestedValue: '#',
          confidence: 0.7,
          source: 'default',
        });
      }
    });

    // 색상 감지 (인라인 스타일)
    const elementsWithColor = root.querySelectorAll('[style*="color"]');
    let colorIndex = 0;
    elementsWithColor.forEach((el) => {
      const style = el.getAttribute('style') || '';
      const colorMatch = style.match(/(?:^|;)\s*color\s*:\s*([^;]+)/i);
      if (colorMatch) {
        props.push({
          name: `color_${colorIndex++}`,
          type: 'color',
          currentValue: colorMatch[1].trim(),
          suggestedValue: '#333333',
          confidence: 0.6,
          source: 'default',
        });
      }
    });

    return props;
  }

  /**
   * 값 생성
   */
  private async generateValues(
    props: PropValue[],
    request: AutoFillRequest
  ): Promise<PropValue[]> {
    return props.map((prop) => {
      if (request.options?.generateText === false && prop.type === 'text') {
        return prop;
      }
      if (request.options?.generateImages === false && prop.type === 'image') {
        return prop;
      }
      if (request.options?.generateLinks === false && prop.type === 'link') {
        return prop;
      }

      // 컨텍스트에서 값 찾기
      if (request.context?.existingContent) {
        const existing = request.context.existingContent[prop.name];
        if (existing) {
          return {
            ...prop,
            suggestedValue: existing,
            source: 'context' as const,
            confidence: 0.95,
          };
        }
      }

      return prop;
    });
  }

  /**
   * Props를 HTML에 적용
   */
  private applyProps(html: string, props: PropValue[]): string {
    const parser = new DOMParser();
    const doc = parser.parseFromString(`<div>${html}</div>`, 'text/html');
    const root = doc.body.firstElementChild;

    if (!root) return html;

    // 텍스트 적용
    const textProps = props.filter((p) => p.type === 'text');
    const textElements = root.querySelectorAll('h1, h2, h3, h4, h5, h6, p, span, a, button, label');
    textElements.forEach((el, i) => {
      if (textProps[i]) {
        el.textContent = textProps[i].suggestedValue;
      }
    });

    // 이미지 적용
    const imageProps = props.filter((p) => p.type === 'image');
    const images = root.querySelectorAll('img');
    images.forEach((img, i) => {
      if (imageProps[i]) {
        img.setAttribute('src', imageProps[i].suggestedValue);
      }
    });

    // 링크 적용
    const linkProps = props.filter((p) => p.type === 'link');
    const links = root.querySelectorAll('a[href]');
    let linkIndex = 0;
    links.forEach((a) => {
      const href = a.getAttribute('href') || '';
      if (!href.startsWith('#') && linkProps[linkIndex]) {
        a.setAttribute('href', linkProps[linkIndex].suggestedValue);
        linkIndex++;
      }
    });

    return root.innerHTML;
  }

  /**
   * 플레이스홀더 텍스트 생성
   */
  private generatePlaceholderText(length: number): string {
    if (length < 20) {
      // 짧은 텍스트 (제목, 버튼 등)
      const words: string[] = [];
      let currentLength = 0;
      while (currentLength < length && words.length < 4) {
        const word = LOREM_WORDS[Math.floor(Math.random() * LOREM_WORDS.length)];
        words.push(word);
        currentLength += word.length + 1;
      }
      return words.join(' ');
    } else if (length < 100) {
      // 중간 텍스트 (단락)
      return LOREM_SENTENCES[0];
    } else {
      // 긴 텍스트
      const count = Math.ceil(length / 50);
      return LOREM_SENTENCES.slice(0, Math.min(count, LOREM_SENTENCES.length)).join(' ');
    }
  }

  /**
   * 플레이스홀더 이미지 생성
   */
  private generatePlaceholderImage(width: number, height: number): string {
    return PLACEHOLDER_SERVICES.picsum(width || 400, height || 300);
  }

  /**
   * 루트 선택자 추출
   */
  private extractRootSelector(html: string): string {
    const parser = new DOMParser();
    const doc = parser.parseFromString(`<div>${html}</div>`, 'text/html');
    const el = doc.body.firstElementChild?.firstElementChild;

    if (!el) return 'div';

    const tag = el.tagName.toLowerCase();
    const id = el.id ? `#${el.id}` : '';
    const classes = Array.from(el.classList)
      .slice(0, 2)
      .map((c) => `.${c}`)
      .join('');

    return `${tag}${id}${classes}` || tag;
  }

  /**
   * AI 프롬프트 생성
   */
  private buildAIPrompt(request: AutoFillRequest, props: PropValue[]): string {
    const propList = props
      .map((p) => `- ${p.name} (${p.type}): 현재="${p.currentValue || '없음'}"`)
      .join('\n');

    return `다음 컴포넌트의 플레이스홀더 콘텐츠를 생성해주세요:

${request.componentName ? `컴포넌트: ${request.componentName}` : ''}
${request.context?.siteTheme ? `사이트 테마: ${request.context.siteTheme}` : ''}

감지된 Props:
${propList}

요청사항:
${request.options?.generateText !== false ? '- 텍스트 콘텐츠 생성' : ''}
${request.options?.generateImages !== false ? '- 이미지 URL 제안' : ''}
${request.options?.generateLinks !== false ? '- 링크 URL 제안' : ''}

JSON 형식으로 응답:
{
  "text_0": "제목 텍스트",
  "text_1": "본문 텍스트",
  "image_0": "https://example.com/image.jpg",
  "link_0": "https://example.com"
}`;
  }

  /**
   * AI 응답 파싱
   */
  private parseAIValues(text: string): Record<string, string> {
    try {
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
    } catch {
      // ignore
    }
    return {};
  }
}

// ============================================
// Quick Fill Functions
// ============================================

/**
 * 빠른 텍스트 플레이스홀더
 */
export function quickTextFill(length: number = 50): string {
  if (length < 20) {
    return LOREM_WORDS.slice(0, 3).join(' ');
  }
  return LOREM_SENTENCES[0].slice(0, length);
}

/**
 * 빠른 이미지 플레이스홀더
 */
export function quickImageFill(width: number = 400, height: number = 300): string {
  return PLACEHOLDER_SERVICES.picsum(width, height);
}

/**
 * 빠른 아바타 플레이스홀더
 */
export function quickAvatarFill(size: number = 100): string {
  return `https://i.pravatar.cc/${size}`;
}

/**
 * 빠른 아이콘 플레이스홀더
 */
export function quickIconFill(name: string = 'star'): string {
  return `https://api.iconify.design/lucide/${name}.svg`;
}

// ============================================
// Singleton Export
// ============================================

export const autoFiller = new AutoFiller();

export default AutoFiller;
