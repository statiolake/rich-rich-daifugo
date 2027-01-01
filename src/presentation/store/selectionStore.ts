import { create } from 'zustand';
import { Card, Rank } from '../../core/domain/card/Card';
import { Player } from '../../core/domain/player/Player';
import { Validator } from '../../core/domain/player/PlayerController';

/** プレイヤーに選んでもらいたいこと。resolve に選んだ結果を渡す */
export type SelectionRequest =
  /** 自分の手札から選ぶ。prompt がないのは通常の手番 */
  | { type: 'hand'; validator: Validator; prompt?: string; resolve: (cards: Card[]) => void }
  /** 並べたカードから maxCount 枚まで選ぶ */
  | { type: 'cards'; cards: Card[]; maxCount: number; prompt: string; resolve: (cards: Card[]) => void }
  | { type: 'rank'; prompt: string; resolve: (rank: Rank) => void }
  | { type: 'player'; players: Player[]; prompt: string; resolve: (player: Player) => void }
  | { type: 'number'; min: number; max: number; prompt: string; resolve: (value: number) => void }
  | { type: 'confirm'; prompt: string; resolve: (accepted: boolean) => void };

interface SelectionStore {
  /** いま求められている選択。同時に求められるのは1つだけ */
  request: SelectionRequest | null;
  /** request が 'hand' か 'cards' のとき、決定する前に選んでいるカード */
  selectedCards: Card[];

  /** 選択を求める。resolve が呼ばれると request は null に戻る */
  open: (request: SelectionRequest) => void;
  toggleCard: (card: Card) => void;
  /** 答えを待たずに選択をやめる。resolve は呼ばれない */
  cancel: () => void;
}

export const useSelectionStore = create<SelectionStore>((set, get) => ({
  request: null,
  selectedCards: [],

  open: (request) => {
    const resolve = (value: never) => {
      get().cancel();
      (request.resolve as (value: never) => void)(value);
    };
    set({ request: { ...request, resolve } as SelectionRequest, selectedCards: [] });
  },

  toggleCard: (card) => {
    const { request, selectedCards } = get();
    if (selectedCards.some(c => c.id === card.id)) {
      set({ selectedCards: selectedCards.filter(c => c.id !== card.id) });
    } else if (request?.type === 'hand' || (request?.type === 'cards' && selectedCards.length < request.maxCount)) {
      set({ selectedCards: [...selectedCards, card] });
    }
  },

  cancel: () => set({ request: null, selectedCards: [] }),
}));
