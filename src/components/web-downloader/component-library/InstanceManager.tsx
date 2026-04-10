/**
 * Instance Manager Component
 *
 * 컴포넌트 인스턴스 관리
 * - 인스턴스별 오버라이드 설정
 * - 원본 컴포넌트와 연동
 * - 일괄 업데이트
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  Layers,
  Link,
  Unlink,
  RefreshCw,
  Settings,
  Trash2,
  Copy,
  ChevronRight,
  ChevronDown,
  RotateCcw,
  Edit3,
  Check,
  X,
  AlertCircle,
} from 'lucide-react';
import type { StoredComponent, ComponentInstance, InstanceOverride } from '@/types/component-system';

interface InstanceManagerProps {
  componentId: string;
  instances: ComponentInstance[];
  originalComponent: StoredComponent;
  onUpdateInstance: (instanceId: string, updates: Partial<ComponentInstance>) => void;
  onDeleteInstance: (instanceId: string) => void;
  onDuplicateInstance: (instanceId: string) => void;
  onSyncWithOriginal: (instanceId: string) => void;
  onDetachFromOriginal: (instanceId: string) => void;
}

export function InstanceManager({
  componentId,
  instances,
  originalComponent,
  onUpdateInstance,
  onDeleteInstance,
  onDuplicateInstance,
  onSyncWithOriginal,
  onDetachFromOriginal,
}: InstanceManagerProps) {
  const [expandedInstances, setExpandedInstances] = useState<Set<string>>(new Set());
  const [editingOverride, setEditingOverride] = useState<{ instanceId: string; index: number } | null>(null);
  const [newOverrideValue, setNewOverrideValue] = useState('');

  // 인스턴스 확장/축소 토글
  const toggleExpand = (instanceId: string) => {
    setExpandedInstances(prev => {
      const next = new Set(prev);
      if (next.has(instanceId)) {
        next.delete(instanceId);
      } else {
        next.add(instanceId);
      }
      return next;
    });
  };

  // 오버라이드 추가
  const addOverride = (instanceId: string) => {
    const instance = instances.find(i => i.id === instanceId);
    if (!instance) return;

    const newOverride: InstanceOverride = {
      type: 'style',
      path: '.component/color',
      originalValue: '',
      newValue: '#000000',
      selector: '.component',
      property: 'color',
      value: '#000000',
    };

    onUpdateInstance(instanceId, {
      overrides: [...instance.overrides, newOverride],
    });
  };

  // 오버라이드 수정
  const updateOverride = (instanceId: string, index: number, value: string) => {
    const instance = instances.find(i => i.id === instanceId);
    if (!instance) return;

    const updatedOverrides = [...instance.overrides];
    updatedOverrides[index] = { ...updatedOverrides[index], value };

    onUpdateInstance(instanceId, { overrides: updatedOverrides });
    setEditingOverride(null);
    setNewOverrideValue('');
  };

  // 오버라이드 삭제
  const removeOverride = (instanceId: string, index: number) => {
    const instance = instances.find(i => i.id === instanceId);
    if (!instance) return;

    const updatedOverrides = instance.overrides.filter((_, i) => i !== index);
    onUpdateInstance(instanceId, { overrides: updatedOverrides });
  };

  // 모든 오버라이드 초기화
  const resetOverrides = (instanceId: string) => {
    onUpdateInstance(instanceId, { overrides: [] });
  };

  // 인스턴스가 수정되었는지 확인
  const hasModifications = (instance: ComponentInstance) => {
    return instance.overrides.length > 0;
  };

  return (
    <div className="bg-background rounded-lg border border-border overflow-hidden">
      {/* 헤더 */}
      <div className="flex items-center justify-between p-3 bg-card border-b border-border">
        <div className="flex items-center gap-2">
          <Layers className="w-5 h-5 text-purple-400" />
          <span className="font-medium text-white">인스턴스 관리</span>
          <span className="px-2 py-0.5 bg-gray-700 text-gray-300 text-xs rounded-full">
            {instances.length}개
          </span>
        </div>
        <div className="text-xs text-gray-400">
          원본: {originalComponent.name}
        </div>
      </div>

      {/* 인스턴스 목록 */}
      <div className="max-h-96 overflow-y-auto">
        {instances.length === 0 ? (
          <div className="p-6 text-center text-gray-500">
            <Layers className="w-10 h-10 mx-auto mb-2 opacity-30" />
            <p className="text-sm">인스턴스가 없습니다</p>
            <p className="text-xs mt-1">캔버스에 컴포넌트를 배치하면 인스턴스가 생성됩니다</p>
          </div>
        ) : (
          instances.map((instance) => (
            <div key={instance.id} className="border-b border-gray-800 last:border-b-0">
              {/* 인스턴스 헤더 */}
              <div
                className="flex items-center justify-between p-3 hover:bg-card/50 cursor-pointer"
                onClick={() => toggleExpand(instance.id)}
              >
                <div className="flex items-center gap-2">
                  {expandedInstances.has(instance.id) ? (
                    <ChevronDown className="w-4 h-4 text-gray-400" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-gray-400" />
                  )}
                  <span className="text-sm text-white font-mono">
                    {instance.id.substring(0, 12)}...
                  </span>
                  {hasModifications(instance) && (
                    <span className="px-1.5 py-0.5 bg-yellow-600/30 text-yellow-400 text-[10px] rounded">
                      수정됨
                    </span>
                  )}
                  {instance.detached && (
                    <span className="px-1.5 py-0.5 bg-red-600/30 text-red-400 text-[10px] rounded flex items-center gap-0.5">
                      <Unlink className="w-3 h-3" />
                      분리됨
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1" onClick={e => e.stopPropagation()}>
                  <button
                    onClick={() => onDuplicateInstance(instance.id)}
                    className="p-1 hover:bg-gray-700 rounded text-gray-400 hover:text-white"
                    title="복제"
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                  {!instance.detached ? (
                    <button
                      onClick={() => onDetachFromOriginal(instance.id)}
                      className="p-1 hover:bg-gray-700 rounded text-gray-400 hover:text-orange-400"
                      title="원본에서 분리"
                    >
                      <Unlink className="w-3 h-3" />
                    </button>
                  ) : (
                    <button
                      onClick={() => onSyncWithOriginal(instance.id)}
                      className="p-1 hover:bg-gray-700 rounded text-gray-400 hover:text-green-400"
                      title="원본과 동기화"
                    >
                      <Link className="w-3 h-3" />
                    </button>
                  )}
                  <button
                    onClick={() => onDeleteInstance(instance.id)}
                    className="p-1 hover:bg-gray-700 rounded text-gray-400 hover:text-red-400"
                    title="삭제"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {/* 인스턴스 상세 */}
              {expandedInstances.has(instance.id) && (
                <div className="px-3 pb-3 bg-card/30">
                  {/* 위치 정보 */}
                  <div className="flex items-center gap-4 mb-3 text-xs text-gray-400">
                    <span>
                      위치: ({Math.round(instance.position.x)}, {Math.round(instance.position.y)})
                    </span>
                    {instance.pageId && (
                      <span>페이지: {instance.pageId}</span>
                    )}
                  </div>

                  {/* 오버라이드 목록 */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-gray-400 font-medium">오버라이드</span>
                      <div className="flex gap-1">
                        <button
                          onClick={() => addOverride(instance.id)}
                          className="px-2 py-0.5 bg-gray-700 hover:bg-gray-600 text-xs text-white rounded"
                        >
                          + 추가
                        </button>
                        {instance.overrides.length > 0 && (
                          <button
                            onClick={() => resetOverrides(instance.id)}
                            className="px-2 py-0.5 bg-red-600/20 hover:bg-red-600/40 text-xs text-red-400 rounded flex items-center gap-1"
                          >
                            <RotateCcw className="w-3 h-3" />
                            초기화
                          </button>
                        )}
                      </div>
                    </div>

                    {instance.overrides.length === 0 ? (
                      <div className="text-xs text-gray-500 italic py-2">
                        오버라이드가 없습니다 (원본과 동일)
                      </div>
                    ) : (
                      <div className="space-y-1">
                        {instance.overrides.map((override, idx) => (
                          <div
                            key={idx}
                            className="flex items-center gap-2 p-2 bg-card rounded text-xs"
                          >
                            <span className="px-1.5 py-0.5 bg-blue-600/30 text-blue-400 rounded text-[10px]">
                              {override.type}
                            </span>
                            <span className="text-gray-400 truncate flex-1">
                              {override.selector} → {override.property}
                            </span>

                            {editingOverride?.instanceId === instance.id && editingOverride?.index === idx ? (
                              <div className="flex items-center gap-1">
                                <input
                                  type="text"
                                  value={newOverrideValue}
                                  onChange={(e) => setNewOverrideValue(e.target.value)}
                                  className="w-20 px-1.5 py-0.5 bg-gray-700 border border-border rounded text-white text-xs"
                                  autoFocus
                                />
                                <button
                                  onClick={() => updateOverride(instance.id, idx, newOverrideValue)}
                                  className="p-0.5 hover:bg-gray-700 rounded text-green-400"
                                >
                                  <Check className="w-3 h-3" />
                                </button>
                                <button
                                  onClick={() => {
                                    setEditingOverride(null);
                                    setNewOverrideValue('');
                                  }}
                                  className="p-0.5 hover:bg-gray-700 rounded text-gray-400"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            ) : (
                              <>
                                <span className="text-white font-mono">{override.value}</span>
                                <button
                                  onClick={() => {
                                    setEditingOverride({ instanceId: instance.id, index: idx });
                                    setNewOverrideValue(override.value ?? '');
                                  }}
                                  className="p-0.5 hover:bg-gray-700 rounded text-gray-400 hover:text-white"
                                >
                                  <Edit3 className="w-3 h-3" />
                                </button>
                                <button
                                  onClick={() => removeOverride(instance.id, idx)}
                                  className="p-0.5 hover:bg-gray-700 rounded text-gray-400 hover:text-red-400"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* 경고 메시지 */}
                  {instance.detached && (
                    <div className="mt-3 p-2 bg-orange-900/20 border border-orange-600/30 rounded flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 text-orange-400 flex-shrink-0 mt-0.5" />
                      <div className="text-xs text-orange-300">
                        이 인스턴스는 원본에서 분리되었습니다.
                        원본이 업데이트되어도 이 인스턴스에는 반영되지 않습니다.
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* 푸터 */}
      {instances.length > 0 && (
        <div className="p-2 bg-card/50 border-t border-border text-xs text-gray-400 text-center">
          수정된 인스턴스: {instances.filter(hasModifications).length}개
          {' | '}
          분리된 인스턴스: {instances.filter(i => i.detached).length}개
        </div>
      )}
    </div>
  );
}

export default InstanceManager;
