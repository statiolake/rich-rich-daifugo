import { create } from 'zustand';
import { CutIn } from '../../core/domain/presentation/PresentationRequester';
import { CutInAct } from '../cutin/CutInAct';
import { cutInActOf } from '../cutin/cutInActs';
import { FINALE_CHAIN, FINALE_DELAY_MS, HOLD_MS, nextHitMs } from '../cutin/cutInTiming';

export interface ActiveCutIn extends CutIn {
  id: number;
  /** 起こした人 */
  playerId: string;
  act: CutInAct;
}

interface CutInStore {
  /** 今の連鎖で叩き込んだもの。最後がいま見せているもの */
  chain: ActiveCutIn[];
  /** 連鎖を出し切って、締めの文字を見せているか */
  isFinale: boolean;
  /** カットインを1つずつ、だんだん速く表示し、すべて見せ終えるまで待つ。大きなものは最後に回す */
  show: (cutIns: CutIn[], playerId: string) => Promise<void>;
  clear: () => void;
}

let nextId = 0;

// アニメーションの完了を待つと、タブが裏にある間はゲームが止まってしまう
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export const useCutInStore = create<CutInStore>((set) => ({
  chain: [],
  isFinale: false,

  show: async (cutIns, playerId) => {
    const hits = cutIns
      .map(cutIn => ({ ...cutIn, playerId, act: cutInActOf(cutIn.effect), id: nextId++ }))
      .sort((a, b) => Number(a.act.isGrand) - Number(b.act.isGrand));
    for (let i = 0; i < hits.length; i++) {
      set({ chain: hits.slice(0, i + 1) });
      if (i < hits.length - 1) await sleep(nextHitMs(i));
    }
    if (hits.at(-1)?.act.isGrand) {
      await sleep(HOLD_MS.grand);
    } else if (hits.length >= FINALE_CHAIN) {
      await sleep(FINALE_DELAY_MS);
      set({ isFinale: true });
      await sleep(HOLD_MS.finale);
    } else if (hits.length > 0) {
      await sleep(HOLD_MS.single);
    }
    set({ chain: [], isFinale: false });
  },

  clear: () => set({ chain: [], isFinale: false }),
}));
