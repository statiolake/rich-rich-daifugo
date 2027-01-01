import { writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, workerData } from 'node:worker_threads';
import { WEIGHT_COUNT, createInitialWeights } from '../../src/core/cpu/AnswerNet';
import { WEIGHT_STEP } from '../../src/core/cpu/decodeWeights';
import { SelfPlayOptions, selfPlay } from './selfPlay';

/** 自己対戦をしながら、全スレッドで同じ重みを学習し、ゲームが読み込むファイルに書き出す */
async function train(seconds: number, outputPath: string): Promise<void> {
  const buffer = new SharedArrayBuffer(WEIGHT_COUNT * Float32Array.BYTES_PER_ELEMENT);
  const weights = new Float32Array(buffer);
  weights.set(createInitialWeights(Math.random));

  const endsAt = Date.now() + seconds * 1000;
  const threads = Math.max(1, availableParallelism() - 2);
  const results = await Promise.all(Array.from({ length: threads }, () => new Promise<number>((resolve, reject) => {
    const options: SelfPlayOptions = { buffer, startsAt: Date.now(), endsAt };
    const worker = new Worker(new URL(import.meta.url), { workerData: options });
    let rounds = 0;
    worker.on('message', count => { rounds = count; });
    worker.on('error', reject);
    worker.on('exit', () => resolve(rounds));
  })));

  writeFileSync(outputPath, `/** AnswerNet の学習済みの重み。\`npm run train:cpu\` が書き出す */
export const TRAINED_WEIGHTS = '${encode(weights)}';
`);
  console.log(`${results.reduce((sum, rounds) => sum + rounds, 0)} ラウンドを学習して ${outputPath} に書き出しました`);
}

/** decodeWeights で戻せる形にする */
function encode(weights: Float32Array): string {
  const bytes = Buffer.alloc(weights.length * 2);
  weights.forEach((weight, i) => {
    bytes.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(weight / WEIGHT_STEP))), i * 2);
  });
  return bytes.toString('base64');
}

if (isMainThread) await train(Number(process.argv[2] ?? 600), 'src/core/cpu/trainedWeights.ts');
else await selfPlay(workerData as SelfPlayOptions);
