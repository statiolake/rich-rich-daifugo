import { CutIn } from '../../../core/domain/presentation/PresentationRequester';

/** 帯の明るい色と暗い色 */
export const CUT_IN_COLORS: Record<CutIn['variant'], { light: string; dark: string }> = {
  gold: { light: '#ffc83d', dark: '#6a3c04' },
  yellow: { light: '#ffe14a', dark: '#5c4a00' },
  red: { light: '#ff3b2f', dark: '#5a0410' },
  blue: { light: '#3fa8ff', dark: '#06265e' },
  green: { light: '#35e08a', dark: '#043f2a' },
};
