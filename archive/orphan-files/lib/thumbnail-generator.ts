/**
 * Thumbnail Generator
 *
 * 다운로드된 페이지 및 컴포넌트의 썸네일 생성
 * - HTML 파일을 iframe으로 렌더링 후 canvas로 캡처
 * - Base64 데이터 URL로 저장
 */

export interface ThumbnailOptions {
  width?: number;
  height?: number;
  quality?: number;
  format?: 'jpeg' | 'png' | 'webp';
}

const DEFAULT_OPTIONS: ThumbnailOptions = {
  width: 320,
  height: 200,
  quality: 0.7,
  format: 'jpeg',
};

/**
 * HTML 문자열에서 썸네일 생성
 * iframe을 사용하여 HTML을 렌더링하고 캡처
 */
export async function generateThumbnailFromHtml(
  html: string,
  options: ThumbnailOptions = {}
): Promise<string> {
  const opts = { ...DEFAULT_OPTIONS, ...options };

  return new Promise((resolve, reject) => {
    // 임시 iframe 생성
    const iframe = document.createElement('iframe');
    iframe.style.cssText = `
      position: fixed;
      left: -9999px;
      top: 0;
      width: ${opts.width! * 2}px;
      height: ${opts.height! * 2}px;
      border: none;
      background: white;
    `;

    const cleanup = () => {
      if (iframe.parentNode) {
        document.body.removeChild(iframe);
      }
    };

    iframe.onload = async () => {
      try {
        // 렌더링 대기
        await new Promise((r) => setTimeout(r, 500));

        // html2canvas 동적 import
        const html2canvas = await import('html2canvas').then((m) => m.default);

        const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
        if (!iframeDoc?.body) {
          throw new Error('Cannot access iframe document');
        }

        const canvas = await html2canvas(iframeDoc.body, {
          width: opts.width! * 2,
          height: opts.height! * 2,
          scale: 1,
          useCORS: true,
          allowTaint: true,
          backgroundColor: '#ffffff',
          logging: false,
        });

        // 리사이즈된 캔버스 생성
        const resizedCanvas = document.createElement('canvas');
        resizedCanvas.width = opts.width!;
        resizedCanvas.height = opts.height!;
        const ctx = resizedCanvas.getContext('2d');

        if (ctx) {
          ctx.drawImage(canvas, 0, 0, opts.width!, opts.height!);
          const mimeType = `image/${opts.format}`;
          const dataUrl = resizedCanvas.toDataURL(mimeType, opts.quality);
          cleanup();
          resolve(dataUrl);
        } else {
          throw new Error('Cannot get canvas context');
        }
      } catch (error) {
        cleanup();
        reject(error);
      }
    };

    iframe.onerror = () => {
      cleanup();
      reject(new Error('Failed to load iframe'));
    };

    document.body.appendChild(iframe);

    // iframe에 HTML 쓰기
    const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
    if (iframeDoc) {
      iframeDoc.open();
      iframeDoc.write(html);
      iframeDoc.close();
    } else {
      cleanup();
      reject(new Error('Cannot access iframe document'));
    }
  });
}

/**
 * URL에서 썸네일 생성 (서버 사이드)
 * 이 함수는 서버에서 Playwright를 사용하여 실행됨
 */
export async function generateThumbnailFromUrl(
  url: string,
  options: ThumbnailOptions = {}
): Promise<string> {
  const opts = { ...DEFAULT_OPTIONS, ...options };

  // API를 통해 서버에서 생성
  const response = await fetch('/api/downloader/thumbnail', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url, ...opts }),
  });

  if (!response.ok) {
    throw new Error('Failed to generate thumbnail');
  }

  const data = await response.json();
  return data.thumbnail;
}

/**
 * 파일 경로에서 썸네일 생성 (로컬 HTML 파일)
 */
