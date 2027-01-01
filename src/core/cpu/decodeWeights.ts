/** 1つの重みを表す整数の刻み。±8 まで表せる */
export const WEIGHT_STEP = 8 / 32768;

/** base64 にした16ビット整数（リトルエンディアン）の列を、重みに戻す */
export function decodeWeights(base64: string): Float32Array {
  const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
  const view = new DataView(bytes.buffer);
  return Float32Array.from({ length: bytes.length / 2 }, (_, i) => view.getInt16(i * 2, true) * WEIGHT_STEP);
}
