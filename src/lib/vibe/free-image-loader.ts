import { vibeLogger } from '../logger';
/**
 * Free Image Loader for NCO Vibe Coding
 *
 * Integrates with FREE image APIs:
 * - Unsplash API (free tier: 50 req/hour)
 * - Pexels API (free: 200 req/hour)
 * - Pixabay API (free: 100 req/hour)
 *
 * Features:
 * - Search images by keyword
 * - Download and cache images locally
 * - Auto-fallback between providers
 * - Rate limiting to respect API limits
 *
 * @module vibe/free-image-loader
 */

// ============================================================================
// TYPES & INTERFACES
// ============================================================================

export interface ImageResult {
  id: string;
  url: string;
  thumbnailUrl: string;
  localPath?: string;
  source: 'unsplash' | 'pexels' | 'pixabay';
  photographer: string;
  photographerUrl?: string;
  width: number;
  height: number;
  description?: string;
  tags?: string[];
  downloadUrl?: string;
}

export interface FreeImageLoader {
  searchImages(query: string, count?: number): Promise<ImageResult[]>;
  downloadImage(url: string, filename: string): Promise<string>;
  getCachedImages(query: string): ImageResult[];
  clearCache(): void;
}

export interface ImageSearchOptions {
  query: string;
  count?: number;
  page?: number;
  orientation?: 'landscape' | 'portrait' | 'square';
  color?: string;
  providers?: Array<'unsplash' | 'pexels' | 'pixabay'>;
}

export interface RateLimitInfo {
  provider: string;
  remaining: number;
  limit: number;
  resetAt: number;
}

export interface ImageProviderConfig {
  unsplash?: {
    accessKey: string;
  };
  pexels?: {
    apiKey: string;
  };
  pixabay?: {
    apiKey: string;
  };
}

// ============================================================================
// RATE LIMITER
// ============================================================================

interface RateLimitBucket {
  count: number;
  resetAt: number;
  limit: number;
}

class ImageRateLimiter {
  private buckets: Map<string, RateLimitBucket> = new Map();

  private readonly limits: Record<string, { limit: number; windowMs: number }> = {
    unsplash: { limit: 50, windowMs: 60 * 60 * 1000 }, // 50/hour
    pexels: { limit: 200, windowMs: 60 * 60 * 1000 }, // 200/hour
    pixabay: { limit: 100, windowMs: 60 * 60 * 1000 }, // 100/hour
  };

  canMakeRequest(provider: string): boolean {
    const bucket = this.buckets.get(provider);
    const config = this.limits[provider];

    if (!config) return true;

    if (!bucket) {
      this.buckets.set(provider, {
        count: 0,
        resetAt: Date.now() + config.windowMs,
        limit: config.limit,
      });
      return true;
    }

    // Reset if window expired
    if (Date.now() > bucket.resetAt) {
      bucket.count = 0;
      bucket.resetAt = Date.now() + config.windowMs;
    }

    return bucket.count < bucket.limit;
  }

  recordRequest(provider: string): void {
    const bucket = this.buckets.get(provider);
    if (bucket) {
      bucket.count++;
    }
  }

  getRateLimitInfo(provider: string): RateLimitInfo | null {
    const bucket = this.buckets.get(provider);
    const config = this.limits[provider];

    if (!bucket || !config) return null;

    return {
      provider,
      remaining: Math.max(0, bucket.limit - bucket.count),
      limit: bucket.limit,
      resetAt: bucket.resetAt,
    };
  }

  getAllLimits(): RateLimitInfo[] {
    return Object.keys(this.limits).map(provider => {
      const info = this.getRateLimitInfo(provider);
      if (info) return info;

      const config = this.limits[provider];
      return {
        provider,
        remaining: config.limit,
        limit: config.limit,
        resetAt: Date.now() + config.windowMs,
      };
    });
  }
}

// ============================================================================
// IMAGE CACHE
// ============================================================================

interface CachedImage extends ImageResult {
  cachedAt: number;
  searchQuery: string;
}

class ImageCache {
  private cache: Map<string, CachedImage[]> = new Map();
  private localPaths: Map<string, string> = new Map();
  private readonly maxAge = 24 * 60 * 60 * 1000; // 24 hours

