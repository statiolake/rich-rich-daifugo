import { CoreAction } from '../../core/domain/player/CoreAction';
import { SimulationPool } from '../../core/cpu/SimulationPool';
import { Situation } from '../../core/cpu/Situation';
import { SimulationRequest, SimulationResponse } from './SimulationMessage';

const MAX_WORKERS = 6;

interface Waiter {
  resolve: (scores: number[][]) => void;
  reject: (error: Error) => void;
}

/** 画面の描画を止めないように、Web Worker に分けて試す */
export class WorkerSimulationPool implements SimulationPool {
  private workers: Worker[];
  private waiters = new Map<number, Waiter>();
  private nextId = 0;
  private lastSituation: Situation | null = null;
  /** Worker が動かないと分かったら、その理由 */
  private failure: Error | null = null;

  constructor() {
    // 描画とブラウザ自身のために、2つは空けておく
    const count = Math.max(1, Math.min(MAX_WORKERS, navigator.hardwareConcurrency - 2));
    this.workers = Array.from({ length: count }, () => {
      const worker = new Worker(new URL('./simulation.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }: MessageEvent<SimulationResponse>) => this.receive(data);
      worker.onerror = event => this.fail(new Error(`先読みの Worker が動かない: ${event.message}`));
      return worker;
    });
  }

  async simulate(situation: Situation, answers: readonly CoreAction[], timeMs: number): Promise<number[][]> {
    if (this.failure) throw this.failure;
    const isSame = situation === this.lastSituation;
    this.lastSituation = situation;
    const results = await Promise.all(this.workers.map(worker => {
      const request: SimulationRequest = {
        id: this.nextId++, answers, timeMs, ...(!isSame && { situation }),
      };
      return new Promise<number[][]>((resolve, reject) => {
        this.waiters.set(request.id, { resolve, reject });
        worker.postMessage(request);
      });
    }));
    return results.flat();
  }

  private receive(response: SimulationResponse): void {
    const waiter = this.waiters.get(response.id);
    this.waiters.delete(response.id);
    if ('error' in response) waiter?.reject(new Error(response.error));
    else waiter?.resolve(response.scores);
  }

  private fail(error: Error): void {
    this.failure = error;
    for (const { reject } of this.waiters.values()) reject(error);
    this.waiters.clear();
  }
}
