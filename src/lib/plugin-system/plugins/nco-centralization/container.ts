/**
 * NCO DI Container
 *
 * 의존성 주입 컨테이너 구현
 *
 * @module plugin-system/plugins/nco-centralization/container
 * @version 1.0.0
 */

import type {
  IContainer,
  IService,
  ServiceIdentifier,
  ServiceFactory,
  ServiceScope,
  ServiceRegistration,
} from './types';

import { pluginLogger } from '../../logger';
// ============================================================================
// Service Entry
// ============================================================================

interface ServiceEntry<T = unknown> {
  registration: ServiceRegistration<T>;
  instance?: T;
  creating?: Promise<T>;
}

// ============================================================================
// DI Container Implementation
// ============================================================================

/**
 * NCO DI Container
 *
 * 서비스 등록, 해결, 생명주기 관리
 */
export class NCOContainer implements IContainer {
  private services = new Map<string | symbol, ServiceEntry>();
  private scopedInstances = new Map<string | symbol, unknown>();
  private parent?: NCOContainer;
  private disposed = false;

  constructor(parent?: NCOContainer) {
    this.parent = parent;
  }

  /**
   * 서비스 등록
   */
  register<T>(registration: ServiceRegistration<T>): void {
    this.ensureNotDisposed();

    const key = this.getKey(registration.identifier);
    this.services.set(key, { registration: registration as ServiceRegistration<unknown> });
  }

  /**
   * 서비스 해결 (비동기)
   */
  async resolve<T>(identifier: ServiceIdentifier | string): Promise<T> {
    this.ensureNotDisposed();

    const key = this.getKey(identifier);
    const entry = this.findEntry<T>(key);

    if (!entry) {
      throw new Error(`Service not found: ${String(identifier)}`);
    }

    return this.getInstance<T>(key, entry);
  }

  /**
   * 서비스 동기 해결 (싱글톤만)
   */
  resolveSync<T>(identifier: ServiceIdentifier | string): T | null {
    this.ensureNotDisposed();

    const key = this.getKey(identifier);
    const entry = this.findEntry<T>(key);

    if (!entry || !entry.instance) {
      return null;
    }

    return entry.instance as T;
  }

  /**
   * 서비스 존재 확인
   */
  has(identifier: ServiceIdentifier | string): boolean {
    const key = this.getKey(identifier);
    return this.services.has(key) || (this.parent?.has(identifier) ?? false);
  }

  /**
   * 태그로 서비스 조회
   */
  async resolveByTag<T>(tag: string): Promise<T[]> {
    this.ensureNotDisposed();

    const results: T[] = [];

    for (const [key, entry] of this.services.entries()) {
      if (entry.registration.tags?.includes(tag)) {
        const instance = await this.getInstance<T>(key, entry as ServiceEntry<T>);
        results.push(instance);
      }
    }

    // Parent container의 태그 서비스도 포함
    if (this.parent) {
      const parentResults = await this.parent.resolveByTag<T>(tag);
      results.push(...parentResults);
    }

    return results;
  }

  /**
   * 새 스코프 생성
   */
  createScope(): IContainer {
    return new NCOContainer(this);
  }

  /**
   * 컨테이너 dispose
   */
  async dispose(): Promise<void> {
    if (this.disposed) return;

    this.disposed = true;

    // 모든 인스턴스 dispose (역순)
    const entries = Array.from(this.services.entries()).reverse();

    for (const [, entry] of entries) {
      if (entry.instance && this.isDisposable(entry.instance)) {
        try {
          await entry.instance.dispose();
        } catch (error) {
          pluginLogger.error('Error disposing service:', error);
        }
      }
    }

    // Scoped 인스턴스 dispose
    for (const instance of this.scopedInstances.values()) {
      if (this.isDisposable(instance)) {
        try {
          await instance.dispose();
        } catch (error) {
          pluginLogger.error('Error disposing scoped service:', error);
        }
      }
    }

    this.services.clear();
    this.scopedInstances.clear();
  }

  // ============================================================================
  // Private Methods
  // ============================================================================

  private getKey(identifier: ServiceIdentifier | string): string | symbol {
    return typeof identifier === 'symbol' ? identifier : String(identifier);
  }

  private findEntry<T>(key: string | symbol): ServiceEntry<T> | undefined {
    const entry = this.services.get(key) as ServiceEntry<T> | undefined;
    if (entry) return entry;

    // Parent에서 찾기
    if (this.parent) {
      return this.parent.findEntry<T>(key);
    }

    return undefined;
  }

  private async getInstance<T>(key: string | symbol, entry: ServiceEntry<T>): Promise<T> {
    const { registration } = entry;

    switch (registration.scope) {
      case 'singleton':
        return this.getSingleton<T>(key, entry);

      case 'transient':
        return this.createInstance<T>(registration.factory);

      case 'scoped':
        return this.getScoped<T>(key, entry);

      default:
        throw new Error(`Unknown scope: ${registration.scope}`);
    }
  }