  add(query: string, images: ImageResult[]): void {
    const normalizedQuery = this.normalizeQuery(query);
    const cachedImages: CachedImage[] = images.map(img => ({
      ...img,
      cachedAt: Date.now(),
      searchQuery: normalizedQuery,
    }));

    const existing = this.cache.get(normalizedQuery) || [];
    // Deduplicate by id
    const merged = [...existing];
    for (const img of cachedImages) {
      if (!merged.some(m => m.id === img.id)) {
        merged.push(img);
      }
    }
    this.cache.set(normalizedQuery, merged);
  }

  get(query: string): ImageResult[] {
    const normalizedQuery = this.normalizeQuery(query);
    const cached = this.cache.get(normalizedQuery);

    if (!cached) return [];

    // Filter out expired entries
    const valid = cached.filter(img => Date.now() - img.cachedAt < this.maxAge);

    if (valid.length !== cached.length) {
      this.cache.set(normalizedQuery, valid);
    }

    return valid;
  }

  setLocalPath(imageId: string, localPath: string): void {
    this.localPaths.set(imageId, localPath);
  }

  getLocalPath(imageId: string): string | undefined {
    return this.localPaths.get(imageId);
  }

  clear(): void {
    this.cache.clear();
    this.localPaths.clear();
  }

  getStats(): { queries: number; images: number; localFiles: number } {
    let totalImages = 0;
    const cacheValues = Array.from(this.cache.values());
    for (const images of cacheValues) {
      totalImages += images.length;
    }
    return {
      queries: this.cache.size,
      images: totalImages,
      localFiles: this.localPaths.size,
    };
  }

  private normalizeQuery(query: string): string {
    return query.toLowerCase().trim().replace(/\s+/g, ' ');
  }
}

// ============================================================================
// PROVIDER ADAPTERS
// ============================================================================

interface UnsplashPhoto {
  id: string;
  urls: {
    raw: string;
    full: string;
    regular: string;
    small: string;
    thumb: string;
  };
  alt_description: string | null;
  description: string | null;
  width: number;
  height: number;
  user: {
    name: string;
    links: { html: string };
  };
  tags?: Array<{ title: string }>;
  links: {
    download: string;
    download_location: string;
  };
}

interface UnsplashSearchResponse {
  results: UnsplashPhoto[];
  total: number;
  total_pages: number;
}

interface PexelsPhoto {
  id: number;
  width: number;
  height: number;
  url: string;
  photographer: string;
  photographer_url: string;
  photographer_id: number;
  avg_color: string;
  src: {
    original: string;
    large2x: string;
    large: string;
    medium: string;
    small: string;
    portrait: string;
    landscape: string;
    tiny: string;
  };
  alt: string;
}

interface PexelsSearchResponse {
  total_results: number;
  page: number;
  per_page: number;
  photos: PexelsPhoto[];
}

interface PixabayHit {
  id: number;
  pageURL: string;
  type: string;
  tags: string;
  previewURL: string;
  previewWidth: number;
  previewHeight: number;
  webformatURL: string;
  webformatWidth: number;
  webformatHeight: number;
  largeImageURL: string;
  imageWidth: number;
  imageHeight: number;
  imageSize: number;
  views: number;
  downloads: number;
  collections: number;
  likes: number;
  comments: number;
  user_id: number;
  user: string;
  userImageURL: string;
}

interface PixabaySearchResponse {
  total: number;
  totalHits: number;
  hits: PixabayHit[];
}

async function searchUnsplash(
  query: string,
  count: number,
  accessKey: string,
  options?: { orientation?: string; page?: number }
): Promise<ImageResult[]> {
  const params = new URLSearchParams({
    query,
    per_page: String(Math.min(count, 30)),
    page: String(options?.page || 1),
  });

  if (options?.orientation) {
    params.set('orientation', options.orientation);
  }

  const response = await fetch(
    `https://api.unsplash.com/search/photos?${params}`,
    {
      headers: {
        Authorization: `Client-ID ${accessKey}`,
        'Accept-Version': 'v1',
      },
    }
  );

  if (!response.ok) {
    throw new Error(`Unsplash API error: ${response.status} ${response.statusText}`);
  }

  const data: UnsplashSearchResponse = await response.json();

  return data.results.map(photo => ({
    id: `unsplash-${photo.id}`,
    url: photo.urls.regular,
    thumbnailUrl: photo.urls.small,
    source: 'unsplash' as const,
    photographer: photo.user.name,
    photographerUrl: photo.user.links.html,
    width: photo.width,
    height: photo.height,
    description: photo.description || photo.alt_description || undefined,
    tags: photo.tags?.map(t => t.title),
    downloadUrl: photo.links.download,
  }));
}

