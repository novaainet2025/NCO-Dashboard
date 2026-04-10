/**
import { Map } from 'lucide-react';

 * AssetStorage - 자산 저장소 인터페이스 및 구현
 *
 * 추출된 자산을 영속적으로 저장하고 관리합니다.
 */

import type { UnifiedRegistryEntry, ExtractedAsset } from '../types/unified-asset';

// ============================================================================
// Storage Interface
// ============================================================================

export interface AssetStorage {
  // CRUD 작업
  save(entry: UnifiedRegistryEntry): Promise<void>;
  load(id: string): Promise<UnifiedRegistryEntry | null>;
  delete(id: string): Promise<boolean>;
  loadAll(): Promise<UnifiedRegistryEntry[]>;

  // 배치 작업
  saveBatch(entries: UnifiedRegistryEntry[]): Promise<number>;
  deleteBatch(ids: string[]): Promise<number>;

  // 인덱스 작업
  saveIndex(indexName: string, data: Map<string, Set<string>>): Promise<void>;
  loadIndex(indexName: string): Promise<Map<string, Set<string>>>;

  // 썸네일 작업
  saveThumbnail(assetId: string, data: Buffer | string): Promise<string>;
  loadThumbnail(path: string): Promise<Buffer | null>;

  // 유틸리티
  exists(id: string): Promise<boolean>;
  count(): Promise<number>;
  clear(): Promise<void>;
}

// ============================================================================
// In-Memory Storage (개발/테스트용)
// ============================================================================

export class InMemoryStorage implements AssetStorage {
  private entries: Map<string, UnifiedRegistryEntry> = new Map();
  private indices: Map<string, Map<string, Set<string>>> = new Map();
  private thumbnails: Map<string, Buffer> = new Map();

  async save(entry: UnifiedRegistryEntry): Promise<void> {
    this.entries.set(entry.asset.id, { ...entry });
  }

  async load(id: string): Promise<UnifiedRegistryEntry | null> {
    const entry = this.entries.get(id);
    return entry ? { ...entry } : null;
  }

  async delete(id: string): Promise<boolean> {
    return this.entries.delete(id);
  }

  async loadAll(): Promise<UnifiedRegistryEntry[]> {
    return Array.from(this.entries.values()).map(e => ({ ...e }));
  }

  async saveBatch(entries: UnifiedRegistryEntry[]): Promise<number> {
    let saved = 0;
    for (const entry of entries) {
      await this.save(entry);
      saved++;
    }
    return saved;
  }

  async deleteBatch(ids: string[]): Promise<number> {
    let deleted = 0;
    for (const id of ids) {
      if (await this.delete(id)) deleted++;
    }
    return deleted;
  }

  async saveIndex(indexName: string, data: Map<string, Set<string>>): Promise<void> {
    this.indices.set(indexName, new Map(data));
  }

  async loadIndex(indexName: string): Promise<Map<string, Set<string>>> {
    return this.indices.get(indexName) || new Map();
  }

  async saveThumbnail(assetId: string, data: Buffer | string): Promise<string> {
    const buffer = typeof data === 'string' ? Buffer.from(data, 'base64') : data;
    const path = `thumbnails/${assetId}.png`;
    this.thumbnails.set(path, buffer);
    return path;
  }

  async loadThumbnail(path: string): Promise<Buffer | null> {
    return this.thumbnails.get(path) || null;
  }

  async exists(id: string): Promise<boolean> {
    return this.entries.has(id);
  }

  async count(): Promise<number> {
    return this.entries.size;
  }

  async clear(): Promise<void> {
    this.entries.clear();
    this.indices.clear();
    this.thumbnails.clear();
  }
}

// ============================================================================
// LocalStorage-based Storage (브라우저용)
// ============================================================================

export class LocalStorageStorage implements AssetStorage {
  private prefix: string;

  constructor(prefix: string = 'nco_asset_') {
    this.prefix = prefix;
  }

  private getKey(id: string): string {
    return `${this.prefix}${id}`;
  }

  async save(entry: UnifiedRegistryEntry): Promise<void> {
    const key = this.getKey(entry.asset.id);
    localStorage.setItem(key, JSON.stringify(entry));
  }

