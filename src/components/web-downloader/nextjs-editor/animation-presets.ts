/**
 * Animation Presets for NextJsEditor
 * CSS animation presets that can be applied to selected elements
 */

export interface AnimationPreset {
  name: string;
  keyframes: string;
  duration: string;
  timingFunction: string;
  iterationCount?: string;
  direction?: string;
}

export const ANIMATION_PRESETS: Record<string, AnimationPreset> = {
  fadeIn: {
    name: 'fadeIn',
    keyframes: `@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}`,
    duration: '0.5s',
    timingFunction: 'ease-out',
  },
  fadeOut: {
    name: 'fadeOut',
    keyframes: `@keyframes fadeOut {
  from { opacity: 1; }
  to { opacity: 0; }
}`,
    duration: '0.5s',
    timingFunction: 'ease-out',
  },
  slideUp: {
    name: 'slideUp',
    keyframes: `@keyframes slideUp {
  from { transform: translateY(20px); opacity: 0; }
  to { transform: translateY(0); opacity: 1; }
}`,
    duration: '0.5s',
    timingFunction: 'ease-out',
  },
  slideDown: {
    name: 'slideDown',
    keyframes: `@keyframes slideDown {
  from { transform: translateY(-20px); opacity: 0; }
  to { transform: translateY(0); opacity: 1; }
}`,
    duration: '0.5s',
    timingFunction: 'ease-out',
  },
  slideLeft: {
    name: 'slideLeft',
    keyframes: `@keyframes slideLeft {
  from { transform: translateX(20px); opacity: 0; }
  to { transform: translateX(0); opacity: 1; }
}`,
    duration: '0.5s',
    timingFunction: 'ease-out',
  },
  slideRight: {
    name: 'slideRight',
    keyframes: `@keyframes slideRight {
  from { transform: translateX(-20px); opacity: 0; }
  to { transform: translateX(0); opacity: 1; }
}`,
    duration: '0.5s',
    timingFunction: 'ease-out',
  },
  scaleUp: {
    name: 'scaleUp',
    keyframes: `@keyframes scaleUp {
  from { transform: scale(0.8); opacity: 0; }
  to { transform: scale(1); opacity: 1; }
}`,
    duration: '0.3s',
    timingFunction: 'ease-out',
  },
  scaleDown: {
    name: 'scaleDown',
    keyframes: `@keyframes scaleDown {
  from { transform: scale(1.2); opacity: 0; }
  to { transform: scale(1); opacity: 1; }
}`,
    duration: '0.3s',
    timingFunction: 'ease-out',
  },
  rotate: {
    name: 'rotate',
    keyframes: `@keyframes rotate {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}`,
    duration: '1s',
    timingFunction: 'linear',
    iterationCount: 'infinite',
  },
  bounce: {
    name: 'bounce',
    keyframes: `@keyframes bounce {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-10px); }
}`,
    duration: '0.5s',
    timingFunction: 'ease-in-out',
    iterationCount: 'infinite',
  },
  pulse: {
    name: 'pulse',
    keyframes: `@keyframes pulse {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.05); }
}`,
    duration: '1s',
    timingFunction: 'ease-in-out',
    iterationCount: 'infinite',
  },
  shake: {
    name: 'shake',
    keyframes: `@keyframes shake {
  0%, 100% { transform: translateX(0); }
  25% { transform: translateX(-5px); }
  75% { transform: translateX(5px); }
}`,
    duration: '0.3s',
    timingFunction: 'ease-in-out',
  },
  flip: {
    name: 'flip',
    keyframes: `@keyframes flip {
  from { transform: perspective(400px) rotateY(0); }
  to { transform: perspective(400px) rotateY(360deg); }
}`,
    duration: '0.8s',
    timingFunction: 'ease-in-out',
  },
};

export const ANIMATION_CATEGORIES = {
  appear: ['fadeIn', 'slideUp', 'slideDown', 'slideLeft', 'slideRight', 'scaleUp', 'scaleDown'],
  disappear: ['fadeOut'],
  continuous: ['rotate', 'bounce', 'pulse'],
  interaction: ['shake', 'flip'],
};

export function getAnimationCSS(preset: AnimationPreset): string {
  const animation = `${preset.name} ${preset.duration} ${preset.timingFunction}`;
  const parts = [animation];
  if (preset.iterationCount) parts.push(preset.iterationCount);
  if (preset.direction) parts.push(preset.direction);
  return parts.join(' ');
}
