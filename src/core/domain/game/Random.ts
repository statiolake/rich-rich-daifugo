/** 乱数の状態を持つもの。同じ状態からは必ず同じ乱数列が得られる */
export interface RandomState {
  rngState: number;
}

/** 0以上1未満の乱数を返し、状態を1つ進める */
export function nextRandom(state: RandomState): number {
  // mulberry32
  state.rngState = (state.rngState + 0x6d2b79f5) | 0;
  let t = Math.imul(state.rngState ^ (state.rngState >>> 15), 1 | state.rngState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** 0以上max未満の整数を返す */
export function nextRandomInt(state: RandomState, max: number): number {
  return Math.floor(nextRandom(state) * max);
}

/** 並べ替えた新しい配列を返す */
export function shuffled<T>(state: RandomState, items: readonly T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = nextRandomInt(state, i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
