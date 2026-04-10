/**
 * Alignment Guides Component
 *
 * 요소 정렬을 돕는 가이드라인 표시
 * - 수평/수직 중앙 정렬
 * - 다른 요소와의 정렬
 * - 스냅 기능
 */

import React from 'react';

interface AlignmentGuidesProps {
  guides: {
    horizontal: number[];
    vertical: number[];
  };
  containerWidth: number;
  containerHeight: number;
  isVisible: boolean;
}

export function AlignmentGuides({
  guides,
  containerWidth,
  containerHeight,
  isVisible,
}: AlignmentGuidesProps) {
  if (!isVisible) return null;

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden">
      {/* 수평 가이드라인 */}
      {guides.horizontal.map((y, idx) => (
        <div
          key={`h-${idx}`}
          className="absolute left-0 right-0 border-t border-dashed border-pink-500"
          style={{ top: y }}
        />
      ))}

      {/* 수직 가이드라인 */}
      {guides.vertical.map((x, idx) => (
        <div
          key={`v-${idx}`}
          className="absolute top-0 bottom-0 border-l border-dashed border-pink-500"
          style={{ left: x }}
        />
      ))}

      {/* 중앙 가이드라인 (항상 표시) */}
      <div
        className="absolute top-0 bottom-0 border-l border-dotted border-border/50"
        style={{ left: containerWidth / 2 }}
      />
      <div
        className="absolute left-0 right-0 border-t border-dotted border-border/50"
        style={{ top: containerHeight / 2 }}
      />
    </div>
  );
}

export default AlignmentGuides;
