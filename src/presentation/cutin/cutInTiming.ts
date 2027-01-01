/** 叩き込んでから次を出すまで。連鎖が伸びるほど速くなる */
export const nextHitMs = (index: number): number => Math.max(120, 280 * .82 ** index);

/** 連鎖を出し切ってから、締めの文字が出るまで */
export const FINALE_DELAY_MS = 180;

/** 最後の1つを読ませる時間 */
export const HOLD_MS = { single: 820, finale: 820, grand: 1750 };

/** 締めの文字を出す連鎖の数 */
export const FINALE_CHAIN = 3;