async function searchPexels(
  query: string,
  count: number,
  apiKey: string,
  options?: { orientation?: string; page?: number; color?: string }
): Promise<ImageResult[]> {
  const params = new URLSearchParams({
    query,
    per_page: String(Math.min(count, 80)),
    page: String(options?.page || 1),
  });

  if (options?.orientation) {
    params.set('orientation', options.orientation);
  }

  if (options?.color) {
    params.set('color', options.color);
  }

  const response = await fetch(
    `https://api.pexels.com/v1/search?${params}`,
    {
      headers: {
        Authorization: apiKey,
      },
    }
  );

  if (!response.ok) {
    throw new Error(`Pexels API error: ${response.status} ${response.statusText}`);
  }

  const data: PexelsSearchResponse = await response.json();

  return data.photos.map(photo => ({
    id: `pexels-${photo.id}`,
    url: photo.src.large,
    thumbnailUrl: photo.src.medium,
    source: 'pexels' as const,
    photographer: photo.photographer,
    photographerUrl: photo.photographer_url,
    width: photo.width,
    height: photo.height,
    description: photo.alt || undefined,
    downloadUrl: photo.src.original,
  }));
}

async function searchPixabay(
  query: string,
  count: number,
  apiKey: string,
  options?: { orientation?: string; page?: number; colors?: string }
): Promise<ImageResult[]> {
  const params = new URLSearchParams({
    key: apiKey,
    q: query,
    per_page: String(Math.min(count, 200)),
    page: String(options?.page || 1),
    image_type: 'photo',
    safesearch: 'true',
  });

  if (options?.orientation) {
    params.set('orientation', options.orientation === 'square' ? 'all' : options.orientation);
  }

  if (options?.colors) {
    params.set('colors', options.colors);
  }

  const response = await fetch(
    `https://pixabay.com/api/?${params}`
  );

  if (!response.ok) {
    throw new Error(`Pixabay API error: ${response.status} ${response.statusText}`);
  }

  const data: PixabaySearchResponse = await response.json();

  return data.hits.map(hit => ({
    id: `pixabay-${hit.id}`,
    url: hit.largeImageURL,
    thumbnailUrl: hit.webformatURL,
    source: 'pixabay' as const,
    photographer: hit.user,
    width: hit.imageWidth,
    height: hit.imageHeight,
    description: hit.tags,
    tags: hit.tags.split(', '),
    downloadUrl: hit.largeImageURL,
  }));
}

// ============================================================================
// MAIN FREE IMAGE LOADER CLASS
// ============================================================================

export class FreeImageLoaderService implements FreeImageLoader {
  private config: ImageProviderConfig;
  private rateLimiter: ImageRateLimiter;
  private cache: ImageCache;
  private readonly providerPriority: Array<'unsplash' | 'pexels' | 'pixabay'> = [
    'pexels',  // Most generous (200/hour)
    'pixabay', // Second (100/hour)
    'unsplash', // Third (50/hour)
  ];

  constructor(config?: ImageProviderConfig) {
    this.config = config || {};
    this.rateLimiter = new ImageRateLimiter();
    this.cache = new ImageCache();
  }

  /**
   * Configure API keys for providers
   */
  setConfig(config: ImageProviderConfig): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Check if a provider is configured with API keys
   */
  isProviderConfigured(provider: 'unsplash' | 'pexels' | 'pixabay'): boolean {
    switch (provider) {
      case 'unsplash':
        return !!this.config.unsplash?.accessKey;
      case 'pexels':
        return !!this.config.pexels?.apiKey;
      case 'pixabay':
        return !!this.config.pixabay?.apiKey;
      default:
        return false;
    }
  }

  /**
   * Get list of available (configured & not rate-limited) providers
   */
  getAvailableProviders(): Array<'unsplash' | 'pexels' | 'pixabay'> {
    return this.providerPriority.filter(
      provider =>
        this.isProviderConfigured(provider) &&
        this.rateLimiter.canMakeRequest(provider)
    );
  }

