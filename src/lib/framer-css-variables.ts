/**
 * Framer 스타일의 CSS 커스텀 속성 관리
 * 
 * CSS 변수를 사용한 GPU 가속 최적화된 애니메이션 구현
 */

export interface TransformValues {
  x?: number;
  y?: number;
  z?: number;
  scale?: number;
  scaleX?: number;
  scaleY?: number;
  rotate?: number;
  rotateX?: number;
  rotateY?: number;
  rotateZ?: number;
  skewX?: number;
  skewY?: number;
  opacity?: number;
}

export class FramerCSSVariables {
  /**
   * 요소에 CSS 커스텀 속성으로 애니메이션 값 설정
   */
  static setTransform(
    element: HTMLElement,
    values: TransformValues
  ): void {
    const root = element;
    
    // CSS 커스텀 속성 설정
    if (values.x !== undefined) {
      root.style.setProperty('--framer-x', `${values.x}px`);
    }
    if (values.y !== undefined) {
      root.style.setProperty('--framer-y', `${values.y}px`);
    }
    if (values.z !== undefined) {
      root.style.setProperty('--framer-z', `${values.z}px`);
    }
    if (values.scale !== undefined) {
      root.style.setProperty('--framer-scale', String(values.scale));
    }
    if (values.scaleX !== undefined) {
      root.style.setProperty('--framer-scale-x', String(values.scaleX));
    }
    if (values.scaleY !== undefined) {
      root.style.setProperty('--framer-scale-y', String(values.scaleY));
    }
    if (values.rotate !== undefined) {
      root.style.setProperty('--framer-rotate', `${values.rotate}deg`);
    }
    if (values.rotateX !== undefined) {
      root.style.setProperty('--framer-rotate-x', `${values.rotateX}deg`);
    }
    if (values.rotateY !== undefined) {
      root.style.setProperty('--framer-rotate-y', `${values.rotateY}deg`);
    }
    if (values.rotateZ !== undefined) {
      root.style.setProperty('--framer-rotate-z', `${values.rotateZ}deg`);
    }
    if (values.skewX !== undefined) {
      root.style.setProperty('--framer-skew-x', `${values.skewX}deg`);
    }
    if (values.skewY !== undefined) {
      root.style.setProperty('--framer-skew-y', `${values.skewY}deg`);
    }
    if (values.opacity !== undefined) {
      root.style.setProperty('--framer-opacity', String(values.opacity));
    }
    
    // Transform 문자열 생성 (GPU 가속을 위한 translate3d 사용)
    const transforms: string[] = [];
    
    // translate3d (x, y, z)
    if (values.x !== undefined || values.y !== undefined || values.z !== undefined) {
      transforms.push(
        `translate3d(${values.x ?? 0}px, ${values.y ?? 0}px, ${values.z ?? 0}px)`
      );
    }
    
    // scale
    if (values.scale !== undefined) {
      transforms.push(`scale(${values.scale})`);
    } else if (values.scaleX !== undefined || values.scaleY !== undefined) {
      transforms.push(`scale(${values.scaleX ?? 1}, ${values.scaleY ?? 1})`);
    }
    
    // rotate
    if (values.rotate !== undefined) {
      transforms.push(`rotate(${values.rotate}deg)`);
    }
    if (values.rotateX !== undefined) {
      transforms.push(`rotateX(${values.rotateX}deg)`);
    }
    if (values.rotateY !== undefined) {
      transforms.push(`rotateY(${values.rotateY}deg)`);
    }
    if (values.rotateZ !== undefined) {
      transforms.push(`rotateZ(${values.rotateZ}deg)`);
    }
    
    // skew
    if (values.skewX !== undefined || values.skewY !== undefined) {
      transforms.push(`skew(${values.skewX ?? 0}deg, ${values.skewY ?? 0}deg)`);
    }
    
    // Transform 적용
    if (transforms.length > 0) {
      root.style.transform = transforms.join(' ');
    }
    
    // Opacity 적용
    if (values.opacity !== undefined) {
      root.style.opacity = String(values.opacity);
    }
    
    // GPU 가속 힌트 (애니메이션 중에만)
    if (this.hasActiveAnimation(values)) {
      root.style.willChange = 'transform, opacity';
      root.style.transformStyle = 'preserve-3d';
      root.style.backfaceVisibility = 'hidden';
    }
  }
  
  /**
   * 값이 변경 중인지 확인 (애니메이션 활성 여부)
   */
  private static hasActiveAnimation(values: TransformValues): boolean {
    // 간단한 휴리스틱: 0이 아닌 값이 있으면 애니메이션 중으로 간주
    return Object.values(values).some(v => v !== undefined && v !== 0 && v !== 1);
  }
  
  /**
   * 애니메이션 완료 후 will-change 제거 (성능 최적화)
   */
  static cleanup(element: HTMLElement): void {
    element.style.willChange = 'auto';
    // transform-style과 backface-visibility는 유지 (성능에 영향 없음)
  }
  
  /**
   * CSS 커스텀 속성에서 값 읽기
   */
  static getTransform(element: HTMLElement): TransformValues {
    const computed = window.getComputedStyle(element);
    const values: TransformValues = {};
    
    // CSS 커스텀 속성에서 읽기
    const x = computed.getPropertyValue('--framer-x');
    const y = computed.getPropertyValue('--framer-y');
    const z = computed.getPropertyValue('--framer-z');
    const scale = computed.getPropertyValue('--framer-scale');
    const opacity = computed.getPropertyValue('--framer-opacity');
    
    if (x) values.x = parseFloat(x);
    if (y) values.y = parseFloat(y);
    if (z) values.z = parseFloat(z);
    if (scale) values.scale = parseFloat(scale);
    if (opacity) values.opacity = parseFloat(opacity);
    
    return values;
  }
  
  /**
   * Transform 문자열 파싱하여 값 추출
   */
  static parseTransformString(transform: string): TransformValues {
    const values: TransformValues = {};
    
    // translate3d(x, y, z) 파싱
    const translateMatch = transform.match(/translate3d\(([^)]+)\)/);
    if (translateMatch) {
      const [, coords] = translateMatch;
      const [x, y, z] = coords.split(',').map(s => parseFloat(s.trim()));
      values.x = x;
      values.y = y;
      values.z = z;
    }
    
    // scale(s) 파싱
    const scaleMatch = transform.match(/scale\(([^)]+)\)/);
    if (scaleMatch) {
      const [, scale] = scaleMatch;
      values.scale = parseFloat(scale.trim());
    }
    
    // rotate(r)deg 파싱
    const rotateMatch = transform.match(/rotate\(([^)]+)\)/);
    if (rotateMatch) {
      const [, rotate] = rotateMatch;
      values.rotate = parseFloat(rotate.trim());
    }
    
    return values;
  }
}
