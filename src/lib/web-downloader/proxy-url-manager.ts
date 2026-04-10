export class ProxyUrlManager {
  /**
   * Generates a proxy URL for a given asset.
   * 
   * Strategies:
   * 1. If taskId is provided and URL is relative -> /api/downloader/preview/{taskId}/{url}
   * 2. If URL is absolute (http/https) -> /api/proxy?url={encodedUrl}
   * 3. If URL is data URI or anchor -> return as is
   * 
   * @param url The original URL (relative or absolute)
   * @param taskId Optional taskId for local asset resolution
   */
  static getAssetProxyUrl(url: string, taskId?: string): string {
    if (!url) return '';
    
    // Pass through data URIs, anchors, and blob URLs
    if (url.startsWith('data:') || url.startsWith('#') || url.startsWith('blob:') || url.startsWith('mailto:') || url.startsWith('tel:')) {
      return url;
    }
    
    // 1. If it's a local asset for a specific task (and not absolute)
    if (taskId && !this.isAbsolute(url)) {
      // Clean up the path: remove leading ./ or /
      const cleanPath = url.replace(/^\.?\//, '');
      return `/api/downloader/preview/${taskId}/${cleanPath}`;
    }
    
    // 2. If it's an external absolute URL
    if (this.isAbsolute(url)) {
      return `/api/proxy?url=${encodeURIComponent(url)}`;
    }
    
    // Fallback: return original if we can't process it (shouldn't happen for relative URLs if taskId is missing, but safe fallback)
    return url;
  }
  
  /**
   * Rewrites content (HTML/CSS) to use proxy URLs.
   * This is a simple regex-based replacer. For robust HTML parsing, use cheerio.
   */
  static rewriteContent(content: string, taskId?: string): string {
    // Rewrite CSS url(...)
    let rewritten = content.replace(/url\(['"]?([^'"()]+)['"]?\)/g, (match, url) => {
      return `url("${this.getAssetProxyUrl(url, taskId)}")`;
    });

    // Rewrite HTML attributes src="..." and href="..."
    rewritten = rewritten.replace(/(src|href)=["']([^"']+)["']/g, (match, attr, url) => {
      return `${attr}="${this.getAssetProxyUrl(url, taskId)}"`;
    });

    return rewritten;
  }

  private static isAbsolute(url: string): boolean {
    return /^https?:\/\//i.test(url) || url.startsWith('//');
  }
}
