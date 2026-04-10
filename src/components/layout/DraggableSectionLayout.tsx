/**
 * DraggableSectionLayout - 드래그 가능한 세션 영역 레이아웃
 *
 * Features:
 * - 각 세션 영역을 독립적으로 드래그하여 크기 조절
 * - 반응형 레이아웃 (수직/수평 분할)
 * - localStorage에 크기 저장 (react-resizable-panels autoSaveId 사용)
 * - 최소/최대 크기 제한
 */

import React from 'react';
import {
  Panel,
  PanelGroup,
  PanelResizeHandle,
} from 'react-resizable-panels';
import { GripVertical, GripHorizontal } from 'lucide-react';

interface DraggableSectionLayoutProps {
  /** 세션 영역들 */
  sections: Array<{
    id: string;
    title: string;
    content: React.ReactNode;
    defaultSize?: number;
    minSize?: number;
    maxSize?: number;
  }>;
  /** 레이아웃 방향 (horizontal: 좌우, vertical: 상하) */
  direction?: 'horizontal' | 'vertical';
  /** localStorage 키 */
  storageKey?: string;
  /** 컨테이너 className */
  className?: string;
  /** 테스트용 prefix (Playwright 등에서 사용) */
  testIdPrefix?: string;
}

export function DraggableSectionLayout({
  sections,
  direction = 'vertical',
  storageKey = 'draggable-sections',
  className = '',
  testIdPrefix,
}: DraggableSectionLayoutProps) {
  return (
    <PanelGroup
      direction={direction}
      autoSaveId={storageKey}
      className={`h-full ${className}`}
    >
      {sections.map((section, index) => (
        <React.Fragment key={section.id}>
          <Panel
            id={section.id}
            defaultSize={section.defaultSize || 100 / sections.length}
            minSize={section.minSize || 10}
            maxSize={section.maxSize || 100}
            className="bg-card/50"
          >
            <div
              className="h-full flex flex-col overflow-hidden border rounded-lg"
              // data-testid 는 선택적으로만 사용 (제공된 경우에만)
              // 예: `dashboard-left-panel-commander`
              data-testid={
                testIdPrefix ? `${testIdPrefix}-panel-${section.id}` : undefined
              }
            >
              {/* Section Header */}
              <div className="flex items-center justify-between px-4 py-2 border-b bg-card/50">
                <h3 className="font-semibold text-sm">{section.title}</h3>
              </div>
              {/* Section Content */}
              <div className="flex-1 overflow-auto p-4">
                {section.content}
              </div>
            </div>
          </Panel>
          
          {/* Resize Handle (마지막 섹션 제외) */}
          {index < sections.length - 1 && (
            <PanelResizeHandle
              className="group relative flex items-center justify-center"
              data-testid={
                testIdPrefix && sections[index + 1]
                  ? `${testIdPrefix}-handle-${section.id}-${sections[index + 1].id}`
                  : testIdPrefix
                    ? `${testIdPrefix}-handle-${section.id}`
                    : undefined
              }
            >
              {/* Resize Handle Bar */}
              <div
                className={`
                  ${direction === 'horizontal' ? 'w-1.5 h-full' : 'w-full h-1.5'}
                  transition-all duration-200
                  bg-border hover:bg-primary/50
                  group-hover:bg-primary
                `}
              />
              {/* Drag Indicator */}
              <div
                className={`
                  absolute inset-0 flex items-center justify-center
                  pointer-events-none
                  opacity-0 group-hover:opacity-100
                  transition-opacity duration-200
                `}
              >
                <div className="bg-card border border-border rounded-md p-0.5 shadow-lg">
                  {direction === 'horizontal' ? (
                    <GripVertical className="w-3 h-3 text-muted-foreground" />
                  ) : (
                    <GripHorizontal className="w-3 h-3 text-muted-foreground" />
                  )}
                </div>
              </div>
            </PanelResizeHandle>
          )}
        </React.Fragment>
      ))}
    </PanelGroup>
  );
}