  /**
   * Search images across all configured providers with auto-fallback
   */
  async searchImages(query: string, count: number = 10): Promise<ImageResult[]> {
    // Check cache first
    const cached = this.cache.get(query);
    if (cached.length >= count) {
      return cached.slice(0, count);
    }

    const results: ImageResult[] = [...cached];
    const needed = count - results.length;
    const providers = this.getAvailableProviders();

    if (providers.length === 0) {
      vibeLogger.warn('[FreeImageLoader] No providers available (unconfigured or rate-limited)');
      return results;
    }

    // Try providers in priority order
    for (const provider of providers) {
      if (results.length >= count) break;
      if (!this.rateLimiter.canMakeRequest(provider)) continue;

      try {
        const providerResults = await this.searchProvider(provider, query, needed);
        this.rateLimiter.recordRequest(provider);

        // Add new results that aren't already in results
        for (const img of providerResults) {
          if (!results.some(r => r.id === img.id)) {
            results.push(img);
          }
        }
      } catch (error) {
        vibeLogger.error(`[FreeImageLoader] ${provider} search failed:`, error);
        // Continue to next provider
      }
    }

    // Cache results
    if (results.length > cached.length) {
      this.cache.add(query, results);
    }

    return results.slice(0, count);
  }

  /**
   * Search with specific options
   */
  async searchWithOptions(options: ImageSearchOptions): Promise<ImageResult[]> {
    const {
      query,
      count = 10,
      page = 1,
      orientation,
      color,
      providers: preferredProviders,
    } = options;

    // Check cache first (basic query)
    if (page === 1 && !orientation && !color && !preferredProviders) {
      const cached = this.cache.get(query);
      if (cached.length >= count) {
        return cached.slice(0, count);
      }
    }

    const results: ImageResult[] = [];
    const providers = preferredProviders
      ? preferredProviders.filter(p => this.isProviderConfigured(p) && this.rateLimiter.canMakeRequest(p))
      : this.getAvailableProviders();

    for (const provider of providers) {
      if (results.length >= count) break;
      if (!this.rateLimiter.canMakeRequest(provider)) continue;

      try {
        const providerResults = await this.searchProviderWithOptions(
          provider,
          query,
          count - results.length,
          { page, orientation, color }
        );
        this.rateLimiter.recordRequest(provider);

        for (const img of providerResults) {
          if (!results.some(r => r.id === img.id)) {
            results.push(img);
          }
        }
      } catch (error) {
        vibeLogger.error(`[FreeImageLoader] ${provider} search failed:`, error);
      }
    }

    // Cache if basic query
    if (page === 1 && !orientation && !color && results.length > 0) {
      this.cache.add(query, results);
    }

    return results.slice(0, count);
  }

  /**
   * Download image and return local path
   * Note: This is meant to be called from the server-side plugin
   */
  async downloadImage(url: string, filename: string): Promise<string> {
    // This method is a placeholder - actual download happens in the Vite plugin
    // because it needs filesystem access
    throw new Error('downloadImage must be called via /api/images/download endpoint');
  }

  /**
   * Get cached images for a query
   */
  getCachedImages(query: string): ImageResult[] {
    return this.cache.get(query);
  }

  /**
   * Clear the image cache
   */
  clearCache(): void {
    this.cache.clear();
  }

  /**
   * Get cache statistics
   */
  getCacheStats(): { queries: number; images: number; localFiles: number } {
    return this.cache.getStats();
  }

  /**
   * Get rate limit information for all providers
   */
  getRateLimits(): RateLimitInfo[] {
    return this.rateLimiter.getAllLimits();
  }

  /**
   * Set local path for cached image
   */
  setLocalPath(imageId: string, localPath: string): void {
    this.cache.setLocalPath(imageId, localPath);
  }

  /**
   * Get local path for cached image
   */
  getLocalPath(imageId: string): string | undefined {
    return this.cache.getLocalPath(imageId);
  }

  // Private methods

  private async searchProvider(
    provider: 'unsplash' | 'pexels' | 'pixabay',
    query: string,
    count: number
  ): Promise<ImageResult[]> {
    switch (provider) {
      case 'unsplash':
        if (!this.config.unsplash?.accessKey) {
          throw new Error('Unsplash API key not configured');
        }
        return searchUnsplash(query, count, this.config.unsplash.accessKey);

      case 'pexels':
        if (!this.config.pexels?.apiKey) {
          throw new Error('Pexels API key not configured');
        }
        return searchPexels(query, count, this.config.pexels.apiKey);

      case 'pixabay':
        if (!this.config.pixabay?.apiKey) {
          throw new Error('Pixabay API key not configured');
        }
        return searchPixabay(query, count, this.config.pixabay.apiKey);

      default:
        throw new Error(`Unknown provider: ${provider}`);
    }
  }