  async load(id: string): Promise<UnifiedRegistryEntry | null> {
    const key = this.getKey(id);
    const data = localStorage.getItem(key);
    return data ? JSON.parse(data) : null;
  }

  async delete(id: string): Promise<boolean> {
    const key = this.getKey(id);
    if (localStorage.getItem(key)) {
      localStorage.removeItem(key);
      return true;
    }
    return false;
  }

  async loadAll(): Promise<UnifiedRegistryEntry[]> {
    const entries: UnifiedRegistryEntry[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith(this.prefix) && !key.includes('_index_') && !key.includes('_thumb_')) {
        const data = localStorage.getItem(key);
        if (data) {
          entries.push(JSON.parse(data));
        }
      }
    }
    return entries;
  }

  async saveBatch(entries: UnifiedRegistryEntry[]): Promise<number> {
    let saved = 0;
    for (const entry of entries) {
      await this.save(entry);
      saved++;
    }
    return saved;
  }

  async deleteBatch(ids: string[]): Promise<number> {
    let deleted = 0;
    for (const id of ids) {
      if (await this.delete(id)) deleted++;
    }
    return deleted;
  }

  async saveIndex(indexName: string, data: Map<string, Set<string>>): Promise<void> {
    const key = `${this.prefix}_index_${indexName}`;
    const serialized = Array.from(data.entries()).map(([k, v]) => [k, Array.from(v)]);
    localStorage.setItem(key, JSON.stringify(serialized));
  }

  async loadIndex(indexName: string): Promise<Map<string, Set<string>>> {
    const key = `${this.prefix}_index_${indexName}`;
    const data = localStorage.getItem(key);
    if (!data) return new Map();

    const parsed = JSON.parse(data);
    return new Map(parsed.map(([k, v]: [string, string[]]) => [k, new Set(v)]));
  }

  async saveThumbnail(assetId: string, data: Buffer | string): Promise<string> {
    const key = `${this.prefix}_thumb_${assetId}`;
    const base64 = typeof data === 'string' ? data : data.toString('base64');
    localStorage.setItem(key, base64);
    return key;
  }

  async loadThumbnail(path: string): Promise<Buffer | null> {
    const data = localStorage.getItem(path);
    return data ? Buffer.from(data, 'base64') : null;
  }

  async exists(id: string): Promise<boolean> {
    return localStorage.getItem(this.getKey(id)) !== null;
  }

  async count(): Promise<number> {
    let count = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith(this.prefix) && !key.includes('_index_') && !key.includes('_thumb_')) {
        count++;
      }
    }
    return count;
  }

  async clear(): Promise<void> {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith(this.prefix)) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach(key => localStorage.removeItem(key));
  }
}

// ============================================================================
// IndexedDB Storage (대용량 브라우저 저장소)
// ============================================================================

export class IndexedDBStorage implements AssetStorage {
  private dbName: string;
  private dbVersion: number;
  private db: IDBDatabase | null = null;

  constructor(dbName: string = 'nco_assets', dbVersion: number = 1) {
    this.dbName = dbName;
    this.dbVersion = dbVersion;
  }

  private async getDB(): Promise<IDBDatabase> {
    if (this.db) return this.db;

    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.dbVersion);

      request.onerror = () => reject(request.error);