export async function generateThumbnailFromFile(
  filePath: string,
  options: ThumbnailOptions = {}
): Promise<string> {
  const opts = { ...DEFAULT_OPTIONS, ...options };

  const response = await fetch('/api/downloader/thumbnail/file', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ filePath, ...opts }),
  });

  if (!response.ok) {
    throw new Error('Failed to generate thumbnail from file');
  }

  const data = await response.json();
  return data.thumbnail;
}

/**
 * 플레이스홀더 썸네일 생성
 * 실제 캡처가 불가능할 때 사용
 */
export function generatePlaceholderThumbnail(
  text: string = 'Preview',
  options: ThumbnailOptions = {}
): string {
  const opts = { ...DEFAULT_OPTIONS, ...options };

  const canvas = document.createElement('canvas');
  canvas.width = opts.width!;
  canvas.height = opts.height!;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // 배경
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(0, 0, opts.width!, opts.height!);

    // 그리드 패턴
    ctx.strokeStyle = '#374151';
    ctx.lineWidth = 1;
    const gridSize = 20;
    for (let x = 0; x < opts.width!; x += gridSize) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, opts.height!);
      ctx.stroke();
    }
    for (let y = 0; y < opts.height!; y += gridSize) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(opts.width!, y);
      ctx.stroke();
    }

    // 텍스트
    ctx.fillStyle = '#9ca3af';
    ctx.font = '14px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, opts.width! / 2, opts.height! / 2);

    return canvas.toDataURL(`image/${opts.format}`, opts.quality);
  }

  return '';
}

/**
 * SVG 아이콘 기반 플레이스홀더
 */
export function generateIconPlaceholder(
  iconType: 'globe' | 'code' | 'image' | 'file' = 'globe',
  options: ThumbnailOptions = {}
): string {
  const opts = { ...DEFAULT_OPTIONS, ...options };

  const icons: Record<string, string> = {
    globe: `<path d="M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2zm0 18c-4.411 0-8-3.589-8-8s3.589-8 8-8 8 3.589 8 8-3.589 8-8 8z"/><path d="M12 4c-1.5 0-3 2-3 8s1.5 8 3 8 3-2 3-8-1.5-8-3-8zm0 14c-.5 0-1-1.5-1-6s.5-6 1-6 1 1.5 1 6-.5 6-1 6z"/><path d="M4 12h16M12 4v16"/>`,
    code: `<path d="M9.4 16.6L4.8 12l4.6-4.6L8 6l-6 6 6 6 1.4-1.4zm5.2 0l4.6-4.6-4.6-4.6L16 6l6 6-6 6-1.4-1.4z"/>`,
    image: `<rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>`,
    file: `<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>`,
  };

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#6b7280" stroke-width="1.5">
      ${icons[iconType] || icons.globe}
    </svg>
  `;

  const svgDataUrl = `data:image/svg+xml,${encodeURIComponent(svg)}`;

  const canvas = document.createElement('canvas');
  canvas.width = opts.width!;
  canvas.height = opts.height!;
  const ctx = canvas.getContext('2d');

  return new Promise((resolve) => {
    if (ctx) {
      // 배경
      ctx.fillStyle = '#1f2937';
      ctx.fillRect(0, 0, opts.width!, opts.height!);

      const img = new Image();
      img.onload = () => {
        const iconSize = Math.min(opts.width!, opts.height!) * 0.4;
        const x = (opts.width! - iconSize) / 2;
        const y = (opts.height! - iconSize) / 2;
        ctx.drawImage(img, x, y, iconSize, iconSize);
        resolve(canvas.toDataURL(`image/${opts.format}`, opts.quality));
      };
      img.onerror = () => {
        resolve(generatePlaceholderThumbnail('Preview', opts));
      };
      img.src = svgDataUrl;
    } else {
      resolve('');
    }
  }) as unknown as string;
}

export default {
  generateThumbnailFromHtml,
  generateThumbnailFromUrl,
  generateThumbnailFromFile,
  generatePlaceholderThumbnail,
  generateIconPlaceholder,
};
