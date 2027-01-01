import { FEATURE_COUNT } from './AnswerFeatures';

/** 隠れ層の幅 */
const WIDTH = 32;

const EMBEDDING = 0;
const BIAS_1 = EMBEDDING + FEATURE_COUNT * WIDTH;
const DENSE = BIAS_1 + WIDTH;
const BIAS_2 = DENSE + WIDTH * WIDTH;
const OUTPUT = BIAS_2 + WIDTH;
const BIAS_3 = OUTPUT + WIDTH;

export const WEIGHT_COUNT = BIAS_3 + 1;

/** 特徴の一覧から、ラウンドの成績の見込みを出す小さなニューラルネット */
export class AnswerNet {
  private sharedSum = new Float32Array(WIDTH);
  private hidden1 = new Float32Array(WIDTH);
  private hidden2 = new Float32Array(WIDTH);
  private gradient1 = new Float32Array(WIDTH);

  /** @param weights WEIGHT_COUNT 個の重み */
  constructor(private weights: Float32Array) {
    if (weights.length !== WEIGHT_COUNT) throw new Error(`重みの数が ${weights.length} 個で、${WEIGHT_COUNT} 個ではない`);
  }

  /** このあと evaluate する答えに共通の特徴を決める */
  setShared(features: readonly number[]): void {
    this.sharedSum.set(this.weights.subarray(BIAS_1, BIAS_1 + WIDTH));
    this.addEmbeddings(this.sharedSum, features);
  }

  evaluate(features: readonly number[]): number {
    const { weights, hidden1, hidden2 } = this;
    hidden1.set(this.sharedSum);
    this.addEmbeddings(hidden1, features);
    for (let i = 0; i < WIDTH; i++) if (hidden1[i] < 0) hidden1[i] = 0;
    let output = weights[BIAS_3];
    for (let j = 0; j < WIDTH; j++) {
      let sum = weights[BIAS_2 + j];
      const row = DENSE + j * WIDTH;
      for (let i = 0; i < WIDTH; i++) sum += weights[row + i] * hidden1[i];
      hidden2[j] = sum > 0 ? sum : 0;
      output += weights[OUTPUT + j] * hidden2[j];
    }
    return output;
  }

  /** 見込みが target に近づくように、重みを少し動かす。@returns 動かす前の見込み */
  train(shared: readonly number[], features: readonly number[], target: number, rate: number): number {
    this.setShared(shared);
    const output = this.evaluate(features);
    const { weights, hidden1, hidden2, gradient1 } = this;
    const step = rate * (target - output);
    gradient1.fill(0);
    weights[BIAS_3] += step;
    for (let j = 0; j < WIDTH; j++) {
      if (hidden2[j] === 0) continue;
      const delta = step * weights[OUTPUT + j];
      weights[OUTPUT + j] += step * hidden2[j];
      weights[BIAS_2 + j] += delta;
      const row = DENSE + j * WIDTH;
      for (let i = 0; i < WIDTH; i++) {
        if (hidden1[i] === 0) continue;
        gradient1[i] += delta * weights[row + i];
        weights[row + i] += delta * hidden1[i];
      }
    }
    for (let i = 0; i < WIDTH; i++) weights[BIAS_1 + i] += gradient1[i];
    for (const list of [shared, features]) {
      for (const feature of list) {
        const row = EMBEDDING + feature * WIDTH;
        for (let i = 0; i < WIDTH; i++) weights[row + i] += gradient1[i];
      }
    }
    return output;
  }

  private addEmbeddings(sum: Float32Array, features: readonly number[]): void {
    const { weights } = this;
    for (let k = 0; k < features.length; k++) {
      const row = EMBEDDING + features[k] * WIDTH;
      for (let i = 0; i < WIDTH; i++) sum[i] += weights[row + i];
    }
  }
}

/** 学習を始めるときの重み */
export function createInitialWeights(random: () => number): Float32Array {
  const weights = new Float32Array(WEIGHT_COUNT);
  for (let i = 0; i < BIAS_3; i++) {
    const scale = i < BIAS_1 ? .05 : i >= DENSE && i < BIAS_2 || i >= OUTPUT ? .25 : 0;
    weights[i] = (random() * 2 - 1) * scale;
  }
  return weights;
}
