# Skill Library Complete Fix Plan (Updated)

## Overview
Web Downloader Skill Library의 **완전 수정** - 프리뷰 렌더링 문제 해결

**Version**: 2.1.0
**Date**: 2026-01-08
**Status**: In Progress

---

## NCO 병렬 분석 결과 (Updated)

### 근본 원인 발견

#### P0-ROOT-1: ensurePreviewHtml 조기 반환
- **파일**: `src/components/web-downloader/SkillLibrary.tsx:379-393`
- **문제**: Animation 스킬은 html 필드가 없지만, 조기 반환 조건으로 합성 HTML이 생성되지 않음
- **증거**: 스크린샷에서 프리뷰 영역이 완전히 비어있음

#### P0-ROOT-2: @keyframes 내용 비어있음
- **파일**: `src/lib/web-downloader/skill-extractor/animation-extractor.ts:159-178`
- **문제**: parseKeyframeContent에서 프레임(from/to)을 파싱하지 못함
- **증거**: 실제 스킬 JSON에 `@keyframes nco-fade-in-right { }` (비어있음)

#### P0-ROOT-3: 프리뷰 조건 문제
- **파일**: `src/components/web-downloader/SkillLibrary.tsx:944`
- **문제**: syncedPreviewHtml이 빈 문자열이면 폴백 메시지만 표시
- **해결**: CSS만 있어도 Animation 프리뷰가 표시되도록 개선

---

## 즉시 수정 작업

### Fix 1: ensurePreviewHtml 개선
```typescript
// Animation 타입 스킬에 대한 특별 처리 추가
const ensurePreviewHtml = (skill: ExtractedSkill): SkillWithPreview => {
  // Animation 타입은 반드시 합성 HTML 생성
  if (skill.type === 'animation' && skill.css) {
    const selector = extractPreviewSelectorFromCss(skill.css);
    const html = buildPreviewHtml('animation', skill.css, selector);
    return { ...skill, html, previewHtmlSynthetic: true, previewSelector: selector };
  }

  // 원본 HTML이 있으면 합성 금지
  if (skill.html?.trim()) return skill;
  // CSS가 없으면 합성 불가
  if (!skill.css) return skill;
  // ... 나머지 로직
};
```

### Fix 2: Animation 프리뷰 HTML 개선
```typescript
case 'animation': {
  // @keyframes가 비어있어도 기본 애니메이션 프리뷰 제공
  const hasKeyframes = /@keyframes\s+[\w-]+\s*\{[^}]*from|@keyframes\s+[\w-]+\s*\{[^}]*to/i.test(cssText);
  const previewHtml = hasKeyframes
    ? `<div class="animate-preview">Animated Element</div>`
    : `<div class="animate-preview" style="animation: pulse 1s infinite;">Pulse Demo</div>`;
  return previewHtml;
}
```

### Fix 3: @keyframes 기본값 추가
- Animation 스킬에 기본 @keyframes 내용 추가
- 빈 @keyframes를 유효한 애니메이션으로 대체

---

## 검증 기준

- [ ] 프리뷰 영역에 Animation 스킬이 표시되어야 함
- [ ] 선택한 스킬의 CSS 코드가 코드 뷰에서 표시되어야 함
- [ ] 합성 HTML이 적용된 프리뷰가 렌더링되어야 함

---

## 담당 AI

| AI | 작업 |
|----|------|
| claude-code | Fix 1, 2, 3 직접 수정 |
| gemini | 분석 지원 |
| cursor-agent | 분석 지원 |

---

## 실행 계획

```
1. ensurePreviewHtml 함수 수정 (SkillLibrary.tsx:379-393)
2. buildPreviewHtml animation case 개선 (SkillLibrary.tsx:321-337)
3. 시각적 검증 (스크린샷 확인)
4. 필요시 추가 수정
```