      request.onsuccess = () => {
        this.db = request.result;
        resolve(this.db);
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;

        // Assets store
        if (!db.objectStoreNames.contains('assets')) {
          const store = db.createObjectStore('assets', { keyPath: 'asset.id' });
          store.createIndex('type', 'asset.type', { unique: false });
          store.createIndex('category', 'asset.category', { unique: false });
          store.createIndex('createdAt', 'createdAt', { unique: false });
        }

        // Indices store
        if (!db.objectStoreNames.contains('indices')) {
          db.createObjectStore('indices', { keyPath: 'name' });
        }

        // Thumbnails store
        if (!db.objectStoreNames.contains('thumbnails')) {
          db.createObjectStore('thumbnails', { keyPath: 'id' });
        }
      };
    });
  }

  async save(entry: UnifiedRegistryEntry): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('assets', 'readwrite');
      const store = tx.objectStore('assets');
      const request = store.put(entry);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  async load(id: string): Promise<UnifiedRegistryEntry | null> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('assets', 'readonly');
      const store = tx.objectStore('assets');
      const request = store.get(id);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  }

  async delete(id: string): Promise<boolean> {
    const db = await this.getDB();
    const exists = await this.exists(id);
    if (!exists) return false;

    return new Promise((resolve, reject) => {
      const tx = db.transaction('assets', 'readwrite');
      const store = tx.objectStore('assets');
      const request = store.delete(id);
      request.onsuccess = () => resolve(true);
      request.onerror = () => reject(request.error);
    });
  }

  async loadAll(): Promise<UnifiedRegistryEntry[]> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('assets', 'readonly');
      const store = tx.objectStore('assets');
      const request = store.getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async saveBatch(entries: UnifiedRegistryEntry[]): Promise<number> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('assets', 'readwrite');
      const store = tx.objectStore('assets');
      let saved = 0;

      for (const entry of entries) {
        const request = store.put(entry);
        request.onsuccess = () => saved++;
      }

      tx.oncomplete = () => resolve(saved);
      tx.onerror = () => reject(tx.error);
    });
  }

  async deleteBatch(ids: string[]): Promise<number> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('assets', 'readwrite');
      const store = tx.objectStore('assets');
      let deleted = 0;

      for (const id of ids) {
        const request = store.delete(id);
        request.onsuccess = () => deleted++;
      }

      tx.oncomplete = () => resolve(deleted);
      tx.onerror = () => reject(tx.error);
    });
  }

  async saveIndex(indexName: string, data: Map<string, Set<string>>): Promise<void> {
    const db = await this.getDB();
    const serialized = Array.from(data.entries()).map(([k, v]) => [k, Array.from(v)]);

    return new Promise((resolve, reject) => {
      const tx = db.transaction('indices', 'readwrite');
      const store = tx.objectStore('indices');
      const request = store.put({ name: indexName, data: serialized });
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  async loadIndex(indexName: string): Promise<Map<string, Set<string>>> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('indices', 'readonly');
      const store = tx.objectStore('indices');
      const request = store.get(indexName);
      request.onsuccess = () => {
        if (!request.result) {
          resolve(new Map());
          return;
        }
        const map = new Map<string, Set<string>>(
          request.result.data.map(([k, v]: [string, string[]]) => [k, new Set(v)] as [string, Set<string>])
        );
        resolve(map);
      };
      request.onerror = () => reject(request.error);
    });
  }

  async saveThumbnail(assetId: string, data: Buffer | string): Promise<string> {
    const db = await this.getDB();
    const base64 = typeof data === 'string' ? data : data.toString('base64');

    return new Promise((resolve, reject) => {
      const tx = db.transaction('thumbnails', 'readwrite');
      const store = tx.objectStore('thumbnails');
      const request = store.put({ id: assetId, data: base64 });
      request.onsuccess = () => resolve(assetId);
      request.onerror = () => reject(request.error);
    });
  }

  async loadThumbnail(path: string): Promise<Buffer | null> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('thumbnails', 'readonly');
      const store = tx.objectStore('thumbnails');
      const request = store.get(path);
      request.onsuccess = () => {
        if (!request.result) {
          resolve(null);
          return;
        }
        resolve(Buffer.from(request.result.data, 'base64'));
      };
      request.onerror = () => reject(request.error);
    });
  }

  async exists(id: string): Promise<boolean> {
    const entry = await this.load(id);
    return entry !== null;
  }

  async count(): Promise<number> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('assets', 'readonly');
      const store = tx.objectStore('assets');
      const request = store.count();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async clear(): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(['assets', 'indices', 'thumbnails'], 'readwrite');
      tx.objectStore('assets').clear();
      tx.objectStore('indices').clear();
      tx.objectStore('thumbnails').clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }
}

// ============================================================================
// Storage Factory
// ============================================================================

export type StorageType = 'memory' | 'localStorage' | 'indexedDB';

export function createStorage(type: StorageType = 'indexedDB'): AssetStorage {
  switch (type) {
    case 'memory':
      return new InMemoryStorage();
    case 'localStorage':
      return new LocalStorageStorage();
    case 'indexedDB':
      return new IndexedDBStorage();
    default:
      return new IndexedDBStorage();
  }
}

export default {
  InMemoryStorage,
  LocalStorageStorage,
  IndexedDBStorage,
  createStorage,
};
