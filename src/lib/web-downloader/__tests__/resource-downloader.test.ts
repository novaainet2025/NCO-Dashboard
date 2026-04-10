/**
import { Type } from 'lucide-react';

 * Resource Downloader Tests
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { ResourceDownloader, ResourceType } from '../resource-downloader';

describe('ResourceDownloader', () => {
  let downloader: ResourceDownloader;

  beforeEach(() => {
    downloader = new ResourceDownloader({
      downloadDir: '/tmp/test-download',
      baseUrl: 'https://example.com',
      maxConcurrent: 5,
      timeout: 10000,
    });
  });

  describe('Resource Type Classification', () => {
    it('should classify image URLs correctly', () => {
      const imageUrls = [
        'https://example.com/image.png',
        'https://example.com/photo.jpg',
        'https://example.com/icon.svg',
        'https://example.com/graphic.webp',
      ];

      imageUrls.forEach((url) => {
        const resource = downloader['createResourceItem'](url, 'image');
        expect(resource.type).toBe('image');
        expect(resource.localPath).toContain('images/');
      });
    });

    it('should classify font URLs correctly', () => {
      const fontUrls = [
        'https://example.com/font.woff',
        'https://example.com/font.woff2',
        'https://example.com/font.ttf',
      ];

      fontUrls.forEach((url) => {
        const resource = downloader['createResourceItem'](url, 'font');
        expect(resource.type).toBe('font');
        expect(resource.localPath).toContain('fonts/');
      });
    });

    it('should classify stylesheet URLs correctly', () => {
      const cssUrls = ['https://example.com/style.css', 'https://example.com/theme.css'];

      cssUrls.forEach((url) => {
        const resource = downloader['createResourceItem'](url, 'stylesheet');
        expect(resource.type).toBe('stylesheet');
        expect(resource.localPath).toContain('css/');
      });
    });

    it('should classify script URLs correctly', () => {
      const scriptUrls = ['https://example.com/app.js', 'https://example.com/bundle.js'];

      scriptUrls.forEach((url) => {
        const resource = downloader['createResourceItem'](url, 'script');
        expect(resource.type).toBe('script');
        expect(resource.localPath).toContain('js/');
      });
    });

    it('should classify media URLs correctly', () => {
      const videoUrls = ['https://example.com/video.mp4', 'https://example.com/clip.webm'];

      videoUrls.forEach((url) => {
        const resource = downloader['createResourceItem'](url, 'video');
        expect(resource.type).toBe('video');
        expect(resource.localPath).toContain('videos/');
      });

      const audioUrls = ['https://example.com/audio.mp3', 'https://example.com/sound.wav'];

      audioUrls.forEach((url) => {
        const resource = downloader['createResourceItem'](url, 'audio');
        expect(resource.type).toBe('audio');
        expect(resource.localPath).toContain('audio/');
      });
    });
  });

  describe('URL Resolution', () => {
    it('should resolve relative URLs to absolute', () => {
      const resolved = downloader['resolveUrl']('/path/to/resource.png');
      expect(resolved).toBe('https://example.com/path/to/resource.png');
    });

    it('should keep absolute URLs unchanged', () => {
      const url = 'https://cdn.example.com/resource.png';
      const resolved = downloader['resolveUrl'](url);
      expect(resolved).toBe(url);
    });

    it('should handle protocol-relative URLs', () => {
      const url = '//cdn.example.com/resource.png';
      const resolved = downloader['resolveUrl'](url);
      expect(resolved).toContain('cdn.example.com/resource.png');
    });
  });

  describe('Local Path Generation', () => {
    it('should generate unique paths for different URLs', () => {
      const url1 = 'https://example.com/image1.png';
      const url2 = 'https://example.com/image2.png';

      const path1 = downloader['urlToLocalPath'](url1, 'image');
      const path2 = downloader['urlToLocalPath'](url2, 'image');

      expect(path1).not.toBe(path2);
    });

    it('should add extension if missing', () => {
      const url = 'https://example.com/image-without-ext';
      const localPath = downloader['urlToLocalPath'](url, 'image');

      expect(localPath).toMatch(/\.png$/);
    });

    it('should organize by type directory', () => {
      const types: ResourceType[] = ['image', 'font', 'stylesheet', 'script', 'video', 'audio'];
      const directories = ['images', 'fonts', 'css', 'js', 'videos', 'audio'];

      types.forEach((type, index) => {
        const url = `https://example.com/file.${type}`;
        const localPath = downloader['urlToLocalPath'](url, type);
        expect(localPath).toContain(directories[index]);
      });
    });
  });

  describe('Progress Tracking', () => {
    it('should calculate progress percentage correctly', () => {
      let progressCalled = false;
      let lastProgress: any;

      const downloaderWithProgress = new ResourceDownloader({
        downloadDir: '/tmp/test-download',
        baseUrl: 'https://example.com',
        onProgress: (progress) => {
          progressCalled = true;
          lastProgress = progress;
        },
      });

      downloaderWithProgress['updateProgress'](100, 25, 5, null);

      expect(progressCalled).toBe(true);
      expect(lastProgress.total).toBe(100);
      expect(lastProgress.completed).toBe(25);
      expect(lastProgress.failed).toBe(5);
      expect(lastProgress.percentage).toBe(30); // (25 + 5) / 100 * 100
    });
  });

  describe('Statistics', () => {
    it('should calculate correct statistics', () => {
      // Add mock resources
      const resources = [
        {
          type: 'image' as ResourceType,
          url: 'img1.png',
          localPath: 'images/img1.png',
          status: 'completed' as const,
          size: 1024,
        },
        {
          type: 'image' as ResourceType,
          url: 'img2.png',
          localPath: 'images/img2.png',
          status: 'completed' as const,
          size: 2048,
        },
        {
          type: 'font' as ResourceType,
          url: 'font.woff2',
          localPath: 'fonts/font.woff2',
          status: 'completed' as const,
          size: 512,
        },
        {
          type: 'script' as ResourceType,
          url: 'app.js',
          localPath: 'js/app.js',
          status: 'failed' as const,
        },
      ];

      resources.forEach((r) => {
        downloader['resources'].set(r.url, r);
      });

      const stats = downloader.getStats();

      expect(stats.total).toBe(4);
      expect(stats.byType.image).toBe(2);
      expect(stats.byType.font).toBe(1);
      expect(stats.byType.script).toBe(1);
      expect(stats.byStatus.completed).toBe(3);
      expect(stats.byStatus.failed).toBe(1);
      expect(stats.totalSize).toBe(3584); // 1024 + 2048 + 512
    });
  });

  describe('URL Hashing', () => {
    it('should generate consistent hashes for same URL', () => {
      const url = 'https://example.com/very/long/path/to/resource.png';
      const hash1 = downloader['hashUrl'](url);
      const hash2 = downloader['hashUrl'](url);

      expect(hash1).toBe(hash2);
    });

    it('should generate different hashes for different URLs', () => {
      const url1 = 'https://example.com/resource1.png';
      const url2 = 'https://example.com/resource2.png';

      const hash1 = downloader['hashUrl'](url1);
      const hash2 = downloader['hashUrl'](url2);

      expect(hash1).not.toBe(hash2);
    });
  });
});