  private async searchProviderWithOptions(
    provider: 'unsplash' | 'pexels' | 'pixabay',
    query: string,
    count: number,
    options: { page?: number; orientation?: string; color?: string }
  ): Promise<ImageResult[]> {
    switch (provider) {
      case 'unsplash':
        if (!this.config.unsplash?.accessKey) {
          throw new Error('Unsplash API key not configured');
        }
        return searchUnsplash(query, count, this.config.unsplash.accessKey, options);

      case 'pexels':
        if (!this.config.pexels?.apiKey) {
          throw new Error('Pexels API key not configured');
        }
        return searchPexels(query, count, this.config.pexels.apiKey, options);

      case 'pixabay':
        if (!this.config.pixabay?.apiKey) {
          throw new Error('Pixabay API key not configured');
        }
        return searchPixabay(query, count, this.config.pixabay.apiKey, {
          ...options,
          colors: options.color,
        });

      default:
        throw new Error(`Unknown provider: ${provider}`);
    }
  }
}

// ============================================================================
// SINGLETON INSTANCE
// ============================================================================

let imageLoaderInstance: FreeImageLoaderService | null = null;

/**
 * Get the singleton FreeImageLoader instance
 */
export function getFreeImageLoader(): FreeImageLoaderService {
  if (!imageLoaderInstance) {
    imageLoaderInstance = new FreeImageLoaderService();
  }
  return imageLoaderInstance;
}

/**
 * Initialize FreeImageLoader with API keys
 */
export function initFreeImageLoader(config: ImageProviderConfig): FreeImageLoaderService {
  const loader = getFreeImageLoader();
  loader.setConfig(config);
  return loader;
}

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Generate a safe filename from a URL
 */
export function generateImageFilename(url: string, imageId: string): string {
  try {
    const urlObj = new URL(url);
    const ext = urlObj.pathname.split('.').pop()?.toLowerCase() || 'jpg';
    const validExt = ['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext) ? ext : 'jpg';
    const safeId = imageId.replace(/[^a-zA-Z0-9-_]/g, '_');
    return `${safeId}.${validExt}`;
  } catch {
    return `${imageId.replace(/[^a-zA-Z0-9-_]/g, '_')}.jpg`;
  }
}

/**
 * Generate attribution text for an image
 */
export function generateAttribution(image: ImageResult): string {
  const sourceNames = {
    unsplash: 'Unsplash',
    pexels: 'Pexels',
    pixabay: 'Pixabay',
  };

  const sourceName = sourceNames[image.source];

  if (image.photographerUrl) {
    return `Photo by [${image.photographer}](${image.photographerUrl}) on [${sourceName}](https://${image.source}.com)`;
  }

  return `Photo by ${image.photographer} on ${sourceName}`;
}

/**
 * Check if API keys are configured from environment
 */
export function getConfigFromEnv(): ImageProviderConfig {
  const config: ImageProviderConfig = {};

  // Check for Unsplash
  const unsplashKey = typeof process !== 'undefined'
    ? process.env.UNSPLASH_ACCESS_KEY || process.env.VITE_UNSPLASH_ACCESS_KEY
    : undefined;
  if (unsplashKey) {
    config.unsplash = { accessKey: unsplashKey };
  }

  // Check for Pexels
  const pexelsKey = typeof process !== 'undefined'
    ? process.env.PEXELS_API_KEY || process.env.VITE_PEXELS_API_KEY
    : undefined;
  if (pexelsKey) {
    config.pexels = { apiKey: pexelsKey };
  }

  // Check for Pixabay
  const pixabayKey = typeof process !== 'undefined'
    ? process.env.PIXABAY_API_KEY || process.env.VITE_PIXABAY_API_KEY
    : undefined;
  if (pixabayKey) {
    config.pixabay = { apiKey: pixabayKey };
  }

  return config;
}

// ============================================================================
// EXPORTS
// ============================================================================

export default FreeImageLoaderService;
