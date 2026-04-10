/**
 * NCO Centralization Plugin
 *
 * DI 컨테이너 및 서비스 격리 플러그인
 *
 * @module plugin-system/plugins/nco-centralization
 * @version 1.0.0
 */

import { createPlugin } from '../../plugin-helpers';
import type { PluginContext } from '../../types';
import {
  NCOContainer,
  ContainerBuilder,
  getGlobalContainer,
  setGlobalContainer,
  resetGlobalContainer,
} from './container';
import { SERVICE_IDENTIFIERS } from './types';

// Re-export types and utilities
export * from './types';
export * from './container';

/**
 * NCO Centralization Plugin API
 */
interface NCOCentralizationAPI {
  [key: string]: (...args: any[]) => any;

  /** 글로벌 컨테이너 가져오기 */
  getContainer(): NCOContainer;

  /** 새 컨테이너 빌더 생성 */
  createBuilder(): ContainerBuilder;

  /** 서비스 해결 */
  resolve<T>(identifier: symbol | string): Promise<T>;

  /** 서비스 존재 확인 */
  has(identifier: symbol | string): boolean;

  /** 서비스 식별자 목록 */
  getIdentifiers(): typeof SERVICE_IDENTIFIERS;
}

/**
 * NCO 중앙화 플러그인
 *
 * - DI 컨테이너 제공
 * - 서비스 격리 관리
 * - 워크스페이스별 컨테이너 지원
 */
export const ncoCentralizationPlugin = createPlugin({
  metadata: {
    id: 'nco-centralization',
    name: 'NCO Centralization',
    version: '1.0.0',
    description: 'DI 컨테이너 및 서비스 격리 시스템',
    category: 'core',
    author: 'NCO Team',
    tags: ['di', 'container', 'isolation', 'centralization'],
  },

  defaultConfig: {
    enabled: true,
    settings: {
      enableWorkspaceIsolation: true,
      defaultScope: 'singleton',
    },
    priority: 1, // 최우선 로드
    autoStart: true,
  },

  onLoad: async (ctx: PluginContext) => {
    ctx.logger.info('NCO Centralization plugin loading...');

    // 글로벌 컨테이너 초기화
    const container = new NCOContainer();
    setGlobalContainer(container);

    // 컨테이너를 플러그인 스토리지에 저장
    await ctx.storage.set('container', 'initialized');

    ctx.logger.info('Global container initialized');
  },

  onUnload: async (ctx: PluginContext) => {
    ctx.logger.info('NCO Centralization plugin unloading...');

    // 글로벌 컨테이너 정리
    await resetGlobalContainer();
    await ctx.storage.clear();

    ctx.logger.info('Global container disposed');
  },

  onEnable: async (ctx: PluginContext) => {
    ctx.logger.info('NCO Centralization plugin enabled');

    // 이벤트 발행
    ctx.events.emit('container:ready', {
      identifiers: Object.keys(SERVICE_IDENTIFIERS),
    });
  },

  onDisable: async (ctx: PluginContext) => {
    ctx.logger.info('NCO Centralization plugin disabled');

    ctx.events.emit('container:disabled', {});
  },

  getAPI: (ctx: PluginContext): NCOCentralizationAPI => {
    return {
      getContainer: () => getGlobalContainer(),

      createBuilder: () => new ContainerBuilder(),

      resolve: async <T>(identifier: symbol | string): Promise<T> => {
        const container = getGlobalContainer();
        return container.resolve<T>(identifier);
      },

      has: (identifier: symbol | string): boolean => {
        const container = getGlobalContainer();
        return container.has(identifier);
      },

      getIdentifiers: () => SERVICE_IDENTIFIERS,
    };
  },
});

export default ncoCentralizationPlugin;
