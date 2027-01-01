export const easeInOut = (t: number): number => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;

/** 勢いよく出て、吸い付くように止まる */
export const easeOut = (t: number): number => 1 - (1 - t) ** 4;

/** dt 秒で目標にどれだけ近づくか。フレームレートが変わっても同じ速さになる */
export const damping = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);