  private async getSingleton<T>(key: string | symbol, entry: ServiceEntry<T>): Promise<T> {
    // 이미 인스턴스가 있으면 반환
    if (entry.instance !== undefined) {
      return entry.instance;
    }

    // 생성 중이면 대기
    if (entry.creating) {
      return entry.creating;
    }

    // 새로 생성
    entry.creating = this.createInstance<T>(entry.registration.factory);

    try {
      const instance = await entry.creating;
      entry.instance = instance;

      // Initialize if available
      if (this.isInitializable(instance)) {
        await instance.initialize();
      }

      return instance;
    } finally {
      entry.creating = undefined;
    }
  }

  private async getScoped<T>(key: string | symbol, entry: ServiceEntry<T>): Promise<T> {
    // 현재 스코프에서 찾기
    const existing = this.scopedInstances.get(key);
    if (existing !== undefined) {
      return existing as T;
    }

    // 새로 생성
    const instance = await this.createInstance<T>(entry.registration.factory);
    this.scopedInstances.set(key, instance);

    // Initialize if available
    if (this.isInitializable(instance)) {
      await instance.initialize();
    }

    return instance;
  }

  private async createInstance<T>(factory: ServiceFactory<T>): Promise<T> {
    const result = factory(this);
    return result instanceof Promise ? result : result;
  }

  private isDisposable(instance: unknown): instance is IService & { dispose(): Promise<void> } {
    return (
      instance !== null &&
      typeof instance === 'object' &&
      'dispose' in instance &&
      typeof instance.dispose === 'function'
    );
  }

  private isInitializable(
    instance: unknown
  ): instance is IService & { initialize(): Promise<void> } {
    return (
      instance !== null &&
      typeof instance === 'object' &&
      'initialize' in instance &&
      typeof instance.initialize === 'function'
    );
  }

  private ensureNotDisposed(): void {
    if (this.disposed) {
      throw new Error('Container has been disposed');
    }
  }
}

// ============================================================================
// Container Builder
// ============================================================================

/**
 * 컨테이너 빌더
 *
 * 플루언트 API로 서비스 등록
 */
export class ContainerBuilder {
  private registrations: ServiceRegistration<unknown>[] = [];

  /**
   * 싱글톤 서비스 등록
   */
  addSingleton<T>(
    identifier: ServiceIdentifier | string,
    factory: ServiceFactory<T>,
    tags?: string[]
  ): ContainerBuilder {
    this.registrations.push({
      identifier,
      factory: factory as ServiceFactory<unknown>,
      scope: 'singleton',
      tags,
    });
    return this;
  }

  /**
   * Transient 서비스 등록
   */
  addTransient<T>(
    identifier: ServiceIdentifier | string,
    factory: ServiceFactory<T>,
    tags?: string[]
  ): ContainerBuilder {
    this.registrations.push({
      identifier,
      factory: factory as ServiceFactory<unknown>,
      scope: 'transient',
      tags,
    });
    return this;
  }

  /**
   * Scoped 서비스 등록
   */
  addScoped<T>(
    identifier: ServiceIdentifier | string,
    factory: ServiceFactory<T>,
    tags?: string[]
  ): ContainerBuilder {
    this.registrations.push({
      identifier,
      factory: factory as ServiceFactory<unknown>,
      scope: 'scoped',
      tags,
    });
    return this;
  }

  /**
   * 컨테이너 빌드
   */
  build(): NCOContainer {
    const container = new NCOContainer();

    for (const registration of this.registrations) {
      container.register(registration);
    }

    return container;
  }
}

// ============================================================================
// Global Container
// ============================================================================

let globalContainer: NCOContainer | null = null;

/**
 * 글로벌 컨테이너 가져오기
 */
export function getGlobalContainer(): NCOContainer {
  if (!globalContainer) {
    globalContainer = new NCOContainer();
  }
  return globalContainer;
}

/**
 * 글로벌 컨테이너 설정
 */
export function setGlobalContainer(container: NCOContainer): void {
  globalContainer = container;
}

/**
 * 글로벌 컨테이너 리셋
 */
export async function resetGlobalContainer(): Promise<void> {
  if (globalContainer) {
    await globalContainer.dispose();
    globalContainer = null;
  }
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * 서비스 데코레이터용 타입
 */
export type ServiceDecorator<T> = (
  target: new (...args: unknown[]) => T,
  context: ClassDecoratorContext
) => void;

/**
 * 서비스 등록 헬퍼
 */
export function registerService<T>(
  container: IContainer,
  identifier: ServiceIdentifier | string,
  factory: ServiceFactory<T>,
  scope: ServiceScope = 'singleton',
  tags?: string[]
): void {
  container.register({
    identifier,
    factory: factory as ServiceFactory<unknown>,
    scope,
    tags,
  });
}
