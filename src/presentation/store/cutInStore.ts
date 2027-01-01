import { create } from 'zustand';
import { CutIn } from '../../core/domain/presentation/PresentationRequester';

/** 1度に並べて表示する数 */
const BATCH_SIZE = 3;
const DISPLAY_TIME_MS = 900;

export interface ActiveCutIn extends CutIn {
  id: number;
}

interface CutInStore {
  activeCutIns: ActiveCutIn[];
  /** カットインを順に表示し、すべて表示し終えるまで待つ */
  show: (cutIns: CutIn[]) => Promise<void>;
  clear: () => void;
}

let nextId = 0;

export const useCutInStore = create<CutInStore>((set) => ({
  activeCutIns: [],

  show: async (cutIns) => {
    for (let i = 0; i < cutIns.length; i += BATCH_SIZE) {
      set({ activeCutIns: cutIns.slice(i, i + BATCH_SIZE).map(cutIn => ({ ...cutIn, id: nextId++ })) });
      // アニメーションの完了を待つと、タブが裏にある間はゲームが止まってしまう
      await new Promise(resolve => setTimeout(resolve, DISPLAY_TIME_MS));
    }
    set({ activeCutIns: [] });
  },

  clear: () => set({ activeCutIns: [] }),
}));
