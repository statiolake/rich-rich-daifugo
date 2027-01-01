import { create } from 'zustand';
import { CutIn } from '../../core/domain/presentation/PresentationRequester';

/** 小さなカットインを1度に並べて表示する数 */
const BATCH_SIZE = 3;
const CALLOUT_MS = 950;
const GRAND_MS = 2100;

/** 勝敗や強さがひっくり返る、画面全体で見せる効果 */
const GRAND_EFFECTS =
  /革命(?!流し)|エンペラー|クーデター|オーメン|十字軍|サザンクロス|テポドン|核爆弾|どかん|天和|モノポリー|サイクロン|ラッキーセブン|四民平等|DEATH/;

export interface ActiveCutIn extends CutIn {
  id: number;
  /** 起こした人 */
  playerId: string;
}

interface CutInStore {
  /** 並べて表示している、小さなカットイン */
  callouts: ActiveCutIn[];
  /** 画面全体で表示しているカットイン */
  grand: ActiveCutIn | null;
  /** カットインを順に表示し、すべて表示し終えるまで待つ。大きなものは最後に1つずつ見せる */
  show: (cutIns: CutIn[], playerId: string) => Promise<void>;
  clear: () => void;
}

let nextId = 0;

// アニメーションの完了を待つと、タブが裏にある間はゲームが止まってしまう
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export const useCutInStore = create<CutInStore>((set) => ({
  callouts: [],
  grand: null,

  show: async (cutIns, playerId) => {
    const active = cutIns.map(cutIn => ({ ...cutIn, playerId, id: nextId++ }));
    const small = active.filter(cutIn => !GRAND_EFFECTS.test(cutIn.effect));
    for (let i = 0; i < small.length; i += BATCH_SIZE) {
      set({ callouts: small.slice(i, i + BATCH_SIZE) });
      await sleep(CALLOUT_MS);
    }
    set({ callouts: [] });
    for (const grand of active.filter(cutIn => GRAND_EFFECTS.test(cutIn.effect))) {
      set({ grand });
      await sleep(GRAND_MS);
    }
    set({ grand: null });
  },

  clear: () => set({ callouts: [], grand: null }),
}));
